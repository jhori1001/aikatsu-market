import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import tl from "./intro-timeline.json";
import { fontFamily } from "./common";

/*
 * サイト紹介（縦型 1080×1920、約40秒）。2026-12-23〜（ユーザー指示「サイトの紹介動画を1分で作成して欲しい」）。
 * 1枚のカード（スノープリンセス★）を、検索 → 平均 → グラフ → 出品 → ランキング → マイリスト と追いかける。
 * 同じ日にテンポを上げ、出だしを「金額を見るならココ」に、コラムの場面を外した（ユーザー指示）。
 * 場面の動きは元の長さ（VDUR）で書いてあり、声の長さに合わせて早回しする（toReal・toVirtual）。
 * スマホは title から mylist まで1台のまま動かし、画面だけ切り替える（場面ごとに切らない）。
 * 画面は本物のサイトを3倍で撮った写真（public/shots/intro、リポジトリには入れない）。数字は撮った日のサイトのもの。
 * 背景の色はアイカツのタイプの色。次の色は、押した場所から丸く広がる。
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

export type Key = "hook" | "title" | "search" | "price" | "graph" | "list" | "rank" | "mylist" | "end";
/** 動きを書いたときの場面の長さ。書いていない場面は実際の長さのまま */
const VDUR: Partial<Record<Key, number>> = { search: 190, price: 140, graph: 160, list: 170, rank: 190, mylist: 124 };
type Scene = { key: Key; from: number; dur: number; cues: number[]; real: number; realDur: number };
export const SCENES: Scene[] = [];
for (const s of tl.scenes) {
  const prev = SCENES[SCENES.length - 1];
  const key = s.key as Key;
  SCENES.push({ key, from: prev ? prev.from + prev.dur : 0, dur: VDUR[key] ?? s.dur, cues: s.cues, real: s.from, realDur: s.dur });
}
export const T = Object.fromEntries(SCENES.map((s) => [s.key, s])) as Record<Key, Scene>;
/** 動きのフレーム。Freeze は動画の長さをこえるフレームで止まるので使わない */
export const VF = React.createContext(0);
export const useVF = () => React.useContext(VF);
/** 実際のフレーム → 動きのフレーム、その逆（効果音の位置に使う） */
export const toVirtual = (f: number) => { const s = [...SCENES].reverse().find((x) => f >= x.real) ?? SCENES[0]; return s.from + ((f - s.real) * s.dur) / s.realDur; };
export const toReal = (v: number) => { const s = [...SCENES].reverse().find((x) => v >= x.from) ?? SCENES[0]; return Math.max(0, Math.round(s.real + ((v - s.from) * s.realDur) / s.dur)); };
export const INTRO_FRAMES = tl.frames;

// 撮った日（2026-12-25）のサイトの数字。撮り直したらここも直す
const SNOW = { avg: 53140, diff: -7880, count: 13 };
const SERIES: [string, number][] = [["12/17", 64760], ["12/18", 69870], ["12/19", 63210], ["12/20", 60330], ["12/21", 62090], ["12/22", 63040], ["12/23", 59490], ["12/24", 61020], ["12/25", 53140]];
export const TOP3 = [
  { code: "E2-18_ER_p1", name: "エンジェルアリス", price: 34730, rank: 3 },
  { code: "E1-30_ER_p1", name: "オデットスワン", price: 53510, rank: 1 },
  { code: "E2-40_ER_p1", name: "スノープリンセス", price: 53140, rank: 2 },
];

export const INK = "#3a2233";
export const HOT = "#ff4f9a";
export const CUTE = "#ffc2dc";
const COOL = "#a9e2fb";
export const SEXY = "#cfc0ff";
export const POP = "#ffe06b";
export const PALE = "#fff0f7";
export const BG: Record<Key, string> = { hook: HOT, title: PALE, search: SEXY, price: POP, graph: COOL, list: CUTE, rank: POP, mylist: HOT, end: PALE };
export const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;
export const card = (c: string) => staticFile(`cards/${c}.webp`);
const shot = (n: string) => staticFile(`shots/intro/${n}.jpg`);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const io = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
export const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;

// ---------------------------------------------------------------- スマホの寸法（css px → 動画の px は ×K）
const PW = 740, BZ = 20, K = (PW - BZ * 2) / 390, PX = (1080 - PW) / 2, PY = 480, HEAD = 99;
/** スマホの画面の中の位置（css px、スクロール後）→ 動画の位置 */
export const at = (x: number, y: number) => ({ x: PX + BZ + x * K, y: PY + BZ + y * K });

/** 押す場所と時刻（全体のフレーム） */
export const TAPS = {
  field: { f: T.search.from + 14, x: 150, y: 69 },
  snow: { f: T.price.from - 8, x: 71, y: 395 },
  mercari: { f: T.list.from + 78, x: 280, y: 0 },
  heart: { f: T.mylist.from + 26, x: 354, y: 207 },
};

/** スマホに出す画面: いつから・どの写真・スクロールの動き [フレーム, 位置] */
const PAGES: { from: number; img: string; sc: [number, number][] }[] = [
  { from: 0, img: "home", sc: [[T.title.from + 62, 0], [T.title.from + 120, 150], [T.search.from - 14, 150], [T.search.from + 4, 0]] },
  { from: T.search.from + 58, img: "search", sc: [[T.search.from + 84, 0], [T.search.from + 136, 765]] },
  { from: TAPS.snow.f + 5, img: "card", sc: [[T.price.from + 6, 0], [T.price.from + 30, 170], [T.graph.from - 6, 170], [T.graph.from + 20, 560], [T.list.from - 4, 560], [T.list.from + 26, 1720], [T.list.from + 60, 1720]] },
  { from: T.rank.from + 2, img: "ranking", sc: [[T.rank.from + 14, 0], [T.rank.from + 74, 1500]] },
  { from: T.mylist.from + 2, img: "card", sc: [[0, 100]] },
  { from: TAPS.heart.f, img: "card-hearted", sc: [[0, 100]] },
  { from: TAPS.heart.f + 34, img: "mylist", sc: [[0, 0]] },
];
const scrollAt = (sc: [number, number][], f: number) => {
  if (f <= sc[0][0]) return sc[0][1];
  for (let i = 1; i < sc.length; i++) if (f <= sc[i][0]) return sc[i - 1][1] + (sc[i][1] - sc[i - 1][1]) * io((f - sc[i - 1][0]) / (sc[i][0] - sc[i - 1][0]));
  return sc[sc.length - 1][1];
};

const Screen: React.FC<{ p: (typeof PAGES)[number]; f: number; first?: boolean }> = ({ p, f, first }) => {
  const a = first ? 1 : out((f - p.from) / 9);
  const w = 390 * K;
  return (
    <AbsoluteFill style={{ opacity: a, transform: `translateY(${(1 - a) * 60}px)`, background: PALE, overflow: "hidden" }}>
      <Img src={shot(p.img)} style={{ position: "absolute", left: 0, top: -scrollAt(p.sc, f) * K, width: w }} />
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: HEAD * K, overflow: "hidden" }}>
        <Img src={shot(p.img)} style={{ width: w }} />
      </div>
    </AbsoluteFill>
  );
};

export const Phone: React.FC = () => {
  const f = useVF();
  const { fps } = useVideoConfig();
  const up = spring({ frame: f - T.title.from - 28, fps, config: { damping: 16, stiffness: 80 } });
  const leave = io((f - T.end.from + 6) / 18);
  // 切り出しを前に出しているあいだ、スマホは少し下がって暗くなる
  const back = Math.max(...([["price", 26], ["graph", 22], ["list", 34], ["rank", 78]] as [Key, number][]).map(([k, d]) =>
    interpolate(f, [T[k].from + d, T[k].from + d + 10, T[k].from + T[k].dur - 8, T[k].from + T[k].dur], [0, 1, 1, 0], clamp)));
  const cur = PAGES.filter((p) => f >= p.from).slice(-2);
  const typed = "スミレ".slice(0, Math.max(0, Math.floor((f - TAPS.field.f - 10) / 7)));
  const inField = f >= TAPS.field.f && f < PAGES[1].from + 9;
  return (
    <div style={{ position: "absolute", left: PX, top: PY, width: PW, height: PW * 2.1, borderRadius: 86, background: INK, padding: BZ, transform: `translateY(${(1 - up) * 1600 + leave * 1700 + back * 14}px) rotate(${(1 - up) * 8 + leave * 6}deg) scale(${1 - back * 0.03})`, boxShadow: `0 40px 0 -14px rgba(58,34,51,0.16)` }}>
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 68, overflow: "hidden", background: PALE }}>
        {cur.map((p, i) => <Screen key={p.from} p={p} f={f} first={i === 0 && cur.length > 1 ? true : p.from === 0} />)}
        {inField ? (
          <div style={{ position: "absolute", left: 20 * K, top: 52 * K, width: 348 * K, height: 34 * K, borderRadius: 40, background: "#fff", boxShadow: `0 0 0 5px ${HOT}`, display: "flex", alignItems: "center", paddingLeft: 18 * K, fontFamily, fontWeight: 900, fontSize: 17 * K, color: INK }}>
            {typed}
            <span style={{ width: 4, height: 20 * K, marginLeft: 4, background: HOT, opacity: Math.floor(f / 8) % 2 }} />
          </div>
        ) : null}
        <AbsoluteFill style={{ background: INK, opacity: back * 0.42 }} />
      </div>
    </div>
  );
};

/** 押したしるし（輪が広がる） */
export const Tap: React.FC<{ f0: number; x: number; y: number }> = ({ f0, x, y }) => {
  const f = useVF() - f0;
  if (f < -12 || f > 20) return null;
  const press = interpolate(f, [-12, -3, 0, 5], [0, 1, 0.78, 1], clamp);
  const ring = out(f / 18);
  return (
    <>
      {f >= 0 ? <div style={{ position: "absolute", left: x - 90, top: y - 90, width: 180, height: 180, borderRadius: 90, border: `${14 * (1 - ring)}px solid ${HOT}`, transform: `scale(${0.3 + ring * 1.1})` }} /> : null}
      <div style={{ position: "absolute", left: x - 38, top: y - 38, width: 76, height: 76, borderRadius: 38, background: "rgba(255,79,154,0.55)", border: "6px solid #fff", transform: `scale(${press})`, opacity: interpolate(f, [-12, -6, 10, 18], [0, 1, 1, 0], clamp) }} />
    </>
  );
};

/** 見出し。行ごとに下からせり上がる。hl は後ろに敷くマーカーの色 */
const Head: React.FC<{ k: Key; lines: { t: string; hl?: string; size?: number }[]; color?: string; top?: number; delay?: number }> = ({ k, lines, color = INK, top = 176, delay = 4 }) => {
  const f = useVF() - T[k].from;
  const len = T[k].dur;
  const bye = k === "end" ? 0 : io((f - len + 9) / 9);
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, opacity: 1 - bye, transform: `translateY(${-bye * 40}px)` }}>
      {lines.map((l, i) => {
        const p = out((f - delay - i * 6) / 14);
        const m = out((f - delay - 16 - i * 6) / 14);
        const size = l.size ?? 100;
        return (
          <div key={i} style={{ overflow: "hidden", padding: "4px 24px 10px" }}>
            <div style={{ position: "relative", fontFamily, fontWeight: 900, fontSize: size, lineHeight: 1.18, color, whiteSpace: "nowrap", transform: `translateY(${(1 - p) * 115}%)` }}>
              {l.hl ? <div style={{ position: "absolute", left: -14, right: -14, bottom: size * 0.06, height: size * 0.36, background: l.hl, borderRadius: 10, transform: `scaleX(${m})`, transformOrigin: "0 50%" }} /> : null}
              <span style={{ position: "relative" }}>{l.t}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** 画面から前に飛び出す切り出し。from は飛び出す元（動画の px） */
const PopOut: React.FC<{ k: Key; delay: number; from: { x: number; y: number }; top: number; width: number; children: React.ReactNode; rot?: number }> = ({ k, delay, from, top, width, children, rot = 0 }) => {
  const f = useVF() - T[k].from;
  const { fps } = useVideoConfig();
  if (f < delay) return null;
  const s = spring({ frame: f - delay, fps, config: { damping: 13, stiffness: 120 } });
  const bye = io((f - T[k].dur + 9) / 9);
  return (
    <div style={{ position: "absolute", left: 540 - width / 2, top, width, opacity: Math.min(1, s * 3) * (1 - bye), transform: `translate(${(1 - s) * (from.x - 540)}px, ${(1 - s) * (from.y - top - 200) + bye * 60}px) scale(${0.3 + 0.7 * s}) rotate(${rot * s}deg)` }}>
      {children}
    </div>
  );
};
const Sheet: React.FC<{ children: React.ReactNode; pad?: string }> = ({ children, pad = "44px 52px" }) => (
  <div style={{ background: "#fff", borderRadius: 52, padding: pad, border: `8px solid ${INK}`, boxShadow: `0 18px 0 ${INK}`, fontFamily, color: INK }}>{children}</div>
);

// ---------------------------------------------------------------- 背景（水玉。次の色が丸く広がる）
export const ORIGIN: Partial<Record<Key, [number, number]>> = {
  title: [540, 900], search: [at(150, 69).x, at(150, 69).y], price: [at(71, 395).x, at(71, 395).y], mylist: [at(354, 207).x, at(354, 207).y], end: [540, 1000],
};
export const Dots: React.FC<{ c: string; o: number }> = ({ c, o }) => {
  const f = useVF();
  return <AbsoluteFill style={{ inset: -80, width: 1240, height: 2080, opacity: o, backgroundImage: `radial-gradient(${c} 11px, transparent 12px), radial-gradient(${c} 11px, transparent 12px)`, backgroundSize: "88px 88px", backgroundPosition: `${f * 0.35}px ${f * 0.35}px, ${44 + f * 0.35}px ${44 + f * 0.35}px` }} />;
};
const Bg: React.FC = () => {
  const f = useVF();
  return (
    <>
      {SCENES.map((s) => {
        const k = s.key;
        if (f < s.from - 5 || f > s.from + s.dur + 24) return null;
        const [x, y] = ORIGIN[k] ?? [540, 1100];
        const r = k === "hook" ? 2600 : io((f - s.from + 5) / 22) * 2300;
        return (
          <AbsoluteFill key={k} style={{ background: BG[k], clipPath: `circle(${r}px at ${x}px ${y}px)` }}>
            <Dots c="#ffffff" o={BG[k] === PALE ? 0 : BG[k] === HOT ? 0.16 : 0.38} />
            {BG[k] === PALE ? <Dots c={CUTE} o={0.4} /> : null}
          </AbsoluteFill>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- 場面
export const KOKO = T.hook.cues[3]; // 声が「ココ！」と言うところ
const FAN = [
  { ...TOP3[2], x: 205, y: 740, w: 360, r: -7, d: 4 },
  { ...TOP3[0], x: 875, y: 740, w: 360, r: 7, d: 9 },
  { ...TOP3[1], x: 540, y: 640, w: 450, r: -2, d: 14 },
];
const Hook: React.FC = () => {
  const f = useVF();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f - KOKO, fps, config: { damping: 9, stiffness: 190 } });
  const hit = f >= KOKO ? Math.max(0, 1 - (f - KOKO) / 9) : 0;
  return (
    <AbsoluteFill style={{ opacity: 1 - io((f - T.hook.dur + 5) / 8) }}>
      <Head k="hook" color="#fff" delay={-8} lines={[{ t: "アイカツカードの", size: 112 }, { t: "金額を見るなら", size: 132 }]} />
      <AbsoluteFill style={{ transform: `translate(${Math.sin(f * 2.4) * hit * 16}px, ${Math.cos(f * 3.1) * hit * 12}px)` }}>
        {FAN.map((c, i) => {
          const inn = spring({ frame: f + 5 - i * 2, fps, config: { damping: 14, stiffness: 150 } });
          const s = spring({ frame: f - c.d, fps, config: { damping: 10, stiffness: 190 } });
          const n = c.price * out((f - c.d) / 22);
          return (
            <div key={c.code} style={{ position: "absolute", left: c.x - c.w / 2, top: c.y, width: c.w, transform: `translateY(${(1 - inn) * 900}px) rotate(${c.r + Math.sin(f / 16 + i) * 1.4}deg)` }}>
              <Img src={card(c.code)} style={{ width: "100%", display: "block", borderRadius: 28, border: "11px solid #fff", boxSizing: "border-box", boxShadow: "0 22px 0 rgba(58,34,51,0.22)" }} />
              <div style={{ position: "absolute", left: `${[39, 61, 50][i]}%`, bottom: -50, transform: `translateX(-50%) scale(${s})` }}>
                <span style={{ display: "inline-block", fontFamily, fontWeight: 900, fontSize: i === 2 ? 92 : 54, color: INK, background: i === 2 ? POP : "#fff", borderRadius: 26, padding: i === 2 ? "4px 26px 12px" : "4px 16px 10px", border: `7px solid ${INK}`, boxShadow: `0 12px 0 ${INK}`, whiteSpace: "nowrap" }}>{yen(f > c.d + 20 ? c.price : Math.round(n / 10) * 10)}</span>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
      {f >= KOKO ? (
        <div style={{ position: "absolute", left: 90, right: 90, top: 730, height: 420, display: "flex", alignItems: "center", justifyContent: "center", background: INK, borderRadius: 70, border: "14px solid #fff", boxSizing: "border-box", transform: `scale(${2.2 - 1.2 * k}) rotate(${-6 * k}deg)`, opacity: Math.min(1, (f - KOKO + 1) / 3), fontFamily, fontWeight: 900, fontSize: 290, lineHeight: 1, color: POP, paddingBottom: 26, whiteSpace: "nowrap" }}>ココ！</div>
      ) : null}
    </AbsoluteFill>
  );
};

export const Price: React.FC = () => {
  const f = useVF() - T.price.from;
  const n = SNOW.avg * out((f - 34) / 26);
  const o = (d: number) => out((f - d) / 10);
  return (
    <PopOut k="price" delay={26} from={at(267, 390)} top={760} width={900} rot={-2}>
      <Sheet>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 900, fontSize: 46 }}>
          <span>販売中の平均</span>
          <span style={{ fontSize: 38, background: SEXY, borderRadius: 99, padding: "6px 28px 10px", opacity: o(74) }}>出品 {SNOW.count}件</span>
        </div>
        <div style={{ fontWeight: 900, fontSize: 176, lineHeight: 1.15, color: HOT, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>{yen(Math.round(n / 10) * 10)}</div>
        <div style={{ fontWeight: 900, fontSize: 52, opacity: o(62) }}>前日比 <span style={{ color: SNOW.diff < 0 ? "#3f7fd6" : HOT }}>{SNOW.diff < 0 ? "−" : "+"}{yen(Math.abs(SNOW.diff))}</span></div>
      </Sheet>
    </PopOut>
  );
};

export const Graph: React.FC = () => {
  const f = useVF() - T.graph.from;
  const W = 860, H = 470, lo = 51500, hi = 71500;
  const X = (i: number) => 60 + (i * (W - 120)) / (SERIES.length - 1);
  const Y = (v: number) => H - 70 - ((v - lo) / (hi - lo)) * (H - 150);
  const pr = io((f - 34) / 52);
  const d = SERIES.map(([, v], i) => `${i ? "L" : "M"}${X(i)} ${Y(v)}`).join(" ");
  const label = (i: number, t: string, c: string, dy: number, when: number, anchor: "middle" | "end" = "middle") => (
    <g opacity={out((f - when) / 8)}>
      <text x={X(i) + (anchor === "end" ? -34 : 0)} y={Y(SERIES[i][1]) + dy} textAnchor={anchor} fontFamily={fontFamily} fontWeight={900} fontSize={44} fill={c} stroke="#fff" strokeWidth={12} paintOrder="stroke">{t}</text>
    </g>
  );
  return (
    <PopOut k="graph" delay={22} from={at(195, 330)} top={720} width={960} rot={1.5}>
      <Sheet pad="34px 42px 26px">
        <div style={{ fontWeight: 900, fontSize: 42 }}>スノープリンセス★ の値動き</div>
        <svg width={W} height={H} style={{ display: "block", overflow: "visible" }}>
          {[0, 1, 2, 3].map((i) => <line key={i} x1={20} x2={W - 20} y1={80 + i * 106} y2={80 + i * 106} stroke="#f7d9e6" strokeWidth={4} />)}
          <path d={d} fill="none" stroke={HOT} strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pr} />
          {SERIES.map(([day, v], i) => (
            <g key={day}>
              <circle cx={X(i)} cy={Y(v)} r={15 * out((pr * (SERIES.length - 1) - i + 0.3) * 3)} fill="#fff" stroke={HOT} strokeWidth={9} />
              <text x={X(i)} y={H - 8} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={28} fill="#8a6b7c">{day}</text>
            </g>
          ))}
          {label(1, yen(69870), INK, -34, 46)}
          {label(8, yen(53140), HOT, 18, 86, "end")}
        </svg>
      </Sheet>
    </PopOut>
  );
};

/** 出品の表。写真から4行だけ切り出して大きく見せる */
const ROW = { x: 15, y: 1929, w: 360, h: 164 };
export const List: React.FC = () => {
  const f = useVF() - T.list.from;
  const s = 984 / ROW.w;
  const go = out((f - 80) / 12);
  return (
    <>
      <PopOut k="list" delay={34} from={at(195, 290)} top={690} width={1000}>
        <div style={{ border: `8px solid ${INK}`, borderRadius: 40, overflow: "hidden", boxShadow: `0 18px 0 ${INK}`, height: ROW.h * s + 16, position: "relative", background: "#fff" }}>
          <Img src={shot("card")} style={{ position: "absolute", width: 390 * s, left: -ROW.x * s, top: -ROW.y * s }} />
        </div>
        <div style={{ display: "flex", gap: 28, marginTop: 62, opacity: go, transform: `translateY(${(1 - go) * 40}px)` }}>
          {[["メルカリで探す", "#d32f2f"], ["フリマで探す", HOT]].map(([t, c]) => (
            <div key={t} style={{ flex: 1, textAlign: "center", fontFamily, fontWeight: 900, fontSize: 56, color: "#fff", background: c, borderRadius: 99, padding: "26px 0 32px", border: `8px solid ${INK}`, boxShadow: `0 12px 0 ${INK}` }}>{t}</div>
          ))}
        </div>
      </PopOut>
      <Tap f0={TAPS.mercari.f} x={40 + 8 + (280 - ROW.x) * s} y={690 + 8 + 21 * s} />
    </>
  );
};

export const Rank: React.FC = () => {
  const f = useVF() - T.rank.from;
  const { fps } = useVideoConfig();
  const bye = io((f - T.rank.dur + 9) / 9);
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      {TOP3.map((c, i) => {
        const d = 80 + (3 - c.rank) * 12;
        if (f < d) return null;
        const s = spring({ frame: f - d, fps, config: { damping: 12, stiffness: 130 } });
        const one = c.rank === 1;
        const w = one ? 390 : 300;
        const x = [190, 540, 890][i];
        return (
          <div key={c.code} style={{ position: "absolute", left: x - w / 2, top: one ? 640 : 800, width: w, zIndex: one ? 2 : 1, transform: `translateY(${(1 - s) * 900}px) rotate(${[-5, 0, 5][i] * s}deg)` }}>
            <Img src={card(c.code)} style={{ width: "100%", display: "block", borderRadius: 22, border: `8px solid ${one ? "#ffc21f" : "#fff"}`, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: "50%", top: -50, marginLeft: -50, width: 100, height: 100, borderRadius: 50, background: ["#c98a5a", "#ffc21f", "#9fa9bd"][i], border: `7px solid ${INK}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, fontSize: 56, color: "#fff", paddingBottom: 6 }}>{c.rank}</div>
            <div style={{ position: "absolute", left: "50%", bottom: -56, transform: "translateX(-50%)", fontFamily, fontWeight: 900, fontSize: one ? 74 : 54, color: INK, background: "#fff", border: `7px solid ${INK}`, borderRadius: 24, padding: "2px 20px 8px", whiteSpace: "nowrap" }}>{yen(c.price)}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** ハートを押したときの、はじけるハート */
export const Hearts: React.FC = () => {
  const f = useVF() - TAPS.heart.f;
  const { x, y } = at(354, 207);
  if (f < 0 || f > 46) return null;
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2 + 0.3, r = (170 + (i % 3) * 110) * out(f / 26);
        return (
          <svg key={i} viewBox="0 0 24 22" width={64 + (i % 3) * 26} style={{ position: "absolute", left: x - 40 + Math.cos(a) * r, top: y - 40 + Math.sin(a) * r + f * f * 0.12, opacity: interpolate(f, [0, 24, 46], [1, 1, 0], clamp), transform: `rotate(${(i % 5) * 14 - 28}deg)` }}>
            <path d="M12 21 C-6 9 3 -3 12 5 C21 -3 30 9 12 21Z" fill={[HOT, POP, "#fff"][i % 3]} stroke={INK} strokeWidth={1.6} />
          </svg>
        );
      })}
    </>
  );
};

const End: React.FC = () => {
  const f = useVF() - T.end.from;
  const { fps } = useVideoConfig();
  const s = (d: number) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 110 } });
  const word = "カドソバ アイカツ";
  const typed = word.slice(0, Math.max(0, Math.floor((f - T.end.cues[4]) / 4)));
  const fan = ["E2-18_ER_p1", "E1-30_ER_p1", "E2-40_ER_p1", "E2-65_ER_p1", "E1-01_PR_p1"];
  return (
    <>
      <Head k="end" delay={2} lines={[{ t: "カードの金額を見るなら", size: 84 }, { t: "カドソバ", size: 150, hl: POP }]} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 520, height: 420 }}>
        {fan.map((c, i) => {
          const k = i - 2, p = s(4 + i * 2);
          return <Img key={c} src={card(c)} style={{ position: "absolute", left: 540 - 130 + k * 168 * p, top: Math.abs(k) * 26 + (1 - p) * 700, width: 260, borderRadius: 18, border: "7px solid #fff", boxShadow: "0 12px 0 rgba(58,34,51,0.18)", zIndex: 5 - Math.abs(k), transform: `rotate(${k * 7 * p + Math.sin(f / 20 + i) * 1.2}deg)` }} />;
        })}
      </div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 1030, height: 150, transform: `scale(${s(24)})`, background: "#fff", border: `9px solid ${INK}`, borderRadius: 99, boxShadow: `0 16px 0 ${INK}`, display: "flex", alignItems: "center", gap: 30, padding: "0 48px", boxSizing: "border-box" }}>
        <svg width={66} height={66} viewBox="0 0 24 24" fill="none" stroke={HOT} strokeWidth={3.6} strokeLinecap="round"><circle cx={10} cy={10} r={7} /><path d="M15.5 15.5 L21.5 21.5" /></svg>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 78, color: INK, whiteSpace: "nowrap", paddingBottom: 8 }}>{typed}<span style={{ color: HOT, opacity: Math.floor(f / 8) % 2 }}>|</span></div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1236, textAlign: "center", fontFamily, fontWeight: 900, color: INK, opacity: out((f - 34) / 12) }}>
        <div style={{ fontSize: 62, color: HOT }}>kadosoba.com/aikatsu</div>
        <div style={{ fontSize: 42, marginTop: 12 }}>無料・登録なし・画面をふさぐ広告なし</div>
        <div style={{ fontSize: 25, marginTop: 24, lineHeight: 1.6, color: "#8a6b7c" }}>値段は2026年12月25日のサイトの表示（フリマで販売中の平均・参考値）<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ</div>
      </div>
    </>
  );
};

const Title: React.FC = () => {
  const f = useVF() - T.title.from;
  const { fps } = useVideoConfig();
  if (f < -2 || f > T.title.dur) return null;
  const s = spring({ frame: f - 3, fps, config: { damping: 12, stiffness: 150 } });
  const go = io((f - 27) / 16), bye = io((f - T.title.dur + 9) / 9);
  // はじめは真ん中に大きく、スマホが上がってくると上へよける
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 640 - go * 480, opacity: 1 - bye, transform: `scale(${s})`, textAlign: "center", fontFamily, fontWeight: 900, color: INK }}>
      <div style={{ fontSize: 178, lineHeight: 1.05, letterSpacing: "0.02em" }}>カド<span style={{ color: HOT }}>ソバ</span></div>
      <div style={{ fontSize: 57, marginTop: 14, whiteSpace: "nowrap" }}>アイカツ！アンコールの相場サイト</div>
    </div>
  );
};

/** 声に合わせてスマホに貼る札（無料／画面をふさぐ広告なし） */
export const FREE = T.title.cues[3], NOAD = T.title.cues[5];
const Stamps: React.FC = () => {
  const f = useVF() - T.title.from;
  const { fps } = useVideoConfig();
  const bye = io((f - T.title.dur + 9) / 9);
  if (f < FREE || f > T.title.dur) return null;
  const s = (d: number) => spring({ frame: f - d, fps, config: { damping: 10, stiffness: 180 } }) * (1 - bye);
  const base: React.CSSProperties = { position: "absolute", border: `9px solid ${INK}`, boxSizing: "border-box", boxShadow: `0 16px 0 ${INK}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, whiteSpace: "nowrap" };
  return (
    <>
      <div style={{ ...base, left: 60, top: 600, width: 370, height: 370, borderRadius: 185, background: POP, color: INK, transform: `scale(${s(FREE)}) rotate(${-9 + Math.sin(f / 13) * 3}deg)` }}>
        <div style={{ fontSize: 140, lineHeight: 1.05 }}>無料</div>
        <div style={{ fontSize: 46 }}>登録なし</div>
      </div>
      {f >= NOAD ? (
        <div style={{ ...base, left: 130, top: 1010, width: 850, height: 390, borderRadius: 64, background: HOT, color: "#fff", transform: `scale(${s(NOAD)}) rotate(${4 + Math.sin(f / 15) * 1.2}deg)` }}>
          <div style={{ fontSize: 74 }}>画面をふさぐ</div>
          <div style={{ fontSize: 176, lineHeight: 1.12, color: POP }}>広告なし</div>
        </div>
      ) : null}
    </>
  );
};

export const SFX: [string, number, number][] = [
  ...FAN.map((c): [string, number, number] => ["sfx-pop", c.d, 0.4]), ["sfx-tap", KOKO, 0.7], ["sfx-pop", KOKO + 1, 0.6],
  ["sfx-swoosh", T.title.from - 4, 0.5], ["sfx-swoosh", T.title.from + 28, 0.45], ["sfx-pop", T.title.from + FREE, 0.5], ["sfx-pop", T.title.from + NOAD, 0.6], ["sfx-tap", TAPS.field.f, 0.5], ["sfx-tap", TAPS.snow.f, 0.55],
  ["sfx-pop", T.price.from + 27, 0.45], ["sfx-pop", T.graph.from + 23, 0.45], ["sfx-swoosh", T.list.from, 0.4], ["sfx-pop", T.list.from + 35, 0.45], ["sfx-tap", TAPS.mercari.f, 0.55],
  ["sfx-swoosh", T.rank.from + 12, 0.45], ...[80, 92, 104].map((d): [string, number, number] => ["sfx-pop", T.rank.from + d + 2, 0.45]),
  ["sfx-tap", TAPS.heart.f, 0.6], ["sfx-pop", TAPS.heart.f + 3, 0.5], ["sfx-swoosh", T.end.from - 4, 0.5], ["sfx-pop", T.end.from + 26, 0.45],
];

const Visual: React.FC = () => {
  const f = useVF();
  return (
    <AbsoluteFill>
      <Bg />
      {f < T.hook.dur + 14 ? <Hook /> : null}
      <Title />
      {f > T.title.from + 26 && f < T.end.from + 14 ? <Phone /> : null}
      <Stamps />
      {f >= T.search.from && f < T.price.from ? <Head k="search" lines={[{ t: "アイドルの名前で", size: 92 }, { t: "さがす", size: 128, hl: "#fff" }]} /> : null}
      {f >= T.price.from && f < T.graph.from ? <><Head k="price" lines={[{ t: "いまの平均が", size: 92 }, { t: "ひと目でわかる", size: 124, hl: "#fff" }]} /><Price /></> : null}
      {f >= T.graph.from && f < T.list.from ? <><Head k="graph" lines={[{ t: "上がった？", size: 112 }, { t: "下がった？", size: 112, hl: "#fff" }]} /><Graph /></> : null}
      {f >= T.list.from && f < T.rank.from ? <><Head k="list" lines={[{ t: "気になったら", size: 92 }, { t: "そのまま探せる", size: 124, hl: "#fff" }]} /><List /></> : null}
      {f >= T.rank.from && f < T.mylist.from ? <><Head k="rank" lines={[{ t: "いちばん高いのは？", size: 92 }, { t: "ランキング", size: 128, hl: "#fff" }]} /><Rank /></> : null}
      {f >= T.mylist.from && f < T.end.from ? <Head k="mylist" color="#fff" lines={[{ t: "推しのカードは", size: 92 }, { t: "マイリストへ", size: 128 }]} /> : null}
      <Tap f0={TAPS.field.f} {...at(TAPS.field.x, TAPS.field.y)} />
      <Tap f0={TAPS.snow.f} {...at(TAPS.snow.x, TAPS.snow.y)} />
      <Tap f0={TAPS.heart.f} {...at(TAPS.heart.x, TAPS.heart.y)} />
      <Hearts />
      {f >= T.end.from ? <End /> : null}
    </AbsoluteFill>
  );
};

export const CmIntro: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: HOT }}>
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} volume={(x) => 0.2 * interpolate(x, [INTRO_FRAMES - 45, INTRO_FRAMES - 2], [1, 0], clamp)} />
      {SFX.map(([n, from, v], i) => <Sequence key={i} from={toReal(from)} durationInFrames={15}><Audio src={staticFile(`audio/${n}.wav`)} volume={v} /></Sequence>)}
      {SCENES.map((s) => <Sequence key={s.key} from={s.real + tl.lead}><Audio src={staticFile(`audio/narr-in-${s.key}.wav`)} /></Sequence>)}
      <VF.Provider value={toVirtual(f)}><Visual /></VF.Provider>
    </AbsoluteFill>
  );
};
