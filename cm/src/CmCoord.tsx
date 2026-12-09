import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "./coord.json";
import tl from "./coord-timeline.json";
import { BigText, INK, LAVENDER, PINK, PINK_DARK, PinkBg, Sparkles, fontFamily, usePop, yen } from "./common";

/*
 * 「推しコーデ、一式そろえるといくら？」（縦型 1080×1920、30fps）。2026-12-09〜、ユーザー指示「推しコーデ一式いくら？を作成」。
 * データは tools/make_coord_data.py が公開サイトのカード一覧（作り置き）から作った src/coord.json（Actions も DB も使わない）。
 * 台本と場面の長さは tools/make_coord_narration.py の src/coord-timeline.json。
 * 流れ: 問いかけ（カード3枚）→ コーデ4組を手ごろな順に（1枚ずつ値段 → 合計がカウントアップ）→ プロフィールのリンクへ。
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

type Coord = (typeof data.coords)[number] & { display?: string };
type Item = Coord["items"][number];
const FPS = tl.fps;
const coords = data.coords as Coord[];
const art = (x: Item) => staticFile(`cards/${x.code}.webp`);
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(9, 10);
  const fan = usePop(14, 13);
  // いちばん高いコーデから3枚（トップス・ボトムス・シューズ）を扇形に
  const top = coords[coords.length - 1];
  const fanCards = top.items.filter((x) => !x.wide).slice(0, 3);
  return (
    <AbsoluteFill>
      <PinkBg />
      <Sparkles count={30} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 250, flexDirection: "column", gap: 24 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 46, color: INK, opacity: a, letterSpacing: "0.06em" }}>アイカツ！アンコール</div>
        <BigText size={140} color={INK} style={{ transform: `scale(${a})` }}>
          推しコーデ
        </BigText>
        <BigText size={96} color={INK} style={{ transform: `scale(${a})` }}>
          一式そろえると
        </BigText>
        <BigText size={150} color={PINK_DARK} style={{ transform: `scale(${b}) rotate(${-3 + Math.sin(frame / 5) * 1.2}deg)` }}>
          いくら？
        </BigText>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 1060 }}>
        <div style={{ position: "relative", width: 1000, height: 420 }}>
          {fanCards.map((x, i) => {
            const k = i - (fanCards.length - 1) / 2;
            return (
              <Img
                key={x.code}
                src={art(x)}
                style={{
                  position: "absolute",
                  left: 500 - 120 + k * 240 * fan,
                  top: Math.abs(k) * 36 * fan,
                  width: 240,
                  borderRadius: 16,
                  border: "6px solid #fff",
                  boxShadow: "0 24px 50px rgba(232,64,138,0.3)",
                  transform: `rotate(${k * 9 * fan}deg) translateY(${(1 - fan) * 800}px)`,
                  zIndex: k === 0 ? 5 : 1,
                }}
              />
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const STEP = 9; // 1枚ずつ出す間隔（フレーム）

const CoordScene: React.FC<{ c: Coord; last: boolean; len: number }> = ({ c, last }) => {
  const frame = useCurrentFrame();
  const head = usePop(0, 10);
  const n = c.items.length;
  const totalAt = 10 + n * STEP + 4;
  const p = ease((frame - totalAt) / 22);
  const totalPop = usePop(totalAt, 9);
  const shown = Math.round((c.total * p) / 10) * 10;
  return (
    <AbsoluteFill>
      <PinkBg from={last ? "#fff3c9" : "#ffe3f0"} to={last ? "#ffd6ea" : "#efe7ff"} />
      <Sparkles count={last ? 46 : 20} color={last ? "#fff6c2" : "#ffffff"} />
      <div style={{ position: "absolute", top: 165, left: 0, right: 0, textAlign: "center", transform: `scale(${head})` }}>
        <div style={{ display: "inline-block", fontFamily, fontWeight: 900, fontSize: 38, color: "#fff", background: `linear-gradient(135deg, ${PINK}, ${LAVENDER})`, padding: "8px 30px", borderRadius: 999 }}>
          {c.idol}
        </div>
        <BigText size={(c.display ?? c.title).length > 8 ? 84 : 100} color={INK} style={{ marginTop: 10, whiteSpace: "nowrap" }}>
          {c.display ?? c.title}
        </BigText>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 32, color: "#8a6b7c", marginTop: 2 }}>{c.brand}</div>
      </div>
      {/* カード: 2列。1枚ずつ値段つきで出す */}
      <div style={{ position: "absolute", top: 470, left: 70, right: 70, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "28px 40px", justifyItems: "center", alignItems: "end" }}>
        {c.items.map((x, i) => {
          const pop = usePop(10 + i * STEP, 11);
          return (
            <div key={x.code} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, opacity: pop > 0.02 ? 1 : 0, transform: `translateY(${(1 - pop) * 120}px) scale(${0.7 + 0.3 * pop})` }}>
              <Img src={art(x)} style={{ height: x.wide ? 210 : 310, borderRadius: 14, border: "5px solid #fff", boxShadow: "0 14px 30px rgba(232,64,138,0.28)" }} />
              <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                <span style={{ fontFamily, fontWeight: 900, fontSize: 26, color: "#8a6b7c" }}>{x.category}</span>
                <span style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK }}>{yen(x.price as number)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 1262, left: 0, right: 0, textAlign: "center", opacity: frame >= totalAt ? 1 : 0, transform: `scale(${0.6 + 0.4 * totalPop})` }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK }}>{n}枚そろえて</div>
        <BigText size={last ? 170 : 150} color={PINK_DARK} style={{ lineHeight: 1.05 }}>
          {yen(shown)}
        </BigText>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const glow = 0.6 + 0.4 * Math.abs(Math.sin(frame / 8));
  const thumbs = coords.map((c) => c.items.find((x) => !x.wide) ?? c.items[0]);
  return (
    <AbsoluteFill>
      <PinkBg from="#efe7ff" to="#ffd6ea" />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 230, gap: 40 }}>
        <BigText size={76} color={INK} style={{ transform: `scale(${a})` }}>
          <span style={{ color: PINK_DARK }}>あなたの推し</span>コーデは
          <br />
          いくら？
        </BigText>
        <div style={{ display: "flex", gap: 14, transform: `scale(${b})` }}>
          {thumbs.map((x) => (
            <Img key={x.code} src={art(x)} style={{ height: 190, borderRadius: 12, border: "4px solid #fff", boxShadow: "0 8px 18px rgba(232,64,138,0.25)" }} />
          ))}
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: INK, textAlign: "center", transform: `scale(${b})` }}>
          ブランド・アイドル別の一覧は
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 62, color: "#fff", background: `linear-gradient(90deg, ${PINK}, ${LAVENDER})`, padding: "26px 60px", borderRadius: 999, boxShadow: `0 0 ${40 * glow}px rgba(255,95,162,${0.6 * glow})` }}>
          プロフィールのリンクから
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 52, color: INK, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: "#8a6b7c", textAlign: "center", lineHeight: 1.7 }}>
          ※ 値段はフリマで販売中の出品の平均、無いカードはショップ参考価格（{md(data.date)}時点）の参考値です
          <br />
          通常版のカードで計算しています　非公式のファンサイトです　VOICEVOX:春日部つむぎ
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const COORD_FRAMES = Math.round(tl.total * FPS);

export const CmCoord: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(frame, [COORD_FRAMES - 30, COORD_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#fff0f7" }}>
      <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop volume={0.22 * fadeOut} />
      {tl.scenes.map((s) => {
        const len = Math.round(s.dur * FPS);
        const i = s.key.startsWith("c") ? Number(s.key.slice(1)) : -1;
        return (
          <Sequence key={s.key} from={Math.round(s.start * FPS)} durationInFrames={len}>
            {s.key === "hook" ? <Hook /> : s.key === "end" ? <End /> : <CoordScene c={coords[i]} last={i === coords.length - 1} len={len} />}
            <Sequence from={4}>
              <Audio src={staticFile(`audio/narr-co-${s.key}.wav`)} volume={1} />
            </Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
