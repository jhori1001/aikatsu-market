import Link from "next/link";
import { asset } from "@/lib/site";
import type { Category, ProductRow, Status } from "@/lib/products";
import { ProductArt } from "@/components/ProductArt";

const TONE: Record<Status, string> = { 予約受付中: "open", 予約開始前: "soon", 予約終了: "end", 発売中: "sale", 売り切れ: "end", 再入荷: "back", 確認中: "check" };

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`pd-status is-${TONE[status]}`}>{status}</span>;
}

/** 付くカードの絵（3枚まで重ねる）。分からない商品は種類の絵 */
export function ProductThumb({ category, codes }: { category: Category; codes: string[] }) {
  return (
    <span className={`pd-thumb n${codes.length}`}>
      {codes.length === 0 ? (
        <ProductArt category={category} />
      ) : (
        codes.map((c) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={c} src={asset(`/img/cards/${encodeURIComponent(c)}/front-thumb.webp`)} alt="" loading="lazy" decoding="async" />
        ))
      )}
    </span>
  );
}

export function ProductRowView({ row, no, restock = false }: { row: ProductRow; no?: number; restock?: boolean }) {
  return (
    <Link href={`/products/${row.slug}`} className="pd-row">
      {no ? <span className={`pd-no ${no <= 3 ? `medal-${no}` : ""}`}>{no}</span> : null}
      <ProductThumb category={row.category} codes={row.codes} />
      <span className="pd-row-body">
        <span className="pd-row-tags">
          <StatusBadge status={row.status} />
          {row.withCard ? <span className="pd-tag">カードつき</span> : null}
        </span>
        <span className="pd-row-name">{row.short}</span>
        <span className="pd-row-sub">{restock && row.restock ? row.restock : `${row.when}　${row.price}`}</span>
      </span>
      <span className="pd-row-go" aria-hidden="true">›</span>
    </Link>
  );
}
