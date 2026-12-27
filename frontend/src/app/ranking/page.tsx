import type { Metadata } from "next";
import { Suspense } from "react";
import { getAllCards, type Card } from "@/lib/cards";
import { getTrackedData } from "@/lib/realPrice";
import { getLatestShopPrices, getShopMiniHistories } from "@/lib/shopPrice";
import { sparkLine } from "@/components/MiniSpark";
import { SITE } from "@/lib/site";
import { RankingFromUrl, RankingView, type RankedItem } from "@/components/RankingView";
import { CATEGORY_ORDER, orderedOptions } from "@/lib/cardAttributes";

// 毎日の更新のあとに1回だけ作り、あとは作り置きを出す（日輪と同じ F2）。
// 並び（?sort=）・タブ（?type= など）の切り替えはブラウザ側（RankingView）で行う。
export const dynamic = "force-static";
export const revalidate = false;

/**
 * ランキングのページ（日輪の /ranking と同じ作り、2026-11-11）。
 * ホームの「価格ランキング」の「すべて見る」を押した先。
 * 2026-12-26 から、1〜3位を表彰台・4位からリスト、値上がり・値下がりにも切り替えられる形（カドソバと同じ）。
 */

export const metadata: Metadata = {
  title: `カードランキング｜${SITE.game}の相場・価格推移｜${SITE.name}`,
  description:
    `${SITE.game}のカードを販売中の平均の高い順に並べています。`
    + "前日からの値上がり・値下がりの大きいカードにも切り替えられます。",
  alternates: { canonical: "/ranking" },
};

export default async function RankingPage() {
  const allCards: Card[] = await getAllCards();
  const tracked = allCards.filter((c) => c.code_suffix === "ER" || c.code_suffix === "PR");
  const [trackedData, shops] = await Promise.all([
    getTrackedData(tracked.map((c) => c.id)),
    getLatestShopPrices(),
  ]);

  // 画面に出す金額（フリマの相場、無ければショップ参考価格）で並べる（ホームと同じ）
  const ranked = allCards
    .map((card) => {
      const data = trackedData.get(card.id);
      const shop = shops.get(card.id)?.normal ?? null;
      const price = data?.summary.current ?? shop?.price ?? null;
      return price === null ? null : { card, data, shop, price };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.price - a.price);

  // カテゴリ別・アイドル別のタブもここから絞るので、値段のあるカードは全部渡す（アイカツは全部で130枚ほど）。
  // 画面には並べるのに要る分だけ渡す。小さい線は、ここで形にしてから渡す（2026-12-27）
  const shopHistories = await getShopMiniHistories(
    ranked.filter((r) => r.data?.summary.current == null).map((r) => r.card.id),
    14,
  );
  const items: RankedItem[] = ranked.map((r) => {
    const s = r.data?.summary;
    const useShop = s?.current == null;
    return {
      card: r.card,
      price: r.price,
      useShop,
      diff: useShop ? null : (s?.change1.amount ?? null),
      ratio: useShop ? null : (s?.change1.ratio ?? null),
      asking: useShop ? null : (s?.askingCount ?? null),
      spark: sparkLine(useShop ? (shopHistories.get(r.card.id) ?? []) : (r.data?.series ?? [])),
    };
  });

  // カテゴリ別のボタンは公式の並び順、アイドル別はランキングに載るカードの多い順
  const categories = orderedOptions(items.map((r) => r.card.category), CATEGORY_ORDER);
  const idolCount = new Map<string, number>();
  for (const r of items) {
    if (r.card.idol_name) idolCount.set(r.card.idol_name, (idolCount.get(r.card.idol_name) ?? 0) + 1);
  }
  const idols = [...idolCount.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);

  return (
    <>
      <div className="section-head accent-pink" style={{ marginTop: 4 }}>
        <h1 className="section-head-title">
          カードランキング
        </h1>
      </div>

      <Suspense fallback={<RankingView items={items} categories={categories} idols={idols} />}>
        <RankingFromUrl items={items} categories={categories} idols={idols} />
      </Suspense>

      <div className="home-note">
        相場は Yahoo!フリマ の出品を毎日記録して出しています。フリマの相場が無いカードは
        ショップ参考価格で並べています。
      </div>
    </>
  );
}
