"use client";

import { useEffect, useMemo } from "react";
import { coordSets } from "@/lib/coordSets";
import { AlbumImg } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

/**
 * バインダーの上の見出しタブ（2027-01-01〜、ユーザー指示「アルバムの中にもこういう感じに、絞り込みとかできたらいいな」）。
 * ブランドとコーデは、押すと一覧（そろった数つき）が開いて、そこから1つ選ぶ
 */
export type Kind = "all" | "own" | "yet" | "dup" | "brand" | "coord";
export type Filter = { kind: Kind; value?: string };
export type Group = { value: string; label: string; sub?: string; cards: AlbumCard[] };
export const ALL: Filter = { kind: "all" };

const TABS: [Kind, string][] = [
  ["all", "すべて"],
  ["own", "もってる"],
  ["yet", "まだ"],
  ["dup", "かぶり"],
  ["brand", "ブランド"],
  ["coord", "コーデ"],
];

const NO_BRAND = "ノーブランド";

/** mates: 弾をまたぐコーデ（レジェンダリールージュなど）のための、ほかの弾のカード */
export function useGroups(cards: AlbumCard[], mates: AlbumCard[]): Record<"brand" | "coord", Group[]> {
  return useMemo(() => {
    const brands = [...new Set(cards.map((c) => c.brand).filter((b): b is string => !!b))].sort((a, b) => Number(a === NO_BRAND) - Number(b === NO_BRAND));
    const coords = [false, true].flatMap((parallel) =>
      coordSets([...cards, ...mates], parallel)
        .filter((s) => s.items.some((c) => c.set === cards[0]?.set))
        .map((s) => ({
        value: `${s.items[0].official_code.split("_")[0]}|${parallel ? "p" : ""}`,
        label: `${parallel ? "★" : ""}${s.series}`,
        sub: `${s.idol}${parallel ? "・パラレル" : ""}`,
        cards: s.items,
      })),
    );
    // 通常版のすぐ下に、同じコーデのパラレル版
    const at = (g: Group) => coords.findIndex((x) => x.value === g.value.replace(/p$/, ""));
    return {
      brand: brands.map((b) => ({ value: b, label: b, cards: cards.filter((c) => c.brand === b) })),
      coord: [...coords].sort((a, b) => (at(a) < 0 ? 999 : at(a)) - (at(b) < 0 ? 999 : at(b)) || Number(a.value.endsWith("p")) - Number(b.value.endsWith("p"))),
    };
  }, [cards, mates]);
}

export function AlbumIndex({ filter, groups, onPick }: { filter: Filter; groups: Record<"brand" | "coord", Group[]>; onPick: (k: Kind) => void }) {
  return (
    <div className="ix" role="group" aria-label="しぼりこみ">
      {TABS.filter(([k]) => (k !== "brand" && k !== "coord") || groups[k].length > 0).map(([k, t]) => (
        <button key={k} type="button" aria-pressed={filter.kind === k} className={`ix-${k} ${filter.kind === k ? "on" : ""}`} onClick={() => onPick(k)}>
          {t}
        </button>
      ))}
    </div>
  );
}

/** ブランド・コーデの一覧 */
export function AlbumGroups({ kind, groups, value, count, onPick, onClose }: { kind: "brand" | "coord"; groups: Group[]; value?: string; count: (c: AlbumCard) => number; onPick: (v: string) => void; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const title = kind === "brand" ? "ブランドでしぼりこむ" : "コーデでしぼりこむ";
  return (
    <div className="al-sheet-bg" onClick={onClose}>
      <div className="al-sheet gr" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <button type="button" className="al-close" aria-label="とじる" autoFocus onClick={onClose}>
          ×
        </button>
        <div className="gr-list">
          {groups.map((g) => {
            const own = g.cards.filter((c) => count(c) > 0).length;
            const left = g.cards.length - own;
            return (
              <button key={g.value} type="button" className={`gr-item ${left === 0 ? "done" : ""} ${value === g.value ? "on" : ""}`} aria-pressed={value === g.value} onClick={() => onPick(g.value)}>
                <span className="gr-name">
                  <b>{g.label}</b>
                  {g.sub ? <small>{g.sub}</small> : null}
                </span>
                <span className="gr-count">
                  {left === 0 ? <em>complete!</em> : left === 1 ? "あと1枚" : null}
                  <span>
                    <b>{own}</b> / {g.cards.length}
                  </span>
                </span>
                {kind === "coord" ? (
                  <span className="gr-cards" aria-hidden="true">
                    {g.cards.map((c) => (
                      <span key={c.official_code} className={count(c) ? undefined : "yet"}>
                        <AlbumImg card={c} />
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="bs-bar" aria-hidden="true">
                    <i style={{ width: `${(own / g.cards.length) * 100}%` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
