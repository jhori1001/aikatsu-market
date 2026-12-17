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


def parallel_codes(series: str | None = None) -> list[str]:
    """パラレル版の番号。series（E2 など）を渡すと、その弾の ER・PR を通常版もパラレル版も全部（2026-12-16〜、2弾の前日比）"""
    xml = get("/sitemap.xml").decode("utf-8")
    if series:
        return sorted(set(re.findall(rf"/cards/({series}-[0-9]+_(?:ER|PR)(?:_p1)?)<", xml)))
    return sorted(set(re.findall(r"/cards/([A-Z0-9-]+_[A-Z]+_p1)<", xml)))


# サイトのアイドル名がまちがっているカードの直し（2026-12-17。ローズボンボンは紫吹蘭のコーデなのに、名前を入れたときに
# 紅林珠璃にしていた。カードマスタを直して取り込み直すまでのあいだ、動画ではこちらを使う）
IDOL_FIX = {"E2-42": "紫吹蘭", "E2-43": "紫吹蘭", "E2-44": "紫吹蘭", "E2-45": "紫吹蘭"}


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
        "idol": IDOL_FIX.get(code.split("_")[0]) or (idol.group(1) if idol else ""),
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
    # 2026-12-16〜: 弾をしぼる（ユーザー指示「アイカツ2弾は…全て前日比の比較で動画投稿したい」）。
    # その弾の ER・PR を通常版もパラレル版もまとめて比べる。見出しと声も「2弾 TOP10」「前日から」に変わる
    ap.add_argument("--series")
    # 同じ日の別の時刻と比べる（2026-12-16〜、2弾の発売日の15時→20時）。make_rank_data.py --save-snap が残した
    # src/snapshots/<名前>.json の値段（current）と、いまの値段をくらべる。--prev-label / --now-label は画面と声の呼び方
    ap.add_argument("--prev-snap")
    ap.add_argument("--prev-label", default="15時")
    ap.add_argument("--now-label", default="20時")
    ap.add_argument("--prev-read", default="じゅうごじ")
    args = ap.parse_args()
    cards = [c for c in (card(code) for code in parallel_codes(args.series)) if c and c["current"]]
    # 値段がまちがっているとわかったカードを外す（環境変数 EXCLUDE_CODES、カンマ区切り。2026-12-17、
    # 2弾のトロピカルバスケットシューズ（通常版）に別のゲーム「アイプリ」の同じ名前のカードの出品がまざっていた）
    skip = {x for x in os.environ.get("EXCLUDE_CODES", "").split(",") if x}
    cards = [c for c in cards if c["code"] not in skip]
    snap_price = None
    if args.prev_snap:
        snap = json.load(open(os.path.join(SNAP, f"{args.prev_snap}.json"), encoding="utf-8"))
        snap_price = {x["code"]: x["price"] for x in snap["items"]}
        today = max(p["date"] for c in cards for p in c["series"])
        old = sorted([c for c in cards if c["code"] in snap_price], key=lambda c: -snap_price[c["code"]])
        prev = {"date": args.prev_label, "items": [{"rank": i + 1, "code": c["code"]} for i, c in enumerate(old[:TOP])]}
    elif args.days:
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
        if snap_price is not None:
            a, b = snap_price.get(c["code"]), c["current"]
        else:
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
            "graph": ([{"date": args.prev_label, "price": a}, {"date": args.now_label, "price": b}] if snap_price is not None and a and b
                      else [p for p in c["series"] if p["date"] >= start]),
        })
    # N日前と比べるときの呼び方（画面は「2週間」、声は「二週間」）。前回の動画と比べるときは無し
    span = None
    if args.days:
        span = {1: ("1日", "一日"), 7: ("1週間", "一週間"), 14: ("2週間", "二週間")}.get(args.days, (f"{args.days}日", None))
        span = {"label": span[0], "read": span[1]}
    if snap_price is not None:
        span = {"label": f"{args.prev_label}から", "read": f"{args.prev_read}から", "prev": args.prev_label, "now": args.now_label}
    # 見出し（画面）と、声の読み。弾をしぼったときは「2弾」、ふだんは「パラレル」
    num = {"E1": ("1弾", "いちだん"), "E2": ("2弾", "にだん"), "E3": ("3弾", "さんだん")}
    if args.series:
        label, read = num.get(args.series, (args.series, args.series))
        heading = {"title": f"アイカツ！アンコール {label} TOP10", "read": f"アイカツ、{read}のトップテン",
                   "note": f"{label}の ER・PR（パラレル版もふくむ）の"}
    else:
        heading = {"title": "アイカツ！アンコール パラレルTOP10", "read": "アイカツ、パラレルのトップテン", "note": "パラレル版の、"}
    day = today
    if snap_price is not None:
        today = args.now_label
    json.dump({"date": today, "day": day, "prev_date": prev["date"], "span": span, "heading": heading, "series": args.series, "items": items},
              open(os.path.join(ROOT, "src", "diff.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if not args.series:
        json.dump({"date": today, "items": [{"rank": x["rank"], "code": x["code"], "name": x["name"], "price": x["price"]} for x in items]},
                  open(os.path.join(SNAP, f"{today}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for x in items:
        print(f"{x['rank']:2d} {x['name']:16s} {x['prev_rank']}→{x['rank']} {x['from']}→{x['to']} {x['change']} {x['change_ratio']}% 件{x['asking_count']} {x['basis']}")


if __name__ == "__main__":
    main()
