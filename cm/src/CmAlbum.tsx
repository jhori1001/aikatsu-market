import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import tl from "./album-timeline.json";
import shots from "./album-shots.json";
import { fontFamily } from "./common";
import { CUTE, Dots, HOT, INK, PALE, POP, SEXY, VF, card, clamp, io, out } from "./CmIntro";

/*
 * 「アルバム機能」の紹介（縦型 1080×1920、約37秒）。2027-01-01（ユーザー指示「このアルバム機能の実装を動画にしたい
 * 1月1日アップデートしたよって」）。部品は本物のサイトから撮る（tools/shoot_album.js → public/shots/album、リポジトリには入れない）。
 * 冒頭の日付は消し、LINE の場面を足した（同日、ユーザー指示「1月1日は消して」「LINEの登録の説明も少し」「個人情報も取らないよって」）。大事なものは 上 150〜下 1440px。
 */
type Key = "hook" | "sum" | "put" | "flip" | "all" | "line" | "end";
const SC = tl.scenes as { key: Key; from: number; dur: number; cues: number[] }[];
const T = Object.fromEntries(SC.map((s) => [s.key, s])) as Record<Key, (typeof SC)[number]>;
export const ALBUM_FRAMES = tl.frames;
const BG: Record<Key, string> = { hook: HOT, put: CUTE, flip: SEXY, all: "#bfe3fb", sum: "#ffd3e5", line: "#bdf0cd", end: PALE };
const CUE_NO = 6; // 「名前や」の声の始まり
const HANG0 = 52, HANG_CUE = 4, TAP_CUE = 5; // 「自慢の」「タップ」の声の始まり
const shot = (n: string) => staticFile(`shots/album/${n}.png`);
const text: React.CSSProperties = { fontFamily, fontWeight: 900, color: INK, whiteSpace: "nowrap" };

const useScene = (k: Key) => {
  const f = useCurrentFrame() - T[k].from;
  const { fps } = useVideoConfig();
  const s = (d: number, damping = 13, stiffness = 130) => (f < d ? 0 : spring({ frame: f - d, fps, config: { damping, stiffness } }));
  return { f, s, bye: k === "end" ? 0 : io((f - T[k].dur + 8) / 8) };
};

const Head: React.FC<{ k: Key; lines: { t: string; size: number; hl?: string }[] }> = ({ k, lines }) => {
  const { f, bye } = useScene(k);
  return (
    <div style={{ position: "absolute", top: 165, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", opacity: 1 - bye }}>
      {lines.map((l, i) => {
        const p = out((f - 3 - i * 5) / 13), m = out((f - 17 - i * 5) / 13);
        return (
          <div key={l.t} style={{ overflow: "hidden", padding: "2px 24px 10px" }}>
            <div style={{ ...text, position: "relative", fontSize: l.size, lineHeight: 1.18, transform: `translateY(${(1 - p) * 115}%)` }}>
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

// ---------------------------------------------------------------- バインダー
const [, , BW, BH] = shots.bd, K = 2.42, BX = 540 - (BW * K) / 2 + 10, BY = 500;
const SHADOW = "drop-shadow(0 26px 30px rgba(90,20,70,0.3))";
const Full: React.FC<{ n: string }> = ({ n }) => <Img src={shot(n)} style={{ position: "absolute", left: 0, top: 0, width: BW * K, height: BH * K }} />;

const Hook: React.FC = () => {
  const { f, s, bye } = useScene("hook");
  const hit = 8, p = s(hit, 9, 190), shake = f >= hit ? Math.max(0, 1 - (f - hit) / 9) : 0;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <div style={{ ...text, position: "absolute", top: 185, left: 0, right: 0, textAlign: "center", color: "#fff", transform: `scale(${s(-8)})` }}>
        <div style={{ display: "inline-block", fontSize: 58, color: INK, background: POP, borderRadius: 99, padding: "4px 46px 14px", border: `8px solid ${INK}`, transform: "rotate(-3deg)" }}>アイカツカードの相場サイト</div>
        <div style={{ fontSize: 150, lineHeight: 1.25 }}>カド<span style={{ color: POP }}>ソバ</span></div>
      </div>
      <AbsoluteFill style={{ transform: `translate(${Math.sin(f * 2.4) * shake * 16}px, ${Math.cos(f * 3.1) * shake * 12}px)` }}>
        <div style={{ position: "absolute", left: BX, top: BY + 20, width: BW * K, height: BH * K, filter: SHADOW, transform: `translateY(${(1 - s(2, 14, 90)) * 1400}px) rotate(${-4 + Math.sin(f / 18) * 1.2}deg) scale(0.9)` }}>
          <Full n="bd1" /><Full n="rings" />
        </div>
        {f >= hit ? (
          <div style={{ position: "absolute", left: 50, right: 50, top: 1090, transform: `scale(${2 - p}) rotate(${-4 * p}deg)`, background: INK, border: "13px solid #fff", borderRadius: 60, padding: "16px 0 34px", textAlign: "center" }}>
            <div style={{ ...text, color: POP, fontSize: 148, lineHeight: 1.15 }}>アルバム機能</div>
            <div style={{ ...text, color: "#fff", fontSize: 72, lineHeight: 1.15 }}>実装しました！</div>
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 空のポケットに、タップで1枚ずつ入っていく */
const PUT0 = T.put.cues[TAP_CUE] - 2, STEP = 9;
const Put: React.FC = () => {
  const { f, s, bye } = useScene("put");
  const n = Math.min(9, Math.max(0, Math.floor((f - PUT0) / STEP) + 1));
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="put" lines={[{ t: "引き出しを開けて", size: 84 }, { t: "タップするだけ！", size: 126, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: BX, top: BY, width: BW * K, height: BH * K, filter: SHADOW, transform: `scale(${0.6 + 0.4 * s(0)})` }}>
        <Full n="empty" />
        {shots.pockets.map(([x, y, w, h], i) => {
          const t = f - PUT0 - i * STEP;
          if (t < 0) return null;
          const q = spring({ frame: t, fps: 30, config: { damping: 11, stiffness: 190 } });
          return (
            <React.Fragment key={i}>
              <div style={{ position: "absolute", zIndex: t < 10 ? 5 : 1, left: x * K, top: y * K, width: w * K, height: h * K, overflow: "hidden", borderRadius: 5 * K, opacity: Math.min(1, t / 3), transform: `translateY(${(1 - q) * -190}px) scale(${1 + (1 - q) * 0.35}) rotate(${(1 - q) * (i % 2 ? 10 : -10)}deg)` }}>
                <Img src={shot("bd1")} style={{ position: "absolute", left: -x * K, top: -y * K, width: BW * K, height: BH * K, maxWidth: "none" }} />
              </div>
              {t < 12 ? <div style={{ position: "absolute", zIndex: 6, left: (x + w / 2) * K - 70, top: (y + h / 2) * K - 70, width: 140, height: 140, borderRadius: 99, border: `12px solid ${HOT}`, boxSizing: "border-box", opacity: 1 - t / 12, transform: `scale(${0.4 + t / 9})` }} /> : null}
            </React.Fragment>
          );
        })}
        <Full n="rings" />
      </div>
      {n ? <div style={{ ...text, position: "absolute", right: 46, top: 440, zIndex: 9, fontSize: 92, color: "#fff", background: HOT, border: "9px solid #fff", borderRadius: 99, padding: "2px 42px 16px", transform: `rotate(6deg) scale(${1 + Math.max(0, 1 - ((f - PUT0) % STEP) / 5) * (n < 9 ? 0.14 : 0)})` }}>{n}枚</div> : null}
    </AbsoluteFill>
  );
};

const FLIPS = [26, 70], FD = 24;
const Flip: React.FC = () => {
  const { f, bye } = useScene("flip");
  const [sx, sy, sw, sh] = shots.sheet;
  const page = f < FLIPS[0] ? 1 : f < FLIPS[1] ? 2 : 3;
  const start = FLIPS[page - 2], t = page > 1 ? (f - start) / FD : 1, e = io(t);
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="flip" lines={[{ t: "ページをめくれば", size: 84 }, { t: "本物みたい！", size: 142, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: BX, top: BY, width: BW * K, height: BH * K }}>
        <div style={{ position: "absolute", inset: 0, filter: SHADOW }}><Full n={`bd${page}`} /></div>
        {t < 1 ? (
          <div style={{ position: "absolute", inset: 0, perspective: 2600 }}>
            <Img src={shot(`sheet${page - 1}`)} style={{ position: "absolute", left: sx * K, top: sy * K, width: sw * K, height: sh * K, transformOrigin: "0 50%", transform: `rotateY(${-118 * e}deg)`, opacity: 1 - Math.max(0, (e - 0.8) / 0.2), filter: `brightness(${1 - 0.16 * Math.sin(e * Math.PI)})` }} />
          </div>
        ) : null}
        <Full n="rings" />
      </div>
    </AbsoluteFill>
  );
};

const All: React.FC = () => {
  const { f, s, bye } = useScene("all");
  const W = 940, kk = W / shots.all[0], H = 930, mark = T.all.cues[2];
  const y = io((f - 10) / (T.all.dur - 30)) * (shots.all[1] * kk - H) * 0.62;
  const tag = (d: number, t: string, bg: string, c: string, x: number): React.ReactNode => <div style={{ ...text, position: "absolute", left: x, top: 1360, fontSize: 52, color: c, background: bg, borderRadius: 99, padding: "8px 42px 18px", border: `8px solid ${INK}`, transform: `scale(${s(d, 10, 180)})` }}>{t}</div>;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="all" lines={[{ t: "「全体を見る」で", size: 88 }, { t: "足りないカードがわかる！", size: 80, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: 540 - W / 2, top: 490, width: W, height: H, overflow: "hidden", borderRadius: 50, border: "10px solid #fff", boxSizing: "border-box", background: "#fff", boxShadow: "0 24px 30px rgba(30,70,110,0.22)", transform: `translateY(${(1 - s(2)) * 1300}px)` }}>
        <Img src={shot("all")} style={{ position: "absolute", left: -10, top: -y, width: W }} />
      </div>
      {tag(mark - 14, "色つき＝もってる", HOT, "#fff", 50)}
      {tag(mark, "うすい＝まだ", "#fff", INK, 600)}
    </AbsoluteFill>
  );
};

/** クローゼット: 鏡に総資産（数え上げ）、ハンガーに高いカード、下に引き出し */
const Closet: React.FC<{ f: number; s: (d: number, damping?: number, stiffness?: number) => number; y: number; at: number; hang: number; drawer: number }> = ({ f, s, y, at, hang, drawer }) => {
  const [mw, mh, sy, sh] = shots.mirror, k = 820 / mw, [hw, hh] = shots.hang, hk = 246 / hw;
  const n = Math.round((shots.total * io((f - at) / 30)) / 10) * 10, x0 = 540 - (mw * k) / 2;
  const ry = y + mh * k + 62;
  return (
    <>
      <div style={{ position: "absolute", left: x0, top: y, width: mw * k, height: mh * k, transform: `scale(${s(at - 10)})` }}>
        <Img src={shot("mirror")} style={{ position: "absolute", left: -8 * k, top: -30 * k, width: (mw + 16) * k }} />
        <div style={{ ...text, position: "absolute", left: 0, right: 0, top: sy * k, height: sh * k, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 112, color: "#e8408a", transform: `scale(${1 + Math.max(0, 1 - Math.abs(f - at - 32) / 7) * 0.13})` }}>{n.toLocaleString("ja-JP")}<span style={{ fontSize: 54, marginTop: 34 }}>円</span></div>
      </div>
      <div style={{ position: "absolute", left: 26, right: 26, top: ry + 8, height: 26, borderRadius: 20, background: "linear-gradient(#ffe7a8, #e7a93c 60%, #f7d27e)", boxShadow: "0 12px 20px rgba(150,80,40,0.28)", transform: `scaleX(${s(hang - 12)})` }} />
      {[1, 2, 3, 4].map((i) => {
        const p = s(hang + (i - 1) * 6, 9, 120);
        return p ? <Img key={i} src={shot(`hang${i}`)} style={{ position: "absolute", left: 34 + (i - 1) * 255, top: ry, width: hw * hk, height: hh * hk, transformOrigin: "50% 20px", transform: `translateY(${(1 - p) * -700}px) rotate(${Math.sin((f - hang) / 11 + i * 1.7) * 2.4}deg)` }} /> : null;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: ry + hh * hk + 26, bottom: 0, background: "linear-gradient(#fff, #ffeaf3)", borderTop: "26px solid #ffbfd9", transform: `translateY(${(1 - s(drawer)) * 900}px)` }}>
        <Img src={shot("drawer")} style={{ position: "absolute", left: 60, top: 34, width: 960 }} />
      </div>
    </>
  );
};

const Sum: React.FC = () => {
  const { f, s, bye } = useScene("sum");
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="sum" lines={[{ t: "わたしの総資産が", size: 88 }, { t: "ひと目でわかる！", size: 122, hl: "#fff" }]} />
      <Closet f={f} s={s} y={500} at={14} hang={HANG0} drawer={T.sum.cues[HANG_CUE] + 14} />
    </AbsoluteFill>
  );
};

/** LINE ログインの説明。箱は本物の画面 */
const Line: React.FC = () => {
  const { s, bye } = useScene("line");
  const W = 960, no = T.line.cues[CUE_NO] - 4;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="line" lines={[{ t: "LINEでログインすれば", size: 84 }, { t: "機種変更しても安心！", size: 100, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: 540 - W / 2, top: 560, width: W, boxSizing: "border-box", padding: "44px 40px 40px", borderRadius: 50, background: "#fff", boxShadow: "0 20px 26px rgba(0,90,40,0.2)", transform: `scale(${0.5 + 0.5 * s(3)})`, opacity: Math.min(1, s(3) * 2) }}>
        <Img src={shot("line")} style={{ width: "100%", display: "block" }} />
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 1010, background: INK, border: "11px solid #fff", borderRadius: 50, padding: "20px 0 34px", textAlign: "center", transform: `scale(${s(no, 10, 170)}) rotate(-2deg)` }}>
        <div style={{ ...text, color: "#fff", fontSize: 58 }}>名前・メールなどの</div>
        <div style={{ ...text, color: POP, fontSize: 88, lineHeight: 1.2 }}>個人情報は取りません</div>
      </div>
      <div style={{ ...text, position: "absolute", left: 0, right: 0, top: 1315, textAlign: "center", fontSize: 46, opacity: s(no + 14) }}>ログインしなくても使えます</div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const { f, s } = useScene("end");
  const word = "カドソバ アイカツ", typed = word.slice(0, Math.max(0, Math.floor((f - T.end.cues[2]) / 4)));
  return (
    <>
      <Head k="end" lines={[{ t: "自分だけのアルバムを作ろう", size: 72 }, { t: "無料で使える！", size: 132, hl: POP }]} />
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
        <div style={{ fontSize: 25, marginTop: 22, lineHeight: 1.6, color: "#8a6b7c" }}>画面は見本のアルバムです。値段は2027年1月1日の参考値<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ</div>
      </div>
    </>
  );
};

const VIEW: Record<Key, React.FC> = { hook: Hook, put: Put, flip: Flip, all: All, sum: Sum, line: Line, end: End };
const SFX: [string, number, number][] = [
  ["sfx-tap", 8, 0.7], ["sfx-pop", 9, 0.6],
  ...SC.slice(1).map((s): [string, number, number] => ["sfx-swoosh", s.from - 4, 0.45]),
  ...Array.from({ length: 9 }, (_, i): [string, number, number] => ["sfx-pop", T.put.from + PUT0 + i * STEP, 0.42]),
  ...FLIPS.map((x): [string, number, number] => ["sfx-swoosh", T.flip.from + x, 0.6]),
  ["sfx-pop", T.all.from + T.all.cues[2] - 14, 0.5], ["sfx-pop", T.all.from + T.all.cues[2], 0.5], ["sfx-pop", T.sum.from + 46, 0.6], ...[0, 6, 12, 18].map((d): [string, number, number] => ["sfx-pop", T.sum.from + HANG0 + 4 + d, 0.45]), ["sfx-pop", T.end.from + 17, 0.45],
];

export const CmAlbum: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: HOT }}>
      <Audio src={staticFile("audio/bgm-long-a.mp3")} volume={(x) => 0.22 * interpolate(x, [ALBUM_FRAMES - 45, ALBUM_FRAMES - 2], [1, 0], clamp)} />
      {SFX.map(([n, from, v], i) => <Sequence key={i} from={from} durationInFrames={15}><Audio src={staticFile(`audio/${n}.wav`)} volume={v} /></Sequence>)}
      {SC.map((s) => <Sequence key={s.key} from={s.from + tl.lead}><Audio src={staticFile(`audio/narr-al-${s.key}.wav`)} /></Sequence>)}
      <VF.Provider value={f}>
        <Bg />
        {SC.map((s) => { const V = VIEW[s.key]; return f >= s.from && f < s.from + s.dur ? <V key={s.key} /> : null; })}
      </VF.Provider>
    </AbsoluteFill>
  );
};
