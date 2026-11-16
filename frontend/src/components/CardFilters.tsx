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

const SERIES_LABEL: Record<string, string> = { E1: "1弾", EP: "プロモ" };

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
  const hasFilter = Boolean(
    params.get("series") ||
      params.get("rarity") ||
      params.get("idol") ||
      params.get("category") ||
      params.get("type") ||
      params.get("brand") ||
      params.get("q"),
  );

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

  return (
    <div className="toolbar">
      <form
        className="search-row"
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
        <button type="submit" className="primary">
          検索
        </button>
      </form>

      <SortSheet
        options={SORTS}
        current={params.get("sort") ?? "code"}
        onChange={(value) => apply({ sort: value })}
      />

      <div className="chip-scroll">
        <button
          type="button"
          className={`chip ${hasFilter ? "" : "active"}`}
          onClick={() => router.push("/cards")}
        >
          すべて
        </button>
        {seriesChips.map((chip) => {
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

      <ChipRow chips={rarityChips} />
      {/* カテゴリ（フルコーデ・トップス…）。公式のカードリストと同じ分け方 */}
      <ChipRow chips={categoryChips} />

      {/* アイドルは人数が多く、ボタンを並べると何行も場所を取るのでプルダウンにする
          （2026-10-30、ユーザー指摘） */}
      {idolOptions.length > 0 ? (
        <select
          className="idol-select"
          aria-label="アイドルで絞り込む"
          value={params.get("idol") ?? ""}
          onChange={(e) => apply({ idol: e.target.value })}
        >
          <option value="">アイドル：すべて</option>
          {idolOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      ) : null}

      {/* タイプとブランドもプルダウン（アイドルと同じ理由で、ボタンだと場所を取る） */}
      {typeOptions.length > 0 || brandOptions.length > 0 ? (
        <div className="attr-selects">
          {typeOptions.length > 0 ? (
            <select
              className="idol-select"
              aria-label="タイプで絞り込む"
              value={params.get("type") ?? ""}
              onChange={(e) => apply({ type: e.target.value })}
            >
              <option value="">タイプ：すべて</option>
              {typeOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          ) : null}
          {brandOptions.length > 0 ? (
            <select
              className="idol-select"
              aria-label="ブランドで絞り込む"
              value={params.get("brand") ?? ""}
              onChange={(e) => apply({ brand: e.target.value })}
            >
              <option value="">ブランド：すべて</option>
              {brandOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
