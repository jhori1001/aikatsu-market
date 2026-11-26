/**
 * ガイド（読み物）の一覧（2026-11-26〜、カドソバと同じ作り）。
 *
 * AdSense の審査で「有用性の低いコンテンツ」とされたため、カードの数字だけでなく
 * 相場の読み方・コーデのそろえ方などを文章で説明するページを足した。
 * カドソバ（日輪）と同じ kadosoba.com の中なので、文章はアイカツ向けに書き分ける（同じ文を使い回さない）。
 * 審査が済んだあとも残す（REVIEW_MODE とは関係なく出す）。
 */
export type Guide = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  updated: string;
};

export const GUIDES: Guide[] = [
  {
    slug: "how-to-read-prices",
    title: "アイカツ！アンコールの相場の見方｜フリマ相場とショップ参考価格",
    description: "ER・PRのフリマ相場（販売中の平均）と、そのほかのカードのショップ参考価格の違い、出品数や美品・傷ありの見方をまとめました。",
    icon: "📈",
    updated: "2026-11-26",
  },
  {
    slug: "coord-sets",
    title: "コーデをそろえる前に｜ブランド・アイドル別の枚数と合計額",
    description: "トップス・ボトムス・シューズ・アクセサリーの枚数や、同じブランド・アイドルのカードをそろえたときの合計額の目安をまとめました。",
    icon: "👗",
    updated: "2026-11-26",
  },
  {
    slug: "parallel-list",
    title: "ER・PRとパラレルの一覧｜レアリティごとの枚数と値段の目安",
    description: "ノーマル・レア・プレミアムレア・アンコールレアと、パラレル版の枚数を数えた一覧です。レアリティごとの値段の目安も載せています。",
    icon: "✨",
    updated: "2026-11-26",
  },
  {
    slug: "buying-checklist",
    title: "フリマでアイカツカードを買うときのチェックリスト",
    description: "パラレルの書き方、横長のアクセサリーカード、コーデ一式のまとめ売りなど、アイカツのカードをフリマで買うときに気をつけたいことをまとめました。",
    icon: "✅",
    updated: "2026-11-26",
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
