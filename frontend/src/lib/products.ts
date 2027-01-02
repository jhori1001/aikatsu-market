/**
 * 予約・新商品情報（2027-01-01〜）。データは content/products/。書き方と運用は docs/products.md。
 *
 * - products.json … 商品（人が確かめて書く。確かめていないことは書かない）
 * - state.json … 公式ページの見回りの記録（scripts/products/watch.py が1日2回書く）
 *
 * **状態は推測しない**: 予約の受付は店ごと・日ごとに変わるので、確かめてから日がたったもの、確かめたあとに
 * 公式ページが変わったものは、書き出しのときに自動で「確認中」に落とす（effective）。
 */
import raw from "../../content/products/products.json";
import stateJson from "../../content/products/state.json";
import sourcesJson from "../../content/products/sources.json";

export const STATUSES = ["予約受付中", "予約開始前", "予約終了", "発売中", "売り切れ", "再入荷", "確認中"] as const;
export type Status = (typeof STATUSES)[number];
export const CATEGORIES = { pack: "パック", magazine: "雑誌・本", case: "ケース・ファイル", toy: "おもちゃ", goods: "グッズ", cosme: "コスメ", kuji: "くじ" } as const;
export type Category = keyof typeof CATEGORIES;

export interface RawProduct {
  slug: string;
  name: string;
  short: string;
  category: Category;
  status: Status;
  statusNote: string;
  /** official=公式ページの見回りで確かめ続けられる / manual=人が店を見て確かめた / ended=もう変わらない */
  statusBy: "official" | "manual" | "ended";
  /** 並べ替え用の日付。exact が false なら「目安」で、画面には releaseText だけを出す */
  releaseDate: string;
  exact: boolean;
  releaseText: string;
  price: string[];
  maker: string;
  announced: string;
  checkedAt: string;
  addedAt: string;
  featured: boolean;
  /** game … 「アイカツ！アンコール」のゲームで使えるカードが付くか */
  cards: { text: string; codes: string[]; game: boolean };
  shops: { name: string; status: string; note: string; checkedAt: string; url?: string }[];
  asins: { label: string; asin: string }[];
  keyword: string;
  official: { label: string; url: string }[];
  watch: string[];
  /** そのお店だけの商品。入れると Amazon・楽天のボタンの代わりにこの文を出す（転売品へ案内しない） */
  only: string | null;
  restock: { date: string; text: string } | null;
  /** 引用する公式の写真。切り抜き・加工はしない。一覧には使わない（docs/products.md） */
  quote: { src: string; page: string; from: string; credit: string; note?: string } | null;
  summary: string;
  points: string[];
  howto: string[];
  faq: string[][];
  history: string[][];
}
export type Product = RawProduct & { checkedLabel: string; released: boolean };

interface PageState {
  checkedAt: string | null;
  changedAt: string | null;
  fails?: number;
}
const PAGES = (stateJson as { pages: Record<string, PageState> }).pages;
export const WATCHED_AT: string | null = (stateJson as { ranAt?: string }).ranAt ?? null;
export const SOURCES = sourcesJson as { id: string; name: string; url: string; auto: boolean }[];

/** 予約の受付など、日によって変わる状態を「確かめた」と言える日数 */
const FRESH_DAYS = 3;
const MOVING: Status[] = ["予約受付中", "予約開始前", "売り切れ", "再入荷"];

const ms = (iso: string) => new Date(iso).getTime();
export const todayJst = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);

/** 「1月1日 22:20」（日本時間） */
export function timeLabel(iso: string): string {
  const d = new Date(ms(iso) + 9 * 3600000);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** 今日の時点で出してよい状態に直す */
export function effective(p: RawProduct, pages: Record<string, PageState> = PAGES, now = Date.now()): Product {
  const today = todayJst(now);
  const seen = p.watch.map((u) => pages[u]);
  const readable = seen.length > 0 && seen.every((s) => s?.checkedAt && !s.fails);
  const changed = seen.some((s) => s?.changedAt && ms(s.changedAt) > ms(p.checkedAt));
  // 公式ページが変わっていないと確かめられた時刻（いちばん古いもの）まで、確認の時刻を進める
  const oldest = readable ? seen.map((s) => s!.checkedAt!).sort((a, b) => ms(a) - ms(b))[0] : null;
  const confirmed = p.statusBy === "official" && oldest && !changed && ms(oldest) > ms(p.checkedAt) ? oldest : p.checkedAt;
  const released = p.releaseDate <= today;

  let { status, statusNote } = p;
  const unsure = (note: string) => {
    status = "確認中";
    statusNote = note;
  };
  if (p.statusBy !== "ended" && !["発売中", "売り切れ", "再入荷"].includes(status) && released) {
    if (p.exact && readable && !changed && todayJst(ms(oldest!)) >= p.releaseDate) {
      status = "発売中";
      statusNote = "発売日を過ぎました。在庫はお店によってちがいます。";
    } else unsure("発売の時期になりました。お店に並んでいるか確かめています。");
  } else if (MOVING.includes(status) && changed) {
    unsure("公式のページに変わったところがあったので、確かめています。");
  } else if (MOVING.includes(status) && now - ms(confirmed) > FRESH_DAYS * 86400000) {
    unsure("前に確かめてから日がたったため、今の受付は各店のページで確かめてください。");
  }
  const shops = p.shops.map((s) =>
    /終了/.test(s.status) || now - ms(`${s.checkedAt}T12:00:00+09:00`) <= (FRESH_DAYS + 1) * 86400000 ? s : { ...s, status: "確認中", note: "今の受付は、お店のページで確かめてください" },
  );
  return { ...p, shops, status, statusNote, checkedAt: confirmed, checkedLabel: timeLabel(confirmed), released };
}

/** 配布中の特典。終わりの日が決まっていないものは to が null */
export const PERKS = raw.perks as { title: string; text: string; from: string; to: string | null; cards: string[]; url: string; checkedAt: string }[];
export const PRODUCTS: Product[] = (raw.products as RawProduct[]).map((p) => effective(p));
export const productBySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
/** そのカードが付いてくる商品 */
export const productsWithCard = (code: string) => PRODUCTS.filter((p) => p.cards.codes.includes(code));

const byRelease = (a: Product, b: Product) => a.releaseDate.localeCompare(b.releaseDate);
const waiting = PRODUCTS.filter((p) => !p.released);
/** これから発売（早い順）。受付が終わって店に並ばない商品は後ろ */
export const UPCOMING = [...waiting.filter((p) => p.statusBy !== "ended").sort(byRelease), ...waiting.filter((p) => p.statusBy === "ended")];
export const RELEASED = PRODUCTS.filter((p) => p.released).sort((a, b) => byRelease(b, a));
export const NEWEST = [...PRODUCTS].sort((a, b) => b.announced.localeCompare(a.announced));

/** 一覧やホームの行に出すぶんだけ（画面のデータを軽くするため） */
export interface ProductRow {
  slug: string;
  short: string;
  category: Category;
  status: Status;
  when: string;
  price: string;
  withCard: boolean;
  codes: string[];
  restock: string | null;
}
export const toRow = (p: Product): ProductRow => ({
  slug: p.slug,
  short: p.short,
  category: p.category,
  status: p.status,
  when: p.releaseText.replace(/（.*$/, "").replace(/。.*$/, ""),
  price: p.price[0].replace(/（.*$/, ""),
  withCard: p.cards.game,
  codes: p.cards.codes.slice(0, 3),
  restock: p.restock?.text ?? null,
});
