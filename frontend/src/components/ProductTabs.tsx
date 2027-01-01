"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductRow } from "@/lib/products";
import { asset } from "@/lib/site";
import { ProductRowView } from "@/components/ProductRowView";

/** 人気の並びを出すのに要る、合計のクリック数。少ないうちに順位を出すと、1人の動きで決まってしまう */
const ENOUGH = 20;
const SHOW = 4;

type Key = "pick" | "soon" | "new" | "back" | "hot";
const TABS: { key: Key; label: string; title: string }[] = [
  { key: "pick", label: "注目", title: "注目の予約商品" },
  { key: "soon", label: "もうすぐ", title: "まもなく発売する商品" },
  { key: "new", label: "新着", title: "新しく発表された商品" },
  { key: "back", label: "再入荷", title: "再入荷・重版の情報" },
  { key: "hot", label: "人気", title: "人気商品ランキング" },
];

/** ホームの「予約・新商品」。5つの並びを、押して切り替える（横に流さない） */
export function ProductTabs({ rows, lists }: { rows: ProductRow[]; lists: Record<Exclude<Key, "hot">, string[]> }) {
  const [tab, setTab] = useState<Key>("pick");
  const [hot, setHot] = useState<string[] | null>(null);
  useEffect(() => {
    if (tab !== "hot" || hot) return;
    fetch(asset("/api/popular"))
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: { item: string; clicks: number }[] }) => {
        const known = (d.items ?? []).filter((i) => rows.some((r) => r.slug === i.item));
        setHot(known.reduce((n, i) => n + i.clicks, 0) >= ENOUGH ? known.map((i) => i.item) : []);
      })
      .catch(() => setHot([]));
  }, [tab, hot, rows]);

  const slugs = tab === "hot" ? (hot ?? []) : lists[tab];
  const shown = slugs.slice(0, tab === "hot" ? 5 : SHOW).map((s) => rows.find((r) => r.slug === s)).filter((r): r is ProductRow => !!r);
  const now = TABS.find((t) => t.key === tab)!;
  return (
    <div className="pd-home">
      <div className="pd-tabs" role="tablist" aria-label="予約・新商品の並び">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" id={`pd-tab-${t.key}`} aria-selected={t.key === tab} aria-controls="pd-panel" className={t.key === tab ? "is-on" : undefined} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="pd-panel" id="pd-panel" role="tabpanel" aria-labelledby={`pd-tab-${tab}`}>
        <h3>
          {now.title}
          {tab === "hot" && shown.length ? <small>お店へのリンクが押された回数の順（30日）。買われた数ではありません</small> : null}
        </h3>
        {shown.map((r, i) => (
          <ProductRowView key={r.slug} row={r} no={tab === "hot" ? i + 1 : undefined} restock={tab === "back"} />
        ))}
        {shown.length === 0 ? (
          <p className="pd-none">{tab === "hot" ? (hot === null ? "読みこみ中…" : "いま集計中です。数がたまったら順位を出します。") : tab === "back" ? "いま再入荷・重版の情報はありません。" : "いま出せる商品はありません。"}</p>
        ) : null}
        <Link href="/products" className="pd-all">
          予約・新商品をすべて見る <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
