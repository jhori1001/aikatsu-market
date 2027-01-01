"""予約・新商品: 公式のページを見に行き、前回から変わったところを events.json に書き足す。

- 見る所は sources.json（新しい商品さがし）と、products.json の各商品の watch（その商品のページ）
- 前回の内容は state.json。はじめて見るページは覚えるだけで、変化とは数えない
- 見つけた変化は、人（または毎日の確認）が確かめてから products.json に入れる。**ここからサイトの文は変えない**。
  サイトは「確かめたあとにページが変わった商品」を、自動で「確認中」にする（frontend/src/lib/products.ts）
- 読めなかったページは「変わらなかった」と扱わない（checkedAt を進めない）

使い方: python scripts/products/watch.py        （GitHub Actions の watch-products.yml が1日2回）
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import fetch  # noqa: E402

DIR = Path(os.environ.get("PRODUCTS_DIR") or Path(__file__).resolve().parents[2] / "frontend/content/products")
JST = dt.timezone(dt.timedelta(hours=9))
RELEVANT = re.compile(r"発売|予約|受注|受付|再販|重版|増刷|増産|価格|税込|円|付属|付録|ふろく|カード|終了|延期|変更|中止|お届け|発送|在庫|完売|品切|\d+年\d+月|\d+月\d+日")
#: 上から順に当てはめる（1つの変化に何個ついてもよい）
KINDS = [
    ("発売日変更", r"延期|発売(予定)?日.{0,12}変更|発売中止"),
    ("予約再開", r"(予約|受注|受付|販売).{0,8}再開"),
    ("再販", r"再販|再受注|[二三四五2-5]次(受注|予約)|追加受注|再入荷"),
    ("重版", r"重版|増刷|増産"),
    ("予約終了", r"(予約|受注|受付).{0,12}(終了|締切|締め切|停止)|完売"),
    ("予約開始", r"(予約|受注).{0,10}(開始|スタート|受付中)|予約受付"),
    ("付属カード", r"(付属|付録|ふろく|封入|特典).{0,30}カード|カード.{0,12}(付属|付き|つき|付録|ふろく)"),
]
#: 権利の表記や、日替わりの「ほかの商品」の日付だけの行は、変わっても意味がない
NOISE = re.compile(r"^(©|\(C\)|（C）)|^\d{4}\.\d+(\.\d+)?発[売送]$|^販売価格:$|^\(税込\)$", re.I)
MAX_EVENTS, NEW_LINKS = 300, 6


def now() -> str:
    return dt.datetime.now(JST).strftime("%Y-%m-%dT%H:%M+09:00")


def lines_of(r: dict) -> list[str]:
    """値段・日付・予約などの行だけ。ほかの記事へのリンクの文字は、毎日入れかわるので数えない"""
    labels = {l for _, l in r["links"] if l}
    joined = "\n".join(labels)
    out: list[str] = []
    for x in r["text"].split("\n"):
        x = re.sub(r"\s+", " ", x).strip()[:300]
        if x and RELEVANT.search(x) and not NOISE.search(x) and not (len(x) > 3 and x in joined) and x not in out:
            out.append(x)
    return out


def kinds(text: str) -> list[str]:
    return [k for k, rx in KINDS if re.search(rx, text)]


def load(name: str, empty):
    p = DIR / name
    return json.loads(p.read_text("utf-8")) if p.exists() else empty


def save(name: str, data) -> None:
    (DIR / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")


def main() -> int:
    products = load("products.json", {"products": []})["products"]
    sources = [s for s in load("sources.json", []) if s.get("auto")]
    state = load("state.json", {"pages": {}, "links": {}})
    events = load("events.json", [])
    fresh: list[dict] = []
    cache: dict[str, dict] = {}

    def get(url: str) -> dict:
        if url not in cache:
            cache[url] = fetch.read(url)
        return cache[url]

    def event(kind_list, source, url, title, added, removed=(), product=None):
        fresh.append({"at": now(), "kinds": kind_list, "source": source, "product": product, "url": url,
                      "title": title[:120], "added": list(added)[:12], "removed": list(removed)[:12], "reviewed": False})

    def page(url: str, source: str, owners: list[str]) -> bool:
        r, old = get(url), state["pages"].get(url)
        ls = lines_of(r) if r["ok"] else []
        if not ls:  # 読めない・中身が空
            why = r["why"] if not r["ok"] else "中身が取れない"
            print(f"× {url} {why}")
            st = old or {"lines": [], "hash": "", "checkedAt": None, "changedAt": None}
            st["fails"] = st.get("fails", 0) + 1
            state["pages"][url] = st
            if st["fails"] == 4:  # 2日つづけて読めない
                event(["読めない"], source, url, why, [], product=owners[0] if owners else None)
            return False
        h = hashlib.sha256("\n".join(ls).encode()).hexdigest()[:16]
        st = {"lines": ls, "hash": h, "checkedAt": now(), "changedAt": (old or {}).get("changedAt"), "fails": 0}
        if old and old.get("hash") and old["hash"] != h:
            added = [x for x in ls if x not in old["lines"]]
            removed = [x for x in old["lines"] if x not in ls]
            if added or removed:
                st["changedAt"] = now()
                for o in owners or [None]:
                    event(kinds("\n".join(added)) or ["内容の変更"], source, url, r["title"], added, removed, o)
        print(f"○ {url} {len(ls)}行{'（変わった）' if st['changedAt'] != (old or {}).get('changedAt') else ''}")
        state["pages"][url] = st
        return True

    good = total = 0
    owners: dict[str, list[str]] = {}
    for p in products:
        for u in p.get("watch", []):
            owners.setdefault(u, []).append(p["slug"])
    pages = {s["url"]: s["name"] for s in sources if s["mode"] == "page"}
    for u in list(owners) + [u for u in pages if u not in owners]:
        total += 1
        good += page(u, pages.get(u, "商品のページ"), owners.get(u, []))

    for s in (s for s in sources if s["mode"] == "links"):
        total += 1
        r = get(s["url"])
        rx = re.compile(s["include"], re.I)
        found = {h.split("#")[0].rstrip("/"): l for h, l in r["links"] if rx.search(h + " " + l)}
        if not r["ok"] or (not found and not r["links"]):
            print(f"× {s['url']} {r['why']}")
            continue
        good += 1
        seen = state["links"].get(s["id"])
        new = [h for h in found if seen is not None and h not in seen]
        for h in new[:NEW_LINKS]:
            d = get(h)
            ls = lines_of(d) if d["ok"] else []
            event(["新商品発表"] + kinds("\n".join([found[h], *ls])), s["name"], h, found[h] or d["title"], ls)
        # 一度見たものは、一覧から消えても忘れない（また出てきたときに「新しい」と言わない）。多すぎて見きれなかった分は次の回に回す
        left = set(new[NEW_LINKS:])
        state["links"][s["id"]] = sorted(set(seen or []) | (set(found) - left))[-800:]
        print(f"○ {s['name']} {len(found)}件{'（はじめて）' if seen is None else f' 新しい {len(new)}件'}")

    state["ranAt"] = now()
    save("state.json", state)
    save("events.json", (fresh + events)[:MAX_EVENTS])
    print(f"\n読めた {good}/{total}・見つけた変化 {len(fresh)}件")
    for e in fresh:
        print(f"::notice::{'・'.join(e['kinds'])} {e['product'] or ''} {e['title']} {e['url']}")
    return 0 if good * 2 >= total else 1  # 半分も読めない日は失敗にして気づけるように


if __name__ == "__main__":
    sys.exit(main())
