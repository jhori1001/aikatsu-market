import Link from "next/link";
import type { Card } from "@/lib/cards";
import { idolHref, type Idol } from "@/lib/idols";
import { thumbUrl } from "@/components/CardThumb";

/** カードの絵の縦÷横 */
const RATIO = 440 / 302;
const TONE: Record<string, string> = { キュート: "cute", クール: "cool", セクシー: "sexy", ポップ: "pop" };

/** 丸い顔アイコンと名前。輪の色はタイプ（キュート・クール・セクシー・ポップ） */
export function IdolFace({ idol, cards, note }: { idol: Idol; cards: Card[]; note?: string }) {
  const card = idol.face ? cards.find((c) => c.official_code === idol.face![0]) : undefined;
  const src = card ? thumbUrl(card) : null;
  const [, x, y, z] = idol.face ?? ["", 0.5, 0.5, 1];
  const type = card?.coord_type ?? cards.find((c) => c.idol_name === idol.name)?.coord_type ?? "";
  return (
    <Link href={idolHref(idol.name)} className={`idol-face ${TONE[type] ?? ""}`}>
      <span className="idol-face-ring">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            style={{ width: `${z * 100}%`, left: `${(50 - x * z * 100).toFixed(1)}%`, top: `${(50 - y * z * RATIO * 100).toFixed(1)}%` }}
          />
        ) : (
          <b aria-hidden="true">{idol.name.slice(0, 1)}</b>
        )}
      </span>
      {idol.name}
      {note ? <small>{note}</small> : null}
    </Link>
  );
}

/** ホームの「アイドルでさがす」。パラレルのあるアイドルを横1列に（2026-12-29、ユーザー指示「公開」） */
export function IdolRow({ idols, cards, total }: { idols: Idol[]; cards: Card[]; total: number }) {
  return (
    <section className="rank-section">
      <div className="section-head accent-pink">
        <h2 className="section-head-title">アイドルでさがす</h2>
        <Link href="/idol" className="section-more">
          全{total}人
        </Link>
      </div>
      <div className="idol-faces">
        {idols.map((i) => (
          <IdolFace key={i.slug} idol={i} cards={cards} />
        ))}
      </div>
    </section>
  );
}
