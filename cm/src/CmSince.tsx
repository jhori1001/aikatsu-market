import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "./since.json";
import tl from "./since-timeline.json";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop, yen } from "./common";

/*
 * 「稼働日に買ってたら、いまいくら？」（縦型 1080×1920、30fps）。2026-12-12〜、ユーザー指示「④で行こう」。
 * データは tools/make_since_data.py（公開サイトの作り置きのページだけ。Actions も DB も使わない）、
 * 台本と場面の長さは tools/make_since_narration.py の src/since-timeline.json。
 * 流れ: 問いかけ → 上がった3位・2位・1位（グラフつき）→ 上がったのは何枚中何枚 → 下がった2枚 → プロフィールのリンクへ。
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

type Row = (typeof data.up)[number];
const FPS = tl.fps;
const DOWN = "#6f8cff";
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const art = (r: Row) => staticFile(`cards/${r.code}.webp`);
const tag = (r: Row) => `${r.rarity}${r.parallel ? "★ パラレル" : " 通常版"}`;

const Pill: React.FC<{ children: React.ReactNode; bg?: string; color?: string }> = ({ children, bg = "#ffffff", color = INK }) => (
  <div style={{ fontFamily, fontWeight: 900, fontSize: 34, padding: "10px 24px", borderRadius: 999, background: bg, color, border: "3px solid #ffd0e6", whiteSpace: "nowrap" }}>{children}</div>
);

const Heading: React.FC<{ kicker: string; children: React.ReactNode; color?: string }> = ({ kicker, children, color = PINK_DARK }) => {
  const a = usePop(0, 13);
  return (
    <div style={{ position: "absolute", top: 160, left: 0, right: 0, textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * -30}px)` }}>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK, letterSpacing: "0.08em" }}>{kicker}</div>
      <BigText size={88} color={color} style={{ marginTop: 4 }}>
        {children}
      </BigText>
    </div>
  );
};

/**
 * 稼働日ごろから今日までの折れ線。最初・最高・いまに印。
 * 2026-12-13、ユーザー指示「グラフのサイズ、小さいから大きくして」「緩急もっと見やすく」:
 * 枠を横幅いっぱい・高さ約2倍にし、上下の余白を詰めて山と谷がはっきり出るようにした。
 * 線の下を薄く塗り、目盛り線（値段）を引き、線の先に点を走らせる
 */
const GW = 960, GH = 580;
const Graph: React.FC<{ r: Row; at: number; color: string }> = ({ r, at, color }) => {
  const frame = useCurrentFrame();
  const pts = r.graph;
  const ps = pts.map((p) => p.price);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const pad = (hi - lo) * 0.06 || hi * 0.05;
  const yLo = lo - pad, yHi = hi + pad;
  const L = 150, R = GW - 50, T = 110, B = GH - 70;
  const X = (i: number) => L + (i / (pts.length - 1)) * (R - L);
  const Y = (v: number) => B - ((v - yLo) / (yHi - yLo)) * (B - T);
  const prog = ease((frame - at) / 55);
  const last = pts.length - 1;
  const peak = ps.indexOf(down0(r) ? lo : hi);
  // 線の先（いまどこまで引いたか）
  const pos = prog * last;
  const k = Math.min(last - 1, Math.floor(pos));
  const f = pos - k;
  const headX = X(k) + (X(k + 1) - X(k)) * f;
  const headY = Y(ps[k]) + (Y(ps[k + 1]) - Y(ps[k])) * f;
  const shown = pts.slice(0, k + 1).map((p, i) => [X(i), Y(p.price)] as const).concat([[headX, headY]]);
  const line = shown.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${headX.toFixed(1)} ${B} L${L} ${B} Z`;
  const ticks = [yLo + (yHi - yLo) * 0.15, (yLo + yHi) / 2, yHi - (yHi - yLo) * 0.15].map((v) => Math.round(v / 100) * 100);
  const after = (i: number) => interpolate(pos, [i - 0.5, i + 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const label = (x: number, y: number, text: string, c: string, size: number, anchor: "start" | "middle" | "end", o: number) => (
    <text x={x} y={y} textAnchor={anchor} opacity={o} fontFamily={fontFamily} fontWeight={900} fontSize={size} fill={c} stroke="#ffffff" strokeWidth={10} paintOrder="stroke">{text}</text>
  );
  const nowO = interpolate(prog, [0.97, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const peakO = after(peak);
  const showPeak = peak !== 0 && peak !== last;
  const gid = `g-${r.code}`;
  return (
    <div style={{ background: "rgba(255,255,255,0.92)", borderRadius: 44, boxShadow: "0 16px 40px rgba(232,64,138,0.18)" }}>
      <svg width={GW} height={GH} style={{ overflow: "visible", display: "block" }}>
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.32} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke="#f3d6e4" strokeWidth={2} strokeDasharray="8 10" />
            <text x={L - 16} y={Y(v) + 10} textAnchor="end" fontFamily={fontFamily} fontWeight={700} fontSize={28} fill="#a08494">{yen(v)}</text>
          </g>
        ))}
        <line x1={L} x2={R} y1={B} y2={B} stroke="#f0bcd3" strokeWidth={3} />
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={color} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
        {/* 最初の点 */}
        <circle cx={X(0)} cy={Y(ps[0])} r={13} fill="#ffffff" stroke="#c9a9bb" strokeWidth={7} />
        {/* 最初の値段は左上、いまの値段は右上に固定（線と重ならないように） */}
        {label(L - 110, T - 44, `${md(pts[0].date)} ${yen(ps[0])}`, "#8a6b7c", 38, "start", 1)}
        {/* いちばん高い（下がったカードは安い）点 */}
        {showPeak ? (
          <g opacity={peakO}>
            <circle cx={X(peak)} cy={Y(ps[peak])} r={14} fill={color} stroke="#ffffff" strokeWidth={6} />
            {/* 点の横（右寄りなら左、左寄りなら右）に置く */}
            {label(X(peak) + (X(peak) > (L + R) / 2 ? -28 : 28), Y(ps[peak]) + 13, `${down0(r) ? "最安" : "最高"} ${yen(ps[peak])}`, color, 36, X(peak) > (L + R) / 2 ? "end" : "start", 1)}
          </g>
        ) : null}
        {/* 線の先 */}
        {prog < 1 ? <circle cx={headX} cy={headY} r={16} fill={color} stroke="#ffffff" strokeWidth={6} /> : null}
        {/* いま */}
        <g opacity={nowO}>
          <circle cx={X(last)} cy={Y(ps[last])} r={18} fill="#ffffff" stroke={color} strokeWidth={9} />
          {label(R, T - 44, `いま ${yen(ps[last])}`, color, 48, "end", 1)}
        </g>
        <text x={L} y={B + 50} fontFamily={fontFamily} fontWeight={900} fontSize={32} fill="#8a6b7c">{md(pts[0].date)}</text>
        <text x={R} y={B + 50} textAnchor="end" fontFamily={fontFamily} fontWeight={900} fontSize={32} fill={INK}>{md(data.date)}</text>
        <text x={(L + R) / 2} y={B + 50} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={26} fill="#8a6b7c">フリマで販売中の平均</text>
      </svg>
    </div>
  );
};

/** 下がったカード（最初より今が安い）か */
const down0 = (r: Row) => r.change < 0;

const Spot: React.FC<{ r: Row; kicker: string; title: React.ReactNode; down?: boolean }> = ({ r, kicker, title, down }) => {
  const frame = useCurrentFrame();
  const color = down ? DOWN : PINK_DARK;
  const pop = usePop(0, 12);
  const v = r.change * ease((frame - 60) / 18);
  const big = usePop(60, 10);
  return (
    <AbsoluteFill>
      <PinkBg from={down ? "#dfe6ff" : "#ffd6ea"} />
      <Heading kicker={kicker} color={color}>{title}</Heading>
      <div style={{ position: "absolute", top: 345, left: 60, right: 60, display: "flex", justifyContent: "center", alignItems: "center", gap: 36, transform: `scale(${0.85 + 0.15 * pop})` }}>
        <Img src={art(r)} style={{ width: r.wide ? 300 : 190, borderRadius: 18, border: "5px solid #ffffff", boxShadow: "0 20px 40px rgba(232,64,138,0.3)" }} />
        <div style={{ maxWidth: 540 }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: r.name.length > 11 ? 48 : 60, color: INK, lineHeight: 1.15 }}>{r.name}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
            <Pill bg={r.parallel ? PINK : LAVENDER} color="#ffffff">{tag(r)}</Pill>
            {r.idol ? <Pill>{r.idol}</Pill> : null}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 640, left: 60 }}>
        <Graph r={r} at={8} color={color} />
      </div>
      <div style={{ position: "absolute", top: 1240, left: 0, right: 0, textAlign: "center", transform: `scale(${0.6 + 0.4 * big})` }}>
        <BigText size={110} color={color}>
          {r.change > 0 ? "+" : "−"}
          {Math.abs(Math.round(v)).toLocaleString("ja-JP")}円
        </BigText>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 42, color: INK, marginTop: 2 }}>
          {yen(r.from)} → {yen(r.to)}（{r.change_ratio > 0 ? "+" : "−"}
          {Math.abs(Math.round(r.change_ratio))}%）
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(10, 10);
  const c = usePop(20, 12);
  const fan = usePop(14, 13);
  const fanCards = [data.up[1], data.up[0], data.down[1] ?? data.up[2]].filter(Boolean) as Row[];
  return (
    <AbsoluteFill>
      <PinkBg />
      <Sparkles count={30} />
      <AbsoluteFill style={{ alignItems: "center", top: 1010 }}>
        <div style={{ position: "relative", width: 1000, height: 460 }}>
          {fanCards.map((r, i) => {
            const k = i - 1;
            const w = r.wide ? 330 : 250;
            const center = k === 0;
            return (
              <Img key={r.code} src={art(r)} style={{
                position: "absolute", left: 500 - w / 2 + k * 250 * fan, top: Math.abs(k) * 40 * fan + (r.wide ? 90 : 0),
                width: center ? w * 1.15 : w, marginLeft: center ? -w * 0.075 : 0, borderRadius: 18, border: "6px solid #ffffff",
                boxShadow: "0 24px 50px rgba(232,64,138,0.3)", transform: `rotate(${k * 9 * fan}deg) translateY(${(1 - fan) * 800}px)`, zIndex: center ? 5 : 1,
              }} />
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: 250, flexDirection: "column", gap: 24 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 46, color: INK, opacity: a, letterSpacing: "0.06em" }}>アイカツ！アンコール ER・PR</div>
        <BigText size={118} color={INK} style={{ transform: `scale(${a})` }}>
          <span style={{ color: PINK_DARK }}>{Number(data.start.slice(5, 7))}月末</span>に
          <br />
          買ってたら
        </BigText>
        <BigText size={128} color={PINK_DARK} style={{ transform: `scale(${b}) rotate(${-3 + Math.sin(frame / 5) * 1.2}deg)` }}>
          いまいくら？
        </BigText>
        <div style={{ opacity: c, marginTop: 10 }}>
          <Pill>{md(data.start)} → {md(data.date)}</Pill>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Count: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const n = data.counts;
  const upW = ease((frame - 14) / 26) * (n.up / n.all);
  const dnW = ease((frame - 14) / 26) * (n.down / n.all);
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", flexDirection: "column", paddingTop: 300, gap: 40 }}>
        <BigText size={78} color={INK} style={{ transform: `scale(${a})` }}>
          でも、上がったのは
        </BigText>
        <BigText size={150} color={PINK_DARK} style={{ transform: `scale(${a})` }}>
          {n.all}枚中 {n.up}枚
        </BigText>
        <div style={{ width: 880, display: "grid", gap: 26, marginTop: 30 }}>
          {[
            { label: "上がった", v: n.up, w: upW, c: PINK },
            { label: "下がった", v: n.down, w: dnW, c: DOWN },
          ].map((x) => (
            <div key={x.label} style={{ display: "grid", gridTemplateColumns: "190px 1fr 140px", alignItems: "center", gap: 16 }}>
              <div style={{ fontFamily, fontWeight: 900, fontSize: 44, color: INK }}>{x.label}</div>
              <div style={{ height: 64, borderRadius: 32, background: "rgba(255,255,255,0.8)", overflow: "hidden" }}>
                <div style={{ width: `${x.w * 100}%`, height: "100%", background: x.c, borderRadius: 32 }} />
              </div>
              <div style={{ fontFamily, fontWeight: 900, fontSize: 52, color: x.c, textAlign: "right" }}>{x.v}枚</div>
            </div>
          ))}
        </div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 28, color: "#8a6b7c", textAlign: "center", lineHeight: 1.6, opacity: usePop(30, 12) }}>
          {md(data.start)}ごろから記録のあるER・PR（通常版・パラレル）で
          <br />
          販売中の出品が10件以上のカード
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const glow = 0.6 + 0.4 * Math.abs(Math.sin(frame / 8));
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", flexDirection: "column", paddingTop: 240, gap: 40 }}>
        <BigText size={80} color={INK} style={{ transform: `scale(${a})` }}>
          通常版は
          <br />
          <span style={{ color: PINK_DARK }}>いまが集めどき</span>かも？
        </BigText>
        <div style={{ display: "flex", gap: 12, alignItems: "center", transform: `scale(${b})` }}>
          {[...data.down, ...data.up].slice(0, 5).map((r) => (
            <Img key={r.code} src={art(r)} style={{ height: 180, borderRadius: 12, border: "4px solid #fff", boxShadow: "0 8px 18px rgba(232,64,138,0.25)" }} />
          ))}
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 50, color: INK, transform: `scale(${b})` }}>全カードの値動きグラフは</div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 62, color: "#fff", background: `linear-gradient(90deg, ${PINK}, ${LAVENDER})`, padding: "26px 60px", borderRadius: 999, boxShadow: `0 0 ${40 * glow}px rgba(255,95,162,${0.6 * glow})` }}>
          プロフィールのリンクから
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 56, color: INK, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: "#8a6b7c", textAlign: "center", lineHeight: 1.7 }}>
          ※ フリマで販売中の出品の平均を {md(data.start)} と {md(data.date)} で比べた参考値です
          <br />
          これからの値段を約束するものではありません
          <br />
          非公式のファンサイトです　VOICEVOX:春日部つむぎ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const SINCE_FRAMES = Math.round(tl.total * tl.fps);

export const CmSince: React.FC = () => {
  const frame = useCurrentFrame();
  const body: Record<string, React.ReactNode> = { hook: <Hook />, count: <Count />, end: <End /> };
  data.up.forEach((r, i) => {
    body[`up${i + 1}`] = <Spot r={r} kicker="上がったカード" title={i === 0 ? "👑 第1位" : `第${i + 1}位`} />;
  });
  data.down.forEach((r) => {
    body[`down${data.down.indexOf(r) + 1}`] = <Spot r={r} kicker="下がったカード" title={r.change_ratio <= -45 ? "ほぼ半額！" : "値下がり"} down />;
  });
  const fadeOut = interpolate(frame, [SINCE_FRAMES - 30, SINCE_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#fff0f7" }}>
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * fadeOut} />
      {tl.scenes.map((s) => (
        <Sequence key={s.key} from={Math.round(s.start * FPS)} durationInFrames={Math.round(s.dur * FPS)}>
          {body[s.key]}
          <Sequence from={4}>
            <Audio src={staticFile(`audio/narr-sc-${s.key}.wav`)} volume={1} />
          </Sequence>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
