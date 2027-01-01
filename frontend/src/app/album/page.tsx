import type { Metadata } from "next";
import { AlbumTop } from "@/components/AlbumTop";
import { albumSets, getAlbumCards, setLabel } from "@/lib/albumCards";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = {
  title: `アルバム｜${SITE.name}`,
  description: `もっている${SITE.game}のカードを登録して、そろった割合や値段の合計を見られます。`,
  // 中身は見る人ごとにちがい、検索に出しても空のページになるので出さない
  robots: { index: false, follow: true },
};

export default async function AlbumPage() {
  const cards = await getAlbumCards();
  return (
    <>
      <h1 className="page-title">アルバム</h1>
      <AlbumTop cards={cards} sets={albumSets(cards).map((slug) => ({ slug, label: setLabel(slug) }))} />
    </>
  );
}
