"""「アイドル紹介」動画（CmIdol）のデータを作る（2026-12-30〜、ユーザー指示「アイドル紹介は追加して」）。

    python3 tools/make_idol_data.py --idol 有栖川おとめ
    python3 tools/make_idol_data.py --used 有栖川おとめ,紫吹蘭    # まだ出していない人から順番に選ぶ

公開サイトの作り置きのページだけを読む（GitHub Actions も DB も使わない）。
パラレルのあるアイドルだけ。パラレルと、同じカードの通常版の両方にフリマの相場が出ていることが条件
（ショップの値段は混ぜない。くらべる相手がずれるため）。
書き出すもの: src/idol.json、public/cards/<コード>.webp（.gitignore 済み）
作れるアイドルがいなければ終了コード 3。
値段は必ず今日（日本時間）のもの（2026-12-31、ユーザー指示「ちゃんとその日で相場作ってよ」）。
朝の更新がまだサイトに出ていなければ終了コード 4 で止める。使うカードに今日の値段が無いアイドルは次の人に回す。
"""
import argparse
import datetime as dt
import json
import os
import sys

import make_coord_data as coord
import make_diff_data as base

ROOT = base.ROOT
# 出す順番。frontend/src/lib/idols.ts のパラレルのあるアイドルと同じ人たち（新しい人が増えたら足す）
ORDER = ["有栖川おとめ", "大空あかり", "紫吹蘭", "氷上スミレ", "星宮いちご", "紅林珠璃", "霧矢あおい", "新条ひなき",
         "藤原みやび", "姫石らき", "黒沢凛", "ハナ", "天羽まどか", "音城ノエル"]
DAYS = 30
MIN_POINTS = 7
JST = dt.timezone(dt.timedelta(hours=9))
SITE_CHECK = "E1-30_ER_p1"  # 毎日かならず出品のあるカード。サイトの値段が今日のものかをこれで見る


def last_date(c: dict | None) -> str:
    return c["series"][-1]["date"] if c and c["series"] else ""


def build(name: str, rows: list[dict], today: str) -> dict | None:
    mine = [r for r in rows if r["card"].get("idol_name") == name]
    by = {r["card"]["official_code"]: r for r in mine}
    item = lambda r: {"code": r["card"]["official_code"], "name": r["card"]["name"], "category": r["card"]["category"],
                      "rarity": r["card"]["code_suffix"], "wide": bool(r["card"]["is_landscape"]), "price": r.get("price")}
    para = [item(r) for r in mine if r["card"]["is_parallel"]]
    normal = [item(by[p["code"].rsplit("_p", 1)[0]]) for p in para if p["code"].rsplit("_p", 1)[0] in by]
    if not para or len(para) != len(normal) or any(not x["price"] for x in para + normal):
        return None
    rank = lambda x: coord.ORDER.index(x["category"]) if x["category"] in coord.ORDER else 99
    para.sort(key=rank)
    normal.sort(key=rank)
    # 使うカード全部のページを開き、値段が今日のものか確かめて、その値段を使う
    pages = {x["code"]: base.card(x["code"]) for x in para + normal}
    old = [k for k, c in pages.items() if last_date(c) != today or not c["current"]]
    if old:
        print(f"{name}: 今日の値段が無いカードがあるので次の人へ {old}")
        return None
    for x in para + normal:
        x["price"] = pages[x["code"]]["current"]
    top = max(para, key=lambda x: x["price"])
    c, last = pages[top["code"]], today
    start = (dt.date.fromisoformat(last) - dt.timedelta(days=DAYS)).isoformat()
    graph = [p for p in c["series"] if p["date"] >= start]
    if len(graph) < MIN_POINTS:
        return None
    first = graph[0]
    return {
        "idol": name, "date": last, "count": len(mine),
        "title": coord.prefix([x["name"] for x in para]), "brand": by[top["code"]]["card"].get("brand") or "",
        "normal": normal, "parallel": para,
        "normal_total": sum(x["price"] for x in normal), "parallel_total": sum(x["price"] for x in para),
        "top": {**top, "graph": graph, "first": first,
                "change_ratio": round((c["current"] - first["price"]) / first["price"] * 100),
                "days": (dt.date.fromisoformat(last) - dt.date.fromisoformat(first["date"])).days},
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--idol")
    ap.add_argument("--used", default="", help="これまでに出したアイドル（古い順、カンマ区切り）")
    a = ap.parse_args()
    used = [x for x in a.used.split(",") if x]
    # まだの人 → いちばん前に出した人 の順
    last_used = {n: i for i, n in enumerate(used)}
    names = [a.idol] if a.idol else sorted(ORDER, key=lambda n: last_used.get(n, -1))
    today = dt.datetime.now(JST).date().isoformat()
    site = last_date(base.card(SITE_CHECK))
    if site != today:
        print(f"サイトの値段がまだ {site} のもの（今日は {today}）。朝の更新が出てから作る")
        sys.exit(4)
    rows = coord.rows()
    d = next((x for x in (build(n, rows, today) for n in names) if x), None)
    if not d:
        print("値段とグラフのそろうアイドルがいない")
        sys.exit(3)
    os.makedirs(os.path.join(ROOT, "public", "cards"), exist_ok=True)
    for x in d["normal"] + d["parallel"]:
        path = os.path.join(ROOT, "public", "cards", f"{x['code']}.webp")
        if not os.path.exists(path):
            open(path, "wb").write(base.get(f"/img/cards/{x['code']}/front-large.webp"))
    json.dump(d, open(os.path.join(ROOT, "src", "idol.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{d['idol']} {d['date']} カード{d['count']}枚 {d['title']}（{d['brand']}）通常 {d['normal_total']:,} / パラレル {d['parallel_total']:,}"
          f" いちばん高い {d['top']['name']} {d['top']['price']:,}（{d['top']['first']['date']} {d['top']['first']['price']:,} から {d['top']['change_ratio']:+}%）")


if __name__ == "__main__":
    main()
