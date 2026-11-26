import type { Metadata } from "next";
import Link from "next/link";
import { guideBySlug } from "@/lib/guides";
import { cardHref, getGuideCards, median, yen } from "@/lib/guideData";
import { RARITY_FULL_LABEL } from "@/lib/rarity";
import { SITE } from "@/lib/site";
import { CardPic, Figure, GuideHead, MoreGuides, Point } from "@/components/GuideParts";

export const dynamic = "force-static";
const SLUG = "parallel-list";
const g = guideBySlug(SLUG)!;

export const metadata: Metadata = {
  title: `${g.title}｜${SITE.name}`,
  description: g.description,
  alternates: { canonical: `/guide/${SLUG}` },
};

const RARITIES = ["N", "R", "PR", "ER"];

export default async function Page() {
  const cards = await getGuideCards();
  const rows = RARITIES.flatMap((r) => [
    { key: `${r}`, label: `${RARITY_FULL_LABEL[r] ?? r}（${r}）`, list: cards.filter((c) => c.code_suffix === r && !c.is_parallel) },
    { key: `${r}p`, label: `${RARITY_FULL_LABEL[r] ?? r}（${r}）パラレル`, list: cards.filter((c) => c.code_suffix === r && c.is_parallel) },
  ]).filter((x) => x.list.length > 0);
  const stats = rows.map((r) => {
    const ps = r.list.map((c) => c.price).filter((p): p is number => p != null);
    return { ...r, med: median(ps), max: ps.length ? Math.max(...ps) : null };
  });
  const parallels = cards.filter((c) => c.is_parallel).sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
  const other = cards.filter((c) => !c.code_suffix).length;
  // 通常版とパラレル版で、両方に値段が出ているカードの差
  const pairs = parallels
    .map((p) => ({ p, n: cards.find((c) => !c.is_parallel && c.name === p.name && c.code_suffix === p.code_suffix) }))
    .filter((x) => x.n && x.p.price != null && x.n.price != null);
  const ratio = median(pairs.map((x) => Math.round((x.p.price! / x.n!.price!) * 10)));

  return (
    <article className="doc guide">
      <GuideHead
        slug={SLUG}
        lead={
          <>
            {SITE.game}のカードには、ノーマル（N）・レア（R）・プレミアムレア（PR）・アンコールレア（ER）のレアリティがあり、
            PR と ER には、きらきらした特別な仕上げのパラレル版もあります。
            このページでは、当サイトに登録しているカードをレアリティごとに数え、値段の目安をまとめました。数字は毎晩計算し直しています。
          </>
        }
      />

      <h2>1. レアリティごとの枚数と値段の目安</h2>
      <p>
        値段は、フリマ相場が出ているカードはその金額、出ていないカードはショップ参考価格を使っています。
        「中央値」は、そのレアリティのカードの値段を安い順に並べたときのまん中の値で、1枚だけ極端に高いカードがあっても目安がぶれにくい数字です。
      </p>
      <div className="guide-table-wrap">
        <table className="guide-table">
          <thead>
            <tr>
              <th>レアリティ</th>
              <th>枚数</th>
              <th>中央値</th>
              <th>いちばん高い</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.key}>
                <th>{s.label}</th>
                <td>{s.list.length}</td>
                <td>{s.med != null ? yen(s.med) : "—"}</td>
                <td>{s.max != null ? yen(s.max) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {other ? (
        <p className="doc-lead">
          このほか、レアリティの記号が無いカード（プロモーションなど）が {other}枚あります。
        </p>
      ) : null}

      <h2>2. パラレル版の一覧</h2>
      <p>
        いま登録しているパラレル版は <strong>{parallels.length}枚</strong> です。値段の高い順に並べました。
        押すと、そのカードのフリマ相場と値動きのグラフが見られます。
      </p>
      <Figure caption="パラレル版のカード（値段の高い順）。値段はフリマ相場、無いときはショップ参考価格です。">
        <div className="guide-cards guide-cards-grid">
          {parallels.map((c) => (
            <Link key={c.official_code} href={cardHref(c)} className="guide-card-link">
              <CardPic imageKey={c.official_code} alt={`${c.name}（${c.idol_name}・パラレル）`} width={96} landscape={c.is_landscape} />
              <span>{c.name}</span>
              <span><strong>{c.price != null ? yen(c.price) : "—"}</strong></span>
            </Link>
          ))}
        </div>
      </Figure>
      {ratio != null && pairs.length ? (
        <p>
          通常版とパラレル版の両方に値段が出ている {pairs.length}組で比べると、パラレル版は通常版のおよそ <strong>{(ratio / 10).toFixed(1)}倍</strong>（中央値）でした。
          同じカードでも、パラレル版かどうかで値段が大きく変わります。
        </p>
      ) : null}

      <h2>3. パラレル版を見分けるには</h2>
      <p>
        フリマでは、タイトルに「パラレル」「ER★」「PR★」のように書かれて出品されることが多いです。
        ただし書き方は出品者によってばらばらで、通常版なのに「パラレル」と書かれていたり、その逆だったりすることもあります。
        値段の差が大きいので、タイトルだけで判断せず、写真で表面の仕上げを確かめましょう。光が当たった写真だと違いが分かりやすくなります。
      </p>
      <Point title="遊ぶだけなら通常版でも">
        パラレル版は見た目が特別なだけで、コーデとして使うなら通常版でも同じように楽しめます。
        「推しの1枚だけパラレル版」のように、こだわるカードを決めておくと無理なく集められます。
      </Point>

      <h2>4. 値段が動きやすいカード</h2>
      <p>
        ER と PR、特にパラレル版は出品が少なく、1件の出品で相場が大きく動くことがあります。
        欲しいカードは、その日の値段だけでなく、カードのページのグラフで30日ほどの流れを見てから決めるのがおすすめです。
        いま値段の高いカードは<Link href="/ranking">ランキング</Link>でも見られます。数字の見方は<Link href="/guide/how-to-read-prices">相場の見方</Link>で説明しています。
      </p>

      <MoreGuides current={SLUG} />
    </article>
  );
}
