/** 小さいグラフ（MiniSpark・TrendChart）で共通の、点の位置の計算。 */
export type TrendPoint = { date: string; price: number };
export type TrendTone = "up" | "down" | "flat";

type Box = { width: number; left: number; right: number; top: number; bottom: number };

/** 最後の記録から数えて days 日ぶんを線にする。点が2つ無ければ null（1点では線にならない） */
export function trendShape(points: TrendPoint[], days: number, box: Box) {
  const last = points.at(-1);
  if (!last) return null;
  const time = (p: TrendPoint) => new Date(p.date).getTime();
  const end = time(last);
  const shown = points.filter((p) => end - time(p) <= days * 86_400_000);
  const first = shown[0];
  if (shown.length < 2 || !first) return null;

  const prices = shown.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const start = time(first);
  const x = (p: TrendPoint) => box.left + ((time(p) - start) / (end - start)) * (box.width - box.left - box.right);
  // ずっと同じ値段なら、まん中に横線を引く
  const y = (p: TrendPoint) =>
    hi === lo ? (box.top + box.bottom) / 2 : box.top + (1 - (p.price - lo) / (hi - lo)) * (box.bottom - box.top);
  const line = shown.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  // 角を丸めた線。点と点のまん中で水平につなぐので、実際の値段より上や下にふくらまない
  const curve = shown
    .map((p, i) => {
      const at = `${x(p).toFixed(1)},${y(p).toFixed(1)}`;
      const prev = shown[i - 1];
      if (!prev) return `M${at}`;
      const mid = ((x(prev) + x(p)) / 2).toFixed(1);
      return `C${mid},${y(prev).toFixed(1)} ${mid},${y(p).toFixed(1)} ${at}`;
    })
    .join(" ");
  const tone: TrendTone = last.price > first.price ? "up" : last.price < first.price ? "down" : "flat";
  return { first, last, lo, hi, shown, x, y, line, curve, tone };
}

export const TREND_WORD: Record<TrendTone, string> = {
  up: "上がっています",
  down: "下がっています",
  flat: "変わっていません",
};
