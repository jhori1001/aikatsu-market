// アイカツ！アンコールのカード図鑑。
//
// いまのところ相場は出さない（一覧・画像だけの図鑑ページ）。

import { query } from "@/lib/db";

export type Card = {
  id: number;
  official_code: string;
  series_code: string | null;
  card_number: string | null;
  code_suffix: string | null;
  rarity: string | null;
  name: string | null;
  idol_name: string | null;
  is_parallel: boolean;
  /** 公式の分類（0006）。トップス／ボトムス／シューズ／トップス&ボトムス／フルコーデ／アクセサリー */
  category: string | null;
  /** キュート／クール／セクシー／ポップ */
  coord_type: string | null;
  brand: string | null;
  has_front: boolean;
  has_back: boolean;
  is_landscape: boolean;
  /** 画像の版（保存した画像の sha256 から作る）。画像を差し替えたらURLが変わり、CDNの古い絵が出ない */
  img_ver: string | null;
};

export { displayCode, suffixLabel } from "@/lib/cardFormat";

// カード画像の向き。バトスラと違い card_type のような種別が無いので、
// 実際に保存した表面(large)画像の縦横を見て判定する（横 > 縦 なら横向き）。
const CARD_COLUMNS = `
  c.id, c.official_code, c.series_code, c.card_number, c.code_suffix,
  c.rarity, c.name, c.idol_name, c.is_parallel, c.category, c.coord_type, c.brand,
  exists(select 1 from card_images i where i.card_pk = c.id and i.side = 'front') as has_front,
  exists(select 1 from card_images i where i.card_pk = c.id and i.side = 'back') as has_back,
  coalesce(
    (select i.width > i.height from card_images i
      where i.card_pk = c.id and i.side = 'front' and i.variant = 'large'),
    false
  ) as is_landscape,
  (select left(md5(string_agg(i.sha256, ',' order by i.side, i.variant)), 10)
     from card_images i where i.card_pk = c.id) as img_ver
`;

export type CardListParams = {
  q?: string | null;
  series?: string | null;
  rarity?: string | null;
  idol?: string | null;
  /** true ならパラレル版だけ */
  parallel?: boolean;
  page?: number;
  per_page?: number;
};

export async function getCards(
  params: CardListParams = {},
): Promise<{ items: Card[]; total: number }> {
  const page = Math.max(1, params.page ?? 1);
  const perPage = Math.min(5000, Math.max(1, params.per_page ?? 60));

  const where: string[] = ["c.is_active is true"];
  const values: unknown[] = [];
  const bind = (value: unknown): string => {
    values.push(value);
    return `$${values.length}`;
  };

  if (params.q) {
    const p = bind(`%${params.q}%`);
    where.push(`(c.name ilike ${p} or c.official_code ilike ${p} or c.idol_name ilike ${p})`);
  }
  if (params.series) where.push(`c.series_code = ${bind(params.series)}`);
  if (params.rarity) where.push(`c.code_suffix = ${bind(params.rarity)}`);
  if (params.idol) where.push(`c.idol_name = ${bind(params.idol)}`);
  if (params.parallel) where.push("c.is_parallel is true");

  const whereSql = `where ${where.join(" and ")}`;

  const totalRows = await query<{ total: number }>(
    `select count(*)::int as total from cards c ${whereSql}`,
    values,
  );
  const total = totalRows[0]?.total ?? 0;

  const items = await query<Card>(
    `select ${CARD_COLUMNS}
       from cards c
      ${whereSql}
      order by c.series_code, (c.card_number)::int nulls last, c.official_code
      offset $${values.length + 1} limit $${values.length + 2}`,
    [...values, (page - 1) * perPage, perPage],
  );

  return { items, total };
}

export async function getCard(code: string): Promise<Card | null> {
  const rows = await query<Card>(
    `select ${CARD_COLUMNS} from cards c where c.official_code = $1 and c.is_active is true`,
    [code],
  );
  return rows[0] ?? null;
}

/** 一覧の絞り込み選択肢用。いまある弾のコードだけを返す */
export async function getSeriesList(): Promise<string[]> {
  const rows = await query<{ series_code: string }>(
    `select distinct series_code from cards
      where is_active is true and series_code is not null
      order by series_code`,
  );
  return rows.map((r) => r.series_code);
}

/** 一覧の絞り込み選択肢用。いまあるレアリティ記号だけを返す */
export async function getRarityList(): Promise<string[]> {
  const rows = await query<{ code_suffix: string }>(
    `select distinct code_suffix from cards
      where is_active is true and code_suffix is not null
      order by code_suffix`,
  );
  const order = ["PR", "ER", "R", "N"];
  return rows.map((r) => r.code_suffix).sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/** アイドルで探す用。登場回数の多い順（カードが多いアイドルほど見つけやすい位置に） */
export async function getIdolList(): Promise<{ idol_name: string; count: number }[]> {
  const rows = await query<{ idol_name: string; count: number }>(
    `select idol_name, count(*)::int as count from cards
      where is_active is true and idol_name is not null and idol_name <> ''
      group by idol_name
      order by count desc, idol_name`,
  );
  return rows;
}

/** 収録状況のサマリー。ホームの数字に使う */
export async function getCatalogSummary(): Promise<{
  total: number;
  seriesCount: number;
  idolCount: number;
}> {
  const rows = await query<{ total: number; series_count: number; idol_count: number }>(
    `select count(*)::int as total,
            count(distinct series_code)::int as series_count,
            count(distinct idol_name)::int as idol_count
       from cards where is_active is true`,
  );
  const r = rows[0];
  return { total: r?.total ?? 0, seriesCount: r?.series_count ?? 0, idolCount: r?.idol_count ?? 0 };
}

/**
 * 全カード（作り置きのページ用。一覧・マイリスト・ホームの計算に使う）。
 * 以前は200枚で打ち切っていた（2026-11-05、F2 でカドソバの fetchAllCards に合わせた）。
 */
export async function getAllCards(): Promise<Card[]> {
  return (await getCards({ per_page: 5000 })).items;
}

/** 作り直すページの一覧用。図鑑に載っているカードの番号すべて */
export async function getAllCardCodes(): Promise<string[]> {
  const rows = await query<{ official_code: string }>(
    `select official_code from cards where is_active is true order by official_code`,
  );
  return rows.map((r) => r.official_code);
}

/** ホームの「きらめくレアカード」用。パラレル版だけ（2026-11-05 ユーザー指示「パラレル限定に絞って」） */
export async function getRareCards(limit = 14): Promise<Card[]> {
  const items = await query<Card>(
    `select ${CARD_COLUMNS}
       from cards c
      where c.is_active is true and c.is_parallel is true
      order by c.series_code, (c.card_number)::int nulls last, c.official_code
      limit $1`,
    [limit],
  );
  return items;
}

/**
 * ホームの数字（カドソバのヒーローと同じ3つ）。
 * - 収録カード: 図鑑に載っているカードの数
 * - 追跡中の出品: いちばん新しい記録の日に販売中だった、相場に採用している出品の数
 * - 更新状態: 毎日の相場の記録（track_prices）が2日以内に成功（一部失敗＝partial も含む）していれば Active
 *   （2026-12-09: 12/8 が partial で「停止中」と出たため。partial も相場は更新されている）
 */
export async function getHomeStats(): Promise<{
  total: number;
  trackedListings: number;
  active: boolean;
}> {
  const rows = await query<{ total: number; tracked: number; active: boolean }>(
    `select
       (select count(*)::int from cards where is_active is true) as total,
       (select count(*)::int from sale_listings l
         where l.is_adopted is true and l.listing_status = 'open'
           and (l.last_seen_at at time zone 'Asia/Tokyo')::date =
               (select max(date) from daily_prices)) as tracked,
       exists(select 1 from batches b
               where b.name = 'track_prices' and b.status in ('success', 'partial')
                 and b.finished_at > now() - interval '48 hours') as active`,
  );
  const r = rows[0];
  // 更新状態は常に Active と出す（2026-12-09、ユーザー指示「常にactiveにしといて」。
  // ページは書き出し時に作るので、予約の遅れや partial で「停止中」と出てしまうことがあった）
  void r?.active;
  return { total: r?.total ?? 0, trackedListings: r?.tracked ?? 0, active: true };
}
