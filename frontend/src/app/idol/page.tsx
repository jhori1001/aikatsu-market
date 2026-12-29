import type { Metadata } from "next";
import Link from "next/link";
import { getAllCards } from "@/lib/cards";
import { IDOLS } from "@/lib/idols";
import { SITE } from "@/lib/site";
import { IdolFace } from "@/components/IdolFace";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = {
  title: `アイドル別のカード相場一覧｜${SITE.game}｜${SITE.name}`,
  description: `${SITE.game}のカードをアイドルごとにまとめた一覧です。気になるアイドルを選ぶと、パラレル・通常版の値段と値動き、コーデ一式の合計が見られます。`,
  alternates: { canonical: "/idol" },
};

export default async function IdolIndexPage() {
  const cards = await getAllCards();
  const count = (name: string) => cards.filter((c) => c.idol_name === name).length;
  const shown = IDOLS.filter((i) => count(i.name) > 0);
  const main = shown.filter((i) => i.face);
  const rest = shown.filter((i) => !i.face);
  return (
    <>
      <nav className="breadcrumb">
        <Link href="/">ホーム</Link> › アイドル
      </nav>
      <div className="section-head accent-pink">
        <h1 className="section-head-title">アイドルでさがす</h1>
      </div>
      <p className="idol-lead">名前を押すと、そのアイドルのカードの値段と値動きをまとめて見られます。</p>
      <h2 className="idol-sub">パラレルのあるアイドル</h2>
      <div className="idol-face-grid">
        {main.map((i) => (
          <IdolFace key={i.slug} idol={i} cards={cards} note={`${count(i.name)}枚`} />
        ))}
      </div>
      <h2 className="idol-sub">そのほか</h2>
      <div className="idol-face-grid">
        {rest.map((i) => (
          <IdolFace key={i.slug} idol={i} cards={cards} note={`${count(i.name)}枚`} />
        ))}
      </div>
    </>
  );
}
