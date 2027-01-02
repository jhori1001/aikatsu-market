"""予約・新商品: 引用する商品写真を、メーカーの公式ページから取る（GitHub Actions の中で動かす）。

- 読む前に robots.txt を見る（fetch.py）。画像は切り抜きも縮小もせず、そのまま保存する
- リポジトリには入れない

使い方: python images.py list URL…      そのページにある画像のアドレスを出す
        python images.py get 出力先 URL…  画像をそのまま保存する
"""
from __future__ import annotations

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


def main() -> int:
    mode, args = sys.argv[1], sys.argv[2:]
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
