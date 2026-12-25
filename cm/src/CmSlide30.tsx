import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import d from "./slide30.json";
import { fontFamily } from "./common";

/*
 * YouTube 用の横長スライドショー「高いカード TOP30」（1920×1080、30fps、約3分）。2026-12-25〜。
 * ユーザー指示「スライドショー動画作れん？ Youtube用に」「一回想像で作成してみて ランキングTOP30で」。
 * 1枚＝1スライド。左にカードを大きく、右に順位・前日の値段（小さく）・今日の値段（大きく）・値動きの線。
 * 色は順位の区切りで変える（30〜21位 水色、20〜11位 ピンク、10〜4位 紫、トップ3 金）。トップ3は伏せたカードをめくる。
 * データ・声・長さは tools/make_slide30.py が作る。
 */

type Item = (typeof d.items)[number];
type Scene = (typeof d.scenes)[number];
export const SLIDE30_FRAMES = d.frames;
const BG = "#140a2b", CYAN = "#46dcff", PINK = "#ff4fa0", VIO = "#b18cff", GOLD = "#ffd34d", W = "#ffffff";
const tierOf = (no: number) => (no > 20 ? CYAN : no > 10 ? PINK : no > 3 ? VIO : GOLD);
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;
const art = (c: string) => staticFile(`cards/${c}.webp`);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;
const md = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
const T: React.CSSProperties = { fontFamily, fontWeight: 900, color: W, whiteSpace: "nowrap" };
const item = (no: number) => d.items[no - 1];
const TR = 14; // 次のスライドが前のスライドにかぶさる長さ

const Back: React.FC<{ code: string; c: string }> = ({ code, c }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
      <Img src={art(code)} style={{ position: "absolute", left: -200, top: -900, width: 2320, filter: "blur(46px) saturate(1.3)", opacity: 0.5, transform: `scale(${1.05 + f * 0.0004})` }} />
      <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(20,10,43,0.35) 0%, rgba(20,10,43,0.82) 46%, rgba(20,10,43,0.92) 100%)` }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, background: c }} />
    </AbsoluteFill>
  );
};

const Rays: React.FC<{ x: number; y: number; c: string; o: number }> = ({ x, y, c, o }) => {
  const f = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: o }}>
      <g transform={`translate(${x} ${y}) rotate(${f * 0.25})`}>
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0 L-90 -1500 L90 -1500 Z" fill={c} transform={`rotate(${i * 22.5})`} />)}
      </g>
    </svg>
  );
};

/** 値動きの線（30日。2弾は稼働日から） */
const Line: React.FC<{ it: Item; c: string; f: number }> = ({ it, c, f }) => {
  const w = 940, h = 190, s = it.series as [string, number][];
  const vs = s.map((p) => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), t0 = Date.parse(s[0][0]), t1 = Date.parse(s[s.length - 1][0]);
  const X = (p: [string, number]) => 16 + ((Date.parse(p[0]) - t0) / (t1 - t0 || 1)) * (w - 32);
  const Y = (v: number) => 20 + (1 - (v - lo) / (hi - lo || 1)) * (h - 40);
  const pr = interpolate(f, [14, 44], [0, 1], clamp);
  const last = s[s.length - 1];
  return (
    <div>
      <svg width={w} height={h} style={{ display: "block", overflow: "visible" }}>
        {[20, h / 2, h - 20].map((y) => <line key={y} x1={0} x2={w} y1={y} y2={y} stroke="rgba(255,255,255,0.14)" strokeWidth={2} />)}
        <path d={s.map((p, i) => `${i ? "L" : "M"}${X(p)} ${Y(p[1])}`).join(" ")} fill="none" stroke={c} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pr} />
        <circle cx={X(last)} cy={Y(last[1])} r={13 * out((f - 40) / 8)} fill={W} stroke={c} strokeWidth={7} />
      </svg>
      <div style={{ ...T, fontSize: 28, color: "rgba(255,255,255,0.72)", display: "flex", justifyContent: "space-between", marginTop: 10 }}>
        <span>{md(s[0][0])}</span><span>高い日 {yen(hi)}　安い日 {yen(lo)}</span><span>{md(last[0])}</span>
      </div>
    </div>
  );
};

const Card: React.FC<{ it: Item; f: number; dur: number }> = ({ it, f, dur }) => {
  const { fps } = useVideoConfig();
  const w = it.wide ? 800 : 590, h = it.wide ? 549 : 860, top3 = it.no <= 3;
  const inn = spring({ frame: f, fps, config: { damping: 16, stiffness: 120 } });
  const turn = top3 ? interpolate(f, [26, 34, 42], [0, 90, 0], clamp) : 0;
  const hidden = top3 && f < 34;
  const shine = interpolate(f, [top3 ? 46 : 16, top3 ? 74 : 44], [-0.6, 1.6], clamp);
  const dir = it.no % 2 ? -1 : 1;
  return (
    <div style={{ position: "absolute", left: 480 - w / 2, top: 512 - h / 2, width: w, height: h, transform: `translateY(${(1 - inn) * 260 * dir}px) scale(${(0.86 + 0.14 * inn) * (1 + (f / dur) * 0.035)}) perspective(1800px) rotateY(${turn}deg) rotate(${(1 - inn) * 6 * dir}deg)` }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 30, overflow: "hidden", position: "relative", background: "#2b0d3f", border: `10px solid ${hidden ? GOLD : W}`, boxSizing: "border-box", boxShadow: "0 30px 70px rgba(0,0,0,0.55)" }}>
        {hidden ? <div style={{ ...T, position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 330, color: GOLD }}>？</div>
          : <><Img src={art(it.code)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div style={{ position: "absolute", top: "-20%", bottom: "-20%", left: `${shine * 100}%`, width: "26%", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)", transform: "rotate(16deg)" }} /></>}
      </div>
    </div>
  );
};

const Slide: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => {
  const f = useCurrentFrame(), c = tierOf(it.no), top3 = it.no <= 3, g = f - (top3 ? 36 : 4);
  const up = (n: number): React.CSSProperties => ({ opacity: out((g - n) / 10), transform: `translateX(${(1 - out((g - n) / 14)) * 70}px)` });
  const diff = it.prev === null ? 0 : it.price - it.prev;
  const nameSize = Math.min(88, Math.floor(920 / it.name.length));
  const price = f > 60 || !top3 ? it.price * (top3 ? 1 : out((g - 8) / 14)) : it.price * out((g - 6) / 18);
  return (
    <AbsoluteFill>
      <Back code={it.code} c={c} />
      {top3 ? <Rays x={480} y={512} c={GOLD} o={0.13} /> : null}
      <Card it={it} f={f} dur={dur} />
      <div style={{ position: "absolute", left: 930, top: 78, width: 950 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 34, opacity: out((f - 2) / 8) }}>
          <div style={{ ...T, color: c, lineHeight: 0.86, fontSize: 200 }}>{it.rank}<span style={{ fontSize: 86, marginLeft: 8 }}>位</span></div>
          <div style={{ display: "flex", gap: 14, paddingBottom: 14, ...up(0) }}>
            <span style={{ ...T, fontSize: 36, color: BG, background: it.parallel ? c : W, borderRadius: 12, padding: "4px 22px 9px" }}>{it.parallel ? "パラレル" : "通常版"} {it.rarity}</span>
            <span style={{ ...T, fontSize: 36, border: "3px solid rgba(255,255,255,0.6)", borderRadius: 12, padding: "1px 20px 6px" }}>{it.set === "E1" ? "1弾" : "2弾"}</span>
          </div>
        </div>
        <div style={{ ...T, fontSize: nameSize, lineHeight: 1.2, marginTop: 30, ...up(2) }}>{it.name}</div>
        <div style={{ ...T, fontSize: 46, color: "rgba(255,255,255,0.8)", marginTop: 4, ...up(4) }}>{it.idol}</div>
        <div style={{ marginTop: 26, ...up(6) }}>
          <div style={{ ...T, fontSize: 40, color: "rgba(255,255,255,0.72)", display: "flex", alignItems: "center", gap: 22 }}>
            前日 {it.prev === null ? "—" : yen(it.prev)}
            <span style={{ fontSize: 38, color: diff > 0 ? "#ff8cc0" : diff < 0 ? "#7fe6ff" : W }}>{diff > 0 ? `▲ ${yen(diff)}` : diff < 0 ? `▼ ${yen(-diff)}` : "変わらず"}</span>
          </div>
          <div style={{ ...T, fontSize: 178, lineHeight: 1.12, letterSpacing: "-0.02em" }}>{yen(Math.round(price / 10) * 10)}</div>
        </div>
        <div style={{ marginTop: 18, ...up(10) }}><Line it={it} c={c} f={g} /></div>
      </div>
    </AbsoluteFill>
  );
};

/** 区切り。次の10枚がフィルムのように流れる */
const Section: React.FC<{ no: number }> = ({ no }) => {
  const f = useCurrentFrame(), c = tierOf(no);
  const list = no === 3 ? [] : d.items.slice(no === 20 ? 10 : 3, no);
  return (
    <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
      <Rays x={960} y={540} c={c} o={0.16} />
      <div style={{ position: "absolute", left: -120 - f * 5, top: 120, display: "flex", gap: 34, opacity: 0.4, transform: "rotate(-4deg)" }}>
        {[...list, ...list].map((it, i) => <Img key={i} src={art(it.code)} style={{ height: 840, borderRadius: 26 }} />)}
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ ...T, fontSize: 250, lineHeight: 1, color: BG, background: c, padding: "30px 90px 56px", borderRadius: 50, transform: `scale(${out(f / 10)}) rotate(-3deg)` }}>{no === 20 ? "20位から" : no === 10 ? "TOP 10" : "TOP 3"}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 動画の冒頭では1位・2位を見せない（サムネイルは見せる）
const FAN_OPEN = [6, 4, 3, 5, 7], FAN_THUMB = [4, 2, 1, 3, 5];
const Title: React.FC<{ still?: boolean }> = ({ still }) => {
  const f0 = useCurrentFrame(), f = still ? 90 : f0;
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(110% 90% at 50% 100%, #5a1a6b 0%, ${BG} 72%)`, overflow: "hidden" }}>
      <Rays x={960} y={1000} c={PINK} o={0.14} />
      {(still ? FAN_THUMB : FAN_OPEN).map((no, i) => {
        const it = item(no), k = i - 2, s = spring({ frame: f + 6 - Math.abs(k) * 4, fps, config: { damping: 14, stiffness: 110 } });
        const w = it.wide ? 470 : 350;
        return <Img key={no} src={art(it.code)} style={{ position: "absolute", left: 960 - w / 2 + k * 350, top: 500 + Math.abs(k) * 34 + (it.wide ? 90 : 0) + (1 - s) * 800, width: w, borderRadius: 24, border: "8px solid #fff", boxSizing: "border-box", zIndex: 5 - Math.abs(k), transform: `rotate(${k * 6 + Math.sin(f / 22 + i)}deg)`, boxShadow: "0 24px 50px rgba(0,0,0,0.5)" }} />;
      })}
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, textAlign: "center", opacity: out((f + 4) / 8) }}>
        <div style={{ ...T, fontSize: 76 }}>アイカツ！アンコール</div>
        <div style={{ ...T, fontSize: 210, lineHeight: 1.14 }}>高いカード <span style={{ color: GOLD }}>TOP30</span></div>
        <div style={{ ...T, fontSize: 48, color: "rgba(255,255,255,0.85)" }}>{d.asOf.slice(0, 4)}年{Number(d.asOf.slice(5, 7))}月{Number(d.asOf.slice(8, 10))}日の値段</div>
      </div>
    </AbsoluteFill>
  );
};
export const Slide30Thumb: React.FC = () => <Title still />;

const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(110% 90% at 20% 0%, #4a1660 0%, ${BG} 70%)` }}>
      <div style={{ position: "absolute", left: 90, top: 70, width: 1050 }}>
        <div style={{ ...T, fontSize: 60, color: GOLD, marginBottom: 14 }}>TOP10 おさらい</div>
        {d.items.slice(0, 10).map((it, i) => (
          <div key={it.code} style={{ ...T, display: "flex", alignItems: "center", height: 82, fontSize: 40, borderBottom: "2px solid rgba(255,255,255,0.14)", opacity: out((f - 4 - i * 2) / 8) }}>
            <span style={{ width: 90, fontSize: 50, color: tierOf(it.no) }}>{it.rank}</span>
            <span style={{ width: 90, height: 72, display: "flex", alignItems: "center" }}><Img src={art(it.code)} style={{ maxHeight: 70, maxWidth: 76, borderRadius: 6 }} /></span>
            <span style={{ flex: 1 }}>{it.name}<span style={{ fontSize: 28, color: "rgba(255,255,255,0.65)", marginLeft: 18 }}>{it.idol}</span></span>
            <span style={{ fontSize: 46 }}>{yen(it.price)}</span>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 1220, top: 250, width: 620, textAlign: "center", opacity: out((f - 20) / 12) }}>
        <div style={{ ...T, fontSize: 44 }}>毎日の値段とグラフは</div>
        <div style={{ ...T, fontSize: 146, lineHeight: 1.2 }}>カド<span style={{ color: PINK }}>ソバ</span></div>
        <div style={{ ...T, fontSize: 46, background: W, color: BG, borderRadius: 60, padding: "12px 0 20px", marginTop: 18 }}>kadosoba.com/aikatsu</div>
        <div style={{ ...T, fontSize: 25, color: "rgba(255,255,255,0.75)", lineHeight: 1.75, marginTop: 60 }}>値段は{md(d.asOf)}時点の、フリマで販売中の出品の<br />平均（美品）です。売れた値段ではない参考値です<br />ER・PRのカードでくらべています<br />非公式ファンサイト　VOICEVOX:春日部つむぎ</div>
      </div>
    </AbsoluteFill>
  );
};

/** 下の進みぐあい（30の点） */
const Progress: React.FC<{ no: number }> = ({ no }) => (
  <div style={{ position: "absolute", left: 40, right: 40, bottom: 30, display: "flex", gap: 8 }}>
    {Array.from({ length: 30 }, (_, i) => 30 - i).map((n) => <div key={n} style={{ flex: 1, height: 9, borderRadius: 5, background: n >= no ? tierOf(n) : "rgba(255,255,255,0.2)" }} />)}
  </div>
);

/** 入り方。区切りごとに変える（横から・下から・円・白いひかり） */
const Enter: React.FC<{ s: Scene; no: number; children: React.ReactNode }> = ({ s, no, children }) => {
  const f = useCurrentFrame(), p = out(f / TR);
  let st: React.CSSProperties = { transform: `translateX(${(1 - p) * 1920}px)` };
  if (s.key === "open") st = {};
  else if (!s.key.startsWith("c")) st = { clipPath: `circle(${p * 1150}px at 960px 540px)` };
  else if (no <= 3) st = { opacity: out(f / 10) };
  else if (no <= 10) st = { clipPath: `polygon(0 0, ${p * 130}% 0, ${p * 130 - 30}% 100%, 0 100%)` };
  else if (no <= 20) st = { transform: `translateY(${(1 - p) * 1080}px)` };
  return <AbsoluteFill style={st}>{children}</AbsoluteFill>;
};

const LOOP = 1380, BV = 0.17; // BGM（46.8秒）は46秒ごとに重ねてつなぐ
export const CmSlide30: React.FC = () => (
  <AbsoluteFill style={{ background: BG }}>
    {Array.from({ length: Math.ceil(d.frames / LOOP) }, (_, i) => (
      <Sequence key={i} from={i * LOOP}><Audio src={staticFile("audio/bgm-aikatsu.mp3")} volume={(x) => BV * interpolate(x, i ? [0, 20, LOOP, LOOP + 20] : [0, 1, LOOP, LOOP + 20], [0, 1, 1, 0], clamp) * interpolate(x + i * LOOP, [d.frames - 60, d.frames - 4], [1, 0], clamp)} /></Sequence>
    ))}
    {d.scenes.map((s) => {
      const no = s.key.startsWith("c") ? Number(s.key.slice(1)) : s.key.startsWith("sec") ? Number(s.key.slice(3)) : 0;
      return (
        <Sequence key={s.key} from={s.from} durationInFrames={s.key === "end" ? s.dur : s.dur + TR}>
          <Enter s={s} no={no}>
            {s.key === "open" ? <Title /> : s.key === "end" ? <End /> : s.key.startsWith("sec") ? <Section no={no} /> : <><Slide it={item(no)} dur={s.dur} /><Progress no={no} /></>}
          </Enter>
          <Sequence from={s.lead}><Audio src={staticFile(`audio/narr-s30-${s.key}.wav`)} /></Sequence>
          {s.key === "open" ? null : <Audio src={staticFile("audio/sfx-swoosh.wav")} volume={0.28} />}
          {no >= 1 && no <= 3 && s.key.startsWith("c") ? <Sequence from={34}><Audio src={staticFile("audio/sfx-pop.wav")} volume={0.7} /></Sequence> : null}
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
