import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import tl from "./update-timeline.json";
import { fontFamily } from "./common";
import { CUTE, Dots, HOT, INK, PALE, POP, SEXY, VF, card, clamp, io, out } from "./CmIntro";

/*
 * アップデート紹介（縦型 1080×1920、約33秒）。2026-12-27（ユーザー指示「今回アプデ、修正した内容を動画にしたい」
 * 「コメント欄で追加して欲しい機能とか教えてねって感じに促したい」）。
 * 出てくる部品は本物のサイトを切り抜いた写真（tools/shoot_update.js → public/shots/update、リポジトリには入れない）。
 * 「まえ」は 12/25 に撮ったホーム（public/shots/intro/home.jpg）。大事なものは 上 150〜下 1440px。
 */

type Key = "hook" | "big" | "row" | "coord" | "pod" | "ask" | "end";
const DAY = "2026年12月27日";
const SC = tl.scenes as { key: Key; from: number; dur: number; cues: number[] }[];
const T = Object.fromEntries(SC.map((s) => [s.key, s])) as Record<Key, (typeof SC)[number]>;
export const UPDATE_FRAMES = tl.frames;
const BLUE = "#bfe3fb";
const BG: Record<Key, string> = { hook: HOT, big: CUTE, row: BLUE, coord: POP, pod: SEXY, ask: HOT, end: PALE };
const up = (n: string) => staticFile(`shots/update/${n}.png`);
const text: React.CSSProperties = { fontFamily, fontWeight: 900, color: INK, whiteSpace: "nowrap" };

const useScene = (k: Key) => {
  const f = useCurrentFrame() - T[k].from;
  const { fps } = useVideoConfig();
  const s = (d: number, damping = 13, stiffness = 130) => (f < d ? 0 : spring({ frame: f - d, fps, config: { damping, stiffness } }));
  const bye = k === "end" ? 0 : io((f - T[k].dur + 8) / 8);
  return { f, s, bye };
};

/** 見出し。上の小さい札に番号、下に大きい文字 */
const Head: React.FC<{ k: Key; no?: number; lines: { t: string; size: number; hl?: string }[]; color?: string }> = ({ k, no, lines, color = INK }) => {
  const { f, s, bye } = useScene(k);
  return (
    <div style={{ position: "absolute", top: 160, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - bye }}>
      {no ? <div style={{ ...text, fontSize: 44, color: "#fff", background: INK, borderRadius: 99, padding: "6px 38px 12px", marginBottom: 14, transform: `scale(${s(0)})` }}>NEW {no}</div> : null}
      {lines.map((l, i) => {
        const p = out((f - 3 - i * 5) / 13), m = out((f - 17 - i * 5) / 13);
        return (
          <div key={l.t} style={{ overflow: "hidden", padding: "2px 24px 10px" }}>
            <div style={{ ...text, color, position: "relative", fontSize: l.size, lineHeight: 1.18, transform: `translateY(${(1 - p) * 115}%)` }}>
              {l.hl ? <div style={{ position: "absolute", left: -14, right: -14, bottom: l.size * 0.06, height: l.size * 0.36, background: l.hl, borderRadius: 10, transform: `scaleX(${m})`, transformOrigin: "0 50%" }} /> : null}
              <span style={{ position: "relative" }}>{l.t}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Bg: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      {SC.map((s, i) => (f < s.from - 5 || f > s.from + s.dur + 24 ? null : (
        <AbsoluteFill key={s.key} style={{ background: BG[s.key], clipPath: `circle(${i ? io((f - s.from + 5) / 20) * 2300 : 2600}px at 540px ${i % 2 ? 1500 : 500}px)` }}>
          <Dots c={BG[s.key] === PALE ? CUTE : "#ffffff"} o={BG[s.key] === HOT ? 0.16 : 0.4} />
        </AbsoluteFill>
      )))}
    </>
  );
};

const FAN = ["E2-40_ER_p1", "E1-30_ER_p1", "E2-18_ER_p1"];
const Hook: React.FC = () => {
  const { f, s, bye } = useScene("hook");
  const hit = T.hook.cues[1];
  const p = s(hit, 9, 190);
  const shake = f >= hit ? Math.max(0, 1 - (f - hit) / 9) : 0;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <div style={{ ...text, position: "absolute", top: 210, left: 0, right: 0, textAlign: "center", color: "#fff", transform: `scale(${s(-8)})` }}>
        <div style={{ fontSize: 58 }}>アイカツカードの相場サイト</div>
        <div style={{ fontSize: 196, lineHeight: 1.12, color: "#fff" }}>カド<span style={{ color: POP }}>ソバ</span></div>
      </div>
      <AbsoluteFill style={{ transform: `translate(${Math.sin(f * 2.4) * shake * 16}px, ${Math.cos(f * 3.1) * shake * 12}px)` }}>
        {FAN.map((c, i) => {
          const q = s(-6 + i * 2), k = i - 1, w = i === 1 ? 430 : 360;
          return <Img key={c} src={card(c)} style={{ position: "absolute", left: 540 - w / 2 + k * 320 * q, top: (i === 1 ? 590 : 660) + (1 - q) * 900, width: w, zIndex: i === 1 ? 2 : 1, borderRadius: 26, border: "10px solid #fff", boxSizing: "border-box", boxShadow: "0 20px 0 rgba(58,34,51,0.2)", transform: `rotate(${k * 8 + Math.sin(f / 16 + i) * 1.3}deg)` }} />;
        })}
        {f >= hit ? (
          <div style={{ ...text, zIndex: 3, position: "absolute", left: 50, right: 50, top: 1030, height: 290, display: "flex", alignItems: "center", justifyContent: "center", background: INK, color: POP, fontSize: 132, border: "13px solid #fff", borderRadius: 60, boxSizing: "border-box", paddingBottom: 18, transform: `scale(${2 - p}) rotate(${-4 * p}deg)` }}>アップデート！</div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 「まえ → いま」。いまのタイルは3枚を横に送って見せる */
const Big: React.FC = () => {
  const { f, s, bye } = useScene("big");
  const change = T.big.cues[2] - 4;
  const gone = io((f - change) / 12), p = s(change + 3, 12, 140);
  const W = 860, H = (W * 323) / 326, GAP = 44;
  const slide = io((f - change - 34) / 16) + io((f - change - 60) / 16);
  const old = 880 / 390;
  const tag = (t: string, bg: string, c: string): React.ReactNode => <div style={{ ...text, position: "absolute", left: -34, top: -84, zIndex: 3, fontSize: 60, color: c, background: bg, border: `8px solid ${INK}`, borderRadius: 99, padding: "4px 38px 12px", transform: "rotate(-5deg)" }}>{t}</div>;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="big" no={1} lines={[{ t: "ホームのグラフが", size: 92 }, { t: "見やすく！", size: 138, hl: "#fff" }]} />
      {f < change + 14 ? (
        <div style={{ position: "absolute", left: 100, top: 690, width: 880, transform: `translateX(${-gone * 1200}px) rotate(${-gone * 10}deg) scale(${s(2)})` }}>
          {tag("まえ", "#fff", "#8a6b7c")}
          <div style={{ position: "relative", height: 800, overflow: "hidden", borderRadius: 44, border: "8px solid #fff", background: PALE, filter: "saturate(0.55)" }}>
            <Img src={staticFile("shots/intro/home.jpg")} style={{ position: "absolute", left: -8, top: -828 * old, width: 390 * old }} />
          </div>
        </div>
      ) : null}
      {f >= change + 3 ? (
        <div style={{ position: "absolute", left: 540 - W / 2, top: 670, transform: `scale(${0.4 + 0.6 * p})`, opacity: Math.min(1, p * 3) }}>
          {tag("いま", POP, INK)}
          {["big1", "big2", "big6"].map((n, i) => (
            <Img key={n} src={up(n)} style={{ position: "absolute", left: (i - slide) * (W + GAP), top: 0, width: W, height: H, filter: "drop-shadow(0 22px 26px rgba(120,30,80,0.24))" }} />
          ))}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1560, display: "flex", gap: 18, justifyContent: "center", opacity: s(change + 20) }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: Math.round(slide) === i ? 70 : 24, height: 24, borderRadius: 12, background: Math.round(slide) === i ? HOT : "#fff" }} />)}
      </div>
    </AbsoluteFill>
  );
};

const Row: React.FC = () => {
  const { f, s, bye } = useScene("row");
  const W = 1000, RH = (W * 77) / 360;
  const mark = T.row.cues[3];
  // 上位3枚はどれも下がり気味なので、上がっている6位まで送って見せる
  const scroll = io((f - T.row.cues[2] - 2) / 24) * 3 * RH;
  const tri = (n: number, t: string, c: string, x: number) => <div style={{ ...text, position: "absolute", left: x, top: 1330, fontSize: 66, color: "#fff", background: c, borderRadius: 99, padding: "8px 44px 18px", border: `8px solid ${INK}`, transform: `scale(${s(n, 10, 180)})` }}>{t}</div>;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="row" no={2} lines={[{ t: "総合ランキングに", size: 92 }, { t: "ミニグラフ！", size: 132, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: 40, top: 640, width: W, height: RH * 3 + 4 }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 40, background: "#fff", transform: `translateX(${(1 - s(4)) * 1100}px)` }}>
          <div style={{ transform: `translateY(${-scroll}px)` }}>
            {[1, 2, 3, 4, 5, 6].map((n) => <Img key={n} src={up(`row${n}`)} style={{ width: W, height: RH, display: "block" }} />)}
          </div>
        </div>
        {/* グラフの列だけ囲む */}
        <div style={{ position: "absolute", left: 560, top: -14, width: 206, height: RH * 3 + 28, border: `11px solid ${HOT}`, borderRadius: 38, boxSizing: "border-box", opacity: Math.min(1, s(T.row.cues[1]) * 2), transform: `scale(${1.5 - 0.5 * s(T.row.cues[1])})` }} />
      </div>
      {tri(mark, "▲ 上がった", HOT, 90)}
      {tri(T.row.cues[4], "▼ 下がった", "#4a78dd", 560)}
    </AbsoluteFill>
  );
};

const Coord: React.FC = () => {
  const { f, s, bye } = useScene("coord");
  const W = 880, H = (W * 211) / 300, q = T.coord.cues[3];
  const slide = io((f - q - 26) / 16);
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="coord" no={3} lines={[{ t: "コーデ一式そろえると", size: 86 }, { t: "いくら？", size: 146, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: 100, top: 660, transform: `translateY(${(1 - s(6)) * 1100}px)` }}>
        {[1, 2].map((n, i) => <Img key={n} src={up(`coord${n}`)} style={{ position: "absolute", left: (i - slide) * (W + 50), top: 0, width: W, height: H, filter: "drop-shadow(0 20px 22px rgba(120,80,0,0.22))" }} />)}
      </div>
      <div style={{ ...text, position: "absolute", left: 0, right: 0, top: 1330, display: "flex", justifyContent: "center" }}>
        <div style={{ fontSize: 60, background: "#fff", border: `8px solid ${INK}`, borderRadius: 99, padding: "10px 46px 20px", boxShadow: `0 12px 0 ${INK}`, transform: `scale(${s(q, 10, 170)})` }}>
          {slide < 0.5 ? "オーロラキス" : "ローズボンボン"} 4枚で <span style={{ color: HOT, fontSize: 84 }}>{slide < 0.5 ? "7,870円" : "3,880円"}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const POD0 = 8;
const Pod: React.FC = () => {
  const { s, bye } = useScene("pod");
  const K = 2.62, t0 = POD0;
  // 撮った順は 2位・1位・3位
  const P = [{ n: 1, no: 2, w: 108, h: 303, d: 10, c: "#9aa3b1" }, { n: 2, no: 1, w: 130, h: 325, d: 20, c: "#d4a514" }, { n: 3, no: 3, w: 108, h: 303, d: 0, c: "#b8743f" }];
  const total = P.reduce((a, p) => a + p.w * K, 0) + 24 * 2;
  let x = 540 - total / 2;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="pod" no={4} lines={[{ t: "ランキングは", size: 92 }, { t: "表彰台に！", size: 138, hl: "#fff" }]} />
      {P.map((p) => {
        const left = x; x += p.w * K + 24;
        const q = s(t0 + p.d, 12, 120);
        return (
          <div key={p.n} style={{ position: "absolute", left, top: 1480 - p.h * K, width: p.w * K, transform: `translateY(${(1 - q) * 1300}px)` }}>
            <Img src={up(`pod${p.n}`)} style={{ width: "100%", display: "block" }} />
            <div style={{ ...text, position: "absolute", left: "50%", top: -40, marginLeft: -48, width: 96, height: 96, borderRadius: 48, background: p.c, border: "8px solid #fff", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, color: "#fff", paddingBottom: 6 }}>{p.no}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** コメントのお願い。例の吹き出しは「たとえば」と書いて、来たコメントに見えないようにする */
const EXAMPLES = [{ t: "お気に入りの合計金額が見たい", x: 70, y: 640, r: -3 }, { t: "値下がりを知らせてほしい", x: 250, y: 790, r: 2.5 }, { t: "ここが見にくい！", x: 110, y: 940, r: -2 }];
const Ask: React.FC = () => {
  const { f, s, bye } = useScene("ask");
  const word = "こんな機能がほしい！", box = T.ask.cues[6] - 6;
  const typed = word.slice(0, Math.max(0, Math.floor((f - box - 8) / 3)));
  const bounce = Math.abs(Math.sin((f - box) / 7)) * 26;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="ask" color="#fff" lines={[{ t: "ほしい機能、", size: 112 }, { t: "おしえてね！", size: 150 }]} />
      <div style={{ ...text, position: "absolute", left: 80, top: 556, fontSize: 48, color: INK, background: POP, borderRadius: 99, padding: "4px 30px 12px", transform: `scale(${s(12)})` }}>たとえば</div>
      {EXAMPLES.map((e, i) => {
        const p = s(18 + i * 13, 11, 160);
        return <div key={e.t} style={{ ...text, position: "absolute", left: e.x, top: e.y, fontSize: 54, background: "#fff", borderRadius: i % 2 ? "50px 50px 10px 50px" : "50px 50px 50px 10px", padding: "20px 42px 30px", transform: `scale(${p}) rotate(${e.r + Math.sin(f / 14 + i) * 0.8}deg)`, transformOrigin: i % 2 ? "100% 100%" : "0 100%" }}>{e.t}</div>;
      })}
      <div style={{ position: "absolute", left: 70, right: 70, top: 1130, transform: `scale(${s(box, 11, 150)})` }}>
        <div style={{ ...text, height: 150, background: "#fff", border: `9px solid ${INK}`, borderRadius: 99, boxShadow: `0 16px 0 ${INK}`, display: "flex", alignItems: "center", padding: "0 30px 0 48px", boxSizing: "border-box", fontSize: 60 }}>
          <span style={{ flex: 1, paddingBottom: 8 }}>{typed}<span style={{ color: HOT, opacity: Math.floor(f / 8) % 2 }}>|</span></span>
          <span style={{ width: 96, height: 96, borderRadius: 48, background: HOT, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={52} height={52} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20 V4 M5 11 L12 4 L19 11" /></svg>
          </span>
        </div>
        <div style={{ ...text, textAlign: "center", color: POP, fontSize: 84, marginTop: 34, transform: `translateY(${bounce}px)` }}>コメント欄へ！</div>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const { f, s } = useScene("end");
  const word = "カドソバ アイカツ";
  const typed = word.slice(0, Math.max(0, Math.floor((f - 24) / 4)));
  return (
    <>
      <Head k="end" lines={[{ t: "まいにち値段を更新中", size: 74 }, { t: "カドソバ", size: 170, hl: POP }]} />
      {["E2-65_ER_p1", "E2-40_ER_p1", "E1-30_ER_p1", "E2-18_ER_p1", "E1-01_PR_p1"].map((c, i) => {
        const k = i - 2, p = s(4 + i * 2);
        return <Img key={c} src={card(c)} style={{ position: "absolute", left: 410 + k * 168 * p, top: 540 + Math.abs(k) * 26 + (1 - p) * 700, width: 260, borderRadius: 18, border: "7px solid #fff", boxShadow: "0 12px 0 rgba(58,34,51,0.18)", zIndex: 5 - Math.abs(k), transform: `rotate(${k * 7 * p + Math.sin(f / 20 + i) * 1.2}deg)` }} />;
      })}
      <div style={{ position: "absolute", left: 90, right: 90, top: 1040, height: 150, transform: `scale(${s(16)})`, background: "#fff", border: `9px solid ${INK}`, borderRadius: 99, boxShadow: `0 16px 0 ${INK}`, display: "flex", alignItems: "center", gap: 30, padding: "0 48px", boxSizing: "border-box" }}>
        <svg width={66} height={66} viewBox="0 0 24 24" fill="none" stroke={HOT} strokeWidth={3.6} strokeLinecap="round"><circle cx={10} cy={10} r={7} /><path d="M15.5 15.5 L21.5 21.5" /></svg>
        <div style={{ ...text, fontSize: 78, paddingBottom: 8 }}>{typed}<span style={{ color: HOT, opacity: Math.floor(f / 8) % 2 }}>|</span></div>
      </div>
      <div style={{ ...text, position: "absolute", left: 0, right: 0, top: 1250, textAlign: "center", opacity: out((f - 22) / 12) }}>
        <div style={{ fontSize: 62, color: HOT }}>kadosoba.com/aikatsu</div>
        <div style={{ fontSize: 25, marginTop: 22, lineHeight: 1.6, color: "#8a6b7c" }}>値段は{DAY}のサイトの表示（参考値）<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ</div>
      </div>
    </>
  );
};

const VIEW: Record<Key, React.FC> = { hook: Hook, big: Big, row: Row, coord: Coord, pod: Pod, ask: Ask, end: End };
const SFX: [string, number, number][] = [
  ["sfx-tap", T.hook.cues[1], 0.7], ["sfx-pop", T.hook.cues[1] + 1, 0.6],
  ...SC.slice(1).map((s): [string, number, number] => ["sfx-swoosh", s.from - 4, 0.45]),
  ["sfx-pop", T.big.from + T.big.cues[2] - 1, 0.6], ["sfx-pop", T.row.from + T.row.cues[1], 0.5], ["sfx-pop", T.row.from + T.row.cues[3], 0.5], ["sfx-pop", T.row.from + T.row.cues[4], 0.5],
  ["sfx-pop", T.coord.from + T.coord.cues[3], 0.55], ...[0, 10, 20].map((d): [string, number, number] => ["sfx-pop", T.pod.from + POD0 + 2 + d, 0.45]),
  ...[18, 31, 44].map((d): [string, number, number] => ["sfx-pop", T.ask.from + d, 0.45]), ["sfx-tap", T.ask.from + T.ask.cues[6] - 6, 0.6], ["sfx-pop", T.end.from + 17, 0.45],
];

export const CmUpdate: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: HOT }}>
      {/* 自作の曲（YouTube でも著作権の心配がない） */}
      <Audio src={staticFile("audio/bgm-long-a.mp3")} volume={(x) => 0.22 * interpolate(x, [UPDATE_FRAMES - 45, UPDATE_FRAMES - 2], [1, 0], clamp)} />
      {SFX.map(([n, from, v], i) => <Sequence key={i} from={from} durationInFrames={15}><Audio src={staticFile(`audio/${n}.wav`)} volume={v} /></Sequence>)}
      {SC.map((s) => <Sequence key={s.key} from={s.from + tl.lead}><Audio src={staticFile(`audio/narr-up-${s.key}.wav`)} /></Sequence>)}
      <VF.Provider value={f}>
        <Bg />
        {SC.map((s) => { const V = VIEW[s.key]; return f >= s.from && f < s.from + s.dur ? <V key={s.key} /> : null; })}
      </VF.Provider>
    </AbsoluteFill>
  );
};
