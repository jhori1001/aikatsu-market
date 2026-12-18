import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import diff from "./diff.json";
import tl from "./diff-timeline.json";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop, yen } from "./common";

/*
 * 「前回のパラレルTOP10、N日でどう動いた？」（縦型 1080×1920、30fps）。2026-11-17〜。
 * カドソバの RankingDiff（nichirin-market/cm/src/Diff.tsx）と同じ流れを、アイカツの見た目（ピンク・丸ゴシック）で。
 *
 * データは tools/make_diff_data.py が公開サイトの作り置きのページから作った src/diff.json（Actions も DB も使わない）。
 * 台本と場面の長さは tools/make_diff_narration.py の src/diff-timeline.json。
 * 流れ: 問いかけ → 順位の入れ替わり（線、TOP10入りを強調）→ 上がった → 下がった → 1位 → プロフィールのリンクへ。
 * 1位を最後まで隠さない（焦らしすぎない）。大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

type Item = (typeof diff.items)[number];
const FPS = tl.fps;
const DOWN = "#6f8cff";
const byCode = (c: string) => diff.items.find((x) => x.code === c) as Item;
// 比べる相手の呼び方（N日前と比べるときは「2週間前」など。2026-12-06〜）
const SPAN = (tl as { span_label?: string | null }).span_label ?? null;
// 同じ日の2つの時刻（15時→20時）でくらべるとき（2026-12-16〜、2弾の発売日。diff.span.prev / now）
const SPN = (diff as { span?: { prev?: string; now?: string } | null }).span ?? null;
const INTRA = !!SPN?.prev;
const PREV = INTRA ? (SPN!.prev as string) : SPAN === "1日" ? "前日" : SPAN ? `${SPAN}前` : "前回";
const NOW = INTRA ? (SPN!.now as string) : "今日";
// 見出し（弾をしぼったときは「2弾 TOP10」。2026-12-16〜）
const HEAD = (diff as { heading?: { title: string; note: string } | null }).heading ?? { title: "アイカツ！アンコール パラレルTOP10", note: "パラレル版の、" };
const md = (d: string) => (/^\d{4}-/.test(d) ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : d);
const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±");
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const art = (it: Item) => staticFile(`cards/${it.code}.webp`);
const rarityLabel = (it: Item) => `${it.rarity}${it.code.endsWith("_p1") ? "★" : ""}`; // ★はパラレル版（2弾の前日比は通常版もまざる）

const Heading: React.FC<{ kicker: string; children: React.ReactNode; color?: string }> = ({ kicker, children, color = PINK_DARK }) => {
  const a = usePop(0, 13);
  return (
    <div style={{ position: "absolute", top: 160, left: 0, right: 0, textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * -30}px)` }}>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK, letterSpacing: "0.08em" }}>{kicker}</div>
      <BigText size={84} color={color} style={{ marginTop: 4 }}>
        {children}
      </BigText>
    </div>
  );
};

const Pill: React.FC<{ children: React.ReactNode; bg?: string; color?: string }> = ({ children, bg = "#ffffff", color = INK }) => (
  <div style={{ fontFamily, fontWeight: 900, fontSize: 34, padding: "10px 24px", borderRadius: 999, background: bg, color, border: "3px solid #ffd0e6", whiteSpace: "nowrap" }}>{children}</div>
);

const Art: React.FC<{ it: Item; width: number }> = ({ it, width }) => (
  <Img src={art(it)} style={{ width: it.wide ? width * 1.35 : width, borderRadius: 22, border: "6px solid #ffffff", boxShadow: "0 24px 50px rgba(232,64,138,0.3)" }} />
);

/** 値動きの折れ線。前回と今日に印 */
const Graph: React.FC<{ it: Item; at: number; color: string }> = ({ it, at, color }) => {
  const frame = useCurrentFrame();
  const pts = it.graph;
  if (pts.length < 2) return null;
  const width = 880, height = 330;
  const ps = pts.map((p) => p.price);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const pad = (hi - lo) * 0.25 || hi * 0.05;
  const L = 40, R = width - 40, T = 60, B = height - 60;
  const X = (i: number) => L + (i / (pts.length - 1)) * (R - L);
  const Y = (v: number) => B - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * (B - T);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.price).toFixed(1)}`).join(" ");
  const prog = ease((frame - at) / 30);
  const iPrev = pts.findIndex((p) => p.date === diff.prev_date);
  const iNow = pts.length - 1;
  // 2つの点のうち、高いほうはラベルを点の上に、低いほうは下に出す（数日しか離れていないので重ならないように）
  const higher = (i: number) => {
    const other = i === iNow ? iPrev : iNow;
    return other < 0 || pts[i].price >= pts[other].price;
  };
  const mark = (i: number, strong: boolean) =>
    i < 0 ? null : (
      <g opacity={interpolate(prog, [i / iNow - 0.05, i / iNow], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}>
        <circle cx={X(i)} cy={Y(pts[i].price)} r={strong ? 15 : 12} fill="#ffffff" stroke={strong ? color : "#c9a9bb"} strokeWidth={7} />
        <text x={X(i) < 300 ? X(i) - 12 : X(i) + (strong ? 10 : -18)} y={Y(pts[i].price) + (higher(i) ? -30 : 52)} textAnchor={X(i) < 300 ? "start" : "end"} fontFamily={fontFamily} fontWeight={900} fontSize={strong ? 42 : 32} fill={strong ? color : "#8a6b7c"}>
          {strong ? `${NOW} ` : `${PREV} `}
          {yen(pts[i].price)}
        </text>
      </g>
    );
  return (
    <div style={{ background: "rgba(255,255,255,0.85)", borderRadius: 40, padding: "10px 0", boxShadow: "0 16px 40px rgba(232,64,138,0.18)" }}>
      <svg width={width} height={height} style={{ overflow: "visible" }}>
        <line x1={L} x2={R} y1={B} y2={B} stroke="#f3c9dd" strokeWidth={3} />
        {iPrev >= 0 ? <rect x={X(iPrev)} y={T - 24} width={X(iNow) - X(iPrev)} height={B - T + 24} rx={12} fill={color} opacity={0.12 * prog} /> : null}
        <path d={d} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - prog} />
        {mark(iPrev, false)}
        {mark(iNow, true)}
        {INTRA ? null : (
          <>
            <text x={L} y={B + 44} fontFamily={fontFamily} fontWeight={900} fontSize={28} fill="#8a6b7c">{md(pts[0].date)}</text>
            <text x={R} y={B + 44} textAnchor="end" fontFamily={fontFamily} fontWeight={900} fontSize={28} fill={INK}>{md(diff.date)}</text>
          </>
        )}
        <text x={(L + R) / 2} y={B + 44} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={24} fill="#8a6b7c">販売中の平均・{INTRA ? `${PREV}と${NOW}` : `${pts.length}日分`}</text>
      </svg>
    </div>
  );
};

const Change: React.FC<{ it: Item; at: number; color: string; size?: number }> = ({ it, at, color, size = 150 }) => {
  // 今日の値段を大きく、前日の値段と差はその上に小さく（2026-12-18、ユーザー指示「金額を大きく見せたい 前日はその上でいいねん」）
  const frame = useCurrentFrame();
  const to = it.to ?? it.price ?? 0;
  const v = to * ease((frame - at) / 18);
  const pop = usePop(at, 10);
  return (
    <div style={{ textAlign: "center", transform: `scale(${0.6 + 0.4 * pop})` }}>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK, marginBottom: 4 }}>
        {PREV} {yen(it.from ?? 0)}
        <span style={{ color, marginLeft: 16 }}>
          {sign(it.change ?? 0)}
          {Math.abs(it.change ?? 0).toLocaleString("ja-JP")}円（{sign(it.change_ratio ?? 0)}
          {Math.abs(it.change_ratio ?? 0)}%）
        </span>
      </div>
      <BigText size={size} color={color}>
        {(Math.round(v / 10) * 10).toLocaleString("ja-JP")}円
      </BigText>
    </div>
  );
};

// ---------------------------------------------------------------- 場面

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(10, 10);
  const c = usePop(20, 12);
  // 冒頭にカードを3枚（2026-12-06、ユーザー指示「冒頭はカードを載せたい、3枚ぐらい」）。
  // この動画で取り上げるカード（上がった・1位・TOP10入り）を扇形に。真ん中が1位
  const fan = usePop(14, 13);
  const fanCards = [...new Set([tl.up, tl.top, tl.new])].map(byCode).filter(Boolean);
  return (
    <AbsoluteFill>
      <PinkBg />
      <Sparkles count={30} />
      <AbsoluteFill style={{ alignItems: "center", top: 1010 }}>
        <div style={{ position: "relative", width: 1000, height: 460 }}>
          {fanCards.map((it, i) => {
            const k = i - (fanCards.length - 1) / 2;
            const w = it.wide ? 330 : 250;
            const center = it.code === tl.top;
            return (
              <Img
                key={it.code}
                src={art(it)}
                style={{
                  position: "absolute",
                  left: 500 - w / 2 + k * 250 * fan,
                  top: Math.abs(k) * 40 * fan + (it.wide ? 90 : 0),
                  width: center ? w * 1.15 : w,
                  marginLeft: center ? -w * 0.075 : 0,
                  borderRadius: 18,
                  border: "6px solid #ffffff",
                  boxShadow: "0 24px 50px rgba(232,64,138,0.3)",
                  transform: `rotate(${k * 9 * fan}deg) translateY(${(1 - fan) * 800}px)`,
                  zIndex: center ? 5 : 1,
                }}
              />
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: 260, flexDirection: "column", gap: 26 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 46, color: INK, opacity: a, letterSpacing: "0.06em" }}>{HEAD.title}</div>
        <BigText size={124} color={INK} style={{ transform: `scale(${a})` }}>
          {INTRA ? (
            <>
              <span style={{ color: PINK_DARK }}>{PREV}</span>から
            </>
          ) : SPAN === "1日" ? (
            <>
              <span style={{ color: PINK_DARK }}>前日</span>から
            </>
          ) : SPAN ? (
            <>
              この<span style={{ color: PINK_DARK }}>{SPAN}</span>で
            </>
          ) : (
            <>
              前回から
              <br />
              <span style={{ color: PINK_DARK }}>{tl.days}日</span>で
            </>
          )}
        </BigText>
        <BigText size={134} color={PINK_DARK} style={{ transform: `scale(${b}) rotate(${-3 + Math.sin(frame / 5) * 1.2}deg)` }}>
          どう動いた？
        </BigText>
        <div style={{ opacity: c, marginTop: 16 }}>
          <Pill>
            {md(diff.prev_date)} → {md(diff.date)}
          </Pill>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Chart: React.FC = () => {
  const frame = useCurrentFrame();
  const hot = tl.new;
  const xL = 170, xR = 470, y0 = 440, step = 108;
  const Y = (r: number) => y0 + (r - 1) * step;
  const prog = ease((frame - 18) / 40);
  return (
    <AbsoluteFill>
      <PinkBg />
      <Heading kicker={INTRA ? `${md((diff as { day?: string }).day ?? "")} ${PREV} → ${NOW}` : `${PREV} ${md(diff.prev_date)} → 今日 ${md(diff.date)}`}>順位の動き</Heading>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <text x={xL} y={y0 - 66} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={32} fill="#8a6b7c">{PREV}</text>
        <text x={xR} y={y0 - 66} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={32} fill={INK}>{NOW}</text>
        {diff.items.map((it) => {
          const isNew = it.prev_rank === null;
          const moved = isNew || it.prev_rank !== it.rank;
          const color = !moved ? "rgba(58,34,51,0.18)" : isNew || it.rank < (it.prev_rank ?? 99) ? PINK : DOWN;
          const from = isNew ? `M${xL + 40} ${Y(it.rank)}` : `M${xL} ${Y(it.prev_rank as number)}`;
          const d = isNew
            ? `${from} L${xR} ${Y(it.rank)}`
            : `${from} C${(xL + xR) / 2} ${Y(it.prev_rank as number)} ${(xL + xR) / 2} ${Y(it.rank)} ${xR} ${Y(it.rank)}`;
          return (
            <path key={it.code} d={d} fill="none" stroke={color} strokeWidth={it.code === hot ? 14 : moved ? 8 : 4} strokeLinecap="round" strokeDasharray={isNew ? "4 18" : undefined} pathLength={isNew ? undefined : 1} {...(isNew ? { opacity: prog } : { strokeDasharray: 1, strokeDashoffset: 1 - prog })} />
          );
        })}
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i}>
            <circle cx={xL} cy={Y(i + 1)} r={30} fill="#ffffff" stroke="#f3c9dd" strokeWidth={4} />
            <text x={xL} y={Y(i + 1) + 12} textAnchor="middle" fontFamily={fontFamily} fontWeight={900} fontSize={32} fill="#8a6b7c">{i + 1}</text>
          </g>
        ))}
      </svg>
      {diff.items.map((it, i) => {
        const isHot = it.code === hot;
        const a = interpolate(frame, [30 + i * 3, 42 + i * 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const isNew = it.prev_rank === null;
        const diffR = isNew ? 0 : (it.prev_rank as number) - it.rank;
        const label = isNew ? "TOP10入り！" : diffR > 0 ? `▲${diffR}` : diffR < 0 ? `▼${-diffR}` : "→ 変わらず";
        const color = isNew || diffR > 0 ? PINK_DARK : diffR < 0 ? DOWN : "#8a6b7c";
        return (
          <div key={it.code} style={{ position: "absolute", left: xR - 34, top: Y(it.rank) - 46, height: 92, width: 1080 - xR - 40, display: "flex", alignItems: "center", gap: 16, opacity: a, background: isHot ? "rgba(255,95,162,0.18)" : "rgba(255,255,255,0.55)", borderRadius: 22 }}>
            <div style={{ fontFamily, fontWeight: 900, fontSize: 44, width: 68, textAlign: "center", color: it.rank <= 3 ? PINK_DARK : INK }}>{it.rank}</div>
            <Img src={art(it)} style={{ height: 80, borderRadius: 8, boxShadow: "0 4px 10px rgba(58,34,51,0.25)" }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <div style={{ fontFamily, fontWeight: 900, fontSize: 30, color: INK, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 400 }}>{it.name}</div>
              <div style={{ fontFamily, fontWeight: 900, fontSize: 26, color, lineHeight: 1.15 }}>{label}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Spot: React.FC<{ it: Item; kind: "up" | "down" | "top" }> = ({ it, kind }) => {
  const color = kind === "down" ? DOWN : PINK_DARK;
  const pop = usePop(0, 12);
  const head =
    kind === "top" ? (
      <>1位は…</>
    ) : (
      <>
        {it.prev_rank === null
          ? `TOP10入り！ ${it.rank}位`
          : it.prev_rank === it.rank
            ? `${it.rank}位キープ`
            : `${kind === "up" ? "▲" : "▼"} ${it.prev_rank}位 → ${it.rank}位`}
      </>
    );
  return (
    <AbsoluteFill>
      <PinkBg from={kind === "down" ? "#dfe6ff" : "#ffd6ea"} />
      <Heading kicker={kind === "up" ? "値上がり！" : kind === "down" ? (it.prev_rank !== null && it.rank > it.prev_rank ? "順位ダウン" : "値下がり") : `${it.prev_rank === 1 ? "1位キープ" : "新1位"}`} color={color}>
        {head}
      </Heading>
      <div style={{ position: "absolute", top: 380, left: 60, right: 60, display: "flex", justifyContent: "center", alignItems: "center", gap: 36, transform: `scale(${0.85 + 0.15 * pop})` }}>
        <Art it={it} width={it.wide ? 300 : 290} />
        <div style={{ maxWidth: 520 }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: it.name.length > 11 ? 50 : 62, color: INK, lineHeight: 1.15 }}>{it.name}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
            <Pill bg={PINK} color="#ffffff">{rarityLabel(it)}</Pill>
            {it.idol ? <Pill>{it.idol}</Pill> : null}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 860, left: 100 }}>
        <Graph it={it} at={8} color={color} />
      </div>
      <div style={{ position: "absolute", top: 1240, left: 0, right: 0 }}>
        <Change it={it} at={30} color={color} />
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const glow = 0.6 + 0.4 * Math.abs(Math.sin(frame / 8));
  const shown = new Set([tl.new, tl.up, tl.down, tl.top]);
  const rest = diff.items.filter((x) => !shown.has(x.code)).slice(0, 5);
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", flexDirection: "column", paddingTop: 230, gap: 40 }}>
        <BigText size={70} color={INK} style={{ transform: `scale(${a})` }}>
          ほかのカードと
          <br />
          <span style={{ color: PINK_DARK }}>全カード</span>の値動きグラフは
        </BigText>
        <div style={{ display: "flex", gap: 12, alignItems: "center", transform: `scale(${b})` }}>
          {rest.map((it) => (
            <Img key={it.code} src={art(it)} style={{ height: 180, borderRadius: 12, border: "4px solid #fff", boxShadow: "0 8px 18px rgba(232,64,138,0.25)" }} />
          ))}
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 62, color: "#fff", background: `linear-gradient(90deg, ${PINK}, ${LAVENDER})`, padding: "26px 60px", borderRadius: 999, boxShadow: `0 0 ${40 * glow}px rgba(255,95,162,${0.6 * glow})` }}>
          プロフィールのリンクから
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 56, color: INK, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 44, color: PINK_DARK, opacity: b }}>次の動きもチェックしてね</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: "#8a6b7c", textAlign: "center", lineHeight: 1.7 }}>
          ※ {HEAD.note}フリマで販売中の出品の平均を
          <br />
          {INTRA ? `${md((diff as { day?: string }).day ?? "")} の ${PREV}と${NOW}` : `${PREV} ${md(diff.prev_date)} と今日 ${md(diff.date)}`} で比べた参考値です
          <br />
          非公式のファンサイトです　VOICEVOX:春日部つむぎ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const DIFF_FRAMES = Math.round(tl.total * tl.fps);

export const CmDiff: React.FC = () => {
  const frame = useCurrentFrame();
  const body: Record<string, React.ReactNode> = {
    hook: <Hook />,
    chart: <Chart />,
    up: <Spot it={byCode(tl.up)} kind="up" />,
    down: <Spot it={byCode(tl.down)} kind="down" />,
    top: <Spot it={byCode(tl.top)} kind="top" />,
    end: <End />,
  };
  // BGM はランキング動画（CmRanking）の曲を使い回し、最後の1秒でフェードアウト
  const fadeOut = interpolate(frame, [DIFF_FRAMES - 30, DIFF_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#fff0f7" }}>
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * fadeOut} />
      {tl.scenes.map((s) => (
        <Sequence key={s.key} from={Math.round(s.start * FPS)} durationInFrames={Math.round(s.dur * FPS)}>
          {body[s.key]}
          <Sequence from={4}>
            <Audio src={staticFile(`audio/narr-df-${s.key}.wav`)} volume={1} />
          </Sequence>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
