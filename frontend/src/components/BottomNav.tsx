"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * 2027-01-01: マイリストを外して「新商品」を入れた（アルバムができたため。ユーザー指示「おけ外して」）
 *
 * スマホの下に固定する小さなタブ（2026-12-26、ユーザー指示「上側にホームとか置くんじゃなくて下側に」
 * 「なるべく小さく邪魔にならないサイズで」。カドソバ＝日輪と同じ）。コラムは 12/26 にユーザー指示「コラムは表示しなくていいよ」で外した。819px 以下だけ出し、そのときはヘッダーの文字のリンクを隠す。
 */
const ICON = {
  home: <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
  cards: (
    <>
      <rect x="4" y="5" width="10" height="14" rx="1.5" />
      <path d="M17 7.5l2.6.7a1 1 0 0 1 .7 1.2l-2.6 9.6a1 1 0 0 1-1.2.7L14 19" />
    </>
  ),
  rank: <path d="M4 19h16M7 19v-5M12 19V8M17 19v-8" />,
  album: (
    <>
      <rect x="4" y="4.5" width="16" height="15" rx="2" />
      <path d="M12 4.5v15M4 12h16" />
    </>
  ),
  gift: <path d="M4.5 9v11h15V9M3.5 5.500h17V9h-17zM12 5.500V20M12 5.500C10 2 6.500 2.500 7.500 5.500M12 5.500C14 2 17.500 2.500 16.500 5.500" />,
};

const TABS: { href: string; label: string; icon: keyof typeof ICON }[] = [
  { href: "/", label: "ホーム", icon: "home" },
  { href: "/cards", label: "カード", icon: "cards" },
  { href: "/ranking", label: "ランキング", icon: "rank" },
  { href: "/album", label: "アルバム", icon: "album" },
  { href: "/products", label: "新商品", icon: "gift" },
];

export function BottomNav() {
  const path = usePathname() || "/";
  return (
    <nav className="bottom-nav" aria-label="メニュー">
      {TABS.map((t) => {
        const on = t.href === "/" ? path === "/" : path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} className={on ? "is-on" : undefined} aria-current={on ? "page" : undefined}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ICON[t.icon]}
            </svg>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
