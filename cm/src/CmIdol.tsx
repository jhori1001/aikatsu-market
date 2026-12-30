import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import raw from "./idol.json";
import tl from "./idol-timeline.json";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop, yen } from "./common";

/*
 * 「アイドル紹介」（縦型 1080×1920、30fps）。2026-12-30〜、ユーザー指示「アイドル紹介は追加して」。
 * データは tools/make_idol_data.py（公開サイトの作り置きのページ）、台本と長さは tools/make_idol_narration.py。
 * 流れ: ○○のカード、いまいくら？ → 通常版の値段 → パラレルの値段（何倍か）→ いちばん高い1枚のグラフ → リンクとコメントのお願い。
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */
type Item = { code: string; name: string; category: string; rarity: string; wide: boolean; price: number };
type Data = {
  idol: string; date: string; count: number; title: string; display?: string; brand: string;
  normal: Item[]; parallel: Item[]; normal_total: number; parallel_total: number;
  top: Item & { graph: { date: string; price: number }[]; first: { date: string; price: number }; change_ratio: number; days: number };
};
const data = raw as Data;
const FPS = tl.fps;
const many = data.parallel.length > 1;
const title = data.display ?? data.title;
const art = (x: Item) => staticFile(`cards/${x.code}.webp`);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const SUB = "#8a6b7c";
const fit = (text: string, size: number, width = 960) => Math.min(size, Math.floor(width / text.length));

const Tag: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ display: "inline-block", fontFamily, fontWeight: 900, fontSize: 40, color: "#fff", background: `linear-gradient(135deg, ${PINK}, ${LAVENDER})`, padding: "8px 34px", borderRadius: 999 }}>{children}</span>
);

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(10, 10);
  const c = usePop(4, 13);
  const cards = data.parallel.filter((x) => !x.wide).slice(0, 3);
  const w = cards.length > 1 ? 330 : 500;
  return (
    <AbsoluteFill>
      <PinkBg />
      <Sparkles count={30} />
      <div style={{ position: "absolute", top: 180, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ opacity: a }}><Tag>アイカツ！アンコール</Tag></div>
        <BigText size={fit(data.idol, 170)} color={INK} style={{ marginTop: 22, whiteSpace: "nowrap", transform: `scale(${a})` }}>{data.idol}</BigText>
        <BigText size={92} color={PINK_DARK} style={{ marginTop: 6, transform: `scale(${b}) rotate(${-2 + Math.sin(frame / 5)}deg)` }}>のカード、いまいくら？</BigText>
      </div>
      {cards.map((x, i) => {
        const k = i - (cards.length - 1) / 2;
        return (
          <Img key={x.code} src={art(x)} style={{ position: "absolute", left: 540 - w / 2 + k * 300 * c, top: 700 + Math.abs(k) * 50, width: w, borderRadius: 22, border: "8px solid #fff", boxShadow: "0 28px 60px rgba(232,64,138,0.35)", transform: `translateY(${(1 - c) * 900}px) rotate(${k * 8 * c}deg)`, zIndex: k === 0 ? 5 : 1 }} />
        );
      })}
    </AbsoluteFill>
  );
};

const Price: React.FC<{ items: Item[]; total: number; para?: boolean }> = ({ items, total, para }) => {
  const frame = useCurrentFrame();
  const head = usePop(0, 10);
  const single = items.length === 1;
  const at = 14 + items.length * 9;
  const p = ease((frame - at) / 24);
  const pop = usePop(at, 9);
  const times = data.parallel_total / data.normal_total;
  const badge = usePop(at + 28, 9);
  return (
    <AbsoluteFill>
      <PinkBg from={para ? "#fff3c9" : "#ffe3f0"} to={para ? "#ffd6ea" : "#efe7ff"} />
      <Sparkles count={para ? 50 : 18} color={para ? "#fff6c2" : "#ffffff"} />
      <div style={{ position: "absolute", top: 160, left: 0, right: 0, textAlign: "center", transform: `scale(${head})` }}>
        <Tag>{para ? "パラレル" : "通常版"}</Tag>
        <BigText size={fit(title, 92)} color={INK} style={{ marginTop: 10, whiteSpace: "nowrap" }}>{title}</BigText>
      </div>
      <div style={{ position: "absolute", top: 395, left: 60, right: 60, height: 750, display: "flex", flexWrap: "wrap", gap: "20px 50px", justifyContent: "center", alignContent: "center", alignItems: "center" }}>
        {items.map((x, i) => {
          // 出る順に少しずつ遅らせる
          const q = ease((frame - 10 - i * 9) / 10);
          return (
            <div key={x.code} style={{ width: single ? "auto" : 430, textAlign: "center", opacity: q, transform: `translateY(${(1 - q) * 90}px)` }}>
              <Img src={art(x)} style={{ height: single ? 715 : x.wide ? 200 : 290, borderRadius: single ? 26 : 14, border: "6px solid #fff", boxShadow: "0 16px 36px rgba(232,64,138,0.3)" }} />
              {single ? null : (
                <div style={{ fontFamily, fontWeight: 900, color: INK, fontSize: 40, lineHeight: 1.25 }}>
                  <span style={{ fontSize: 25, color: SUB, marginRight: 10 }}>{x.category}</span>{yen(x.price)}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 1145, left: 0, right: 0, textAlign: "center", opacity: frame >= at ? 1 : 0, transform: `scale(${0.6 + 0.4 * pop})` }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 38, color: INK }}>{single ? "フリマの相場" : `${items.length}枚そろえて`}</div>
        <BigText size={160} color={PINK_DARK} style={{ lineHeight: 1.05 }}>{yen(Math.round((total * p) / 10) * 10)}</BigText>
      </div>
      {para && times >= 1.5 ? (
        <div style={{ position: "absolute", top: 1398, left: 0, right: 0, textAlign: "center", transform: `scale(${badge})` }}>
          <span style={{ fontFamily, fontWeight: 900, fontSize: 48, color: "#fff", background: PINK_DARK, padding: "10px 40px", borderRadius: 999 }}>通常版の約{times >= 10 ? Math.round(times) : Math.round(times * 10) / 10}倍</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const Graph: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const t = data.top;
  const W = 860, H = 380;
  const v = t.graph.map((g) => g.price);
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const day = (d: string) => Date.parse(d) / 86400000;
  const d0 = day(t.graph[0].date), d1 = day(t.graph[t.graph.length - 1].date);
  const xy = t.graph.map((g) => [((day(g.date) - d0) / (d1 - d0)) * W, H - ((g.price - lo) / span) * H]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const p = interpolate(frame, [14, 60], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = usePop(60, 10);
  const flat = Math.abs(t.change_ratio) < 3;
  const col = flat ? SUB : t.change_ratio > 0 ? "#e8408a" : "#3b82f6";
  const [ex, ey] = xy[xy.length - 1];
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffe3f0" />
      <div style={{ position: "absolute", top: 160, left: 0, right: 0, textAlign: "center", transform: `scale(${a})` }}>
        <Tag>{many ? "いちばん高い1枚" : "パラレルの値動き"}</Tag>
        <BigText size={fit(t.name, 80)} color={INK} style={{ marginTop: 10, whiteSpace: "nowrap" }}>{t.name}</BigText>
      </div>
      <div style={{ position: "absolute", top: 370, left: 60, right: 60, display: "flex", alignItems: "center", justifyContent: "center", gap: 50, transform: `scale(${a})` }}>
        <Img src={art(t)} style={{ ...(t.wide ? { width: 430 } : { height: 440 }), borderRadius: 18, border: "6px solid #fff", boxShadow: "0 18px 40px rgba(232,64,138,0.3)" }} />
        <div style={{ fontFamily, fontWeight: 900, color: INK }}>
          <div style={{ fontSize: 34, color: SUB }}>{md(t.first.date)}　{yen(t.first.price)}</div>
          <div style={{ fontSize: 34, color: SUB, marginTop: 20 }}>いま（{md(data.date)}）</div>
          <div style={{ fontSize: 96, color: PINK_DARK, lineHeight: 1.1 }}>{yen(t.price)}</div>
          <div style={{ display: "inline-block", marginTop: 12, fontSize: 46, color: "#fff", background: col, borderRadius: 999, padding: "4px 30px", transform: `scale(${done})` }}>
            {flat ? "ほぼ同じ" : `${t.change_ratio > 0 ? "▲ +" : "▼ "}${t.change_ratio}%`}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 860, left: 60, right: 60, height: 570, background: "#fff", borderRadius: 40, boxShadow: "0 20px 50px rgba(255,95,162,0.2)" }}>
        <svg width={960} height={570} style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="idfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={PINK} stopOpacity={0.35} /><stop offset="100%" stopColor={PINK} stopOpacity={0} /></linearGradient>
            <clipPath id="idclip"><rect x={-20} y={-40} width={(W + 40) * p} height={H + 80} /></clipPath>
          </defs>
          <g transform="translate(50 80)">
            {[0, 0.5, 1].map((k) => (<line key={k} x1={0} x2={W} y1={H * k} y2={H * k} stroke="#f6dfea" strokeWidth={3} />))}
            <g clipPath="url(#idclip)">
              <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#idfill)" />
              <path d={line} fill="none" stroke={PINK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <circle cx={ex} cy={ey} r={18 * done} fill="#fff" stroke={PINK_DARK} strokeWidth={9} />
            <text x={0} y={-22} fontFamily={fontFamily} fontWeight={700} fontSize={28} fill={SUB}>最高 {yen(hi)}</text>
            <text x={0} y={H + 62} fontFamily={fontFamily} fontWeight={700} fontSize={30} fill={SUB}>{md(t.graph[0].date)}</text>
            <text x={W} y={H + 62} textAnchor="end" fontFamily={fontFamily} fontWeight={700} fontSize={30} fill={SUB}>{md(data.date)}</text>
            <text x={W / 2} y={H + 62} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={28} fill={SUB}>最低 {yen(lo)}</text>
          </g>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const c = usePop(60, 11);
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 210, gap: 34 }}>
        <BigText size={fit(data.idol, 110)} color={PINK_DARK} style={{ transform: `scale(${a})`, whiteSpace: "nowrap" }}>{data.idol}</BigText>
        <BigText size={70} color={INK} style={{ transform: `scale(${a})` }}>のカードは全部で{data.count}枚</BigText>
        <div style={{ display: "flex", gap: 18, alignItems: "center", transform: `scale(${b})` }}>
          {(many ? data.parallel : [...data.normal, ...data.parallel]).map((x) => (
            <Img key={x.code} src={art(x)} style={{ ...(x.wide ? { width: 230 } : { height: many ? 250 : 340 }), borderRadius: 12, border: "4px solid #fff", boxShadow: "0 8px 18px rgba(232,64,138,0.25)" }} />
          ))}
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 60, color: "#fff", background: `linear-gradient(90deg, ${PINK}, ${LAVENDER})`, padding: "24px 56px", borderRadius: 999 }}>プロフィールのリンクから</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 50, color: INK, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ transform: `scale(${c})`, fontFamily, fontWeight: 900, fontSize: 46, lineHeight: 1.4, textAlign: "center", color: INK, background: "#fff", border: `6px solid ${PINK}`, borderRadius: 40, padding: "22px 50px" }}>
          次に見たいアイドルは？<br /><span style={{ color: PINK_DARK }}>コメントで教えてね</span>
        </div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: SUB, textAlign: "center", lineHeight: 1.7 }}>
          ※ 値段はフリマで販売中の出品の平均（{md(data.date)}時点）による参考値です<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const IDOL_FRAMES = Math.round(tl.total * FPS);

export const CmIdol: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(frame, [IDOL_FRAMES - 30, IDOL_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scene: Record<string, React.ReactNode> = {
    hook: <Hook />,
    normal: <Price items={data.normal} total={data.normal_total} />,
    para: <Price items={data.parallel} total={data.parallel_total} para />,
    graph: <Graph />,
    end: <End />,
  };
  return (
    <AbsoluteFill style={{ background: "#fff0f7" }}>
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * fadeOut} />
      {tl.scenes.map((s) => (
        <Sequence key={s.key} from={Math.round(s.start * FPS)} durationInFrames={Math.round(s.dur * FPS)}>
          {scene[s.key]}
          <Sequence from={4}><Audio src={staticFile(`audio/narr-id-${s.key}.wav`)} volume={1} /></Sequence>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
