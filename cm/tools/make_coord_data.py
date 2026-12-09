"""「推しコーデ一式いくら？」動画（CmCoord）のデータを作る（2026-12-09〜）。

    python3 tools/make_coord_data.py

公開サイトのカード一覧（作り置きのページ）だけを読む（GitHub Actions も DB も使わない）。
同じブランド・同じアイドルで、カード名の頭（5文字）がそろう通常版カードを1つのコーデとする
（サイトのガイド「コーデをそろえる前に」と同じまとめ方）。3枚以上そろい、全部に値段が出ているものだけ。
値段はフリマ相場（販売中の平均）、無ければショップ参考価格。

取り上げるのは4コーデ: 手ごろなものから高いものへ。アイドルがかぶらないように選ぶ。
書き出すもの: src/coord.json、public/cards/<コード>.webp（.gitignore 済み）
"""
import datetime as dt
import json
import os
import re
import urllib.request

SITE = "https://kadosoba.com/aikatsu"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
UA = "kadosoba-video (own site)"
ORDER = ["フルコーデ", "トップス&ボトムス", "トップス", "ボトムス", "シューズ", "アクセサリー"]
PICK = 4


def get(path: str) -> bytes:
    req = urllib.request.Request(SITE + path, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def rows() -> list[dict]:
    """カード一覧のページに埋め込まれている rows（カード・フリマ相場・ショップ価格）を取り出す"""
    html = get("/cards").decode("utf-8").replace('\\"', '"').replace("\\u0026", "&")
    i = html.index('"rows":[') + len('"rows":')
    depth, j = 0, i
    for j in range(i, len(html)):
        c = html[j]
        if c == "[":
            depth += 1
        elif c == "]":
            depth -= 1
            if depth == 0:
                break
    return json.loads(html[i : j + 1])


def prefix(names: list[str]) -> str:
    p = names[0]
    for n in names:
        while not n.startswith(p):
            p = p[:-1]
    return p


def main() -> None:
    sets: dict[str, list[dict]] = {}
    for r in rows():
        c = r["card"]
        if c["is_parallel"] or not c.get("brand") or c["brand"] == "ノーブランド" or not c.get("idol_name"):
            continue
        price = r.get("price") or (r.get("shop") or {}).get("price")
        item = {
            "code": c["official_code"],
            "name": c["name"],
            "idol": c["idol_name"],
            "brand": c["brand"],
            "category": c["category"],
            "rarity": c["code_suffix"],
            "wide": bool(c["is_landscape"]),
            "price": price,
            "basis": "flea" if r.get("price") else "shop",
        }
        sets.setdefault(f'{c["brand"]}|{c["idol_name"]}|{c["name"][:5]}', []).append(item)
    coords = []
    for items in sets.values():
        if len(items) < 3 or any(x["price"] is None for x in items):
            continue
        items.sort(key=lambda x: ORDER.index(x["category"]) if x["category"] in ORDER else 99)
        coords.append({
            "title": prefix([x["name"] for x in items]),
            "idol": items[0]["idol"],
            "brand": items[0]["brand"],
            "items": items,
            "total": sum(x["price"] for x in items),
        })
    coords.sort(key=lambda c: c["total"])
    # 手ごろ → 高い の順に、アイドルがかぶらないように4つ（いちばん手ごろ・いちばん高いは必ず入れる）
    picked, idols = [], set()
    if coords:
        cand = [coords[0]] + coords[1:-1][::-1] + [coords[-1]]
        for c in [coords[-1], coords[0]] + coords[1:-1][::-1]:
            if c["idol"] in idols or len(picked) >= PICK:
                continue
            picked.append(c)
            idols.add(c["idol"])
    picked.sort(key=lambda c: c["total"])
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    for c in picked:
        for x in c["items"]:
            path = os.path.join(ROOT, "public", "cards", f"{x['code']}.webp")
            if not os.path.exists(path):
                open(path, "wb").write(get(f"/img/cards/{x['code']}/front-large.webp"))
    today = dt.date.today().isoformat()
    json.dump({"date": today, "count": len(coords), "coords": picked},
              open(os.path.join(ROOT, "src", "coord.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"コーデ {len(coords)} 組")
    for c in picked:
        print(f"{c['total']:7,}円 {c['title']}（{c['idol']}・{c['brand']}）", " / ".join(f"{x['category']} {x['price']:,}" for x in c["items"]))


if __name__ == "__main__":
    main()
