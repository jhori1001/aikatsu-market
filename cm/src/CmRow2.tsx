import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import d from "./row2.json";
import { fontFamily } from "./common";

/*
 * YouTube 用の横長動画「2弾 高いカード TOP30」（1920×1080、60fps）。2026-12-25〜。
 * ユーザー指示「横にスライドしていくパターンも作成して 2弾だけで 左から右に」→「間違えた 右から左だ グラフも欲しいな」。
 * 30位から1位までを1列に並べ、右から左へ同じ速さで流す。値段の下に稼働日からの値動きの線。1位がまん中に来たところで止まる。
 * 横に流れる動きがカクつかないよう 60fps。データ・声・位置は tools/make_row2.py。BGM は自作（make_bgm_long.py b）。
 */

type Item = (typeof d.items)[number];
const FPS = 60, V = d.speed, BRAKE = 420;
const BG = "#140a2b", CYAN = "#46dcff", PINK = "#ff4fa0", VIO = "#b18cff", GOLD = "#ffd34d", W = "#ffffff";
const tierOf = (no: number) => (no > 20 ? CYAN : no > 10 ? PINK : no > 3 ? VIO : GOLD);
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;
const art = (c: string) => staticFile(`cards/${c}.webp`);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;
const T: React.CSSProperties = { fontFamily, fontWeight: 900, color: W, whiteSpace: "nowrap" };
const xOf = (no: number) => d.items[no - 1].x;
const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;

// 時刻（秒）: 題名 → 流れはじめ → 1位で止まる → おさらい
const OPEN = d.narr.open + 0.9;
const S0 = 0; // 流れはじめ。30位と29位がもう見えている
const tAt = (x: number) => OPEN + (x - S0) / V; // まん中に来る時刻（止まる手前まで）
const LAST = xOf(1), STOP = tAt(LAST - BRAKE) + (2 * BRAKE) / V;
const END = STOP + 4.2;
export const ROW2_FRAMES = Math.round((END + Math.max(9, d.narr.end + 3.4)) * FPS);
const scroll = (t: number) => {
  if (t < OPEN) return S0;
  const x = S0 + (t - OPEN) * V;
  if (x < LAST - BRAKE) return x;
  const p = Math.min(1, (t - tAt(LAST - BRAKE)) / ((2 * BRAKE) / V));
  return LAST - BRAKE + BRAKE * (2 * p - p * p);
};

/** 値動きの線（2弾の稼働日 12/17 から）。カードがまん中に近づくあいだに描かれる */
const Spark: React.FC<{ it: Item; c: string; w: number; h: number; pr: number }> = ({ it, c, w, h, pr }) => {
  const s = it.series as [string, number][], vs = s.map((p) => p[1]), lo = Math.min(...vs), hi = Math.max(...vs);
  const X = (i: number) => 12 + (i / (s.length - 1)) * (w - 24), Y = (v: number) => 14 + (1 - (v - lo) / (hi - lo || 1)) * (h - 28);
  const line = s.map((p, i) => `${i ? "L" : "M"}${X(i)} ${Y(p[1])}`).join(" "), n = s.length - 1;
  return (
    <div style={{ width: w, marginTop: 14 }}>
      <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
        <rect x={-10} y={0} width={w + 20} height={h} rx={14} fill="rgba(255,255,255,0.07)" />
        <path d={`${line} L${X(n)} ${h - 4} L${X(0)} ${h - 4} Z`} fill={c} opacity={0.2 * Math.max(0, pr * 3 - 2)} />
        <path d={line} fill="none" stroke={c} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pr} />
        <circle cx={X(0)} cy={Y(vs[0])} r={7} fill={c} />
        <circle cx={X(n)} cy={Y(vs[n])} r={11 * Math.max(0, pr * 6 - 5)} fill={W} stroke={c} strokeWidth={6} />
      </svg>
      <div style={{ ...T, fontSize: 25, color: "rgba(255,255,255,0.78)", display: "flex", justifyContent: "space-between", marginTop: 6 }}><span>{md(s[0][0])} {yen(vs[0])}</span><span>{md(s[n][0])}</span></div>
    </div>
  );
};

const Column: React.FC<{ it: Item; x: number; t: number }> = ({ it, x, t }) => {
  const big = it.no <= 10, c = tierOf(it.no), near = Math.exp(-(((x - 960) / 330) ** 2));
  const w = it.wide ? (big ? 610 : 490) : big ? 344 : 316, h = it.wide ? (big ? 419 : 336) : big ? 501 : 460;
  const cy = big ? 320 : 334, shine = interpolate((x - 960) / 500, [-1, 1], [1.5, -0.5]);
  const nameSize = Math.min(big ? 50 : 40, Math.floor((it.w - 24) / it.name.length));
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: it.w, height: 1080, transform: `translateX(${x - it.w / 2}px)`, zIndex: big ? 2 : 1 }}>
      <div style={{ position: "absolute", left: it.w / 2 - w / 2, top: cy - h / 2 + 34, width: w, height: h, transform: `scale(${1 + near * 0.05}) translateY(${Math.sin(t * 1.5 + it.no) * 5}px)` }}>
        <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 24, overflow: "hidden", border: `8px solid ${it.no <= 3 ? GOLD : W}`, boxSizing: "border-box", boxShadow: `0 22px 44px rgba(0,0,0,0.45)` }}>
          <Img src={art(it.code)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          <div style={{ position: "absolute", top: "-20%", bottom: "-20%", left: `${shine * 100}%`, width: "22%", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)", transform: "rotate(16deg)" }} />
        </div>
        <div style={{ ...T, position: "absolute", left: "50%", top: big ? -78 : -62, transform: "translateX(-50%)", background: c, color: BG, fontSize: big ? 84 : 62, lineHeight: 1, borderRadius: 24, padding: big ? "8px 30px 18px" : "7px 24px 14px", border: `6px solid ${BG}` }}>{it.rank}<span style={{ fontSize: big ? 44 : 34 }}>位</span></div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: big ? 618 : 612, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ ...T, fontSize: nameSize, lineHeight: 1.25 }}>{it.name}</div>
        <div style={{ ...T, fontSize: big ? 32 : 27, color: "rgba(255,255,255,0.78)", lineHeight: 1.4 }}>{it.idol}　<span style={{ color: it.parallel ? c : W }}>{it.parallel ? "パラレル" : "通常版"} {it.rarity}</span></div>
        <div style={{ ...T, fontSize: big ? 100 : 74, lineHeight: 1.12 }}>{yen(it.price)}</div>
<Spark it={it} c={c} w={Math.min(it.w - 56, big ? 520 : 400)} h={big ? 118 : 104} pr={interpolate(x, [1000, 1750], [1, 0], clamp)} />
      </div>
    </div>
  );
};

/** 背景。帯と粒がカードよりゆっくり、同じ向きに流れる */
const Back: React.FC<{ s: number; t: number; no: number }> = ({ s, t, no }) => {
  const c = tierOf(no), k = ((s * -0.35) % 480 + 480) % 480;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 80% at 50% 30%, #3d1458 0%, ${BG} 78%)`, overflow: "hidden" }}>
      {Array.from({ length: 7 }, (_, i) => <div key={i} style={{ position: "absolute", top: -200, height: 1500, width: 150, left: 0, transform: `translateX(${(i - 1) * 480 + k - 200}px) rotate(14deg)`, background: c, opacity: 0.09 }} />)}
      {Array.from({ length: 34 }, (_, i) => {
        const r = (n: number) => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); };
        const x = (((r(1) * 2000 - s * (0.3 + r(2) * 0.35)) % 2000) + 2000) % 2000 - 40;
        return <div key={i} style={{ position: "absolute", left: 0, transform: `translateX(${x}px)`, top: r(3) * 1000, width: 6 + r(4) * 8, height: 6 + r(4) * 8, borderRadius: 9, background: i % 3 ? W : c, opacity: 0.2 + 0.4 * Math.abs(Math.sin(t * 1.4 + i)) }} />;
      })}
    </AbsoluteFill>
  );
};

const OPEN_FAN = [6, 9, 4, 10, 7], THUMB_FAN = [3, 2, 1, 4, 5];
const Title: React.FC<{ t: number; fan?: number[] }> = ({ t, fan = OPEN_FAN }) => (
  <AbsoluteFill style={{ background: `radial-gradient(100% 100% at 50% 100%, #6a1c74 0%, ${BG} 74%)`, overflow: "hidden" }}>
    {fan.map((no, i) => {
      const it = d.items[no - 1], s = spring({ frame: (t + 0.1) * 60 - i * 7, fps: 60, config: { damping: 15, stiffness: 90 } }), w = it.wide ? 440 : 330;
      return <Img key={no} src={art(it.code)} style={{ position: "absolute", left: 960 - w / 2 + (i - 2) * 368 - (s - 1) * 1900, top: 530 + (it.wide ? 80 : 0) + (i % 2) * 34, width: w, borderRadius: 22, border: "8px solid #fff", boxSizing: "border-box", transform: `rotate(${(i % 2 ? 3 : -3) + Math.sin(t * 1.6 + i)}deg)`, boxShadow: "0 22px 46px rgba(0,0,0,0.5)" }} />;
    })}
    <div style={{ position: "absolute", top: 54, left: 0, right: 0, textAlign: "center" }}>
      <div style={{ ...T, fontSize: 74 }}>アイカツ！アンコール <span style={{ background: PINK, borderRadius: 20, padding: "0 30px 10px", marginLeft: 12 }}>2弾</span></div>
      <div style={{ ...T, fontSize: 210, lineHeight: 1.18 }}>高いカード <span style={{ color: GOLD }}>TOP30</span></div>
      <div style={{ ...T, fontSize: 46, color: "rgba(255,255,255,0.85)" }}>{d.asOf.slice(0, 4)}年{Number(d.asOf.slice(5, 7))}月{Number(d.asOf.slice(8, 10))}日の値段</div>
    </div>
  </AbsoluteFill>
);
export const Row2Thumb: React.FC = () => <Title t={5} fan={THUMB_FAN} />;

const End: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: `radial-gradient(110% 90% at 20% 0%, #4a1660 0%, ${BG} 70%)` }}>
    <div style={{ position: "absolute", left: 90, top: 66, width: 1050 }}>
      <div style={{ ...T, fontSize: 58, color: GOLD, marginBottom: 14 }}>2弾 TOP10 おさらい</div>
      {d.items.slice(0, 10).map((it, i) => (
        <div key={it.code} style={{ ...T, display: "flex", alignItems: "center", height: 83, fontSize: 39, borderBottom: "2px solid rgba(255,255,255,0.14)", opacity: out((t - 0.15 - i * 0.06) / 0.3) }}>
          <span style={{ width: 90, fontSize: 50, color: tierOf(it.no) }}>{it.rank}</span>
          <span style={{ width: 90, height: 72, display: "flex", alignItems: "center" }}><Img src={art(it.code)} style={{ maxHeight: 70, maxWidth: 76, borderRadius: 6 }} /></span>
          <span style={{ flex: 1 }}>{it.name}<span style={{ fontSize: 27, color: "rgba(255,255,255,0.65)", marginLeft: 16 }}>{it.idol}</span></span>
          <span style={{ fontSize: 46 }}>{yen(it.price)}</span>
        </div>
      ))}
    </div>
    <div style={{ position: "absolute", left: 1220, top: 250, width: 620, textAlign: "center", opacity: out((t - 0.7) / 0.4) }}>
      <div style={{ ...T, fontSize: 44 }}>毎日の値段とグラフは</div>
      <div style={{ ...T, fontSize: 146, lineHeight: 1.2 }}>カド<span style={{ color: PINK }}>ソバ</span></div>
      <div style={{ ...T, fontSize: 46, background: W, color: BG, borderRadius: 60, padding: "12px 0 20px", marginTop: 18 }}>kadosoba.com/aikatsu</div>
      <div style={{ ...T, fontSize: 25, color: "rgba(255,255,255,0.75)", lineHeight: 1.75, marginTop: 60 }}>値段は{md(d.asOf)}時点の、フリマで販売中の出品の<br />平均（美品）です。売れた値段ではない参考値です<br />2弾のER・PRのカードでくらべています<br />非公式ファンサイト　VOICEVOX:春日部つむぎ</div>
    </div>
  </AbsoluteFill>
);

const fr = (s: number) => Math.max(0, Math.round(s * FPS));
const VOICE: [string, number][] = [
  ["open", 0.4], ["m30", tAt(xOf(30)) - 0.9], ["m20", tAt(xOf(20)) - 0.7],
  ...d.items.slice(0, 10).map((it): [string, number] => [`c${it.no}`, it.no === 1 ? STOP - 1.2 : tAt(it.x) - 1.1]),
  ["end", END + 0.7],
];

export const CmRow2: React.FC = () => {
  const t = useCurrentFrame() / FPS, s = scroll(t);
  const cur = d.items.reduce((a, b) => (Math.abs(b.x - s) < Math.abs(a.x - s) ? b : a));
  const open = out((t - OPEN + 0.45) / 0.6), end = out((t - END) / 0.6), one = out((t - STOP + 0.5) / 0.7);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile("audio/bgm-long-b.mp3")} volume={(x) => 0.15 * interpolate(x, [ROW2_FRAMES - 120, ROW2_FRAMES - 8], [1, 0], clamp)} />
      {VOICE.map(([k, at]) => <Sequence key={k} from={fr(at)}><Audio src={staticFile(`audio/narr-r2-${k}.wav`)} /></Sequence>)}
      {[OPEN - 0.45, END].map((at) => <Sequence key={at} from={fr(at)}><Audio src={staticFile("audio/sfx-swoosh.wav")} volume={0.35} /></Sequence>)}
      <Sequence from={fr(STOP - 0.4)}><Audio src={staticFile("audio/sfx-pop.wav")} volume={0.7} /></Sequence>
      {t > OPEN - 0.5 && end < 1 ? (
        <AbsoluteFill>
          <Back s={s} t={t} no={cur.no} />
          {one > 0 ? <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: one * 0.2 }}><g transform={`translate(960 470) rotate(${t * 9})`}>{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0 L-90 -1500 L90 -1500 Z" fill={GOLD} transform={`rotate(${i * 22.5})`} />)}</g></svg> : null}
          {d.items.map((it) => { const x = 960 - s + it.x; return x > -500 && x < 2420 ? <Column key={it.code} it={it} x={x} t={t} /> : null; })}
          <div style={{ position: "absolute", left: 40, right: 40, bottom: 20, display: "flex", gap: 8 }}>
            {/* 進みぐあい */}
            {Array.from({ length: 30 }, (_, i) => 30 - i).map((n) => <div key={n} style={{ flex: 1, height: 9, borderRadius: 5, background: n >= cur.no ? tierOf(n) : "rgba(255,255,255,0.2)" }} />)}
          </div>
        </AbsoluteFill>
      ) : null}
      {open < 1 ? <AbsoluteFill style={{ transform: `translateX(${-open * 1920}px)` }}><Title t={t} /></AbsoluteFill> : null}
      {t > END ? <AbsoluteFill style={{ transform: `translateX(${(1 - end) * 1920}px)` }}><End t={t - END} /></AbsoluteFill> : null}
    </AbsoluteFill>
  );
};
