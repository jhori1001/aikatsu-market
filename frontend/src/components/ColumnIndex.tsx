import Link from "next/link";
import { ALL_ARTICLES, CATEGORIES } from "@/lib/column";
import { SITE } from "@/lib/site";

/** コラムの記事一覧（/column と、以前の /guide の両方で使う） */
export function ColumnIndex() {
  return (
    <article className="doc">
      <h1>アイカツ！アンコール コラム</h1>
      <p className="guide-lead">
        {SITE.game}のカード相場のランキングや、はじめての人向けの読み物をまとめています。
        欲しいカードを、無理のない値段で集めるためのヒントにしてください。
      </p>
      {CATEGORIES.map((c) => {
        const list = ALL_ARTICLES.filter((a) => a.category === c.key);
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
