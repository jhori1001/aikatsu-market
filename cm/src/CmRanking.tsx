import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BigText, Bgm, INK, LAVENDER, Narration, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop } from "./common";
import { EndSearch } from "./end";
import { LINES_RK } from "./lines";

// 相場ランキング トップ10（約50秒、2026-11-15）。縦型 1080×1920、声は つむぎ。
// 値段は 2026-11-15 時点のパラレル（ER・PR）の販売中の平均（inspect の RANK、7日前との差つき）。
// カードの絵は card-sheets（codes 指定・大きい画像）から切り出したもの（public/shots/rank-*.jpg、リポジトリには入れない）。
// 売る側の言葉（売りどき・儲かる）は使わない。大事なものは 上 150〜下 1440px に置く（TikTok・ショートの表示に隠れないように）。
//
// 0.0〜3.6秒   タイトル（カードが扇形に広がる）
// 3.6〜31.2秒  10位〜4位（1枚ずつ、順位・名前・アイドル・価格・7日の値動き）
// 31.2〜45.8秒 3位〜1位（シルエット → 名前のところで絵が出る → 価格がカウントアップ）
// 45.8〜50秒   検索

type Rank = {
  rank: number;
  code: string;
  name: string;
  idol: string;
  rarity: string;
  price: number;
  change: number; // 7日前との差（%）
  wide?: boolean; // アクセサリーは横長の絵
};

const RANKS: Rank[] = [
  { rank: 1, code: "E1-30", name: "オデットスワン", idol: "大空あかり", rarity: "ER", price: 49430, change: 31.1 },
  { rank: 2, code: "E1-04", name: "オーロラキスリボン", idol: "星宮いちご", rarity: "PR", price: 16370, change: 3.0, wide: true },
  { rank: 3, code: "E1-01", name: "オーロラキスキャミソール", idol: "星宮いちご", rarity: "PR", price: 15580, change: 20.2 },
  { rank: 4, code: "E1-03", name: "オーロラキスバレエシューズ", idol: "星宮いちご", rarity: "PR", price: 11920, change: 9.7 },
  { rank: 5, code: "E1-02", name: "オーロラキスドレープスカート", idol: "星宮いちご", rarity: "PR", price: 11430, change: 8.5 },
  { rank: 6, code: "E1-32", name: "オーロラペガサス", idol: "ハナ", rarity: "ER", price: 9060, change: 39.0 },
  { rank: 7, code: "E1-31", name: "リルリボンストーリー", idol: "姫石らき", rarity: "ER", price: 8830, change: 1.5 },
  { rank: 8, code: "E1-33", name: "天の川コズミックワンショルダー", idol: "霧矢あおい", rarity: "PR", price: 6770, change: 7.0 },
  { rank: 9, code: "E1-35", name: "天の川コズミックブーツ", idol: "霧矢あおい", rarity: "PR", price: 6610, change: 17.0 },
  { rank: 10, code: "E1-36", name: "天の川コズミックカチューシャ", idol: "霧矢あおい", rarity: "PR", price: 6500, change: 5.3, wide: true },
];

const AS_OF = "2026年11月15日時点";
const FPS = 30;

// 3位〜1位: ナレーションで名前・価格を言うところ（場面の頭からのフレーム。narr-rk-9〜11 の無音から測った）
const REVEAL: Record<number, { name: number; price: number }> = {
  3: { name: 37, price: 95 },
  2: { name: 33, price: 88 },
  1: { name: 46, price: 78 },
};

const MEDAL: Record<number, { color: string; label: string }> = {
  1: { color: "#f5b700", label: "👑" },
  2: { color: "#a9b4c2", label: "👑" },
  3: { color: "#d08a4e", label: "👑" },
};

const fade = (frame: number, len: number) =>
  interpolate(frame, [0, 5, len - 5, len], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const shot = (code: string) => staticFile(`shots/rank-${code}.jpg`);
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
      パラレル相場ランキング｜{AS_OF}
    </div>
  </div>
);

const Intro: React.FC<{ len: number }> = ({ len }) => {
  const frame = useCurrentFrame();
  const t1 = usePop(0, 10);
  const t2 = usePop(6, 10);
  const t3 = usePop(12, 9);
  const fan = usePop(16, 13);
  const fanCards = [RANKS[9], RANKS[5], RANKS[0], RANKS[6], RANKS[2]];
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg />
      <Sparkles count={36} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 190 }}>
        <BigText size={84} color={INK} style={{ transform: `scale(${t1})`, whiteSpace: "nowrap" }}>
          アイカツ！アンコール
        </BigText>
        <BigText size={150} style={{ transform: `scale(${t2})`, whiteSpace: "nowrap", marginTop: 10 }}>
          パラレル相場
          <br />
          ランキング
        </BigText>
        <BigText size={230} color={LAVENDER} style={{ transform: `scale(${t3}) rotate(${(1 - t3) * -10}deg)`, whiteSpace: "nowrap", lineHeight: 1 }}>
          TOP10
        </BigText>
        <div style={{ marginTop: 18, fontFamily, fontWeight: 900, fontSize: 34, color: INK, background: "rgba(255,255,255,0.85)", padding: "8px 26px", borderRadius: 999, opacity: t3 }}>
          {AS_OF}・フリマで販売中の出品の平均
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 1060 }}>
        <div style={{ position: "relative", width: 1000, height: 420 }}>
          {fanCards.map((r, i) => {
            const k = i - 2;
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
            パラレル {r.rarity}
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
              opacity: chip > 0.02 ? 1 : 0,
              fontFamily,
              fontWeight: 900,
              fontSize: 40,
              color: "#fff",
              background: r.change >= 0 ? "linear-gradient(135deg, #ff7aa8, #ff5fa2)" : "linear-gradient(135deg, #7aa7ff, #5f8bff)",
              padding: "10px 24px",
              borderRadius: 999,
              boxShadow: "0 12px 28px rgba(255,95,162,0.4)",
              whiteSpace: "nowrap",
            }}
          >
            7日 {r.change >= 0 ? "＋" : "－"}
            {Math.abs(r.change).toFixed(1)}% {r.change >= 0 ? "↗" : "↘"}
          </div>
        </div>
      </AbsoluteFill>
      {/* 価格 */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 470 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 32, color: INK, opacity: frame >= priceAt ? 1 : 0, marginBottom: 4 }}>販売中の平均</div>
        <Price value={r.price} at={priceAt} size={top3 ? 150 : 130} />
      </AbsoluteFill>
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
    </AbsoluteFill>
  );
};

// 場面の切り替えはナレーションの 0.1秒前
const at = (i: number) => Math.round((LINES_RK[i].at - 0.1) * FPS);
export const RANKING_FRAMES = 1500;

export const CmRanking: React.FC = () => {
  // LINES_RK[1] が 10位、[10] が 1位
  const scenes = RANKS.slice()
    .reverse()
    .map((r, k) => ({ r, from: at(k + 1), to: at(k + 2) + 2 }));
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff0f7" }}>
      <Bgm file="bgm-rank.wav" />
      <Sequence durationInFrames={at(1) + 2}>
        <Intro len={at(1) + 2} />
      </Sequence>
      {scenes.map(({ r, from, to }) => (
        <Sequence key={r.code} from={from} durationInFrames={to - from}>
          <RankScene r={r} len={to - from} />
        </Sequence>
      ))}
      <Sequence from={at(11)}>
        <EndSearch />
      </Sequence>
      <Narration lines={LINES_RK} bottom={480} />
    </AbsoluteFill>
  );
};
