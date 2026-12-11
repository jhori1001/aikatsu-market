import Link from "next/link";
import { ALL_ARTICLES, CATEGORIES } from "@/lib/column";
import { SITE } from "@/lib/site";
import { getPosts, mdDate, postHref } from "@/lib/columnPosts";

/** コラムの記事一覧（/column と、以前の /guide の両方で使う） */
export function ColumnIndex() {
  const posts = getPosts();
  return (
    <article className="doc">
      <h1>アイカツ！アンコール コラム</h1>
      <p className="guide-lead">
        {SITE.game}のカード相場のランキングや、はじめての人向けの読み物をまとめています。
        欲しいカードを、無理のない値段で集めるためのヒントにしてください。
      </p>
      {posts.length ? (
        <section>
          <h2>新着記事</h2>
          <ul className="column-archive">
            {posts.slice(0, 7).map((p) => (
              <li key={p.slug}>
                <time dateTime={p.date}>{mdDate(p.date)}</time>
                <Link href={postHref(p)}>
                  <span aria-hidden="true">{p.icon} </span>
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
          <p className="doc-lead">
            <Link href="/column/archive">過去の記事をすべて見る →</Link>
          </p>
        </section>
      ) : null}
      {CATEGORIES.map((c) => {
        // 日付つきの記事は、種類ごとに新しい5本まで（全部は「記事一覧」へ）
        const dated = posts
          .filter((p) => p.category === c.key)
          .slice(0, 5)
          .map((p) => ({ href: postHref(p), title: p.title, description: p.description, icon: p.icon, daily: false }));
        const list = [...ALL_ARTICLES.filter((a) => a.category === c.key), ...dated];
        if (list.length === 0) return null;
        return (
          <section key={c.key}>
            <h2>{c.label}</h2>
            <p className="doc-lead">{c.lead}</p>
            <ul className="guide-list">
              {list.map((a) => (
                <li key={a.href}>
                  <Link href={a.href}>
                    <span className="guide-list-icon" aria-hidden="true">{a.icon}</span>
                    <span className="guide-list-body">
                      <strong>
                        {a.title}
                        {a.daily ? <em className="column-daily">毎日更新</em> : null}
                      </strong>
                      <span>{a.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="doc-lead">
        <Link href="/cards">全カードの相場を見る →</Link>
      </p>
    </article>
  );
}
