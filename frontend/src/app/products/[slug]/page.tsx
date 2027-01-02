import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, PRODUCTS, productBySlug, toRow, type Product } from "@/lib/products";
import { getAlbumCards, type AlbumCard } from "@/lib/albumCards";
import { RAKUTEN_IS_AFFILIATE, amazonUrl, rakutenUrl } from "@/lib/affiliate";
import { SITE, asset } from "@/lib/site";
import { yen } from "@/lib/format";
import { quotePhoto } from "@/lib/quotePhoto";
import { CardArt } from "@/components/CardThumb";
import { BuyLink } from "@/components/BuyLink";
import { ProductRowView, ProductThumb, StatusBadge } from "@/components/ProductRowView";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

export const generateStaticParams = () => PRODUCTS.map((p) => ({ slug: p.slug }));
type Props = { params: Promise<{ slug: string }> };

/** 全カードは書き出しの間に1回だけ読む（Neon の転送量を増やさない） */
let cards: Promise<AlbumCard[]> | null = null;

const titleOf = (p: Product) => `${p.short}の${p.released ? "発売日・値段・付くカード" : "予約・発売日・値段"}｜${SITE.game}`;
const descOf = (p: Product) => `${p.name}の発売日（${p.releaseText.replace(/。.*$/, "")}）、値段、付くカード、予約の状況のまとめ。${p.summary}`.slice(0, 150);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = productBySlug((await params).slug);
  if (!p) return {};
  const url = `/products/${p.slug}`;
  return {
    title: titleOf(p),
    description: descOf(p),
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: SITE.name, locale: "ja_JP", url: SITE.url + url, title: titleOf(p), description: descOf(p), images: [asset("/hero-banner.webp")] },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = productBySlug((await params).slug);
  if (!p) notFound();
  cards ??= getAlbumCards();
  const all = await cards;
  const got = p.cards.codes.map((c) => all.find((x) => x.official_code === c)).filter((c): c is AlbumCard => !!c);
  const priced = got.some((c) => c.price != null);
  const total = got.reduce((n, c) => n + (c.price ?? 0), 0);
  const photo = p.quote ? quotePhoto(p.slug) : null;
  const related = PRODUCTS.filter((x) => x.slug !== p.slug)
    .map((x) => ({ x, n: (x.category === p.category ? 2 : 0) + (x.cards.game === p.cards.game ? 1 : 0) + (x.released ? 0 : 1) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
  const url = `${SITE.url}/products/${p.slug}`;
  const ld: object[] = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["ホーム", SITE.url], ["予約・新商品情報", `${SITE.url}/products`], [p.short, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@context": "https://schema.org", "@type": "WebPage", name: titleOf(p), url, inLanguage: "ja", description: descOf(p), datePublished: p.addedAt, dateModified: p.checkedAt, about: { "@type": "Thing", name: p.name } },
  ];
  if (p.faq.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

  return (
    <article className="pd-page pd-detail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="breadcrumb">
        <Link href="/">ホーム</Link> › <Link href="/products">予約・新商品情報</Link>
      </nav>

      <div className="pd-top">
        <ProductThumb category={p.category} codes={p.cards.codes.slice(0, 3)} />
        <div>
          <div className="pd-row-tags">
            <StatusBadge status={p.status} />
            <span className="pd-tag">{CATEGORIES[p.category]}</span>
            {p.cards.game ? <span className="pd-tag">カードつき</span> : null}
          </div>
          <h1>{p.name}</h1>
        </div>
      </div>
      <p className="pd-status-note">{p.statusNote}</p>

      {p.only ? (
        <p className="pd-note pd-only">{p.only}</p>
      ) : (
        <>
      <div className="pd-buy">
        {(p.asins.length ? p.asins : [{ label: "", asin: null }]).map((a) => (
          <BuyLink key={a.asin ?? "search"} item={p.slug} shop="amazon" href={amazonUrl(a.asin, p.keyword)} className="pd-btn is-amazon" ad>
            Amazonで{a.asin ? "見る" : "さがす"}
            {p.asins.length > 1 ? <small>{a.label}</small> : null}
          </BuyLink>
        ))}
        {/* 楽天は、アフィリエイトの ID を入れるまで出さない（2027-01-01、ユーザー指示「楽天のリンク消して」） */}
        {RAKUTEN_IS_AFFILIATE ? (
          <BuyLink item={p.slug} shop="rakuten" href={rakutenUrl(p.keyword)} className="pd-btn is-rakuten" ad>
            楽天市場でさがす
          </BuyLink>
        ) : null}
      </div>
      <p className="pd-pr">
        <b>PR</b>
      </p>
        </>
      )}

      <dl className="pd-facts">
        <dt>発売日</dt>
        <dd>{p.releaseText}</dd>
        <dt>希望小売価格</dt>
        <dd>{p.price.map((x) => <span key={x}>{x}</span>)}</dd>
        <dt>付くカード</dt>
        <dd>{p.cards.text}</dd>
        {p.restock ? (
          <>
            <dt>再販・重版</dt>
            <dd className="pd-strong">{p.restock.text}</dd>
          </>
        ) : null}
        <dt>メーカー</dt>
        <dd>{p.maker}</dd>
        <dt>最後に確認</dt>
        <dd>
          <time dateTime={p.checkedAt}>{p.checkedLabel}</time>
        </dd>
      </dl>

      {p.shops.length ? (
        <section className="pd-group">
          <h2>お店ごとの予約の状況</h2>
          <ul className="pd-shops">
            {p.shops.map((s) => (
              <li key={s.name}>
                <b>{s.url ? <BuyLink item={p.slug} shop="shop" href={s.url}>{s.name}</BuyLink> : s.name}</b>
                <span className={/受付中/.test(s.status) ? "pd-shop-open" : "pd-shop-st"}>{s.status}</span>
                <small>
                  {s.note}（{Number(s.checkedAt.slice(5, 7))}/{Number(s.checkedAt.slice(8, 10))}時点）
                </small>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pd-group">
        <h2>どんな商品？</h2>
        <p className="pd-text">{p.summary}</p>
        {p.quote && photo ? (
          <figure className="pd-quote">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(`/quote/${photo.file}`)} width={photo.w} height={photo.h} alt={`${p.short}（公式サイトの写真）`} loading="lazy" decoding="async" />
            <figcaption>
              {p.quote.note ? (
                <>
                  {p.quote.note}
                  <br />
                </>
              ) : null}
              引用元：
              <a href={p.quote.page} target="_blank" rel="noopener noreferrer">
                {p.quote.from}
              </a>
              <br />
              {p.quote.credit}
            </figcaption>
          </figure>
        ) : null}
        <ul className="pd-points">{p.points.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      {got.length ? (
        <section className="pd-group">
          <h2>
            {priced ? "付くカードの相場" : "付くカード"} <small>押すとカードのページへ</small>
          </h2>
          <div className="pd-cards">
            {got.map((c) => (
              <Link key={c.official_code} href={`/cards/${encodeURIComponent(c.official_code)}`}>
                <CardArt card={c} showChip={false} />
                <span>{c.name}</span>
                {c.price != null ? <b>{yen(c.price)}</b> : priced ? <b>相場なし</b> : null}
              </Link>
            ))}
          </div>
          {got.length > 1 && got.every((c) => c.price != null) ? (
            <p className="pd-note">
              カード{got.length}種類の合計は {yen(total)}。商品の値段（{p.price[0]}）とくらべる目安にしてください。相場はフリマの出品の平均か、カードショップの販売価格です。
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="pd-group">
        <h2>買い方のヒント</h2>
        <ul className="pd-points">{p.howto.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      {p.faq.length ? (
        <section className="pd-group pd-faq">
          <h2>よくある質問</h2>
          {p.faq.map(([q, a]) => (
            <details key={q} open>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      ) : null}

      <section className="pd-group">
        <h2>公式の情報</h2>
        <ul className="pd-official">
          {p.official.map((o) => (
            <li key={o.url}>
              <BuyLink item={p.slug} shop="official" href={o.url}>{o.label}</BuyLink>
            </li>
          ))}
        </ul>
      </section>

      <section className="pd-group">
        <h2>これまでの動き</h2>
        <ul className="pd-log">
          {[...p.history].reverse().map(([date, text]) => (
            <li key={date + text}>
              <time dateTime={date}>{date.replaceAll("-", "/").replace(/\/0/g, "/")}</time>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="pd-group">
        <h2>ほかの商品</h2>
        <div className="pd-rows">{related.map(({ x }) => <ProductRowView key={x.slug} row={toRow(x)} />)}</div>
        <Link href="/products" className="pd-all">
          予約・新商品をすべて見る <span aria-hidden="true">→</span>
        </Link>
      </section>
      <p className="pd-note">非公式のファンサイトです。上の商品の絵はイメージで、付くカードが分かっている商品はカードの絵を出しています。</p>
    </article>
  );
}
