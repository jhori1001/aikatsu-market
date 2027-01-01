"""予約・新商品情報のための、行儀のよいページ読み（標準ライブラリだけ）。

- 読む前に必ず robots.txt を見る。禁止されている道・読めない robots.txt（5xx）は読まない
- 同じサイトには 5 秒以上あける。画像は取らない。文字とリンクだけ使う
"""
from __future__ import annotations

import gzip
import html
import os
import re
import time
import urllib.error
import urllib.request
import urllib.robotparser
from html.parser import HTMLParser
from urllib.parse import quote, urljoin, urlsplit

UA = os.environ.get("CRAWLER_USER_AGENT") or "kadosoba-product-watch (+https://kadosoba.com/aikatsu/about)"
GAP = 5.0
_last: dict[str, float] = {}
_robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}


def _enc(url: str) -> str:
    """日本語の入ったアドレスも読めるように"""
    return quote(url, safe=":/?&=%#+,;@~")


def _raw(url: str) -> tuple[int, bytes, str, str]:
    host = urlsplit(url).netloc
    wait = GAP - (time.monotonic() - _last.get(host, -99))
    if wait > 0:
        time.sleep(wait)
    req = urllib.request.Request(_enc(url), headers={"User-Agent": UA, "Accept-Language": "ja,en;q=0.8", "Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read(4_000_000)
            if r.headers.get("Content-Encoding") == "gzip":
                body = gzip.decompress(body)
            return r.status, body, r.headers.get_content_charset() or "", r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, b"", "", url
    except Exception as e:  # 名前が引けない・時間切れなど
        print(f"  読めない {url}: {type(e).__name__} {e}")
        return 0, b"", "", url
    finally:
        _last[host] = time.monotonic()


def robots(url: str) -> tuple[bool, str]:
    """読んでよいか、とその理由"""
    p = urlsplit(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        st, body, _, _ = _raw(base + "/robots.txt")
        rp: urllib.robotparser.RobotFileParser | None = urllib.robotparser.RobotFileParser()
        if st == 200:
            rp.parse(body.decode("utf-8", "replace").splitlines())
        elif 400 <= st < 500 and st not in (401, 403, 429):
            rp.parse([])  # robots.txt が無い
        else:
            rp = None
        _robots[base] = rp
    rp = _robots[base]
    if rp is None:
        return False, "robots.txt が読めない"
    ok = rp.can_fetch(UA, url) and rp.can_fetch("*", url)
    return ok, "許可" if ok else "robots.txt で禁止"


class _Text(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "template"}
    BLOCK = {"p", "div", "li", "br", "tr", "dt", "dd", "h1", "h2", "h3", "h4", "h5", "section", "article", "td", "th", "a", "span"}

    def __init__(self, base: str):
        super().__init__(convert_charrefs=True)
        self.base, self.out, self.links, self.skip, self.href, self.label, self.title, self.in_title = base, [], [], 0, None, [], "", False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in self.SKIP:
            self.skip += 1
        if tag == "title":
            self.in_title = True
        if tag in self.BLOCK:
            self.out.append("\n")
        if tag == "a" and a.get("href"):
            self.href, self.label = urljoin(self.base, a["href"]), []
        if tag == "img" and a.get("alt") and self.href:
            self.label.append(a["alt"])

    def handle_endtag(self, tag):
        if tag in self.SKIP and self.skip:
            self.skip -= 1
        if tag == "title":
            self.in_title = False
        if tag == "a" and self.href:
            self.links.append((self.href, re.sub(r"\s+", " ", " ".join(self.label)).strip()))
            self.href = None

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        elif not self.skip:
            self.out.append(data)
            if self.href:
                self.label.append(data)


def read(url: str) -> dict:
    """{ok, why, status, url, title, text, links}"""
    ok, why = robots(url)
    if not ok:
        return {"ok": False, "why": why, "status": None, "url": url, "title": "", "text": "", "links": []}
    st, body, cs, final = _raw(url)
    if st != 200:
        return {"ok": False, "why": f"http={st}", "status": st, "url": url, "title": "", "text": "", "links": []}
    if not cs:
        m = re.search(rb'charset=["\']?([\w-]+)', body[:3000])
        cs = m.group(1).decode() if m else "utf-8"
    try:
        s = body.decode(cs, "replace")
    except LookupError:
        s = body.decode("utf-8", "replace")
    t = _Text(final)
    t.feed(s)
    lines = [re.sub(r"[ \t\u3000]+", " ", x).strip() for x in html.unescape("".join(t.out)).split("\n")]
    return {"ok": True, "why": "許可", "status": st, "url": final, "title": re.sub(r"\s+", " ", t.title).strip(), "text": "\n".join(x for x in lines if x), "links": t.links}


if __name__ == "__main__":  # 読むだけ: python fetch.py URL [URL…]
    import sys

    for u in sys.argv[1:]:
        r = read(u)
        print(f"\n===== {u}\n{r['why']} status={r['status']} 「{r['title']}」")
        print(r["text"][: int(os.environ.get("MAX", "3500"))])
        seen = set()
        for h, l in r["links"]:
            if h not in seen and re.search(r"アイカツ|aikatsu|item|news|topics|product", h + l, re.I):
                seen.add(h)
                print("LINK", h, "|", l[:70])
