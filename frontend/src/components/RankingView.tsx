"use client";

import Link from "next/link";
import type { Card } from "@/lib/cards";
import type { TrackedCardData } from "@/lib/realPrice";
import type { ShopPrice, ShopPricePoint } from "@/lib/shopPrice";
import { BigTile } from "@/components/BigTile";
import { useUrlParams } from "@/lib/useUrlParams";

/**
 * ランキングの中身（タブの切り替え）。日輪の RankingView と同じ作り（2026-11-11、ユーザー指示
 * 「ランキングのページを日輪と同じにして」）。ページは毎日の更新のあとに1回だけ作り、
 * タブ（?type=）はここ（ブラウザ側）で絞る。日輪のタブはバトル・サポートだが、
 * アイカツには無いので「パラレル」「通常版」にしている。
 */

/**
 * 2026-11-16、ユーザーと相談して「案B」に: 上に大きなタブ「総合／カテゴリ別／アイドル別」、
 * 選ぶと下に細かいボタン（総合はすべて・パラレル・通常版、カテゴリ別はフルコーデ・トップス…、アイドル別はアイドル）。
 * URL: 総合 /ranking?type=parallel、カテゴリ別 /ranking?by=category&c=フルコーデ、アイドル別 /ranking?by=idol&idol=星宮いちご
 */
export const TABS = [
  { key: "all", label: "すべて", href: "/ranking" },
  { key: "parallel", label: "パラレル", href: "/ranking?type=parallel" },
  { key: "normal", label: "通常版", href: "/ranking?type=normal" },
] as const;

const GROUPS = [
  { key: "total", label: "総合" },
  { key: "category", label: "カテゴリ別" },
  { key: "idol", label: "アイドル別" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
type GroupKey = (typeof GROUPS)[number]["key"];

/** グラフを1枚ずつ描くので、際限なく並べない */
const MAX = 40;

export type RankedItem = {
  card: Card;
  data: TrackedCardData | undefined;
  shop: ShopPrice | null;
  shopPoints: ShopPricePoint[];
};

function pickType(value: string | null | undefined): TabKey {
  const hit = TABS.find((t) => t.key === value);
  return hit ? hit.key : "all";
}

const q = (params: Record<string, string>) => `/ranking?${new URLSearchParams(params).toString()}`;

export function RankingFromUrl(props: { items: RankedItem[]; categories: string[]; idols: string[] }) {
  const params = useUrlParams();
  return (
    <RankingView
      {...props}
      type={params.get("type")}
      by={params.get("by")}
      category={params.get("c")}
      idol={params.get("idol")}
    />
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
}: {
  items: RankedItem[];
  /** 並べられるカテゴリ（公式の並び順）とアイドル（カードの多い順） */
  categories: string[];
  idols: string[];
  type?: string | null;
  by?: string | null;
  category?: string | null;
  idol?: string | null;
}) {
  const group: GroupKey = by === "category" ? "category" : by === "idol" ? "idol" : "total";
  const tab = pickType(type);
  // 指定が無い・知らない値なら先頭（フルコーデ／いちばんカードの多いアイドル）
  const cat = category && categories.includes(category) ? category : categories[0];
  const who = idol && idols.includes(idol) ? idol : idols[0];

  const shown = items
    .filter((r) => {
      if (group === "category") return r.card.category === cat;
      if (group === "idol") return r.card.idol_name === who;
      return tab === "all" || (tab === "parallel" ? r.card.is_parallel : !r.card.is_parallel);
    })
    .slice(0, MAX);

  const sub =
    group === "category"
      ? categories.map((c) => ({ key: c, label: c, href: q({ by: "category", c }), current: c === cat }))
      : group === "idol"
        ? idols.map((n) => ({ key: n, label: n, href: q({ by: "idol", idol: n }), current: n === who }))
        : TABS.map((t) => ({ key: t.key, label: t.label, href: t.href, current: t.key === tab }));

  return (
    <>
      <nav className="rank-tabs rank-groups">
        {GROUPS.map((g) => (
          <Link
            key={g.key}
            href={g.key === "total" ? "/ranking" : q({ by: g.key })}
            className={`rank-tab ${g.key === group ? "current" : ""}`}
            aria-current={g.key === group ? "page" : undefined}
          >
            {g.label}
          </Link>
        ))}
      </nav>

      {/* 細かいボタン。カテゴリ・アイドルは数が多いので横にスクロール */}
      <nav className="chip-scroll rank-subtabs" aria-label="ランキングの絞り込み">
        {sub.map((s) => (
          <Link key={s.key} href={s.href} className={`chip ${s.current ? "active" : ""}`}>
            {s.label}
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <div className="empty">価格データがまだありません。</div>
      ) : (
        <div className="big-grid">
          {shown.map((r, i) => (
            <div key={r.card.id} className="big-grid-item">
              <span className={`big-grid-no ${i < 3 ? `medal-${i + 1}` : ""}`}>{i + 1}</span>
              <BigTile card={r.card} data={r.data} shop={r.shop} shopPoints={r.shopPoints} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
