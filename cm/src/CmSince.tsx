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
const tag = (r: Row) => `${r.rarity}★${r.parallel ? " パラレル" : " 通常版"}`;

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

/** 稼働日ごろから今日までの折れ線。最初と今日に印 */
const Graph: React.FC<{ r: Row; at: number; color: string }> = ({ r, at, color }) => {
  const frame = useCurrentFrame();
  const pts = r.graph;
  const width = 880, height = 330;
  const ps = pts.map((p) => p.price);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const pad = (hi - lo) * 0.25 || hi * 0.05;
  const L = 40, R = width - 40, T = 80, B = height - 60;
  const X = (i: number) => L + (i / (pts.length - 1)) * (R - L);
  const Y = (v: number) => B - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * (B - T);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.price).toFixed(1)}`).join(" ");
  const prog = ease((frame - at) / 34);
  const last = pts.length - 1;
  const mark = (i: number, now: boolean) => (
    <g opacity={now ? interpolate(prog, [0.95, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1}>
      <circle cx={X(i)} cy={Y(pts[i].price)} r={now ? 15 : 12} fill="#ffffff" stroke={now ? color : "#c9a9bb"} strokeWidth={7} />
      {/* 「いま」は右上の決まった場所、最初の点は点のすぐ上（線や下の日付と重ならないように） */}
      <text x={now ? R : X(i) - 12} y={now ? T - 22 : Y(pts[i].price) - 26} textAnchor={now ? "end" : "start"} fontFamily={fontFamily} fontWeight={900} fontSize={now ? 42 : 32} fill={now ? color : "#8a6b7c"} stroke="#ffffff" strokeWidth={8} paintOrder="stroke">
        {now ? "いま " : `${md(pts[i].date)} `}
        {yen(pts[i].price)}
      </text>
    </g>
  );
  return (
    <div style={{ background: "rgba(255,255,255,0.88)", borderRadius: 40, padding: "10px 0", boxShadow: "0 16px 40px rgba(232,64,138,0.18)" }}>
      <svg width={width} height={height} style={{ overflow: "visible" }}>
        <line x1={L} x2={R} y1={B} y2={B} stroke="#f3c9dd" strokeWidth={3} />
        <path d={d} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} />
        {mark(0, false)}
        {mark(last, true)}
        <text x={L} y={B + 44} fontFamily={fontFamily} fontWeight={900} fontSize={28} fill="#8a6b7c">{md(pts[0].date)}</text>
        <text x={R} y={B + 44} textAnchor="end" fontFamily={fontFamily} fontWeight={900} fontSize={28} fill={INK}>{md(data.date)}</text>
        <text x={(L + R) / 2} y={B + 44} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={24} fill="#8a6b7c">フリマで販売中の平均</text>
      </svg>
    </div>
  );
};

const Spot: React.FC<{ r: Row; kicker: string; title: React.ReactNode; down?: boolean }> = ({ r, kicker, title, down }) => {
  const frame = useCurrentFrame();
  const color = down ? DOWN : PINK_DARK;
  const pop = usePop(0, 12);
  const v = r.change * ease((frame - 40) / 18);
  const big = usePop(40, 10);
  return (
    <AbsoluteFill>
      <PinkBg from={down ? "#dfe6ff" : "#ffd6ea"} />
      <Heading kicker={kicker} color={color}>{title}</Heading>
      <div style={{ position: "absolute", top: 400, left: 60, right: 60, display: "flex", justifyContent: "center", alignItems: "center", gap: 36, transform: `scale(${0.85 + 0.15 * pop})` }}>
        <Img src={art(r)} style={{ width: r.wide ? 380 : 270, borderRadius: 22, border: "6px solid #ffffff", boxShadow: "0 24px 50px rgba(232,64,138,0.3)" }} />
        <div style={{ maxWidth: 540 }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: r.name.length > 11 ? 48 : 60, color: INK, lineHeight: 1.15 }}>{r.name}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
            <Pill bg={r.parallel ? PINK : LAVENDER} color="#ffffff">{tag(r)}</Pill>
            {r.idol ? <Pill>{r.idol}</Pill> : null}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 850, left: 100 }}>
        <Graph r={r} at={8} color={color} />
      </div>
      <div style={{ position: "absolute", top: 1230, left: 0, right: 0, textAlign: "center", transform: `scale(${0.6 + 0.4 * big})` }}>
        <BigText size={124} color={color}>
          {r.change > 0 ? "+" : "−"}
          {Math.abs(Math.round(v)).toLocaleString("ja-JP")}円
        </BigText>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 44, color: INK, marginTop: 6 }}>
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
          <span style={{ color: PINK_DARK }}>稼働日</span>に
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
