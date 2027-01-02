"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MAX_COUNT, useAlbum } from "@/lib/album";
import { mercariSearchUrl, num, searchKeyword, yen } from "@/lib/format";
import { SITE } from "@/lib/site";
import { AlbumBinder } from "@/components/AlbumBinder";
import { ALL, AlbumGroups, AlbumIndex, useGroups, type Filter, type Kind } from "@/components/AlbumIndex";
import { AlbumImg, Stepper } from "@/components/AlbumParts";
import { SORTS, isSort, sortCards, type Sort } from "@/lib/albumSort";
import type { AlbumCard } from "@/lib/albumCards";

type View = "binder" | "all";
const VIEW = "aikatsu.album.view";
const SORT = "aikatsu.album.sort";
const EMPTY: Partial<Record<Kind, string>> = {
  own: "まだ入っていません。「まとめて登録」から入れられます",
  yet: "全部そろっています！",
  dup: "2枚以上もっているカードが、ここにならびます",
};
const no = (c: AlbumCard) => (c.official_code.split("-")[1] ?? "").split("_")[0];

/**
 * 弾ごとのページ: 「バインダー」（めくる）と「全体」（1画面に全部）を切りかえられる。タップで枚数。
 * 「まとめて登録」中は、タップするたびに1枚ずつ足す（「−1枚」に切りかえると1枚ずつへらす）。
 * 2027-01-01、ひとことポスト id 6「まとめて登録する時にも枚数を追加できるようにしてほしい」→ ユーザー「これ採用」。
 * それまでは、タップで 0 ⇔ 1 の出し入れだけだった
 */
export function AlbumSet({ slug, cards, mates, sets }: { slug: string; cards: AlbumCard[]; mates: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const label = sets.find((s) => s.slug === slug)?.label ?? "";
  const { items, ready, set } = useAlbum();
  const [filter, setFilter] = useState<Filter>(ALL);
  const [choosing, setChoosing] = useState<"brand" | "coord" | null>(null);
  const groups = useGroups(cards, mates);
  const [view, setView] = useState<View>("binder");
  const [sort, setSort] = useState<Sort>("no");
  // アイドル順は、番号の若いカードが出てくる順
  const idols = useMemo(() => [...new Set(cards.map((c) => c.idol_name).filter((n): n is string => !!n))], [cards]);
  const [bulk, setBulk] = useState(false);
  // まとめて登録のときの、1回のタップで足す枚数（+1 か −1）
  const [step, setStep] = useState<1 | -1>(1);
  const [open, setOpen] = useState<AlbumCard | null>(null);
  const count = (c: AlbumCard) => (ready ? (items[c.official_code] ?? 0) : 0);
  const group = filter.kind === "brand" || filter.kind === "coord" ? groups[filter.kind].find((g) => g.value === filter.value) : undefined;
  // 枚数と帯は、ブランド・コーデを選んでいるあいだはその中の数にする
  const base = group?.cards ?? cards;
  const own = base.filter((c) => count(c) > 0).length;
  // かぶりも入れた枚数（2027-01-02、ひとことポスト id 10 → ユーザー「実装」）
  const copies = base.reduce((s, c) => s + count(c), 0);
  const least = { own: 1, dup: 2 }[filter.kind as string];
  const picked = least ? cards.filter((c) => count(c) >= least) : filter.kind === "yet" ? cards.filter((c) => count(c) === 0) : base;
  const shown = sortCards(picked, sort, idols);
  const memory = `${filter.kind === "all" ? slug : `${slug}.${filter.kind}.${filter.value ?? ""}`}${sort === "no" ? "" : `.${sort}`}`;

  // カードのページから戻ってきたとき、同じしぼりこみで開く
  const keep = `aikatsu.album.filter.${slug}`;
  useEffect(() => {
    try {
      const f = JSON.parse(window.sessionStorage.getItem(keep) ?? "null") as Filter | null;
      if (f?.kind) setFilter((f.kind === "brand" || f.kind === "coord") && !f.value ? ALL : f);
    } catch {
      // 読めなければ「すべて」
    }
  }, [keep]);
  const sift = (f: Filter) => {
    setFilter(f);
    setChoosing(null);
    try {
      window.sessionStorage.setItem(keep, JSON.stringify(f));
    } catch {
      // 覚えられなくても、しぼりこみはできる
    }
  };
  const byCount = (k: Kind) => k === "own" || k === "yet" || k === "dup";
  const pick = (k: Kind) => {
    if (k === "brand" || k === "coord") return setChoosing(k);
    // 登録中に枚数でしぼると、タップしたカードがその場で消えてしまうので、登録をおわる
    if (byCount(k)) setBulk(false);
    sift({ kind: k });
  };

  // 前に選んだ見かたで開く
  useEffect(() => {
    try {
      if (window.localStorage.getItem(VIEW) === "all") setView("all");
      const s = window.localStorage.getItem(SORT);
      if (isSort(s)) setSort(s);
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
  const arrange = (v: string) => {
    if (!isSort(v)) return;
    setSort(v);
    try {
      window.localStorage.setItem(SORT, v);
      // 並べかえたら、どのしぼりこみも1ページ目から見せる
      for (const k of Object.keys(window.sessionStorage)) if (k.startsWith("aikatsu.album.page.")) window.sessionStorage.removeItem(k);
    } catch {
      // 覚えられなくても並べかえはできる
    }
  };
  const tap = (c: AlbumCard) => (bulk ? set(c.official_code, Math.max(0, Math.min(MAX_COUNT, count(c) + step))) : setOpen(c));

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const bulkButton = (
    <button type="button" className="al-bulk" onClick={() => {
        if (!bulk && byCount(filter.kind)) sift(ALL);
        // 始めるときは、いつも「＋1枚」から
        if (!bulk) setStep(1);
        setBulk(!bulk);
      }}>
      {bulk ? "登録をおわる" : "✓ まとめて登録"}
    </button>
  );

  const index = <AlbumIndex filter={filter} groups={groups} onPick={pick} />;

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
            {group ? <small className="al-of">{group.label}</small> : null}
            <b>{own}</b> / {base.length}種類
            <small className="al-copies">
              全部で<b>{num(copies)}</b>枚
            </small>
          </span>
          <span className="al-bar">
            <i style={{ width: `${(own / base.length) * 100}%` }} />
          </span>
        </div>
      </div>

      <div className="al-tools">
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
        <label className={`al-sort ${sort === "no" ? "" : "on"}`}>
          <span aria-hidden="true">{SORTS.find(([k]) => k === sort)?.[1]}</span>
          <select aria-label="並べかえ" value={sort} onChange={(e) => arrange(e.target.value)}>
            {SORTS.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      {bulk ? (
        <div className="al-hint al-steps">
          <div className="al-steps-sw" role="group" aria-label="タップしたときの枚数">
            {(
              [
                [1, "＋1枚"],
                [-1, "−1枚"],
              ] as [1 | -1, string][]
            ).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={step === k} className={step === k ? "on" : ""} onClick={() => setStep(k)}>
                {t}
              </button>
            ))}
          </div>
          <p>
            {step === 1
              ? "もっているカードをタップしてください。タップするたびに1枚ずつふえます。"
              : "へらしたいカードをタップしてください。タップするたびに1枚ずつへり、0枚で外れます。"}
          </p>
        </div>
      ) : null}

      {view === "all" ? index : null}
      {view === "binder" ? (
        <AlbumBinder key={memory} slug={slug} memory={memory} index={index} empty={EMPTY[filter.kind]} cards={shown} sets={sets} bulk={bulk} count={count} onTap={tap}>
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
        <div className="empty">{EMPTY[filter.kind]}</div>
      )}

      {view === "all" ? <div className="al-fab">{bulkButton}</div> : null}

      {choosing ? <AlbumGroups kind={choosing} groups={groups[choosing]} value={filter.kind === choosing ? filter.value : undefined} count={count} onPick={(value) => sift({ kind: choosing, value })} onClose={() => setChoosing(null)} /> : null}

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
            <a
              className="al-mercari"
              href={mercariSearchUrl(searchKeyword(open), SITE.mercariAffiliateId)}
              target="_blank"
              rel={SITE.mercariAffiliateId ? "sponsored nofollow noreferrer" : "noreferrer"}
            >
              メルカリで探す
            </a>
            <Link href={`/cards/${encodeURIComponent(open.official_code)}`} className="al-sub">
              カードのページを見る
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
