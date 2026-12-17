import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, Narration, PinkBg, Sparkles, fontFamily, usePop } from "./common";
import { EndSearch } from "./end";
import type { Line } from "./lines";
import data from "./rank.json";
import tl from "./rank-timeline.json";

// 相場ランキング（毎回のデータで作る版。2026-12-16〜、ユーザー指示「アイカツ2弾は…4日目は全部のランキング動画」）。
// 見た目は CmRanking（2026-11-15 の手作りの回）と同じ。データは tools/make_rank_data.py が公開サイトの作り置きのページから
// 作った src/rank.json、声と場面の長さは tools/make_rank_narration.py の src/rank-timeline.json（Actions も DB も使わない）。
// 2弾だけ（--series E2）のときは、通常版とパラレル版がまざる。値動きのチップは「前日比」（前の日の点が無いカードは出さない）。

type Rank = {
  rank: number;
  code: string;
  name: string;
  idol: string;
  rarity: string;
  parallel: boolean;
  price: number;
  change: number | null;
  wide?: boolean;
  shop?: number | null; // 店の値段
  basis?: string; // "flea"（フリマの平均）か "shop"（フリマの相場がまだ無く、店の値段で順位に入れた）
};

const RANKS: Rank[] = data.items as Rank[];
const AS_OF = data.as_of_label;
const FPS = 30;
const LINES: Line[] = tl.lines as Line[];
const REVEAL: Record<number, { name: number; price: number }> = tl.reveal as Record<number, { name: number; price: number }>;
const MEDAL: Record<number, { color: string; label: string }> = {
  1: { color: "#f5b700", label: "👑" },
  2: { color: "#a9b4c2", label: "👑" },
  3: { color: "#d08a4e", label: "👑" },
};

const fade = (frame: number, len: number) =>
  interpolate(frame, [0, 5, len - 5, len], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const shot = (code: string) => staticFile(`cards/${code}.webp`);
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;

/** 上の帯: ランキング名と日付（どの場面でも出す） */
const Header: React.FC = () => (
  <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
    <div
      style={{
        fontFamily,
        fontWeight: 900,
        fontSize: 34,
        color: "#fff",
        background: `linear-gradient(135deg, ${PINK}, ${LAVENDER})`,
        padding: "10px 30px",
        borderRadius: 999,
        boxShadow: "0 10px 26px rgba(255,95,162,0.35)",
      }}
    >
      {data.title}｜{AS_OF}
    </div>
  </div>
);

const Intro: React.FC<{ len: number }> = ({ len }) => {
  const frame = useCurrentFrame();
  const t1 = usePop(0, 10);
  const t2 = usePop(6, 10);
  const t3 = usePop(12, 9);
  const fan = usePop(16, 13);
  const n = RANKS.length;
  const fanCards = [RANKS[Math.min(9, n - 1)], RANKS[Math.min(5, n - 1)], RANKS[0], RANKS[Math.min(6, n - 1)], RANKS[Math.min(2, n - 1)]].filter(
    (r, i, a) => a.findIndex((x) => x.code === r.code) === i,
  );
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg />
      <Sparkles count={36} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 190 }}>
        <BigText size={84} color={INK} style={{ transform: `scale(${t1})`, whiteSpace: "nowrap" }}>
          アイカツ！アンコール
        </BigText>
        <BigText size={150} style={{ transform: `scale(${t2})`, whiteSpace: "nowrap", marginTop: 10 }}>
          {data.big[0]}
          <br />
          {data.big[1]}
        </BigText>
        <BigText size={230} color={LAVENDER} style={{ transform: `scale(${t3}) rotate(${(1 - t3) * -10}deg)`, whiteSpace: "nowrap", lineHeight: 1 }}>
          TOP{n}
        </BigText>
        <div style={{ marginTop: 18, fontFamily, fontWeight: 900, fontSize: 34, color: INK, background: "rgba(255,255,255,0.85)", padding: "8px 26px", borderRadius: 999, opacity: t3 }}>
          {AS_OF}・{RANKS.some((r) => r.basis === "shop") ? "フリマの平均・ショップ価格" : "フリマで販売中の出品の平均"}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 1060 }}>
        <div style={{ position: "relative", width: 1000, height: 420 }}>
          {fanCards.map((r, i) => {
            const k = i - Math.floor(fanCards.length / 2);
            return (
              <Img
                key={r.code}
                src={shot(r.code)}
                style={{
                  position: "absolute",
                  left: 500 - 130 + k * 170 * fan,
                  top: Math.abs(k) * 30 * fan + (r.wide ? 90 : 0),
                  width: 260,
                  borderRadius: 16,
                  boxShadow: "0 20px 44px rgba(58,34,51,0.3)",
                  transform: `rotate(${k * 10 * fan}deg) translateY(${(1 - fan) * 700}px)`,
                  zIndex: 10 - Math.abs(k),
                }}
              />
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 価格のカウントアップ */
const Price: React.FC<{ value: number; at: number; size: number }> = ({ value, at, size }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = 1 - Math.pow(1 - p, 3);
  const pop = usePop(at, 9);
  return (
    <BigText size={size} style={{ transform: `scale(${0.6 + 0.4 * pop})`, opacity: p > 0 ? 1 : 0, whiteSpace: "nowrap", lineHeight: 1 }}>
      {yen(Math.round((value * eased) / 10) * 10)}
    </BigText>
  );
};

const RankScene: React.FC<{ r: Rank; len: number }> = ({ r, len }) => {
  const frame = useCurrentFrame();
  const top3 = r.rank <= 3;
  const rv = REVEAL[r.rank];
  const nameAt = rv ? rv.name : 0;
  const priceAt = rv ? rv.price : 14;
  const head = usePop(0, 9);
  const cardIn = usePop(3, 12);
  const revealed = frame >= nameAt;
  const flash = top3 ? interpolate(frame - nameAt, [0, 3, 14], [0, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const reveal = top3 ? interpolate(frame - nameAt, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const namePop = usePop(nameAt, 10);
  const chip = usePop(priceAt + 12, 8);
  const shake = top3 && !revealed ? Math.sin(frame * 1.7) * 3 : 0;
  const bob = Math.sin(frame / 10) * 4;
  const cardW = r.wide ? (top3 ? 800 : 740) : top3 ? 455 : 435;
  const medal = MEDAL[r.rank];
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg from={top3 ? "#fff3c9" : "#ffe3f0"} to={top3 ? "#ffd6ea" : "#efe7ff"} />
      <Sparkles count={top3 ? 50 : 22} color={top3 ? "#fff6c2" : "#ffffff"} />
      {top3 && revealed ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              width: 1400,
              height: 1400,
              borderRadius: "50%",
              background: `repeating-conic-gradient(from ${frame * 0.8}deg, rgba(255,255,255,0.55) 0deg 10deg, rgba(255,255,255,0) 10deg 20deg)`,
              opacity: reveal * 0.8,
            }}
          />
        </AbsoluteFill>
      ) : null}
      <Header />
      {/* 順位 */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 220 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, transform: `scale(${head}) rotate(${(1 - head) * -8}deg)` }}>
          {medal ? <span style={{ fontSize: 110, filter: r.rank === 1 ? "none" : "saturate(0.6)" }}>{medal.label}</span> : null}
          <BigText size={top3 ? 170 : 150} color={medal ? medal.color : PINK_DARK} style={{ whiteSpace: "nowrap", lineHeight: 1 }}>
            {r.rank === 1 ? "第1位" : `${r.rank}位`}
          </BigText>
        </div>
      </AbsoluteFill>
      {/* 名前・アイドル */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 420 }}>
        <div
          style={{
            fontFamily,
            fontWeight: 900,
            fontSize: r.name.length > 12 ? 54 : 64,
            color: INK,
            whiteSpace: "nowrap",
            transform: `scale(${revealed ? namePop : 1})`,
          }}
        >
          {revealed ? r.name : "？？？"}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 8, alignItems: "center", opacity: revealed ? 1 : 0 }}>
          <span style={{ fontFamily, fontWeight: 900, fontSize: 30, color: "#fff", background: `linear-gradient(135deg, #ff9ad5, ${LAVENDER})`, padding: "4px 18px", borderRadius: 999 }}>
            {r.parallel ? `パラレル ${r.rarity}` : r.rarity}
          </span>
          <span style={{ fontFamily, fontWeight: 700, fontSize: 36, color: "#8a6b7c" }}>{r.idol}</span>
        </div>
      </AbsoluteFill>
      {/* カード */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: r.wide ? 700 : 585 }}>
        <div style={{ position: "relative", transform: `translateY(${(1 - cardIn) * 900 + bob}px) rotate(${shake + (r.rank % 2 ? -2 : 2)}deg)` }}>
          <Img
            src={shot(r.code)}
            style={{
              width: cardW,
              display: "block",
              borderRadius: 22,
              border: medal ? `8px solid ${medal.color}` : "6px solid #fff",
              boxShadow: medal ? `0 0 ${40 + 30 * reveal}px ${medal.color}, 0 30px 60px rgba(58,34,51,0.3)` : "0 30px 60px rgba(58,34,51,0.3)",
              filter: top3 ? `brightness(${reveal}) contrast(${1 + (1 - reveal) * 0.5})` : "none",
            }}
          />
          {top3 && !revealed ? (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, fontSize: 260, color: "#fff", opacity: 0.9 }}>
              ？
            </div>
          ) : null}
          <div
            style={{
              position: "absolute",
              right: -46,
              top: 26,
              transform: `scale(${chip}) rotate(6deg)`,
              opacity: chip > 0.02 && r.change !== null ? 1 : 0,
              fontFamily,
              fontWeight: 900,
              fontSize: 40,
              color: "#fff",
              background: (r.change ?? 0) >= 0 ? "linear-gradient(135deg, #ff7aa8, #ff5fa2)" : "linear-gradient(135deg, #7aa7ff, #5f8bff)",
              padding: "10px 24px",
              borderRadius: 999,
              boxShadow: "0 12px 28px rgba(255,95,162,0.4)",
              whiteSpace: "nowrap",
            }}
          >
            {data.chip_label} {(r.change ?? 0) >= 0 ? "＋" : "－"}
            {Math.abs(r.change ?? 0).toFixed(1)}% {(r.change ?? 0) >= 0 ? "↗" : "↘"}
          </div>
        </div>
      </AbsoluteFill>
      {/* 価格 */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 470 }}>
        {/* フリマの平均の上に、店の値段を小さく並べる（2026-12-17〜） */}
        <div style={{ display: "flex", gap: 14, alignItems: "center", opacity: frame >= priceAt ? 1 : 0, marginBottom: 6 }}>
          <span style={{ fontFamily, fontWeight: 900, fontSize: 32, color: INK }}>
            {r.basis === "shop" ? "ショップ販売価格（フリマはまだ）" : "フリマ販売中の平均"}
          </span>
          {r.basis !== "shop" && r.shop ? (
            <span style={{ fontFamily, fontWeight: 900, fontSize: 30, color: "#fff", background: LAVENDER, padding: "4px 18px", borderRadius: 999 }}>
              ショップ {yen(r.shop)}
            </span>
          ) : null}
        </div>
        <Price value={r.price} at={priceAt} size={top3 ? 150 : 130} />
      </AbsoluteFill>
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};

// 場面の切り替えはナレーションの 0.1秒前
// 場面の頭（tl.scene_at: [タイトル, N位, …, 1位, 検索] の秒）
const at = (i: number) => Math.round((tl.scene_at[i] - 0.1) * FPS);
export const RANK_LIVE_FRAMES = Math.round(tl.total * FPS);

export const CmRankLive: React.FC = () => {
  // scene_at[1] が いちばん下の順位、[n] が 1位
  const scenes = RANKS.slice()
    .reverse()
    .map((r, k) => ({ r, from: at(k + 1), to: at(k + 2) + 2 }));
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff0f7" }}>
      {/* BGM はほかのアイカツの動画と同じ曲（2026-12-17、ユーザー指摘「BGM使われてないじゃん 次回は使って」。
          前は CM 用に作った bgm-rank.wav（50秒・小さめ）で、ナレーションの下でほとんど聞こえず、50秒で切れていた） */}
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * interpolate(useCurrentFrame(), [RANK_LIVE_FRAMES - 30, RANK_LIVE_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      <Sequence durationInFrames={at(1) + 2}>
        <Intro len={at(1) + 2} />
      </Sequence>
      {scenes.map(({ r, from, to }) => (
        <Sequence key={r.code} from={from} durationInFrames={to - from}>
          <RankScene r={r} len={to - from} />
        </Sequence>
      ))}
      <Sequence from={at(RANKS.length + 1)}>
        <EndSearch />
      </Sequence>
      <Narration lines={LINES} bottom={480} />
    </AbsoluteFill>
  );
};
