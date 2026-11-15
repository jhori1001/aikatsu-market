import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BigText, Bgm, INK, LAVENDER, Narration, PINK, PINK_DARK, Panel, PinkBg, Sparkles, fontFamily, usePop } from "./common";
import { EndSearch } from "./end";
import { LINES_PV } from "./lines";
import { Callout } from "./real";

// プロモーションPV（32秒、縦型 1080×1920、2026-11-15）。声は つむぎ。
// 画面は本物のサイト（page-shot の b64 で撮ったスマホ幅の写真。public/shots/pv-*.jpg、リポジトリには入れない）を
// スマホの枠の中でスクロールさせて見せる。売る側の言葉（売りどき・儲かる）は使わない。
// 大事なものは 上 150〜下 1440px に置く（TikTok・ショートの表示に隠れないように）。字幕は上（top）。
//
// 0.0〜3.9    つかみ（バナー＋「カードの相場、ここでまるわかり！」）
// 3.9〜8.5    ホーム（スクロール）
// 8.5〜12.6   価格ランキング（グラフつきのタイル）
// 12.6〜16.9  値上がり順（順位つき）
// 16.9〜21.4  カードの詳細（オデットスワン：美品・傷あり）
// 21.4〜24.6  パラレルの一覧
// 24.6〜28.0  マイリストにハート
// 28.0〜32.0  検索

export const PROMO_FRAMES = 960;

// 写真の大きさ（px。page-shot は 390px 幅 × 2倍で撮る）。撮り直したらここも直す
export const SHOTS: Record<string, { file: string; h: number }> = {
  home: { file: "pv-home.jpg", h: 6898 },
  ranking: { file: "pv-ranking.jpg", h: 7200 },
  change: { file: "pv-change.jpg", h: 4248 },
  detail: { file: "pv-detail.jpg", h: 4870 },
  parallel: { file: "pv-parallel.jpg", h: 3460 },
};

const SHOT_W = 780;
const PHONE_W = 700;
const BEZEL = Math.round(PHONE_W * 0.035);
const INNER_W = PHONE_W - BEZEL * 2;
const INNER_H = Math.round(PHONE_W * 2.05) - BEZEL * 2;
const K = INNER_W / SHOT_W;

const fade = (frame: number, len: number) =>
  interpolate(frame, [0, 5, len - 5, len], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/**
 * サイトの写真をスマホの枠の中でスクロールさせる。
 * from・to は写真の上からの位置（写真の px）。[at0, at1] フレームのあいだに from → to へ動く（ゆっくり始まりゆっくり止まる）
 */
const ScrollPhone: React.FC<{ shot: keyof typeof SHOTS; from: number; to: number; at0: number; at1: number; children?: React.ReactNode }> = ({
  shot,
  from,
  to,
  at0,
  at1,
  children,
}) => {
  const frame = useCurrentFrame();
  const s = SHOTS[shot];
  const p = interpolate(frame, [at0, at1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const maxY = Math.max(0, s.h * K - INNER_H);
  const y = Math.min(maxY, (from + (to - from) * eased) * K);
  return (
    <div
      style={{
        position: "relative",
        width: PHONE_W,
        height: Math.round(PHONE_W * 2.05),
        borderRadius: PHONE_W * 0.13,
        background: "#1d1418",
        padding: BEZEL,
        boxShadow: "0 40px 90px rgba(58,34,51,0.35), 0 0 0 6px #ffd9ea",
      }}
    >
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: PHONE_W * 0.1, overflow: "hidden", background: "#fff" }}>
        <Img src={staticFile(`shots/${s.file}`)} style={{ width: "100%", display: "block", transform: `translateY(${-y}px)` }} />
      </div>
      {children}
    </div>
  );
};

/** スマホの場面（下からせり上がる。字幕は上に出すので、スマホは少し下げて置く） */
const PhoneScene: React.FC<{ len: number; bg?: [string, string]; children: React.ReactNode }> = ({ len, bg = ["#ffe3f0", "#efe7ff"], children }) => {
  const frame = useCurrentFrame();
  const pop = usePop(0, 13);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg from={bg[0]} to={bg[1]} />
      <Sparkles count={18} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 330 }}>
        <div style={{ position: "relative", transform: `translateY(${(1 - pop) * 900}px)` }}>{children}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Hook: React.FC<{ len: number }> = ({ len }) => {
  const frame = useCurrentFrame();
  const t1 = usePop(0, 10);
  const banner = usePop(6, 11);
  const t2 = usePop(16, 9);
  const cards = usePop(10, 13);
  const fan = ["rank-E1-30.jpg", "rank-E1-01.jpg", "rank-E1-32.jpg", "rank-E1-31.jpg", "rank-E1-33.jpg"];
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg />
      <Sparkles count={40} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 200 }}>
        <BigText size={92} color={INK} style={{ transform: `scale(${t1})`, whiteSpace: "nowrap" }}>
          アイカツ！アンコールの
        </BigText>
        <BigText size={150} style={{ transform: `scale(${t2}) rotate(${(1 - t2) * -8}deg)`, whiteSpace: "nowrap", marginTop: 6 }}>
          カード相場
        </BigText>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 590 }}>
        <Img src={staticFile("img/hero-banner.webp")} style={{ width: 960, borderRadius: 40, transform: `scale(${banner})`, boxShadow: "0 30px 70px rgba(255,95,162,0.35)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 1030 }}>
        <div style={{ position: "relative", width: 1000, height: 420 }}>
          {fan.map((f, i) => {
            const k = i - 2;
            return (
              <Img
                key={f}
                src={staticFile(`shots/${f}`)}
                style={{
                  position: "absolute",
                  left: 500 - 120 + k * 165 * cards,
                  top: Math.abs(k) * 28 * cards,
                  width: 240,
                  borderRadius: 16,
                  boxShadow: "0 20px 44px rgba(58,34,51,0.3)",
                  transform: `rotate(${k * 9 * cards}deg) translateY(${(1 - cards) * 700}px)`,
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

/** ♡ すきに追加 → ♥ すき済み（サイトのボタンと同じ言葉）。CmGamer の場面を短くしたもの */
const MyListScene: React.FC<{ len: number }> = ({ len }) => {
  const frame = useCurrentFrame();
  const panel = usePop(0, 12);
  const TAP = 22;
  const done = frame >= TAP;
  const burst = done ? interpolate(frame - TAP, [0, 16], [0, 1], { extrapolateRight: "clamp" }) : 0;
  const badge = usePop(TAP + 4, 7);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, len) }}>
      <PinkBg />
      <Sparkles count={30} color="#ffc7e3" />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 380 }}>
        <Panel style={{ width: 880, padding: "40px 40px", display: "flex", gap: 36, alignItems: "center", transform: `scale(${panel})` }}>
          <Img src={staticFile("shots/rank-E1-30.jpg")} style={{ width: 300, borderRadius: 20, boxShadow: "0 20px 44px rgba(58,34,51,0.25)" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ fontSize: 48, fontWeight: 900 }}>オデットスワン</div>
            <div style={{ alignSelf: "flex-start", background: `linear-gradient(135deg, #ff9ad5, ${LAVENDER})`, color: "#fff", fontSize: 28, fontWeight: 900, padding: "4px 18px", borderRadius: 999 }}>
              パラレル ER
            </div>
            <div style={{ position: "relative", alignSelf: "flex-start" }}>
              <div
                style={{
                  fontSize: 40,
                  fontWeight: 900,
                  padding: "16px 34px",
                  borderRadius: 999,
                  border: `5px solid ${PINK}`,
                  background: done ? PINK : "#fff",
                  color: done ? "#fff" : PINK_DARK,
                  transform: `scale(${done ? 1 + 0.15 * (1 - burst) : 1})`,
                }}
              >
                {done ? "♥ すき済み" : "♡ すきに追加"}
              </div>
              {done && burst < 1 ? (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: 120,
                    height: 120,
                    marginLeft: -60,
                    marginTop: -60,
                    borderRadius: 999,
                    border: `8px solid ${PINK}`,
                    transform: `scale(${1 + burst * 2.4})`,
                    opacity: 1 - burst,
                  }}
                />
              ) : null}
            </div>
          </div>
        </Panel>
        <div style={{ marginTop: 60, fontFamily, fontWeight: 900, fontSize: 64, color: INK, display: "flex", alignItems: "center", gap: 18 }}>
          マイリスト
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 84,
              height: 84,
              borderRadius: 999,
              background: PINK,
              color: "#fff",
              transform: `scale(${done ? badge : 0})`,
            }}
          >
            1
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 場面の区切り（フレーム）。ナレーションの少し前で切り替える
const CUT = [0, 117, 255, 378, 507, 642, 738, 840, PROMO_FRAMES];
const span = (i: number) => ({ from: CUT[i], len: CUT[i + 1] - CUT[i] + 3 });

// スクロールの位置（写真の px）。撮った写真を見て決める
export const SCROLL = {
  home: { from: 0, to: 2350 },
  ranking: { from: 150, to: 2450 },
  change: { from: 480, to: 1750 },
  detail: { from: 0, to: 1000 },
  parallel: { from: 240, to: 1300 },
};

/**
 * bgm=false: BGM を抜いた版（インスタのリールで、アプリの中の曲を重ねる用。2026-11-15、ユーザー指示
 * 「このBGMで作って欲しい」。インスタの曲は取り込めない・権利があるので、投稿するときにアプリで付けてもらう）
 */
export const CmPromo: React.FC<{ bgm?: boolean }> = ({ bgm = true }) => {
  const s = (i: number) => span(i);
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff0f7" }}>
      {bgm ? <Bgm file="bgm-pv.wav" /> : null}
      <Sequence from={s(0).from} durationInFrames={s(0).len}>
        <Hook len={s(0).len} />
      </Sequence>
      <Sequence from={s(1).from} durationInFrames={s(1).len}>
        <PhoneScene len={s(1).len}>
          <ScrollPhone shot="home" {...SCROLL.home} at0={12} at1={s(1).len - 10} />
        </PhoneScene>
      </Sequence>
      <Sequence from={s(2).from} durationInFrames={s(2).len}>
        <PhoneScene len={s(2).len} bg={["#f4ecff", "#ffe3f0"]}>
          <ScrollPhone shot="ranking" {...SCROLL.ranking} at0={12} at1={s(2).len - 10}>
            <Callout at={30} style={{ right: -80, top: 520 }}>
              グラフつき 📈
            </Callout>
          </ScrollPhone>
        </PhoneScene>
      </Sequence>
      <Sequence from={s(3).from} durationInFrames={s(3).len}>
        <PhoneScene len={s(3).len}>
          <ScrollPhone shot="change" {...SCROLL.change} at0={12} at1={s(3).len - 10}>
            <Callout at={30} style={{ left: -80, top: 420 }}>
              値上がり順 ↗
            </Callout>
          </ScrollPhone>
        </PhoneScene>
      </Sequence>
      <Sequence from={s(4).from} durationInFrames={s(4).len}>
        <PhoneScene len={s(4).len} bg={["#fff0f7", "#efe7ff"]}>
          {/* 先に「美品・傷あり・すべて」のタブを見せてから、グラフまで下ろす */}
          <ScrollPhone shot="detail" {...SCROLL.detail} at0={58} at1={s(4).len - 8}>
            <Callout at={16} style={{ right: -60, top: 330 }}>
              美品・傷あり ✓
            </Callout>
          </ScrollPhone>
        </PhoneScene>
      </Sequence>
      <Sequence from={s(5).from} durationInFrames={s(5).len}>
        <PhoneScene len={s(5).len} bg={["#f4ecff", "#ffe3f0"]}>
          <ScrollPhone shot="parallel" {...SCROLL.parallel} at0={10} at1={s(5).len - 8} />
        </PhoneScene>
      </Sequence>
      <Sequence from={s(6).from} durationInFrames={s(6).len}>
        <MyListScene len={s(6).len} />
      </Sequence>
      <Sequence from={CUT[7]}>
        <EndSearch />
      </Sequence>
      <Narration lines={LINES_PV} bottom={480} />
    </AbsoluteFill>
  );
};
