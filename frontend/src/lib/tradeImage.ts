import { largeUrl } from "@/components/CardThumb";
import type { AlbumCard } from "@/lib/albumCards";

/**
 * 交換カードの画像（譲・求）を、見ている人のブラウザの中で描く（2027-01-01〜、サンプルの「②リボンとレース」）。
 * 選んだカードはどこにも送らない。大きさは X の一覧で切れにくい 4:5。たくさん選んだときだけ、カードが小さくならないように縦を伸ばす
 */
export type TradeItem = { card: AlbumCard; count: number };

const W = 1200;
const HEIGHTS = [1500, 1650, 1800];
const FONT = '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif';
const INNER = 1040;
const GAP = 24;
const CAP = 92;
const HEAD = 62;
const FOOT = 26;
const TOP = 292;
const BETWEEN = 74;

const images = new Map<string, Promise<HTMLImageElement | null>>();
function load(src: string): Promise<HTMLImageElement | null> {
  let p = images.get(src);
  if (!p) {
    p = new Promise((done) => {
      const im = new Image();
      im.onload = () => done(im);
      im.onerror = () => {
        images.delete(src); // 電波が戻ったら、もう一度取りに行けるように
        done(null);
      };
      im.src = src;
    });
    images.set(src, p);
  }
  return p;
}

const font = (size: number, weight = 900) => `${weight} ${size}px ${FONT}`;
const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);

/** 両方の枠が収まる、いちばん大きいカードの幅 */
function fit(sizes: number[], room: number): { w: number; cols: number } {
  for (let w = 420; w > 60; w -= 2) {
    const cols = Math.min(6, Math.floor((INNER + GAP) / (w + GAP)));
    const rows = sizes.map((n) => Math.ceil(n / cols));
    const all = sum(rows.map((r) => HEAD + r * (w * (88 / 63) + CAP) + FOOT)) + BETWEEN * (sizes.length - 1);
    if (all <= room) return { w, cols };
  }
  return { w: 60, cols: 6 };
}

/** まるいレースのふち */
function lace(w: number, h: number, r: number): Path2D {
  const nx = Math.round(w / (2 * r));
  const ny = Math.round(h / (2 * r));
  const a = w / nx / 2;
  const b = h / ny / 2;
  const p = new Path2D();
  for (let i = 0; i < nx; i++) {
    p.moveTo((2 * i + 2) * a, 0);
    p.arc((2 * i + 1) * a, 0, a, 0, 7);
    p.moveTo((2 * i + 2) * a, h);
    p.arc((2 * i + 1) * a, h, a, 0, 7);
  }
  for (let i = 0; i < ny; i++) {
    p.moveTo(b, (2 * i + 1) * b);
    p.arc(0, (2 * i + 1) * b, b, 0, 7);
    p.moveTo(w + b, (2 * i + 1) * b);
    p.arc(w, (2 * i + 1) * b, b, 0, 7);
  }
  p.rect(0, 0, w, h);
  return p;
}

function shadow(c: CanvasRenderingContext2D, color: string, blur: number, y: number): void {
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetY = y;
}

function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** 行の頭に来るとおかしい字 */
const NO_HEAD = /[ーァィゥェォッャュョぁぃぅぇぉっゃゅょ・、。）)」』！？!?\s]/;

/** 名前を1〜2行に。まん中に近い、ことばの切れ目で折る */
function lines(c: CanvasRenderingContext2D, text: string, max: number): { rows: string[]; size: number } {
  const marks = new Set<number>();
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    for (const s of new Intl.Segmenter("ja", { granularity: "word" }).segment(text)) marks.add(s.index);
  }
  for (let size = 21; ; size--) {
    c.font = font(size);
    if (c.measureText(text).width <= max) return { rows: [text], size };
    let best: { rows: string[]; cost: number } | null = null;
    for (let i = 1; i < text.length; i++) {
      if (NO_HEAD.test(text[i])) continue;
      const rows = [text.slice(0, i).trim(), text.slice(i).trim()];
      const [a, b] = rows.map((r) => c.measureText(r).width);
      if (a > max || b > max) continue;
      const cost = Math.abs(a - b) + (marks.has(i) ? 0 : max * 0.6);
      if (!best || cost < best.cost) best = { rows, cost };
    }
    if (best) return { rows: best.rows, size };
    if (size <= 11) return { rows: [text], size }; // ふつうは起きない。はみ出す分は描くときに縮める
  }
}

/** 1行を幅に合わせて小さくする */
function line(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number, weight = 900): void {
  let s = size;
  do c.font = font(s, weight);
  while (c.measureText(text).width > max && --s > 10);
  c.fillText(text, x, y, max);
}

const cardNo = (c: AlbumCard) => c.official_code.split("_")[0] + (c.is_parallel ? "★" : "");

function bow(c: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  c.save();
  c.translate(x, y);
  c.scale(w / 120, w / 120);
  c.fillStyle = "#ff7db6";
  c.fill(new Path2D("M60 34C44 6 12 0 7 11c-5 12-3 36 2 45 6 9 36 2 51-22z"));
  c.fill(new Path2D("M60 34C76 6 108 0 113 11c5 12 3 36-2 45-6 9-36 2-51-22z"));
  c.strokeStyle = "#e8408a";
  c.lineWidth = 3;
  c.lineCap = "round";
  c.stroke(new Path2D("M60 34C44 22 26 18 14 22M60 34C46 40 30 46 16 46M60 34C76 22 94 18 106 22M60 34C74 40 90 46 104 46"));
  c.fillStyle = "#e8408a";
  box(c, 48, 21, 24, 27, 10);
  c.fill();
  c.restore();
}

/** 画像を作る。missing は読み込めなかったカードの数 */
export async function drawTrade(give: TradeItem[], want: TradeItem[], foot: string): Promise<{ blob: Blob; missing: number }> {
  const parts = [
    { items: give, kanji: "譲", label: "おゆずりできます", color: "#ee4a8c", edge: "#ffb3d1" },
    { items: want, kanji: "求", label: "さがしています", color: "#8f76f0", edge: "#cdbfff" },
  ].filter((p) => p.items.length);

  // 文字は使う分だけ先に読み込む（読み込めなくても、端末の文字で描く）
  const text = [...give, ...want].map((i) => `${i.card.name ?? ""}${i.card.idol_name ?? ""}`).join("") + foot + "カード交換しませんか？譲求おゆずりできますさがしていますカドソバ×★・-E0123456789";
  const ready = Promise.all([document.fonts?.load(font(40), text), document.fonts?.load(font(16, 700), text)]).catch(() => undefined);
  await Promise.race([ready, new Promise((r) => setTimeout(r, 4000))]);
  const art = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    [...give, ...want].map(async ({ card }) => {
      const src = largeUrl(card, "front");
      art.set(card.official_code, src ? await load(src) : null);
    }),
  );

  const sizes = parts.map((p) => p.items.length);
  const H = HEIGHTS.find((v) => fit(sizes, v - 104 - TOP).w >= 150) ?? HEIGHTS[HEIGHTS.length - 1];
  const BOTTOM = H - 104;
  const { w, cols } = fit(sizes, BOTTOM - TOP);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("canvas");
  c.fillStyle = "#ffe3ef";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#fff";
  for (let y = 0, r = 0; y <= H; y += 26, r++) {
    for (let x = r % 2 ? 26 : 0; x <= W; x += 52) {
      c.beginPath();
      c.arc(x, y, 4.5, 0, 7);
      c.fill();
    }
  }
  bow(c, 500, 14, 200);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = font(58);
  c.lineJoin = "round";
  c.lineWidth = 14;
  c.strokeStyle = "#fff";
  c.strokeText("カード交換しませんか？", W / 2, 196);
  c.fillStyle = "#e8408a";
  c.fillText("カード交換しませんか？", W / 2, 196);

  const h = w * (88 / 63);
  const rows = parts.map((p) => Math.ceil(p.items.length / cols));
  const used = sum(rows.map((r) => HEAD + r * (h + CAP) + FOOT)) + BETWEEN * (parts.length - 1);
  // 余った高さは、枠の中にゆったり配る
  const spare = Math.min(50, (BOTTOM - TOP - used) / parts.length);
  let y = TOP + Math.max(0, (BOTTOM - TOP - used - spare * parts.length) / 2);

  parts.forEach((p, k) => {
    const sh = HEAD + rows[k] * (h + CAP) + FOOT + spare;
    c.save();
    c.translate(48, y);
    shadow(c, "rgba(200,80,140,.22)", 14, 9);
    c.fillStyle = "#fff";
    c.fill(lace(1104, sh, 17));
    c.restore();
    c.fillStyle = "#fffafc";
    box(c, 50, y + 2, 1100, sh - 4, 12);
    c.fill();
    c.setLineDash([12, 9]);
    c.lineWidth = 4;
    c.strokeStyle = p.edge;
    c.stroke();
    c.setLineDash([]);

    // 見出しのふだ
    c.font = font(50);
    const kw = c.measureText(p.kanji).width;
    c.font = font(30);
    const lw = c.measureText(p.label).width;
    const tw = kw + lw + 16 + 84;
    c.save();
    shadow(c, "rgba(160,60,120,.25)", 12, 5);
    c.fillStyle = "#fff";
    box(c, (W - tw) / 2 - 6, y - 46, tw + 12, 86, 43);
    c.fill();
    c.restore();
    c.fillStyle = p.color;
    box(c, (W - tw) / 2, y - 40, tw, 74, 37);
    c.fill();
    c.fillStyle = "#fff";
    c.textAlign = "left";
    c.font = font(50);
    c.fillText(p.kanji, (W - tw) / 2 + 42, y + 15);
    c.font = font(30);
    c.fillText(p.label, (W - tw) / 2 + 42 + kw + 16, y + 8);
    c.textAlign = "center";

    p.items.forEach(({ card, count }, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, p.items.length - row * cols);
      const x = (W - (inRow * w + (inRow - 1) * GAP)) / 2 + (i % cols) * (w + GAP);
      const top = y + HEAD + spare / 2 + row * (h + CAP);
      c.save();
      shadow(c, "rgba(90,30,80,.28)", 15, 7);
      c.fillStyle = "#fff";
      box(c, x - 4, top - 4, w + 8, h + 8, 13);
      c.fill();
      c.restore();
      c.save();
      box(c, x, top, w, h, 10);
      c.clip();
      const im = art.get(card.official_code);
      if (im) {
        c.translate(x + w / 2, top + h / 2);
        const wide = im.naturalWidth > im.naturalHeight;
        if (wide) c.rotate(Math.PI / 2);
        const [bw, bh] = wide ? [h, w] : [w, h];
        const s = Math.max(bw / im.naturalWidth, bh / im.naturalHeight);
        c.drawImage(im, (-im.naturalWidth * s) / 2, (-im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
      } else {
        c.fillStyle = "#ffeef6";
        c.fillRect(x, top, w, h);
        c.fillStyle = "#8a6b7c";
        line(c, "画像なし", x + w / 2, top + h / 2, 20, w - 12);
      }
      c.restore();
      if (count > 1) {
        c.font = font(24);
        const t = `×${count}`;
        const bw = c.measureText(t).width + 26;
        c.fillStyle = "#fff";
        box(c, x + w - bw - 7, top + h - 45, bw + 2, 40, 20);
        c.fill();
        c.fillStyle = p.color;
        box(c, x + w - bw - 4, top + h - 42, bw - 4, 34, 17);
        c.fill();
        c.fillStyle = "#fff";
        c.fillText(t, x + w - 6 - bw / 2, top + h - 16.5);
      }
      const name = lines(c, card.name ?? card.official_code, w + GAP - 8);
      c.font = font(name.size);
      c.fillStyle = "#3a2233";
      name.rows.forEach((r, j) => c.fillText(r, x + w / 2, top + h + 30 + j * (name.size + 3), w + GAP - 6));
      c.fillStyle = "#806373";
      line(c, [cardNo(card), card.idol_name].filter(Boolean).join("・"), x + w / 2, top + h + 30 + (name.rows.length - 1) * (name.size + 3) + 21, 15.5, w + GAP - 8, 700);
    });
    y += sh + BETWEEN;
  });

  c.fillStyle = "#3a2233";
  c.textAlign = "left";
  line(c, foot, 60, H - 38, 24, 900, 700);
  c.textAlign = "right";
  c.font = font(28);
  c.fillStyle = "#ff5fa2";
  c.fillText("ソバ", W - 60, H - 36);
  const sw = c.measureText("ソバ").width;
  c.fillStyle = "#3a2233";
  c.fillText("カド", W - 60 - sw, H - 36);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  if (!blob) throw new Error("blob");
  return { blob, missing: [...art.values()].filter((v) => !v).length };
}

/** X は全角を2文字と数えて 280 まで。長ければ、カードを番号だけにし、それでも長ければ「ほか」でまとめる */
const weight = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) < 0x1100 ? 1 : 2), 0);

export function tradeText(give: TradeItem[], want: TradeItem[], foot: string): string {
  const label = (i: TradeItem, full: boolean) => `${full ? `${i.card.name ?? i.card.official_code}${i.card.is_parallel ? "★" : ""}` : cardNo(i.card)}${i.count > 1 ? `×${i.count}` : ""}`;
  const make = (full: boolean, max: number) =>
    [
      ...[["【譲】", give] as const, ["【求】", want] as const]
        .filter(([, items]) => items.length)
        .map(([head, items]) => head + items.slice(0, max).map((i) => label(i, full)).join("、") + (items.length > max ? ` ほか${items.length - max}種` : "")),
      foot,
      "#アイカツアンコール",
    ].join("\n");
  const full = make(true, 99);
  if (weight(full) <= 280) return full;
  for (let n = 12; n > 1; n--) {
    const short = make(false, n);
    if (weight(short) <= 280) return short;
  }
  return make(false, 1);
}
