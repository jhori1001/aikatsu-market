import Link from "next/link";
import { productsWithCard, toRow } from "@/lib/products";
import { ProductRowView } from "@/components/ProductRowView";

/** カードのページの「このカードが付く商品」。付く商品が無いカードには、一覧への小さな入口だけ出す */
export function CardProducts({ code }: { code: string }) {
  const list = productsWithCard(code);
  if (list.length === 0) {
    return (
      <Link href="/products" className="pd-more-link">
        カードつき商品・新商品の予約情報を見る <span aria-hidden="true">›</span>
      </Link>
    );
  }
  return (
    <section className="rank-section">
      <div className="section-head accent-pink">
        <h2 className="section-head-title">
          このカードが付く商品 <small>{list.length}件</small>
        </h2>
        <Link href="/products" className="section-more">
          商品一覧
        </Link>
      </div>
      <div className="pd-rows">
        {list.map((p) => (
          <ProductRowView key={p.slug} row={toRow(p)} />
        ))}
      </div>
    </section>
  );
}
