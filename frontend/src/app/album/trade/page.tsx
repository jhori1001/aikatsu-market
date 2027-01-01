import type { Metadata } from "next";
import Link from "next/link";
import { TradeMaker } from "@/components/TradeMaker";
import { albumSets, getAlbumCards, setLabel } from "@/lib/albumCards";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = {
  title: `交換カードを作る｜${SITE.name}`,
  description: `${SITE.game}の譲・求の画像を、カードを選ぶだけで作れます。`,
  robots: { index: false, follow: true },
};

export default async function TradePage() {
  const cards = await getAlbumCards();
  return (
    <>
      <p className="breadcrumb">
        <Link href="/album">アルバム</Link>
      </p>
      <TradeMaker cards={cards} sets={albumSets(cards).map((slug) => ({ slug, label: setLabel(slug) }))} />
    </>
  );
}
