"""「前回からどれだけ動いた？」動画（CmDiff）のデータを作る（2026-11-17〜、カドソバの cm/tools/make_diff_data.py と同じ考え方）。

    python tools/make_diff_data.py                 # 前回 = src/snapshots の一番新しいもの
    python tools/make_diff_data.py --prev 2026-11-15

対象はパラレル版（ER・PR）の相場ランキング（前回の動画 CmRanking と同じ顔ぶれ）。
公開サイトの作り置きのカードのページだけを読む（GitHub Actions も DB も使わない）:
  - 推移（ページのグラフと同じ点）と今の金額（current）
  - 名前・アイドル・横向きか
  - カードの絵: サイトが自前で配っている /aikatsu/img/cards/…（公式の画像サーバーには行かない）

書き出すもの:
  - src/diff.json             動画が読むデータ
  - src/snapshots/<今日>.json  今日の順位と金額（次回の「前回」になる）
  - public/cards/<コード>.webp カードの絵（.gitignore 済み。リポジトリには入れない）
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import urllib.request

SITE = "https://kadosoba.com/aikatsu"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
SNAP = os.path.join(ROOT, "src", "snapshots")
UA = "kadosoba-video (own site)"
GRAPH_DAYS = 14
TOP = 10


def get(path: str) -> bytes:
    req = urllib.request.Request(SITE + path, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def parallel_codes() -> list[str]:
    xml = get("/sitemap.xml").decode("utf-8")
    return sorted(set(re.findall(r"/cards/([A-Z0-9-]+_[A-Z]+_p1)<", xml)))


def card(code: str) -> dict | None:
    html = get(f"/cards/{code}").decode("utf-8").replace('\\"', '"')
    name = re.search(r'"code_suffix":"(\w+)","rarity":"[^"]*","name":"([^"]+)"', html)
    idol = re.search(r'"idol_name":"([^"]*)"', html)
    land = re.search(r'"is_landscape":(true|false)', html)
    # ページのグラフの点（販売中の平均）と、見出しの金額
    m = re.search(r'"series":\[(.*?)\],"current":(\d+|null),"basis":"(\w+)","askingCount":(\d+)', html)
    if not (name and m):
        return None
    pts = [{"date": d, "price": int(p)} for d, p in re.findall(r'"date":"(\d{4}-\d\d-\d\d)T00:00:00\.000Z","price":(\d+)', m.group(1))]
    return {
        "code": code,
        "rarity": name.group(1),
        "name": name.group(2),
        "idol": idol.group(1) if idol else "",
        "wide": land.group(1) == "true" if land else False,
        "current": int(m.group(2)) if m.group(2) != "null" else None,
        "basis": m.group(3),
        "asking_count": int(m.group(4)),
        "series": pts,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--prev")
    # 2026-12-06〜: 前回の動画ではなく「N日前」と比べる（各カードのページの推移から、N日前の順位と金額を作る）
    ap.add_argument("--days", type=int)
    args = ap.parse_args()
    cards = [c for c in (card(code) for code in parallel_codes()) if c and c["current"]]
    if args.days:
        today = max(p["date"] for c in cards for p in c["series"])
        pdate = (dt.date.fromisoformat(today) - dt.timedelta(days=args.days)).isoformat()
        def at(c):
            ps = [p for p in c["series"] if p["date"] <= pdate]
            return ps[-1]["price"] if ps else None
        old = sorted([c for c in cards if at(c)], key=lambda c: -at(c))
        prev = {"date": pdate, "items": [{"rank": i + 1, "code": c["code"]} for i, c in enumerate(old[:TOP])]}
    else:
        today = dt.date.today().isoformat()
        snaps = sorted(p for p in glob.glob(os.path.join(SNAP, "*.json")) if not p.endswith(f"{today}.json"))
        prev = json.load(open(os.path.join(SNAP, f"{args.prev}.json") if args.prev else snaps[-1], encoding="utf-8"))
    prev_rank = {x["code"]: x["rank"] for x in prev["items"]}

    cards.sort(key=lambda c: -c["current"])
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    start = (dt.date.fromisoformat(today) - dt.timedelta(days=GRAPH_DAYS)).isoformat()
    items = []
    for i, c in enumerate(cards[:TOP]):
        path = os.path.join(ROOT, "public", "cards", f"{c['code']}.webp")
        if not os.path.exists(path):
            open(path, "wb").write(get(f"/img/cards/{c['code']}/front-large.webp"))
        ser = {p["date"]: p["price"] for p in c["series"]}
        a = ser.get(prev["date"]) or next((p["price"] for p in reversed(c["series"]) if p["date"] <= prev["date"]), None)
        b = ser.get(today)
        items.append({
            **{k: c[k] for k in ("code", "rarity", "name", "idol", "wide", "basis", "asking_count")},
            "rank": i + 1,
            "price": c["current"],
            "prev_rank": prev_rank.get(c["code"]),
            "from": a,
            "to": b,
            "change": (b - a) if a and b else None,
            "change_ratio": round((b - a) / a * 100, 1) if a and b else None,
            "graph": [p for p in c["series"] if p["date"] >= start],
        })
    # N日前と比べるときの呼び方（画面は「2週間」、声は「二週間」）。前回の動画と比べるときは無し
    span = None
    if args.days:
        span = {7: ("1週間", "一週間"), 14: ("2週間", "二週間")}.get(args.days, (f"{args.days}日", None))
        span = {"label": span[0], "read": span[1]}
    json.dump({"date": today, "prev_date": prev["date"], "span": span, "items": items},
              open(os.path.join(ROOT, "src", "diff.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"date": today, "items": [{"rank": x["rank"], "code": x["code"], "name": x["name"], "price": x["price"]} for x in items]},
              open(os.path.join(SNAP, f"{today}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for x in items:
        print(f"{x['rank']:2d} {x['name']:16s} {x['prev_rank']}→{x['rank']} {x['from']}→{x['to']} {x['change']} {x['change_ratio']}% 件{x['asking_count']} {x['basis']}")


if __name__ == "__main__":
    main()
