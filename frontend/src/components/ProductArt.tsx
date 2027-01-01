import type { ReactNode } from "react";
import type { Category } from "@/lib/products";

/**
 * 商品の種類ごとの絵（自分で描いたもの）。公式やお店の商品写真は使ってよい条件が確かめられないので載せない。
 * 付くカードが分かっている商品は、サイトがすでに配っているカードの絵のほうを出す（ProductThumb）。
 */
const P = { ink: "#c9578c", pink: "#ffc4dd", hot: "#ff7fb4", lav: "#d9ccff", gold: "#ffdf94", white: "#fff" };
const line = { stroke: P.ink, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const star = (x: number, y: number, r: number, fill: string) => (
  <path d={Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, q = i % 2 ? r * 0.48 : r; return `${i ? "L" : "M"}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join("") + "Z"} fill={fill} />
);
const ART: Record<Category, ReactNode> = {
  pack: (<><rect x="44" y="22" width="36" height="52" rx="4" fill={P.lav} transform="rotate(12 62 48)" {...line} /><path d="M20 20h40v60H20z" fill={P.pink} {...line} /><path d="M20 29h40M20 71h40" fill="none" {...line} />{star(40, 50, 13, P.white)}</>),
  magazine: (<><path d="M24 16h46a4 4 0 0 1 4 4v60H28a4 4 0 0 1-4-4z" fill={P.pink} {...line} /><path d="M32 16v64" fill="none" {...line} /><path d="M40 28h26" fill="none" {...line} stroke={P.white} strokeWidth={6} />{star(53, 52, 12, P.gold)}<rect x="56" y="58" width="19" height="26" rx="2.5" fill={P.white} transform="rotate(10 66 71)" {...line} /></>),
  case: (<><circle cx="50" cy="15" r="6" fill="none" {...line} /><rect x="26" y="22" width="48" height="62" rx="8" fill={P.lav} {...line} /><rect x="34" y="30" width="32" height="46" rx="4" fill={P.white} {...line} />{star(50, 53, 11, P.hot)}</>),
  toy: (<><rect x="29" y="12" width="42" height="76" rx="9" fill={P.pink} {...line} /><rect x="35" y="22" width="30" height="36" rx="4" fill={P.white} {...line} />{star(50, 40, 10, P.gold)}<circle cx="50" cy="73" r="6.5" fill={P.hot} {...line} /></>),
  goods: (<><circle cx="50" cy="20" r="9" fill="none" {...line} /><path d="M50 29v8M50 37L32 48M50 37l18 11" fill="none" {...line} /><rect x="20" y="48" width="24" height="33" rx="4" fill={P.pink} {...line} /><rect x="56" y="48" width="24" height="33" rx="4" fill={P.lav} {...line} />{star(32, 64, 7, P.white)}{star(68, 64, 7, P.white)}</>),
  cosme: (<><path d="M33 34h34l-4 46H37z" fill={P.pink} {...line} /><rect x="40" y="18" width="20" height="16" rx="3" fill={P.lav} {...line} /><path d="M50 50c-8-9-17-4-14 3 2 5 9 5 14 2 5 3 12 3 14-2 3-7-6-12-14-3z" fill={P.white} {...line} strokeWidth={2} /></>),
  kuji: (<><path d="M18 34h64v12a6 6 0 0 0 0 12v12H18V58a6 6 0 0 0 0-12z" fill={P.gold} {...line} /><path d="M62 34v36" fill="none" {...line} strokeDasharray="4 5" />{star(41, 52, 12, P.white)}</>),
};
export function ProductArt({ category }: { category: Category }) {
  return (
    <svg className="pd-art" viewBox="0 0 100 100" aria-hidden="true">
      {ART[category]}
    </svg>
  );
}
