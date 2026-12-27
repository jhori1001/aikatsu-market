"use client";

import Link from "next/link";
import type { Card } from "@/lib/cards";
import { displayCode, suffixLabel } from "@/lib/cardFormat";
import { thumbUrl } from "@/components/CardThumb";
import { SparkSvg, type SparkLine } from "@/components/MiniSpark";
import { yen } from "@/lib/format";
import { useUrlParams } from "@/lib/useUrlParams";

/**
 * ランキングの中身。日輪の RankingView と同じ作り。
 *
 * 2026-11-16 の「案B」: 上に大きなタブ「総合／カテゴリ別／アイドル別」、選ぶと下に細かいボタン
 * （総合はすべて・パラレル・通常版、カテゴリ別はフルコーデ・トップス…、アイドル別はアイドル）。
 *
 * 2026-12-26、カドソバと同じ作り直し（ユーザー指示「候補bでいこ」「値上がり値下がりのDも採用」「アイカツにも反映」）:
 * - 高い順: 1〜3位を表彰台（絵を大きく、1位は金の枠）、4位からは1行1枚のリスト
 * - 値上がり・値下がり: 前日比（％）の大きい順のリスト。％の大きさを棒で見せる
 * - カードごとの大きいグラフはやめた（1画面に1〜2枚しか見えずページがとても長かった）
 * 2026-12-27、高い順の表彰台とリストに直近10日の小さい線を入れた（ユーザー指示「ランキングのところにもグラフ」）。値上がり・値下がりは棒のまま
 * URL: 並び ?sort=up|down、総合 ?type=parallel、カテゴリ別 ?by=category&c=フルコーデ、アイドル別 ?by=idol&idol=星宮いちご
 */
export const TABS = [
  { key: "all", label: "すべて" },
  { key: "parallel", label: "パラレル" },
  { key: "normal", label: "通常版" },
] as const;

const GROUPS = [
  { key: "total", label: "総合" },
  { key: "category", label: "カテゴリ別" },
  { key: "idol", label: "アイドル別" },
] as const;

const SORTS = [
  { key: "price", label: "高い順", lead: "販売中の平均の高い順（グラフは直近10日）" },
  { key: "up", label: "値上がり", lead: "前日からの値上がりが大きい順（フリマの相場が出ているER・PR）" },
  { key: "down", label: "値下がり", lead: "前日からの値下がりが大きい順（フリマの相場が出ているER・PR）" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
type GroupKey = (typeof GROUPS)[number]["key"];
type SortKey = (typeof SORTS)[number]["key"];

/** 高い順に出す枚数 */
const MAX = 40;
/** 値上がり・値下がりに出す枚数 */
const MAX_MOVERS = 20;

/** 画面に渡すのは並べるのに要る分だけ（値動きは線の形だけ） */
export type RankedItem = {
  card: Card;
  price: number;
  /** ショップ参考価格で出している（前日比は出さない） */
  useShop: boolean;
  diff: number | null;
  ratio: number | null;
  asking: number | null;
  /** 直近10日の小さい線。記録が足りなければ null */
  spark: SparkLine | null;
};

const q = (params: Record<string, string | null | undefined>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `/ranking?${s}` : "/ranking";
};

export function RankingFromUrl(props: { items: RankedItem[]; categories: string[]; idols: string[] }) {
  const params = useUrlParams();
  return (
    <RankingView
      {...props}
      type={params.get("type")}
      by={params.get("by")}
      category={params.get("c")}
      idol={params.get("idol")}
      sort={params.get("sort")}
    />
  );
}

function Chips({ r }: { r: RankedItem }) {
  const label = suffixLabel(r.card);
  return (
    <span className="rk2-chips">
      {label ? <span className={`rk2-chip ${r.card.is_parallel ? "is-p" : "is-r"}`}>{label}</span> : null}
      {r.card.is_parallel ? <span className="rk2-chip is-p">パラレル</span> : null}
      {r.useShop ? <span className="rk2-chip is-shop">ショップ</span> : null}
    </span>
  );
}

function Diff({ amount }: { amount: number | null }) {
  if (amount === null) return <small className="rk2-zz">前日比 —</small>;
  const cls = amount > 0 ? "rk2-up" : amount < 0 ? "rk2-dn" : "rk2-zz";
  return <small className={cls}>{amount > 0 ? "+" : ""}{yen(amount)}</small>;
}

function Art({ card, className }: { card: Card; className: string }) {
  const src = thumbUrl(card);
  return (
    <span className={`${className} ${card.is_landscape ? "is-wide" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={card.name ?? ""} loading="lazy" decoding="async" /> : null}
    </span>
  );
}

const href = (card: Card) => `/cards/${encodeURIComponent(card.official_code)}`;

function Row({ r, no, mover, max }: { r: RankedItem; no: number; mover?: "up" | "down"; max?: number }) {
  return (
    <li>
      <Link href={href(r.card)} className={`rk2-row${mover ? "" : " has-spark"}`}>
        <span className={`rk2-no${no <= 3 ? ` is-${no}` : ""}`}>{no}</span>
        <Art card={r.card} className="rk2-art" />
        <span className="rk2-body">
          <strong>{r.card.name ?? "（名称未入力）"}</strong>
          <Chips r={r} />
          {mover && r.ratio !== null && max ? (
            <span className={`rk2-bar ${mover === "down" ? "is-dn" : ""}`}>
              <i style={{ width: `${Math.max(6, (Math.abs(r.ratio) / max) * 100)}%` }} />
            </span>
          ) : (
            <span className="rk2-code">
              {displayCode(r.card)}
              {r.card.idol_name ? `・${r.card.idol_name}` : ""}
            </span>
          )}
        </span>
        {mover ? null : <SparkSvg spark={r.spark} />}
        <span className="rk2-price">
          {mover && r.ratio !== null ? (
            <>
              <b className={mover === "up" ? "rk2-up" : "rk2-dn"}>
                {r.ratio > 0 ? "+" : ""}
                {r.ratio.toFixed(1)}%
              </b>
              <small className="rk2-zz">
                {yen(r.price)}
                {r.asking !== null ? `・出品${r.asking}件` : ""}
              </small>
            </>
          ) : (
            <>
              <b>{yen(r.price)}</b>
              <Diff amount={r.diff} />
            </>
          )}
        </span>
      </Link>
    </li>
  );
}

function Podium({ top }: { top: RankedItem[] }) {
  const order = [top[1], top[0], top[2]].map((r, i) => ({ r, no: [2, 1, 3][i] })).filter((x) => x.r);
  return (
    <ol className="rk2-podium">
      {order.map(({ r, no }) => (
        <li key={r.card.id} className={`rk2-pod is-${no}`}>
          <Link href={href(r.card)}>
            <span className="rk2-pod-no">{no}</span>
            <Art card={r.card} className="rk2-pod-art" />
            <span className="rk2-pod-name">{r.card.name ?? "（名称未入力）"}</span>
            <b>{yen(r.price)}</b>
            <Diff amount={r.diff} />
            <SparkSvg spark={r.spark} />
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function RankingView({
  items,
  categories,
  idols,
  type,
  by,
  category,
  idol,
  sort,
}: {
  items: RankedItem[];
  /** 並べられるカテゴリ（公式の並び順）とアイドル（カードの多い順） */
  categories: string[];
  idols: string[];
  type?: string | null;
  by?: string | null;
  category?: string | null;
  idol?: string | null;
  sort?: string | null;
}) {
  const group: GroupKey = by === "category" ? "category" : by === "idol" ? "idol" : "total";
  const tab: TabKey = (TABS.find((t) => t.key === type)?.key ?? "all") as TabKey;
  const order: SortKey = (SORTS.find((s) => s.key === sort)?.key ?? "price") as SortKey;
  const s = order === "price" ? null : order;
  // 指定が無い・知らない値なら先頭（フルコーデ／いちばんカードの多いアイドル）
  const cat = category && categories.includes(category) ? category : categories[0];
  const who = idol && idols.includes(idol) ? idol : idols[0];

  const inTab = items.filter((r) => {
    if (group === "category") return r.card.category === cat;
    if (group === "idol") return r.card.idol_name === who;
    return tab === "all" || (tab === "parallel" ? r.card.is_parallel : !r.card.is_parallel);
  });

  const sub =
    group === "category"
      ? categories.map((c) => ({ key: c, label: c, href: q({ by: "category", c, sort: s }), current: c === cat }))
      : group === "idol"
        ? idols.map((n) => ({ key: n, label: n, href: q({ by: "idol", idol: n, sort: s }), current: n === who }))
        : TABS.map((t) => ({ key: t.key, label: t.label, href: q({ type: t.key === "all" ? null : t.key, sort: s }), current: t.key === tab }));

  // いま見ている絞り込みのまま並びだけ変えるリンク
  const keep = group === "category" ? { by: "category", c: cat } : group === "idol" ? { by: "idol", idol: who } : { type: tab === "all" ? null : tab };

  let body: React.ReactNode = null;
  if (order === "price") {
    const shown = inTab.slice(0, MAX);
    if (shown.length) {
      body = (
        <>
          <Podium top={shown.slice(0, 3)} />
          {shown.length > 3 ? (
            <ol className="rk2-list" start={4}>
              {shown.slice(3).map((r, i) => (
                <Row key={r.card.id} r={r} no={i + 4} />
              ))}
            </ol>
          ) : null}
        </>
      );
    }
  } else {
    const movers = inTab
      .filter((r) => r.ratio !== null && (order === "up" ? r.ratio > 0 : r.ratio < 0))
      .sort((a, b) => (order === "up" ? (b.ratio ?? 0) - (a.ratio ?? 0) : (a.ratio ?? 0) - (b.ratio ?? 0)))
      .slice(0, MAX_MOVERS);
    const max = Math.max(...movers.map((r) => Math.abs(r.ratio ?? 0)), 1);
    if (movers.length) {
      body = (
        <>
          <ol className="rk2-list">
            {movers.map((r, i) => (
              <Row key={r.card.id} r={r} no={i + 1} mover={order} max={max} />
            ))}
          </ol>
          <p className="rk2-note">
            前日比は、Yahoo!フリマで販売中の出品の平均をくらべたものです。出品が少ないカードは1件の出品で大きく動くので、出品の件数もあわせて見てください。
          </p>
        </>
      );
    }
  }

  return (
    <>
      <p className="rk2-lead">{SORTS.find((x) => x.key === order)!.lead}</p>
      <nav className="rk2-sorts" aria-label="並び">
        {SORTS.map((x) => (
          <Link key={x.key} href={q({ ...keep, sort: x.key === "price" ? null : x.key })} className={x.key === order ? "is-on" : undefined} aria-current={x.key === order ? "page" : undefined}>
            {x.label}
          </Link>
        ))}
      </nav>

      <nav className="rank-tabs rank-groups">
        {GROUPS.map((g) => (
          <Link
            key={g.key}
            href={g.key === "total" ? q({ sort: s }) : q({ by: g.key, sort: s })}
            className={`rank-tab ${g.key === group ? "current" : ""}`}
            aria-current={g.key === group ? "page" : undefined}
          >
            {g.label}
          </Link>
        ))}
      </nav>

      {/* 細かいボタン。カテゴリ・アイドルは数が多いので横にスクロール */}
      <nav className="chip-scroll rank-subtabs" aria-label="ランキングの絞り込み">
        {sub.map((x) => (
          <Link key={x.key} href={x.href} className={`chip ${x.current ? "active" : ""}`}>
            {x.label}
          </Link>
        ))}
      </nav>

      {body ?? <div className="empty">{order === "price" ? "価格データがまだありません。" : "今日はこの並びに入るカードがありません。"}</div>}
    </>
  );
}
