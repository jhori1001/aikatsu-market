"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUrlParams } from "@/lib/useUrlParams";
import { RARITY_SHORT_LABEL } from "@/lib/rarity";
import { SortSheet, type SortOption } from "@/components/SortSheet";

const SORTS: SortOption[] = [
  { value: "code", label: "番号順" },
  { value: "price_desc", label: "価格が高い順", note: "ER・PRのみ" },
  { value: "price_asc", label: "価格が安い順", note: "ER・PRのみ" },
  { value: "change_desc", label: "値上がり順", note: "期間を選べる・ER・PRのみ" },
  { value: "change_asc", label: "値下がり順", note: "期間を選べる・ER・PRのみ" },
];

const SERIES_LABEL: Record<string, string> = { E1: "1弾", E2: "2弾", EP: "プロモ" };

function seriesLabel(code: string): string {
  // 新しい弾（E2, E3 …）が自動で入っても「2弾」と出す（2026-11-15）
  const m = /^E(\d+)$/.exec(code);
  return SERIES_LABEL[code] ?? (m ? `${Number(m[1])}弾` : code);
}

type Chip = { key: "series" | "rarity" | "idol" | "category"; value: string; label: string };

export function CardFilters({
  seriesOptions,
  rarityOptions,
  idolOptions,
  categoryOptions = [],
  typeOptions = [],
  brandOptions = [],
}: {
  seriesOptions: string[];
  rarityOptions: string[];
  idolOptions: string[];
  /** 公式と同じ分類（2026-11-16）。実際にあるものだけ、公式の並び順で */
  categoryOptions?: string[];
  typeOptions?: string[];
  brandOptions?: string[];
}) {
  const router = useRouter();
  // 作り置きのページ（F2）なので、組み立て直後は条件なしで描き、そのあと URL に合わせる
  // （最初から URL を読むと作り置きのHTMLと食い違い、React #418 が出る）
  const params = useUrlParams();
  const [q, setQ] = useState("");
  const urlQ = params.get("q") ?? "";
  useEffect(() => setQ(urlQ), [urlQ]);

  function apply(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value) sp.set(key, value);
      else sp.delete(key);
    }
    sp.delete("page");
    const qs = sp.toString();
    router.push(qs ? `/cards?${qs}` : "/cards");
  }

  const seriesChips: Chip[] = seriesOptions.map((v) => ({ key: "series", value: v, label: seriesLabel(v) }));
  const rarityChips: Chip[] = rarityOptions.map((v) => ({
    key: "rarity",
    value: v,
    label: RARITY_SHORT_LABEL[v] ?? v,
  }));

  const categoryChips: Chip[] = categoryOptions.map((v) => ({ key: "category", value: v, label: v }));
  function ChipRow({ chips }: { chips: Chip[] }) {
    if (chips.length === 0) return null;
    return (
      <div className="chip-scroll">
        {chips.map((chip) => {
          const active = params.get(chip.key) === chip.value;
          return (
            <button
              key={`${chip.key}:${chip.value}`}
              type="button"
              className={`chip ${active ? "active" : ""}`}
              onClick={() => apply({ [chip.key]: active ? "" : chip.value })}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    );
  }

  // 絞り込みの中身（2026-11-27、ユーザー指摘「カード一覧のところゴチャゴチャしてる」）。
  // 画面には「検索」「並び順」「絞り込み」だけを出し、条件は「絞り込み」を押したときに開く。
  // 選んでいる条件は、×で外せる小さな札で並べる
  const [open, setOpen] = useState(false);
  const active: { key: string; label: string }[] = [
    ...(params.get("series") ? [{ key: "series", label: seriesLabel(params.get("series")!) }] : []),
    ...(params.get("rarity") ? [{ key: "rarity", label: RARITY_SHORT_LABEL[params.get("rarity")!] ?? params.get("rarity")! }] : []),
    ...(params.get("category") ? [{ key: "category", label: params.get("category")! }] : []),
    ...(params.get("idol") ? [{ key: "idol", label: params.get("idol")! }] : []),
    ...(params.get("type") ? [{ key: "type", label: params.get("type")! }] : []),
    ...(params.get("brand") ? [{ key: "brand", label: params.get("brand")! }] : []),
    ...(params.get("q") ? [{ key: "q", label: `「${params.get("q")}」` }] : []),
  ];

  function Select({ k, label, options }: { k: string; label: string; options: string[] }) {
    if (options.length === 0) return null;
    return (
      <label className="filter-field">
        <span>{label}</span>
        <select className="idol-select" value={params.get(k) ?? ""} onChange={(e) => apply({ [k]: e.target.value })}>
          <option value="">すべて</option>
          {options.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="toolbar">
      <form
        className="search-row search-row-icon"
        onSubmit={(e) => {
          e.preventDefault();
          apply({ q });
        }}
      >
        <input
          type="search"
          placeholder="カード名・アイドル名で検索"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
        />
        <button type="submit" className="search-icon-btn" aria-label="検索">
          🔍
        </button>
      </form>

      <div className="filter-bar">
        <SortSheet
          options={SORTS}
          current={params.get("sort") ?? "code"}
          onChange={(value) => apply({ sort: value })}
        />
        <button
          type="button"
          className={`filter-open ${open ? "open" : ""} ${active.length ? "has" : ""}`}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          絞り込み
          {active.length ? <span className="filter-count">{active.length}</span> : null}
          <span className="sort-btn-caret" aria-hidden="true">
            {open ? "▲" : "▼"}
          </span>
        </button>
      </div>

      {active.length ? (
        <div className="filter-active">
          {active.map((a) => (
            <button key={a.key} type="button" className="filter-tag" onClick={() => apply({ [a.key]: "" })}>
              {a.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button type="button" className="filter-clear" onClick={() => router.push("/cards")}>
            すべて解除
          </button>
        </div>
      ) : null}

      {open ? (
        <div className="filter-panel">
          {seriesChips.length > 1 ? (
            <div className="filter-group">
              <div className="filter-group-title">弾</div>
              <ChipRow chips={seriesChips} />
            </div>
          ) : null}
          <div className="filter-group">
            <div className="filter-group-title">レアリティ</div>
            <ChipRow chips={rarityChips} />
          </div>
          {categoryChips.length ? (
            <div className="filter-group">
              <div className="filter-group-title">部位</div>
              <ChipRow chips={categoryChips} />
            </div>
          ) : null}
          <div className="filter-selects">
            <Select k="idol" label="アイドル" options={idolOptions} />
            <Select k="type" label="タイプ" options={typeOptions} />
            <Select k="brand" label="ブランド" options={brandOptions} />
          </div>
          <button type="button" className="filter-close" onClick={() => setOpen(false)}>
            閉じる
          </button>
        </div>
      ) : null}
    </div>
  );
}
