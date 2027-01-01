import type { Card } from "@/lib/cards";
import { getAllCards } from "@/lib/cards";
import { getLatestPrices } from "@/lib/realPrice";
import { getLatestShopPrices } from "@/lib/shopPrice";

/** アルバムに渡すカード（ページを軽くするため要る分だけ） */
export type AlbumCard = Pick<
  Card,
  "official_code" | "card_number" | "name" | "idol_name" | "brand" | "category" | "code_suffix" | "is_parallel" | "is_landscape" | "has_front" | "has_back" | "img_ver"
> & {
  /** 弾の道（e1・e2・promo） */
  set: string;
  /** フリマの相場、無ければショップ参考価格 */
  price: number | null;
};

const PROMO = "promo";
export const setSlug = (series: string | null) => (series ? series.toLowerCase() : PROMO);
/** E1 → 1弾。弾の番号が無いカードはプロモ */
export const setLabel = (slug: string) => (slug === PROMO ? "プロモ" : `${slug.replace(/^e/, "")}弾`);

const num = (c: AlbumCard) => Number((c.official_code.split("-")[1] ?? "").split("_")[0]) || 0;

export async function getAlbumCards(): Promise<AlbumCard[]> {
  const [cards, prices, shops] = await Promise.all([getAllCards(), getLatestPrices(), getLatestShopPrices()]);
  return cards
    .map((c) => ({
      official_code: c.official_code,
      card_number: c.card_number,
      name: c.name,
      idol_name: c.idol_name,
      brand: c.brand,
      category: c.category,
      code_suffix: c.code_suffix,
      is_parallel: c.is_parallel,
      is_landscape: c.is_landscape,
      has_front: c.has_front,
      has_back: c.has_back,
      img_ver: c.img_ver,
      set: setSlug(c.series_code),
      price: prices.get(c.id) ?? shops.get(c.id)?.normal?.price ?? null,
    }))
    .sort((a, b) => num(a) - num(b) || Number(a.is_parallel) - Number(b.is_parallel));
}

/** 弾の道の一覧（1弾・2弾…・プロモの順） */
export function albumSets(cards: Pick<AlbumCard, "set">[]): string[] {
  return [...new Set(cards.map((c) => c.set))].sort((a, b) => Number(a === PROMO) - Number(b === PROMO) || a.localeCompare(b, "en", { numeric: true }));
}
