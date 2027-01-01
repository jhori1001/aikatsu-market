"use client";

import Link from "next/link";
import { useAlbum } from "@/lib/album";
import { yen, num } from "@/lib/format";
import { AlbumImg, AlbumLine } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

const RANK: Record<string, number> = { ER: 3, PR: 2, R: 1 };
const showy = (a: AlbumCard, b: AlbumCard) =>
  Number(b.is_parallel) - Number(a.is_parallel) || (RANK[b.code_suffix ?? ""] ?? 0) - (RANK[a.code_suffix ?? ""] ?? 0) || (b.price ?? 0) - (a.price ?? 0);

/** 1枚でも持っていれば 1% から、全部そろうまでは 99% まで */
const pct = (n: number, all: number) => (n === 0 ? 0 : n === all ? 100 : Math.min(99, Math.max(1, Math.floor((n / all) * 100))));

/** アルバムのトップ: そろった割合・いまの値段の合計・弾ごとの進み具合・もっている中で高いカード */
export function AlbumTop({ cards, sets }: { cards: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const { items, ready } = useAlbum();
  const own = ready ? cards.filter((c) => items[c.official_code]) : [];
  const copies = own.reduce((s, c) => s + items[c.official_code], 0);
  const total = own.reduce((s, c) => s + (c.price ?? 0) * items[c.official_code], 0);
  const p = pct(own.length, cards.length);
  const best = own.filter((c) => c.price).sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, 4);
  const r = 52;
  const len = 2 * Math.PI * r;

  return (
    <>
      <div className="al-sum">
        <div className="al-ring" role="img" aria-label={`${p}%そろった`}>
          <svg viewBox="0 0 118 118" aria-hidden="true">
            <defs>
              <linearGradient id="al-g">
                <stop stopColor="#ff5fa2" />
                <stop offset="1" stopColor="#a78bfa" />
              </linearGradient>
            </defs>
            <circle cx="59" cy="59" r={r} fill="none" stroke="#ffdcea" strokeWidth="11" />
            {p > 0 ? (
              <circle cx="59" cy="59" r={r} fill="none" stroke="url(#al-g)" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(len * p) / 100} ${len}`} transform="rotate(-90 59 59)" />
            ) : null}
          </svg>
          <div>
            <b>{p}%</b>
            <small>そろった</small>
          </div>
        </div>
        <dl>
          <dt>もっているカード</dt>
          <dd>
            <b>{num(own.length)}</b>種類
            <small>
              全{num(cards.length)}種類・合計{num(copies)}枚
            </small>
          </dd>
          <dt>いまの値段の合計</dt>
          <dd>
            <b>{num(total)}</b>円<small>フリマの平均・ショップの参考価格</small>
          </dd>
        </dl>
      </div>

      {ready && own.length === 0 ? (
        <p className="al-hint">下の弾をえらんで「まとめて登録」を押すと、もっているカードをタップするだけで入れられます。</p>
      ) : null}

      <h2 className="section-title">弾ごとのアルバム</h2>
      <div className="al-sets">
        {sets.map((s, i) => {
          const all = cards.filter((c) => c.set === s.slug);
          const has = own.filter((c) => c.set === s.slug);
          // 表紙はもっているカードから。まだ無ければその弾の目立つカード
          const cover = [...(has.length ? has : all)].filter((c) => !c.is_landscape).sort(showy).slice(0, 3);
          return (
            <Link key={s.slug} href={`/album/${s.slug}`} className="al-set">
              <span className={`al-cover c${i % 3} ${has.length ? "" : "none"}`}>
                {cover.map((c) => (
                  <AlbumImg key={c.official_code} card={c} />
                ))}
              </span>
              <span className="al-set-main">
                <b>{s.label}</b>
                <small>
                  {has.length} / {all.length}枚
                </small>
                <span className="al-bar">
                  <i style={{ width: `${(has.length / all.length) * 100}%` }} />
                </span>
              </span>
              <span className="al-set-pct">{pct(has.length, all.length)}%</span>
            </Link>
          );
        })}
      </div>

      {best.length ? (
        <>
          <h2 className="section-title">
            たからもの <small>もっている中で高い順</small>
          </h2>
          <div className="al-best">
            {best.map((c) => (
              <Link key={c.official_code} href={`/cards/${encodeURIComponent(c.official_code)}`}>
                <span>
                  <AlbumImg card={c} />
                </span>
                <b>{yen(c.price)}</b>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      <AlbumLine />
    </>
  );
}
