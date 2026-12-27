import { yen } from "@/lib/format";
import { TREND_WORD, trendShape, type TrendPoint } from "@/lib/trend";

/**
 * ホームの大きいタイルのグラフ（2026-12-27、ユーザー指示「もっとすっきりさせたい」→ 見本①）。
 * 目盛りは引かず、いちばん高い値段・安い値段と、両端の日付だけを書く。ただの SVG でブラウザ側の処理は無い。
 */
const W = 292;
const H = 104;

/** "2026-12-27" → "12/27"（DBからは Date で来ることもある） */
function monthDay(value: string | Date): string {
  const key = (typeof value === "string" ? value : value.toISOString()).slice(0, 10);
  return `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
}

export function TrendChart({
  points,
  days = 10,
  label,
}: {
  points: TrendPoint[];
  days?: number;
  /** 販売中の平均ではない値段の線のとき、何の値段かを下に書く */
  label?: string;
}) {
  const t = trendShape(points, days, { width: W, left: 10, right: 10, top: 22, bottom: H - 22 });
  if (!t) {
    return (
      <div className="trend-chart trend-empty">
        <span>記録がたまるとグラフが出ます</span>
      </div>
    );
  }
  const { first, last, lo, hi, shown, x, y, line, tone } = t;
  const high = shown.find((p) => p.price === hi)!;
  const low = shown.find((p) => p.price === lo)!;
  // 端に近い値段は、はみ出さないように内側へ寄せる
  const anchor = (p: TrendPoint) => (x(p) < 45 ? "start" : x(p) > W - 45 ? "end" : "middle");

  return (
    <div className="trend-chart">
      <svg
        className={`mini-spark ${tone}`}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`直近${days}日の値動き: ${TREND_WORD[tone]}。最高${yen(hi)}、最安${yen(lo)}`}
      >
        <polygon className="mini-spark-fill" points={`${x(first).toFixed(1)},${H} ${line} ${x(last).toFixed(1)},${H}`} />
        <polyline className="mini-spark-line" points={line} />
        <circle className="mini-spark-dot" cx={x(last).toFixed(1)} cy={y(last).toFixed(1)} r="4.6" />
        <text className="trend-price" x={x(high).toFixed(1)} y={(y(high) - 9).toFixed(1)} textAnchor={anchor(high)}>
          {yen(hi)}
        </text>
        {lo !== hi ? (
          <text className="trend-price" x={x(low).toFixed(1)} y={(y(low) + 18).toFixed(1)} textAnchor={anchor(low)}>
            {yen(lo)}
          </text>
        ) : null}
      </svg>
      <div className="trend-foot">
        <span>{monthDay(first.date)}</span>
        {label ? <span>{label}</span> : null}
        <span>{monthDay(last.date)}</span>
      </div>
    </div>
  );
}
