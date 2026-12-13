import type { Metadata } from "next";
import type React from "react";
import Link from "next/link";
import { getAllCards, type Card } from "@/lib/cards";
import { getTrackedData, type TrackedCardData } from "@/lib/realPrice";
import { SITE } from "@/lib/site";
import { yen } from "@/lib/guideData";
import { getPosts, mdDate, postHref, type PostCardRow } from "@/lib/columnPosts";
import { RankList, cardImg } from "@/components/PostBody";

export const dynamic = "force-static";

const TITLE = "アイカツ！アンコール パラレル相場ランキング【毎日更新】";
const DESCRIPTION =
  "アイカツ！アンコールのパラレル版（ER・PR）のカードを、フリマで販売中の出品の平均の高い順に並べたランキングです。7日間の値上がり・値下がり、通常版のER・PRのランキングもまとめています。";

export const metadata: Metadata = {
  title: `${TITLE}｜${SITE.name}`,
  description: DESCRIPTION,
  alternates: { canonical: "/column/parallel-ranking" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "article" },
};

type Row = { card: Card; data: TrackedCardData };

const md = (d: string | Date) => {
  const s = (typeof d === "string" ? d : new Date(d).toISOString()).slice(0, 10);
  return `${Number(s.slice(5, 7))}月${Number(s.slice(8, 10))}日`;
};
const href = (c: Card) => `/cards/${encodeURIComponent(c.official_code)}`;

/** 記事と同じ大きい絵のランキングにする（右の札は7日間の差） */
const toRows = (rows: Row[]): PostCardRow[] =>
  rows.map((r) => {
    const a = r.data.summary.change7.amount;
    return {
      code: r.card.official_code,
      name: r.card.name ?? "",
      idol: r.card.idol_name,
      rarity: r.card.code_suffix ?? "",
      parallel: r.card.is_parallel,
      wide: r.card.is_landscape,
      price: r.data.summary.current as number,
      count: r.data.summary.askingCount,
      note: a === null ? "—" : `${a > 0 ? "+" : ""}${a.toLocaleString("ja-JP")}円`,
      tone: a === null || a === 0 ? undefined : a > 0 ? "up" : "down",
    };
  });

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="post-h2">
    {children}
  </h2>
);

export default async function Page() {
  const cards = (await getAllCards()).filter((c) => c.code_suffix === "ER" || c.code_suffix === "PR");
  const tracked = await getTrackedData(cards.map((c) => c.id));
  const rows: Row[] = cards
    .map((card) => ({ card, data: tracked.get(card.id) }))
    .filter((r): r is Row => !!r.data && r.data.summary.current !== null)
    .sort((a, b) => (b.data.summary.current as number) - (a.data.summary.current as number));
  const parallel = rows.filter((r) => r.card.is_parallel);
  const normal = rows.filter((r) => !r.card.is_parallel).slice(0, 10);
  const moved = rows.filter((r) => r.data.summary.change7.ratio !== null);
  const up = [...moved].filter((r) => (r.data.summary.change7.amount ?? 0) > 0)
    .sort((a, b) => (b.data.summary.change7.ratio as number) - (a.data.summary.change7.ratio as number)).slice(0, 5);
  const down = [...moved].filter((r) => (r.data.summary.change7.amount ?? 0) < 0)
    .sort((a, b) => (a.data.summary.change7.ratio as number) - (b.data.summary.change7.ratio as number)).slice(0, 5);
  const asOf = rows.map((r) => r.data.summary.asOf).filter(Boolean).sort().at(-1) ?? null;
  const top = parallel[0];
  const riser = up[0];
  const upCount = moved.filter((r) => (r.data.summary.change7.amount ?? 0) > 0).length;
  const downCount = moved.filter((r) => (r.data.summary.change7.amount ?? 0) < 0).length;
  // アイキャッチ: パラレルの上から3枚（2026-12-13〜、ユーザー指示「この記事のアイキャッチが表示されてない」）
  const eye = parallel.slice(0, 3).map((r) => r.card);
  const posts = getPosts().slice(0, 5);
  const toc = [
    ["sec-all", `パラレル版 相場ランキング（全${parallel.length}枚）`],
    ["sec-up", "7日間で値上がりしたカード"],
    ["sec-down", "7日間で値下がりしたカード"],
    ["sec-normal", `通常版 ER・PR 相場ランキング TOP${normal.length}`],
  ];

  return (
    <article className="post">
      <nav className="post-crumb">
        <Link href="/">ホーム</Link>
        <span aria-hidden="true">›</span>
        <Link href="/column">コラム</Link>
        <span aria-hidden="true">›</span>
        <span>相場ランキング</span>
      </nav>

      <header className="post-head">
        {eye.length ? (
          <div className="post-eye" aria-hidden="true">
            <span className="post-eye-label">{SITE.game}</span>
            <div className="post-eye-cards">
              {eye.map((c, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={c.official_code} src={cardImg(c.official_code)} alt="" className={`post-eye-card is-${i + 1}${c.is_landscape ? " is-wide" : ""}`} />
              ))}
            </div>
          </div>
        ) : null}
        <p className="post-cat">
          <span>👑</span>
          相場ランキング
        </p>
        <h1 className="post-title">{TITLE}</h1>
        <p className="post-meta">
          <span>🔄 毎晩更新</span>
          {asOf ? <span>📊 数字は{md(asOf)}時点</span> : null}
        </p>
      </header>

      <p className="post-lead">
        {SITE.game}のパラレル版（ER・PR）のカードを、いまフリマで販売中の出品の平均が高い順に並べました。
        数字は毎晩、当サイトの記録から自動で作り直しています。
        「推しのパラレルはいまいくら？」「最近上がっているのはどれ？」を確かめるのに使ってください。
      </p>

      <nav className="post-toc" aria-label="目次">
        <p className="post-toc-title">目次</p>
        <ol>
          {toc.map(([id, t]) => (
            <li key={id}>
              <a href={`#${id}`}>{t}</a>
            </li>
          ))}
        </ol>
      </nav>

      <section className="post-summary">
        <p className="post-summary-title">いまのポイント</p>
        <ul>
          {top ? (
            <li>
              パラレル版の1位は<Link href={href(top.card)}>{top.card.name}</Link>（{top.card.idol_name}）で、
              販売中の平均は<strong>{yen(top.data.summary.current as number)}</strong>です。
            </li>
          ) : null}
          {riser ? (
            <li>
              この7日間でいちばん値上がりしたのは<Link href={href(riser.card)}>{riser.card.name}</Link>
              （+{(riser.data.summary.change7.ratio as number).toFixed(0)}%）です。
            </li>
          ) : null}
          {moved.length ? (
            <li>
              7日前と比べられた{moved.length}枚のうち、値上がりが{upCount}枚、値下がりが{downCount}枚でした。
            </li>
          ) : null}
        </ul>
      </section>

      <div className="post-body">
        <H2 id="sec-all">パラレル版 相場ランキング（全{parallel.length}枚）</H2>
        <p>
          値段は、Yahoo!フリマでいま販売中の出品の平均です（売る人の希望の値段なので、実際に売れる値段より少し高めに出ることがあります）。
          右の札は、ちょうど7日前の平均との差です。カードを押すと、毎日の値動きのグラフが見られます。
        </p>
        <RankList rows={toRows(parallel)} noteLabel="7日間" />

        <H2 id="sec-up">7日間で値上がりしたカード</H2>
        {up.length ? <RankList rows={toRows(up)} noteLabel="7日間" /> : <p>この7日間で値上がりしたカードはありません。</p>}

        <H2 id="sec-down">7日間で値下がりしたカード</H2>
        {down.length ? <RankList rows={toRows(down)} noteLabel="7日間" /> : <p>この7日間で値下がりしたカードはありません。</p>}
        <p>
          値下がりしているカードは、欲しかったカードを手に入れやすくなっているかもしれません。
          ただ、出品が少ないカードは1件の出品で平均が大きく動くので、グラフで流れを見てから決めるのがおすすめです。
        </p>

        <H2 id="sec-normal">通常版 ER・PR 相場ランキング TOP{normal.length}</H2>
        <p>パラレルではない通常版のER（アンコールレア）・PR（プレミアムレア）です。パラレル版よりぐっと手ごろなことが多く、コーデをそろえる入口になります。</p>
        <RankList rows={toRows(normal)} noteLabel="7日間" />

        <aside className="post-box post-box-info">
          <p className="post-box-title"><span aria-hidden="true">💡</span>数字の見方</p>
          <p>
            出品が少ない日は平均を出さないので、「出品◯件」が少ないカードは数字がぶれやすくなります。
            くわしくは<Link href="/guide/how-to-read-prices">相場の見方</Link>、パラレル版と通常版の違いは
            <Link href="/guide/parallel-list">ER・PRとパラレルの一覧</Link>で説明しています。
          </p>
        </aside>
      </div>

      {posts.length ? (
        <section className="post-related">
          <h2 className="post-related-title">最近の相場まとめ記事</h2>
          <ul>
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={postHref(p)}>
                  <span className="post-related-icon" aria-hidden="true">{p.icon}</span>
                  <span>
                    <strong>{p.title}</strong>
                    <small>{mdDate(p.date)}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/cards?parallel=1" className="post-banner">
        <span className="post-banner-icon" aria-hidden="true">✨</span>
        <span>
          <small>全カード</small>
          パラレル版のカードを一覧で見る
        </span>
        <span aria-hidden="true">→</span>
      </Link>
      <p className="post-more">
        <Link href="/column">コラムの一覧へ →</Link>
      </p>
      <p className="post-foot">数字は参考値です。売買の判断はご自身でお願いします。当サイトは非公式のファンサイトです。</p>
    </article>
  );
}
