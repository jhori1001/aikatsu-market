import type { Metadata } from "next";
import Link from "next/link";
import { guideBySlug } from "@/lib/guides";
import { cardHref, getGuideCards, yen, type GuideCard } from "@/lib/guideData";
import { SITE } from "@/lib/site";
import { CardPic, Figure, GuideHead, MoreGuides, Point } from "@/components/GuideParts";

export const dynamic = "force-static";
const SLUG = "coord-sets";
const g = guideBySlug(SLUG)!;

export const metadata: Metadata = {
  title: `${g.title}｜${SITE.name}`,
  description: g.description,
  alternates: { canonical: `/guide/${SLUG}` },
};

const ORDER = ["トップス", "ボトムス", "トップス&ボトムス", "シューズ", "アクセサリー", "フルコーデ"];

type CoordSet = { brand: string; idol: string; series: string; items: GuideCard[]; total: number; missing: number };

/**
 * 同じブランド・同じアイドルで、カード名の頭（5文字）がそろう通常版カードを1つの「コーデ」としてまとめる（3枚以上あるものだけ）。
 * 例: 天の川コズミック〇〇（トップス・スカート・ブーツ…）。ブランドとアイドルだけだと別のコーデがまざるため
 */
function coordSets(cards: GuideCard[]): CoordSet[] {
  const m = new Map<string, GuideCard[]>();
  for (const c of cards) {
    if (c.is_parallel || !c.brand || c.brand === "ノーブランド" || !c.idol_name) continue;
    const k = `${c.brand}|${c.idol_name}|${(c.name ?? "").slice(0, 5)}`;
    m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m.entries()]
    .filter(([, items]) => items.length >= 3)
    .map(([k, items]) => {
      const [brand, idol] = k.split("|");
      const series = commonPrefix(items.map((c) => c.name ?? ""));
      const sorted = [...items].sort((a, b) => ORDER.indexOf(a.category ?? "") - ORDER.indexOf(b.category ?? ""));
      return {
        brand,
        idol,
        series,
        items: sorted,
        total: sorted.reduce((s, c) => s + (c.price ?? 0), 0),
        missing: sorted.filter((c) => c.price == null).length,
      };
    });
}

/** 名前の共通の頭（例: 天の川コズミック） */
function commonPrefix(names: string[]): string {
  let p = names[0] ?? "";
  for (const n of names) while (!n.startsWith(p)) p = p.slice(0, -1);
  return p;
}

function SetFigure({ set, caption }: { set: CoordSet; caption: string }) {
  return (
    <Figure
      caption={
        <>
          {caption}：「{set.series}」のカード（{set.brand}・{set.idol}、{set.items.length}枚）。値段はフリマ相場、無いカードはショップ参考価格。
          {set.missing ? `値段の出ていないカードが${set.missing}枚あり、合計には入れていません。` : ""}
        </>
      }
    >
      <div className="guide-cards guide-cards-grid">
        {set.items.map((c) => (
          <Link key={c.official_code} href={cardHref(c)} className="guide-card-link">
            <CardPic imageKey={c.official_code} alt={`${c.name}（${c.idol_name}）`} width={96} landscape={c.is_landscape} />
            <span>{c.category}</span>
            <span><strong>{c.price != null ? yen(c.price) : "—"}</strong></span>
          </Link>
        ))}
      </div>
      <p className="guide-total">合計の目安 <strong>{yen(set.total)}</strong></p>
    </Figure>
  );
}

export default async function Page() {
  const cards = await getGuideCards();
  const normal = cards.filter((c) => !c.is_parallel);
  const cats = ORDER.map((k) => ({ k, n: normal.filter((c) => c.category === k).length })).filter((x) => x.n > 0);
  const brands = [...new Set(normal.map((c) => c.brand).filter((b): b is string => !!b && b !== "ノーブランド"))]
    .map((b) => ({ b, n: normal.filter((c) => c.brand === b).length }))
    .sort((a, b) => b.n - a.n);
  const sets = coordSets(cards).filter((s) => s.missing === 0);
  const pricey = [...sets].sort((a, b) => b.total - a.total)[0];
  const easy = [...sets].sort((a, b) => a.total - b.total)[0];

  return (
    <article className="doc guide">
      <GuideHead
        slug={SLUG}
        lead={
          <>
            {SITE.game}では、トップス・ボトムス・シューズ・アクセサリーのカードを組み合わせてコーデを作ります。
            「推しのコーデを全部そろえたい！」と思ったとき、何枚あって、全部でいくらくらいかかるのかを知っておくと、無理なく集める計画が立てられます。
            このページの数字は、当サイトに登録しているカードから毎晩計算し直しています。
          </>
        }
      />

      <h2>1. 部位ごとのカードの枚数</h2>
      <p>
        当サイトに登録している通常版のカード（パラレル版をのぞく）を、公式の分類ごとに数えると次のとおりです。
      </p>
      <div className="guide-table-wrap">
        <table className="guide-table">
          <thead>
            <tr>
              {cats.map((c) => (
                <th key={c.k}>{c.k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {cats.map((c) => (
                <td key={c.k}>{c.n}枚</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        「フルコーデ」は1枚で全身のコーデになるカード、「トップス&ボトムス」は上下がひとつになったカードです。
        これらがあれば、トップスとボトムスを別々にそろえなくてもコーデが組めます。
      </p>

      <h2>2. ブランドごとの枚数</h2>
      <p>
        同じブランドでそろえると、見た目に統一感のあるコーデになります。ブランドごとの枚数は次のとおりです（ブランドの無いカードはのぞいています）。
      </p>
      <div className="guide-table-wrap">
        <table className="guide-table">
          <thead>
            <tr>
              <th>ブランド</th>
              <th>枚数</th>
            </tr>
          </thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b.b}>
                <th>
                  <Link href={`/cards?brand=${encodeURIComponent(b.b)}&sort=price_desc`}>{b.b}</Link>
                </th>
                <td>{b.n}枚</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>3. 一式そろえると、いくら？</h2>
      <p>
        同じブランド・同じアイドルで、名前の頭がそろっているカード（例: 「〇〇トップス」「〇〇スカート」「〇〇ブーツ」）を1つのコーデと考えて、そろえたときの合計の目安を計算しました。
        いちばん合計が高いコーデと、いちばん手ごろなコーデを紹介します。
      </p>
      {pricey ? <SetFigure set={pricey} caption="合計がいちばん高いコーデ" /> : null}
      {easy && easy !== pricey ? <SetFigure set={easy} caption="合計がいちばん手ごろなコーデ" /> : null}
      <p>
        同じコーデの中でも、1枚だけ飛びぬけて高いカードがあることがよくあります。
        全部を一度に買わなくても、手ごろなカードから集めはじめて、高いカードはグラフを見ながら値段が落ち着くのを待つ、という集め方もできます。
      </p>
      <Point title="一式のまとめ売りを見かけたら">
        フリマには、コーデ一式をまとめた出品もあります。上の合計の目安と比べると、まとめて買うほうが安いかどうかが分かります。
        ただし、まとめ売りには通常版とパラレル版がまざっていることもあるので、写真で1枚ずつ確かめましょう。
        くわしくは<Link href="/guide/buying-checklist">フリマでアイカツカードを買うときのチェックリスト</Link>へ。
      </Point>

      <h2>4. 無理なくそろえるコツ</h2>
      <ul>
        <li>まず「どのアイドルの、どのコーデが欲しいか」を決めて、マイリストにハートを付けておく</li>
        <li>フルコーデやトップス&ボトムスのカードがあれば、それを先に手に入れると、少ない枚数でコーデが完成する</li>
        <li>高いカードは、パラレル版ではなく通常版で考えると、ぐっと手に入れやすくなる</li>
        <li>値段は毎日動くので、欲しいカードのグラフを時々のぞいて、落ち着いたタイミングで買う</li>
      </ul>
      <p>
        カードの一覧では、ブランドやアイドルで絞りこんで、値段の高い順・安い順に並べられます。
        <Link href="/cards">カード一覧</Link>から、推しのコーデを探してみてください。
      </p>

      <MoreGuides current={SLUG} />
    </article>
  );
}
