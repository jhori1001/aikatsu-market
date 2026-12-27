import Link from "next/link";
import { num, yen } from "@/lib/format";
import type { Card } from "@/lib/cards";
import { TREND_WORD, trendShape, type TrendPoint } from "@/lib/trend";
import { CardArt } from "@/components/CardThumb";

/**
 * ホームの「この1週間の値動き」の片側（2026-12-27、ユーザー指示。見本Bを採用）。
 * 値上がり（ピンク）と値下がり（青）を左右にならべ、1枚ごとに「絵・％・7日間の線・名前・7日前からの値段」を出す。
 */
export type Mover = {
  card: Card;
  price: number;
  /** 7日前との差（円）と割合（％） */
  amount: number;
  ratio: number;
  points: TrendPoint[];
};

const W = 80;
const H = 34;
/** ％と同じ期間で線を引く。ちがう期間だと「上がったのに線は下がっている」ように見える */
const DAYS = 7;

function MoverLine({ id, points }: { id: string; points: TrendPoint[] }) {
  const t = trendShape(points, DAYS, { width: W, left: 2, right: 10, top: 8, bottom: H - 6 });
  if (!t) return null;
  const { first, last, x, y, curve, tone } = t;
  const end = { cx: x(last).toFixed(1), cy: y(last).toFixed(1) };
  return (
    <svg className="mover-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`直近${DAYS}日の値動き: ${TREND_WORD[tone]}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.34" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${curve} L${x(last).toFixed(1)},${H} L${x(first).toFixed(1)},${H}Z`} fill={`url(#${id})`} />
      <path className="mini-spark-line" d={curve} />
      <circle {...end} r="7" fill="currentColor" opacity="0.2" />
      <circle className="trend-dot" {...end} r="3.8" />
    </svg>
  );
}

export function MoverColumn({ side, items, moreHref }: { side: "up" | "down"; items: Mover[]; moreHref: string }) {
  const title = side === "up" ? "値上がり" : "値下がり";
  return (
    <div className={`mover-col ${side}`}>
      <h3 className="mover-title">
        <span aria-hidden="true">{side === "up" ? "▲" : "▼"}</span> {title}
      </h3>
      {items.length > 0 ? (
        items.map(({ card, price, amount, ratio, points }) => (
          <Link key={card.id} href={`/cards/${encodeURIComponent(card.official_code)}`} className="mover-card">
            <div className={`mover-art ${card.is_landscape ? "wide" : ""}`}>
              <CardArt card={card} showChip={false} />
            </div>
            <div className="mover-move">
              <div className="mover-ratio">
                {ratio > 0 ? "+" : "−"}
                {Math.abs(ratio).toFixed(1)}%
              </div>
              <MoverLine id={`mover-${side}-${card.id}`} points={points} />
            </div>
            <div className="mover-text">
              <div className="mover-name">
                {card.is_parallel ? (
                  <span className="rank-row-star" role="img" aria-label="パラレル">
                    ★
                  </span>
                ) : null}
                {card.name ?? card.official_code}
              </div>
              <div className="mover-price">
                {num(price - amount)} <span aria-label="から">→</span> <b>{yen(price)}</b>
              </div>
            </div>
          </Link>
        ))
      ) : (
        <p className="mover-none">この1週間に{side === "up" ? "上がった" : "下がった"}カードはありません</p>
      )}
      <Link href={moreHref} className="mover-more" aria-label={`${title}をすべて見る`}>
        すべて見る <span aria-hidden="true">›</span>
      </Link>
    </div>
  );
}
