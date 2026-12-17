"""ER・PRカード(26枚＋パラレル版12枚)だけの、Yahoo!フリマ相場バッチ。

パラレル版は検索を増やさない。通常版の検索で見つかった出品のうち、タイトルに
「パラレル」と書かれたものを、パラレル版のカード（cards.is_parallel）の出品として
記録する（パラレル版のカードが無い番号は、これまでどおり通常版で parallel 除外）。

今日時点で販売中の出品を記録し、その平均を「参考価格」として出す。
検索に出なくなった出品が売れたか・掲載終了したかは、このあと
app/jobs/resolve_listings.py が商品ページで確かめる（2026-11-11 から、カドソバと同じ）。
相場（平均）はこれまでどおり、その日に販売中の出品だけから出す。

  python -m app.jobs.track_prices            # 保存する
  python -m app.jobs.track_prices --dry-run   # 数えるだけ
  python -m app.jobs.track_prices --code E1-78_PR   # 1枚だけ

robots.txt で禁止されている「売却済みだけに絞り込む検索」は使わない
（collectors/yahoo_flea.py が ALLOWED_SEARCH_PARAMS で機械的に弾く）。
"""

from __future__ import annotations

import argparse
import datetime as dt
import logging
import re
import unicodedata
from zoneinfo import ZoneInfo

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from app.collectors.http import CrawlError
from app.collectors.yahoo_flea import FleaListing, YahooFleaCollector
from app.config import settings
from app.db import session_scope
from app.jobs.runner import batch_run
from app.models import Card, DailyPrice, ListingStatus, LogStatus, SaleListing, SaleSource, ShopPrice
from app.services import daily_pricing
from app.services.conditions import classify
from app.services.pricing import PricingConfig, remove_outliers

logger = logging.getLogger(__name__)

JOB_NAME = "track_prices"
TARGET_SUFFIXES = ("ER", "PR")
# 販売中の平均は1件から出す（2026-12-17、ユーザー指示「2弾出たばかりで、3枚に到達しないやつあるけど、1枚でも平均価格として
# 表示して」。カドソバの min_samples_publish_asking=1 と同じ）。以前は3件から
MIN_SAMPLES_FOR_AVERAGE = 1
# 1枚あたり読む検索ページの上限（1ページ100件、約3.5秒）
MAX_SEARCH_PAGES = 10

# 外れ値の除き方はカドソバ（services/pricing.py）と同じ: 中央値の6倍超・6分の1未満を先に落とし、
# IQR法と中央値の0.5〜2倍のガードをかける（2026-11-11、E1-02_PR_p1 に 899,999円の出品が採用され、
# 平均が 11,280円 → 70,740円に跳ねた）。4件未満では除かない（除きすぎて0件になるのを防ぐ）
PRICING = PricingConfig()


def asking_average(prices: list[int]) -> int | None:
    """販売中の出品価格から、外れ値を除いた平均（10円単位）。1件も無ければ None。"""
    kept = remove_outliers(prices, PRICING).kept
    # カドソバの除き方は4件未満では何もしない。アイカツは3件から平均を出すので、3件のときも
    # 中央値の6倍超・6分の1未満だけは落とす（[10000, 11000, 899999] が 307,000円にならないように）
    if len(kept) == len(prices) and len(prices) == 3:
        med = sorted(prices)[1]
        kept = [v for v in prices if med / PRICING.hard_ratio <= v <= med * PRICING.hard_ratio]
    if len(kept) < MIN_SAMPLES_FOR_AVERAGE:
        return None
    return round(sum(kept) / len(kept) / 10) * 10

# 明らかにこのカード1枚の値段ではないと分かる出品を弾く
BULK_KEYWORDS = ("まとめ", "セット", "コンプ", "福袋", "大量", "全種", "ばら売り不可")


# パラレル版（同じ絵柄の特別仕様）。通常版の数倍の値段が付くので、混ぜると
# 相場が跳ね上がる（2026-10-30、E1-04 で 16,000円・13,680円が通常版に混ざっていた）
PARALLEL_KEYWORDS = ("パラレル",)

# 発売前の弾は検索しない（2026-12-13、ユーザー指摘「新弾発売は17日だから、相場はでないよ」）。
# 名前を入れた2弾の ER・PR が今夜から検索の対象に入るところだったが、発売前は出品がほとんど無く、
# 検索の時間（GitHub Actions）だけかかるため。--codes で番号を指定したときは止めない
SERIES_START = {"E2": dt.date(2026, 12, 17)}

# プロモ（EP-…）。同じ名前のカードが弾にもある（2026-12-13、たまごっちパラダイスカチューシャ＝E2-72_PR と EP-042_PR）。
# ユーザー指示「パラレル、プロモって検索で別々につけたら問題ない」。パラレルと同じく、タイトルに
# 「プロモ」と書かれた出品は、プロモではないカードの相場に入れない（相場を取っているのは ER・PR だけで、
# プロモの番号は code_suffix が無く対象外）
PROMO_KEYWORDS = ("プロモ",)

# 同じカード名の別シリーズ（旧アイカツ！・スターズ等）。名前だけでは区別できない。
# 「アイプリ」は別のゲーム（ひみつのアイプリ）で、同じ名前のカードがある（2026-12-17、
# 2弾のトロピカルバスケットシューズに 7,000〜10,000円のアイプリの出品がまざっていた）
OTHER_SERIES_KEYWORDS = ("スターズ", "フレンズ", "オンパレード", "プラネット", "アイプリ", "旧カード", "旧アイカツ", "初代")

# アイカツのカードの出品だと分かる言葉（2026-12-17、ユーザー指摘「無関係な商品」。リゼロのフィギュアや植物の苗の
# 「スノープリンセス」がカード名だけで採用されていた）。タイトルにこのどれか・自分のカード番号・アイドル名が無ければ、
# アイカツのカードか決められないので「保留」（no_context）で相場に入れない
CONTEXT_WORDS = ("アイカツ", "アンコール", "カード", "パラレル", "プレミアム", "アンコールレア", "PR", "ER")

# ER（1枚でコーデ）のカード名のすぐ後ろに付いていたら、旧アイカツの部位ごとのカードの出品
# （「スノープリンセスブーツ」「ソウルマリオネットトップス」「ローズガラスプリンセス ティアラ」。2026-12-17）
ER_PART_SUFFIX = (
    "トップス", "スカート", "ボトムス", "ブーツ", "シューズ", "パンプス", "サンダル", "ティアラ", "アクセ",
    "ワンピ", "ドレス", "ブラウス", "ヘア", "カチューシャ", "リボン", "ベスト", "ジャケット", "コルセット", "ショーパン", "クラウン",
)

# 旧アイカツのカード番号（OPPR-23、03-CP02PR、CPPR-16 など）。2026-12-17
OLD_CODE2_RE = re.compile(r"(?<![0-9A-Za-z])(?:\d{2}-[A-Z]{2,4}\d{2}[A-Z]{0,2}|[A-Z]{4}-\d{1,3})(?![0-9])")
# レアリティの記号（単独の R・N）。PR のカードのタイトルにあれば旧カードなど別のカード
LONE_RN_RE = re.compile(r"(?<![A-Za-z])[RN](?![A-Za-z])")

# パラレル版があるカードで、タイトルに「パラレル」が無いのに、店の通常版の値段の DESC_CHECK_RATIO 倍以上の出品は、
# 商品説明を読む（説明にだけ「パラレル」と書かれていることがある。E2-18 の 45,000円）。説明にも書いていなければ、
# 通常版かパラレル版か決められないので「保留」（unclear_parallel）で相場に入れない。値段だけでパラレルと決めはしない
DESC_CHECK_RATIO = 3.0
DESC_CHECK_PARALLEL_SHARE = 0.25
PARALLEL_NOT_RE = re.compile(r"パラレル(?:では|じゃ)(?:ない|ありません|なく)|パラレル(?:なし|無し|以外)|ノーマル版|通常版です")


def desc_note_of(description: str | None) -> str:
    """商品説明から 'parallel' / 'normal' / 'none'"""
    text = unicodedata.normalize("NFKC", description or "")
    if PARALLEL_NOT_RE.search(text):
        return "normal"
    if "パラレル" in text:
        return "parallel"
    return "none"


def needs_desc_check(title: str, price: int, card: Card, has_parallel: bool, normal_shop: int | None,
                     parallel_shop: int | None = None) -> bool:
    """商品説明を読むべき出品か（通常版のカードで、パラレル版があり、タイトルにパラレルが無く、値段が高い）。

    「高い」は、店の通常版の値段の3倍以上、かつ店のパラレル版の値段の4分の1以上（通常版の ER は店が200円台でも
    フリマは600〜1,000円が多く、3倍だけだと正しい通常版の出品まで保留になっていた。2026-12-17 の数えるだけで221件）
    """
    if not (has_parallel and not card.is_parallel and not is_parallel_title(title) and normal_shop):
        return False
    line = normal_shop * DESC_CHECK_RATIO
    if parallel_shop:
        line = max(line, parallel_shop * DESC_CHECK_PARALLEL_SHARE)
    return price >= line

# カードではないグッズ（2026-12-17、ユーザー指摘「意味わからんキーホルダーみたいなチャームみたいなやつも
# フリマから取ってる」）。ガチャの「だれでもアイドル活動アクリルチャーム」がコーデ名つきで大量に出ていて、
# E2-42 ローズボンボントップスでは販売中32件のうち24件がチャームだった。カード名を除いたところで探す
GOODS_KEYWORDS = (
    "チャーム", "アクリル", "アクスタ", "キーホルダー", "キーリング", "ストラップ", "缶バッジ", "ステッカー",
    "ガチャ", "ガシャポン", "ネイル", "フィギュア", "ぬいぐるみ", "めじるし", "コンパクトミラー",
    "ハンドメイド", "クリップ", "PIICA", "ピーカ", "びっくらたまご",
)

# 店の値段（フルアヘッド）からの幅（2026-12-17、ユーザー指示「フルアヘッドに売ってる価格帯を参考にしてくれ」）。
# 同じ版（通常版・パラレル版）の店の値段の SHOP_BAND_LOW 倍より安い・SHOP_BAND_HIGH 倍より高い出品は採用しない。
# 通常版の ER は店が200円台でもフリマは600〜1,000円が多いので、上は5倍にした（3倍だと正しい出品も100件ほど落ちる）。
# 5倍をこえていたのは、「パラレル」と書かれていない高い出品（オーロラペガサス 11,100円など）がほとんど
SHOP_BAND_LOW = 0.2
SHOP_BAND_HIGH = 5.0

# 複数枚の出品（コーデ一式・「22枚」など）。1枚の値段ではない
MULTI_KEYWORDS = ("コーデ",)
MULTI_COUNT_RE = re.compile(r"(?<!\d)([2-9]|\d{2,})\s*枚")

# 服の部位。PR・R・N はトップス・スカート・シューズ…と部位ごとに別カードなので、
# 自分の部位以外の部位名がタイトルにあれば、2枚以上の出品とみなす
# （「オーロラキスドレープスカート バレエシューズ」のような、相手の名前を
# 略して書いた2枚組を見分けるため）。「アクセ」は「アクセカード」の意味でも
# 使われるので入れない。ER（フルコーデ1枚）は部位名で終わらないので対象外
PART_WORDS = (
    "トップス", "スカート", "シューズ", "ブーツ", "パンプス", "サンダル", "ワンピ",
    "カチューシャ", "ジャケット", "ボレロ", "ブラウス", "ベスト", "キャミソール",
    "ドレス", "ミュール", "ショートパンツ", "パニエ",
)

# 旧アイカツ！のカード番号（01-19P、1401-23 など）。名前が同じ別シリーズのカード
OLD_CODE_RE = re.compile(r"(?<![A-Za-z0-9-])\d{2,4}-\d{2,3}[A-Za-z]?(?![0-9-])")

# タイトル中のカード番号（E1-04、SP-014 など）
CARD_NUMBER_RE = re.compile(r"(?<![A-Za-z0-9])([A-Za-z]{1,3}\d{0,2})-(\d{1,3})(?!\d)")


def _same_number(a: str, b: str) -> bool:
    """E1-4 と E1-04 を同じとみなして比べる。"""
    pa, na = a.upper().split("-")
    pb, nb = b.upper().split("-")
    return pa == pb and int(na) == int(nb)


def is_parallel_title(title: str) -> bool:
    """タイトルに「パラレル」と書かれた出品か。"""
    return any(k in (title or "") for k in PARALLEL_KEYWORDS)


def exclusion_reason(
    title: str,
    price: int,
    card_name: str,
    card_number: str,
    other_names: tuple[str, ...] = (),
    *,
    is_parallel: bool = False,
    shop_price: int | None = None,
    rarity: str | None = None,
    idol: str | None = None,
    unclear_parallel: bool = False,
) -> str | None:
    """採用しない理由。採用するなら None。

    is_parallel=True はパラレル版のカードの物差し。「パラレル」と書かれた出品だけを
    採用し（書かれていなければ not_parallel）、それ以外の決まりは通常版と同じ。

    other_names は図鑑の他のカードの名前。タイトルに他のカードの名前も
    入っていたら、2枚以上の出品か別カードなので採用しない。
    決められない出品は、どちらかに入れるのではなく入れない（カドソバと同じ考え方）。
    """
    title = title or ""
    # まとめ売りの語は、カード名を除いたところで探す（「サンセットスターウェイ」の
    # 「セット」をまとめ売りと取り違えて、E1-79〜82 が1件も採用されていなかった）
    plain = title
    for n in sorted({card_name, *other_names}, key=len, reverse=True):
        if n:
            plain = plain.replace(n, " ")
    # 全角の数字（「２枚」）も拾えるようにそろえる
    plain = unicodedata.normalize("NFKC", plain)
    if any(k in plain for k in GOODS_KEYWORDS):
        return "goods"
    if any(k in plain for k in BULK_KEYWORDS):
        return "bulk"
    if any(k in plain for k in MULTI_KEYWORDS) or MULTI_COUNT_RE.search(plain):
        return "bulk"
    norm = unicodedata.normalize("NFKC", title)
    # アイカツのカードの出品だと分からないもの（別の商品・植物など）は保留
    if not (any(k in norm for k in CONTEXT_WORDS) or (idol and idol in title)
            or re.search(rf"(?<![0-9A-Za-z]){re.escape(card_number)}(?![0-9])", norm, re.I)):
        return "no_context"
    if card_name and card_name not in title:
        # カード名がそのままタイトルに無い出品は、別カードやアクセ単体などの
        # 可能性があるため採用しない（確信が持てないものは入れない）
        return "name_mismatch"
    if is_parallel:
        if not is_parallel_title(title):
            return "not_parallel"
    elif is_parallel_title(title):
        return "parallel"
    if not card_number.upper().startswith("EP") and any(k in title for k in PROMO_KEYWORDS):
        return "promo"
    if any(k in title for k in OTHER_SERIES_KEYWORDS) or OLD_CODE_RE.search(title) or OLD_CODE2_RE.search(norm):
        return "other_series"
    # ER のカード名のすぐ後ろに部位の名前 → 旧アイカツの部位ごとのカード
    if rarity == "ER" and card_name and re.search(re.escape(card_name) + r"\s*(?:" + "|".join(ER_PART_SUFFIX) + ")", title):
        return "other_card"
    # レアリティの食い違い（ER のカードに PR・プレミアム、PR のカードに単独の R・N）
    if rarity == "ER" and (re.search(r"(?<![A-Za-z])PR(?![A-Za-z])", norm) or "プレミアム" in norm) \
            and not (re.search(r"(?<![A-Za-z])ER(?![A-Za-z])", norm) or "アンコール" in norm):
        return "other_rarity"
    if rarity == "PR" and LONE_RN_RE.search(norm) and not re.search(r"(?<![A-Za-z])PR(?![A-Za-z])", norm):
        return "other_rarity"
    own_part = next((w for w in PART_WORDS if card_name.endswith(w)), None)
    if own_part and any(w not in card_name and w in title for w in PART_WORDS):
        return "other_card"
    # 自分の名前に含まれる名前（「ピンクステージベスト」と「…ベスト&スカート」）は数えない
    if any(n and n != card_name and n not in card_name and n in title for n in other_names):
        return "other_card"
    # このカード以外の番号が書いてある（別カード・別シリーズ・まとめ）
    for prefix, num in CARD_NUMBER_RE.findall(title):
        if not _same_number(f"{prefix}-{num}", card_number):
            return "other_number"
    if price <= 0:
        return "invalid_price"
    if shop_price and not (shop_price * SHOP_BAND_LOW <= price <= shop_price * SHOP_BAND_HIGH):
        return "shop_band"
    if unclear_parallel:
        return "unclear_parallel"
    return None


def _exclusion_reason(
    listing: FleaListing, card: Card, other_names: tuple[str, ...], shop_ref: dict[int, int] | None = None,
    unclear_parallel: bool = False,
) -> str | None:
    return exclusion_reason(
        listing.title or "",
        listing.price,
        card.name or "",
        card.official_code.split("_")[0],
        other_names,
        is_parallel=card.is_parallel,
        shop_price=(shop_ref or {}).get(card.id),
        rarity=card.code_suffix,
        idol=card.idol_name,
        unclear_parallel=unclear_parallel,
    )


def load_shop_ref(db, cards: list[Card]) -> dict[int, int]:
    """カードの id → 店（フルアヘッド）のいちばん新しい値段。パラレル版のカードは、
    通常版の行の is_parallel=true の値段（shop_prices はパラレル版も通常版の card_pk で持つ）。"""
    by_code = {c.official_code: c for c in cards}
    latest: dict[tuple[int, bool], tuple[dt.date, int]] = {}
    for sp in db.execute(select(ShopPrice)).scalars():
        key = (sp.card_pk, sp.is_parallel)
        if key not in latest or sp.date > latest[key][0]:
            latest[key] = (sp.date, sp.price)
    ref: dict[int, int] = {}
    for c in cards:
        normal = by_code.get(base_code(c.official_code)) if c.is_parallel else c
        if normal is None:
            continue
        hit = latest.get((normal.id, c.is_parallel))
        if hit:
            ref[c.id] = hit[1]
    return ref


def base_code(code: str) -> str:
    """パラレル版の official_code（"E1-01_PR_p1"）から通常版の番号（"E1-01_PR"）を出す。"""
    return re.sub(r"_p\d+$", "", code)


def target_card(listing_title: str, card: Card, parallel_of: dict[str, Card], desc_note: str | None = None) -> Card:
    """この出品をどのカードの出品として記録するか。

    通常版の検索で見つかった「パラレル」入りの出品は、パラレル版のカードがあればそちらへ。
    タイトルに無くても、商品説明に「パラレル」と書いてあれば（desc_note='parallel'）パラレル版へ（2026-12-17）。
    """
    if not card.is_parallel and (is_parallel_title(listing_title) or desc_note == "parallel"):
        return parallel_of.get(card.official_code, card)
    return card


def today_jst() -> dt.date:
    return dt.datetime.now(ZoneInfo(settings.tz)).date()


def run(*, codes: list[str] | None = None, dry_run: bool = False, series: str | None = None) -> dict:
    now = dt.datetime.now(dt.timezone.utc)
    today = today_jst()
    stats: dict = {
        "cards_processed": 0,
        "listings_found": 0,
        "adopted": 0,
        "excluded": 0,
        "requests": 0,
        "cards_with_price": 0,
        "cards_without_price": 0,
    }

    with batch_run(JOB_NAME) as ctx:
        with session_scope() as db:
            stmt = select(Card).where(
                Card.is_active.is_(True),
                Card.code_suffix.in_(TARGET_SUFFIXES),
                # パラレル版は別カードとして図鑑に載せるが、フリマの相場は通常版だけ追う
                Card.is_parallel.is_(False),
                # 名前がまだ無いカード（新しい弾が自動で入った直後）は検索できないので待つ。
                # 番号で検索しても別のカードばかり拾うため（2026-11-15）
                Card.name.is_not(None),
            )
            if codes:
                stmt = stmt.where(Card.official_code.in_(codes))
            # 弾をしぼる（2026-12-16〜、2弾の発売日に15時・20時の値段を取るため。ユーザー指示「明日だけ動かすようにできない？限定的に」）
            if series:
                stmt = stmt.where(Card.series_code == series)
            cards = db.execute(stmt).scalars().all()
            if not codes:
                waiting = [c for c in cards if c.series_code in SERIES_START and today < SERIES_START[c.series_code]]
                if waiting:
                    logger.info("発売前なので検索しない: %d 枚（%s）", len(waiting),
                                ", ".join(f"{k} は {v:%m/%d} から" for k, v in SERIES_START.items()))
                    cards = [c for c in cards if c not in waiting]
            # 通常版の番号 → パラレル版のカード（同じ番号に2枚以上あれば決められないので使わない）
            parallel_cards = db.execute(
                select(Card).where(Card.is_active.is_(True), Card.is_parallel.is_(True))
            ).scalars().all()
            counts: dict[str, int] = {}
            for p in parallel_cards:
                counts[base_code(p.official_code)] = counts.get(base_code(p.official_code), 0) + 1
            parallel_of = {
                base_code(p.official_code): p
                for p in parallel_cards
                if counts[base_code(p.official_code)] == 1
            }
            # 店の値段（フルアヘッド）。出品の値段の幅を決める物差し
            shop_ref = load_shop_ref(db, db.execute(select(Card)).scalars().all())
            # R・Nも含めた図鑑の全カード名（別カードの名前が入った出品を見分ける）
            all_names = tuple(
                n for n in db.execute(select(Card.name).where(Card.name.is_not(None))).scalars() if n
            )

        if not cards:
            logger.warning("対象カード(ER/PR)が見つかりませんでした")
            ctx.stats = stats
            return stats

        logger.info("対象 %d 枚（ER・PRのみ）", len(cards))

        with YahooFleaCollector() as collector:
            for card in cards:
                keyword = card.name or card.official_code
                try:
                    # 販売中が終わって売り切れが出てくるページまで読む（2026-12-06）。以前は2ページ（200件）で
                    # 打ち切っていて、26枚とも毎晩200件ちょうどだった。3ページ目以降の販売中を見落とし、
                    # 売れた出品も検索の「売り切れ」に届かず、商品ページの確かめ（1晩80件）待ちが 2,041件たまり、
                    # 画面に「販売中」のまま出ていた（ユーザー指摘「アイカツがおかしい」）。上限は10ページ
                    listings = collector.search_all(keyword, max_pages=MAX_SEARCH_PAGES, until_sold=True)
                except CrawlError as exc:
                    ctx.log(
                        f"{JOB_NAME}.search",
                        LogStatus.FAILED,
                        card_pk=card.id,
                        message=f"{type(exc).__name__}: {exc}",
                    )
                    continue

                stats["cards_processed"] += 1
                stats["listings_found"] += len(listings)

                parallel_card = parallel_of.get(card.official_code)

                if dry_run:
                    adopted = []
                    adopted_parallel = []
                    for l in listings:
                        tgt = target_card(l.title or "", card, parallel_of)
                        unclear = needs_desc_check(l.title or "", l.price, card, parallel_card is not None, shop_ref.get(card.id),
                                                   shop_ref.get(parallel_card.id) if parallel_card is not None else None)
                        if _exclusion_reason(l, tgt, all_names, shop_ref, unclear_parallel=unclear) is None:
                            (adopted_parallel if tgt.is_parallel else adopted).append(l)
                    logger.info(
                        "dry-run %s (%s): %d件中 %d件採用見込み／パラレル版 %d件",
                        card.official_code, keyword, len(listings), len(adopted), len(adopted_parallel),
                    )
                    stats["adopted"] += len(adopted) + len(adopted_parallel)
                    stats["adopted_parallel"] = stats.get("adopted_parallel", 0) + len(adopted_parallel)
                    stats["excluded"] += len(listings) - len(adopted) - len(adopted_parallel)
                    continue

                # タイトルに「パラレル」が無い高い出品は、商品説明も読む（2026-12-17）。
                # 商品ページを開くあいだ DB の処理を開けっぱなしにしないよう、先に読んでおく
                with session_scope() as db:
                    known_desc = dict(db.execute(
                        select(SaleListing.external_id, SaleListing.desc_note).where(
                            SaleListing.source == SaleSource.YAHOO_FLEA,
                            SaleListing.external_id.in_([x.item_id for x in listings]),
                        )
                    ).all())
                for listing in listings:
                    if (listing.is_open and known_desc.get(listing.item_id) is None
                            and needs_desc_check(listing.title or "", listing.price, card,
                                                 parallel_card is not None, shop_ref.get(card.id),
                                                 shop_ref.get(parallel_card.id) if parallel_card is not None else None)
                            and _exclusion_reason(listing, card, all_names, shop_ref) is None):
                        try:
                            detail = collector.fetch_item(listing.item_id)
                            known_desc[listing.item_id] = desc_note_of(detail.description) if detail else "gone"
                            stats["desc_read"] = stats.get("desc_read", 0) + 1
                        except Exception as exc:  # noqa: BLE001 - 読めなければ保留のまま
                            logger.warning("商品説明を読めなかった item=%s: %s", listing.item_id, exc)

                # カードごとの採用価格（通常版と、あればパラレル版）
                adopted_prices: dict[int, list[int]] = {card.id: []}
                if parallel_card is not None:
                    adopted_prices[parallel_card.id] = []
                with session_scope() as db:
                    # 検索結果に「売り切れ」で出てきた出品は、記録済みならその場で売切にする
                    # （商品ページを開かずに済む。2026-11-11、ユーザー指摘「販売中のやつが売り切れのやつが結構ある」）
                    sold_ids = [x.item_id for x in listings if x.is_sold]
                    if sold_ids:
                        res = db.execute(
                            update(SaleListing)
                            .where(
                                SaleListing.source == SaleSource.YAHOO_FLEA,
                                SaleListing.external_id.in_(sold_ids),
                                SaleListing.listing_status.in_([ListingStatus.OPEN, ListingStatus.UNKNOWN]),
                            )
                            .values(listing_status=ListingStatus.SOLD, sold_at=now, resolved_at=now)
                        )
                        stats["marked_sold_from_search"] = stats.get("marked_sold_from_search", 0) + (res.rowcount or 0)
                    for listing in listings:
                        if not listing.is_open:
                            continue
                        desc_note = known_desc.get(listing.item_id)
                        check = needs_desc_check(listing.title or "", listing.price, card,
                                                 parallel_card is not None, shop_ref.get(card.id),
                                                 shop_ref.get(parallel_card.id) if parallel_card is not None else None)
                        tgt = target_card(listing.title or "", card, parallel_of, desc_note)
                        unclear = check and desc_note not in ("parallel", "normal")
                        reason = _exclusion_reason(listing, tgt, all_names, shop_ref, unclear_parallel=unclear)
                        is_adopted = reason is None
                        if is_adopted:
                            adopted_prices[tgt.id].append(listing.price)
                            stats["adopted"] += 1
                            if tgt.is_parallel:
                                stats["adopted_parallel"] = stats.get("adopted_parallel", 0) + 1
                        else:
                            stats["excluded"] += 1

                        values = {
                            "card_pk": tgt.id,
                            "source": SaleSource.YAHOO_FLEA,
                            "external_id": listing.item_id,
                            "title": listing.title,
                            "price": listing.price,
                            "url": listing.url,
                            "listing_status": ListingStatus.OPEN,
                            "is_adopted": is_adopted,
                            "exclusion_reason": reason,
                            "desc_note": desc_note,
                            "item_condition": listing.condition,
                            "condition_grade": classify(listing.condition),
                            "last_seen_at": now,
                            # 検索で販売中に見えたので、前に確かめた印（取引中など）は消す
                            "resolved_at": None,
                        }
                        stmt = insert(SaleListing).values(**values)
                        # 同じ出品が別のカードの検索でも見つかることがある。そのときに
                        # 別のカードの物差しで判定を上書きしないよう、同じカードの行だけ
                        # 更新する（2026-10-30、元のカードでは採用なのに、隣のカードの
                        # 検索で「名前が無い」と除外に書き換わっていた）
                        stmt = stmt.on_conflict_do_update(
                            constraint="uq_sale_listings_source_external_id",
                            set_={k: stmt.excluded[k] for k in values if k not in {"card_pk", "source", "external_id"}},
                            where=SaleListing.card_pk == stmt.excluded.card_pk,
                        )
                        db.execute(stmt)

                    for pk, prices in adopted_prices.items():
                        average = asking_average(prices)
                        if average is not None:
                            stats["cards_with_price"] += 1
                        else:
                            stats["cards_without_price"] += 1

                        price_stmt = insert(DailyPrice).values(
                            card_pk=pk,
                            date=today,
                            average_asking_price=average,
                            asking_count=len(prices),
                        )
                        price_stmt = price_stmt.on_conflict_do_update(
                            constraint="uq_daily_prices_card_date_grade",
                            set_={
                                "average_asking_price": price_stmt.excluded.average_asking_price,
                                "asking_count": price_stmt.excluded.asking_count,
                            },
                        )
                        db.execute(price_stmt)

            stats["requests"] = collector.request_count

        # 状態（すべて・美品・傷あり）別の日次相場と、売れた価格の統計を書く（日輪と同じ、0005）
        if not dry_run:
            with session_scope() as db:
                pks = [c.id for c in cards] + [parallel_of[c.official_code].id for c in cards if c.official_code in parallel_of]
                daily_pricing.compute(db, card_pks=pks, dates=[today])

        ctx.log(
            f"{JOB_NAME}",
            LogStatus.SUCCESS,
            fetched_count=stats["listings_found"],
            adopted_count=stats["adopted"],
            excluded_count=stats["excluded"],
            message=(
                f"cards={stats['cards_processed']} priced={stats['cards_with_price']} "
                f"requests={stats['requests']}"
            ),
        )
        ctx.stats = stats

    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="ER・PRカードのYahoo!フリマ相場を記録します")
    parser.add_argument("--code", action="append", dest="codes", help="対象official_code（複数可）")
    parser.add_argument("--dry-run", action="store_true", help="保存せずに数えるだけ")
    parser.add_argument("--series", help="対象を弾でしぼる（例: E2）")
    args = parser.parse_args()

    logging.basicConfig(
        level=settings.log_level, format="%(asctime)s %(levelname)-5s [%(name)s] %(message)s"
    )
    logging.getLogger("httpx").setLevel(logging.WARNING)

    stats = run(codes=args.codes, dry_run=args.dry_run, series=args.series)
    print("---- 結果 ----")
    for key, value in stats.items():
        print(f"{key:20s}: {value}")


if __name__ == "__main__":
    main()
