import Link from "next/link";
import type { Card } from "@/lib/cards";
import type { CoordSet } from "@/lib/coordSets";
import { yen } from "@/lib/format";
import { CardArt } from "@/components/CardThumb";

/** ホームの「コーデ一式、いくら？」の1組。4枚の絵と値段・合計（2026-12-27、ユーザー指示「コーデ一式いくらも欲しいね」） */
export function CoordTile({ set, parallelTotal }: { set: CoordSet<Card & { price: number | null }>; parallelTotal: number }) {
  return (
    <div className="coord-tile">
      <div className="coord-tile-head">
        <div>
          <div className="coord-tile-name">{set.series}</div>
          <div className="coord-tile-sub">{set.idol}</div>
        </div>
        <div className="coord-tile-total">
          <strong>{yen(set.total)}</strong>
          <div className="coord-tile-sub">パラレル {yen(parallelTotal)}</div>
        </div>
      </div>
      <div className="coord-tile-cards">
        {set.items.map((c) => (
          <Link key={c.id} href={`/cards/${encodeURIComponent(c.official_code)}`}>
            <CardArt card={c} showChip={false} />
            <span className="coord-tile-part">{c.category}</span>
            <span className="coord-tile-price">{yen(c.price)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
