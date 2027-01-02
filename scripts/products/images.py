"""予約・新商品: 引用する商品写真を、メーカーの公式ページから取る（GitHub Actions の中で動かす）。

- 読む前に robots.txt を見る（fetch.py）。画像は切り抜きも縮小もせず、そのまま保存する
- リポジトリには入れない

使い方: python images.py list URL…      そのページにある画像のアドレスを出す
        python images.py get 出力先 URL…  画像をそのまま保存する
        python images.py build            products.json の quote（引用する写真）を frontend/public/quote/ に置く（書き出しの前。
                                          取れないものは飛ばす＝そのページは写真なしになるだけ）
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin, urlsplit

sys.path.insert(0, str(Path(__file__).parent))
import fetch  # noqa: E402


def page_images(url: str) -> list[str]:
    ok, why = fetch.robots(url)
    if not ok:
        print(f"× {url} {why}")
        return []
    st, body, _, final = fetch._raw(url)
    s = body.decode("utf-8", "replace")
    print(f"○ {url} http={st} {len(s)}文字")
    found = re.findall(r'(?:src|data-src|content|href|srcset)=["\']([^"\']+?\.(?:jpe?g|png|webp)[^"\']*)["\']', s, re.I)
    found += re.findall(r'["\'](https?:[^"\'\s]+?\.(?:jpe?g|png|webp)[^"\'\s]*)["\']', s.replace("\\/", "/"), re.I)
    return list(dict.fromkeys(urljoin(final, x.split()[0]) for x in found))


def size(b: bytes) -> tuple[int, int] | None:
    """webp・jpg・png の幅と高さ（表示がガタつかないように）。画像でなければ None"""
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        k = b[12:16]
        if k == b"VP8X":
            return 1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little")
        if k == b"VP8L":
            n = int.from_bytes(b[21:25], "little")
            return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
        if k == b"VP8 ":
            return int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big")
    if b[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(b):
            if b[i + 1] in (0xC0, 0xC1, 0xC2):
                return int.from_bytes(b[i + 7 : i + 9], "big"), int.from_bytes(b[i + 5 : i + 7], "big")
            i += 2 + int.from_bytes(b[i + 2 : i + 4], "big")
    return None


def build() -> int:
    """引用する写真を置く。前に取ったもの（Actions のキャッシュ）は取り直さず、やめた写真は消す"""
    front = Path(__file__).resolve().parents[2] / "frontend"
    out = front / "public/quote"
    out.mkdir(parents=True, exist_ok=True)
    idx = out / "index.json"
    old = json.loads(idx.read_text("utf-8")) if idx.exists() else {}
    new: dict[str, dict] = {}
    for p in json.loads((front / "content/products/products.json").read_text("utf-8"))["products"]:
        q = p.get("quote")
        if not q:
            continue
        have = old.get(p["slug"])
        if have and have["src"] == q["src"] and (out / have["file"]).exists():
            new[p["slug"]] = have
            continue
        ok, why = fetch.robots(q["src"])
        st, body = fetch._raw(q["src"])[:2] if ok else (None, b"")
        wh = size(body) if body else None
        if not wh:
            print(f"::warning::写真が取れない {p['slug']} {why} http={st}")
            continue
        file = p["slug"] + Path(urlsplit(q["src"]).path).suffix
        (out / file).write_bytes(body)
        new[p["slug"]] = {"src": q["src"], "file": file, "w": wh[0], "h": wh[1]}
        print(f"○ {p['slug']} {wh[0]}×{wh[1]} {len(body)}バイト")
    keep = {x["file"] for x in new.values()} | {"index.json"}
    for f in out.iterdir():
        if f.name not in keep:
            f.unlink()
    idx.write_text(json.dumps(new, ensure_ascii=False), "utf-8")
    print(f"引用する写真 {len(new)}枚")
    return 0


def main() -> int:
    mode, args = sys.argv[1], sys.argv[2:]
    if mode == "build":
        return build()
    if mode == "list":
        for u in args:
            for x in page_images(u):
                print("IMG", x)
            # どの写真がどの商品かを確かめるため、見出しと写真を出てくる順に
            st, body, _, final = fetch._raw(u)
            for m in re.finditer(r'<h[1-6][^>]*>(.*?)</h[1-6]>|<img[^>]+>', body.decode("utf-8", "replace"), re.S):
                t = m.group(0)
                print("ORDER", re.sub(r"<[^>]+>|\s+", " ", t).strip()[:80] if t[1] == "h" else re.sub(r"\s+", " ", t)[:220])
        return 0
    out = Path(args[0])
    out.mkdir(parents=True, exist_ok=True)
    bad = 0
    for i, u in enumerate(args[1:]):
        ok, why = fetch.robots(u)
        st, body = (fetch._raw(u)[:2]) if ok else (None, b"")
        print(f"{'○' if body else '×'} {u} {why} http={st} {len(body)}バイト")
        if body:
            (out / f"{i}-{Path(urlsplit(u).path).name}").write_bytes(body)
        else:
            bad += 1
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
