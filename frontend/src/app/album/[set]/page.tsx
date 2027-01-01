import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlbumSet } from "@/components/AlbumSet";
import { albumSets, getAlbumCards, setLabel, setSlug } from "@/lib/albumCards";
import { getAllCards } from "@/lib/cards";
import { coordMates } from "@/lib/coordSets";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ set: string }[]> {
  return albumSets((await getAllCards()).map((c) => ({ set: setSlug(c.series_code) }))).map((set) => ({ set }));
}

export async function generateMetadata({ params }: { params: Promise<{ set: string }> }): Promise<Metadata> {
  const { set } = await params;
  return { title: `${setLabel(set)}のアルバム｜${SITE.name}`, robots: { index: false, follow: true } };
}

export default async function AlbumSetPage({ params }: { params: Promise<{ set: string }> }) {
  const { set } = await params;
  const all = await getAlbumCards();
  const cards = all.filter((c) => c.set === set);
  if (cards.length === 0) notFound();
  const need = coordMates(cards.map((c) => c.official_code));
  const mates = all.filter((c) => c.set !== set && need.has(c.official_code.split("_")[0]));
  return (
    <AlbumSet slug={set} cards={cards} mates={mates} sets={albumSets(all).map((slug) => ({ slug, label: setLabel(slug) }))} />
  );
}
