import Link from "next/link";
import { getRareCards, type Card } from "@/lib/cards";
import { getTrackedData } from "@/lib/realPrice";
import { getLatestShopPrices } from "@/lib/shopPrice";
import { yen } from "@/lib/format";
import { CardArt } from "@/components/CardThumb";
import { AutoMarquee } from "@/components/AutoMarquee";

/**
 * 「きらめくレアカード」の流れる帯（ホームと、カードのページの上・内訳の上で使う。2026-11-26〜）。
 *
 * - home     … ホーム。絵の下にレアリティ（パラレル PR など）を出す
 * - compact  … カードのページの一番上。小さめ（2026-11-26、ユーザー指示「小さめにして」）
 * - それ以外 … カードのページの内訳の上。ホームと同じ大きさ
 * カードのページではレアリティの文字を出さない（ユーザー指示「ホーム以外は PRパラレルとかの文言を消したら？」）。
 * 金額の札が絵の下にはみ出すので、文字を出さないときは帯の下にすき間を足す（.strip-norarity）。
 */
export function RareStrip({
  cards,
  priceById,
  home = false,
  compact = false,
}: {
  cards: Card[];
  priceById: Map<number, number>;
  home?: boolean;
  compact?: boolean;
}) {
  if (cards.length === 0) return null;
  const cls = ["rank-section", compact ? "strip-compact" : "", home ? "" : "strip-norarity"].filter(Boolean).join(" ");
  return (
    <section className={cls}>
      <div className="section-head accent-gold">
        <h2 className="section-head-title">
          きらめくレアカード <small>パラレル版</small>
        </h2>
        <Link href="/cards?parallel=1" className="section-more">
          すべて見る
        </Link>
      </div>
      {/* 常に流れ、指で左右にスライドもできる（AutoMarquee、2026-11-16） */}
      <AutoMarquee seconds={36}>
        {[0, 1].map((copy) => (
          <div key={copy} className="auto-marquee-copy" aria-hidden={copy === 1 ? true : undefined}>
            {cards.map((card) => (
              <Link key={card.id} href={`/cards/${encodeURIComponent(card.official_code)}`} className="flow-tile">
                {/* 絵の上のレアリティの印と下の名前は消し、絵の下側に金額の帯、絵の下にレアリティ
                    （2026-11-16、ユーザー指示。流れている間に読めなかったため） */}
                <div className="flow-tile-art">
                  <CardArt card={card} showChip={false} />
                  {priceById.has(card.id) ? <span className="flow-tile-price">{yen(priceById.get(card.id) ?? null)}</span> : null}
                </div>
                {home ? (
                  <span className="flow-tile-rarity">
                    {card.is_parallel ? "パラレル " : ""}
                    {card.code_suffix ?? ""}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        ))}
      </AutoMarquee>
    </section>
  );
}

/**
 * カードのページの帯に流すカードと金額。ホームと同じ選び方・同じ金額（フリマの相場、無ければショップ参考価格）。
 * 全カードのページで同じなので、書き出しの間に1回だけ読む。
 */
let once: Promise<{ cards: Card[]; priceById: Map<number, number> }> | null = null;
export function getRareStrip(): Promise<{ cards: Card[]; priceById: Map<number, number> }> {
  once ??= (async () => {
    const cards = await getRareCards(14);
    const [tracked, shops] = await Promise.all([getTrackedData(cards.map((c) => c.id)), getLatestShopPrices()]);
    const priceById = new Map<number, number>();
    for (const c of cards) {
      const p = tracked.get(c.id)?.summary.current ?? shops.get(c.id)?.normal?.price ?? null;
      if (p !== null) priceById.set(c.id, p);
    }
    return { cards, priceById };
  })();
  return once;
}
