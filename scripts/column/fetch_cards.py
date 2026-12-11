"""コラムの記事を書くための数字を、公開サイトから集める（2026-12-11〜）。

    python scripts/column/fetch_cards.py OUT.json

GitHub Actions も Neon も使わない（動画のデータと同じく、公開中の作り置きのカードのページを読むだけ）。
対象はサイトマップに載っているカード（審査中は ER・PR だけ）。

1枚ごとに書き出すもの:
  code・弾・番号・レアリティ・パラレルか・名前・アイドル・ブランド・タイプ・部位・横向きか
  current（いまの販売中の平均）・asking（販売中の件数）・series（毎日の点）
  d7 / d30（7日前・30日前の金額）・peak30（30日の最高）・low30（30日の最安）
"""
import datetime as dt
import json
import re
import sys
import urllib.request

SITE = "https://kadosoba.com/aikatsu"
UA = "kadosoba-column (own site)"


def get(path: str) -> str:
    req = urllib.request.Request(SITE + path, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8")


def card(code: str) -> dict | None:
    html = get(f"/cards/{code}").replace('\\"', '"')
    meta = re.search(r'\{"id":"\d+","official_code":"' + re.escape(code) + r'"[^{}]*\}', html)
    # 「美品」（カードのページを開いたときに出ている数字。動画と同じ）
    m = re.search(r'"mint":\{"series":\[(.*?)\],"current":(\d+|null),"basis":(?:"\w+"|null),"askingCount":(\d+)', html)
    if not meta:
        return None
    c = json.loads(meta.group(0))
    pts = []
    if m:
        pts = [{"date": d, "price": int(p)} for d, p in re.findall(r'"date":"(\d{4}-\d\d-\d\d)T00:00:00\.000Z","price":(\d+)', m.group(1))]
    return {
        "code": code,
        "set": c.get("series_code"),
        "no": c.get("card_number"),
        "rarity": c.get("code_suffix"),
        "parallel": bool(c.get("is_parallel")),
        "name": c.get("name"),
        "idol": c.get("idol_name"),
        "brand": c.get("brand"),
        "type": c.get("coord_type"),
        "part": c.get("category"),
        "wide": bool(c.get("is_landscape")),
        "current": int(m.group(2)) if m and m.group(2) != "null" else None,
        "asking": int(m.group(3)) if m else 0,
        "series": pts,
    }


def at(series: list[dict], day: str):
    ps = [p for p in series if p["date"] <= day]
    return ps[-1]["price"] if ps else None


def main() -> None:
    out = sys.argv[1]
    xml = get("/sitemap.xml")
    codes = sorted(set(re.findall(r"/cards/([A-Za-z0-9-]+_[A-Z]+(?:_p\d)?)<", xml)))
    cards = [c for c in (card(code) for code in codes) if c]
    last = max((p["date"] for c in cards for p in c["series"]), default=None)
    for c in cards:
        if not last:
            break
        d = dt.date.fromisoformat(last)
        c["d7"] = at(c["series"], (d - dt.timedelta(days=7)).isoformat())
        c["d30"] = at(c["series"], (d - dt.timedelta(days=30)).isoformat())
        win = [p["price"] for p in c["series"] if p["date"] >= (d - dt.timedelta(days=30)).isoformat()]
        c["peak30"] = max(win) if win else None
        c["low30"] = min(win) if win else None
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"asOf": last, "fetched": dt.datetime.now().isoformat(timespec="minutes"), "cards": cards}, f, ensure_ascii=False, indent=1)
    print(json.dumps({"asOf": last, "cards": len(cards), "priced": sum(1 for c in cards if c["current"])}))


if __name__ == "__main__":
    main()
