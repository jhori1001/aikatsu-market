// ER・PRカード(26枚)だけの実相場。Yahoo!フリマの販売中の出品を日次で
// 記録したもの（backend/app/jobs/track_prices.py）。
//
// アイカツ！アンコールは発売間もなく(2026-10-08〜)のため、記録が
// 溜まるまではグラフが1〜数点しかない。サンプルデータとは違い、
// 無いものを無理に埋めない（カドソバの「決められない出品はどちらにも
// 入れない」と同じ考え方）。

import { query } from "@/lib/db";
import { CHANGE_PERIODS, type Change, type ChangePeriod } from "@/lib/periods";

export type RealPricePoint = { date: string; price: number | null; askingCount: number };

/**
 * 最新の日の出品が3件未満で平均が出ない日があっても、この日数以内に平均が出た日があれば、
 * その値を「○日時点」として出し続ける（2026-11-11、ユーザー指摘「販売中なのにショップの価格が出てる」。
 * オデットスワン パラレルが 11/10 に2件・11/11 に1件になり、相場もグラフも消えて店の値段に切り替わっていた）。
 * それより古い値は出さない（古い相場を今の相場のように見せない）。
 */
export const STALE_DAYS = 7;

export type RealSummary = {
  current: number | null;
  /** current がどの日の平均か */
  asOf: string | null;
  /** 最新の日の平均ではない（最新の日は出品が3件未満だった） */
  stale: boolean;
  askingCount: number;
  change1: { amount: number | null; ratio: number | null };
  change7: { amount: number | null; ratio: number | null };
  change30: { amount: number | null; ratio: number | null };
};

export type RealListing = {
  id: number;
  title: string;
  price: number;
  url: string;
  firstSeenAt: string;
  lastSeenAt: string;
  /** 売れた日時（商品ページの更新日時）。売切のときだけ */
  soldAt: string | null;
  /**
   * open（販売中。最新の記録の日の検索で見えた）/ sold（売却済み）/ withdrawn（掲載終了）/
   * unconfirmed（確認中。検索から消えたが、商品ページでまだ確かめていない・取引中）
   */
  listingStatus: string;
  /** Yahoo!フリマの状態コード（new / used10 …）。古い記録には無い */
  itemCondition: string | null;
  /** mint（美品）/ damaged（傷あり）/ unknown */
  conditionGrade: string | null;
};

export async function getRealPriceSeries(cardPk: number, days = 90): Promise<RealPricePoint[]> {
  const rows = await query<{ date: string; average_asking_price: number | null; asking_count: number }>(
    `select date, average_asking_price, asking_count
       from daily_prices
      where card_pk = $1 and condition_grade = 'all' and date >= current_date - $2::int
      order by date`,
    [cardPk, days],
  );
  return rows.map((r) => ({
    date: r.date,
    price: r.average_asking_price,
    askingCount: r.asking_count,
  }));
}

/**
 * サイトの「相場」は、どの画面でも**美品の販売中の平均**（2027-01-02、ユーザー指示「揃えよ直して」）。
 * それまではカードのページだけ美品、ホーム・ランキング・一覧・アイドル・アルバムは傷ありもふくむ平均で、
 * 同じカードの値段がちがって見えていた（オデットスワン★ 58,190円と 53,870円）。
 * 美品の平均が STALE_DAYS 日出ていないカードだけ、「すべて」の平均にする。
 * この決め方は mainGrade と getLatestPrices の2か所だけ。カードのページの最初の状態（DetailPrice）も mainGrade を使う。
 */
type GradeRow = { date: string; average_asking_price: number | null };
const pricedOf = (rows: GradeRow[]) =>
  rows.filter((r) => r.average_asking_price !== null).map((r) => ({ date: r.date, price: r.average_asking_price as number }));
export function mainGrade(mint: GradeRow[], all: GradeRow[]): "mint" | "all" {
  // 新しさは、カードの記録のいちばん新しい日から数える
  const latest = all.at(-1)?.date ?? mint.at(-1)?.date ?? null;
  if (recentPriced(pricedOf(mint), latest)) return "mint";
  return recentPriced(pricedOf(all), latest) ? "all" : "mint";
}

/** 最新の日から STALE_DAYS 日以内で、いちばん新しく平均が出た日。無ければ null */
function recentPriced(
  priced: { date: string; price: number }[],
  latestDate: string | null,
): { date: string; price: number } | null {
  const last = priced.at(-1);
  if (!last || !latestDate) return null;
  const gap = (new Date(latestDate).getTime() - new Date(last.date).getTime()) / 86400000;
  return gap <= STALE_DAYS ? last : null;
}

const isoDay = (value: string | Date) => new Date(value).toISOString().slice(0, 10);

/**
 * 前日比・7日間・30日間。最新の日の販売中の平均と、ちょうど daysAgo 日前の販売中の平均を比べる
 * （カドソバの pricesAtOffset と同じ。2026-11-15）。
 * どちらかの日に平均が出ていなければ出さない（—）。以前は「その日以前で最後に平均が出た日」まで
 * さかのぼっていて、オーロラペガサス（パラレル）で 11/3 との差が「前日比・7日間 +2,540円」と出ていた
 * （11/4〜14 は出品が3件未満で平均無し）。古い数字との比較は誤解のもと。
 */
function changeSince(
  priced: { date: string; price: number }[],
  daysAgo: number,
  latestDate: string | Date | null,
): { amount: number | null; ratio: number | null } {
  if (priced.length === 0 || !latestDate) return { amount: null, ratio: null };
  const latestKey = isoDay(latestDate);
  const latest = priced.find((p) => isoDay(p.date) === latestKey);
  if (!latest) return { amount: null, ratio: null };
  const target = new Date(latestKey);
  target.setUTCDate(target.getUTCDate() - daysAgo);
  const targetKey = target.toISOString().slice(0, 10);
  const past = priced.find((p) => isoDay(p.date) === targetKey);
  if (!past) return { amount: null, ratio: null };
  const amount = latest.price - past.price;
  const ratio = past.price !== 0 ? (amount / past.price) * 100 : null;
  return { amount, ratio };
}

export async function getRealSummary(cardPk: number): Promise<RealSummary> {
  const series = await getRealPriceSeries(cardPk);
  const priced = series.filter((p): p is RealPricePoint & { price: number } => p.price !== null);
  const latest = series.at(-1) ?? null;
  const shown = recentPriced(priced, latest?.date ?? null);
  return {
    current: shown?.price ?? null,
    asOf: shown?.date ?? null,
    stale: shown !== null && shown.date !== latest?.date,
    askingCount: latest?.askingCount ?? 0,
    change1: changeSince(priced, 1, latest?.date ?? null),
    change7: changeSince(priced, 7, latest?.date ?? null),
    change30: changeSince(priced, 30, latest?.date ?? null),
  };
}


export type TrackedCardData = {
  summary: RealSummary;
  /** 期間ごとの変化（ちょうど N 日前の販売中の平均と比べる。無ければ null） */
  changeBy: Record<ChangePeriod, Change>;
  /** 販売中の平均の推移（グラフの主役） */
  series: { date: string; price: number }[];
  /** 売れた価格の平均の推移。販売中の平均が線にならない（出品が3件未満の日が続いた）ときのグラフに使う */
  soldSeries: { date: string; price: number }[];
};

/** ホームのランキング用。対象カードぶんの要約とグラフ用データをまとめて1回で引く（N+1回避）。 */
export async function getTrackedData(cardPks: number[]): Promise<Map<number, TrackedCardData>> {
  if (cardPks.length === 0) return new Map();
  const rows = await query<{
    card_pk: number;
    date: string;
    condition_grade: string;
    average_asking_price: number | null;
    asking_count: number;
    average_price: number | null;
  }>(
    `select card_pk, date, condition_grade, average_asking_price, asking_count, average_price
       from daily_prices
      where card_pk = any($1::bigint[]) and condition_grade in ('mint', 'all')
      order by card_pk, date`,
    [cardPks],
  );

  const byCard = new Map<number, typeof rows>();
  for (const r of rows) {
    const list = byCard.get(r.card_pk) ?? [];
    list.push(r);
    byCard.set(r.card_pk, list);
  }

  const result = new Map<number, TrackedCardData>();
  for (const [cardPk, both] of byCard) {
    const mint = both.filter((r) => r.condition_grade === "mint");
    const all = both.filter((r) => r.condition_grade === "all");
    const list = mint.length && mainGrade(mint, all) === "mint" ? mint : all.length ? all : mint;
    const series = list.map((r) => ({ date: r.date, price: r.average_asking_price }));
    const priced = series.filter((p): p is { date: string; price: number } => p.price !== null);
    const latest = list.at(-1)!;
    const shown = recentPriced(priced, latest.date);
    result.set(cardPk, {
      changeBy: Object.fromEntries(
        CHANGE_PERIODS.map((d) => [d, changeSince(priced, d, latest.date)]),
      ) as Record<ChangePeriod, Change>,
      series: priced,
      soldSeries: list
        .filter((r) => r.average_price !== null)
        .map((r) => ({ date: r.date, price: r.average_price as number })),
      summary: {
        current: shown?.price ?? null,
        asOf: shown?.date ?? null,
        stale: shown !== null && shown.date !== latest.date,
        askingCount: latest.asking_count,
        change1: changeSince(priced, 1, latest.date),
        change7: changeSince(priced, 7, latest.date),
        change30: changeSince(priced, 30, latest.date),
      },
    });
  }
  return result;
}

/** 一覧・ランキング用。カードごとの最新の参考価格をまとめて1回で引く。 */
export async function getLatestPrices(): Promise<Map<number, number | null>> {
  const rows = await query<{ card_pk: number; average_asking_price: number | null }>(
    // 最新の日に平均が無くても、STALE_DAYS 日以内に出た平均を使う（詳細ページと同じ）
    `select distinct on (card_pk) card_pk, average_asking_price
       from daily_prices
      where average_asking_price is not null and condition_grade in ('mint', 'all')
        and date >= (select max(date) from daily_prices) - ${STALE_DAYS}
      order by card_pk, (condition_grade = 'mint') desc, date desc`,
  );
  return new Map(rows.map((r) => [r.card_pk, r.average_asking_price]));
}

/**
 * 「確認中」を出しておく日数。商品ページが取引中（HOLD）のまま何週間も動かない出品があり、
 * 「確認中」がずっと残っていた（2026-12-31、ユーザー指摘「一生消えてない」。419件、いちばん古いものは 11/24）。
 * これより長く検索に出ていないものは、売れたとも取消とも言えないので内訳に出さない。
 * あとで売れた・取消と分かれば、その状態でまた出る（resolve_listings が確かめ直している）
 */
const UNCONFIRMED_DAYS = 7;

export async function getRealListings(cardPk: number, limit = 200): Promise<RealListing[]> {
  const rows = await query<{
    id: number;
    title: string;
    price: number;
    url: string;
    first_seen_at: string;
    last_seen_at: string;
    sold_at: string | null;
    listing_status: string;
    item_condition: string | null;
    condition_grade: string | null;
  }>(
    // 「販売中」と言えるのは、いちばん新しい記録の日の検索で見えた出品だけ（2026-12-06、ユーザー指摘
    // 「売り切れが販売中になってる」）。それより前に検索から消えた出品は、商品ページで売れたか・取消かを
    // 確かめるまで分からないので「確認中」（unconfirmed）にする。商品ページで取引中（HOLD）だった
    // 出品（unknown）も同じ。確かめは1晩80件ずつで追いつかず、12/06 時点で 2,041件が「販売中」のまま残っていた
    `select id, title, price, url, first_seen_at, last_seen_at, sold_at,
            case
              when listing_status = 'open'
               and (last_seen_at at time zone 'Asia/Tokyo')::date
                   < (select max(date) from daily_prices where card_pk = $1)
                then 'unconfirmed'
              when listing_status = 'unknown' then 'unconfirmed'
              else listing_status
            end as listing_status,
            item_condition, condition_grade
       from sale_listings
      where card_pk = $1 and is_adopted is true
        and not (
          last_seen_at < now() - interval '${UNCONFIRMED_DAYS} days'
          and (listing_status = 'unknown'
               or (listing_status = 'open'
                   and (last_seen_at at time zone 'Asia/Tokyo')::date
                       < (select max(date) from daily_prices where card_pk = $1)))
        )
      order by coalesce(sold_at, last_seen_at) desc
      limit $2`,
    [cardPk, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    price: r.price,
    url: r.url,
    firstSeenAt: r.first_seen_at,
    lastSeenAt: r.last_seen_at,
    soldAt: r.sold_at,
    listingStatus: r.listing_status,
    itemCondition: r.item_condition,
    conditionGrade: r.condition_grade,
  }));
}

// ---------------------------------------------------------------- 状態別（日輪の詳細ページと同じ）

export type Grade = "mint" | "damaged" | "all";

export type GradeData = {
  /** グラフに使う販売中の平均の推移 */
  series: { date: string; price: number }[];
  /** 画面に大きく出す値段。販売中の平均（7日以内）、出なければ売れた価格の平均 */
  current: number | null;
  /** current がどちらか。asking＝販売中の平均、sold＝売れた価格の平均 */
  basis: "asking" | "sold" | null;
  askingCount: number;
  soldCount: number;
  change1: { amount: number | null; ratio: number | null };
  change7: { amount: number | null; ratio: number | null };
  change30: { amount: number | null; ratio: number | null };
};

/** 1枚ぶんの、状態（美品・傷あり・すべて）ごとの相場（daily_prices の3つの行、0005）。 */
export async function getGradeData(cardPk: number, days = 365): Promise<Record<Grade, GradeData> & { main: Grade }> {
  const rows = await query<{
    date: string;
    condition_grade: string;
    average_asking_price: number | null;
    asking_count: number;
    average_price: number | null;
    sample_count: number;
  }>(
    `select date, condition_grade, average_asking_price, asking_count, average_price, sample_count
       from daily_prices
      where card_pk = $1 and date >= current_date - $2::int
      order by date`,
    [cardPk, days],
  );
  const out = {} as Record<Grade, GradeData>;
  for (const grade of ["mint", "damaged", "all"] as Grade[]) {
    const list = rows.filter((r) => r.condition_grade === grade);
    const priced = list
      .filter((r) => r.average_asking_price !== null)
      .map((r) => ({ date: r.date, price: r.average_asking_price as number }));
    const latest = list.at(-1) ?? null;
    const shown = recentPriced(priced, latest?.date ?? null);
    const sold = latest?.average_price ?? null;
    out[grade] = {
      series: priced,
      current: shown?.price ?? sold,
      basis: shown ? "asking" : sold !== null ? "sold" : null,
      askingCount: latest?.asking_count ?? 0,
      soldCount: latest?.sample_count ?? 0,
      change1: changeSince(priced, 1, latest?.date ?? null),
      change7: changeSince(priced, 7, latest?.date ?? null),
      change30: changeSince(priced, 30, latest?.date ?? null),
    };
  }
  const of = (g: Grade) => rows.filter((r) => r.condition_grade === g);
  return { ...out, main: mainGrade(of("mint"), of("all")) };
}
