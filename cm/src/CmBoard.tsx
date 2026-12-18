import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import diff from "./diff.json";
import tl from "./diff-timeline.json";
import { fontFamily, usePop } from "./common";

/*
 * 前日比ランキングの「スコアボード版」（縦型 1080×1920、30fps）。2026-12-18〜。
 * ユーザー指示「全く違うデザインのランキング動画作成して」「最初に順位変動見にくいしあれはもっと見やすい感じに」
 * 「飽きないように変更したい」。
 *
 * データ（src/diff.json）・台本と場面の長さ（src/diff-timeline.json）・声（narr-df-*.wav）は CmDiff と同じものを使う。
 * 見た目だけちがう: 夜のステージ（濃い紫）＋ネオン（ピンク・水色・金）。
 *   - 順位の動き: 10行の表が「前日の並び」で出て、今日の並びへスッと入れ替わる。各行に ▲2 / ▼1 / → / NEW
 *   - 1枚ずつの場面: 折れ線ではなく「前日」「今日」の2本の棒でくらべ、今日の値段を大きく
 * 大事なものは 上 150〜下 1440px（TikTok・ショートの表示に隠れないように）。
 */

type Item = (typeof diff.items)[number];
const FPS = tl.fps;
const BG1 = "#140a2b";
const BG2 = "#2b0d3f";
const NEON = "#ff4fa0";
const CYAN = "#46dcff";
const GOLD = "#ffd34d";
const WHITE = "#ffffff";
const DIM = "rgba(255,255,255,0.55)";
const byCode = (c: string) => diff.items.find((x) => x.code === c) as Item;
const SPAN = (tl as { span_label?: string | null }).span_label ?? null;
const SPN = (diff as { span?: { prev?: string; now?: string } | null }).span ?? null;
const INTRA = !!SPN?.prev;
const PREV = INTRA ? (SPN!.prev as string) : SPAN === "1日" ? "前日" : SPAN ? `${SPAN}前` : "前回";
const NOW = INTRA ? (SPN!.now as string) : "今日";
const HEAD = (diff as { heading?: { title: string; note: string } | null }).heading ?? { title: "アイカツ！アンコール パラレルTOP10", note: "パラレル版の、" };
const md = (d: string) => (/^\d{4}-/.test(d) ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : d);
const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±");
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeIO = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const art = (it: Item) => staticFile(`cards/${it.code}.webp`);
const rarityLabel = (it: Item) => `${it.code.endsWith("_p1") ? "パラレル " : ""}${it.rarity}`;
const yen = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;
const glow = (c: string, s = 1) => `0 0 ${10 * s}px ${c}, 0 0 ${26 * s}px ${c}`;
const moveOf = (it: Item) => (it.prev_rank === null ? null : (it.prev_rank as number) - it.rank);
const colorOf = (it: Item) => {
  const m = moveOf(it);
  return m === null ? GOLD : m > 0 ? NEON : m < 0 ? CYAN : "rgba(255,255,255,0.6)";
};

// ---------------------------------------------------------------- 共通の部品

/** 夜のステージ。上から2本のライトがゆっくり振れる＋床のグリッド */
const Stage: React.FC<{ tint?: string }> = ({ tint = NEON }) => {
  const frame = useCurrentFrame();
  const sw = Math.sin(frame / 28) * 12;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 50% 0%, ${BG2} 0%, ${BG1} 70%)` }}>
      {[-1, 1].map((k) => (
        <div
          key={k}
          style={{
            position: "absolute",
            top: -200,
            left: 540 + k * 300 - 160,
            width: 320,
            height: 1700,
            background: `linear-gradient(180deg, ${tint}55 0%, ${tint}00 80%)`,
            transformOrigin: "50% 0%",
            transform: `rotate(${k * (18 + sw * k)}deg)`,
            filter: "blur(18px)",
            opacity: 0.55,
          }}
        />
      ))}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.22 }}>
        {Array.from({ length: 12 }, (_, i) => (
          <line key={`h${i}`} x1={0} x2={1080} y1={1500 + i * i * 4 + i * 14} y2={1500 + i * i * 4 + i * 14} stroke={tint} strokeWidth={2} />
        ))}
        {Array.from({ length: 15 }, (_, i) => (
          <line key={`v${i}`} x1={540} y1={1480} x2={540 + (i - 7) * 220} y2={1920} stroke={tint} strokeWidth={2} />
        ))}
      </svg>
      {/* 小さな光の粒 */}
      {Array.from({ length: 26 }, (_, i) => {
        const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 1080;
        const y = ((Math.sin(i * 33.1) * 0.5 + 0.5) * 1920 - frame * (0.6 + (i % 5) * 0.25) + 1920) % 1920;
        const a = 0.25 + 0.5 * Math.abs(Math.sin(frame / 12 + i));
        return <div key={i} style={{ position: "absolute", left: x, top: y, width: 6, height: 6, borderRadius: 3, background: i % 3 ? WHITE : tint, opacity: a }} />;
      })}
    </AbsoluteFill>
  );
};

/** 上の帯: 「相場速報」の札＋見出し */
const TopBand: React.FC<{ tag: string; title: React.ReactNode; color?: string }> = ({ tag, title, color = NEON }) => {
  const a = usePop(0, 12);
  return (
    <div style={{ position: "absolute", top: 160, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: a, transform: `translateY(${(1 - a) * -24}px)` }}>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 34, color: BG1, background: color, padding: "6px 26px", borderRadius: 10, letterSpacing: "0.12em", boxShadow: glow(color, 0.8) }}>{tag}</div>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 78, color: WHITE, textShadow: glow(color, 1), lineHeight: 1.1, textAlign: "center" }}>{title}</div>
    </div>
  );
};

/** 動きの札（▲2 / ▼1 / → / NEW） */
const MoveChip: React.FC<{ it: Item; size?: number }> = ({ it, size = 34 }) => {
  const m = moveOf(it);
  const c = colorOf(it);
  const text = m === null ? "NEW" : m > 0 ? `▲${m}` : m < 0 ? `▼${-m}` : "→";
  return (
    <div style={{ fontFamily, fontWeight: 900, fontSize: size, color: m === 0 ? WHITE : BG1, background: m === 0 ? "rgba(255,255,255,0.14)" : c, borderRadius: 12, padding: "4px 14px", minWidth: size * 2.6, textAlign: "center", boxShadow: m === 0 ? "none" : glow(c, 0.6) }}>
      {text}
    </div>
  );
};

/** 王冠（絵文字はレンダラーで出ないことがあるので線で描く） */
const Crown: React.FC<{ size: number; color?: string }> = ({ size, color = GOLD }) => (
  <svg width={size} height={size * 0.72} viewBox="0 0 100 72">
    <path d="M6 64 L14 18 L36 40 L50 6 L64 40 L86 18 L94 64 Z" fill={color} stroke="#fff6c8" strokeWidth={4} strokeLinejoin="round" />
    <circle cx={14} cy={16} r={7} fill={color} />
    <circle cx={50} cy={6} r={7} fill={color} />
    <circle cx={86} cy={16} r={7} fill={color} />
  </svg>
);

// ---------------------------------------------------------------- 場面

/** つかみ: 「相場速報」＋「前日から どう動いた？」＋カード3枚＋下を流れるテロップ */
const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 10);
  const b = usePop(8, 12);
  const c = usePop(16, 12);
  const cards = [...new Set([tl.up, tl.top, tl.new])].map(byCode).filter(Boolean);
  const tape = diff.items.map((it) => `${it.rank}位 ${it.name} ${sign(it.change ?? 0)}${Math.abs(it.change_ratio ?? 0)}%`).join("　　◆　　");
  const tx = -((frame * 9) % 3200);
  return (
    <AbsoluteFill>
      <Stage />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 170, gap: 18 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 40, color: BG1, background: NEON, padding: "8px 30px", borderRadius: 12, letterSpacing: "0.2em", boxShadow: glow(NEON), opacity: a, transform: `scale(${0.7 + 0.3 * a})` }}>相場速報</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 44, color: WHITE, opacity: a }}>{HEAD.title}</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 150, color: WHITE, lineHeight: 1.05, textAlign: "center", textShadow: glow(NEON, 1.4), transform: `scale(${b})` }}>
          <span style={{ color: GOLD, textShadow: glow(GOLD, 1) }}>{PREV}</span>から
          <br />
          どう動いた？
        </div>
        <div style={{ opacity: c, fontFamily, fontWeight: 900, fontSize: 40, color: WHITE, border: `3px solid ${CYAN}`, borderRadius: 999, padding: "8px 32px", boxShadow: glow(CYAN, 0.5) }}>
          {INTRA ? `${PREV} → ${NOW}` : `${md(diff.prev_date)} → ${md(diff.date)}`}
        </div>
      </AbsoluteFill>
      {/* カード3枚が順に裏返って出る */}
      <div style={{ position: "absolute", top: 860, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 28, perspective: 1400 }}>
        {cards.map((it, i) => {
          const p = ease((frame - 14 - i * 6) / 14);
          const big = it.code === tl.top;
          return (
            <Img
              key={it.code}
              src={art(it)}
              style={{
                height: big ? 430 : 360,
                marginTop: big ? 0 : 50,
                borderRadius: 16,
                border: `5px solid ${big ? GOLD : WHITE}`,
                boxShadow: glow(big ? GOLD : NEON, 1),
                transform: `rotateY(${(1 - p) * 90}deg) translateY(${Math.sin(frame / 14 + i) * 8}px)`,
                opacity: p > 0 ? 1 : 0,
              }}
            />
          );
        })}
      </div>
      {/* 下を流れるテロップ */}
      <div style={{ position: "absolute", top: 1350, left: 0, right: 0, height: 74, background: "rgba(0,0,0,0.45)", borderTop: `3px solid ${NEON}`, borderBottom: `3px solid ${NEON}`, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 1080 + tx, top: 12, whiteSpace: "nowrap", fontFamily, fontWeight: 900, fontSize: 40, color: WHITE }}>
          {tape}　　◆　　{tape}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 順位の動き: 前日の並びで出て、今日の並びへ入れ替わる表 */
const Board: React.FC = () => {
  const frame = useCurrentFrame();
  const top = 410, rowH = 96, gap = 6;
  const Y = (r: number) => top + (r - 1) * (rowH + gap);
  const swap = easeIO((frame - 26) / 30); // 0: 前日の並び → 1: 今日の並び
  const after = frame >= 56;
  const label = after ? `${NOW}の順位` : `${PREV}の順位`;
  return (
    <AbsoluteFill>
      <Stage tint={CYAN} />
      <TopBand tag={INTRA ? `${PREV} → ${NOW}` : `${PREV} ${md(diff.prev_date)} → ${NOW} ${md(diff.date)}`} title="順位の動き" color={CYAN} />
      <div style={{ position: "absolute", top: Y(1) - 50, left: 60, fontFamily, fontWeight: 900, fontSize: 30, color: after ? GOLD : DIM }}>{label}</div>
      {diff.items.map((it, i) => {
        const fromR = it.prev_rank ?? 11.4; // TOP10の外から入ってくる行は、下から
        const y = Y(fromR) + (Y(it.rank) - Y(fromR)) * swap;
        const appear = interpolate(frame, [4 + i * 2, 14 + i * 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const isNewRow = it.prev_rank === null;
        const op = isNewRow ? Math.min(appear, 0.25 + 0.75 * swap) : appear;
        const m = moveOf(it);
        const c = colorOf(it);
        const moved = m !== 0;
        const chipPop = interpolate(frame, [58 + i * 2, 66 + i * 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const rankShown = after ? it.rank : (it.prev_rank ?? "-");
        const hl = moved && after ? 0.55 + 0.45 * Math.abs(Math.sin(frame / 7)) : 0;
        return (
          <div
            key={it.code}
            style={{
              position: "absolute",
              top: y,
              left: 40,
              right: 40,
              height: rowH,
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: "0 18px 0 0",
              borderRadius: 18,
              background: it.rank === 1 && after ? "linear-gradient(90deg, rgba(255,211,77,0.32), rgba(255,211,77,0.08))" : "rgba(255,255,255,0.08)",
              border: `3px solid ${moved && after ? c : "rgba(255,255,255,0.14)"}`,
              boxShadow: hl ? `0 0 ${24 * hl}px ${c}` : "none",
              opacity: op,
              zIndex: moved ? 2 : 1,
            }}
          >
            <div style={{ width: 92, height: rowH - 6, display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontWeight: 900, fontSize: 52, color: after && it.rank <= 3 ? GOLD : WHITE, borderRight: "3px solid rgba(255,255,255,0.14)" }}>
              {rankShown}
            </div>
            <Img src={art(it)} style={{ height: 78, borderRadius: 8, border: "2px solid rgba(255,255,255,0.7)" }} />
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              <div style={{ fontFamily, fontWeight: 900, fontSize: 35, color: WHITE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.name}</div>
              <div style={{ fontFamily, fontWeight: 700, fontSize: 28, color: DIM, whiteSpace: "nowrap" }}>
                {yen(it.to ?? it.price ?? 0)}
                <span style={{ color: (it.change ?? 0) >= 0 ? NEON : CYAN, marginLeft: 10, fontWeight: 900 }}>
                  {sign(it.change_ratio ?? 0)}
                  {Math.abs(it.change_ratio ?? 0)}%
                </span>
              </div>
            </div>
            <div style={{ transform: `scale(${chipPop})`, opacity: chipPop }}>
              <MoveChip it={it} size={38} />
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** 1枚の場面: カード＋「前日」「今日」の棒＋今日の値段を大きく */
const Spot: React.FC<{ it: Item; kind: "up" | "down" | "top" }> = ({ it, kind }) => {
  const frame = useCurrentFrame();
  const c = kind === "top" ? GOLD : kind === "down" ? CYAN : NEON;
  const pop = usePop(4, 12);
  const m = moveOf(it);
  const tag = kind === "top" ? (it.prev_rank === 1 ? "1位キープ" : "新1位") : kind === "up" ? "値上がり" : m !== null && m < 0 ? "順位ダウン" : "値下がり";
  const title =
    kind === "top" ? "1位は…" : it.prev_rank === null ? `TOP10入り ${it.rank}位` : m === 0 ? `${it.rank}位キープ` : `${it.prev_rank}位 → ${it.rank}位`;
  const from = it.from ?? 0;
  const to = it.to ?? it.price ?? 0;
  const max = Math.max(from, to) * 1.08 || 1;
  const barW = 560;
  const g1 = ease((frame - 18) / 16);
  const g2 = ease((frame - 30) / 18);
  const count = to * ease((frame - 30) / 20);
  const tilt = Math.sin(frame / 18) * 6;
  return (
    <AbsoluteFill>
      <Stage tint={c} />
      <TopBand tag={tag} title={title} color={c} />
      {kind === "top" ? (
        <div style={{ position: "absolute", top: 352, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: pop }}>
          <Crown size={120} />
        </div>
      ) : null}
      <div style={{ position: "absolute", top: kind === "top" ? 430 : 380, left: 0, right: 0, display: "flex", justifyContent: "center", perspective: 1600 }}>
        <Img
          src={art(it)}
          style={{
            height: kind === "top" ? 440 : 470,
            borderRadius: 20,
            border: `6px solid ${c}`,
            boxShadow: glow(c, 1.6),
            transform: `scale(${0.6 + 0.4 * pop}) rotateY(${tilt}deg)`,
          }}
        />
      </div>
      <div style={{ position: "absolute", top: 900, left: 0, right: 0, textAlign: "center", opacity: pop }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: it.name.length > 11 ? 50 : 60, color: WHITE, textShadow: glow(c, 0.5) }}>{it.name}</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 30, color: DIM, marginTop: 4 }}>
          {rarityLabel(it)}
          {it.idol ? `　${it.idol}` : ""}
        </div>
      </div>
      {/* 前日と今日の棒 */}
      <div style={{ position: "absolute", top: 1035, left: 90, right: 90, display: "flex", flexDirection: "column", gap: 14 }}>
        {[
          { label: PREV, v: from, p: g1, col: "rgba(255,255,255,0.45)", txt: DIM },
          { label: NOW, v: to, p: g2, col: c, txt: WHITE },
        ].map((r) => (
          <div key={r.label} style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 90, fontFamily, fontWeight: 900, fontSize: 32, color: r.txt, textAlign: "right" }}>{r.label}</div>
            <div style={{ flexShrink: 0, height: 50, width: barW * (r.v / max) * r.p, borderRadius: 12, background: r.col, boxShadow: r.label === NOW ? glow(c, 0.7) : "none" }} />
            <div style={{ fontFamily, fontWeight: 900, fontSize: 32, color: r.txt, opacity: r.p, whiteSpace: "nowrap" }}>{r.label === PREV ? yen(r.v) : ""}</div>
          </div>
        ))}
      </div>
      {/* 今日の値段を大きく */}
      <div style={{ position: "absolute", top: 1190, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 160, color: c, lineHeight: 1, textShadow: glow(c, 1.2) }}>{(Math.round(count / 10) * 10).toLocaleString("ja-JP")}円</div>
        <div style={{ display: "inline-block", marginTop: 14, fontFamily, fontWeight: 900, fontSize: 40, color: BG1, background: c, borderRadius: 999, padding: "6px 30px", opacity: g2 }}>
          {PREV}比 {sign(it.change ?? 0)}
          {Math.abs(it.change ?? 0).toLocaleString("ja-JP")}円（{sign(it.change_ratio ?? 0)}
          {Math.abs(it.change_ratio ?? 0)}%）
        </div>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(0, 11);
  const b = usePop(8, 12);
  const pulse = 0.6 + 0.4 * Math.abs(Math.sin(frame / 8));
  const shown = new Set([tl.new, tl.up, tl.down, tl.top]);
  const rest = diff.items.filter((x) => !shown.has(x.code)).slice(0, 5);
  return (
    <AbsoluteFill>
      <Stage />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 230, gap: 40 }}>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 72, color: WHITE, textAlign: "center", lineHeight: 1.25, textShadow: glow(NEON, 0.8), transform: `scale(${a})` }}>
          ほかのカードと
          <br />
          <span style={{ color: GOLD }}>全カード</span>の値動きは
        </div>
        <div style={{ display: "flex", gap: 14, transform: `scale(${b})` }}>
          {rest.map((it, i) => (
            <Img key={it.code} src={art(it)} style={{ height: 180, borderRadius: 12, border: `3px solid ${WHITE}`, boxShadow: glow(i % 2 ? CYAN : NEON, 0.6), transform: `translateY(${Math.sin(frame / 10 + i) * 8}px)` }} />
          ))}
        </div>
        <div style={{ transform: `scale(${b})`, fontFamily, fontWeight: 900, fontSize: 62, color: BG1, background: `linear-gradient(90deg, ${NEON}, ${GOLD})`, padding: "26px 60px", borderRadius: 999, boxShadow: `0 0 ${46 * pulse}px rgba(255,79,160,${0.8 * pulse})` }}>
          プロフィールのリンクから
        </div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 56, color: WHITE, transform: `scale(${b})` }}>kadosoba.com/aikatsu</div>
        <div style={{ fontFamily, fontWeight: 900, fontSize: 44, color: CYAN, opacity: b, textShadow: glow(CYAN, 0.5) }}>次の動きもチェックしてね</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 24, color: DIM, textAlign: "center", lineHeight: 1.7 }}>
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

export const BOARD_FRAMES = Math.round(tl.total * tl.fps);

export const CmBoard: React.FC = () => {
  const frame = useCurrentFrame();
  const body: Record<string, React.ReactNode> = {
    hook: <Hook />,
    chart: <Board />,
    up: <Spot it={byCode(tl.up)} kind="up" />,
    down: <Spot it={byCode(tl.down)} kind="down" />,
    top: <Spot it={byCode(tl.top)} kind="top" />,
    end: <End />,
  };
  const fadeOut = interpolate(frame, [BOARD_FRAMES - 30, BOARD_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: BG1 }}>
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
