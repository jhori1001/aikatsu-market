import type { Metadata } from "next";
import Link from "next/link";
import { getAllCards, type Card } from "@/lib/cards";
import { getTrackedData, type TrackedCardData } from "@/lib/realPrice";
import { SITE, asset } from "@/lib/site";
import { yen } from "@/lib/guideData";
import { Point } from "@/components/GuideParts";
import { getPosts, mdDate, postHref } from "@/lib/columnPosts";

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
const thumb = (c: Card) => asset(`/img/cards/${encodeURIComponent(c.official_code)}/front-thumb.webp`);

function Change({ v }: { v: { amount: number | null; ratio: number | null } }) {
  if (v.amount === null) return <span className="faint">—</span>;
  const cls = v.amount > 0 ? "diff-up" : v.amount < 0 ? "diff-down" : "";
  return (
    <span className={cls}>
      {v.amount > 0 ? "+" : ""}
      {v.amount.toLocaleString("ja-JP")}円
    </span>
  );
}

function RankTable({ rows, start = 1 }: { rows: Row[]; start?: number }) {
  return (
    <div className="guide-table-wrap">
      <table className="guide-table column-rank">
        <thead>
          <tr>
            <th>位</th>
            <th>カード</th>
            <th>相場</th>
            <th>7日間</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.card.official_code}>
              <td className="column-rank-no">{start + i}</td>
              <th>
                <Link href={href(r.card)} className="column-rank-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(r.card)} alt="" width={r.card.is_landscape ? 52 : 36} height={36 * (r.card.is_landscape ? 1 : 1.45)} loading="lazy" />
                  <span>
                    {r.card.name}
                    <small>
                      {r.card.idol_name}・{r.card.code_suffix}
                      {r.card.is_parallel ? " パラレル" : ""}
                    </small>
                  </span>
                </Link>
              </th>
              <td>
                <strong>{yen(r.data.summary.current as number)}</strong>
                <small className="faint">出品{r.data.summary.askingCount}件</small>
              </td>
              <td>
                <Change v={r.data.summary.change7} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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

  return (
    <article className="doc guide">
      <nav className="guide-crumb">
        <Link href="/column">コラム</Link>
        <span aria-hidden="true"> › </span>
        <span>相場ランキング</span>
      </nav>
      <h1>
        <span aria-hidden="true">👑 </span>
        {TITLE}
      </h1>
      <p className="doc-lead">
        {SITE.game}｜{asOf ? `${md(asOf)}時点の数字（毎晩更新）` : "毎晩更新"}
      </p>
      <p className="guide-lead">
        {SITE.game}のパラレル版（ER・PR）のカードを、いまフリマで販売中の出品の平均が高い順に並べました。
        数字は毎晩、当サイトの記録から自動で作り直しています。
        「推しのパラレルはいまいくら？」「最近上がっているのはどれ？」を確かめるのに使ってください。
      </p>

      <h2>いまのポイント</h2>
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
            （{(riser.data.summary.change7.amount as number) > 0 ? "+" : ""}
            {(riser.data.summary.change7.ratio as number).toFixed(0)}%）です。
          </li>
        ) : null}
        {moved.length ? (
          <li>
            7日前と比べられた{moved.length}枚のうち、値上がりが{upCount}枚、値下がりが{downCount}枚でした。
          </li>
        ) : null}
      </ul>

      <h2>パラレル版 相場ランキング（全{parallel.length}枚）</h2>
      <p>
        値段は、Yahoo!フリマでいま販売中の出品の平均です（売る人の希望の値段なので、実際に売れる値段より少し高めに出ることがあります）。
        「7日間」は、ちょうど7日前の平均との差です。カード名を押すと、毎日の値動きのグラフが見られます。
      </p>
      <RankTable rows={parallel} />

      <h2>7日間で値上がりしたカード</h2>
      {up.length ? <RankTable rows={up} /> : <p className="doc-lead">この7日間で値上がりしたカードはありません。</p>}

      <h2>7日間で値下がりしたカード</h2>
      {down.length ? <RankTable rows={down} /> : <p className="doc-lead">この7日間で値下がりしたカードはありません。</p>}
      <p>
        値下がりしているカードは、欲しかったカードを手に入れやすくなっているかもしれません。
        ただ、出品が少ないカードは1件の出品で平均が大きく動くので、グラフで流れを見てから決めるのがおすすめです。
      </p>

      <h2>通常版 ER・PR 相場ランキング TOP{normal.length}</h2>
      <p>パラレルではない通常版のER（アンコールレア）・PR（プレミアムレア）です。パラレル版よりぐっと手ごろなことが多く、コーデをそろえる入口になります。</p>
      <RankTable rows={normal} />

      <Point title="数字の見方">
        出品が少ない日は平均を出さないので、「出品◯件」が少ないカードは数字がぶれやすくなります。
        くわしくは<Link href="/guide/how-to-read-prices">相場の見方</Link>、パラレル版と通常版の違いは
        <Link href="/guide/parallel-list">ER・PRとパラレルの一覧</Link>で説明しています。
      </Point>

      {getPosts().length ? (
        <>
          <h2>最近の相場まとめ記事</h2>
          <p>日ごとの動きや、アイドル別・コーデ別の値段は、日付つきの記事にまとめています。</p>
          <ul className="column-archive">
            {getPosts().slice(0, 5).map((p) => (
              <li key={p.slug}>
                <time dateTime={p.date}>{mdDate(p.date)}</time>
                <Link href={postHref(p)}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h2>ほかのコラム</h2>
      <ul className="guide-more">
        <li><Link href="/guide/coord-sets">コーデをそろえる前に｜ブランド・アイドル別の枚数と合計額</Link></li>
        <li><Link href="/guide/buying-checklist">フリマでアイカツカードを買うときのチェックリスト</Link></li>
        <li><Link href="/column">コラムの一覧へ</Link></li>
      </ul>
      <p>
        <Link href="/cards?parallel=1" className="column-cta">パラレル版のカードを一覧で見る →</Link>
      </p>
      <p className="doc-lead">数字は参考値です。売買の判断はご自身でお願いします。当サイトは非公式のファンサイトです。</p>
    </article>
  );
}
