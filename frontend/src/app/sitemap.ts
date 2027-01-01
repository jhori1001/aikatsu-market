import type { MetadataRoute } from "next";
import { getAllCardCodes } from "@/lib/cards";
import { PAGES, SITE, indexableCode } from "@/lib/site";
import { PRODUCTS } from "@/lib/products";
import { IDOLS, idolIndexable } from "@/lib/idols";
import { GUIDES } from "@/lib/guides";
import { COLUMN_ARTICLES } from "@/lib/column";
import { getPosts, postHref } from "@/lib/columnPosts";

/**
 * サイトマップ（kadosoba.com/aikatsu/sitemap.xml）。カード1枚ずつのページまで検索エンジンに知らせる。
 * カドソバ（日輪）のサイトマップと同じ作り。kadosoba.com/robots.txt（日輪が出している）から
 * このサイトマップを案内している。
 *
 * ページと同じく、毎日の更新のあとに /api/revalidate が作り直す（それまでは作り置き）。
 * DBが落ちていれば例外のまま（前の作り置きを残す）。
 */
export const dynamic = "force-static";
export const revalidate = false;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: SITE.url, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE.url}/cards`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/ranking`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    // 予約・新商品情報（2027-01-01〜）
    { url: `${SITE.url}/products`, lastModified: now, changeFrequency: "daily" as const, priority: 0.9 },
    ...PRODUCTS.map((p) => ({
      url: `${SITE.url}/products/${p.slug}`,
      lastModified: new Date(p.checkedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...PAGES.filter((page) => page.href !== "/products").map((page) => ({
      url: `${SITE.url}${page.href}`,
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    // コラム（2026-12-11〜）。毎日更新の記事は daily
    ...COLUMN_ARTICLES.map((a) => ({
      url: `${SITE.url}${a.href}`,
      lastModified: a.daily ? now : new Date(a.updated),
      changeFrequency: a.daily ? ("daily" as const) : ("weekly" as const),
      priority: 0.8,
    })),
    // 日付つきのコラム記事（2026-12-11〜、1日1本たまっていく）と、その一覧
    { url: `${SITE.url}/column/archive`, lastModified: now, changeFrequency: "daily" as const, priority: 0.5 },
    ...getPosts().map((p) => ({
      url: `${SITE.url}${postHref(p)}`,
      lastModified: new Date(p.date),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    // アイドルごとのページ（2026-12-29〜）。パラレルの無いアイドルは検索に出さない
    { url: `${SITE.url}/idol`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 },
    ...IDOLS.filter(idolIndexable).map((i) => ({
      url: `${SITE.url}/idol/${i.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    // ガイド（読み物。2026-11-26〜）
    ...GUIDES.map((g) => ({
      url: `${SITE.url}/guide/${g.slug}`,
      lastModified: new Date(g.updated),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
  const codes = await getAllCardCodes();
  // 審査中（REVIEW_MODE）は、フリマの相場を取っていないカードを載せない
  const cards: MetadataRoute.Sitemap = codes.filter(indexableCode).map((code) => ({
    url: `${SITE.url}/cards/${encodeURIComponent(code)}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));
  return [...fixed, ...cards];
}
