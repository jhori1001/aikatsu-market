import type { Card } from "@/lib/cards";

/** コーデの計算に使うカード（値段の目安つき。フリマの相場、無ければショップ参考価格） */
export type CoordCard = Pick<Card, "official_code" | "name" | "idol_name" | "brand" | "category" | "is_parallel"> & {
  price: number | null;
};

export type CoordSet<T extends CoordCard = CoordCard> = {
  brand: string;
  idol: string;
  /** 名前の共通の頭（例: 天の川コズミック） */
  series: string;
  items: T[];
  total: number;
  /** 値段の出ていないカードの枚数（合計に入っていない） */
  missing: number;
};

export const COORD_ORDER = ["トップス", "ボトムス", "トップス&ボトムス", "シューズ", "アクセサリー", "フルコーデ"];

function commonPrefix(names: string[]): string {
  let p = names[0] ?? "";
  for (const n of names) while (!n.startsWith(p)) p = p.slice(0, -1);
  return p;
}

/**
 * 同じブランド・同じアイドルで、カード名の頭（5文字）がそろうカードを1つの「コーデ」としてまとめる（3枚以上あるものだけ）。
 * 例: 天の川コズミック〇〇（トップス・スカート・ブーツ…）。ブランドとアイドルだけだと別のコーデがまざるため。
 * 通常版とパラレル版はまぜない。ガイド「コーデをそろえる前に」とホームの「コーデ一式、いくら？」で使う
 */
export function coordSets<T extends CoordCard>(cards: T[], parallel = false): CoordSet<T>[] {
  const m = new Map<string, T[]>();
  for (const c of cards) {
    if (c.is_parallel !== parallel || !c.brand || c.brand === "ノーブランド" || !c.idol_name) continue;
    const k = `${c.brand}|${c.idol_name}|${(c.name ?? "").slice(0, 5)}`;
    m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m.entries()]
    .filter(([, items]) => items.length >= 3)
    .map(([k, items]) => {
      const [brand, idol] = k.split("|");
      const sorted = [...items].sort((a, b) => COORD_ORDER.indexOf(a.category ?? "") - COORD_ORDER.indexOf(b.category ?? ""));
      return {
        brand,
        idol,
        series: commonPrefix(items.map((c) => c.name ?? "")),
        items: sorted,
        total: sorted.reduce((s, c) => s + (c.price ?? 0), 0),
        missing: sorted.filter((c) => c.price == null).length,
      };
    });
}

/** 通常版とパラレル版が両方あり、全部に値段が出ているコーデ。通常版の合計が高い順（ホーム用） */
export function coordPairs<T extends CoordCard>(cards: T[]): { normal: CoordSet<T>; parallelTotal: number }[] {
  const parallels = coordSets(cards, true).filter((s) => s.missing === 0);
  return coordSets(cards)
    .filter((s) => s.missing === 0)
    .flatMap((normal) => {
      const p = parallels.find((x) => x.brand === normal.brand && x.idol === normal.idol && x.series === normal.series);
      return p ? [{ normal, parallelTotal: p.total }] : [];
    })
    .sort((a, b) => b.normal.total - a.normal.total);
}
