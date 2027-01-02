import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllCards, type Card } from "@/lib/cards";
import { getPosts, postHref } from "@/lib/columnPosts";
import { coordSets } from "@/lib/coordSets";
import { num, yen } from "@/lib/format";
import { IDOLS, idolBySlug, idolIndexable } from "@/lib/idols";
import { getTrackedData } from "@/lib/realPrice";
import { getLatestShopPrices } from "@/lib/shopPrice";
import { SITE } from "@/lib/site";
import type { TrendPoint } from "@/lib/trend";
import { CardArt, thumbUrl } from "@/components/CardThumb";
import { IdolFace } from "@/components/IdolFace";
import { MiniSpark } from "@/components/MiniSpark";
import { TrendChart } from "@/components/TrendChart";

/**
 * アイドルごとの相場ページ（2026-12-29〜。検索で「有栖川おとめ パラレル」のような言葉が見つかったため）。
 * 値段・グラフ・値動きの文は、毎日の書き出しのときに数字から作る。紹介文だけ lib/idols.ts に手で書いてある。
 */
export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

export function generateStaticParams() {
  return IDOLS.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const idol = idolBySlug((await params).slug);
  if (!idol) return {};
  const title = `${idol.name}のカード相場｜パラレル・通常版の値段と値動き｜${SITE.game}`;
  const description = `${SITE.game}の${idol.name}のカードをすべてまとめました。パラレルと通常版の値段のちがい、値動きのグラフ、コーデをそろえたときの合計を毎日更新しています。`;
  return {
    title: idol.face ? title : `${idol.name}のカード一覧と値段｜${SITE.game}`,
    description,
    alternates: { canonical: `/idol/${idol.slug}` },
    ...(idolIndexable(idol) ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title, description, type: "article" },
  };
}

type Item = Card & {
  price: number | null;
  delta: number | null;
  points: TrendPoint[];
  asking: number;
  byShop: boolean;
};

const dayKey = (d: string | Date) => (typeof d === "string" ? d : d.toISOString()).slice(0, 10);
const md = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`;
const pct = (a: number, b: number) => {
  const n = Math.round((b / a - 1) * 100);
  return n > 0 ? `+${n}%` : n < 0 ? `−${-n}%` : "±0%";
};
const SET: Record<string, string> = { E1: "1弾", E2: "2弾" };

function Row({ c }: { c: Item }) {
  return (
    <Link href={`/cards/${encodeURIComponent(c.official_code)}`} className="rank-row-item idol-row">
      <div className="rank-row-art">
        <CardArt card={c} showChip={false} />
      </div>
      <div className="rank-row-body">
        <div className="rank-row-name">{c.name ?? c.official_code}</div>
        <div className="rank-row-idol">
          {c.is_parallel ? (
            <span className="rank-row-star" role="img" aria-label="パラレル">
              ★
            </span>
          ) : null}
          {[c.code_suffix, c.category].filter(Boolean).join("・")}
        </div>
      </div>
      {c.byShop ? <span className="idol-shop">{c.price == null ? "" : "ショップ価格"}</span> : <MiniSpark points={c.points} />}
      <div className="rank-row-money">
        <div className="rank-row-price">{c.price == null ? "—" : yen(c.price)}</div>
        {c.delta != null ? (
          <div className={`rank-row-delta ${c.delta > 0 ? "up" : c.delta < 0 ? "down" : ""}`}>
            {c.delta > 0 ? "▲ " : c.delta < 0 ? "▼ " : ""}
            {c.delta !== 0 ? yen(Math.abs(c.delta)) : "変わらず"}
          </div>
        ) : null}
      </div>
    </Link>
  );
}

/** 全部のカードに値段が出ている日だけ、合計の列にする */
function sumSeries(items: Item[]): TrendPoint[] {
  const maps = items.map((c) => new Map(c.points.map((p) => [p.date, p.price])));
  return (items[0]?.points ?? []).flatMap((p) => {
    const prices = maps.map((m) => m.get(p.date));
    return prices.some((x) => x == null) ? [] : [{ date: p.date, price: prices.reduce<number>((a, x) => a + (x ?? 0), 0) }];
  });
}
const daysBefore = (d: string, n: number) => new Date(new Date(d).getTime() - n * 86_400_000).toISOString().slice(0, 10);

export default async function IdolPage({ params }: { params: Promise<{ slug: string }> }) {
  const idol = idolBySlug((await params).slug);
  if (!idol) notFound();
  const name = idol.name;
  const all = await getAllCards();
  const mine = all.filter((c) => c.idol_name === name);
  if (mine.length === 0) notFound();
  const tracked = mine.filter((c) => c.code_suffix === "ER" || c.code_suffix === "PR");
  const [data, shops] = await Promise.all([getTrackedData(tracked.map((c) => c.id)), getLatestShopPrices()]);

  const items: Item[] = mine
    .map((c) => {
      const d = data.get(c.id);
      const cur = d?.summary.current ?? null;
      return {
        ...c,
        price: cur ?? shops.get(c.id)?.normal?.price ?? null,
        byShop: cur == null,
        delta: cur == null ? null : (d?.summary.change1.amount ?? null),
        points: (d?.series ?? []).map((p) => ({ date: dayKey(p.date), price: p.price })),
        asking: d?.summary.askingCount ?? 0,
      };
    })
    .sort((a, b) => (b.price ?? -1) - (a.price ?? -1));

  const flea = items.filter((c) => !c.byShop);
  const groups: [string, Item[]][] = [
    ["パラレル", items.filter((c) => c.is_parallel)],
    ["通常版のER・PR", items.filter((c) => !c.is_parallel && (c.code_suffix === "ER" || c.code_suffix === "PR"))],
    ["R・Nなど", items.filter((c) => !c.is_parallel && c.code_suffix !== "ER" && c.code_suffix !== "PR")],
  ];
  const top = items[0];
  const cheap = flea.at(-1) ?? null;
  const latest = flea.map((c) => c.points.at(-1)?.date ?? "").sort().at(-1) || null;

  // 通常版とパラレル版の組（同じ番号）。4枚そろうコーデがあれば、そのコーデの並び（トップス→アクセサリー）で出す
  const byCode = new Map(items.map((c) => [c.official_code, c]));
  const coord = coordSets(items).find((s) => s.missing === 0 && s.items.every((c) => byCode.has(`${c.official_code}_p1`)));
  const normals = coord ? coord.items : items.filter((c) => !c.is_parallel && byCode.has(`${c.official_code}_p1`));
  const pairs = normals
    .map((n) => ({ n, p: byCode.get(`${n.official_code}_p1`)! }))
    .filter((x) => x.n.price != null && x.p.price != null && !x.n.byShop && !x.p.byShop);
  const full = coord !== undefined && pairs.length === coord.items.length;
  const title = full ? coord.series : (pairs[0]?.n.name ?? "");
  const sumN = pairs.reduce((a, x) => a + (x.n.price ?? 0), 0);
  const sumP = pairs.reduce((a, x) => a + (x.p.price ?? 0), 0);

  // パラレル（コーデなら合計）の動き。最大30日
  const whole = pairs.length ? sumSeries(pairs.map((x) => x.p)) : [];
  const last = whole.at(-1);
  const line = last ? whole.filter((p) => p.date >= daysBefore(last.date, 30)) : [];
  const first = line[0];
  const week = last ? whole.find((p) => p.date === daysBefore(last.date, 7)) : undefined;
  const chartName = full ? `パラレル${pairs.length}枚の合計` : `${title}★`;

  const fan = [groups[0][1][1], groups[0][1][0], groups[0][1][2]].filter((c): c is Item => Boolean(c));
  const hero = fan.length ? fan : items.filter((c) => c.has_front).slice(0, 3);
  const glow = thumbUrl(hero[hero.length > 1 ? 1 : 0] ?? top);
  const posts = getPosts().filter((p) => p.title.includes(name) || p.eye?.some((e) => byCode.has(e.code))).slice(0, 3);
  const others = IDOLS.filter((i) => i.face && i.name !== name);

  const stats: [string, number, string][] = [];
  if (top.price != null) stats.push(["いちばん高い", top.price, `${top.category ?? ""}${top.is_parallel ? "★" : ""}`]);
  if (full) stats.push(["コーデ通常版", sumN, `${pairs.length}枚の合計`], ["コーデパラレル", sumP, `${pairs.length}枚の合計`]);
  else {
    if (pairs[0]) stats.push(["その通常版", pairs[0].n.price!, "同じカードの通常版"]);
    if (cheap && cheap !== top && cheap !== pairs[0]?.n) stats.push(["ER・PRの最安", cheap.price!, cheap.category ?? ""]);
  }

  return (
    <div className="idol-page">
      <nav className="breadcrumb">
        <Link href="/">ホーム</Link> › <Link href="/idol">アイドル</Link> › {name}
      </nav>

      <section className="idol-hero">
        {glow ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="big-tile-glow idol-glow" src={glow} alt="" aria-hidden="true" />
        ) : null}
        <div className={`idol-fan n${hero.length}`}>
          {hero.map((c) => (
            <Link key={c.id} href={`/cards/${encodeURIComponent(c.official_code)}`} className={c.is_landscape ? "wide" : ""}>
              <CardArt card={c} showChip={false} />
            </Link>
          ))}
        </div>
        <h1>
          {name}
          <small>のカード相場</small>
        </h1>
        <p className="idol-meta">
          {top.coord_type ? <span>{top.coord_type}</span> : null}
          {top.brand && top.brand !== "ノーブランド" ? <span>{top.brand}</span> : null}
          <span>全{items.length}枚</span>
        </p>
        <p className="idol-asof">
          {SITE.game}
          {latest ? `・${md(latest)}の値段` : ""}
        </p>
      </section>

      {stats.length > 1 ? (
        <div className={`idol-stats n${stats.length}`}>
          {stats.map(([label, value, note]) => (
            <div key={label}>
              <small>{label}</small>
              <b>
                {num(value)}
                <i>円</i>
              </b>
              <span>{note}</span>
            </div>
          ))}
        </div>
      ) : null}

      <p className="idol-intro">{idol.intro}</p>

      {pairs.length > 0 ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">
              {title} <small>通常版とパラレルのちがい</small>
            </h2>
          </div>
          <div className="idol-pair">
            <div className="idol-pair-head">
              <span />
              <span>通常版</span>
              <span>パラレル★</span>
              <span>差</span>
            </div>
            {pairs.map(({ n, p }) => (
              <div key={n.id} className="idol-pair-row">
                <span className={`idol-pair-art ${n.is_landscape ? "wide" : ""}`}>
                  {[n, p].map((c) => (
                    <Link key={c.id} href={`/cards/${encodeURIComponent(c.official_code)}`}>
                      <CardArt card={c} showChip={false} />
                    </Link>
                  ))}
                </span>
                <span>
                  <em>{n.category}</em>
                  {yen(n.price)}
                </span>
                <b>{yen(p.price)}</b>
                <span>{(p.price! / n.price!).toFixed(1)}倍</span>
              </div>
            ))}
            {pairs.length > 1 ? (
              <div className="idol-pair-row total">
                <span>{pairs.length}枚の合計</span>
                <span>{yen(sumN)}</span>
                <b>{yen(sumP)}</b>
                <span>{(sumP / sumN).toFixed(1)}倍</span>
              </div>
            ) : null}
          </div>
          {first && last && line.length > 1 ? (
            <div className="idol-chart">
              <div className="idol-chart-head">
                <b>{chartName}の動き</b>
                {week ? (
                  <span className={last.price < week.price ? "down" : last.price > week.price ? "up" : ""}>1週間で {pct(week.price, last.price)}</span>
                ) : null}
              </div>
              <TrendChart id={`idol-${idol.slug}`} points={line} days={30} />
              <div className="idol-chart-foot">
                <span>{md(first.date)}</span>
                <span>{md(last.date)}</span>
              </div>
            </div>
          ) : null}
          {first && last && line.length > 1 ? (
            <div className="idol-text">
              <p>
                {name}のパラレルは、{SET[pairs[0].p.series_code ?? ""] ?? ""}の<b>{title}</b>です。通常版は{pairs.length > 1 ? `${pairs.length}枚で` : ""}
                {yen(sumN)}、パラレルは{yen(sumP)}で、約{(sumP / sumN).toFixed(1)}倍の差があります。
              </p>
              <p>
                {chartName}は、{md(first.date)}の{yen(first.price)}から{md(last.date)}は{yen(last.price)}になりました（{pct(first.price, last.price)}）。
                {week ? `1週間前とくらべると${pct(week.price, last.price)}です。` : ""}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="rank-section">
        <div className="section-head accent-pink">
          <h2 className="section-head-title">
            {name}のカード全{items.length}枚 {flea.length ? <small>グラフは直近10日</small> : null}
          </h2>
        </div>
        {groups.map(([label, list]) =>
          list.length ? (
            <div key={label} className="idol-group">
              <h3>
                {label}
                <small>{list.length}枚</small>
              </h3>
              <div className="rank-list">
                {list.map((c) => (
                  <Row key={c.id} c={c} />
                ))}
              </div>
            </div>
          ) : null,
        )}
        <p className="sample-note">
          ※ ★はパラレル。▲▼は前日とくらべた差です。ER・PRカードはYahoo!フリマで販売中の美品の平均、それ以外とフリマの相場が出せないカードはカードショップ（某店）の販売価格です。
        </p>
      </section>

      {latest && top.price != null ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">よくある質問</h2>
          </div>
          <div className="idol-faq">
            <details open>
              <summary>{name}でいちばん高いカードは？</summary>
              <p>
                {top.name}
                {top.is_parallel ? "のパラレル" : ""}で、{md(latest)}は{yen(top.price)}です。{top.asking > 0 ? `フリマに${num(top.asking)}件の出品があります。` : ""}
              </p>
            </details>
            {full ? (
              <details>
                <summary>{title}を4枚そろえるといくら？</summary>
                <p>
                  通常版で{yen(sumN)}、パラレルで{yen(sumP)}です。販売中の平均を足したもので、送料はふくみません。
                </p>
              </details>
            ) : null}
            {cheap && cheap !== top ? (
              <details>
                <summary>ER・PRでいちばん手ごろなカードは？</summary>
                <p>
                  <Link href={`/cards/${encodeURIComponent(cheap.official_code)}`}>{cheap.name}</Link>
                  {cheap.is_parallel ? "のパラレル" : ""}で、{yen(cheap.price)}です。
                </p>
              </details>
            ) : null}
            {pairs.length ? (
              <details>
                <summary>パラレルは通常版とどうちがう？</summary>
                <p>
                  カードの絵がちがい、出回る数が少ないぶん値段も高くなっています。すべてのパラレルは
                  <Link href="/guide/parallel-list">パラレルカードの一覧</Link>で見られます。
                </p>
              </details>
            ) : null}
          </div>
        </section>
      ) : null}

      {posts.length ? (
        <section className="rank-section">
          <div className="section-head accent-pink">
            <h2 className="section-head-title">{name}のカードが出てくる記事</h2>
          </div>
          <ul className="idol-posts">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={postHref(p)}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rank-section">
        <div className="section-head accent-pink">
          <h2 className="section-head-title">ほかのアイドル</h2>
          <Link href="/idol" className="section-more">
            すべて見る
          </Link>
        </div>
        <div className="idol-faces">
          {others.map((i) => (
            <IdolFace key={i.slug} idol={i} cards={all} />
          ))}
        </div>
      </section>
    </div>
  );
}
