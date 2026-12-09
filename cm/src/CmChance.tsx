import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "./chance.json";
import tl from "./chance-timeline.json";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop, yen } from "./common";

/*
 * 「買うなら今がチャンス！？」パラレル相場TOP10・直近30日（縦型 1080×1920、30fps）。2026-11-24〜。
 * プレイヤー向け: 30日の最高値と比べて、いまどのくらいかを見せる。売る側の言葉（売りどき・儲かる）は使わない。
 *
 * データは tools/make_chance_data.py が公開サイトの作り置きのページから作った src/chance.json（Actions も DB も使わない）。
 * 台本と場面の長さは tools/make_chance_narration.py の src/chance-timeline.json。
 * 流れ: 問いかけ → 10位〜4位（30日のグラフつき）→ 3位〜1位（シルエット → 名前で絵が出る。グラフは出さずサイトへ）→ リンク。
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

type Item = (typeof data.items)[number];
type Scene = (typeof tl.scenes)[number] & { code?: string; name_at?: number; price_at?: number };
const FPS = tl.fps;
const DOWN = "#6f8cff";
const byCode = (c: string) => data.items.find((x) => x.code === c) as Item;
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const art = (it: Item) => staticFile(`cards/${it.code}.webp`);
const MEDAL: Record<number, string> = { 1: "#f5b700", 2: "#a9b4c2", 3: "#d08a4e" };

const Header: React.FC = () => (
  <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
    <div style={{ fontFamily, fontWeight: 900, fontSize: 34, color: "#fff", background: `linear-gradient(135deg, ${PINK}, ${LAVENDER})`, padding: "10px 30px", borderRadius: 999, boxShadow: "0 10px 26px rgba(255,95,162,0.35)" }}>
      パラレル相場TOP10｜直近30日（{md(data.start)}〜{md(data.date)}）
    </div>
  </div>
);

/** 30日の最高値から何％か */
const PeakChip: React.FC<{ it: Item; at: number }> = ({ it, at }) => {
  const pop = usePop(at, 8);
  const r = it.from_peak_ratio;
  if (r > -1) {
    return (
      <div style={{ transform: `scale(${pop}) rotate(-3deg)`, fontFamily, fontWeight: 900, fontSize: 40, color: "#fff", background: `linear-gradient(135deg, #ff7aa8, ${PINK})`, padding: "10px 26px", borderRadius: 999, whiteSpace: "nowrap" }}>
        30日でいちばん高い
      </div>
    );
  }
  return (
    <div style={{ transform: `scale(${pop}) rotate(-3deg)`, fontFamily, fontWeight: 900, fontSize: 40, color: "#fff", background: "linear-gradient(135deg, #8fb0ff, #5f8bff)", padding: "10px 26px", borderRadius: 999, boxShadow: "0 12px 28px rgba(95,139,255,0.35)", whiteSpace: "nowrap" }}>
      30日の最高値から −{Math.abs(r).toFixed(0)}% ↘
    </div>
  );
};

const Price: React.FC<{ value: number; at: number; size: number }> = ({ value, at, size }) => {
  const frame = useCurrentFrame();
  const p = ease((frame - at) / 18);
  const pop = usePop(at, 9);
  return (
    <BigText size={size} style={{ transform: `scale(${0.6 + 0.4 * pop})`, opacity: frame >= at ? 1 : 0, whiteSpace: "nowrap", lineHeight: 1 }}>
      {yen(Math.round((value * p) / 10) * 10)}
    </BigText>
  );
};

/** 30日の折れ線。最高値と今日に印 */
const Graph: React.FC<{ it: Item; at: number }> = ({ it, at }) => {
  const frame = useCurrentFrame();
  const pts = it.graph;
  if (pts.length < 2) return null;
  const width = 900, height = 500;
  const ps = pts.map((p) => p.price);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const pad = (hi - lo) * 0.28 || hi * 0.05;
  const L = 40, R = width - 40, T = 70, B = height - 64;
  // 横軸は日付（欠けた日があっても間隔が正しくなるように）
  const t0 = Date.parse(data.start), t1 = Date.parse(data.date);
  const X = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (R - L);
  const Y = (v: number) => B - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * (B - T);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p.date).toFixed(1)} ${Y(p.price).toFixed(1)}`).join(" ");
  const prog = ease((frame - at) / 34);
  const iNow = pts.length - 1;
  const iPeak = pts.findIndex((p) => p.date === it.peak.date);
  const mark = (i: number, now: boolean) => {
    const x = X(pts[i].date), y = Y(pts[i].price);
    const show = interpolate(prog, [i / iNow - 0.04, i / iNow], [0, 1], clamp);
    const anchor = now ? "end" : x < width * 0.3 ? "start" : x > width * 0.7 ? "end" : "middle";
    const up = now ? pts[i].price >= it.peak.price : true;
    const color = now ? DOWN : "#c0628f";
    return (
      <g opacity={show}>
        <circle cx={x} cy={y} r={now ? 15 : 12} fill="#ffffff" stroke={color} strokeWidth={7} />
        <text x={x + (anchor === "end" ? 14 : anchor === "start" ? -14 : 0)} y={y + (up ? -28 : 54)} textAnchor={anchor} fontFamily={fontFamily} fontWeight={900} fontSize={now ? 40 : 32} fill={color}>
          {now ? "今日 " : `最高値 ${md(pts[i].date)} `}
          {yen(pts[i].price)}
        </text>
      </g>
    );
  };
  return (
    <div style={{ background: "rgba(255,255,255,0.88)", borderRadius: 40, padding: "10px 0", boxShadow: "0 16px 40px rgba(232,64,138,0.18)" }}>
      <svg width={width} height={height} style={{ overflow: "visible" }}>
        <line x1={L} x2={R} y1={B} y2={B} stroke="#f3c9dd" strokeWidth={3} />
        <path d={d} fill="none" stroke={PINK} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} />
        {iPeak >= 0 && iPeak !== iNow ? mark(iPeak, false) : null}
        {mark(iNow, true)}
        <text x={L} y={B + 44} fontFamily={fontFamily} fontWeight={900} fontSize={28} fill="#8a6b7c">{md(data.start)}</text>
        <text x={R} y={B + 44} textAnchor="end" fontFamily={fontFamily} fontWeight={900} fontSize={28} fill={INK}>{md(data.date)}</text>
        <text x={(L + R) / 2} y={B + 44} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={24} fill="#8a6b7c">フリマで販売中の平均</text>
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------- 場面

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(9, 9);
  const c = usePop(52, 11);
  const fan = usePop(60, 13);
  // 扇に並べるカード（真ん中は1位のシルエット）
  const fanCards = [byCode(data.items[6].code), byCode(data.items[3].code), data.items[0], byCode(data.items[4].code), byCode(data.items[8].code)];
  return (
    <AbsoluteFill>
      <PinkBg from="#ffe3f0" to="#e9dcff" />
      <Sparkles count={36} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 230 }}>
        <BigText size={120} color={INK} style={{ transform: `scale(${a})`, whiteSpace: "nowrap" }}>
          買うなら今が
        </BigText>
        <BigText size={150} color={PINK_DARK} style={{ transform: `scale(${b}) rotate(${-4 + Math.sin(frame / 5) * 1.5}deg)`, whiteSpace: "nowrap", lineHeight: 1.05 }}>
          チャンス！？
        </BigText>
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: c, transform: `scale(${0.8 + 0.2 * c})` }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: 46, color: INK }}>アイカツ！アンコール パラレル</div>
          <div style={{ fontFamily, fontWeight: 900, fontSize: 52, color: "#fff", background: `linear-gradient(135deg, ${PINK}, ${LAVENDER})`, padding: "12px 40px", borderRadius: 999 }}>
            相場TOP10・直近30日
          </div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 1010 }}>
        <div style={{ position: "relative", width: 1000, height: 420 }}>
          {fanCards.map((it, i) => {
            const k = i - 2;
            const secret = it.rank <= 3;
            return (
              <div key={it.code} style={{ position: "absolute", left: 500 - 125 + k * 165 * fan, top: Math.abs(k) * 30 * fan, width: 250, zIndex: 10 - Math.abs(k), transform: `rotate(${k * 10 * fan}deg) translateY(${(1 - fan) * 800}px)` }}>
                <Img src={art(it)} style={{ width: 250, display: "block", borderRadius: 16, boxShadow: "0 20px 44px rgba(58,34,51,0.3)", filter: secret ? "brightness(0) contrast(1.4)" : "none", border: secret ? `6px solid ${MEDAL[1]}` : "none" }} />
                {secret ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, fontSize: 160, color: "#fff" }}>？</div> : null}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 10位〜4位: 30日のグラフつき */
const RankScene: React.FC<{ it: Item }> = ({ it }) => {
  const frame = useCurrentFrame();
  const head = usePop(0, 9);
  const cardIn = usePop(3, 12);
  const bob = Math.sin(frame / 10) * 4;
  return (
    <AbsoluteFill>
      <PinkBg from="#ffe3f0" to="#efe7ff" />
      <Sparkles count={18} />
      <Header />
      <div style={{ position: "absolute", top: 230, left: 0, right: 0, textAlign: "center", transform: `scale(${head}) rotate(${(1 - head) * -8}deg)` }}>
        <BigText size={140} color={PINK_DARK} style={{ whiteSpace: "nowrap", lineHeight: 1 }}>
          {it.rank}位
        </BigText>
      </div>
      <div style={{ position: "absolute", top: 395, left: 60, right: 60, display: "flex", alignItems: "center", justifyContent: "center", gap: 36 }}>
        <Img src={art(it)} style={{ width: it.wide ? 360 : 250, borderRadius: 20, border: "6px solid #fff", boxShadow: "0 24px 50px rgba(232,64,138,0.3)", transform: `translateY(${(1 - cardIn) * 900 + bob}px) rotate(${it.rank % 2 ? -3 : 3}deg)` }} />
        <div style={{ maxWidth: 520, opacity: cardIn }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: it.name.length > 12 ? 48 : 60, color: INK, lineHeight: 1.15 }}>{it.name}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 16, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontFamily, fontWeight: 900, fontSize: 30, color: "#fff", background: `linear-gradient(135deg, #ff9ad5, ${LAVENDER})`, padding: "4px 18px", borderRadius: 999 }}>パラレル {it.rarity}</span>
            {it.idol ? <span style={{ fontFamily, fontWeight: 700, fontSize: 34, color: "#8a6b7c" }}>{it.idol}</span> : null}
          </div>
          <div style={{ marginTop: 22, display: "flex" }}>
            <PeakChip it={it} at={44} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 775, left: 90 }}>
        <Graph it={it} at={10} />
      </div>
      <div style={{ position: "absolute", top: 1318, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Price value={it.price} at={14} size={115} />
      </div>
    </AbsoluteFill>
  );
};

/** 3位〜1位: シルエット → 名前で絵が出る。グラフは出さない */
const TopScene: React.FC<{ it: Item; s: Scene }> = ({ it, s }) => {
  const frame = useCurrentFrame();
  const nameAt = Math.round((s.name_at ?? 1) * FPS) + 4;
  const priceAt = Math.round((s.price_at ?? 2) * FPS) + 4;
  const head = usePop(0, 9);
  const cardIn = usePop(3, 12);
  const revealed = frame >= nameAt;
  const reveal = interpolate(frame - nameAt, [0, 8], [0, 1], clamp);
  const flash = interpolate(frame - nameAt, [0, 3, 14], [0, 0.9, 0], clamp);
  const namePop = usePop(nameAt, 10);
  const lock = usePop(priceAt + 16, 10);
  const shake = !revealed ? Math.sin(frame * 1.7) * 3 : 0;
  const bob = Math.sin(frame / 10) * 4;
  const medal = MEDAL[it.rank];
  const cardW = it.wide ? 720 : 400;
  return (
    <AbsoluteFill>
      <PinkBg from="#fff3c9" to="#ffd6ea" />
      <Sparkles count={50} color="#fff6c2" />
      {revealed ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 1400, height: 1400, borderRadius: "50%", background: `repeating-conic-gradient(from ${frame * 0.8}deg, rgba(255,255,255,0.55) 0deg 10deg, rgba(255,255,255,0) 10deg 20deg)`, opacity: reveal * 0.8 }} />
        </AbsoluteFill>
      ) : null}
      <Header />
      <div style={{ position: "absolute", top: 225, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 10, transform: `scale(${head}) rotate(${(1 - head) * -8}deg)` }}>
        <span style={{ fontSize: 100, filter: it.rank === 1 ? "none" : "saturate(0.6)" }}>👑</span>
        <BigText size={160} color={medal} style={{ whiteSpace: "nowrap", lineHeight: 1 }}>
          {it.rank === 1 ? "第1位" : `${it.rank}位`}
        </BigText>
      </div>
      <div style={{ position: "absolute", top: 420, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: it.name.length > 12 ? 56 : 66, color: INK, whiteSpace: "nowrap", transform: `scale(${revealed ? namePop : 1})` }}>{revealed ? it.name : "？？？"}</div>
        <div style={{ display: "flex", gap: 14, marginTop: 8, justifyContent: "center", alignItems: "center", opacity: revealed ? 1 : 0 }}>
          <span style={{ fontFamily, fontWeight: 900, fontSize: 30, color: "#fff", background: `linear-gradient(135deg, #ff9ad5, ${LAVENDER})`, padding: "4px 18px", borderRadius: 999 }}>パラレル {it.rarity}</span>
          {it.idol ? <span style={{ fontFamily, fontWeight: 700, fontSize: 36, color: "#8a6b7c" }}>{it.idol}</span> : null}
        </div>
      </div>
      <div style={{ position: "absolute", top: it.wide ? 690 : 580, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ position: "relative", transform: `translateY(${(1 - cardIn) * 900 + bob}px) rotate(${shake + (it.rank % 2 ? -2 : 2)}deg)` }}>
          <Img src={art(it)} style={{ width: cardW, display: "block", borderRadius: 22, border: `8px solid ${medal}`, boxShadow: `0 0 ${40 + 30 * reveal}px ${medal}, 0 30px 60px rgba(58,34,51,0.3)`, filter: `brightness(${reveal}) contrast(${1 + (1 - reveal) * 0.5})` }} />
          {!revealed ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, fontSize: 240, color: "#fff", opacity: 0.9 }}>？</div> : null}
        </div>
      </div>
      <div style={{ position: "absolute", top: 1180, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <Price value={it.price} at={priceAt} size={140} />
        <div style={{ transform: `scale(${lock})`, opacity: lock > 0.02 ? 1 : 0, display: "flex", alignItems: "center", gap: 14, fontFamily, fontWeight: 900, fontSize: 38, color: INK, background: "rgba(255,255,255,0.92)", border: `4px dashed ${PINK}`, padding: "14px 30px", borderRadius: 26, whiteSpace: "nowrap" }}>
          <span style={{ fontSize: 40 }}>🔒</span>30日のグラフは サイトで公開中
        </div>
      </div>
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const glow = 0.6 + 0.4 * Math.abs(Math.sin(frame / 8));
  const top3 = data.items.slice(0, 3);
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 220, gap: 38 }}>
        <BigText size={72} color={INK} style={{ transform: `scale(${a})` }}>
          <span style={{ color: PINK_DARK }}>TOP3</span>の30日グラフと
          <br />
          全カードの相場は
        </BigText>
        <div style={{ display: "flex", gap: 18, alignItems: "flex-end", transform: `scale(${b})` }}>
          {top3.map((it) => (
            <div key={it.code} style={{ position: "relative" }}>
              <Img src={art(it)} style={{ height: it.wide ? 170 : 250, borderRadius: 12, border: `5px solid ${MEDAL[it.rank]}`, boxShadow: "0 8px 18px rgba(232,64,138,0.25)", display: "block" }} />
              <div style={{ position: "absolute", left: -12, top: -18, fontFamily, fontWeight: 900, fontSize: 40, color: "#fff", background: MEDAL[it.rank], width: 64, height: 64, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>{it.rank}</div>
            </div>
          ))}
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 62, color: "#fff", background: `linear-gradient(90deg, ${PINK}, ${LAVENDER})`, padding: "26px 60px", borderRadius: 999, boxShadow: `0 0 ${40 * glow}px rgba(255,95,162,${0.6 * glow})` }}>
          プロフィールのリンクから
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 56, color: INK, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 42, color: PINK_DARK, opacity: b }}>ほしいカード、チェックしてね</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: "#8a6b7c", textAlign: "center", lineHeight: 1.7 }}>
          ※ パラレル版の、フリマで販売中の出品の平均（{md(data.start)}〜{md(data.date)}）による参考値です
          <br />
          これからの値段を約束するものではありません
          <br />
          非公式のファンサイトです　VOICEVOX:春日部つむぎ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const CHANCE_FRAMES = Math.round(tl.total * FPS);

export const CmChance: React.FC<{ bgm?: boolean }> = ({ bgm = true }) => {
  const frame = useCurrentFrame();
  const body = (s: Scene) => {
    if (s.key === "hook") return <Hook />;
    if (s.key === "end") return <End />;
    const it = byCode(s.code as string);
    return it.rank <= 3 ? <TopScene it={it} s={s} /> : <RankScene it={it} />;
  };
  const fadeOut = interpolate(frame, [CHANCE_FRAMES - 30, CHANCE_FRAMES], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#fff0f7" }}>
      {/* BGM はランキング動画（CmRanking）の曲を使い回す */}
      {bgm ? <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * fadeOut} /> : null}
      {(tl.scenes as Scene[]).map((s) => (
        <Sequence key={s.key} from={Math.round(s.start * FPS)} durationInFrames={Math.round(s.dur * FPS)}>
          {body(s)}
          {s.voices.map((v) => (
            <Sequence key={v.file} from={Math.round(v.at * FPS) + 4}>
              <Audio src={staticFile(`audio/${v.file}`)} volume={1} />
            </Sequence>
          ))}
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
