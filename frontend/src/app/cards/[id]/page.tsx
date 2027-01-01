import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { displayCode, getAllCardCodes, getAllCards, getCard, type Card } from "@/lib/cards";
import { coordSets } from "@/lib/coordSets";
import { idolHref } from "@/lib/idols";
import { SITE, indexableCode } from "@/lib/site";
import { RARITY_SHORT_LABEL, rarityClass } from "@/lib/rarity";
import { getGradeData, getRealPriceSeries, getRealSummary, getRealListings, type Grade, type GradeData } from "@/lib/realPrice";
import { DetailPrice, DetailPriceFromUrl } from "@/components/DetailPrice";
import { getLatestShopPrices, getShopHistory, type ShopPricePoint } from "@/lib/shopPrice";
import { yen, num, dayLabel, mercariSearchUrl, yahooSearchUrl, searchKeyword } from "@/lib/format";
import { CardArtFlip } from "@/components/CardArtFlip";
import { AlbumCoord, AlbumOwn } from "@/components/AlbumOwn";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PriceSection } from "@/components/PriceSection";
import { MiniChange } from "@/components/PriceBadges";
import { RealSalesTable } from "@/components/RealSalesTable";
import { ShopRef } from "@/components/ShopRef";
import { ShopPriceSection } from "@/components/ShopPriceSection";
import { ProtectionGoods } from "@/components/ProtectionGoods";
import { CardProducts } from "@/components/CardProducts";
import { RareStrip, getRareStrip } from "@/components/RareStrip";

// 毎日の更新のあとに1回だけ作り、あとは作り置きを出す（カドソバの F2 と同じ、2026-11-05）。
// 全カードのページをビルドのときに作る（2026-11-17、カドソバと同じ）。毎日の更新の最後に Vercel の Deploy Hook で
// ビルドし直す。サイトが動いている最中に作り直すと Vercel の無料枠（Fluid Active CPU 月4時間）を使うが、ビルドは入らない。
// Deploy Hook が無いときは、これまでどおり /api/revalidate で作り直す。DBが落ちていれば例外のまま（前の作り置きを残す）。
// 無い番号は notFound()（404）。
export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ id: string }[]> {
  const codes = await getAllCardCodes();
  return codes.map((id) => ({ id }));
}

/** 同じコーデのカード（通常版どうし・パラレルどうし）。全カードは書き出しの間に1回だけ読む（Neon の転送量を増やさない） */
let allCards: Promise<Card[]> | null = null;
async function coordOf(card: Card) {
  allCards ??= getAllCards();
  const sets = coordSets((await allCards).map((c) => ({ ...c, price: null })), card.is_parallel);
  return sets.find((s) => s.items.some((c) => c.id === card.id)) ?? null;
}

// フリマの相場を追跡しているのはER・PR(26枚)だけ。
// それ以外（R・N）と、フリマの相場が出せないER・PRは、ショップ参考価格を出す。
// パラレル版も追う（タイトルに「パラレル」と書かれた出品だけを、パラレル版の相場にする）。
function isTracked(card: { code_suffix: string | null; is_parallel: boolean }): boolean {
  return card.code_suffix === "ER" || card.code_suffix === "PR";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const card = await getCard(decodeURIComponent(id));
  if (!card) return { title: `カード｜${SITE.name}` };
  const name = card.name ?? card.official_code ?? "カード";
  const bits = [card.idol_name, card.rarity, card.is_parallel ? "パラレル" : null].filter(Boolean);
  const paren = bits.length ? `（${bits.join(" ")}）` : "";
  // 日輪と同じ形（2026-11-06）。検索されるのはカード名なので先頭に置き、
  // 「アイカツ ○○ 相場」のような打ち方にも引っかかるよう「相場・価格推移」とゲーム名を足す。
  const title = `${name}${paren}の相場・価格推移｜${SITE.game}`;
  const description = isTracked(card)
    ? `${SITE.game}「${name}」${paren}の相場と値動き。Yahoo!フリマの出品を毎日記録し、値動きをグラフで見られます。`
    : `${SITE.game}「${name}」${paren}のショップ参考価格。カード画像と収録情報も見られます。`;
  return {
    title,
    description,
    alternates: { canonical: `/cards/${encodeURIComponent(id)}` },
    // 審査中（REVIEW_MODE）は、フリマの相場を取っていないカードを検索に出さない。リンクはたどってよい
    ...(indexableCode(card.official_code) ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title, description, type: "article" },
  };
}

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const card = await getCard(decodeURIComponent(id));
  if (!card) notFound();

  const tracked = isTracked(card);
  // 帯に流すきらめくレアカード（2026-11-26〜。書き出しの間に1回だけ読む）
  const rare = await getRareStrip();
  const keyword = searchKeyword(card);
  const coord = await coordOf(card);

  let priceSeries: { date: string; price: number }[] = [];
  let summary: Awaited<ReturnType<typeof getRealSummary>> | null = null;
  let grades: Record<Grade, GradeData> | null = null;
  let listings: Awaited<ReturnType<typeof getRealListings>> = [];
  const [shops, shopHistory] = await Promise.all([
    getLatestShopPrices(),
    getShopHistory(card.id),
  ]);
  const shopPrices = shops.get(card.id) ?? { normal: null, parallel: null };
  const shop = shopPrices.normal;
  if (tracked) {
    const [series, s, l, gd] = await Promise.all([
      getRealPriceSeries(card.id),
      getRealSummary(card.id),
      getRealListings(card.id),
      getGradeData(card.id),
    ]);
    grades = gd;
    priceSeries = series.filter((p): p is { date: string; price: number } & typeof p => p.price !== null);
    summary = s;
    listings = l;
  }
  // フリマの相場が出せるか。出せなければショップ参考価格を主役にする（カドソバの
  // BigTile と同じ切り替え。フリマの相場が無いカードにだけ店の値段を大きく出す）
  const hasFlea =
    tracked &&
    grades !== null &&
    Object.values(grades).some((g) => g.current !== null || g.series.length > 0);

  return (
    <>
      {/* 一番上に、きらめくレアカードの帯（小さめ。2026-11-26、ユーザー指示） */}
      <RareStrip cards={rare.cards} priceById={rare.priceById} compact />

      <p className="breadcrumb">
        <Link href="/cards">カード一覧</Link>
      </p>

      <div className="detail-hero">
        <div className="detail-head">
          <div className="detail-head-main">
            {/* 名前は1行に収める（2026-11-27、ユーザー指示「2行になってるから1行に」）。文字数に合わせて文字を小さくする */}
            <h1
              className="page-title detail-name"
              style={{ marginTop: 0, ["--n" as string]: Math.max(8, (card.name ?? "（名称未入力）").length) }}
            >
              {card.name ?? "（名称未入力）"}
            </h1>
            <div className="chip-row">
              <span className="badge mono">{displayCode(card)}</span>
              {card.is_parallel ? <span className="badge parallel">パラレル</span> : null}
              {card.code_suffix ? (
                <span className={`badge ${rarityClass(card.code_suffix)}`}>
                  {RARITY_SHORT_LABEL[card.code_suffix] ?? card.code_suffix}
                </span>
              ) : null}
              {card.idol_name ? (
                <Link href={idolHref(card.idol_name)} className="badge">
                  {card.idol_name}
                </Link>
              ) : null}
              {/* 公式と同じ分類（2026-11-16）。押すと同じ分類のカードを高い順で見られる */}
              {[
                ["category", card.category],
                ["type", card.coord_type],
                ["brand", card.brand],
              ].map(([key, value]) =>
                value ? (
                  <Link key={key} href={`/cards?${key}=${encodeURIComponent(value)}&sort=price_desc`} className="badge">
                    {value}
                  </Link>
                ) : null,
              )}
            </div>
          </div>
          <FavoriteButton code={card.official_code} />
        </div>

        <div className="detail-art-col">
          <CardArtFlip card={card} />
        </div>

        <AlbumOwn code={card.official_code} name={card.name ?? card.official_code} />

        <div className="buy-row">
          <a
            className="buy-btn mercari"
            href={mercariSearchUrl(keyword, SITE.mercariAffiliateId)}
            target="_blank"
            rel={SITE.mercariAffiliateId ? "sponsored nofollow noreferrer" : "noreferrer"}
          >
            メルカリで探す
          </a>
          <a className="buy-btn yahoo" href={yahooSearchUrl(keyword)} target="_blank" rel="noreferrer">
            フリマで探す
          </a>
        </div>

        {hasFlea && grades ? (
          // 状態（美品／傷あり／すべて）の切り替えは日輪と同じ（DetailPrice、2026-11-11）
          <Suspense
            fallback={
              <DetailPrice
                grades={grades}
                shopAside={shop ? <ShopRef shop={shop} parallel={shopPrices.parallel} variant="aside" history={shopHistory} /> : null}
                shopBelow={shop ? <ShopRef shop={shop} parallel={shopPrices.parallel} variant="below" history={shopHistory} /> : null}
              />
            }
          >
            <DetailPriceFromUrl
              grades={grades}
              shopAside={shop ? <ShopRef shop={shop} parallel={shopPrices.parallel} variant="aside" history={shopHistory} /> : null}
              shopBelow={shop ? <ShopRef shop={shop} parallel={shopPrices.parallel} variant="below" history={shopHistory} /> : null}
            />
          </Suspense>
        ) : shop ? (
          <>
            <div className="detail-price">
              <div className="panel">
                <div className="price-main">
                  <div className="stat-label">ショップ参考価格（{shop.shop}）</div>
                  <div className="price-hero">{yen(shop.price)}</div>
                  <div className="price-asof">{dayLabel(shop.date)}時点</div>
                  <div className="stat-mini-row">
                    <div className="stat-mini-item">
                      <span className="stat-mini-label">在庫</span>
                      <span className="stat-mini-value">
                        {shop.stock === null ? "—" : shop.stock === 0 ? "在庫なし" : `${num(shop.stock)}点`}
                      </span>
                    </div>
                    {shopPrices.parallel ? (
                      <div className="stat-mini-item">
                        <span className="stat-mini-label">パラレル版</span>
                        <span className="stat-mini-value">{yen(shopPrices.parallel.price)}</span>
                      </div>
                    ) : null}
                  </div>
                  {tracked && summary ? (
                    <p className="stat-note">
                      {summary.askingCount > 0
                        ? `フリマの出品は ${summary.askingCount}件`
                        : "フリマの相場はまだありません"}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="detail-chart">
              <div className="panel price-panel">
                <ShopPriceSection points={shopHistory as ShopPricePoint[]} shopLabel={shop.shop} />
                <p className="sample-note">
                  ※ カードショップ（{shop.shop}）の販売価格です。フリマでの取引価格とは異なります。
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="detail-price">
            <div className="panel price-main">
              <div className="stat-label">参考価格</div>
              <div className="price-hero no-data">データ無</div>
              <p className="stat-note">フリマの相場もショップの販売価格も、まだ見つかっていません。</p>
            </div>
          </div>
        )}
      </div>

      {coord ? (
        <AlbumCoord
          series={`${coord.series}（${card.is_parallel ? "パラレル" : "通常版"}）`}
          cards={coord.items.map((c) => ({
            official_code: c.official_code,
            name: c.name,
            code_suffix: c.code_suffix,
            is_parallel: c.is_parallel,
            is_landscape: c.is_landscape,
            has_front: c.has_front,
            has_back: c.has_back,
            img_ver: c.img_ver,
          }))}
        />
      ) : null}

      <CardProducts code={card.official_code} />

      {/* 相場とグラフを見終わった直後、一番関心が高いタイミングで出す（カドソバと同じ場所） */}
      <ProtectionGoods />

      {tracked ? (
        <>
          {/* 内訳の上にも同じ帯（ホームと同じ大きさ。2026-11-26、ユーザー指示） */}
          <RareStrip cards={rare.cards} priceById={rare.priceById} />

          <h2 className="section-title">
            出品・取引の内訳 <small>相場の根拠</small>
          </h2>
          {listings.length === 0 ? (
            <div className="empty">この カードの出品はまだ見つかっていません。</div>
          ) : (
            <RealSalesTable items={listings} mercariUrl={mercariSearchUrl(keyword, SITE.mercariAffiliateId)} />
          )}
        </>
      ) : null}
    </>
  );
}
