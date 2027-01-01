"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAlbum } from "@/lib/album";
import { yen } from "@/lib/format";
import { AlbumBinder } from "@/components/AlbumBinder";
import { AlbumImg, Stepper } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

type Tab = "all" | "own" | "yet";
type View = "binder" | "all";
const VIEW = "aikatsu.album.view";
const no = (c: AlbumCard) => (c.official_code.split("-")[1] ?? "").split("_")[0];

/** 弾ごとのページ: 「バインダー」（めくる）と「全体」（1画面に全部）を切りかえられる。タップで枚数、「まとめて登録」中はタップだけで出し入れ */
export function AlbumSet({ slug, cards, sets }: { slug: string; cards: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const label = sets.find((s) => s.slug === slug)?.label ?? "";
  const { items, ready, set } = useAlbum();
  const [tab, setTab] = useState<Tab>("all");
  const [view, setView] = useState<View>("binder");
  const [bulk, setBulk] = useState(false);
  const [open, setOpen] = useState<AlbumCard | null>(null);
  const count = (c: AlbumCard) => (ready ? (items[c.official_code] ?? 0) : 0);
  const own = cards.filter((c) => count(c) > 0).length;
  const shown = bulk || tab === "all" ? cards : cards.filter((c) => (tab === "own" ? count(c) > 0 : count(c) === 0));

  // 前に選んだ見かたで開く
  useEffect(() => {
    try {
      if (window.localStorage.getItem(VIEW) === "all") setView("all");
    } catch {
      // 読めなければバインダー
    }
  }, []);
  const choose = (v: View) => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW, v);
    } catch {
      // 覚えられなくても切りかえはできる
    }
  };
  const tap = (c: AlbumCard) => (bulk ? set(c.official_code, count(c) ? 0 : 1) : setOpen(c));

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const bulkButton = (
    <button type="button" className="al-bulk" onClick={() => setBulk(!bulk)}>
      {bulk ? "登録をおわる" : "✓ まとめて登録"}
    </button>
  );

  return (
    <>
      <div className="al-head">
        <h1 className="page-title">
          <Link href="/album" aria-label="アルバムにもどる">
            ‹
          </Link>
          {label}
        </h1>
        <div>
          <span>
            <b>{own}</b> / {cards.length}枚
          </span>
          <span className="al-bar">
            <i style={{ width: `${(own / cards.length) * 100}%` }} />
          </span>
        </div>
      </div>

      <div className="al-tabs al-view">
        {(
          [
            ["binder", "バインダー"],
            ["all", "全体を見る"],
          ] as [View, string][]
        ).map(([k, t]) => (
          <button key={k} type="button" aria-pressed={view === k} className={view === k ? "on" : ""} onClick={() => choose(k)}>
            {t}
          </button>
        ))}
      </div>

      {bulk ? (
        <p className="al-hint">もっているカードをタップしてください。もう一度タップすると外れます。</p>
      ) : view === "all" ? (
        <div className="al-filter">
          {(
            [
              ["all", "すべて"],
              ["own", `もってる ${own}`],
              ["yet", `まだ ${cards.length - own}`],
            ] as [Tab, string][]
          ).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {t}
            </button>
          ))}
        </div>
      ) : null}

      {view === "binder" ? (
        <AlbumBinder key={slug} slug={slug} cards={cards} sets={sets} bulk={bulk} count={count} onTap={tap}>
          {bulkButton}
        </AlbumBinder>
      ) : shown.length ? (
        <div className={`al-page ${bulk ? "bulk" : ""}`}>
          {shown.map((c) => {
            const n = count(c);
            return (
              <button
                key={c.official_code}
                type="button"
                className={`al-pocket ${n ? "has" : ""}`}
                aria-pressed={bulk ? n > 0 : undefined}
                aria-label={`${c.name ?? c.official_code}${c.is_parallel ? " パラレル" : ""} ${n ? `${n}枚` : "まだ"}`}
                onClick={() => tap(c)}
              >
                <AlbumImg card={c} />
                {n ? null : <em>{no(c)}</em>}
                {c.is_parallel ? <s aria-hidden="true">★</s> : null}
                {n > 1 ? <u>×{n}</u> : null}
                {bulk && n ? <i aria-hidden="true">✓</i> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="empty">{tab === "own" ? "この弾のカードはまだ入っていません。" : "この弾は全部そろっています！"}</div>
      )}

      {view === "all" ? <div className="al-fab">{bulkButton}</div> : null}

      {open ? (
        <div className="al-sheet-bg" onClick={() => setOpen(null)}>
          <div className="al-sheet" role="dialog" aria-modal="true" aria-label={open.name ?? open.official_code} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="al-close" aria-label="とじる" autoFocus onClick={() => setOpen(null)}>
              ×
            </button>
            <div className="al-sheet-row">
              <span className="al-sheet-img">
                <AlbumImg card={open} />
              </span>
              <div>
                <b>{open.name}</b>
                <small>
                  {open.is_parallel ? "パラレル・" : ""}
                  {[open.code_suffix, open.idol_name].filter(Boolean).join("・")}
                </small>
                {open.price ? <span className="al-sheet-price">{yen(open.price)}</span> : null}
              </div>
            </div>
            <div className="al-sheet-own">
              <span>もっている枚数</span>
              <Stepper code={open.official_code} count={count(open)} set={set} name={open.name ?? open.official_code} />
            </div>
            <Link href={`/cards/${encodeURIComponent(open.official_code)}`} className="al-sub">
              カードのページを見る
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
