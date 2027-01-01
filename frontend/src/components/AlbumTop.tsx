"use client";

import Link from "next/link";
import { useAlbum } from "@/lib/album";
import { num } from "@/lib/format";
import { AlbumImg, AlbumLine } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

const RANK: Record<string, number> = { ER: 3, PR: 2, R: 1 };
const showy = (a: AlbumCard, b: AlbumCard) =>
  Number(b.is_parallel) - Number(a.is_parallel) || (RANK[b.code_suffix ?? ""] ?? 0) - (RANK[a.code_suffix ?? ""] ?? 0) || (b.price ?? 0) - (a.price ?? 0);

/** 1枚でも持っていれば 1% から、全部そろうまでは 99% まで */
const pct = (n: number, all: number) => (n === 0 ? 0 : n === all ? 100 : Math.min(99, Math.max(1, Math.floor((n / all) * 100))));

/** 「たからもの」に出す枚数と、棚1段に立てるバインダーの数 */
const TREASURES = 4;
const PER_SHELF = 3;

/**
 * アルバムのトップ「本棚」（2027-01-01〜、ユーザー「本棚いいな パーセンテージ表示も欲しいな」。その前はクローゼット）。
 * 上に総資産とそろった割合、棚に弾ごとのバインダー（押すと開く）、下にもっている中で高いカード。弾が増えたら棚の段が増える
 */
export function AlbumTop({ cards, sets }: { cards: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const { items, ready } = useAlbum();
  const own = ready ? cards.filter((c) => items[c.official_code]) : [];
  const copies = own.reduce((s, c) => s + items[c.official_code], 0);
  const total = own.reduce((s, c) => s + (c.price ?? 0) * items[c.official_code], 0);
  const best = [...own].sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, TREASURES);
  const done = pct(own.length, cards.length);
  const digits = num(total);
  const shelves = Array.from({ length: Math.ceil(sets.length / PER_SHELF) }, (_, i) => sets.slice(i * PER_SHELF, (i + 1) * PER_SHELF));

  return (
    <div className="bs">
      <AlbumLine />

      <section className="bs-sum" aria-label="わたしのコレクション">
        <div className="bs-total">
          <span>わたしの総資産</span>
          <strong className={digits.length > 8 ? "long" : undefined}>
            {digits}
            <i>円</i>
          </strong>
        </div>
        <div className="bs-done">
          <strong>
            {done}
            <i>%そろった</i>
          </strong>
          <span>
            <b>{num(own.length)}</b> / {num(cards.length)}種類・{num(copies)}枚
          </span>
        </div>
        <span className="bs-bar" aria-hidden="true">
          <i style={{ width: `${done}%` }} />
        </span>
      </section>

      <section aria-label="弾ごとのバインダー">
        {shelves.map((row) => (
          <div key={row[0].slug} className="bs-shelf">
            {row.map((s) => {
              const all = cards.filter((c) => c.set === s.slug);
              const has = own.filter((c) => c.set === s.slug);
              // 表紙はもっているカードから。まだ無ければその弾の目立つカードをうすく
              const face = [...(has.length ? has : all)].filter((c) => !c.is_landscape).sort(showy)[0] ?? (has[0] || all[0]);
              const p = pct(has.length, all.length);
              return (
                <Link key={s.slug} href={`/album/${s.slug}`} className={`bs-book ${has.length ? "" : "none"}`} aria-label={`${s.label} ${p}% ${has.length} / ${all.length}枚 バインダーを開く`}>
                  <span className="bs-face">
                    <AlbumImg card={face} eager />
                  </span>
                  <b>{s.label}</b>
                  <strong>
                    {p}
                    <i>%</i>
                  </strong>
                  <span className="bs-bar">
                    <i style={{ width: `${p}%` }} />
                  </span>
                  <small>
                    {has.length} / {all.length}
                  </small>
                </Link>
              );
            })}
          </div>
        ))}
      </section>

      {ready && own.length === 0 ? <p className="bs-hint">バインダーを開いて「まとめて登録」を押すと、もっているカードをタップするだけで入れられます。</p> : null}

      {best.length ? (
        <section className="bs-best">
          <h2>たからもの</h2>
          <div>
            {best.map((c) => (
              <Link key={c.official_code} href={`/cards/${encodeURIComponent(c.official_code)}`} className={c.is_landscape ? "wide" : undefined}>
                <AlbumImg card={c} />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <Link href="/album/trade" className="bs-trade">
        <span aria-hidden="true">
          <b>譲</b>
          <b>求</b>
        </span>
        <span>
          交換カードを作る
          <small>Xに載せる画像がすぐできます</small>
        </span>
        <i aria-hidden="true">›</i>
      </Link>
      <p className="bs-note">※ 総資産は、フリマで販売中の出品の平均（無いカードはショップの参考価格）×枚数の合計です。</p>
    </div>
  );
}
