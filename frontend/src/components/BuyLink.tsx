"use client";

import type { ReactNode } from "react";
import { asset } from "@/lib/site";

export type ShopKind = "amazon" | "rakuten" | "official" | "shop";
/** 同じ人が続けて押しても1回と数える（このページを開いているあいだ） */
const sent = new Set<string>();

/** お店へのリンク。押された回数だけを数える（商品・お店・日ごと。だれが押したかは送らない）。数えられなくてもリンクは必ず開く */
export function BuyLink({ item, shop, href, className, ad = false, children }: { item: string; shop: ShopKind; href: string; className?: string; ad?: boolean; children: ReactNode }) {
  const count = () => {
    const key = `${item}:${shop}`;
    if (sent.has(key)) return;
    sent.add(key);
    try {
      const body = JSON.stringify({ item, shop });
      if (!navigator.sendBeacon?.(asset("/api/click"), body)) void fetch(asset("/api/click"), { method: "POST", body, keepalive: true }).catch(() => {});
    } catch {
      // 数えられないだけ
    }
  };
  return (
    <a className={className} href={href} target="_blank" rel={ad ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"} onClick={count} onAuxClick={(e) => e.button === 1 && count()}>
      {children}
    </a>
  );
}
