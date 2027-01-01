import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, NEWEST, PERKS, PRODUCTS, RELEASED, SOURCES, UPCOMING, WATCHED_AT, timeLabel, toRow, todayJst, type Category } from "@/lib/products";
import { SITE, asset } from "@/lib/site";
import { ProductList } from "@/components/ProductList";
import { ProtectionGoods } from "@/components/ProtectionGoods";

export const dynamic = "force-static";
export const revalidate = false;

const TITLE = `アイカツ！アンコールの予約・新商品情報｜カードつき商品と再販まとめ｜${SITE.name}`;
const DESCRIPTION = `${SITE.game}の新商品・予約・再販・重版の情報まとめ。ドレスアップコレクションやちゃおの付録カードなど${PRODUCTS.length}商品の発売日・値段・付くカード・予約の状況を、確かめた日時つきで見られます。`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/products" },
  openGraph: { type: "website", siteName: SITE.name, locale: "ja_JP", url: `${SITE.url}/products`, title: TITLE, description: DESCRIPTION, images: [asset("/hero-banner.webp")] },
};

const FAQ: [string, string][] = [
  ["アイカツ！アンコールのカードがつく商品はどれですか？", "「カードつき」の印がある商品です。雑誌の付録、アイカツフォンなどのおもちゃ、カードホルダー、ドレスアップコレクションなどがあります。つくカードの番号が分かっているものは、商品のページでカードの絵と名前も見られます。"],
  ["「確認中」とは何ですか？", "予約の受付や在庫を、今日の時点で確かめきれていないという意味です。予約は店ごとに止まったり再開したりするので、分からないものを推測で「受付中」とは書きません。お店のページで確かめてください。"],
  ["売り切れの商品は、定価より高くても買ったほうがいいですか？", "急がなくても大丈夫なことが多いです。公式ファンブックのように重版が決まっている商品もあります。定価と再入荷の情報を見てから決めるのがおすすめです。"],
];

const d = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

export default function ProductsPage() {
  const today = todayJst();
  const perks = PERKS.filter((p) => !p.to || p.to >= today);
  const used = Object.keys(CATEGORIES).filter((c) => PRODUCTS.some((p) => p.category === c)) as Category[];
  const waiting = UPCOMING.filter((p) => p.statusBy !== "ended");
  const ended = UPCOMING.filter((p) => p.statusBy === "ended");
  const log = PRODUCTS.flatMap((p) => p.history.map(([date, text]) => ({ date, text, p }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const order = [...UPCOMING, ...RELEASED];
  return (
    <div className="pd-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "ホーム", item: SITE.url }, { "@type": "ListItem", position: 2, name: "予約・新商品情報", item: `${SITE.url}/products` }] },
            { "@context": "https://schema.org", "@type": "ItemList", name: "アイカツ！アンコールの予約・新商品", numberOfItems: order.length, itemListElement: order.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: `${SITE.url}/products/${p.slug}` })) },
            { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
          ]),
        }}
      />
      <nav className="breadcrumb">
        <Link href="/">ホーム</Link> › 予約・新商品情報
      </nav>
      <h1 className="page-title">予約・新商品情報</h1>
      <p className="page-sub">
        {SITE.game}のカードつき商品やグッズを、発売日・値段・付くカード・予約の状況でまとめました。
        {WATCHED_AT ? <span className="pd-watched">公式ページの見回り {timeLabel(WATCHED_AT)}</span> : null}
      </p>

      <ProductList
        filters={[{ key: "all", label: "すべて" }, { key: "card", label: "カードつき" }, ...used.map((c) => ({ key: c, label: CATEGORIES[c] }))]}
        groups={[
          { title: "これから発売", note: "発売が早い順", rows: waiting.map(toRow) },
          { title: "発売中", note: "新しい順", rows: RELEASED.map(toRow) },
          { title: "受付が終わった商品", note: "再販があればお知らせ", rows: ended.map(toRow) },
        ]}
      />

      {perks.length ? (
        <section className="pd-group">
          <h2>いまカードがもらえる特典</h2>
          {perks.map((p) => (
            <div key={p.title} className="pd-box">
              <strong>{p.title}</strong>
              <p>{p.text}</p>
              <p className="pd-dim">
                {d(p.from)}〜{p.to ? d(p.to) : "なくなりしだい終了"}　{d(p.checkedAt)}に確認
              </p>
              <p className="pd-links">
                {p.cards.map((c) => (
                  <Link key={c} href={`/cards/${c}`}>
                    {c.split("_")[0]} を見る
                  </Link>
                ))}
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  公式の案内
                </a>
              </p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="pd-group">
        <h2>最近の動き</h2>
        <ul className="pd-log">
          {log.map((l) => (
            <li key={`${l.date}${l.p.slug}${l.text}`}>
              <time dateTime={l.date}>{d(l.date)}</time>
              <span>
                <Link href={`/products/${l.p.slug}`}>{l.p.short}</Link>
                {l.text}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ProtectionGoods />

      <section className="pd-group pd-faq">
        <h2>よくある質問</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="pd-group">
        <h2>情報の確かめ方</h2>
        <p className="pd-note">
          1日2回、{SOURCES.filter((s) => s.auto).map((s) => s.name).join("、")}のページに変わったところが無いかを自動で見ています。
          見つけた変化は、内容を確かめてからのせます。
          {SOURCES.filter((s) => !s.auto).map((s) => s.name).join("・")}は自動で読むことができない（または禁止されている）ため、自動の見回りには入っていません。
          「発売中」は発売日を過ぎたという意味で、在庫はお店によってちがいます。
        </p>
        <p className="pd-note">
          商品の絵はイメージです。写真は公式ページやお店のページで見てください。新しく分かった商品は{NEWEST.length ? "「最近の動き」にも" : ""}のせます。
        </p>
      </section>
    </div>
  );
}
