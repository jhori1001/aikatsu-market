"use client";

import { useMemo, useState } from "react";
import { PriceChart, type ChartPoint } from "./PriceChart";

const RANGES: [string, number | null][] = [
  ["7日", 7],
  ["30日", 30],
  ["90日", 90],
  ["全期間", null],
];

export function PriceSection({
  points,
  sample = true,
}: {
  points: ChartPoint[];
  /** サンプルデータの注記を出すか（実データのときはfalse） */
  sample?: boolean;
}) {
  const [range, setRange] = useState<number | null>(30);

  const visible = useMemo(() => {
    if (range === null || points.length === 0) return points;
    // 最後の N 点ではなく日付で区切る（抜けた日があると N 日より前までさかのぼっていた）。
    // 「7日間」の差はちょうど7日前と比べるので、その日も入れる（N+1 日分。2026-12-09、ユーザー指摘「7日間の表示おかしい」）
    // DB の日付は Date で来ることもあるので、"2026-12-09" の形にそろえて比べる
    const day = (d: string | Date) => (typeof d === "string" ? d : new Date(d).toISOString()).slice(0, 10);
    const last = new Date(day(points[points.length - 1].date));
    last.setUTCDate(last.getUTCDate() - range);
    const since = last.toISOString().slice(0, 10);
    return points.filter((p) => day(p.date) >= since);
  }, [points, range]);

  return (
    <div className="panel price-panel">
      <PriceChart points={visible} />

      <div className="range-tabs">
        {RANGES.map(([label, days]) => (
          <button
            key={label}
            type="button"
            className={days === range ? "active" : ""}
            onClick={() => setRange(days)}
          >
            {label}
          </button>
        ))}
      </div>

      {sample ? (
        <p className="sample-note">
          ※ ここに出している価格・グラフはサンプルデータです。実際の取引価格ではありません。
        </p>
      ) : (
        <p className="sample-note">
          ※ Yahoo!フリマの販売中の出品から算出した参考価格です。実際の取引価格とは異なる場合があります。
        </p>
      )}
    </div>
  );
}
