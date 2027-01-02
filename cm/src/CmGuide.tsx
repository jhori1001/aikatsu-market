import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import tl from "./guide-timeline.json";
import { fontFamily } from "./common";

/*
 * サイト全体の使い方PV「カドソバすごろく」（縦型 1080×1920、約45秒）。2027-01-02（ユーザー指示「カドソバの全体の使い方PV動画を新しく作成」）。
 * 大きな1枚のすごろくの上を、コマがマスからマスへ進み、カメラが追いかける。1マス＝1つの機能。
 * 画面は本物のサイト（tools/shoot_guide.js → public/shots/guide、リポジトリには入れない）。数字は撮った日のもの。
 * 大事なものは 上 150〜下 1440px（アプリの表示に隠れないように）。
 */
type Key = "title" | "search" | "price" | "rank" | "idol" | "album" | "trade" | "goods" | "end";
const SC = tl.scenes as { key: Key; from: number; dur: number; cues: number[] }[];
const T = Object.fromEntries(SC.map((s) => [s.key, s])) as Record<Key, (typeof SC)[number]>;
export const GUIDE_FRAMES = tl.frames;

const INK = "#23395b", RED = "#ff4d6d", GOLD = "#ffcf3f";
const COLORS = ["#ff8fab", "#ffd166", "#8ecae6", "#b8a1ff", "#ffb07c"];
const io = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
const pop = (f: number, d = 11, s = 160) => (f < 0 ? 0 : spring({ frame: f, fps: 30, config: { damping: d, stiffness: s } }));
const txt = (size: number, color = INK): React.CSSProperties => ({ fontFamily, fontWeight: 900, fontSize: size, color, lineHeight: 1.2, whiteSpace: "nowrap" });

// ---------------------------------------------------------------- 盤（マスの中心）
const P: [number, number][] = [[-1250, -250], [450, 0], [1750, 1500], [250, 2350], [-1450, 2900], [-1250, 4750], [450, 5000], [1850, 6200], [200, 7300]];
/** マスのあいだをなめらかにつなぐ（i → i+1 の t のところ） */
const road = (i: number, t: number): [number, number] => {
  const q = (n: number) => P[Math.min(P.length - 1, Math.max(0, n))], [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  const h = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
  return [h(0), h(1)];
};
const TILES: [number, number, number][] = [];
for (let i = 0; i < P.length - 1; i++) for (let n = 0; n <= 7; n++) { const [x, y] = road(i, n / 8); TILES.push([x, y, i * 8 + n]); }
const LINE = TILES.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + `L${P[8][0]} ${P[8][1]}`;

const MOVE = 26;
/** いまの位置: 何番のマスから、どこまで進んだか */
const where = (f: number) => {
  let i = 0;
  SC.forEach((s, n) => { if (n && f >= s.from - 10) i = n; });
  const t = i ? io((f - SC[i].from + 10) / MOVE) : 0;
  return { i, t, pos: i ? road(i - 1, t) : P[0] };
};
const ALL = { x: 200, y: 3050, s: 0.212 };
const camera = (f: number) => {
  const { i, t, pos } = where(f), dip = Math.sin(t * Math.PI);
  let s = 1 - dip * 0.42, [x, y] = pos;
  if (i <= 1) { const k = i ? t : 0; x = ALL.x + (P[1][0] - ALL.x) * k; y = ALL.y + (P[1][1] - ALL.y) * k; s = ALL.s * (1 / ALL.s) ** k; }
  return { x, y, s };
};

const Cloud: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) => {
  const f = useCurrentFrame();
  return <svg width={420 * k} height={200 * k} viewBox="0 0 210 100" style={{ position: "absolute", left: x + Math.sin(f / 40 + x) * 26, top: y }}><path d="M50 82a28 28 0 0 1 2-56 40 40 0 0 1 72-6 30 30 0 0 1 44 20 22 22 0 0 1-4 42z" fill="#fff" opacity={0.85} /></svg>;
};
const Tree: React.FC<{ x: number; y: number; c: string }> = ({ x, y, c }) => (
  <svg width={190} height={240} viewBox="0 0 95 120" style={{ position: "absolute", left: x, top: y }}><rect x={41} y={78} width={13} height={38} rx={5} fill="#b98058" /><circle cx={47} cy={46} r={40} fill={c} /><circle cx={34} cy={36} r={7} fill="#fff" opacity={0.6} /><circle cx={60} cy={56} r={5} fill="#fff" opacity={0.6} /></svg>
);

const Board: React.FC = () => (
  <>
    <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={1} height={1}>
      <path d={LINE} fill="none" stroke="#3f8f74" strokeOpacity={0.25} strokeWidth={250} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 24)" />
      <path d={LINE} fill="none" stroke="#fff8e7" strokeWidth={236} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <svg width={215} height={300} viewBox="0 0 100 140" style={{ position: "absolute", left: P[8][0] - 330, top: P[8][1] - 250 }}><path d="M14 8v128" stroke="#fff" strokeWidth={8} strokeLinecap="round" /><path d="M16 12h74l-16 24 16 24H16z" fill={RED} stroke="#fff" strokeWidth={4} strokeLinejoin="round" /><text x={46} y={43} fontSize={20} fontWeight={900} fill="#fff" textAnchor="middle" fontFamily={fontFamily}>GOAL</text></svg>
    {TILES.map(([x, y, n]) => <div key={n} style={{ position: "absolute", left: x - 84, top: y - 84, width: 168, height: 168, borderRadius: 40, background: COLORS[n % 5], border: "12px solid #fff", boxSizing: "border-box", boxShadow: "0 10px 0 rgba(35,57,91,.16)" }} />)}
    {[[-2000, 700, "#5fc99b"], [-700, 1050, "#ff9eb5"], [2500, 300, "#5fc99b"], [1100, -900, "#5fc99b"], [-2300, 3900, "#ffc078"], [1100, 3700, "#5fc99b"], [2300, 4700, "#ff9eb5"], [-500, 6200, "#5fc99b"], [-1700, 6400, "#5fc99b"], [2400, 7300, "#ffc078"], [-2200, 1900, "#5fc99b"], [2500, 2900, "#5fc99b"]].map(([x, y, c], i) => <Tree key={i} x={x as number} y={y as number} c={c as string} />)}
    {[[-2100, -700, 1.6], [1500, -500, 1.4], [-600, 1600, 1.3], [1900, 3500, 1.7], [-2300, 5300, 1.4], [900, 6000, 1.2], [-1500, 7300, 1.7]].map(([x, y, k], i) => <Cloud key={i} x={x} y={y} k={k} />)}
  </>
);

/** コマ */
const Piece: React.FC = () => {
  const f = useCurrentFrame(), { i, t, pos } = where(f), moving = i > 0 && t > 0 && t < 1;
  const hop = moving ? Math.abs(Math.sin(t * Math.PI * 4)) * 190 : Math.abs(Math.sin(f / 9)) * 16;
  const k = Math.min(1, t) * (i ? 1 : 0), side = i === 8 ? 0 : i ? 1 : 0, big = i <= 1 ? 2.6 - 1.6 * (i ? t : 0) : 1;
  // マスに着いたら、画面のじゃまにならない左下に立つ
  const x = pos[0] + (moving ? -385 * side * k : -385 * side), y = pos[1] + (moving ? 615 * side * k : 615 * side);
  return (
    <div style={{ position: "absolute", left: x - 110, top: y - 250 - hop, transform: `scale(${big}) rotate(${moving ? Math.sin(t * 12) * 9 : Math.sin(f / 14) * 3}deg)`, transformOrigin: "50% 90%", zIndex: 5 }}>
      <svg width={220} height={290} viewBox="0 0 110 145" style={{ overflow: "visible", filter: "drop-shadow(0 10px 8px rgba(35,57,91,.3))" }}>
        <path d="M14 136c0-34 20-58 41-58s41 24 41 58c0 8-82 8-82 0z" fill={RED} stroke="#fff" strokeWidth={7} strokeLinejoin="round" />
        <path d="M55 96l4.5 9 10 1.5-7 7 1.6 10L55 119l-9.1 4.5 1.6-10-7-7 10-1.5z" fill={GOLD} />
        <circle cx={55} cy={46} r={38} fill="#ffe3cf" stroke="#fff" strokeWidth={7} />
        <path d="M18 44C18 4 92 4 92 44 80 26 66 34 55 24 44 34 30 26 18 44z" fill="#ffb92e" />
        <path d="M78 6l16-9 1 18-16 1zM78 6L64-4l0 18 15 2z" fill={RED} />
        <ellipse cx={42} cy={51} rx={4.5} ry={f % 80 < 4 ? 0.8 : 6.5} fill={INK} /><ellipse cx={68} cy={51} rx={4.5} ry={f % 80 < 4 ? 0.8 : 6.5} fill={INK} />
        <path d="M47 63q8 8 16 0" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" /><circle cx={32} cy={61} r={5} fill="#ff9eb5" /><circle cx={78} cy={61} r={5} fill="#ff9eb5" />
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------- マスの中身（1080×1920 の枠で書く）
type Shot = { img: string; from: number; y: [number, number]; span?: number };
type Station = { no: number; head: string; shots: Shot[]; note: string; noteAt: number; c: string };
const ST: Partial<Record<Key, Station>> = {
  search: { no: 1, head: "名前でさがす", shots: [{ img: "search", from: 0, y: [56, 180] }], note: "カード名・アイドル名でOK", noteAt: T.search.cues[3], c: "#ff8fab" },
  price: { no: 2, head: "いくらか見る", shots: [{ img: "price", from: 0, y: [95, 110] }, { img: "graph", from: T.price.cues[3], y: [100, 110] }], note: "毎朝7時に更新！", noteAt: T.price.cues[5], c: "#ffb703" },
  rank: { no: 3, head: "ランキング", shots: [{ img: "rank", from: 0, y: [110, 330] }], note: "高い順・値上がり・値下がり", noteAt: T.rank.cues[2], c: "#4ea8de" },
  idol: { no: 4, head: "推しのページ", shots: [{ img: "idol", from: 0, y: [100, 220] }, { img: "idol2", from: T.idol.cues[4], y: [95, 290] }], note: "全カードをまとめて", noteAt: T.idol.cues[5], c: "#9b7bff" },
  album: { no: 5, head: "アルバム", shots: [{ img: "binder", from: 0, y: [90, 180] }, { img: "album", from: T.album.cues[5], y: [90, 110] }], note: "枚数も総資産もわかる！", noteAt: T.album.cues[7], c: "#ff6f91" },
  trade: { no: 6, head: "交換カード", shots: [], note: "Xに載せる画像がすぐできる", noteAt: T.trade.cues[4], c: "#2ec4b6" },
  goods: { no: 7, head: "新商品・再販", shots: [{ img: "goods", from: 0, y: [90, 330] }], note: "発売日も再販もチェック！", noteAt: T.goods.cues[3], c: "#f77f00" },
};
const PW = 740, PH = 940, K = PW / 390;
const StationView: React.FC<{ k: Key; i: number }> = ({ k, i }) => {
  const g = useCurrentFrame(), s = ST[k]!, sc = T[k], f = g - sc.from;
  if (f < -14 || f > sc.dur + 20) return null;
  const cam = camera(g).s, show = pop(f - 2, 13, 130);
  return (
    <div style={{ position: "absolute", left: P[i][0] - 540, top: P[i][1] - 810, width: 1080, height: 1920, opacity: Math.min(1, Math.max(0, (cam - 0.45) * 6)) }}>
      <div style={{ position: "absolute", top: 165, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", transform: `scale(${pop(f + 2)})` }}>
        <div style={{ width: 176, height: 176, borderRadius: 99, background: s.c, border: "14px solid #fff", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", ...txt(112, "#fff"), paddingBottom: 12, boxShadow: "0 12px 0 rgba(35,57,91,.18)", zIndex: 1 }}>{s.no}</div>
        <div style={{ marginLeft: -56, background: "#fff", borderRadius: 36, padding: "16px 48px 26px 84px", ...txt(s.head.length > 6 ? 92 : 104), boxShadow: "0 12px 0 rgba(35,57,91,.18)" }}>{s.head}</div>
      </div>
      <div style={{ position: "absolute", left: 540 - PW / 2 - 18, top: 410, transform: `scale(${0.55 + 0.45 * show}) rotate(${(i % 2 ? -1 : 1) * 1.2}deg)` }}>
        {k === "trade" ? (
          <Img src={staticFile("shots/album/trade.jpg")} style={{ width: PW + 36, boxSizing: "border-box", borderRadius: 44, border: "18px solid #fff", boxShadow: "0 30px 50px rgba(35,57,91,.3)" }} />
        ) : (
          <div style={{ position: "relative", boxSizing: "content-box", width: PW, height: PH, borderRadius: 44, overflow: "hidden", border: "18px solid #fff", background: "#fff6fb", boxShadow: "0 30px 50px rgba(35,57,91,.3)" }}>
            {s.shots.map((h, n) => {
              const inn = n ? io((f - h.from + 4) / 12) : 1, end = (s.shots[n + 1]?.from ?? sc.dur - 6), y = interpolate(io((f - h.from - 16) / Math.max(20, end - h.from - 22)), [0, 1], h.y);
              return <div key={h.img} style={{ position: "absolute", inset: 0, background: "#fff6fb", transform: `translateX(${(1 - inn) * 100}%)` }}><Img src={staticFile(`shots/guide/${h.img}.jpg`)} style={{ position: "absolute", left: 0, top: -y * K, width: PW }} /></div>;
            })}
          </div>
        )}
      </div>
      <div style={{ position: "absolute", top: 1345, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ ...txt(56), background: GOLD, border: "10px solid #fff", borderRadius: 99, padding: "12px 44px 20px", marginLeft: 150, transform: `scale(${pop(f - s.noteAt)}) rotate(-2deg)`, boxShadow: "0 14px 0 rgba(35,57,91,.18)" }}>{s.note}</div>
      </div>
    </div>
  );
};

const Title: React.FC = () => {
  const f = useCurrentFrame(), bye = io((f - T.search.from + 14) / 10);
  if (bye >= 1) return null;
  return (
    <AbsoluteFill style={{ opacity: 1 - bye, transform: `scale(${1 + bye * 0.5})` }}>
      <div style={{ position: "absolute", left: 70, right: 70, top: 520, background: "#fff", borderRadius: 60, border: `16px solid ${RED}`, padding: "34px 0 48px", textAlign: "center", transform: `scale(${pop(f + 4)}) rotate(-2deg)`, boxShadow: "0 24px 0 rgba(35,57,91,.2)" }}>
        <div style={txt(54)}>アイカツカードの相場サイト</div>
        <div style={{ ...txt(178), lineHeight: 1.15 }}>カド<span style={{ color: RED }}>ソバ</span></div>
        <div style={{ display: "inline-block", ...txt(92, "#fff"), background: RED, borderRadius: 30, padding: "6px 44px 18px", marginTop: 14, transform: `scale(${pop(f - T.title.cues[3])})` }}>使い方すごろく</div>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame() - T.end.from;
  if (f < 4) return null;
  return (
    <AbsoluteFill>
      {Array.from({ length: 46 }).map((_, i) => { const r = (n: number) => { const x = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return x - Math.floor(x); }; const y = ((f * (7 + r(1) * 8) + r(2) * 2100) % 2100) - 100; return <div key={i} style={{ position: "absolute", left: r(3) * 1080, top: y, width: 20, height: 32, borderRadius: 6, background: COLORS[i % 5], transform: `rotate(${f * (4 + r(4) * 9)}deg)`, opacity: Math.min(1, (f - 4) / 8) }} />; })}
      <div style={{ position: "absolute", top: 165, left: 0, right: 0, textAlign: "center", transform: `scale(${pop(f - 5)})` }}>
        <div style={{ ...txt(168, RED), WebkitTextStroke: "24px #fff", paintOrder: "stroke fill", lineHeight: 1.1 }}>ゴール！</div>
        <div style={{ ...txt(92), WebkitTextStroke: "18px #fff", paintOrder: "stroke fill" }}>ぜんぶ無料で使える！</div>
      </div>
      <div style={{ position: "absolute", left: 80, right: 80, top: 975, background: "#fff", borderRadius: 54, border: `14px solid ${RED}`, padding: "22px 0 36px", textAlign: "center", transform: `scale(${pop(f - T.end.cues[3] + 4)})`, boxShadow: "0 20px 0 rgba(35,57,91,.2)" }}>
        <div style={{ ...txt(128), lineHeight: 1.15 }}>カド<span style={{ color: RED }}>ソバ</span></div>
        <div style={{ margin: "10px 46px 0", border: `10px solid ${INK}`, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", padding: "10px 0 20px", ...txt(66) }}>
          <svg width={58} height={58} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" style={{ marginRight: 22, marginTop: 8 }}><circle cx={10.5} cy={10.5} r={7} /><path d="M16 16l5.5 5.5" /></svg>カドソバ アイカツ
        </div>
      </div>
      <div style={{ position: "absolute", top: 1362, left: 60, right: 60, textAlign: "center", ...txt(26), fontWeight: 700, lineHeight: 1.6, background: "rgba(255,255,255,.85)", borderRadius: 24, padding: "8px 0 12px", opacity: Math.min(1, Math.max(0, (f - 20) / 10)) }}>
        値段はフリマで販売中の出品の平均などの参考値です（1月2日）
        <br />非公式のファンサイトです　VOICEVOX:春日部つむぎ
      </div>
    </AbsoluteFill>
  );
};

export const CmGuide: React.FC = () => {
  const f = useCurrentFrame(), c = camera(f);
  return (
    <AbsoluteFill style={{ background: "#a8e6cf", overflow: "hidden" }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.5) 9px, transparent 10px)", backgroundSize: `${110 * (0.5 + c.s / 2)}px ${110 * (0.5 + c.s / 2)}px`, backgroundPosition: `${-c.x * c.s}px ${-c.y * c.s}px` }} />
      <div style={{ position: "absolute", left: 540, top: 810 + (c.s < 0.9 && f < T.search.from + 20 ? (1 - c.s) * 190 : 0), width: 0, height: 0, transform: `scale(${c.s}) translate(${-c.x}px, ${-c.y}px)` }}>
        <Board />
        {SC.map((s, i) => (ST[s.key] ? <StationView key={s.key} k={s.key} i={i} /> : null))}
        <Piece />
      </div>
      <Title />
      <End />
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop loopVolumeCurveBehavior="extend" volume={(x) => 0.2 * interpolate(x, [0, 8, GUIDE_FRAMES - 40, GUIDE_FRAMES], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      {SC.map((s) => <Sequence key={s.key} from={s.from + tl.lead}><Audio src={staticFile(`audio/narr-gd-${s.key}.wav`)} /></Sequence>)}
      {SC.slice(1).map((s) => <React.Fragment key={s.key}><Sequence from={s.from - 10}><Audio src={staticFile("audio/sfx-swoosh.wav")} volume={0.45} /></Sequence>{ST[s.key] ? <Sequence from={s.from + ST[s.key]!.noteAt}><Audio src={staticFile("audio/sfx-pop.wav")} volume={0.6} /></Sequence> : null}</React.Fragment>)}
    </AbsoluteFill>
  );
};
