import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import tl from "./intro-timeline.json";
import s30 from "./slide30.json";
import r2 from "./row2.json";
import { fontFamily } from "./common";
import { BG, CUTE, Dots, FREE, Graph, HOT, Hearts, INK, INTRO_FRAMES, KOKO, Key, List, NOAD, ORIGIN, PALE, POP, Phone, Price, Rank, SCENES, SFX, T, TAPS, TOP3, Tap, VF, at, card, clamp, io, out, toReal, toVirtual, useVF, yen } from "./CmIntro";

/*
 * YouTube 用のプロモーションムービー（横長 1920×1080、約40秒）。2026-12-25〜。
 * ユーザー指示「Youtube版の、サイト紹介も欲しい」「プロモーションムービー」。
 * 声・場面の長さ・スマホの画面・飛び出す部品は縦型（CmIntro）と同じ。縦の画面の y=450〜1530 を右側に置き、左に大きな文字を出す。
 * 冒頭（カードの壁）・題名・最後は横長のために作った。BGM は自作の曲（ほかの人の権利に触れない）。
 */

const OX = 850, OY = -455; // 縦の画面を右側に置く位置
const F: React.CSSProperties = { fontFamily, fontWeight: 900, whiteSpace: "nowrap" };

const Bg: React.FC = () => {
  const f = useVF();
  return (
    <>
      {SCENES.map((s) => {
        if (f < s.from - 5 || f > s.from + s.dur + 24) return null;
        const o = ORIGIN[s.key], [x, y] = o && !["title", "end"].includes(s.key) ? [o[0] + OX, o[1] + OY] : [960, 540];
        const r = s.key === "hook" ? 2600 : io((f - s.from + 5) / 22) * 2300, c = BG[s.key];
        return (
          <AbsoluteFill key={s.key} style={{ background: c, clipPath: `circle(${r}px at ${x}px ${y}px)` }}>
            <div style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "hidden" }}>
              {[0, 1144].map((l) => <div key={l} style={{ position: "absolute", left: l, top: 0, width: 1144, height: 1080, overflow: "hidden" }}><Dots c={c === PALE ? CUTE : "#ffffff"} o={c === PALE ? 0.4 : c === HOT ? 0.16 : 0.38} /></div>)}
            </div>
          </AbsoluteFill>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------- 冒頭: 斜めに流れるカードの壁
const WALL = [...new Set([...s30.items, ...r2.items].filter((i) => !i.wide).map((i) => i.code))];
const Hook: React.FC = () => {
  const f = useVF();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f - KOKO, fps, config: { damping: 9, stiffness: 190 } });
  const hit = f >= KOKO ? Math.max(0, 1 - (f - KOKO) / 9) : 0;
  const line = (i: number) => out((f + 8 - i * 7) / 14);
  return (
    <AbsoluteFill style={{ opacity: 1 - io((f - T.hook.dur + 5) / 8), overflow: "hidden", background: HOT }}>
      <div style={{ position: "absolute", left: -260, top: -330, width: 2500, transform: `rotate(-9deg) scale(${1.12 - f * 0.0008})` }}>
        {[0, 1, 2, 3].map((r) => (
          <div key={r} style={{ display: "flex", gap: 26, marginBottom: 26, transform: `translateX(${(r % 2 ? -1 : 1) * f * 5 - (r % 2 ? 0 : 700)}px)` }}>
            {Array.from({ length: 14 }, (_, i) => <Img key={i} src={card(WALL[(i + r * 9) % WALL.length])} style={{ width: 262, height: 382, objectFit: "cover", borderRadius: 18, border: "6px solid #fff", boxSizing: "border-box" }} />)}
          </div>
        ))}
      </div>
      <AbsoluteFill style={{ background: `radial-gradient(75% 75% at 50% 42%, rgba(255,60,140,0.78) 0%, rgba(255,79,154,0.62) 55%, rgba(255,79,154,0.22) 100%)` }} />
      <AbsoluteFill style={{ transform: `translate(${Math.sin(f * 2.4) * hit * 18}px, ${Math.cos(f * 3.1) * hit * 14}px)`, alignItems: "center" }}>
        {[["アイカツカードの", 150, 110], ["金額を見るなら", 190, 300]].map(([t, size, top], i) => (
          <div key={i} style={{ position: "absolute", top: (f < KOKO ? 170 : 170 - 90 * out((f - KOKO) / 8)) + (top as number) - 110, overflow: "hidden", padding: "0 30px 20px" }}>
            <div style={{ ...F, fontSize: size as number, lineHeight: 1.2, color: "#fff", transform: `translateY(${(1 - line(i)) * 115}%)`, textShadow: `0 9px 0 ${INK}, 0 0 46px rgba(200,20,100,0.75)` }}>{t}</div>
          </div>
        ))}
        {TOP3.map((c, i) => {
          const s = spring({ frame: f - 14 - i * 6, fps, config: { damping: 11, stiffness: 180 } });
          return <div key={c.code} style={{ ...F, position: "absolute", top: 690, left: 180 + i * 540, width: 480, display: "flex", justifyContent: "center", transform: `scale(${s * (1 - out((f - KOKO) / 6))})` }}><span style={{ fontSize: 92, color: INK, background: i === 1 ? POP : "#fff", border: `8px solid ${INK}`, borderRadius: 30, padding: "4px 34px 14px", boxShadow: `0 14px 0 ${INK}` }}>{yen(c.price)}</span></div>;
        })}
        {f >= KOKO ? <div style={{ ...F, position: "absolute", top: 520, width: 1140, height: 480, display: "flex", alignItems: "center", justifyContent: "center", background: INK, border: "16px solid #fff", borderRadius: 80, boxSizing: "border-box", fontSize: 370, lineHeight: 1, paddingBottom: 34, color: POP, transform: `scale(${2.4 - 1.4 * k}) rotate(${-4 * k}deg)`, opacity: Math.min(1, (f - KOKO + 1) / 3) }}>ココ！</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 題名と札（左側）
const Title: React.FC = () => {
  const f = useVF() - T.title.from;
  const { fps } = useVideoConfig();
  if (f < -2 || f > T.title.dur) return null;
  const s = spring({ frame: f - 3, fps, config: { damping: 12, stiffness: 150 } });
  const go = io((f - 27) / 16), bye = io((f - T.title.dur + 9) / 9);
  const pop = (d: number) => (f < d ? 0 : spring({ frame: f - d, fps, config: { damping: 10, stiffness: 180 } })) * (1 - bye);
  const box: React.CSSProperties = { ...F, position: "absolute", border: `9px solid ${INK}`, boxSizing: "border-box", boxShadow: `0 16px 0 ${INK}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" };
  return (
    <>
      <div style={{ ...F, position: "absolute", left: 960 - 480 - go * 400, top: 330 - go * 225, width: 960, textAlign: "center", color: INK, opacity: 1 - bye, transform: `scale(${s * (1.3 - go * 0.42)})` }}>
        <div style={{ fontSize: 230, lineHeight: 1.05 }}>カド<span style={{ color: HOT }}>ソバ</span></div>
        <div style={{ fontSize: 60, marginTop: 12 }}>アイカツ！アンコールの相場サイト</div>
      </div>
      <div style={{ ...box, left: 90, top: 500, width: 300, height: 300, borderRadius: 150, background: POP, color: INK, transform: `scale(${pop(FREE)}) rotate(${-9 + Math.sin(f / 13) * 3}deg)`, zIndex: 2 }}>
        <div style={{ fontSize: 114, lineHeight: 1.05 }}>無料</div><div style={{ fontSize: 40 }}>登録なし</div>
      </div>
      <div style={{ ...box, left: 200, top: 700, width: 730, height: 310, borderRadius: 56, background: HOT, color: "#fff", transform: `scale(${pop(NOAD)}) rotate(${3 + Math.sin(f / 15)}deg)` }}>
        <div style={{ fontSize: 62 }}>画面をふさぐ</div><div style={{ fontSize: 146, lineHeight: 1.12, color: POP }}>広告なし</div>
      </div>
    </>
  );
};

// ---------------------------------------------------------------- 左の大きな文字
const HEADS: Partial<Record<Key, { a: string; b: string; sub: string }>> = {
  search: { a: "アイドルの名前で", b: "さがす", sub: "カードの名前でもOK" },
  price: { a: "いまの平均が", b: "ひと目で", sub: "フリマで販売中の値段から計算" },
  graph: { a: "上がった？", b: "下がった？", sub: "グラフですぐチェック" },
  list: { a: "気になったら", b: "すぐ探せる", sub: "メルカリ・フリマへワンタップ" },
  rank: { a: "いちばん高いのは？", b: "ランキング", sub: "毎日更新" },
  mylist: { a: "推しのカードは", b: "マイリスト", sub: "ハートを押すだけ" },
};
const Heads: React.FC = () => {
  const v = useVF();
  return (
    <>
      {(Object.keys(HEADS) as Key[]).map((k) => {
        const f = v - T[k].from, h = HEADS[k]!;
        if (f < 0 || f >= T[k].dur) return null;
        const bye = io((f - T[k].dur + 9) / 9), hot = BG[k] === HOT, c = hot ? "#fff" : INK;
        const up = (d: number): React.CSSProperties => ({ transform: `translateY(${(1 - out((f - d) / 14)) * 115}%)` });
        const fit = (t: string, m: number) => Math.min(m, Math.floor(740 / t.length));
        const bs = fit(h.b, 200);
        return (
          <div key={k} style={{ position: "absolute", left: 90, top: 0, height: 1080, width: 860, display: "flex", flexDirection: "column", justifyContent: "center", opacity: 1 - bye, transform: `translateX(${-bye * 90}px)` }}>
            <div style={{ overflow: "hidden", paddingBottom: 12 }}><div style={{ ...F, fontSize: fit(h.a, 100), lineHeight: 1.2, color: c, ...up(3) }}>{h.a}</div></div>
            <div style={{ overflow: "hidden", padding: "0 16px 26px 0" }}>
              <div style={{ ...F, fontSize: bs, lineHeight: 1.16, color: hot ? POP : INK, position: "relative", display: "inline-block", ...up(9) }}>
                {hot ? null : <div style={{ position: "absolute", left: 0, right: -10, bottom: bs * 0.04, height: bs * 0.34, background: "#fff", borderRadius: 12, transform: `scaleX(${out((f - 22) / 14)})`, transformOrigin: "0 50%" }} />}
                <span style={{ position: "relative" }}>{h.b}</span>
              </div>
            </div>
            <div style={{ ...F, alignSelf: "flex-start", fontSize: 44, color: hot ? HOT : "#fff", background: hot ? "#fff" : INK, borderRadius: 60, padding: "8px 36px 15px", marginTop: 14, opacity: out((f - 24) / 10), transform: `translateX(${(1 - out((f - 24) / 12)) * -60}px)` }}>{h.sub}</div>
          </div>
        );
      })}
    </>
  );
};

const End: React.FC = () => {
  const f = useVF() - T.end.from;
  const { fps } = useVideoConfig();
  if (f < 0) return null;
  const s = (d: number) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 110 } });
  const typed = "カドソバ アイカツ".slice(0, Math.max(0, Math.floor((f - T.end.cues[4]) / 4)));
  const fan = ["E2-65_ER_p1", "E2-40_ER_p1", "E1-30_ER_p1", "E2-18_ER_p1", "E2-64_ER_p1"];
  return (
    <>
      {fan.map((c, i) => {
        const k = i - 2, p = s(2 + i * 2);
        return <Img key={c} src={card(c)} style={{ position: "absolute", left: 480 - 165 + k * 118 * p, top: 300 + Math.abs(k) * 40 + (1 - p) * 900, width: 330, borderRadius: 22, border: "8px solid #fff", boxSizing: "border-box", boxShadow: "0 16px 0 rgba(58,34,51,0.18)", zIndex: 5 - Math.abs(k), transform: `rotate(${k * 9 * p + Math.sin(f / 20 + i) * 1.2}deg)` }} />;
      })}
      <div style={{ position: "absolute", left: 960, top: 110, width: 880, textAlign: "center", color: INK }}>
        <div style={{ ...F, fontSize: 72, opacity: out((f - 2) / 10) }}>カードの金額を見るなら</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 26, transform: `scale(${s(6)})` }}>
          <Img src={staticFile("img/kadosoba-mark.png")} style={{ width: 176, height: 176 }} />
          <div style={{ ...F, fontSize: 160, lineHeight: 1.3 }}>カド<span style={{ color: HOT }}>ソバ</span></div>
        </div>
        <div style={{ height: 140, marginTop: 26, transform: `scale(${s(24)})`, background: "#fff", border: `9px solid ${INK}`, borderRadius: 99, boxShadow: `0 16px 0 ${INK}`, display: "flex", alignItems: "center", gap: 28, padding: "0 46px", boxSizing: "border-box" }}>
          <svg width={62} height={62} viewBox="0 0 24 24" fill="none" stroke={HOT} strokeWidth={3.6} strokeLinecap="round"><circle cx={10} cy={10} r={7} /><path d="M15.5 15.5 L21.5 21.5" /></svg>
          <div style={{ ...F, fontSize: 74, paddingBottom: 8 }}>{typed}<span style={{ color: HOT, opacity: Math.floor(f / 8) % 2 }}>|</span></div>
        </div>
        <div style={{ ...F, opacity: out((f - 34) / 12) }}>
          <div style={{ fontSize: 66, color: HOT, marginTop: 50 }}>kadosoba.com/aikatsu</div>
          <div style={{ fontSize: 42, marginTop: 6 }}>無料・登録なし・画面をふさぐ広告なし</div>
          <div style={{ fontSize: 24, marginTop: 26, lineHeight: 1.6, color: "#8a6b7c" }}>値段は2026年12月25日のサイトの表示（フリマで販売中の平均・参考値）<br />非公式のファンサイトです　VOICEVOX:春日部つむぎ</div>
        </div>
      </div>
    </>
  );
};

const Visual: React.FC = () => {
  const f = useVF();
  const on = (k: Key) => f >= T[k].from && f < T[k].from + T[k].dur;
  return (
    <AbsoluteFill>
      <Bg />
      {/* 縦の画面をそのまま右へ。ゆっくり左右に傾けて、奥行きを出す */}
      <AbsoluteFill style={{ perspective: 2600 }}>
        <div style={{ position: "absolute", left: OX, top: OY, width: 1080, height: 1920, transformOrigin: "540px 1000px", transform: `rotateY(${-7 + Math.sin(f / 42) * 4}deg) rotateX(${2 + Math.sin(f / 57) * 1.5}deg)` }}>
          {f > T.title.from + 26 && f < T.end.from + 14 ? <Phone /> : null}
          {on("price") ? <Price /> : null}
          {on("graph") ? <Graph /> : null}
          {on("list") ? <List /> : null}
          {on("rank") ? <Rank /> : null}
          <Tap f0={TAPS.field.f} {...at(TAPS.field.x, TAPS.field.y)} />
          <Tap f0={TAPS.snow.f} {...at(TAPS.snow.x, TAPS.snow.y)} />
          <Tap f0={TAPS.heart.f} {...at(TAPS.heart.x, TAPS.heart.y)} />
          <Hearts />
        </div>
      </AbsoluteFill>
      <Title />
      <Heads />
      <End />
      {f < T.hook.dur + 14 ? <Hook /> : null}
    </AbsoluteFill>
  );
};

export const CmPromoYt: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: HOT }}>
      <Audio src={staticFile("audio/bgm-long-b.mp3")} trimBefore={420} volume={(x) => 0.17 * interpolate(x, [0, 8, INTRO_FRAMES - 45, INTRO_FRAMES - 2], [0, 1, 1, 0], clamp)} />
      {SFX.map(([n, from, v], i) => <Sequence key={i} from={toReal(from)} durationInFrames={15}><Audio src={staticFile(`audio/${n}.wav`)} volume={v} /></Sequence>)}
      {SCENES.map((s) => <Sequence key={s.key} from={s.real + tl.lead}><Audio src={staticFile(`audio/narr-in-${s.key}.wav`)} /></Sequence>)}
      <VF.Provider value={toVirtual(f)}><Visual /></VF.Provider>
    </AbsoluteFill>
  );
};

/** サムネイル */
export const PromoYtThumb: React.FC = () => (
  <VF.Provider value={KOKO + 18}>
    <Hook />
  </VF.Provider>
);
