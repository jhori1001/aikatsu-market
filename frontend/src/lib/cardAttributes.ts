/**
 * カードの分類（公式のカードリストの絞り込みと同じ。2026-11-16、cards.category / coord_type / brand）。
 * 並び順は公式の絞り込みと同じにする。ここに無い値（新しいブランドなど）は後ろに足す。
 * ブラウザ側の部品（CardFilters）からも読むので、DBを読むファイルとは分けておく。
 */
export const CATEGORY_ORDER = ["フルコーデ", "トップス&ボトムス", "トップス", "ボトムス", "シューズ", "アクセサリー"];
export const TYPE_ORDER = ["キュート", "クール", "セクシー", "ポップ"];
export const BRAND_ORDER = [
  "エンジェリーシュガー",
  "フューチャリングガール",
  "スパイシーアゲハ",
  "ドリーミークラウン",
  "メープルリボン",
  "ノーブランド",
];

/** 実際にあるカードの値だけを、決まった順で並べる */
export function orderedOptions(values: (string | null | undefined)[], order: string[]): string[] {
  const present = new Set(values.filter((v): v is string => Boolean(v)));
  return [...order.filter((v) => present.has(v)), ...[...present].filter((v) => !order.includes(v)).sort()];
}
