import type { Metadata } from "next";
import Link from "next/link";
import { getAllCards, getHomeStats, getIdolList, getRareCards, type Card } from "@/lib/cards";
import { SITE, asset } from "@/lib/site";
import { getTrackedData, type TrackedCardData } from "@/lib/realPrice";
import { getLatestShopPrices, getShopMiniHistories, type ShopPrice } from "@/lib/shopPrice";
import { SHOP_SHORT_LABEL } from "@/lib/shopLabel";
import { yen } from "@/lib/format";
import { CardArt } from "@/components/CardThumb";
import { BigTile } from "@/components/BigTile";
import { RankTile } from "@/components/RankTile";
import { MiniSpark } from "@/components/MiniSpark";
import { CoordTile } from "@/components/CoordTile";
import { coordPairs } from "@/lib/coordSets";
import { Carousel } from "@/components/Carousel";
import { IdolRow } from "@/components/IdolFace";
import { IDOLS } from "@/lib/idols";
import { RareStrip } from "@/components/RareStrip";
import { NewSeriesNotice } from "@/components/NewSeriesNotice";
import { ProductTabs } from "@/components/ProductTabs";
import { FEATURED, NEWEST, PRODUCTS, RESTOCK, UPCOMING, toRow } from "@/lib/products";
import { HomeBlogTop } from "@/components/BlogSidebar";

// 毎日の更新のあとに1回だけ作り、あとは作り置きを出す（カドソバの F2 と同じ、2026-11-05）。
// 作り直しは /api/revalidate が行う。見に来た人やロボットが来てもDB（Neon）は起きない。
// 本物のアドレスは kadosoba.com/aikatsu（末尾の / なし。"/" と書くと /aikatsu/ になり転送が挟まる）
export const metadata: Metadata = { alternates: { canonical: SITE.url } };

export const dynamic = "force-static";
export const revalidate = false;

function num(n: number): string {
  return n.toLocaleString("ja-JP");
}

// カドソバのホームと同じく、並びは5枚で止めて6枚目を「すべて見る」にする
const RANK_SIZE = 5;
// 総合ランキングは1行が低いので7枚（2026-12-27）
const OVERALL_SIZE = 7;

/**
 * 並びの最後に置く「すべて見る」（カドソバの MoreTile と同じ）。
 * 隣のカードと同じ大きさにして、並びから浮かないようにしている。
 * グラフ付きの大きいタイルの並びには置かない（見出しの右の「すべて見る」で足りる）。
 */
function MoreTile({ href }: { href: string }) {
  return (
    <Link href={href} className="rank-tile more-tile">
      <div className="more-box">
        <span className="more-box-text">
          すべて見る
          <span aria-hidden="true"> →</span>
        </span>
      </div>
    </Link>
  );
}

export default async function HomePage() {
  // DBが落ちていれば例外のまま。エラー表示を作り置きすると次の更新まで丸1日出続けるので、
  // 作り直しを失敗させて前の作り置きを残す（カドソバの orThrow と同じ考え方）
  const [summary, rareCards, idols, allCards]: [
    Awaited<ReturnType<typeof getHomeStats>>,
    Card[],
    Awaited<ReturnType<typeof getIdolList>>,
    Card[],
  ] = await Promise.all([getHomeStats(), getRareCards(14), getIdolList(), getAllCards()]);

  // 実相場を追跡しているのはER・PR(26枚)だけ
  const tracked = allCards.filter((c) => c.code_suffix === "ER" || c.code_suffix === "PR");
  const trackedData = await getTrackedData(tracked.map((c) => c.id));

  const priced = tracked
    .map((card) => ({ card, data: trackedData.get(card.id) }))
    .filter((p): p is { card: Card; data: NonNullable<(typeof p)["data"]> } => Boolean(p.data));

  // 価格ランキングは全カードから。画面に出す金額（フリマの相場、無ければ
  // ショップ参考価格）で並べる（カドソバの effectivePrice と同じ考え方）
  const shops = await getLatestShopPrices();
  type Ranked = { card: Card; data: TrackedCardData | undefined; shop: ShopPrice | null; price: number };
  const ranked: Ranked[] = allCards
    .map((card): Ranked | null => {
      const data = trackedData.get(card.id);
      const shop = shops.get(card.id)?.normal ?? null;
      const price = data?.summary.current ?? shop?.price ?? null;
      return price === null ? null : { card, data, shop, price };
    })
    .filter((r): r is Ranked => r !== null);
  const topPriced = [...ranked].sort((a, b) => b.price - a.price).slice(0, RANK_SIZE);
  // きらめくレアカード（流れる並び）の絵の下側に出す金額（2026-11-16）
  const priceById = new Map(ranked.map((r) => [r.card.id, r.price]));
  // 総合ランキングの行に出す「前日比」と小さいグラフ（2026-12-27、ユーザー指示）。
  // フリマの相場があるカードはその推移、無いカードはショップ参考価格の推移から出す（下で shopHistories を引いてから）
  const overall = [...ranked].sort((a, b) => b.price - a.price).slice(0, OVERALL_SIZE);
  // 横向きのカード（アクセサリー）だけの価格ランキング（2026-11-16、ユーザー指示「横向きのカードだけのランキング、グラフ付き」）。
  // 縦のカードと並べると絵が小さく見えて埋もれるので、別の並びにする
  const landscapeTop = [...ranked]
    .filter((r) => r.card.is_landscape)
    .sort((a, b) => b.price - a.price)
    .slice(0, RANK_SIZE);
  // ショップ参考価格で出すタイルだけ、その推移を引く
  const shopHistories = await getShopMiniHistories(
    [...overall, ...landscapeTop].filter((r) => r.data?.summary.current == null).map((r) => r.card.id),
  );
  const withTrend = (r: Ranked) => {
    if (r.data?.summary.current != null) {
      // 販売中の平均が線にならない（出品が3件未満の日が続いた）ときは、売れた価格の平均で線を引く（2026-11-15）
      const bySold = r.data.series.length < 2 && r.data.soldSeries.length >= 2;
      return {
        ...r,
        delta: r.data.summary.change1.amount,
        points: bySold ? r.data.soldSeries : r.data.series,
        label: bySold ? "売れた価格の平均" : undefined,
      };
    }
    // ショップ参考価格: 最後の点が今の値段。1つ前の点と比べる
    const points = shopHistories.get(r.card.id) ?? [];
    const prev = points.length >= 2 ? points[points.length - 2] : null;
    return { ...r, delta: prev ? r.price - prev.price : null, points, label: SHOP_SHORT_LABEL };
  };
  const overallRows = overall.map(withTrend);
  // コーデ一式の合計（通常版とパラレル版が両方あるコーデだけ）
  const coords = coordPairs(allCards.map((card) => ({ ...card, price: priceById.get(card.id) ?? null })));
  const gainers = [...priced]
    .filter((p) => (p.data.summary.change7.ratio ?? 0) > 0)
    .sort((a, b) => (b.data.summary.change7.ratio ?? 0) - (a.data.summary.change7.ratio ?? 0))
    .slice(0, RANK_SIZE);
  const losers = [...priced]
    .filter((p) => (p.data.summary.change7.ratio ?? 0) < 0)
    .sort((a, b) => (a.data.summary.change7.ratio ?? 0) - (b.data.summary.change7.ratio ?? 0))
    .slice(0, RANK_SIZE);

  return (
    <>
      {/* パソコンだけ、一番上に最新の記事（ブログの形。スマホでは CSS で隠す。2026-12-26） */}
      <HomeBlogTop />
      <section className="hero">
        {/* アイキャッチ画像（ユーザー支給、2048×768 を 2000・1000px の webp にしたもの） */}
        <h1 className="sr-only">
          {SITE.name}｜{SITE.game} 最新相場
        </h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hero-image"
          src={asset("/hero-banner-1000.webp")}
          srcSet={`${asset("/hero-banner-1000.webp")} 1000w, ${asset("/hero-banner.webp")} 2000w`}
          sizes="(min-width: 1040px) 1000px, 100vw"
          width={2000}
          height={750}
          alt={`${SITE.name} フリマの相場がわかる アイカツ最新相場`}
          fetchPriority="high"
          decoding="async"
        />

        <div className="hero-stats">
          <div className="hero-stat">
            <div className="hero-stat-value">{num(summary.total)}</div>
            <div className="hero-stat-label">収録カード</div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-value">{num(summary.trackedListings)}</div>
            <div className="hero-stat-label">追跡中の出品</div>
          </div>
          <div className="hero-stat">
            <div className="hero-stat-value">{summary.active ? "Active" : "停止中"}</div>
            <div className="hero-stat-label">更新状態</div>
          </div>
        </div>
      </section>

      {/* お知らせ（新しい弾の追加。カドソバと同じ場所＝数字の下・横に流れる帯の上） */}
      <NewSeriesNotice
        countBySeries={allCards.reduce<Record<string, number>>((m, c) => {
          if (c.series_code) m[c.series_code] = (m[c.series_code] ?? 0) + 1;
          return m;
        }, {})}
      />

      {/* きらめくレアカード（カードのページでも同じ帯を使う。components/RareStrip.tsx） */}
      <RareStrip cards={rareCards} priceById={priceById} home />

      {topPriced.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              コーデ価格ランキング <small>販売中の平均の高い順</small>
            </h2>
            <Link href="/ranking" className="section-more">
              すべて見る
            </Link>
          </div>
          {/* 1枚ずつ止める（惰性で2枚3枚と飛ばさない）。カドソバと同じ */}
          <Carousel variant="snap-one">
            {topPriced.map(withTrend).map(({ card, price, delta, points, label }, i) => (
              <BigTile key={card.id} card={card} no={i + 1} price={price} delta={delta} points={points} label={label} />
            ))}
          </Carousel>
        </section>
      ) : (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              コーデ価格ランキング <small>販売中の平均の高い順</small>
            </h2>
          </div>
          <div className="empty">まだ価格データがありません。記録が溜まると表示されます。</div>
        </section>
      )}

      {/* 予約・新商品（2027-01-01〜、ユーザー指示） */}
      <section className="rank-section">
        <div className="section-head accent-pink">
          <h2 className="section-head-title">
            予約・新商品 <small>カードつき商品など</small>
          </h2>
          <Link href="/products" className="section-more">
            すべて見る
          </Link>
        </div>
        <ProductTabs
          rows={PRODUCTS.map(toRow)}
          lists={{
            pick: FEATURED.map((p) => p.slug),
            soon: UPCOMING.filter((p) => p.statusBy !== "ended").map((p) => p.slug),
            new: NEWEST.map((p) => p.slug),
            back: RESTOCK.map((p) => p.slug),
          }}
        />
      </section>

      {landscapeTop.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              アクセサリーランキング <small>販売中の平均の高い順</small>
            </h2>
            <Link href={`/ranking?by=category&c=${encodeURIComponent("アクセサリー")}`} className="section-more">
              すべて見る
            </Link>
          </div>
          <Carousel variant="snap-one">
            {landscapeTop.map(withTrend).map(({ card, price, delta, points, label }, i) => (
              <BigTile key={card.id} card={card} no={i + 1} price={price} delta={delta} points={points} label={label} />
            ))}
          </Carousel>
        </section>
      ) : null}

      {gainers.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              値上がり <small>前7日間・ER・PRのみ</small>
            </h2>
            <Link href="/cards?sort=change_desc" className="section-more">
              すべて見る
            </Link>
          </div>
          <Carousel>
            {gainers.map(({ card, data }, i) => (
              <RankTile
                key={card.id}
                card={card}
                no={i + 1}
                price={data.summary.current}
                ratio={data.summary.change7.ratio}
              />
            ))}
            <MoreTile href="/cards?sort=change_desc" />
          </Carousel>
        </section>
      ) : null}

      {losers.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              値下がり <small>前7日間・ER・PRのみ</small>
            </h2>
            <Link href="/cards?sort=change_asc" className="section-more">
              すべて見る
            </Link>
          </div>
          <Carousel>
            {losers.map(({ card, data }, i) => (
              <RankTile
                key={card.id}
                card={card}
                no={i + 1}
                price={data.summary.current}
                ratio={data.summary.change7.ratio}
              />
            ))}
            <MoreTile href="/cards?sort=change_asc" />
          </Carousel>
        </section>
      ) : null}

      {overall.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              総合ランキング <small>グラフは直近10日</small>
            </h2>
            {/* 押した先はグラフ付きのランキング（/ranking）。カドソバの総合ランキングと同じ（2026-11-15、ユーザー指示）。
                一覧（/cards）に飛ばすと絵と値段だけになってグラフが消えてしまう */}
            <Link href="/ranking" className="section-more">
              すべて見る
            </Link>
          </div>
          <div className="rank-list">
            {overallRows.map(({ card, price, delta, points }, i) => (
              <Link
                key={card.id}
                href={`/cards/${encodeURIComponent(card.official_code)}`}
                className="rank-row-item"
              >
                <span className={`rank-row-no ${i < 3 ? `medal-${i + 1}` : ""}`}>{i + 1}</span>
                <div className="rank-row-art">
                  <CardArt card={card} showChip={false} />
                </div>
                <div className="rank-row-body">
                  <div className="rank-row-name">{card.name ?? card.official_code}</div>
                  <div className="rank-row-idol">
                    {card.is_parallel ? (
                      <span className="rank-row-star" role="img" aria-label="パラレル">
                        ★
                      </span>
                    ) : null}
                    {card.idol_name}
                  </div>
                </div>
                <MiniSpark points={points} />
                <div className="rank-row-money">
                  <div className="rank-row-price">{yen(price)}</div>
                  {delta != null ? (
                    <div className={`rank-row-delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}`}>
                      {delta > 0 ? "▲ " : delta < 0 ? "▼ " : ""}
                      {delta !== 0 ? yen(Math.abs(delta)) : "変わらず"}
                    </div>
                  ) : null}
                </div>
              </Link>
            ))}
            {/* 最後の行は続きへの入口。途中で止まると、ここで終わりだと思われる */}
            <Link href="/ranking" className="rank-row-item rank-row-more">
              すべて見る
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          <p className="sample-note">
            ※ ★はパラレル。▲▼は前日とくらべた差です。ER・PRカードはYahoo!フリマの販売中の出品の平均、それ以外とフリマの相場が出せない
            カードはカードショップ（某店）の販売価格です。
          </p>
        </section>
      ) : null}

      {coords.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              コーデ一式 <small>通常版をそろえた合計</small>
            </h2>
          </div>
          <Carousel>
            {coords.map(({ normal, parallelTotal }) => (
              <CoordTile key={`${normal.series}-${normal.idol}`} set={normal} parallelTotal={parallelTotal} />
            ))}
          </Carousel>
        </section>
      ) : null}

      {/* アイドルのページ（/idol/〜）への入口。横1列の顔アイコン（2026-12-29） */}
      <IdolRow idols={IDOLS.filter((i) => i.face)} cards={allCards} total={idols.length} />
    </>
  );
}
