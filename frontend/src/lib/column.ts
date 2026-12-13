import { GUIDES } from "@/lib/guides";

/**
 * コラム（読み物のメディア。2026-12-11〜、ユーザー指示「アイカツにコラムを作った方がいい。
 * SEO の上位に上げるために、記事を書いてサイトに誘導する導線が欲しい」）。
 *
 * 記事はすべて作り置き（毎晩の書き出しで作る）。数字を使う記事も、書き出しで読んでいるデータをそのまま使う
 * （GitHub Actions も Neon も増やさない）。
 * 以前の「ガイド」（/guide/…）はコラムにまとめた。アドレスはそのまま（検索に登録済みのため）。
 */
export type ColumnCategory = "ranking" | "beginner" | "news" | "idol";

export const CATEGORIES: { key: ColumnCategory; label: string; lead: string }[] = [
  { key: "ranking", label: "相場ランキング", lead: "毎晩の数字で入れ替わる、値段のランキングとまとめ" },
  { key: "news", label: "新カード情報", lead: "新しく登録されたカードと、その相場" },
  { key: "idol", label: "推しアイドル別", lead: "アイドルごとのカードと値段" },
  { key: "beginner", label: "はじめての人向け", lead: "相場の見方・コーデのそろえ方・フリマで買うときの注意" },
];

export type ColumnArticle = {
  href: string;
  title: string;
  description: string;
  icon: string;
  updated: string;
  category: ColumnCategory;
  /** 毎晩の数字で中身が変わる記事（一覧に「毎日更新」と出す） */
  daily?: boolean;
  /** 一覧のサムネに出すカード（公式コード。無ければアイコン） */
  thumb?: string[];
};

/** コラムで新しく書いた記事（/column/…） */
export const COLUMN_ARTICLES: ColumnArticle[] = [
  {
    href: "/column/parallel-ranking",
    title: "アイカツ！アンコール パラレル相場ランキング【毎日更新】",
    description: "パラレル版（ER・PR）のカードを、フリマで販売中の平均の高い順に並べたランキングです。7日間の値上がり・値下がりもまとめています。",
    icon: "👑",
    updated: "2026-12-11",
    category: "ranking",
    daily: true,
    thumb: ["E1-30_ER_p1", "E1-31_ER_p1"],
  },
];

/** コラムの全記事（ガイドも「はじめての人向け」として含める） */
export const ALL_ARTICLES: ColumnArticle[] = [
  ...COLUMN_ARTICLES,
  ...GUIDES.map((g) => ({
    href: `/guide/${g.slug}`,
    title: g.title,
    description: g.description,
    icon: g.icon,
    updated: g.updated,
    category: "beginner" as const,
  })),
];
