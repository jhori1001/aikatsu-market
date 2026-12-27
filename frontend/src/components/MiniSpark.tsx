/**
 * 行の中に置く小さい値動きの線（ホームの総合ランキング。2026-12-27、ユーザー指示「これは採用」）。
 * 金額は読ませず、上がっているか下がっているかだけを見せる。ブラウザ側の処理は無い（ただの SVG）。
 */
type Point = { date: string; price: number };

const W = 84;
const H = 46;
const PAD = 5;

export function MiniSpark({ points, days = 10 }: { points: Point[]; days?: number }) {
  const last = points.at(-1);
  if (!last) return <span className="mini-spark" aria-hidden="true" />;
  const time = (p: Point) => new Date(p.date).getTime();
  const end = time(last);
  const shown = points.filter((p) => end - time(p) <= days * 86_400_000);
  const first = shown[0];
  // 1点だけでは線にならない（出品が少なくて平均が出ない日が続いたカード）
  if (shown.length < 2 || !first) return <span className="mini-spark" aria-hidden="true" />;

  const prices = shown.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const start = time(first);
  const x = (p: Point) => PAD + ((time(p) - start) / (end - start)) * (W - PAD * 2);
  // ずっと同じ値段なら、まん中に横線を引く
  const y = (p: Point) => (hi === lo ? H / 2 : PAD + (1 - (p.price - lo) / (hi - lo)) * (H - PAD * 2));
  const line = shown.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  const tone = last.price > first.price ? "up" : last.price < first.price ? "down" : "flat";
  const word = { up: "上がっています", down: "下がっています", flat: "変わっていません" }[tone];

  return (
    <svg className={`mini-spark ${tone}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`直近${days}日の値動き: ${word}`}>
      <polygon className="mini-spark-fill" points={`${x(first).toFixed(1)},${H} ${line} ${x(last).toFixed(1)},${H}`} />
      <polyline className="mini-spark-line" points={line} />
      <circle className="mini-spark-dot" cx={x(last).toFixed(1)} cy={y(last).toFixed(1)} r="3.6" />
    </svg>
  );
}
