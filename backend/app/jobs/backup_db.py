"""DB の中身をファイルに書き出す（バックアップ。2026-12-17、ユーザー指示「修正前にデータベースをバックアップすること」）。

    python -m app.jobs.backup_db OUT_DIR

cards・sale_listings・daily_prices・shop_prices を1表1ファイル（JSON Lines を gzip）で書く。
ワークフロー（rejudge.yml）がこれを artifact として GitHub に残す（30日）。リポジトリには入れない。
戻すときは、このファイルを読んで行を入れ直す（必要になったら Claude に頼む）。
"""
from __future__ import annotations

import datetime as dt
import decimal
import gzip
import json
import os
import sys

from sqlalchemy import text

from app.db import session_scope

TABLES = ("cards", "sale_listings", "daily_prices", "shop_prices")


def _default(v):
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()
    if isinstance(v, decimal.Decimal):
        return str(v)
    return str(v)


def main() -> None:
    out = sys.argv[1] if len(sys.argv) > 1 else "backup"
    os.makedirs(out, exist_ok=True)
    with session_scope() as db:
        for t in TABLES:
            res = db.execute(text(f"select * from {t}"))
            cols = list(res.keys())
            n = 0
            with gzip.open(os.path.join(out, f"{t}.jsonl.gz"), "wt", encoding="utf-8") as f:
                for row in res:
                    f.write(json.dumps(dict(zip(cols, row)), ensure_ascii=False, default=_default) + "\n")
                    n += 1
            print(f"{t}: {n}行")


if __name__ == "__main__":
    main()
