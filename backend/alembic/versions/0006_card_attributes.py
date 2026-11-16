"""カードにカテゴリ・タイプ・ブランドを足す（公式のカードリストの絞り込みと同じ分類）

・category … トップス／ボトムス／シューズ／トップス&ボトムス／フルコーデ／アクセサリー
・coord_type … キュート／クール／セクシー／ポップ（公式の「タイプ」。type は予約語と紛らわしいので coord_type）
・brand … エンジェリーシュガー／フューチャリングガール／スパイシーアゲハ／ドリーミークラウン／メープルリボン／ノーブランド
公式のHTMLにはカードごとの分類が書いていないので、絞り込んだ結果に出てくるかで決める（crawl が取り込む）。
2026-11-16、ユーザー指示「項目別ランキングとかアイドル別ランキングも結構必須」。

Revision ID: 0006_card_attributes
Revises: 0005_daily_prices_by_grade
"""

import sqlalchemy as sa
from alembic import op

revision = "0006_card_attributes"
down_revision = "0005_daily_prices_by_grade"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cards", sa.Column("category", sa.String(32), nullable=True))
    op.add_column("cards", sa.Column("coord_type", sa.String(16), nullable=True))
    op.add_column("cards", sa.Column("brand", sa.String(64), nullable=True))


def downgrade() -> None:
    op.drop_column("cards", "brand")
    op.drop_column("cards", "coord_type")
    op.drop_column("cards", "category")
