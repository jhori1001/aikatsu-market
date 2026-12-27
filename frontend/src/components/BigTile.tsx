import Link from "next/link";
import { num, yen } from "@/lib/format";
import type { Card } from "@/lib/cards";
import type { TrendPoint } from "@/lib/trend";
import { CardArt, thumbUrl } from "@/components/CardThumb";
import { TrendChart } from "@/components/TrendChart";

/**
 * ホームの価格ランキングで横に並べる、グラフ付きのタイル。
 * カードの絵を主役にして、ぼかした絵を背景にしく。1つの箱に「順位・絵・名前・値段と前日差・グラフ・詳細を見る」だけを入れる
 * （2026-12-27、ユーザー指示。出品数・7日間・30日間はカードのページで見る）。
 * タイル全体がリンク。横にスライドさせた後の指離しで開かないよう、
 * Carousel 側がドラッグとクリックを区別する。
 */
export function BigTile({
  card,
  no,
  price,
  delta,
  points,
  label,
}: {
  card: Card;
  /** 順位 */
  no: number;
  price: number;
  /** 前日との差。分からなければ null */
  delta: number | null;
  points: TrendPoint[];
  /** グラフが販売中の平均ではないとき、何の値段か */
  label?: string;
}) {
  const thumb = thumbUrl(card);
  return (
    <Link href={`/cards/${encodeURIComponent(card.official_code)}`} className="big-tile">
      {/* カードの絵をぼかして背景にしく。色がカードごとに変わる */}
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="big-tile-glow" src={thumb} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      ) : null}

      <div className="big-tile-head">
        <div className={`big-tile-art ${card.is_landscape ? "wide" : ""}`}>
          <CardArt card={card} showChip={false} />
        </div>
        <div className="big-tile-title">
          <span className={`big-tile-no ${no <= 3 ? `medal-${no}` : ""}`}>{no}位</span>
          <div className="big-tile-name">{card.name ?? card.official_code}</div>
          <div className="rank-row-idol">
            {card.is_parallel ? (
              <span className="rank-row-star" role="img" aria-label="パラレル">
                ★
              </span>
            ) : null}
            {card.idol_name}
          </div>
          <div className="big-tile-price">
            {num(price)}
            <small>円</small>
          </div>
          {delta != null ? (
            <div className={`rank-row-delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}`}>
              {delta > 0 ? "▲ " : delta < 0 ? "▼ " : ""}
              {delta !== 0 ? yen(Math.abs(delta)) : "変わらず"}
            </div>
          ) : null}
        </div>
      </div>

      <TrendChart id={`trend-${card.id}`} points={points} label={label} />

      <span className="big-tile-more">
        詳細を見る <span aria-hidden="true">›</span>
      </span>
    </Link>
  );
}
