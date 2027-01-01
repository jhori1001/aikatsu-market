"""products.json の書きまちがいを見つける（build の前・データを直したあとに流す）: python scripts/products/check.py"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

D = Path(__file__).resolve().parents[2] / "frontend/content/products"
ST = {"予約受付中", "予約開始前", "予約終了", "発売中", "売り切れ", "再入荷", "確認中"}
CAT = {"pack", "magazine", "case", "toy", "goods", "cosme", "kuji"}
d, bad = json.loads((D / "products.json").read_text("utf-8")), []
now = dt.datetime.now(dt.timezone.utc)
seen = set()
for p in d["products"]:
    s = p["slug"]
    def ng(m): bad.append(f"{s}: {m}")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,59}", s) or s in seen: ng("slug が変か重なっている")
    seen.add(s)
    if p["status"] not in ST: ng(f"状態 {p['status']}")
    if p["category"] not in CAT: ng(f"種類 {p['category']}")
    if p["statusBy"] not in {"official", "manual", "ended"}: ng("statusBy")
    if p["statusBy"] == "official" and not p["watch"]: ng("official なのに watch が無い")
    if dt.datetime.fromisoformat(p["checkedAt"]) > now: ng("確認日時が未来")
    if p["status"] == "発売中" and p["releaseDate"] > str((now + dt.timedelta(hours=9)).date()): ng("発売日が先なのに発売中")
    for k in ("releaseDate", "announced", "addedAt"): dt.date.fromisoformat(p[k])
    for a in p["asins"]:
        if not re.fullmatch(r"B0[A-Z0-9]{8}|\d{9}[\dX]", a["asin"]): ng(f"ASIN {a['asin']}")
    for c in p["cards"]["codes"]:
        if not re.fullmatch(r"[A-Z0-9]+-\d+_[A-Z]+(_p\d)?", c): ng(f"カード番号 {c}")
    for u in [o["url"] for o in p["official"]] + p["watch"] + [x.get("url") or "https://" for x in p["shops"]]:
        if not u.startswith("https://"): ng(f"アドレス {u}")
    if not (p["official"] and p["price"] and p["points"] and p["howto"] and p["history"]): ng("空の項目がある")
    if "フルアヘッド" in json.dumps(p, ensure_ascii=False): ng("出してはいけない店名")
print("\n".join(bad) or f"OK {len(seen)}商品")
sys.exit(bool(bad))
