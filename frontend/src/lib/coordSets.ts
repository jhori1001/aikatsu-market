import type { Card } from "@/lib/cards";
import coords from "@/lib/coords.json";

const COORDS = coords as string[][];

/** コーデの計算に使うカード（値段の目安つき。フリマの相場、無ければショップ参考価格） */
export type CoordCard = Pick<Card, "official_code" | "name" | "idol_name" | "brand" | "category" | "is_parallel"> & {
  price: number | null;
};

export type CoordSet<T extends CoordCard = CoordCard> = {
  brand: string;
  idol: string;
  /** 呼び名（例: 天の川コズミック） */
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

/** コーデの呼び名。小物は名前がちがうことがあるので（アイスブルー＋ジュエルつきパープルリボン）、のぞいて共通の頭を取る。短すぎるときは1枚目の名前 */
function nameOf(items: CoordCard[]): string {
  const p = commonPrefix(items.filter((c) => c.category !== "アクセサリー").map((c) => c.name ?? ""));
  return p.length >= 5 ? p : (items[0].name ?? "");
}

/**
 * コーデ（1組）。**カードの裏面に載っている組み合わせ**の表（coords.json）のとおりにまとめる（2027-01-01〜）。
 * 前は名前の頭5文字でまとめていて、名前のちがう小物や、ブランドの無いコーデが漏れていた。新しい弾が出たら裏面を見て足す。
 * 裏面に載っていても図鑑に無いカードがあるもの（EP-006 のピンクギャザーフレアスカート）は、そろったか分からないので入れない。
 * 通常版とパラレル版はまぜない。渡したカードに全部そろっている組だけを返す
 */
export function coordSets<T extends CoordCard>(cards: T[], parallel = false): CoordSet<T>[] {
  const by = new Map(cards.filter((c) => c.is_parallel === parallel).map((c) => [c.official_code.split("_")[0], c]));
  const found = COORDS.map((codes) => codes.map((n) => by.get(n))).filter((items): items is T[] => items.every((c) => c !== undefined));
  const names = found.map(nameOf);
  return found.map((items, i) => {
    const idols = [...new Set(items.map((c) => c.idol_name).filter((n): n is string => !!n))];
    return {
      brand: items[0].brand ?? "",
      idol: `${idols[0] ?? ""}${idols.length > 1 ? " ほか" : ""}`,
      // 同じ呼び名になるもの（スターライト学園〇〇）は、1枚目の名前で見分ける
      series: names.filter((n) => n === names[i]).length > 1 ? (items[0].name ?? "") : names[i],
      items,
      total: items.reduce((s, c) => s + (c.price ?? 0), 0),
      missing: items.filter((c) => c.price == null).length,
    };
  });
}

/** この番号のカードが入っているコーデに要る番号（弾をまたぐコーデのため） */
export function coordMates(codes: string[]): Set<string> {
  const own = new Set(codes.map((c) => c.split("_")[0]));
  return new Set(COORDS.filter((g) => g.some((n) => own.has(n))).flat());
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
