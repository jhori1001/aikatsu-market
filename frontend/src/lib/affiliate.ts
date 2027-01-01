/**
 * お店へのリンク（アフィリエイト）を作る所。ID はここだけで決まり、全部の商品にいっぺんに効く。
 *
 * ID を変えるとき: GitHub の Settings → Secrets and variables → Actions → **Variables** に
 *   AMAZON_TAG（例 xxxx-22）／ RAKUTEN_AFFILIATE_ID（例 0ea62065.34400275.…）
 * を入れて build-static を流す（.github/workflows/build-static.yml が NEXT_PUBLIC_〜 に渡す）。
 * Variables が空なら下の既定（どちらもユーザー本人の ID）を使う（ほかの人の ID は絶対に入れない）。
 */
const AMAZON_TAG = process.env.NEXT_PUBLIC_AMAZON_TAG || "wanc0968-22";
/** ユーザー本人の楽天アフィリエイトID（2027-01-02、本人が作ったリンクから）。リンクに出る公開の番号 */
const RAKUTEN_ID = (process.env.NEXT_PUBLIC_RAKUTEN_AFFILIATE_ID || "5bcc6b44.e650e7ca.5bcc6b45.e84bf1a1").trim();

export const RAKUTEN_IS_AFFILIATE = RAKUTEN_ID !== "";

/** 商品ページ。ASIN が分からないときは検索の画面 */
export function amazonUrl(asin: string | null, keyword: string): string {
  return asin
    ? `https://www.amazon.co.jp/dp/${asin}?tag=${encodeURIComponent(AMAZON_TAG)}`
    : `https://www.amazon.co.jp/s?k=${encodeURIComponent(keyword)}&tag=${encodeURIComponent(AMAZON_TAG)}`;
}

/** 楽天市場の検索の画面 */
export function rakutenUrl(keyword: string): string {
  const pc = `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(keyword)}/`;
  return RAKUTEN_ID ? `https://hb.afl.rakuten.co.jp/hgc/${RAKUTEN_ID}/?pc=${encodeURIComponent(pc)}` : pc;
}
