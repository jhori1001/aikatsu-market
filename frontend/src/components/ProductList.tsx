"use client";

import { useState } from "react";
import type { Category, ProductRow } from "@/lib/products";
import { ProductRowView } from "@/components/ProductRowView";

type Filter = "all" | "card" | Category;

/** 商品の一覧。種類で絞りこむ（2段に折り返す。横に流さない） */
export function ProductList({ groups, filters }: { groups: { title: string; note: string; rows: ProductRow[] }[]; filters: { key: Filter; label: string }[] }) {
  const [f, setF] = useState<Filter>("all");
  const hit = (r: ProductRow) => f === "all" || (f === "card" ? r.withCard : r.category === f);
  return (
    <>
      <div className="pd-filter" role="group" aria-label="種類でしぼりこむ">
        {filters.map((x) => (
          <button key={x.key} type="button" aria-pressed={f === x.key} className={f === x.key ? "is-on" : undefined} onClick={() => setF(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      {groups.map((g) => {
        const rows = g.rows.filter(hit);
        return rows.length ? (
          <section key={g.title} className="pd-group">
            <h2>
              {g.title} <small>{g.note}</small>
            </h2>
            <div className="pd-rows">
              {rows.map((r) => (
                <ProductRowView key={r.slug} row={r} />
              ))}
            </div>
          </section>
        ) : null;
      })}
    </>
  );
}
