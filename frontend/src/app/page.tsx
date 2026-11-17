import type { Metadata } from "next";
import Link from "next/link";
import { getAllCards, getHomeStats, getIdolList, getRareCards, type Card } from "@/lib/cards";
import { SITE, asset } from "@/lib/site";
import { getTrackedData, type TrackedCardData } from "@/lib/realPrice";
import { getLatestShopPrices, getShopMiniHistories, type ShopPrice } from "@/lib/shopPrice";
import { yen } from "@/lib/format";
import { RARITY_SHORT_LABEL } from "@/lib/rarity";
import { CardArt } from "@/components/CardThumb";
import { BigTile } from "@/components/BigTile";
import { RankTile } from "@/components/RankTile";
import { Carousel } from "@/components/Carousel";
import { AutoMarquee } from "@/components/AutoMarquee";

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
  // 総合ランキングの行に出す「前日比」と「7日前」（カドソバの総合ランキングと同じ表示、2026-11-16 ユーザー指示）。
  // フリマの相場があるカードはその変化、無いカードはショップ参考価格の推移から出す（下で shopHistories を引いてから）
  const overall = topPriced;
  // 横向きのカード（アクセサリー）だけの価格ランキング（2026-11-16、ユーザー指示「横向きのカードだけのランキング、グラフ付き」）。
  // 縦のカードと並べると絵が小さく見えて埋もれるので、別の並びにする
  const landscapeTop = [...ranked]
    .filter((r) => r.card.is_landscape)
    .sort((a, b) => b.price - a.price)
    .slice(0, RANK_SIZE);
  // ショップ参考価格で出すタイルだけ、その推移を引く
  const shopHistories = await getShopMiniHistories(
    [...topPriced, ...landscapeTop].filter((r) => r.data?.summary.current == null).map((r) => r.card.id),
  );
  const dayMs = 86_400_000;
  const overallRows = overall.map((r) => {
    if (r.data?.summary.current != null) {
      const s = r.data.summary;
      return {
        ...r,
        delta: s.change1.amount,
        deltaRatio: s.change1.ratio,
        before7: s.change7.amount != null ? r.price - s.change7.amount : null,
      };
    }
    // ショップ参考価格: 最後の点が今の値段。1つ前の点と比べ、7日前はその日以前で一番近い点
    const hist = shopHistories.get(r.card.id) ?? [];
    const last = hist[hist.length - 1];
    const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
    let before7: number | null = null;
    if (last) {
      const target = new Date(last.date).getTime() - 7 * dayMs;
      for (const p of hist) if (new Date(p.date).getTime() <= target) before7 = p.price;
    }
    const delta = prev ? r.price - prev.price : null;
    return { ...r, delta, deltaRatio: prev && prev.price > 0 && delta !== null ? (delta / prev.price) * 100 : null, before7 };
  });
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

        <div className="hero-cta-row">
          <Link href="/cards" className="hero-cta">
            カードを探す <span aria-hidden="true">→</span>
          </Link>
        </div>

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

      {rareCards.length > 0 ? (
        <section className="rank-section">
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
                  {rareCards.map((card) => (
                    <Link
                      key={card.id}
                      href={`/cards/${encodeURIComponent(card.official_code)}`}
                      className="flow-tile"
                    >
                      {/* 絵の上のレアリティの印と下の名前は消し、絵の下側に金額の帯、絵の下にレアリティ
                          （2026-11-16、ユーザー指示。流れている間に読めなかったため） */}
                      <div className="flow-tile-art">
                        <CardArt card={card} showChip={false} />
                        {priceById.has(card.id) ? (
                          <span className="flow-tile-price">{yen(priceById.get(card.id) ?? null)}</span>
                        ) : null}
                      </div>
                      <span className="flow-tile-rarity">
                        {card.is_parallel ? "パラレル " : ""}
                        {card.code_suffix ?? ""}
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
          </AutoMarquee>
        </section>
      ) : null}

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
            {topPriced.map(({ card, data, shop }) => (
              <BigTile
                key={card.id}
                card={card}
                data={data}
                shop={shop}
                shopPoints={shopHistories.get(card.id)}
              />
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
            {landscapeTop.map(({ card, data, shop }) => (
              <BigTile
                key={card.id}
                card={card}
                data={data}
                shop={shop}
                shopPoints={shopHistories.get(card.id)}
              />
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
              総合ランキング <small>販売中の平均の高い順</small>
            </h2>
            {/* 押した先はグラフ付きのランキング（/ranking）。カドソバの総合ランキングと同じ（2026-11-15、ユーザー指示）。
                一覧（/cards）に飛ばすと絵と値段だけになってグラフが消えてしまう */}
            <Link href="/ranking" className="section-more">
              すべて見る
            </Link>
          </div>
          <div className="rank-list">
            {overallRows.map(({ card, price, delta, deltaRatio, before7 }, i) => (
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
                  <div className="rank-row-price">
                    {yen(price)}
                    {delta != null && delta !== 0 ? (
                      <span className={`rank-row-delta ${delta > 0 ? "diff-up" : "diff-down"}`}>
                        （{delta > 0 ? "+" : ""}
                        {yen(delta)}
                        {deltaRatio != null ? ` ${deltaRatio > 0 ? "+" : ""}${deltaRatio.toFixed(1)}%` : ""}）
                      </span>
                    ) : null}
                  </div>
                  <dl className="rank-row-kv">
                    {before7 !== null ? (
                      <>
                        <dt>7日前</dt>
                        <dd>{yen(before7)}</dd>
                      </>
                    ) : null}
                    {card.code_suffix ? (
                      <>
                        <dt>レアリティ</dt>
                        <dd>{RARITY_SHORT_LABEL[card.code_suffix] ?? card.code_suffix}</dd>
                      </>
                    ) : null}
                    {card.idol_name ? (
                      <>
                        <dt>アイドル</dt>
                        <dd>{card.idol_name}</dd>
                      </>
                    ) : null}
                  </dl>
                </div>
              </Link>
            ))}
            {/* 6行目は続きへの入口。5枚で止まると、ここで終わりだと思われる */}
            <Link href="/ranking" className="rank-row-item rank-row-more">
              すべて見る
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          <p className="sample-note">
            ※ ER・PRカードはYahoo!フリマの販売中の出品の平均、それ以外とフリマの相場が出せない
            カードはカードショップ（某店）の販売価格です。
          </p>
        </section>
      ) : null}

      {idols.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              アイドルでさがす <small>{idols.length}人</small>
            </h2>
          </div>
          <div className="idol-chip-grid">
            {idols.map(({ idol_name, count }) => (
              <Link
                key={idol_name}
                href={`/cards?idol=${encodeURIComponent(idol_name)}`}
                className="idol-chip"
              >
                {idol_name}
                <span className="idol-chip-count">{count}枚</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
