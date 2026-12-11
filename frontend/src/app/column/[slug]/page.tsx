import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/column";
import { getPost, getPosts, jaDate, mdDate, postHref } from "@/lib/columnPosts";
import { PostBody } from "@/components/PostBody";
import { SITE } from "@/lib/site";

/** 日付つきのコラム記事（1日1本たまっていく。中身は content/column/<slug>.json） */
export const dynamicParams = false;

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = getPost((await params).slug);
  if (!p) return {};
  return {
    title: `${p.title}｜${SITE.name}`,
    description: p.description,
    alternates: { canonical: postHref(p) },
    openGraph: { title: p.title, description: p.description, type: "article", publishedTime: p.date },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const cat = CATEGORIES.find((c) => c.key === p.category);
  const all = getPosts();
  const idx = all.findIndex((x) => x.slug === p.slug);
  const newer = idx > 0 ? all[idx - 1] : null;
  const older = idx < all.length - 1 ? all[idx + 1] : null;
  const related = all.filter((x) => x.slug !== p.slug && x.category === p.category).slice(0, 4);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.description,
    datePublished: p.date,
    dateModified: p.date,
    author: { "@type": "Organization", name: SITE.name },
    publisher: { "@type": "Organization", name: SITE.name },
    mainEntityOfPage: `${SITE.url}${postHref(p)}`,
  };

  return (
    <article className="doc guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="guide-crumb">
        <Link href="/column">コラム</Link>
        <span aria-hidden="true"> › </span>
        <span>{cat?.label ?? "記事"}</span>
      </nav>
      <h1>
        <span aria-hidden="true">{p.icon} </span>
        {p.title}
      </h1>
      <p className="doc-lead">
        <time dateTime={p.date}>{jaDate(p.date)}</time>の記事｜数字は{mdDate(p.asOf)}時点
      </p>
      <p className="guide-lead">{p.lead}</p>
      <PostBody blocks={p.blocks} />

      <p className="doc-lead">
        記事の数字は{mdDate(p.asOf)}時点のものです。いまの値段は、カード名を押すと見られます（毎晩更新）。
        値段は Yahoo!フリマで販売中の出品の平均（美品）で、実際に売れる値段より少し高めに出ることがあります。
      </p>

      <h2>あわせて読みたい</h2>
      <ul className="guide-more">
        <li><Link href="/column/parallel-ranking">パラレル相場ランキング【毎日更新】</Link></li>
        {related.map((r) => (
          <li key={r.slug}><Link href={postHref(r)}>{r.title}</Link></li>
        ))}
      </ul>
      <nav className="column-pager">
        {older ? <Link href={postHref(older)}>← 前の記事<span>{older.title}</span></Link> : <span />}
        {newer ? <Link href={postHref(newer)} className="column-pager-next">次の記事 →<span>{newer.title}</span></Link> : <span />}
      </nav>
      <p>
        <Link href="/column/archive" className="column-cta">過去の記事をすべて見る →</Link>
      </p>
      <p className="doc-lead">数字は参考値です。売買の判断はご自身でお願いします。当サイトは非公式のファンサイトです。</p>
    </article>
  );
}
