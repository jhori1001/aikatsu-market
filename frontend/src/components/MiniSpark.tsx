import { TREND_WORD, trendShape, type TrendPoint, type TrendTone } from "@/lib/trend";

/**
 * 行の中に置く小さい値動きの線（ホームの総合ランキングと、ランキングのページ。2026-12-27、ユーザー指示）。
 * 金額は読ませず、上がっているか下がっているかだけを見せる。ブラウザ側の処理は無い（ただの SVG）。
 */
const W = 84;
const H = 46;
const PAD = 5;
export const SPARK_DAYS = 10;

/** 線を引くのに要る分だけ。ブラウザに渡すページ（RankingView）で、日付と値段の列を全部渡さずに済む */
export type SparkLine = { line: string; tone: TrendTone };

/** 出品が少なくて平均が出ない日が続いたカードは線にならない（null） */
export function sparkLine(points: TrendPoint[]): SparkLine | null {
  const t = trendShape(points, SPARK_DAYS, { width: W, left: PAD, right: PAD, top: PAD, bottom: H - PAD });
  return t && { line: t.line, tone: t.tone };
}

export function SparkSvg({ spark }: { spark: SparkLine | null }) {
  if (!spark) return <span className="mini-spark" aria-hidden="true" />;
  const { line, tone } = spark;
  const [cx, cy] = line.slice(line.lastIndexOf(" ") + 1).split(",");
  return (
    <svg className={`mini-spark ${tone}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`直近${SPARK_DAYS}日の値動き: ${TREND_WORD[tone]}`}>
      <polygon className="mini-spark-fill" points={`${PAD},${H} ${line} ${W - PAD},${H}`} />
      <polyline className="mini-spark-line" points={line} />
      <circle className="mini-spark-dot" cx={cx} cy={cy} r="3.6" />
    </svg>
  );
}

export function MiniSpark({ points }: { points: TrendPoint[] }) {
  return <SparkSvg spark={sparkLine(points)} />;
}
