"use client";

import Link from "next/link";
import { useAlbum } from "@/lib/album";
import { num, yen } from "@/lib/format";
import { AlbumImg, AlbumLine } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

const RANK: Record<string, number> = { ER: 3, PR: 2, R: 1 };
const showy = (a: AlbumCard, b: AlbumCard) =>
  Number(b.is_parallel) - Number(a.is_parallel) || (RANK[b.code_suffix ?? ""] ?? 0) - (RANK[a.code_suffix ?? ""] ?? 0) || (b.price ?? 0) - (a.price ?? 0);

/** 1枚でも持っていれば 1% から、全部そろうまでは 99% まで */
const pct = (n: number, all: number) => (n === 0 ? 0 : n === all ? 100 : Math.min(99, Math.max(1, Math.floor((n / all) * 100))));

/** ハンガーにかける枚数 */
const HANG = 4;

const Bow = () => (
  <svg className="cl-bow" viewBox="0 0 120 70" aria-hidden="true">
    <path d="M60 34C44 6 12 0 7 11c-5 12-3 36 2 45 6 9 36 2 51-22z" fill="#ff8fbf" />
    <path d="M60 34C76 6 108 0 113 11c5 12 3 36-2 45-6 9-36 2-51-22z" fill="#ff8fbf" />
    <path d="M60 34C44 22 26 18 14 22M60 34C46 40 30 46 16 46M60 34C76 22 94 18 106 22M60 34C74 40 90 46 104 46" stroke="#ee4a8c" strokeWidth="3" fill="none" strokeLinecap="round" />
    <rect x="48" y="21" width="24" height="27" rx="10" fill="#ee4a8c" />
    <ellipse cx="55" cy="29" rx="4" ry="6" fill="#fff" opacity=".45" />
  </svg>
);

const Hanger = () => (
  <svg className="cl-hook" viewBox="0 0 100 46" aria-hidden="true">
    <path d="M50 22V15c9-2 9-13 0-13-5 0-7 3-7 6" fill="none" stroke="#e7a93c" strokeWidth="3.6" strokeLinecap="round" />
    <path d="M50 21L95 43H5z" fill="none" stroke="#ff8fbf" strokeWidth="5" strokeLinejoin="round" />
  </svg>
);

/**
 * アルバムのトップ「クローゼット」（2027-01-01〜、サンプルから「Bで実装して」。「総資産の合計はマストで欲しい」）。
 * 鏡に総資産、ハンガーにもっている中で高いカード、引き出しを押すとその弾のバインダーが開く
 */
export function AlbumTop({ cards, sets }: { cards: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const { items, ready } = useAlbum();
  const own = ready ? cards.filter((c) => items[c.official_code]) : [];
  const copies = own.reduce((s, c) => s + items[c.official_code], 0);
  const total = own.reduce((s, c) => s + (c.price ?? 0) * items[c.official_code], 0);
  const best = [...own].sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, HANG);
  const digits = num(total);

  return (
    <>
      <AlbumLine />

      <section className="cl" aria-label="わたしのクローゼット">
        <div className="cl-mirror">
          <Bow />
          <span className="cl-label">わたしの総資産</span>
          <strong className={digits.length > 9 ? "long" : undefined}>
            {digits}
            <i>円</i>
          </strong>
          <span className="cl-count">
            <b>{num(own.length)}</b>種類・{num(copies)}枚・{pct(own.length, cards.length)}%そろった
          </span>
        </div>

        <div className="cl-rail">
          {best.map((c) => (
            <Link key={c.official_code} href={`/cards/${encodeURIComponent(c.official_code)}`} className={`cl-hang ${c.is_landscape ? "wide" : ""}`}>
              <Hanger />
              <span className="cl-card">
                <AlbumImg card={c} />
              </span>
              <span className="cl-tag">{c.price ? yen(c.price) : "—"}</span>
            </Link>
          ))}
          {Array.from({ length: HANG - best.length }, (_, i) => (
            <span key={`e${i}`} className="cl-hang vacant" aria-hidden="true">
              <Hanger />
              <span className="cl-card">♡</span>
            </span>
          ))}
        </div>

        <div className="cl-drawers">
          {ready && own.length === 0 ? <p>引き出しを開けて「まとめて登録」を押すと、もっているカードをタップするだけで入れられます。</p> : null}
          {sets.map((s) => {
            const all = cards.filter((c) => c.set === s.slug);
            const has = own.filter((c) => c.set === s.slug);
            // 引き出しの絵はもっているカードから。まだ無ければその弾の目立つカードをうすく
            const face = [...(has.length ? has : all)].filter((c) => !c.is_landscape).sort(showy)[0] ?? (has[0] || all[0]);
            return (
              <Link key={s.slug} href={`/album/${s.slug}`} className={`cl-drawer ${has.length ? "" : "none"}`} aria-label={`${s.label} ${has.length} / ${all.length}枚 バインダーを開く`}>
                <span className="cl-face">
                  <AlbumImg card={face} />
                </span>
                <b>{s.label}</b>
                <span className="cl-bar">
                  <small>
                    <em>{has.length}</em> / {all.length}枚
                  </small>
                  <span>
                    <i style={{ width: `${(has.length / all.length) * 100}%` }} />
                  </span>
                </span>
                <span className="cl-knob" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>
      <p className="cl-note">※ 総資産は、フリマで販売中の出品の平均（無いカードはショップの参考価格）×枚数の合計です。</p>
    </>
  );
}
