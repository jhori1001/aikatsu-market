"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Card } from "@/lib/cards";
import type { ShopPrice } from "@/lib/shopPrice";
import { CHANGE_PERIODS, type Change, type ChangePeriod } from "@/lib/periods";
import { SHOP_SHORT_LABEL } from "@/lib/shopLabel";
import { yen } from "@/lib/format";
import { CardArt } from "@/components/CardThumb";
import { useUrlParams } from "@/lib/useUrlParams";

/**
 * カード一覧の中身（絞り込み・並び替え・ページ送り）。
 *
 * 2026-11-05 まではURLの条件ごとにサーバーがDBへ問い合わせて作っていたが、
 * 見に来た人やロボットが来るたびにDB（Neon）が起こされて料金がかかるため、
 * ページは毎日の更新のあとに1回だけ作り、全カードを渡しておいて、
 * 絞り込みと並び替えはここ（ブラウザ側）でやる形にした（カドソバの F2 と同じ）。
 * 並び方・絞り込み方は以前のサーバー側（lib/cards.ts の getCards と app/cards/page.tsx）と同じ。
 */

const PER_PAGE = 48;

export type ListRow = {
  card: Card;
  /** フリマの相場（ER・PR だけ。無ければ null） */
  price: number | null;
  /** ショップ参考価格（フリマの相場が無いカードに出す） */
  shop: ShopPrice | null;
  /** 期間ごとの変化（値上がり・値下がり順用。フリマの相場が無いカードは null） */
  changes: Record<ChangePeriod, Change> | null;
};

function cardHref(card: Card) {
  return `/cards/${encodeURIComponent(card.official_code)}`;
}

/**
 * rank: 値上がり順・値下がり順・価格が高い順のときの順位（ホームのランキングと同じ番号バッジを絵の左上に出す）。
 * showChange: 値上がり・値下がり順のとき、7日でいくら動いたかを出す（2026-11-15、ユーザー指示
 * 「値上がり順、値下がり順も順位つけて。どれだけ下がったかの表示も欲しい」）
 */
function CardTile({ row, rank, period }: { row: ListRow; rank?: number; period?: ChangePeriod }) {
  const showChange = period !== undefined;
  const { card, price, shop } = row;
  const ratio = period ? (row.changes?.[period].ratio ?? null) : null;
  const amount = period ? (row.changes?.[period].amount ?? null) : null;
  return (
    <Link href={cardHref(card)} className="card-tile">
      {rank ? (
        <div className="card-tile-art">
          <CardArt card={card} showChip={false} />
          <span className={`rank-tile-no ${rank <= 3 ? `medal-${rank}` : ""}`}>{rank}</span>
        </div>
      ) : (
        <CardArt card={card} />
      )}
      <div className="card-meta">
        <div className="card-name">{card.name ?? "（名称未入力）"}</div>
        <div className="card-sub">{card.idol_name ?? card.official_code}</div>
        {price !== null ? (
          <div className="card-price">
            <span className="card-price-label">フリマ</span>
            <span className="card-price-num">{yen(price)}</span>
          </div>
        ) : shop ? (
          // フリマの相場が無いカードだけ。相場ではなく店の定価なので、控えめに店名を添える
          // （カドソバと同じ）
          <div className="card-price shop">
            <span className="card-price-label">{SHOP_SHORT_LABEL}</span>
            <span className="card-price-num">{yen(shop.price)}</span>
          </div>
        ) : (
          <div className="card-price none">データ無</div>
        )}
        {showChange ? (
          ratio !== null && amount !== null && ratio !== 0 ? (
            <div className={`card-change ${ratio > 0 ? "diff-up" : "diff-down"}`}>
              <span className="card-change-label">{period}日</span>
              <span className="card-change-amount">
                {amount > 0 ? "+" : "−"}
                {yen(Math.abs(amount))}
              </span>
              <span className="card-change-ratio">
                ({ratio > 0 ? "+" : "−"}
                {Math.abs(ratio).toFixed(1)}%)
              </span>
            </div>
          ) : (
            <div className="card-change none">
              <span className="card-change-label">{period}日</span>
              <span>—</span>
            </div>
          )
        ) : null}
      </div>
    </Link>
  );
}

const SORTS = new Set(["code", "price_desc", "price_asc", "change_desc", "change_asc"]);

/** 期間の指定（?d=）。知らない値なら7日 */
function pickPeriod(value: string): ChangePeriod {
  const n = Number(value);
  return (CHANGE_PERIODS as readonly number[]).includes(n) ? (n as ChangePeriod) : 7;
}

const ratioOf = (r: ListRow, d: ChangePeriod) => r.changes?.[d].ratio ?? null;

function sortRows(rows: ListRow[], sort: string, d: ChangePeriod): ListRow[] {
  // 並びの土台は番号順（rows はサーバーで番号順に並べて渡している）
  const list = [...rows];
  // 値上がり・値下がり順（ホームの「値上がり」「値下がり」の続き）。
  // 7日間の変化率で並べ、変化が出せないカードは最後に置く
  if (sort === "change_desc" || sort === "change_asc") {
    const dir = sort === "change_desc" ? -1 : 1;
    list.sort((a, b) => {
      const ra = ratioOf(a, d);
      const rb = ratioOf(b, d);
      if (ra === null) return rb === null ? 0 : 1;
      if (rb === null) return -1;
      return dir * (ra - rb);
    });
  }
  // 並び順は画面に出す金額（フリマの相場、無ければショップ参考価格）で決める。
  // どちらも無いカードは並び順に関わらず最後に置く
  const shown = (r: ListRow) => r.price ?? r.shop?.price ?? null;
  if (sort === "price_desc") {
    list.sort((a, b) => (shown(b) ?? -1) - (shown(a) ?? -1));
  } else if (sort === "price_asc") {
    list.sort((a, b) => {
      const pa = shown(a);
      const pb = shown(b);
      if (pa === null) return 1;
      if (pb === null) return -1;
      return pa - pb;
    });
  }
  return list;
}

/** URLの条件で絞り込み・並び替え・ページを切る。 */
export function CardListFromUrl({ rows }: { rows: ListRow[] }) {
  const params = useUrlParams();
  return <CardListView rows={rows} params={params} />;
}

type Params = ReturnType<typeof useUrlParams> | null | undefined;

/** URLの条件で絞り込み・並び替えたカード。題・枚数（上）と並び（下）で同じものを使う */
function useMatched(rows: ListRow[], params: Params) {
  const get = (key: string) => params?.get(key) ?? "";
  const q = get("q").toLowerCase();
  const series = get("series");
  const rarity = get("rarity");
  const idol = get("idol");
  // 公式と同じ分類（2026-11-16）。項目別に見る（価格が高い順と組み合わせると項目別ランキングになる）
  const category = get("category");
  const ctype = get("type");
  const brand = get("brand");
  // ホームの「きらめくレアカード」の「すべて見る」から来る（パラレル版だけ）
  const parallel = get("parallel") === "1";
  const sort = SORTS.has(get("sort")) ? get("sort") : "code";
  const page = Math.max(1, Number(get("page")) || 1);
  const period = pickPeriod(get("d"));

  const matched = useMemo(() => {
    const filtered = rows.filter(({ card }) => {
      if (
        q &&
        !(card.name ?? "").toLowerCase().includes(q) &&
        !card.official_code.toLowerCase().includes(q) &&
        !(card.idol_name ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (series && card.series_code !== series) return false;
      if (rarity && card.code_suffix !== rarity) return false;
      if (idol && card.idol_name !== idol) return false;
      if (category && card.category !== category) return false;
      if (ctype && card.coord_type !== ctype) return false;
      if (brand && card.brand !== brand) return false;
      if (parallel && !card.is_parallel) return false;
      return true;
    });
    const sorted = sortRows(filtered, sort, period);
    // 値上がり順は上がったカードだけ、値下がり順は下がったカードだけを出す（順位が付かないカードは出さない。
    // 2026-11-15、ユーザー指示「値上がり順と値下がり順で順位がついてないやつは表示しなくていいよ」）
    if (sort === "change_desc") return sorted.filter((r) => (ratioOf(r, period) ?? 0) > 0);
    if (sort === "change_asc") return sorted.filter((r) => (ratioOf(r, period) ?? 0) < 0);
    return sorted;
  }, [rows, q, series, rarity, idol, category, ctype, brand, parallel, sort, period]);
  return { matched, parallel, page, sort, period };
}

/** 一覧の題（絞り込み欄の上に出す。?parallel=1 のときは「パラレル版のカード」）。 */
export function CardListHeadFromUrl({ rows }: { rows: ListRow[] }) {
  const params = useUrlParams();
  return <CardListHead rows={rows} params={params} />;
}

export function CardListHead({ rows, params }: { rows: ListRow[]; params?: Params }) {
  const { parallel } = useMatched(rows, params);
  return (
    <>
      {/* 題の下の枚数と注記の文は、ユーザー指示で消した（2026-11-05、6dd3fbf） */}
      <h1 className="page-title">{parallel ? "パラレル版のカード" : "カード一覧"}</h1>
    </>
  );
}

export function CardListView({
  rows,
  params,
}: {
  rows: ListRow[];
  /** 無いとき（作り置きのページそのもの）は条件なし・1ページ目 */
  params?: Params;
}) {
  const { matched, page, sort, period } = useMatched(rows, params);
  // 順位は、その並びに意味がある（値上がり順なら上がったもの、値下がり順なら下がったもの、
  // 高い順なら値段があるもの）カードだけに振る。並びの外のカードには振らない
  const rankable = (r: ListRow) =>
    sort === "change_desc" || sort === "change_asc"
      ? true
      : sort === "price_desc"
          ? (r.price ?? r.shop?.price ?? null) !== null
          : false;
  const showChange = sort === "change_desc" || sort === "change_asc";
  function periodHref(d: ChangePeriod) {
    const next = new URLSearchParams(params ? params.toString() : "");
    next.set("d", String(d));
    next.delete("page");
    return `/cards?${next.toString()}`;
  }
  const total = matched.length;
  const lastPage = Math.max(1, Math.ceil(total / PER_PAGE));
  const items = matched.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function pageHref(target: number) {
    const next = new URLSearchParams(params ? params.toString() : "");
    next.set("page", String(target));
    return `/cards?${next.toString()}`;
  }

  return (
    <>
      {/* 値上がり順・値下がり順の期間（2026-11-16、ユーザー指示「1日・7日・30日・60日・90日に分けて」） */}
      {showChange ? (
        <nav className="period-tabs" aria-label="期間">
          {CHANGE_PERIODS.map((d) => (
            <Link
              key={d}
              href={periodHref(d)}
              className={`period-tab ${d === period ? "current" : ""}`}
              aria-current={d === period ? "page" : undefined}
            >
              {d}日
            </Link>
          ))}
        </nav>
      ) : null}
      {items.length === 0 ? (
        <div className="empty">
          {showChange ? (
            <>
              この期間で{sort === "change_desc" ? "上がった" : "下がった"}カードはありません。
              <br />
              相場の記録が{period}日分たまると出てきます。
            </>
          ) : (
            <>
              条件に合うカードがありません。
              <br />
              「すべて」を押すと絞り込みを解除できます。
            </>
          )}
        </div>
      ) : (
        <div className="card-grid">
          {items.map((row, i) => {
            const no = (page - 1) * PER_PAGE + i + 1;
            return (
              <CardTile
                key={row.card.id}
                row={row}
                rank={rankable(row) ? no : undefined}
                period={showChange ? period : undefined}
              />
            );
          })}
        </div>
      )}

      {lastPage > 1 ? (
        <div className="pager">
          {page > 1 ? <Link href={pageHref(page - 1)}>前へ</Link> : null}
          <span>
            {page} / {lastPage}
          </span>
          {page < lastPage ? <Link href={pageHref(page + 1)}>次へ</Link> : null}
        </div>
      ) : null}
    </>
  );
}
