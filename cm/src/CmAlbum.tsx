import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import tl from "./album-timeline.json";
import shots from "./album-shots.json";
import { fontFamily } from "./common";
import { CUTE, Dots, HOT, INK, PALE, POP, SEXY, VF, card, clamp, io, out } from "./CmIntro";

/*
 * 「アルバム機能」の紹介（縦型 1080×1920、約49秒）。2027-01-01（ユーザー指示「このアルバム機能の実装を動画にしたい
 * 1月1日アップデートしたよって」）。部品は本物のサイトから撮る（tools/shoot_album.js → public/shots/album、リポジトリには入れない）。
 * 冒頭の日付は消し、LINE の場面を足した（同日、ユーザー指示「1月1日は消して」「LINEの登録の説明も少し」「個人情報も取らないよって」）。大事なものは 上 150〜下 1440px。
 * 本棚・バインダーの新しいボタン・交換カードに合わせて作り直した（同日、「これで動画作成して！みんなに伝わるようにね」）。
 */
type Key = "hook" | "sum" | "put" | "flip" | "all" | "trade" | "line" | "end";
const SC = tl.scenes as { key: Key; from: number; dur: number; cues: number[] }[];
const T = Object.fromEntries(SC.map((s) => [s.key, s])) as Record<Key, (typeof SC)[number]>;
export const ALBUM_FRAMES = tl.frames;
const BG: Record<Key, string> = { hook: HOT, put: CUTE, flip: SEXY, all: "#bfe3fb", sum: "#ffd3e5", trade: POP, line: "#bdf0cd", end: PALE };
const CUE_NO = 6; // 「名前や」の声の始まり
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
const PUT0 = T.put.cues[6], STEP = 8, PRESS = T.put.cues[4] - 2; // 「持っている」「押して」の声の始まり
const Put: React.FC = () => {
  const { f, s, bye } = useScene("put");
  const n = Math.min(9, Math.max(0, Math.floor((f - PUT0) / STEP) + 1));
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="put" lines={[{ t: "登録はかんたん！", size: 88 }, { t: "タップするだけ！", size: 126, hl: "#fff" }]} />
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
      {f < PUT0 + 8 ? (
        <div style={{ position: "absolute", zIndex: 8, left: 190, top: 1130, width: 700, opacity: 1 - io((f - PUT0 + 4) / 10), transform: `scale(${s(14, 10, 160) * (1 - 0.1 * Math.max(0, 1 - Math.abs(f - PRESS - 2) / 5)) * (1 + 0.025 * Math.sin(f / 4))})`, filter: "drop-shadow(0 18px 20px rgba(150,20,80,0.4))" }}>
          <Img src={shot("bulk")} style={{ width: "100%", display: "block" }} />
          {f >= PRESS && f < PRESS + 16 ? <div style={{ position: "absolute", left: 250, top: 0, width: 200, height: 200, borderRadius: 999, border: "16px solid #fff", boxSizing: "border-box", opacity: 1 - (f - PRESS) / 16, transform: `scale(${0.4 + (f - PRESS) / 9})` }} /> : null}
        </div>
      ) : null}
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

/** 本棚: 総資産と%を数え上げ、棚に弾ごとのバインダーが立つ。本は本物の画面 */
const SUM_AT = T.sum.cues[4] + 2, PCT_AT = T.sum.cues[6] - 4; // 「総資産も」「何パーセント」の声の始まり
const Sum: React.FC = () => {
  const { f, s, bye } = useScene("sum");
  const [bw, bh] = shots.book, k = 322 / bw, shelf = 1395;
  const yen = Math.round((shots.total * io((f - SUM_AT) / 32)) / 10) * 10, pct = Math.round(shots.pct * io((f - PCT_AT) / 24));
  const pop = (at: number) => 1 + Math.max(0, 1 - Math.abs(f - at) / 7) * 0.14;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="sum" lines={[{ t: "持っているカードが", size: 84 }, { t: "本棚にならぶ！", size: 132, hl: "#fff" }]} />
      <div style={{ position: "absolute", left: 50, right: 50, top: 478, height: 262, borderRadius: 50, background: "#fff", boxShadow: "0 18px 24px rgba(190,50,120,0.2)", transform: `scale(${s(SUM_AT - 12)})` }}>
        <div style={{ ...text, position: "absolute", left: 48, top: 26, fontSize: 42, color: "#8a6b7c" }}>わたしの総資産</div>
        <div style={{ ...text, position: "absolute", left: 46, top: 74, fontSize: 112, lineHeight: 1.15, color: "#e8408a", transformOrigin: "0 60%", transform: `scale(${pop(SUM_AT + 33)})` }}>{yen.toLocaleString("ja-JP")}<span style={{ fontSize: 54 }}>円</span></div>
        <div style={{ ...text, position: "absolute", right: 48, top: 74, fontSize: 112, lineHeight: 1.15, transformOrigin: "100% 60%", opacity: Math.min(1, s(PCT_AT - 4) * 2), transform: `scale(${pop(PCT_AT + 25)})` }}>{pct}<span style={{ fontSize: 50 }}>%</span></div>
        <div style={{ ...text, position: "absolute", right: 48, top: 26, fontSize: 42, color: "#8a6b7c", opacity: s(PCT_AT - 4) }}>そろった</div>
        <div style={{ position: "absolute", left: 48, right: 48, top: 212, height: 26, borderRadius: 99, background: "#ffdbe9", overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 99, background: `linear-gradient(90deg, #ff8fbf, ${HOT})` }} /></div>
      </div>
      {[1, 2, 3].map((i) => {
        const p = s(4 + i * 7, 12, 120);
        return p ? <Img key={i} src={shot(`book${i}`)} style={{ position: "absolute", left: 42 + (i - 1) * 340, top: shelf - (bh - 12) * k, width: 322, transformOrigin: "50% 100%", transform: `translateY(${-Math.abs(1 - p) * 900}px) rotate(${(1 - p) * (i - 2 || 1) * 9}deg)` }} /> : null;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: shelf, height: 54, background: "linear-gradient(#fff, #ffe9f3 40%, #eeb0cc)", boxShadow: "0 24px 30px rgba(200,70,130,0.3)", transform: `scaleX(${s(0)})` }} />
    </AbsoluteFill>
  );
};

/** 交換カード: 譲・求を選ぶ（本物の画面）→ できあがった画像 */
const DONE = T.trade.cues[8] - 2; // 「エックスに」の声の始まり
const Trade: React.FC = () => {
  const { f, s, bye } = useScene("trade");
  const W = 960, h = (W * shots.side[1]) / shots.side[0], away = io((f - DONE + 8) / 12), p = s(DONE, 12, 120), ok = T.trade.cues[11] - 4;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head k="trade" lines={[{ t: "譲・求を選ぶだけ！", size: 88 }, { t: "交換カードも作れる", size: 108, hl: "#fff" }]} />
      {["give", "want"].map((n, i) => {
        const q = s((i ? T.trade.cues[5] : T.trade.cues[3]) - 6, 12, 130);
        return q && away < 1 ? <Img key={n} src={shot(n)} style={{ position: "absolute", left: 60, top: 500 + i * (h + 34), width: W, borderRadius: 48, boxShadow: "0 20px 26px rgba(120,80,0,0.25)", opacity: 1 - away, transform: `translateX(${(1 - q) * (i ? 1100 : -1100)}px) scale(${1 - away * 0.5})` }} /> : null;
      })}
      {f < T.trade.cues[3] - 2 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 640, display: "flex", justifyContent: "center", gap: 60, transform: `scale(${s(T.trade.cues[1] - 6, 9, 150)})` }}>
          {[["譲", HOT], ["求", "#7558dd"]].map(([t, c]) => <div key={t} style={{ ...text, width: 330, height: 330, borderRadius: 999, border: "14px solid #fff", background: c, color: "#fff", fontSize: 190, lineHeight: "285px", textAlign: "center", boxSizing: "border-box", boxShadow: "0 20px 26px rgba(120,80,0,0.25)" }}>{t}</div>)}
        </div>
      ) : null}
      {p ? <Img src={staticFile("shots/album/trade.jpg")} style={{ position: "absolute", left: 180, top: 478, width: 720, borderRadius: 30, border: "12px solid #fff", boxSizing: "border-box", boxShadow: "0 26px 34px rgba(120,80,0,0.35)", transform: `scale(${p}) rotate(${(1 - p) * -12 - 1.5}deg)` }} /> : null}
      <div style={{ position: "absolute", left: 90, right: 90, top: 1262, background: INK, border: "11px solid #fff", borderRadius: 60, padding: "12px 0 28px", textAlign: "center", transform: `scale(${s(ok, 10, 170)}) rotate(-2deg)` }}>
        <span style={{ ...text, color: "#fff", fontSize: 68 }}>Xに載せる画像が</span><span style={{ ...text, color: POP, fontSize: 88 }}>完成！</span>
      </div>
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

const NAV = T.end.cues[5]; // 「下のメニュー」の声の始まり
const End: React.FC = () => {
  const { f, s } = useScene("end");
  const word = "カドソバ アイカツ", typed = word.slice(0, Math.max(0, Math.floor((f - T.end.cues[2]) / 4)));
  return (
    <>
      <Head k="end" lines={[{ t: "下の「アルバム」から", size: 80 }, { t: "無料で使える！", size: 132, hl: POP }]} />
      {["E2-65_ER_p1", "E2-40_ER_p1", "E1-30_ER_p1", "E2-18_ER_p1", "E1-01_PR_p1"].map((c, i) => {
        const k = i - 2, p = s(4 + i * 2);
        return <Img key={c} src={card(c)} style={{ position: "absolute", left: 410 + k * 168 * p, top: 520 + Math.abs(k) * 26 + (1 - p) * 700, width: 260, borderRadius: 18, border: "7px solid #fff", boxShadow: "0 12px 0 rgba(58,34,51,0.18)", zIndex: 5 - Math.abs(k), transform: `rotate(${k * 7 * p + Math.sin(f / 20 + i) * 1.2}deg)` }} />;
      })}
      <div style={{ position: "absolute", left: 90, right: 90, top: 965, height: 140, transform: `scale(${s(16)})`, background: "#fff", border: `9px solid ${INK}`, borderRadius: 99, boxShadow: `0 16px 0 ${INK}`, display: "flex", alignItems: "center", gap: 30, padding: "0 48px", boxSizing: "border-box" }}>
        <svg width={66} height={66} viewBox="0 0 24 24" fill="none" stroke={HOT} strokeWidth={3.6} strokeLinecap="round"><circle cx={10} cy={10} r={7} /><path d="M15.5 15.5 L21.5 21.5" /></svg>
        <div style={{ ...text, fontSize: 78, paddingBottom: 8 }}>{typed}<span style={{ color: HOT, opacity: Math.floor(f / 8) % 2 }}>|</span></div>
      </div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 1150, transform: `translateY(${(1 - s(NAV)) * 900}px)` }}>
        <Img src={shot("nav")} style={{ width: "100%", display: "block", borderRadius: 34, boxShadow: "0 14px 24px rgba(160,60,110,0.3)" }} />
        <div style={{ position: "absolute", left: "70%", top: "50%", width: 190, height: 190, margin: "-95px 0 0 -95px", boxSizing: "border-box", borderRadius: 999, border: `12px solid ${HOT}`, opacity: s(NAV + 12), transform: `scale(${0.95 + 0.09 * Math.sin(f / 4)})` }} />
      </div>
      <div style={{ ...text, position: "absolute", left: 0, right: 0, top: 1355, textAlign: "center", opacity: out((f - 22) / 12) }}>
        <div style={{ fontSize: 50, color: HOT }}>kadosoba.com/aikatsu</div>
        <div style={{ fontSize: 25, marginTop: 8, lineHeight: 1.5, color: "#8a6b7c" }}>画面は見本のアルバムです。値段は2027年1月1日の参考値<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ</div>
      </div>
    </>
  );
};

const VIEW: Record<Key, React.FC> = { hook: Hook, put: Put, flip: Flip, all: All, trade: Trade, sum: Sum, line: Line, end: End };
const SFX: [string, number, number][] = [
  ["sfx-tap", 8, 0.7], ["sfx-pop", 9, 0.6],
  ...SC.slice(1).map((s): [string, number, number] => ["sfx-swoosh", s.from - 4, 0.45]),
  ...Array.from({ length: 9 }, (_, i): [string, number, number] => ["sfx-pop", T.put.from + PUT0 + i * STEP, 0.42]),
  ...FLIPS.map((x): [string, number, number] => ["sfx-swoosh", T.flip.from + x, 0.6]),
  ["sfx-pop", T.all.from + T.all.cues[2] - 14, 0.5], ["sfx-pop", T.all.from + T.all.cues[2], 0.5], ...[11, 18, 25].map((d): [string, number, number] => ["sfx-tap", T.sum.from + d + 5, 0.4]), ["sfx-pop", T.sum.from + SUM_AT + 32, 0.6], ["sfx-pop", T.sum.from + PCT_AT + 24, 0.6], ["sfx-tap", T.put.from + PRESS, 0.7],
  ["sfx-pop", T.trade.from + T.trade.cues[1] - 4, 0.5], ["sfx-swoosh", T.trade.from + T.trade.cues[3] - 6, 0.5], ["sfx-swoosh", T.trade.from + T.trade.cues[5] - 6, 0.5], ["sfx-pop", T.trade.from + DONE + 2, 0.6], ["sfx-tap", T.trade.from + T.trade.cues[11] - 2, 0.7], ["sfx-pop", T.end.from + NAV + 12, 0.5], ["sfx-pop", T.end.from + 17, 0.45],
];

const JOIN = 1372;
export const CmAlbum: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: HOT }}>
      {/* ほかのアイカツの動画と同じ曲（2027-01-01、ユーザー指示「アイカツのbgmにしてよ」）。曲が46.7秒で動画より短いので、終わる前に曲の途中へ重ねてつなぐ */}
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} volume={(x) => 0.22 * interpolate(x, [JOIN, JOIN + 24], [1, 0], clamp)} />
      <Sequence from={JOIN}><Audio src={staticFile("audio/bgm-aikatsu.mp3")} trimBefore={600} volume={(x) => 0.22 * interpolate(x, [0, 24, ALBUM_FRAMES - JOIN - 40, ALBUM_FRAMES - JOIN - 2], [0, 1, 1, 0], clamp)} /></Sequence>
      {SFX.map(([n, from, v], i) => <Sequence key={i} from={from} durationInFrames={15}><Audio src={staticFile(`audio/${n}.wav`)} volume={v} /></Sequence>)}
      {SC.map((s) => <Sequence key={s.key} from={s.from + tl.lead}><Audio src={staticFile(`audio/narr-al-${s.key}.wav`)} /></Sequence>)}
      <VF.Provider value={f}>
        <Bg />
        {SC.map((s) => { const V = VIEW[s.key]; return f >= s.from && f < s.from + s.dur ? <V key={s.key} /> : null; })}
      </VF.Provider>
    </AbsoluteFill>
  );
};
