import Link from "next/link";

/**
 * ホームの「お知らせ」（2026-12-17〜、ユーザー指示「カドソバみたいに2弾が追加されましたって、お知らせに記載して欲しい」）。
 * 見た目はカドソバの NewCardsNotice と同じ（.new-cards-row / .new-cards-item）。
 *
 * カドソバはカードを初めてDBに入れた日（first_seen_at）から作るが、アイカツは発売前に公式のリストから
 * 名前を入れているため、その日は発売日とずれる。なので弾の発売日をここに書いておき、
 * 発売日から NOTICE_DAYS 日のあいだ「12/17 2弾（N枚）を追加しました」を出す。新しい弾が出たら RELEASES に足す。
 */
const RELEASES: { series: string; label: string; date: string }[] = [
  { series: "E2", label: "2弾", date: "2026-12-17" },
];

const NOTICE_DAYS = 14;

/** 新しい機能のお知らせ（2027-01-01〜、ユーザー指示「お知らせに載せる」）。日付から NEWS_DAYS 日のあいだ、いちばん上に出す */
const NEWS: { date: string; href?: string; text: string }[] = [
  { date: "2027-01-01", href: "/products", text: "予約・新商品情報のページができました！" },
  // 押す先の無いお知らせは、リンクに見えないように黒い文字で出す
  { date: "2027-01-01", text: "毎朝7時に金額が更新されるようになりました" },
  { date: "2027-01-01", href: "/album", text: "アルバム機能実装！\n持っているカードを登録して、コレクションをひと目でチェックしよう！" },
];
const NEWS_DAYS = 30;

/**
 * 新弾のお知らせの下に、いつも出しておくリンク（2026-12-18〜、ユーザー指示
 * 「アプリ化する方法って記事作成して、お知らせの新弾追加のお知らせの下にリンク表示して」）
 */
const PINNED: { href: string; text: string }[] = [
  { href: "/column/2026-12-18-add-to-home-screen", text: "アプリ化方法" },
];

function todayJst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function md(d: string): string {
  return `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
}

export function NewSeriesNotice({ countBySeries }: { countBySeries: Record<string, number> }) {
  const today = todayJst();
  const live = (date: string, days: number) => {
    const end = new Date(`${date}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + days);
    return date <= today && today < end.toISOString().slice(0, 10);
  };
  const news = NEWS.filter((n) => live(n.date, NEWS_DAYS));
  const notices = RELEASES.filter((r) => live(r.date, NOTICE_DAYS) && (countBySeries[r.series] ?? 0) > 0).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (news.length === 0 && notices.length === 0 && PINNED.length === 0) return null;

  return (
    <section className="rank-section new-cards-notice">
      <div className="section-head accent-pink">
        <h2 className="section-head-title">お知らせ</h2>
      </div>
      <div className="new-cards-row">
        {news.map((n) =>
          n.href ? (
            <Link key={n.text} href={n.href} className="new-cards-item news">
              {`${md(n.date)} ${n.text}`}
            </Link>
          ) : (
            <p key={n.text} className="new-cards-plain">
              {`${md(n.date)} ${n.text}`}
            </p>
          ),
        )}
        {notices.map((r) => (
          <Link key={r.series} href={`/cards?series=${encodeURIComponent(r.series)}`} className="new-cards-item">
            {md(r.date)} {r.label}（{countBySeries[r.series]}枚）を追加しました
          </Link>
        ))}
        {PINNED.map((p) => (
          <Link key={p.href} href={p.href} className="new-cards-item">
            {p.text}
          </Link>
        ))}
      </div>
    </section>
  );
}
