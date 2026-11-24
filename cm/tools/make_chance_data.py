"""「買うなら今がチャンス！？」動画（CmChance）のデータを作る（2026-11-24〜）。

    python3 tools/make_chance_data.py

対象はパラレル版（ER・PR）の相場ランキング TOP10。make_diff_data.py と同じく
公開サイトの作り置きのカードのページだけを読む（GitHub Actions も DB も使わない）。
  - 今の金額（ページの見出しの金額）と、直近30日の推移（ページのグラフと同じ点）
  - カードの絵: サイトが自前で配っている /aikatsu/img/cards/…（公式の画像サーバーには行かない）

書き出すもの:
  - src/chance.json            動画が読むデータ
  - public/cards/<コード>.webp カードの絵（.gitignore 済み。リポジトリには入れない）
"""
import datetime as dt
import json
import os

import make_diff_data as base

ROOT = base.ROOT
DAYS = 30
TOP = 10


def main() -> None:
    cards = [c for c in (base.card(code) for code in base.parallel_codes()) if c and c["current"]]
    cards.sort(key=lambda c: -c["current"])
    today = max(p["date"] for c in cards for p in c["series"])
    start = (dt.date.fromisoformat(today) - dt.timedelta(days=DAYS)).isoformat()
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    items = []
    for i, c in enumerate(cards[:TOP]):
        path = os.path.join(ROOT, "public", "cards", f"{c['code']}.webp")
        if not os.path.exists(path):
            open(path, "wb").write(base.get(f"/img/cards/{c['code']}/front-large.webp"))
        g = [p for p in c["series"] if p["date"] >= start]
        first, peak = g[0], max(g, key=lambda p: p["price"])
        items.append({
            **{k: c[k] for k in ("code", "rarity", "name", "idol", "wide", "basis", "asking_count")},
            "rank": i + 1,
            "price": c["current"],
            "first": first,
            "peak": peak,
            "change": c["current"] - first["price"],
            "change_ratio": round((c["current"] - first["price"]) / first["price"] * 100, 1),
            "from_peak_ratio": round((c["current"] - peak["price"]) / peak["price"] * 100, 1),
            "graph": g,
        })
    json.dump({"date": today, "start": start, "items": items},
              open(os.path.join(ROOT, "src", "chance.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for x in items:
        print(f"{x['rank']:2d} {x['name']:16s} {x['price']:6d} 最初{x['first']['date']} {x['first']['price']} "
              f"{x['change']:+d}({x['change_ratio']:+}%) 最高{x['peak']['price']}({x['from_peak_ratio']:+}%) 点{len(x['graph'])} 件{x['asking_count']}")


if __name__ == "__main__":
    main()
