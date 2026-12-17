"""相場ランキング動画（CmRankLive）のデータを作る（2026-12-16〜、アイカツ2弾の動画）。

    python tools/make_rank_data.py --series E2   # 2弾の ER・PR（通常版もパラレル版も）
    python tools/make_rank_data.py               # 全部の弾の ER・PR（通常版もパラレル版も）

公開サイトの作り置きのカードのページだけを読む（GitHub Actions も DB も使わない。make_diff_data.py の card() を使う）。
値動きのチップは「前日比」（グラフの最後の点と、その1つ前の日の点）。前の日の点が無いカードは出さない。

書き出すもの:
  - src/rank.json             動画が読むデータ
  - public/cards/<コード>.webp カードの絵（.gitignore 済み。リポジトリには入れない）
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_diff_data  # noqa: E402
from make_diff_data import ROOT, card  # noqa: E402

_cache: dict[str, bytes] = {}
_raw_get = make_diff_data.get


def get(path: str) -> bytes:
    """同じページを何度も読まない（カードのページは相場・ショップの値段・名前で3回使う）"""
    if path not in _cache:
        _cache[path] = _raw_get(path)
    return _cache[path]


make_diff_data.get = get  # card() も同じキャッシュを使う

TOP = 10
NUM = {"E1": ("1弾", "いちだん"), "E2": ("2弾", "にだん"), "E3": ("3弾", "さんだん")}


def shop_price(code: str) -> int | None:
    """カードのページの「ショップ参考価格」（フルアヘッド）。パラレル版は通常版のページの「パラレル版 ◯円」
    （2026-12-17〜、ユーザー指示「ショップ価格も取り入れてランキング動画作成しなおして」）"""
    base = re.sub(r"_p\d+$", "", code)
    html = get(f"/cards/{base}").decode("utf-8")
    if base != code:
        m = re.search(r"パラレル版 <!-- -->([\d,]+)円", html)
    else:
        m = re.search(r'shop-ref-price">([\d,]+)円', html) or re.search(r"ショップ参考価格（.{0,400}?>([\d,]+)円<", html, re.S)
    return int(m.group(1).replace(",", "")) if m else None


def all_codes(series: str | None) -> list[str]:
    """図鑑の全カード（N・R もふくむ）。サイトマップにはフリマの相場があるカードしか無いので、
    カードマスタの CSV から取る（2026-12-17〜、ユーザー指示「販売ショップも、トータルした全てのカードにしてくれ
    フリマで出てないやつ適用されてないじゃん」）"""
    import csv
    path = os.path.join(ROOT, "..", "backend", "data", "card_master_add.csv")
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    return sorted(r["official_code"] for r in rows
                  if re.match(rf"{series or '(E[0-9]+)'}-[0-9]+_", r["official_code"]))


def basic(code: str) -> dict | None:
    """フリマの相場が無いカードの名前・アイドル・向き（カードのページから）"""
    html = get(f"/cards/{code}").decode("utf-8").replace('\\"', '"')
    name = re.search(r'"code_suffix":"(\w+)","rarity":"[^"]*","name":"([^"]+)"', html)
    if not name:
        return None
    idol = re.search(r'"idol_name":"([^"]*)"', html)
    land = re.search(r'"is_landscape":(true|false)', html)
    return {"code": code, "rarity": name.group(1), "name": name.group(2), "idol": idol.group(1) if idol else "",
            "wide": bool(land and land.group(1) == "true"), "current": None, "asking_count": 0, "series": []}


def codes(series: str | None) -> list[str]:
    xml = get("/sitemap.xml").decode("utf-8")
    pat = rf"/cards/({series or '[A-Z0-9]+'}-[0-9]+_(?:ER|PR)(?:_p1)?)<"
    return sorted(set(re.findall(pat, xml)))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--series")
    ap.add_argument("--min", type=int, default=5, help="これより少ないときは作らない")
    # この時刻の値段を残す（2026-12-16〜、2弾の発売日。20時の動画が make_diff_data.py --prev-snap でくらべる）
    ap.add_argument("--save-snap")
    ap.add_argument("--no-shop", action="store_true", help="フリマの相場のあるカードだけで順位をつける")
    # 「20時」のように、同じ日の何時の相場かを見出しに出す（2026-12-17〜、ユーザー指示「20時の相場ランキングですという形で」）
    ap.add_argument("--time-label")
    ap.add_argument("--time-read")
    args = ap.parse_args()
    flea_codes = set(codes(args.series))
    cards = [c for c in (card(x) for x in sorted(flea_codes)) if c and c["current"]]
    # 値段がまちがっているとわかったカードを外す（環境変数 EXCLUDE_CODES、カンマ区切り。2026-12-17、
    # 2弾のトロピカルバスケットシューズ（通常版）に別のゲーム「アイプリ」の同じ名前のカードの出品がまざっていた）
    skip = {x for x in os.environ.get("EXCLUDE_CODES", "").split(",") if x}
    cards = [c for c in cards if c["code"] not in skip]
    today = max(p["date"] for c in cards for p in c["series"])
    # 3日より前で止まっているカードは外す（発売前に数日だけ出品があった2弾のカードなど。2026-12-16）
    jst_today = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()
    fresh = (jst_today - dt.timedelta(days=3)).isoformat()
    cards = [c for c in cards if c["series"] and c["series"][-1]["date"] >= fresh]
    for c in cards:
        c["basis"] = "flea"
    # フリマの相場が無いカードは、ショップの値段で順位に入れる（2026-12-17〜）
    have = {c["code"] for c in cards}
    snap_cards = list(cards)  # 20時の比較に残すのはフリマの値段だけ
    if not args.no_shop:
        for code in all_codes(args.series):
            if code in have or code in skip:
                continue
            sp = shop_price(code)
            if not sp:
                continue
            b = (card(code) if code in flea_codes else None) or basic(code)
            if b:
                b.update({"current": sp, "basis": "shop", "series": []})
                cards.append(b)
    cards.sort(key=lambda c: -c["current"])
    if len(cards) < args.min:
        print(json.dumps({"skip": f"値段の出ているカードが{len(cards)}枚しかない"}, ensure_ascii=False))
        sys.exit(3)
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    items = []
    for i, c in enumerate(cards[:TOP]):
        path = os.path.join(ROOT, "public", "cards", f"{c['code']}.webp")
        if not os.path.exists(path):
            open(path, "wb").write(get(f"/img/cards/{c['code']}/front-large.webp"))
        ser = c["series"]
        prev = (dt.date.fromisoformat(today) - dt.timedelta(days=1)).isoformat()
        a = next((p["price"] for p in ser if p["date"] == prev), None)
        b = next((p["price"] for p in ser if p["date"] == today), None)
        items.append({
            "rank": i + 1,
            "code": c["code"],
            "name": c["name"],
            "idol": c["idol"],
            "rarity": c["rarity"],
            "parallel": c["code"].endswith("_p1"),
            "wide": c["wide"],
            "price": c["current"],
            "asking_count": c["asking_count"],
            "change": round((b - a) / a * 100, 1) if a and b else None,
            "basis": c["basis"],
            "shop": shop_price(c["code"]) if c["basis"] == "flea" else None,
        })
    label, read = NUM.get(args.series, (args.series, args.series)) if args.series else ("", "")
    d = dt.date.fromisoformat(today)
    out = {
        "date": today,
        "series": args.series,
        "as_of_label": f"{d.year}年{d.month}月{d.day}日{(' ' + args.time_label) if args.time_label else ''}時点",
        "title": f"{label} 相場ランキング" if label else "全カード 相場ランキング",
        "big": ([f"{label} {args.time_label}の", "相場ランキング"] if args.time_label else [f"{label}相場", "ランキング"]) if label else ["全カード相場", "ランキング"],
        "read": (f"{read}の、{args.time_read}の相場ランキング" if args.time_read else f"{read}の相場ランキング") if label else "ぜんぶのカードの、相場ランキング",
        "chip_label": "前日比",
        "items": items,
    }
    json.dump(out, open(os.path.join(ROOT, "src", "rank.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if args.save_snap:
        # TOP10 だけでなく、値段の出ている全部のカード（20時に TOP10 が入れかわっても比べられるように）
        json.dump({"date": today, "items": [{"code": c["code"], "name": c["name"], "price": c["current"]} for c in snap_cards]},
                  open(os.path.join(ROOT, "src", "snapshots", f"{args.save_snap}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for x in items:
        print(f"{x['rank']:2d} {x['code']:14s} {x['name']:18s} {x['price']:>7,} {x['basis']} 件{x['asking_count']} 前日比{x['change']} 店{x['shop']}")


if __name__ == "__main__":
    main()
