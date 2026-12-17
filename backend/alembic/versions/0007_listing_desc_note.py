"""出品の商品説明を読んだ結果を残す（desc_note）

・'parallel' … 説明に「パラレル」と書いてあった（タイトルに無くてもパラレル版として扱う）
・'normal'   … 説明に「パラレルではない」「通常版」などと書いてあった
・'none'     … 読んだが、どちらとも書いていなかった
・NULL       … まだ読んでいない
2026-12-17、ユーザー指示「商品タイトルと商品説明の両方を確認する」「通常版とパラレル版を厳密に分離する」
（E2-18 エンジェルアリスの通常版に、説明にだけ「パラレル」と書かれた 45,000円の出品が入っていた）。

Revision ID: 0007_listing_desc_note
Revises: 0006_card_attributes
"""

import sqlalchemy as sa
from alembic import op

revision = "0007_listing_desc_note"
down_revision = "0006_card_attributes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("sale_listings", sa.Column("desc_note", sa.String(16), nullable=True))


def downgrade() -> None:
    op.drop_column("sale_listings", "desc_note")
