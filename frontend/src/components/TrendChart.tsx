import { yen } from "@/lib/format";
import { TREND_WORD, trendShape, type TrendPoint } from "@/lib/trend";

/**
 * ホームの大きいタイルのグラフ（2026-12-27、ユーザー指示「なんかダサいな」→ 作り直しの見本②）。
 * 箱の左右いっぱいに、なめらかな線を1本だけ引く。書く金額は期間中の最高だけ。
 * ただの SVG でブラウザ側の処理は無い。
 */
const W = 326;
const H = 92;

export function TrendChart({
  id,
  points,
  days = 10,
  label,
}: {
  /** ぼかしの色の定義に付ける名前。同じページの中で重ならないもの */
  id: string;
  points: TrendPoint[];
  days?: number;
  /** 販売中の平均ではない値段の線のとき、何の値段かを右下に書く */
  label?: string;
}) {
  const t = trendShape(points, days, { width: W, left: 0, right: 14, top: 26, bottom: H - 14 });
  if (!t) {
    return (
      <div className="trend-chart trend-empty">
        <span>記録がたまるとグラフが出ます</span>
      </div>
    );
  }
  const { first, last, lo, hi, shown, x, y, curve, tone } = t;
  const high = shown.find((p) => p.price === hi)!;
  // 端に近い金額は、はみ出さないように内側へ寄せる
  const hx = x(high);
  const anchor = hx < 62 ? "start" : hx > W - 62 ? "end" : "middle";
  const labelX = Math.min(Math.max(hx, 16), W - 14);
  const end = { cx: x(last).toFixed(1), cy: y(last).toFixed(1) };

  return (
    <svg
      className={`trend-chart mini-spark ${tone}`}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`直近${days}日の値動き: ${TREND_WORD[tone]}。最高${yen(hi)}、最安${yen(lo)}`}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.34" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${curve} L${x(last).toFixed(1)},${H} L${x(first).toFixed(1)},${H}Z`} fill={`url(#${id})`} />
      <path className="mini-spark-line" d={curve} />
      <circle {...end} r="9" fill="currentColor" opacity="0.2" />
      <circle className="trend-dot" {...end} r="4.4" />
      <text className="trend-price" x={labelX.toFixed(1)} y={(y(high) - 10).toFixed(1)} textAnchor={anchor}>
        最高 {yen(hi)}
      </text>
      {label ? (
        <text className="trend-label" x={W - 14} y={H - 1} textAnchor="end">
          {label}
        </text>
      ) : null}
    </svg>
  );
}
