"""出品の判定を付け直し、日次の平均を計算し直す（カドソバの rejudge と同じ役目）。

    python -m app.jobs.rejudge_listings --dry-run   # 何件が採用から外れるか／採用に変わるか数えるだけ
    python -m app.jobs.rejudge_listings             # 書き換える

外部サイトへは一切アクセスしない。保存済みのタイトル・価格に、いまの判定
ルール（jobs/track_prices.py の exclusion_reason）を当て直すだけ。

日次の平均（daily_prices）は、その日に販売中だった採用出品から計算し直す。
「その日に販売中だった」は、最初に見た日〜最後に見た日（日本時間）の
範囲にその日が入る出品とする（毎日の記録は、その日に見つかった出品を
last_seen_at に上書きしていくため）。

パラレル版: 通常版のカードに保存されている「パラレル」入りの出品は、パラレル版の
カードがあればそちらへ付け替え（card_pk を変える）、パラレル版の物差しで判定する。
パラレル版のカードの日次の行がまだ無い日は、通常版に日次の行がある日のぶんを作る。

除外→採用が増えるときは、たいていルールのほうが間違っている。
dry-run の結果を見てから本番を流す。
"""

from __future__ import annotations

import argparse
import datetime as dt
import logging
import re
from collections import Counter, defaultdict
from zoneinfo import ZoneInfo

from sqlalchemy import insert, select, update

from app.config import settings
from app.db import session_scope
from app.jobs.track_prices import (
    MIN_SAMPLES_FOR_AVERAGE,
    asking_average,
    base_code,
    desc_note_of,
    exclusion_reason,
    load_shop_ref,
    needs_desc_check,
    target_card,
)
from app.models import Card, DailyPrice, ListingStatus, SaleListing

logger = logging.getLogger(__name__)
JST = ZoneInfo("Asia/Tokyo")


def read_descriptions(limit: int, dry_run: bool, stats: Counter) -> dict[int, str]:
    """タイトルに「パラレル」が無い高い出品の商品説明を読む（2026-12-17〜）。

    候補は、タイトルの決まりでは採用になる販売中の出品だけ（まとめ売りなど、もともと外れるものは読まない）。
    商品ページを開くあいだ DB の処理を開けっぱなしにしない（Neon に切られる。resolve_listings と同じ）。
    掲載が終わっていた・売れていた出品は、その状態も記録する。数えるだけのときは保存しない。
    """
    from app.collectors.yahoo_flea import YahooFleaCollector

    with session_scope() as db:
        cards = {c.id: c for c in db.execute(select(Card)).scalars()}
        by_code = {c.official_code: c for c in cards.values()}
        all_names = tuple(c.name for c in cards.values() if c.name)
        shop_ref = load_shop_ref(db, list(cards.values()))
        parallel_codes = {base_code(c.official_code) for c in cards.values() if c.is_parallel and c.is_active}
        todo = []
        for l in db.execute(select(SaleListing).where(
                SaleListing.listing_status == ListingStatus.OPEN, SaleListing.desc_note.is_(None))).scalars():
            card = cards.get(l.card_pk)
            normal = by_code.get(base_code(card.official_code)) if card else None
            par = by_code.get(base_code(normal.official_code) + "_p1") if normal else None
            if not normal or not needs_desc_check(l.title, l.price, normal, base_code(normal.official_code) in parallel_codes,
                                                  shop_ref.get(normal.id), shop_ref.get(par.id) if par else None):
                continue
            # タイトルの決まりだけで外れるものは読まない
            if exclusion_reason(l.title, l.price, normal.name or "", normal.official_code.split("_")[0], all_names,
                                shop_price=shop_ref.get(normal.id), rarity=normal.code_suffix,
                                idol=normal.idol_name) is not None:
                continue
            todo.append((l.id, l.external_id, l.price, l.title))
    todo.sort(key=lambda x: -x[2])
    stats["説明を読む候補"] = len(todo)
    notes: dict[int, str] = {}
    now = dt.datetime.now(dt.timezone.utc)
    with YahooFleaCollector() as collector:
        for lid, ext, price, title in todo[:limit]:
            try:
                detail = collector.fetch_item(ext)
            except Exception as exc:  # noqa: BLE001
                logger.warning("商品説明を読めなかった %s: %s", ext, exc)
                continue
            if detail is None:
                note, status = "gone", ListingStatus.WITHDRAWN
            elif detail.is_sold:
                note, status = desc_note_of(detail.description), ListingStatus.SOLD
            else:
                note, status = desc_note_of(detail.description), None
            notes[lid] = note
            stats[f"説明:{note}"] += 1
            if status:
                stats[f"説明を読んだら:{status}"] += 1
            logger.info("説明 %s %d円 → %s%s  %s", ext, price, note, f"（{status}）" if status else "", title)
            if dry_run:
                continue
            with session_scope() as db:
                row = db.get(SaleListing, lid)
                if row is not None:
                    row.desc_note = note
                    if status:
                        row.listing_status = status
                        row.resolved_at = now
    return notes


def run(*, dry_run: bool, read_desc: int = 0) -> dict:
    stats: Counter = Counter()
    desc_new = read_descriptions(read_desc, dry_run, stats) if read_desc else {}
    with session_scope() as db:
        cards = {c.id: c for c in db.execute(select(Card)).scalars()}
        all_names = tuple(c.name for c in cards.values() if c.name)
        listings = db.execute(select(SaleListing)).scalars().all()
        shop_ref = load_shop_ref(db, list(cards.values()))

        # 通常版の番号 → パラレル版のカード（同じ番号に2枚以上あれば使わない）
        parallel_list = [c for c in cards.values() if c.is_parallel and c.is_active]
        counts = Counter(base_code(c.official_code) for c in parallel_list)
        parallel_of = {
            base_code(c.official_code): c for c in parallel_list if counts[base_code(c.official_code)] == 1
        }

        by_code = {c.official_code: c for c in cards.values()}
        changes = []
        touched: set[int] = set()
        for l in listings:
            card = cards.get(l.card_pk)
            if card is None:
                continue
            desc = desc_new.get(l.id, l.desc_note)
            # 判定は通常版から始める（パラレル版へは、タイトルか説明に「パラレル」があるときだけ移す）
            normal = by_code.get(base_code(card.official_code)) or card
            tgt = target_card(l.title, normal, parallel_of, desc)
            par = parallel_of.get(base_code(normal.official_code))
            check = needs_desc_check(l.title, l.price, normal, par is not None,
                                     shop_ref.get(normal.id), shop_ref.get(par.id) if par else None)
            reason = exclusion_reason(
                l.title,
                l.price,
                tgt.name or "",
                tgt.official_code.split("_")[0],
                all_names,
                is_parallel=tgt.is_parallel,
                shop_price=shop_ref.get(tgt.id),
                rarity=tgt.code_suffix,
                idol=tgt.idol_name,
                unclear_parallel=check and desc not in ("parallel", "normal"),
            )
            adopted = reason is None
            if tgt.id != card.id:
                stats["パラレル版へ付け替え"] += 1
                logger.info(
                    "付け替え %s → %s [%s] %d円 %s",
                    card.official_code, tgt.official_code, reason or "採用", l.price, l.title,
                )
            if adopted != l.is_adopted:
                key = "採用→除外" if l.is_adopted else "除外→採用"
                stats[key] += 1
                logger.info("%s %s [%s] %d円 %s", key, tgt.official_code, reason, l.price, l.title)
            elif reason != l.exclusion_reason:
                stats["除外理由だけ変わる"] += 1
            stats["採用" if adopted else f"除外:{reason}"] += 1
            if tgt.is_parallel:
                stats["パラレル版で採用" if adopted else "パラレル版で除外"] += 1
            changes.append(
                {"id": l.id, "card_pk": tgt.id, "is_adopted": adopted, "exclusion_reason": reason, "desc_note": desc}
            )
            # 日次の平均を計算し直すのは、採用の出入りがあったカードだけ。保存している
            # 出品の値段は最新の値段に上書きされているので、関係ないカードの過去の日まで
            # 計算し直すと、過去の平均が今の値段で少しずつずれてしまう
            if adopted:
                if not l.is_adopted or tgt.id != card.id:
                    touched.add(tgt.id)
            if l.is_adopted and (not adopted or tgt.id != card.id):
                touched.add(card.id)

        # パラレル版で採用する出品の確かめ用（カードごとの件数・値段の幅と、怪しい書き方）
        suspicious_re = re.compile(r"ではな|じゃな|なし|無し|以外|通常|ノーマル|ない")
        by_parallel = defaultdict(list)
        listing_by_id = {l.id: l for l in listings}
        for ch in changes:
            l = listing_by_id[ch["id"]]
            pcard = cards.get(ch["card_pk"])
            if pcard is not None and pcard.is_parallel and ch["is_adopted"]:
                by_parallel[pcard.official_code].append(l)
        for code in sorted(by_parallel):
            ls = sorted(by_parallel[code], key=lambda x: x.price)
            prices = [x.price for x in ls]
            logger.info(
                "パラレル版 %s 採用 %d件: 最安 %d円 / 中央 %d円 / 最高 %d円",
                code, len(ls), prices[0], prices[len(prices) // 2], prices[-1],
            )
            for x in ls[:2] + ls[-2:]:
                logger.info("    端の出品 %d円 %s", x.price, x.title)
            for x in ls:
                if suspicious_re.search(x.title):
                    logger.info("    要確認 %d円 %s", x.price, x.title)

        # 日次の平均を計算し直す（既にある日付の行だけ）
        new_pk = {ch["id"]: ch["card_pk"] for ch in changes}
        adopted_ids = {ch["id"] for ch in changes if ch["is_adopted"]}
        by_card = defaultdict(list)
        for l in listings:
            if l.id in adopted_ids and l.listing_status == ListingStatus.OPEN:
                first = l.first_seen_at.astimezone(JST).date()
                last = l.last_seen_at.astimezone(JST).date()
                by_card[new_pk.get(l.id, l.card_pk)].append((first, last, l.price))

        # 付け直すのは「すべて」の行だけ（美品・傷ありの行は相場の計算が作る、0005）
        daily = db.execute(select(DailyPrice).where(DailyPrice.condition_grade == "all")).scalars().all()

        # パラレル版のカードの日次の行が無い日は、通常版に行がある日のぶんを作る
        have = {(row.card_pk, row.date) for row in daily}
        base_dates = defaultdict(set)
        for row in daily:
            base_dates[row.card_pk].add(row.date)
        new_rows = []
        for code, pcard in parallel_of.items():
            base = next((c for c in cards.values() if c.official_code == code), None)
            if base is None:
                continue
            for date in sorted(base_dates.get(base.id, ())):
                if (pcard.id, date) in have:
                    continue
                prices = [p for first, last, p in by_card.get(pcard.id, []) if first <= date <= last]
                average = asking_average(prices)
                stats["パラレル版の日次を新しく作る"] += 1
                logger.info(
                    "日次(新) %s %s: %s円(%d件)", pcard.official_code, date, average, len(prices)
                )
                new_rows.append(
                    {
                        "card_pk": pcard.id,
                        "date": date,
                        "average_asking_price": average,
                        "asking_count": len(prices),
                    }
                )
        price_changes = []
        for row in daily:
            if row.card_pk not in touched:
                continue
            prices = [p for first, last, p in by_card.get(row.card_pk, []) if first <= row.date <= last]
            average = asking_average(prices)
            if average != row.average_asking_price or len(prices) != row.asking_count:
                stats["日次平均が変わる行"] += 1
                card = cards.get(row.card_pk)
                logger.info(
                    "日次 %s %s: %s円(%d件) → %s円(%d件)",
                    card.official_code if card else row.card_pk, row.date,
                    row.average_asking_price, row.asking_count, average, len(prices),
                )
                price_changes.append(
                    {"id": row.id, "average_asking_price": average, "asking_count": len(prices)}
                )

        if dry_run:
            logger.info("dry-run なので書き換えません")
            return dict(stats)
        if changes:
            db.execute(update(SaleListing), changes)
        if price_changes:
            db.execute(update(DailyPrice), price_changes)
        if new_rows:
            db.execute(insert(DailyPrice), new_rows)
    return dict(stats)


def main() -> None:
    parser = argparse.ArgumentParser(description="出品の判定を付け直し、日次の平均を計算し直す")
    parser.add_argument("--dry-run", action="store_true", help="数えるだけ（書き換えない）")
    parser.add_argument("--read-desc", type=int, default=0, help="商品説明を読む件数の上限（1件約4秒）")
    args = parser.parse_args()
    logging.basicConfig(
        level=settings.log_level, format="%(asctime)s %(levelname)-5s [%(name)s] %(message)s"
    )
    for key, value in sorted(run(dry_run=args.dry_run, read_desc=args.read_desc).items()):
        print(f"{key:20s}: {value}")


if __name__ == "__main__":
    main()
