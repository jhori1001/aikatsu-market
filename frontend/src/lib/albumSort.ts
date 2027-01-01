import type { AlbumCard } from "@/lib/albumCards";

/**
 * アルバムの並べかえ（2027-01-02、ひとことポスト id 8「記録する時にレアリティ順などに並べ替えられる機能が欲しい」→ ユーザー「これ実装」）。
 * 枚数では並べない（登録中にタップしたカードが動いてしまうため）。同じ順位の中は、いつも番号順
 */
export const SORTS = [
  ["no", "番号順"],
  ["rare", "レアリティ順"],
  ["idol", "アイドル順"],
  ["part", "種類順"],
  ["price", "値段が高い順"],
] as const;
export type Sort = (typeof SORTS)[number][0];
export const isSort = (v: string | null): v is Sort => SORTS.some(([k]) => k === v);

const RARE = ["ER", "PR", "R", "N"];
const PART = ["フルコーデ", "トップス&ボトムス", "トップス", "ボトムス", "シューズ", "アクセサリー"];
const at = (list: string[], v: string | null | undefined) => {
  const i = list.indexOf(v ?? "");
  return i < 0 ? list.length : i;
};
/** ★ER → ER → ★PR → PR → R → N */
const rare = (c: AlbumCard) => at(RARE, c.official_code.split("_")[1]) * 2 + (c.is_parallel ? 0 : 1);

/** cards は番号順で渡す（sort は同じ順位の並びを変えない） */
export function sortCards(cards: AlbumCard[], sort: Sort, idols: string[]): AlbumCard[] {
  if (sort === "no") return cards;
  const key: Record<Exclude<Sort, "no">, (c: AlbumCard) => number> = {
    rare,
    idol: (c) => at(idols, c.idol_name),
    part: (c) => at(PART, c.category),
    price: (c) => -(c.price ?? -1),
  };
  return [...cards].sort((a, b) => key[sort](a) - key[sort](b));
}
