"""「稼働日に買ってたら？」動画（CmSince）のデータを作る（2026-12-12〜、ユーザー指示「④で行こう」）。

    python tools/make_since_data.py

ER・PR（通常版もパラレルも）の全カードについて、記録の最初の日（10/27ごろ）と今日の販売中の平均を比べる。
公開サイトの作り置きのカードのページだけを読む（GitHub Actions も DB も使わない）。カードの絵はサイトが自前で配っている画像。

書き出すもの: src/since.json（up=上がった上位3枚、down=下がった上位2枚、counts=上がった・下がった枚数）
"""
import json
import os
import re

from make_diff_data import ROOT, card, get

START_BY = "2026-10-31"  # この日までに最初の点がある（稼働の直後から記録がある）カードだけ比べる
MIN_ASK = 10              # 出品が少ないカードは平均がぶれるので外す


def main() -> None:
    xml = get("/sitemap.xml").decode("utf-8")
    codes = sorted(set(re.findall(r"/cards/([A-Z0-9-]+_(?:ER|PR)(?:_p1)?)<", xml)))
    cards = [c for c in (card(code) for code in codes) if c and c["current"] and c["series"]]
    rows = []
    for c in cards:
        s = c["series"]
        if s[0]["date"] > START_BY or c["asking_count"] < MIN_ASK:
            continue
        a, b = s[0]["price"], s[-1]["price"]
        rows.append({**{k: c[k] for k in ("code", "rarity", "name", "idol", "wide", "asking_count")},
                     "parallel": c["code"].endswith("_p1"), "from": a, "to": b, "from_date": s[0]["date"],
                     "change": b - a, "change_ratio": round((b - a) / a * 100, 1), "graph": s})
    today = max(r["graph"][-1]["date"] for r in rows)
    start = min(r["from_date"] for r in rows)
    up = sorted([r for r in rows if r["change"] > 0], key=lambda r: -r["change_ratio"])[:3]
    down = sorted([r for r in rows if r["change"] < 0], key=lambda r: r["change_ratio"])[:2]
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    for r in up + down:
        path = os.path.join(ROOT, "public", "cards", f"{r['code']}.webp")
        if not os.path.exists(path):
            open(path, "wb").write(get(f"/img/cards/{r['code']}/front-large.webp"))
    out = {"date": today, "start": start, "up": up, "down": down,
           "counts": {"all": len(rows), "up": sum(r["change"] > 0 for r in rows), "down": sum(r["change"] < 0 for r in rows)}}
    json.dump(out, open(os.path.join(ROOT, "src", "since.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(start, "→", today, out["counts"])
    for r in up + down:
        print(f"{r['name']:18s} {'P' if r['parallel'] else ' '} {r['from']:>6} → {r['to']:>6} {r['change_ratio']:+.0f}% 件{r['asking_count']}")


if __name__ == "__main__":
    main()
