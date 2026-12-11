import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES } from "@/lib/column";
import { getPosts, mdDate, postHref } from "@/lib/columnPosts";
import { SITE } from "@/lib/site";

const TITLE = "コラムの記事一覧（日付順）";

export const metadata: Metadata = {
  title: `${TITLE}｜${SITE.name}`,
  description: `${SITE.game}の相場まとめ・アイドル別の値段・新カード情報など、これまでのコラム記事を日付順に並べています。`,
  alternates: { canonical: "/column/archive" },
};

export default function Page() {
  const posts = getPosts();
  const months = new Map<string, typeof posts>();
  for (const p of posts) {
    const k = p.date.slice(0, 7);
    months.set(k, [...(months.get(k) ?? []), p]);
  }
  return (
    <article className="doc guide">
      <nav className="guide-crumb">
        <Link href="/column">コラム</Link>
        <span aria-hidden="true"> › </span>
        <span>記事一覧</span>
      </nav>
      <h1>{TITLE}</h1>
      <p className="guide-lead">これまでの記事を新しい順に並べています（全{posts.length}本）。</p>
      {[...months].map(([m, list]) => (
        <section key={m}>
          <h2>{Number(m.slice(0, 4))}年{Number(m.slice(5, 7))}月</h2>
          <ul className="column-archive">
            {list.map((p) => (
              <li key={p.slug}>
                <time dateTime={p.date}>{mdDate(p.date)}</time>
                <Link href={postHref(p)}>
                  <span aria-hidden="true">{p.icon} </span>
                  {p.title}
                </Link>
                <small className="faint">{CATEGORIES.find((c) => c.key === p.category)?.label}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
