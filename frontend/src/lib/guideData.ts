import { getAllCards, type Card } from "@/lib/cards";
import { getLatestPrices } from "@/lib/realPrice";
import { getLatestShopPrices } from "@/lib/shopPrice";

/** ガイドで使うカード1枚ぶん（フリマの相場と、ショップ参考価格） */
export type GuideCard = Card & {
  flea: number | null;
  shop: number | null;
  /** 値段の目安: フリマの相場があればそれ、無ければショップ参考価格 */
  price: number | null;
};

/** ガイドのページを書き出すときに1回だけ読む（毎晩の書き出しで作り直す） */
export async function getGuideCards(): Promise<GuideCard[]> {
  const [cards, flea, shops] = await Promise.all([getAllCards(), getLatestPrices(), getLatestShopPrices()]);
  return cards.map((c) => {
    const f = flea.get(c.id) ?? null;
    const s = shops.get(c.id)?.normal?.price ?? null;
    return { ...c, flea: f, shop: s, price: f ?? s };
  });
}

export const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;

export const median = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

export const cardHref = (c: Pick<Card, "official_code">) => `/cards/${encodeURIComponent(c.official_code)}`;
