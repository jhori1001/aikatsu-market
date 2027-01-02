import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import tl from "./restock-timeline.json";
import meta from "./guide-shots.json";
import { fontFamily } from "./common";
import { ProductArt } from "../../frontend/src/components/ProductArt";

/*
 * 再販・新商品の紹介（縦型 1080×1920、約43秒）。2027-01-02（ユーザー指示「いつもとは違うデザインで、今回アップデートした再販情報の動画を作成して」）。
 * 日めくりカレンダーを1枚ずつやぶって、重版の日と発売日を見せる。いつもの水玉・ピンク・スマホの絵は使わない。
 * 商品の写真（公式の引用）は動画には使わない。絵は自分で描いたもの（ProductArt）と、サイトのカードの絵。
 * 大事なものは 上 150〜下 1440px（アプリの表示に隠れないように）。
 */
type Key = "hook" | "fan" | "pf" | "ciao" | "dress" | "site" | "end";
const SC = tl.scenes as { key: Key; from: number; dur: number; cues: number[] }[];
const T = Object.fromEntries(SC.map((s) => [s.key, s])) as Record<Key, (typeof SC)[number]>;
export const RESTOCK_FRAMES = tl.frames;

const INK = "#2f2a4d", RED = "#ec3f5c", PAPER = "#fffdf6", GOLD = "#ffc93c";
const BG: Record<Key, string> = { hook: "#ffe9a8", fan: "#ffd0c4", pf: "#d9d0ff", ciao: "#bfe9dc", dress: "#bfdcff", site: "#ffe9a8", end: "#ffd0c4" };
const io = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
const pop = (f: number, d = 12, s = 150) => (f < 0 ? 0 : spring({ frame: f, fps: 30, config: { damping: d, stiffness: s } }));
const txt = (size: number, color = INK): React.CSSProperties => ({ fontFamily, fontWeight: 900, fontSize: size, color, lineHeight: 1.2, whiteSpace: "nowrap" });
const card = (c: string) => staticFile(`cards/${c}.webp`);
const useF = (k: Key) => useCurrentFrame() - T[k].from;

const Bg: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      {SC.map((s, i) => (f < s.from - 2 || f > s.from + s.dur + 20 ? null : (
        <AbsoluteFill key={s.key} style={{ background: BG[s.key], clipPath: i ? `inset(${(1 - io((f - s.from + 2) / 16)) * 100}% 0 0 0)` : undefined }}>
          <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.55) 4px, transparent 4px), linear-gradient(90deg, rgba(255,255,255,.55) 4px, transparent 4px)", backgroundSize: "90px 90px" }} />
        </AbsoluteFill>
      )))}
    </>
  );
};

/** マスキングテープ */
const Tape: React.FC<{ x: number; y: number; r: number; c: string; w?: number }> = ({ x, y, r, c, w = 210 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: 54, background: `repeating-linear-gradient(45deg, ${c} 0 16px, rgba(255,255,255,.55) 16px 24px)`, opacity: 0.9, transform: `rotate(${r}deg)` }} />
);

/** 見出し（上） */
const Head: React.FC<{ f: number; a: string; b: string; size?: number; bye: number }> = ({ f, a, b, size = 112, bye }) => (
  <div style={{ position: "absolute", top: 165, left: 0, right: 0, textAlign: "center", opacity: 1 - bye, transform: `translateY(${-bye * 40}px)` }}>
    <div style={{ display: "inline-block", ...txt(50, "#fff"), background: INK, borderRadius: 14, padding: "8px 34px 14px", transform: `scale(${pop(f - 2)})` }}>{a}</div>
    <div style={{ ...txt(size), marginTop: 10, transform: `scale(${pop(f - 7)})`, WebkitTextStroke: "16px #fff", paintOrder: "stroke fill" }}>{b}</div>
  </div>
);

// ---------------------------------------------------------------- 日めくり
const CX = 130, CY = 455, CW = 820, CH = 985;
type PageProps = { month: string; day: string; sub: string; c?: string; children?: React.ReactNode };
const Page: React.FC<PageProps> = ({ month, day, sub, c = RED, children }) => (
  <div style={{ position: "absolute", inset: 0, background: PAPER, borderRadius: 22, boxShadow: "0 24px 50px rgba(47,42,77,.28)", overflow: "hidden" }}>
    <div style={{ height: 128, background: c, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <span style={{ ...txt(62, "#fff"), marginBottom: 6 }}>{month}</span>
    </div>
    <div style={{ ...txt(day.length > 2 ? 190 : 300, c), textAlign: "center", lineHeight: 1, marginTop: day.length > 2 ? 52 : 8 }}>{day}</div>
    <div style={{ ...txt(44), textAlign: "center", marginTop: day.length > 2 ? 50 : 0 }}>{sub}</div>
    <div style={{ margin: "20px 50px 0", borderTop: `7px dotted ${c}` }} />
    {children}
  </div>
);
const Goods: React.FC<{ f: number; name: string; price: string; tag: string; children: React.ReactNode }> = ({ f, name, price, tag, children }) => (
  <>
    <div style={{ position: "absolute", left: 30, top: 545, width: 340, height: 400, display: "flex", alignItems: "center", justifyContent: "center" }}>{children}</div>
    <div style={{ position: "absolute", left: 385, right: 24, top: 570, transform: `translateX(${(1 - pop(f - 8)) * 260}px)`, opacity: Math.min(1, Math.max(0, (f - 8) / 5)) }}>
      <div style={{ ...txt(58), whiteSpace: "pre-line" }}>{name}</div>
      <div style={{ ...txt(62, RED), marginTop: 12 }}>{price}</div>
      <div style={{ display: "inline-block", ...txt(40), background: GOLD, borderRadius: 99, padding: "8px 30px 12px", marginTop: 18, transform: `scale(${pop(f - 18)})` }}>{tag}</div>
    </div>
  </>
);
const Art: React.FC<{ c: "magazine" | "pack" | "cosme"; f: number }> = ({ c, f }) => (
  <div style={{ width: 330, height: 330, transform: `scale(${pop(f - 3)}) rotate(${Math.sin(f / 11) * 4}deg)` }}><ProductArt category={c} /></div>
);

const Pages: React.FC<{ k: Key; f: number }> = ({ k, f }) => {
  if (k === "hook") return (
    <Page month="カドソバからのお知らせ" day="" sub="">
      <div style={{ position: "absolute", left: 0, right: 0, top: 170, textAlign: "center" }}>
        <div style={txt(78)}>公式ファンブック</div>
        <div style={{ ...txt(100), marginTop: 6 }}>買えなかった人！</div>
        <div style={{ position: "relative", margin: "34px auto 0", width: 500, height: 420 }}>
          {["EP-050_N", "EP-051_N", "EP-052_N"].map((c, i) => (
            <Img key={c} src={card(c)} style={{ position: "absolute", left: [0, 170, 250][i], top: [30, 0, 190][i], width: [230, 230, 300][i], borderRadius: 14, transform: `rotate(${[-10, 3, 9][i]}deg) scale(${pop(f - 6 - i * 4)})`, boxShadow: "0 12px 24px rgba(47,42,77,.3)" }} />
          ))}
        </div>
      </div>
    </Page>
  );
  if (k === "fan") return (
    <Page month="1月" day="15" sub="（金）から、順番に発売">
      {["EP-050_N", "EP-051_N", "EP-052_N"].map((c, i) => {
        const p = pop(f - T.fan.cues[6] - i * 7, 12, 130);
        return <Img key={c} src={card(c)} style={{ position: "absolute", left: [40, 268, 496][i], top: [570, 570, 625][i], width: [214, 214, 292][i], borderRadius: 14, opacity: Math.min(1, p * 3), transform: `translateY(${(1 - p) * 300}px) rotate(${[-5, 2, 5][i]}deg)`, boxShadow: "0 12px 24px rgba(47,42,77,.3)" }} />;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, textAlign: "center", ...txt(40), opacity: Math.min(1, Math.max(0, (f - T.fan.cues[6]) / 8)) }}>ジョイフルクリスマス <span style={{ color: RED }}>カード3枚つき</span></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 640, textAlign: "center", opacity: 1 - Math.min(1, Math.max(0, (f - T.fan.cues[6] + 6) / 8)), ...txt(74) }}>公式ファンブック<div style={{ ...txt(64, RED), marginTop: 14 }}>1,750円（税込）</div></div>
    </Page>
  );
  if (k === "pf") return (
    <Page month="1月" day="18" sub="（月）発売予定" c="#7a5be0">
      <Goods f={f} name={"パフューム\nハンド"} price="1,430円" tag="カード1枚つき">
        <Img src={card("EP-006_N")} style={{ width: 268, borderRadius: 14, transform: `rotate(-5deg) scale(${pop(f - 3)})`, boxShadow: "0 12px 24px rgba(47,42,77,.3)" }} />
      </Goods>
    </Page>
  );
  if (k === "ciao") return (
    <Page month="2月" day="3" sub="（水）ごろ発売" c="#12937a">
      <Goods f={f} name={"ちゃお\n3月号"} price="790円" tag="カードのふろく"><Art c="magazine" f={f} /></Goods>
    </Page>
  );
  if (k === "dress") return (
    <Page month="2月" day="月末" sub="発売予定" c="#2f6fd6">
      <Goods f={f} name={"ドレスアップ\nコレクション"} price="1パック330円" tag="全51種・3枚入り"><Art c="pack" f={f} /></Goods>
    </Page>
  );
  return <Page month="カドソバ" day="" sub="" />;
};

const CAL: Key[] = ["hook", "fan", "pf", "ciao", "dress"];
const Calendar: React.FC = () => {
  const g = useCurrentFrame();
  if (g > T.site.from + 24) return null;
  const inn = pop(g, 13, 90), tear = 20;
  return (
    <div style={{ position: "absolute", left: CX, top: CY, width: CW, height: CH, transform: `translateY(${(1 - inn) * 1500}px)` }}>
      <div style={{ position: "absolute", left: 10, right: -10, top: 14, bottom: -14, background: "#fff", borderRadius: 22, boxShadow: "0 10px 20px rgba(47,42,77,.2)", opacity: g > T.site.from ? 0 : 1 }} />
      {[...CAL].reverse().map((k) => {
        const i = CAL.indexOf(k), next = CAL[i + 1] ?? "site", t = (g - T[next].from + 4) / tear;
        if (t >= 1 || (i > 0 && g < T[k].from - 8)) return null;
        const p = Math.max(0, t), e = p * p;
        return (
          <div key={k} style={{ position: "absolute", inset: 0, perspective: 2000 }}>
            <div style={{ position: "absolute", inset: 0, transformOrigin: "15% 0%", transform: `translate(${-e * 500}px, ${e * 1900 - Math.sin(p * 3.1) * 90}px) rotate(${-e * 46}deg) rotateX(${Math.sin(p * 3.14) * 38}deg)` }}>
              <Pages k={k} f={g - T[k].from} />
            </div>
          </div>
        );
      })}
      {g < T.site.from + 2 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: -46, display: "flex", justifyContent: "space-evenly" }}>
          {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ width: 26, height: 78, borderRadius: 20, background: "linear-gradient(90deg,#8e8ba8,#f4f4fa 45%,#8e8ba8)", boxShadow: "0 5px 8px rgba(47,42,77,.35)" }} />)}
        </div>
      ) : null}
    </div>
  );
};

/** 「重版決定」のはんこ */
const Stamp: React.FC = () => {
  const f = useF("hook") - T.hook.cues[4], next = useF("fan");
  if (f < 0 || next > -3) return null;
  const s = 1 + 2.2 * Math.max(0, 1 - f / 6), o = Math.min(1, f / 3), sh = Math.max(0, 1 - (f - 6) / 8);
  return (
    <div style={{ position: "absolute", left: 180, top: 1075, width: 720, transform: `rotate(-9deg) scale(${s}) translateX(${f > 6 ? Math.sin(f * 3) * sh * 10 : 0}px)`, opacity: o, textAlign: "center", background: "rgba(255,255,255,.93)", border: `16px solid ${RED}`, borderRadius: 34, padding: "8px 0 24px" }}>
      <div style={{ ...txt(165, RED), lineHeight: 1.1, letterSpacing: 6 }}>重版決定</div>
    </div>
  );
};

/** 商品のページ。赤ペンで3か所にしるし */
const Site: React.FC = () => {
  const f = useF("site"), bye = io((f - T.site.dur + 8) / 8);
  if (f < 0 || bye >= 1) return null;
  const K = 820 / 372, X = 130, Y = 520, ox = 9, marks: [string, number][] = [["発売日", T.site.cues[0]], ["希望小売価格", T.site.cues[1]], ["付くカード", T.site.cues[2]]];
  const rows = meta.rows as [string, number, number, number, number][], oy = 400, H = (rows[rows.length - 1][2] - oy) * K + 150; // 表のところだけを大きく見せる
  return (
    <AbsoluteFill style={{ opacity: 1 - bye }}>
      <Head f={f} a="カードつき商品の情報" b="まとめてチェック！" bye={0} />
      <div style={{ position: "absolute", left: X - 22, top: Y - 22, width: 864, height: H + 44, background: "#fff", boxShadow: "0 24px 50px rgba(47,42,77,.3)", transform: `translateY(${(1 - pop(f - 1, 14, 100)) * 1500}px) rotate(-1.5deg)` }}>
        <div style={{ position: "absolute", left: 22, top: 22, width: 820, height: H, overflow: "hidden" }}>
          <Img src={staticFile("shots/guide/fan.jpg")} style={{ position: "absolute", left: -ox * K, top: -oy * K + 150, width: 390 * K }} />
          <div style={{ position: "absolute", left: 0, top: 0, width: 820, height: 150, background: RED, display: "flex", alignItems: "center", justifyContent: "center", ...txt(58, "#fff") }}>公式ファンブック</div>
          {marks.map(([name, at], i) => {
            const r = rows.find((x) => x[0] === name);
            if (!r) return null;
            const w = r[3] * K, h = r[4] * K - 8, p = io((f - at) / 11);
            return <svg key={name} width={w + 20} height={h + 20} style={{ position: "absolute", left: (r[1] - ox) * K - 10, top: (r[2] - oy) * K + 150 - 6, overflow: "visible" }}><rect x={10} y={10} width={w} height={h} rx={i === 2 ? 30 : 34} fill="none" stroke={RED} strokeWidth={10} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} /></svg>;
          })}
        </div>
        <Tape x={-60} y={-16} r={-32} c={GOLD} /><Tape x={720} y={-16} r={32} c="#9be0cf" />
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useF("end");
  if (f < -2) return null;
  const [tx, ty, nw] = meta.tab as number[], tapAt = T.end.cues[3];
  const t = f - tapAt, press = t >= 0 && t < 8 ? 1 - Math.sin((t / 8) * 3.14) * 0.12 : 1;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 170, left: 0, right: 0, textAlign: "center", transform: `scale(${pop(f - 1)})` }}>
        <div style={txt(56)}>アイカツカードの相場サイト</div>
        <div style={{ ...txt(190), WebkitTextStroke: "20px #fff", paintOrder: "stroke fill" }}>カド<span style={{ color: RED }}>ソバ</span></div>
      </div>
      <div style={{ position: "absolute", left: 90, top: 580, width: 900, transform: `translateY(${(1 - pop(f - 6, 14, 100)) * 900}px)` }}>
        <div style={{ ...txt(64), textAlign: "center", marginBottom: 52 }}>下のメニューの<span style={{ color: RED }}>「新商品」</span></div>
        <div style={{ position: "relative", width: 900, boxSizing: "border-box", borderRadius: 34, overflow: "hidden", background: "#fff", boxShadow: "0 24px 50px rgba(47,42,77,.28)", border: "10px solid #fff" }}>
          <Img src={staticFile("shots/guide/nav.png")} style={{ width: 880, display: "block" }} />
        </div>
        <svg width={220} height={220} viewBox="0 0 220 220" style={{ position: "absolute", left: tx * (880 / nw) + 10 - 110, top: 144 + ty * (880 / nw) - 110, overflow: "visible", transform: `scale(${press})` }}>
          <circle cx={110} cy={110} r={92} fill="none" stroke={RED} strokeWidth={12} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - io((f - T.end.cues[2]) / 12)} transform="rotate(-90 110 110)" />
          {t >= 0 && t < 18 ? <circle cx={110} cy={110} r={interpolate(t, [0, 18], [40, 190])} fill="none" stroke={RED} strokeWidth={10} opacity={1 - t / 18} /> : null}
        </svg>
      </div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 1050, transform: `scale(${pop(f - T.end.cues[4] + 4)})`, background: "#fff", border: `12px solid ${INK}`, borderRadius: 99, display: "flex", alignItems: "center", padding: "20px 50px 28px", ...txt(74) }}>
        <svg width={70} height={70} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" style={{ marginRight: 28, marginTop: 8 }}><circle cx={10.5} cy={10.5} r={7} /><path d="M16 16l5.500 5.500" /></svg>
        カドソバ アイカツ
      </div>
      <div style={{ position: "absolute", top: 1255, left: 0, right: 0, textAlign: "center", ...txt(28), fontWeight: 700, lineHeight: 1.65, opacity: Math.min(1, Math.max(0, (f - 24) / 10)) }}>
        ※ 1月2日に確認した情報です。発売日・値段は変わることがあります
        <br />重版の発売時期は、地域によってちがいます
        <br />非公式のファンサイトです　VOICEVOX:春日部つむぎ
      </div>
    </AbsoluteFill>
  );
};

const Heads: React.FC = () => {
  const g = useCurrentFrame();
  const H: [Key, string, string, number][] = [["fan", "売り切れていても、あきらめないで", "重版分が発売！", 124], ["pf", "カードつき商品", "もうすぐ発売！", 124], ["ciao", "カードつき商品", "ふろくにカード！", 118], ["dress", "カードつき商品", "パックで買える！", 118]];
  return <>{H.map(([k, a, b, z]) => { const f = g - T[k].from; return f < 0 || f > T[k].dur ? null : <Head key={k} f={f} a={a} b={b} size={z} bye={io((f - T[k].dur + 7) / 7)} />; })}
    {g < T.fan.from ? <Head f={g} a="アイカツ！アンコール" b="再販のおしらせ" size={124} bye={io((g - T.hook.dur + 7) / 7)} /> : null}</>;
};

export const CmRestock: React.FC = () => (
  <AbsoluteFill style={{ background: BG.hook }}>
    <Bg />
    <Site />
    <Heads />
    <Calendar />
    <Stamp />
    <End />
    <Audio src={staticFile("audio/bgm-aikatsu.mp3")} loop loopVolumeCurveBehavior="extend" volume={(f) => 0.2 * interpolate(f, [0, 8, RESTOCK_FRAMES - 40, RESTOCK_FRAMES], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
    {SC.map((s) => <Sequence key={s.key} from={s.from + tl.lead}><Audio src={staticFile(`audio/narr-rs-${s.key}.wav`)} /></Sequence>)}
    {(["fan", "pf", "ciao", "dress", "site"] as Key[]).map((k) => <Sequence key={k} from={T[k].from - 4}><Audio src={staticFile("audio/sfx-swoosh.wav")} volume={0.55} /></Sequence>)}
    <Sequence from={T.hook.cues[4] + 4}><Audio src={staticFile("audio/sfx-pop.wav")} volume={0.9} /></Sequence>
    <Sequence from={T.end.from + T.end.cues[3]}><Audio src={staticFile("audio/sfx-tap.wav")} volume={0.9} /></Sequence>
  </AbsoluteFill>
);
