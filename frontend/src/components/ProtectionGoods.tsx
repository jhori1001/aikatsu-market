import { SITE, asset } from "@/lib/site";
import { PROTECTION_GOODS } from "@/lib/protectionGoods";

/**
 * カード保護グッズ（Amazonアソシエイト）の紹介セクション。
 * 相場とグラフを見終わった直後、最も関心が高いタイミングで出す。
 *
 * 画像をタップすると商品リンクが開く（<details>/<summary>。JSを足さず、
 * 既存の「詳細」と同じ仕組みで開閉できるようにしている）。
 *
 * SITE.showProtectionGoods が false のうちは何も描画しない
 * （リンクのタグ確認が済むまで、誰にも見えないようにするため）。
 */
/** 帯の3つのパネルの中（写真の部分）。x, y, 幅, 高さ（帯は 2079×756） */
const PANELS: [number, number, number, number][] = [
  [58.5, 186, 624, 532],
  [742.5, 186, 804, 532],
  [1606.5, 186, 414, 532],
];
/** 帯に重ねるカード。panel は PANELS の番号、m は SVG の matrix（302×440 の絵を、写真のスリーブ・バインダー・ローダーの中へ） */
const BANNER_CARDS: { code: string; panel: number; m: number[] }[] = [
  { code: "E1-01_PR_p1", panel: 1, m: [0.32228, -0.01592, -0.01092, 0.34136, 1147.8792, 279.6032] },
  { code: "E1-02_PR_p1", panel: 1, m: [0.49337, -0.02785, -0.01092, 0.34683, 1268.0392, 269.9904] },
  { code: "E1-03_PR_p1", panel: 1, m: [0.36207, -0.01989, -0.01365, 0.34136, 1135.8632, 453.8352] },
  { code: "E1-50_ER_p1", panel: 1, m: [0.52122, -0.02785, -0.00546, 0.35229, 1265.636, 443.0208] },
  { code: "E1-31_ER_p1", panel: 0, m: [0.9106, 0.02897, -0.06534, 0.81534, 358.0, 331.0] },
  { code: "E1-30_ER_p1", panel: 2, m: [0.89739, 0.03016, -0.13975, 0.84626, 1698.9674, 294.9815] },
];

export function ProtectionGoods() {
  if (!SITE.showProtectionGoods) return null;

  return (
    <details className="goods-section">
      <summary className="goods-summary">
        {/* 女性向けの帯（2026-12-13〜、ユーザー指示「女性向けにデザイン変えて」「これに画像変更」）。
            リポジトリには「カードの入っていない帯」と「札・ハートだけの透明な層」だけを置き、
            カードの絵はサイトが自前で配っている画像を表示するときに重ねる（カード画像をリポジトリに入れない決まりのため）。
            重ね順: 帯 → カード（パネルの角丸で切る）→ 札・ハート */}
        <svg className="goods-banner" viewBox="0 0 2079 756" role="img" aria-label="大切な推しカードを、かわいく守る。カードスリーブ・カードバインダー・カードローダー">
          <defs>
            {PANELS.map(([x, y, w, h], i) => (
              <clipPath key={i} id={`gb-panel-${i}`}>
                <rect x={x} y={y} width={w} height={h} rx={36} />
              </clipPath>
            ))}
          </defs>
          <image href={asset("/goods/protection-banner-aikatsu-bg.webp")} width={2079} height={756} />
          {BANNER_CARDS.map((c) => (
            <g key={c.code} clipPath={`url(#gb-panel-${c.panel})`}>
              <image
                href={asset(`/img/cards/${encodeURIComponent(c.code)}/front-thumb.webp`)}
                width={302}
                height={440}
                preserveAspectRatio="none"
                transform={`matrix(${c.m.join(" ")})`}
                opacity={0.9}
              />
            </g>
          ))}
          <image href={asset("/goods/protection-banner-aikatsu-top.webp")} width={2079} height={756} />
        </svg>
        <span className="goods-summary-hint">
          商品を見る <span className="goods-summary-arrow">▾</span>
        </span>
      </summary>

      <div className="goods-list">
        {PROTECTION_GOODS.map((item) => (
          <a
            key={item.id}
            className="goods-item"
            href={item.href}
            target="_blank"
            rel="sponsored nofollow noreferrer"
          >
            <span className="goods-item-label">{item.label}</span>
            <span className="goods-item-blurb">{item.blurb}</span>
            <span className="goods-item-cta">Amazonで見る</span>
          </a>
        ))}
      </div>

      {/* Amazonアソシエイト・プログラムの表記義務。分かりやすい場所に必ず出す */}
      <p className="goods-disclosure">
        Amazonのアソシエイトとして、当サイトは適格販売により収入を得ています。
      </p>
    </details>
  );
}
