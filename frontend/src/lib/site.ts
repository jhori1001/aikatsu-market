/**
 * サイトの基本情報。固定ページとヘッダーで共通して使う。
 *
 * サイト名は「カドソバ」、アドレスは kadosoba.com/aikatsu（2026-11-05 に公開）。
 */

/**
 * AdSense の審査中かどうか（2026-11-26、「有用性の低いコンテンツ」で落ちたため。カドソバと同じスイッチ）。
 *
 * true のあいだは:
 *   - フリマの相場を取っていないカード（ER・PR 以外）のページを検索に出さない（noindex・サイトマップから外す）
 *   - （Amazon の保護グッズ紹介は 2026-12-09 から審査中でも出す。ユーザー指示）
 * **審査に受かったら false に戻す**（ユーザー指示「審査受かったら戻す」。ここ1か所で両方戻る）
 */
export const REVIEW_MODE = true;

/** 検索に出すカードか（公式コード E1-30_ER_p1 などで判定）。審査中はフリマの相場を取っている ER・PR だけ */
export function indexableCode(code: string): boolean {
  return !REVIEW_MODE || /_(ER|PR)(_|$)/.test(code);
}

export const SITE = {
  name: "カドソバ",
  tagline: "フリマの出品データでわかる、アイカツ！アンコールのカード相場",
  game: "アイカツ！アンコール",
  /** バナーの大きな見出し用（「アイカツ！アンコール最新相場」） */
  gameShort: "アイカツ！アンコール",
  officialUrl: "https://dcd.aikatsu.com/encore/",
  /** 運営者名。カドソバ（日輪）と同じ */
  owner: "カドソバ",
  /** 問い合わせ先。カドソバ（日輪）と同じアドレス。空にすると画面に「準備中」と出す */
  email: "wanc0968@gmail.com",
  /**
   * 検索エンジンに載せるかどうか。2026-11-05 ユーザー指示「公開設定にして」で true
   * （kadosoba.com/aikatsu で公開。false に戻すと全ページが noindex になる）。
   */
  isPublic: true,
  /** 公開URL。OGPと canonical に使う（kadosoba.com の中の /aikatsu。next.config の basePath と同じ） */
  url: "https://kadosoba.com/aikatsu",
  /**
   * カード保護グッズ（Amazonアソシエイト）紹介セクションを出すかどうか。
   * 2026-11-05 ユーザー指示「日輪と同じ場所配置で置いて」により公開（リンクは日輪と同じ）。
   */
  // 2026-12-09、ユーザー指示「アフィリエイトリンク、しまってあったから再度出して」で、審査中でも出す
  showProtectionGoods: true,
  /**
   * メルカリアンバサダーのアフィリエイトID（カドソバ＝日輪と同じ）。
   *
   * メルカリで一度リンクを作ると https://jp.mercari.com/item/xxxx?afid=12345678910 の形で
   * 出てくる。その afid= のうしろの数字だけをここに入れる。カードのページの
   * 「メルカリで探す」に付く。空なら付けない（2026-11-10、ユーザー指示「アイカツにも入れて」）。
   */
  mercariAffiliateId: "1012987173",
  /**
   * Google アナリティクス4の測定ID（G-で始まるもの）。空なら gtag.js は読み込まない。
   * 日輪と同じ ID（同じ kadosoba.com の中なので1つのプロパティで測り、アイカツは
   * ページのパスが /aikatsu で始まるもので分けて見る。2026-11-05、ユーザー指示「アナリティクスで見たい」）
   */
  gaMeasurementId: "G-45NPMSKM91",
  /**
   * Google AdSense のサイト運営者ID（ca-pub- で始まるもの）。空なら AdSense のコードは読み込まない。
   * kadosoba.com（カドソバ・アイカツ共通）で審査を受ける（2026-11-16、ユーザー指示「googleadsense登録しよう」）。
   * ads.txt はドメインの一番上（カドソバの public/ads.txt）に置く
   */
  adsenseClientId: "ca-pub-9769231178612950",
  /** データの取得元。運営者情報・プライバシーポリシーで参照する */
  sources: [
    { name: "アイカツ！アンコール公式カードリスト", what: "カード画像" },
    { name: "Yahoo!フリマ", what: "販売中の出品価格" },
    { name: "某カードショップ", what: "ショップの販売価格" },
  ],
  /** 正式な著作権表記は未確認。公開前に権利者表記を確認して埋める */
  rights: ["非公式のファンサイトです。権利は各権利者に帰属します。"],
} as const;

/**
 * public/ の画像や /img/cards/〜 のように、直に書く道の前に basePath（/aikatsu）を付ける。
 * next/link と router は自動で付くので、これは <img src> や <source srcSet> 用。
 */
export function asset(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
}

export const PAGES = [
  { href: "/products", label: "予約・新商品情報" },
  { href: "/column", label: "コラム" },
  { href: "/about", label: "運営者情報" },
  { href: "/terms", label: "利用規約" },
  { href: "/privacy", label: "プライバシーポリシー" },
] as const;
