"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlbumImg } from "@/components/AlbumParts";
import { thumbUrl } from "@/components/CardThumb";
import type { AlbumCard } from "@/lib/albumCards";

/** 1ページのポケットの数（3×3） */
const PER_PAGE = 9;
const TURN_MS = 480;

type Props = {
  slug: string;
  cards: AlbumCard[];
  sets: { slug: string; label: string }[];
  bulk: boolean;
  count: (c: AlbumCard) => number;
  onTap: (c: AlbumCard) => void;
  /** 上の見出しタブ */
  index?: ReactNode;
  /** 見ていたページを覚える名前（しぼりこみごと） */
  memory: string;
  /** カードが1枚もないときの文 */
  empty?: string;
  /** ページ送りの右に並べるボタン */
  children?: ReactNode;
};

const no = (c: AlbumCard) => (c.official_code.split("-")[1] ?? "").split("_")[0];

/**
 * リングバインダー（2027-01-01〜、ユーザー指示「カードバインダーみたいに実際に持っているかのように」→ サンプル①）。
 * 9ポケットのページを、ボタン・横スワイプ・矢印キーでめくる。横向きのカードは本物と同じく横に入れる。
 */
export function AlbumBinder({ slug, cards, sets, bulk, count, onTap, index, memory, empty, children }: Props) {
  const last = Math.max(0, Math.ceil(cards.length / PER_PAGE) - 1);
  const [page, setPage] = useState(0);
  // めくっている間だけ入る。from のページが to へ
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const key = `aikatsu.album.page.${memory}`;

  // カードのページから戻ってきたとき、見ていたページを開く
  useEffect(() => {
    try {
      const p = Number(window.sessionStorage.getItem(key));
      if (Number.isInteger(p) && p > 0 && p <= last) setPage(p);
    } catch {
      // 読めなければ1ページ目から
    }
    return () => clearTimeout(timer.current);
  }, [key, last]);

  const go = useCallback(
    (step: 1 | -1) => {
      const to = page + step;
      if (turn || to < 0 || to > last) return;
      try {
        window.sessionStorage.setItem(key, String(to));
      } catch {
        // 覚えられなくても、めくるのはできる
      }
      setPage(to);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setTurn({ from: page, to });
      timer.current = setTimeout(() => setTurn(null), TURN_MS);
    },
    [page, turn, last, key],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".al-sheet") || (e.target as HTMLElement).closest?.("input, textarea, select")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // となりのページの絵を先に読んでおく（めくったときに白くならないように）
  useEffect(() => {
    for (const p of [page - 1, page + 1])
      for (const c of cards.slice(Math.max(0, p) * PER_PAGE, (p + 1) * PER_PAGE)) {
        const src = thumbUrl(c);
        if (src) new Image().src = src;
      }
  }, [page, cards]);

  const pockets = (p: number, live: boolean) => {
    const on = cards.slice(p * PER_PAGE, (p + 1) * PER_PAGE);
    return (
      <div className="bd-grid" aria-hidden={live ? undefined : true}>
        {on.map((c) => {
          const n = count(c);
          return (
            <button
              key={c.official_code}
              type="button"
              tabIndex={live ? undefined : -1}
              className={`bd-pocket ${n ? "has" : ""} ${bulk ? "bulk" : ""} ${c.is_landscape ? "wide" : ""}`}
              aria-pressed={bulk ? n > 0 : undefined}
              aria-label={`${c.name ?? c.official_code}${c.is_parallel ? " パラレル" : ""} ${n ? `${n}枚` : "まだ"}`}
              onClick={() => {
                // スワイプの終わりに指の下のカードが開かないように
                if (!swiped.current) onTap(c);
              }}
            >
              {/* まだのカードも、うすく見せる（2027-01-01、ユーザー指示「背景ないから薄く表示したい 全体を見る時みたいに」） */}
              <span className="bd-card">
                <AlbumImg card={c} eager />
              </span>
              {n ? null : (
                <em>
                  {no(c)}
                  {c.is_parallel ? <s>★</s> : null}
                </em>
              )}
              <span className="bd-film" />
              {n > 1 ? <u>×{n}</u> : null}
              {bulk && n ? <i aria-hidden="true">✓</i> : null}
            </button>
          );
        })}
        {/* 最後のページの余りも、空のポケットにする */}
        {Array.from({ length: PER_PAGE - on.length }, (_, i) => (
          <span key={`e${i}`} className="bd-pocket">
            <span className="bd-film" />
          </span>
        ))}
      </div>
    );
  };

  const forward = turn ? turn.to > turn.from : false;
  // 進むときは、めくれる紙の下に次のページ。戻るときは、いまのページの上に前のページがかぶさる
  const under = turn && !forward ? turn.from : page;
  const over = turn ? (forward ? turn.from : turn.to) : null;
  const tone = Math.max(0, sets.findIndex((s) => s.slug === slug)) % 3;

  return (
    <>
      <div className="bd-wrap">
        <div className={`bd bd-${tone}`}>
          <nav className="bd-tabs" aria-label="弾をえらぶ">
            {sets.map((s, i) => (
              <Link key={s.slug} href={`/album/${s.slug}`} className={`t${i % 3} ${s.slug === slug ? "on" : ""}`} aria-current={s.slug === slug ? "page" : undefined}>
                {s.label}
              </Link>
            ))}
          </nav>
          {index}
          <div
            className="bd-cover"
            onTouchStart={(e) => {
              swiped.current = false;
              touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
            }}
            onTouchEnd={(e) => {
              if (!touch.current) return;
              const dx = e.changedTouches[0].clientX - touch.current.x;
              const dy = e.changedTouches[0].clientY - touch.current.y;
              touch.current = null;
              if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
              swiped.current = true;
              setTimeout(() => (swiped.current = false), 350);
              go(dx < 0 ? 1 : -1);
            }}
          >
            <div className="bd-sheets">
              <div className="bd-sheet">{pockets(under, !turn)}</div>
              {over !== null ? <div className={`bd-sheet bd-turn ${forward ? "next" : "prev"}`}>{pockets(over, false)}</div> : null}
              {cards.length === 0 && empty ? <p className="bd-empty">{empty}</p> : null}
              <span className="bd-ring r1" />
              <span className="bd-ring r2" />
              <span className="bd-ring r3" />
            </div>
          </div>
        </div>
      </div>
      <div className="bd-pager">
        <button type="button" aria-label="前のページ" disabled={page === 0} onClick={() => go(-1)}>
          ‹
        </button>
        <span aria-live="polite">
          {page + 1} / {last + 1}
          <small>ページ</small>
        </span>
        <button type="button" aria-label="次のページ" disabled={page === last} onClick={() => go(1)}>
          ›
        </button>
        {children}
      </div>
    </>
  );
}
