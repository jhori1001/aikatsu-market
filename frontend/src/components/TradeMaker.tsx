"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useAlbum } from "@/lib/album";
import { drawTrade, tradeText, type TradeItem } from "@/lib/tradeImage";
import { AlbumImg, Stepper } from "@/components/AlbumParts";
import type { AlbumCard } from "@/lib/albumCards";

type Side = "give" | "want";
type Picked = [code: string, count: number][];
type Draft = { give: Picked; want: Picked; tags: string[]; note: string };

const KEY = "aikatsu.trade.v1";
/** 1枚の画像に入れる数（これより多いとカードが小さくて読めない） */
const MAX = 12;
const NOTE = 24;
const TAGS = ["郵送OK", "手渡しOK", "同種優先", "異種OK"];
const NAMES: Record<Side, { kanji: string; title: string }> = {
  give: { kanji: "譲", title: "おゆずりできる" },
  want: { kanji: "求", title: "さがしている" },
};
const RARES = ["ER", "PR", "R", "N"];
const count = (cards: AlbumCard[], idol: string) => cards.filter((c) => c.idol_name === idol).length;
const EMPTY: Draft = { give: [], want: [], tags: [], note: "" };

/** ひらがなでもカタカナでも探せるように */
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60)).replace(/\s/g, "");
/** iPhone・iPad（iPad は Mac と名乗るので、指で触れるかも見る） */
const isApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
const label = (c: AlbumCard) => `${c.name ?? c.official_code}${c.is_parallel ? " パラレル" : ""}`;

function readDraft(known: Map<string, AlbumCard>): Draft {
  try {
    const d = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<Draft> | null;
    if (!d) return EMPTY;
    const list = (v: unknown): Picked =>
      Array.isArray(v) ? v.filter((x) => Array.isArray(x) && known.has(x[0]) && Number.isInteger(x[1]) && x[1] > 0).slice(0, MAX) : [];
    const give = list(d.give);
    return {
      give,
      want: list(d.want).filter(([c]) => !give.some(([g]) => g === c)),
      tags: TAGS.filter((t) => Array.isArray(d.tags) && d.tags.includes(t)),
      note: typeof d.note === "string" ? d.note.slice(0, NOTE) : "",
    };
  } catch {
    return EMPTY;
  }
}

/** カードを選ぶ画面。もっているカードと、ぜんぶのカードを切りかえられる（アルバムに登録していなくても選べる） */
function Picker({ side, cards, sets, own, draft, toggle, close }: {
  side: Side;
  cards: AlbumCard[];
  sets: { slug: string; label: string }[];
  own: Record<string, number>;
  draft: Draft;
  toggle: (code: string) => void;
  close: () => void;
}) {
  const registered = cards.some((c) => own[c.official_code]);
  const [mine, setMine] = useState(registered);
  const [set, setSet] = useState("");
  const [rare, setRare] = useState("");
  const [idol, setIdol] = useState("");
  const [parallel, setParallel] = useState(false);
  const [q, setQ] = useState("");
  const [finding, setFinding] = useState(false);
  const idols = useMemo(() => [...new Set(cards.map((c) => c.idol_name).filter((n): n is string => !!n))].sort((a, b) => count(cards, b) - count(cards, a)), [cards]);
  const order = draft[side].map(([c]) => c);
  const picked = new Set(order);
  const other = new Set(draft[side === "give" ? "want" : "give"].map(([c]) => c));
  const word = plain(q);
  const shown = cards
    .filter((c) => (!mine || (side === "give" ? own[c.official_code] : !own[c.official_code])) && (!set || c.set === set))
    .filter((c) => (!rare || c.code_suffix === rare) && (!idol || c.idol_name === idol) && (!parallel || c.is_parallel))
    .filter((c) => !word || plain(`${c.name ?? ""}${c.idol_name ?? ""}${c.official_code}`).includes(word));
  // ゆずるカードは、だぶっているものを先に
  if (mine && side === "give") shown.sort((a, b) => Number(own[b.official_code] > 1) - Number(own[a.official_code] > 1));
  const full = picked.size >= MAX;
  const filters: { name: string; short: string; value: string; set: (v: string) => void; options: [string, string][] }[] = [
    { name: "弾", short: "弾", value: set, set: setSet, options: sets.map((x) => [x.slug, x.label]) },
    { name: "レアリティ", short: "レア", value: rare, set: setRare, options: RARES.map((r) => [r, r]) },
    { name: "アイドル", short: "アイドル", value: idol, set: setIdol, options: idols.map((n) => [n, n]) },
  ];
  const shut = useRef(close);
  shut.current = close;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    window.addEventListener("keydown", esc);
    // iPhone は overflow: hidden だけだと後ろのページが動くので、その場に留める
    const { style } = document.body;
    const before = style.cssText;
    const at = window.scrollY;
    style.cssText += `;position:fixed;top:${-at}px;left:0;right:0;overflow:hidden`;
    return () => {
      window.removeEventListener("keydown", esc);
      style.cssText = before;
      window.scrollTo({ top: at, behavior: "instant" });
    };
  }, []);

  return (
    <div className="tr-picker-bg" onClick={close}>
      <div className={`tr-picker ${side}`} role="dialog" aria-modal="true" aria-label={`${NAMES[side].title}カードを選ぶ`} onClick={(e) => e.stopPropagation()}>
        <div className="tr-picker-head">
          <h2>
            <b className="tr-kanji">{NAMES[side].kanji}</b>
            {NAMES[side].title}カード
          </h2>
          <button type="button" className="al-close" aria-label="とじる" autoFocus onClick={close}>
            ×
          </button>
          <div className="al-tabs">
            {([[true, side === "give" ? "もっているカード" : "まだのカード"], [false, "ぜんぶのカード"]] as [boolean, string][]).map(([v, t]) => (
              <button key={t} type="button" aria-pressed={mine === v} className={mine === v ? "on" : ""} onClick={() => setMine(v)}>
                {t}
              </button>
            ))}
          </div>
          {finding ? (
            <div className="tr-find">
              <input type="search" value={q} autoFocus enterKeyHint="search" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} placeholder="カード名・アイドル名" aria-label="カード名・アイドル名でさがす" />
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setFinding(false);
                }}
              >
                やめる
              </button>
            </div>
          ) : (
            <div className="tr-find">
              <button type="button" className="tr-glass" aria-label="名前でさがす" onClick={() => setFinding(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="M15.5 15.5 21 21" />
                </svg>
              </button>
              {filters.map((x) => (
                // 見える文字は小さく、上に透明の選択らんを重ねる（文字が小さい選択らんは、iPhone で押すと画面が拡大するため）
                <label key={x.name} className={`tr-sel ${x.value ? "on" : ""}`}>
                  <span>{x.options.find(([v]) => v === x.value)?.[1] ?? x.short}</span>
                  <select value={x.value} onChange={(e) => x.set(e.target.value)} aria-label={x.name}>
                    <option value="">すべて</option>
                    {x.options.map(([v, t]) => (
                      <option key={v} value={v}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button type="button" aria-pressed={parallel} className={parallel ? "on" : ""} onClick={() => setParallel(!parallel)}>
                ★パラレル
              </button>
            </div>
          )}
        </div>
        <div className="tr-picker-list">
          {shown.length ? (
            <div className="tr-grid">
              {shown.map((c) => {
                const on = picked.has(c.official_code);
                const there = other.has(c.official_code);
                const n = own[c.official_code] ?? 0;
                return (
                  <button key={c.official_code} type="button" className={`tr-pick ${on ? "on" : ""}`} aria-pressed={on} aria-label={label(c)} disabled={there || (full && !on)} onClick={() => toggle(c.official_code)}>
                    <span className="tr-art">
                      <AlbumImg card={c} />
                      {on ? <i aria-hidden="true">✓</i> : null}
                      {n > 1 ? <u>×{n}</u> : null}
                      {there ? <em>「{NAMES[side === "give" ? "want" : "give"].kanji}」に<br />入っています</em> : null}
                    </span>
                    <span className="tr-name">
                      {c.is_parallel ? "★" : ""}
                      {c.name ?? c.official_code}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="tr-none">
              {mine && side === "give" && !registered ? "アルバムにはまだカードが入っていません。「ぜんぶのカード」から選べます。" : "あてはまるカードがありません。"}
            </p>
          )}
        </div>
        {picked.size ? (
          <div className="tr-picked" role="group" aria-label="えらんだカード">
            {/* 1段のまま全部見えるように、入りきらない分は少しずつ重ねる */}
            <div style={{ "--gap": `calc((100% - 46px) / ${Math.max(1, picked.size - 1)} - 46px)` } as CSSProperties}>
              {cards
                .filter((c) => picked.has(c.official_code))
                .sort((a, b) => order.indexOf(a.official_code) - order.indexOf(b.official_code))
                .map((c) => (
                  <button key={c.official_code} type="button" aria-label={`${label(c)}を外す`} onClick={() => toggle(c.official_code)}>
                    <AlbumImg card={c} eager />
                    <i aria-hidden="true">×</i>
                  </button>
                ))}
            </div>
          </div>
        ) : null}
        <div className="tr-picker-foot">
          <span>
            {picked.size ? (
              <>
                えらんだ <b>{picked.size}</b> / {MAX}種類
                <small>{full ? "いっぱいです・" : ""}×で外せます</small>
              </>
            ) : (
              "カードをタップして選ぶ"
            )}
          </span>
          <button type="button" className="tr-main" onClick={close}>
            決定
          </button>
        </div>
      </div>
    </div>
  );
}

/** 交換カードを作るページ（2027-01-01〜、ユーザー指示「交換したいカードを表示をすぐ作れるようにしたい 求譲で表示して」「登録してなくてもできるように」） */
export function TradeMaker({ cards, sets }: { cards: AlbumCard[]; sets: { slug: string; label: string }[] }) {
  const { items: own, ready } = useAlbum();
  const known = useMemo(() => new Map(cards.map((c) => [c.official_code, c])), [cards]);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState<Side | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [out, setOut] = useState<{ blob: Blob; url: string; missing: number } | null>(null);
  const [state, setState] = useState<"idle" | "drawing" | "failed">("idle");
  const [notice, setNotice] = useState("");
  const turn = useRef(0);

  useEffect(() => {
    setDraft(readDraft(known));
    setLoaded(true);
  }, [known]);
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
      // 覚えられなくても画像は作れる
    }
  }, [draft, loaded]);

  const lists = useMemo(() => {
    const of = (p: Picked): TradeItem[] => p.map(([code, count]) => ({ card: known.get(code)!, count }));
    return { give: of(draft.give), want: of(draft.want) };
  }, [draft.give, draft.want, known]);
  const foot = [...draft.tags, draft.note.trim()].filter(Boolean).join("・") || "お気軽にリプ・DMください♡";
  const text = tradeText(lists.give, lists.want, foot);
  const some = lists.give.length + lists.want.length > 0;

  // 選び終わったら自動で描きなおす。共有は押した瞬間に画像が要るので、先に作っておく
  useEffect(() => {
    const me = ++turn.current;
    setOut(null);
    if (!some) return setState("idle");
    setState("drawing");
    if (picking) return;
    const t = setTimeout(() => {
      drawTrade(lists.give, lists.want, foot).then(
        ({ blob, missing }) => {
          if (me !== turn.current) return;
          setOut({ blob, url: URL.createObjectURL(blob), missing });
          setState("idle");
        },
        () => me === turn.current && setState("failed"),
      );
    }, 350);
    return () => clearTimeout(t);
  }, [lists, foot, some, picking]);
  useEffect(() => {
    if (out) return () => URL.revokeObjectURL(out.url);
  }, [out]);

  const toggle = (code: string) => {
    if (!picking) return;
    const list = draft[picking];
    // だぶっている分だけをゆずる前提で、手元に1枚残した数から始める
    const first = picking === "give" ? Math.max(1, (own[code] ?? 1) - 1) : 1;
    setDraft({ ...draft, [picking]: list.some(([c]) => c === code) ? list.filter(([c]) => c !== code) : list.length < MAX ? [...list, [code, first]] : list });
  };
  const setCount = (code: string, n: number) => {
    const next = (l: Picked): Picked => (n > 0 ? l.map(([c, v]) => [c, c === code ? n : v]) : l.filter(([c]) => c !== code));
    setDraft({ ...draft, give: next(draft.give), want: next(draft.want) });
    if (n <= 0) setEditing(null);
  };

  const file = () => (out ? new File([out.blob], "koukan.jpg", { type: "image/jpeg" }) : null);
  const download = () => {
    if (!out) return;
    const a = document.createElement("a");
    a.href = out.url;
    a.download = "koukan.jpg";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  /** 共有メニューを出す。使えない端末では false */
  const share = async (withText: boolean): Promise<boolean> => {
    const f = file();
    // パソコンの共有メニューには X が無いことが多いので、スマホ・タブレットだけ
    if (!f || !(isApple() || /Android/.test(navigator.userAgent))) return false;
    const data: ShareData = withText ? { files: [f], text } : { files: [f] };
    if (!navigator.canShare?.(data)) return false;
    try {
      await navigator.share(data);
    } catch (e) {
      return (e as Error).name === "AbortError"; // 自分で閉じたときは何もしない
    }
    return true;
  };
  const save = async () => {
    setNotice("");
    // iPhone はダウンロードだと写真に入らないので、共有メニューの「画像を保存」を使う
    if (isApple() && (await share(false))) return;
    download();
    setNotice("画像を保存しました。");
  };
  const post = async () => {
    setNotice("");
    if (await share(true)) return;
    download();
    const url = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener");
    setNotice("画像を保存しました。Xの投稿画面で、保存した画像を付けてください。");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("文をコピーしました。");
    } catch {
      setNotice("コピーできませんでした。文を長押しして選んでください。");
    }
  };

  const edit = editing ? [...lists.give, ...lists.want].find((i) => i.card.official_code === editing) : undefined;

  return (
    <div className="tr">
      <h1 className="page-title">交換カードを作る</h1>
      <p className="tr-lead">ゆずるカードとほしいカードを選ぶと、Xに載せる画像ができます。</p>

      {(["give", "want"] as Side[]).map((side) => (
        <section key={side} className={`tr-side ${side}`}>
          <h2>
            <b className="tr-kanji">{NAMES[side].kanji}</b>
            {NAMES[side].title}
            <small>
              {draft[side].length} / {MAX}種類
            </small>
          </h2>
          <div className="tr-row">
            {lists[side].map(({ card, count }) => (
              <button key={card.official_code} type="button" className="tr-chosen" aria-label={`${label(card)} ${count}枚 変える`} onClick={() => setEditing(card.official_code)}>
                <span className="tr-art">
                  <AlbumImg card={card} eager />
                  {count > 1 ? <u>×{count}</u> : null}
                </span>
              </button>
            ))}
            <button type="button" className="tr-add" disabled={!ready} aria-label={`${NAMES[side].title}カードを選ぶ`} onClick={() => setPicking(side)}>
              ＋<span>えらぶ</span>
            </button>
          </div>
        </section>
      ))}

      <section className="tr-cond">
        <h2>条件</h2>
        <div className="tr-tags">
          {TAGS.map((t) => {
            const on = draft.tags.includes(t);
            return (
              <button key={t} type="button" aria-pressed={on} className={on ? "on" : ""} onClick={() => setDraft({ ...draft, tags: TAGS.filter((x) => (x === t ? !on : draft.tags.includes(x))) })}>
                {t}
              </button>
            );
          })}
        </div>
        <input type="text" value={draft.note} maxLength={NOTE} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="ひとこと（例: 池袋で手渡しできます）" aria-label="ひとこと" />
      </section>

      <section className="tr-out" aria-live="polite">
        {out ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={out.url} alt="できあがった交換カードの画像" />
        ) : (
          <div className="tr-blank">{state === "failed" ? "画像を作れませんでした。電波のよい所でもう一度おためしください。" : some ? "画像を作っています…" : "カードを選ぶと、ここに画像が出ます"}</div>
        )}
        {out?.missing ? <p className="tr-warn">画像を読み込めなかったカードが{out.missing}枚あります。ページを開きなおすと直ることがあります。</p> : null}
        <button type="button" className="tr-main" disabled={!out} onClick={() => void save()}>
          画像を保存する
        </button>
        <button type="button" className="tr-main x" disabled={!out} onClick={() => void post()}>
          Xに投稿する
        </button>
        {notice ? <p className="tr-notice">{notice}</p> : null}
        {some ? (
          <div className="tr-text">
            <p>{text}</p>
            <button type="button" onClick={() => void copy()}>
              文をコピー
            </button>
          </div>
        ) : null}
      </section>

      {picking ? <Picker side={picking} cards={cards} sets={sets} own={own} draft={draft} toggle={toggle} close={() => setPicking(null)} /> : null}

      {edit ? (
        <div className="al-sheet-bg" onClick={() => setEditing(null)}>
          <div className="al-sheet" role="dialog" aria-modal="true" aria-label={label(edit.card)} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="al-close" aria-label="とじる" autoFocus onClick={() => setEditing(null)}>
              ×
            </button>
            <div className="al-sheet-row">
              <span className="al-sheet-img">
                <AlbumImg card={edit.card} eager />
              </span>
              <div>
                <b>{edit.card.name}</b>
                <small>{[edit.card.is_parallel ? "パラレル" : "", edit.card.code_suffix, edit.card.idol_name].filter(Boolean).join("・")}</small>
              </div>
            </div>
            <div className="al-sheet-own">
              <span>画像にのせる枚数</span>
              <Stepper code={edit.card.official_code} count={edit.count} set={setCount} name={label(edit.card)} />
            </div>
            <button type="button" className="al-sub" onClick={() => setCount(edit.card.official_code, 0)}>
              このカードを外す
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
