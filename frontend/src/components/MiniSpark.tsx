import { TREND_WORD, trendShape, type TrendPoint } from "@/lib/trend";

/**
 * 行の中に置く小さい値動きの線（ホームの総合ランキング。2026-12-27、ユーザー指示「これは採用」）。
 * 金額は読ませず、上がっているか下がっているかだけを見せる。ブラウザ側の処理は無い（ただの SVG）。
 */
const W = 84;
const H = 46;
const PAD = 5;

export function MiniSpark({ points, days = 10 }: { points: TrendPoint[]; days?: number }) {
  const t = trendShape(points, days, { width: W, left: PAD, right: PAD, top: PAD, bottom: H - PAD });
  // 出品が少なくて平均が出ない日が続いたカードは、線にならない
  if (!t) return <span className="mini-spark" aria-hidden="true" />;
  const { first, last, x, y, line, tone } = t;

  return (
    <svg className={`mini-spark ${tone}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`直近${days}日の値動き: ${TREND_WORD[tone]}`}>
      <polygon className="mini-spark-fill" points={`${x(first).toFixed(1)},${H} ${line} ${x(last).toFixed(1)},${H}`} />
      <polyline className="mini-spark-line" points={line} />
      <circle className="mini-spark-dot" cx={x(last).toFixed(1)} cy={y(last).toFixed(1)} r="3.6" />
    </svg>
  );
}
