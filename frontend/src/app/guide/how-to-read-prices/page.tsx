import type { Metadata } from "next";
import Link from "next/link";
import { guideBySlug } from "@/lib/guides";
import { cardHref, getGuideCards, yen } from "@/lib/guideData";
import { SITE } from "@/lib/site";
import { CardPic, Figure, GuideHead, MoreGuides, Point } from "@/components/GuideParts";

export const dynamic = "force-static";
const SLUG = "how-to-read-prices";
const g = guideBySlug(SLUG)!;

export const metadata: Metadata = {
  title: `${g.title}｜${SITE.name}`,
  description: g.description,
  alternates: { canonical: `/guide/${SLUG}` },
};

/** フリマ相場とショップ参考価格の、出どころの違いの図 */
function SourcesDiagram() {
  const box = (x: number, title: string, lines: string[], color: string) => (
    <g>
      <rect x={x} y="20" width="290" height="230" rx="18" fill="#fff" stroke={color} strokeWidth="4" />
      <text x={x + 145} y="64" fontSize="27" fontWeight="900" textAnchor="middle" fill={color}>{title}</text>
      {lines.map((l, i) => (
        <text key={l} x={x + 24} y={112 + i * 40} fontSize="22" fontWeight="700" fill="currentColor">・{l}</text>
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 640 270" width="100%" role="img" aria-label="フリマ相場とショップ参考価格の違い">
      {box(15, "フリマ相場", ["ER・PR が対象", "販売中の出品の平均", "売る人の希望の値段", "出品数で確かさが変わる"], "#e8408a")}
      {box(335, "ショップ参考価格", ["ほかのカードにも出る", "お店の販売価格", "在庫の数も出る", "フリマ相場とは別もの"], "#7c6be0")}
    </svg>
  );
}

export default async function Page() {
  const cards = await getGuideCards();
  // 例に使うカード: フリマの相場がいちばん高いカード（毎晩の書き出しで選び直す）
  const ex = cards.filter((c) => c.flea != null).sort((a, b) => b.flea! - a.flea!)[0];
  const fleaCount = cards.filter((c) => c.flea != null).length;
  const shopOnly = cards.filter((c) => c.flea == null && c.shop != null).length;

  return (
    <article className="doc guide">
      <GuideHead
        slug={SLUG}
        lead={
          <>
            推しのコーデのカードを集めるとき、「このカード、いくらくらいが普通なんだろう？」と迷ったことはありませんか。
            このサイトでは、カードごとに値段の目安を出しています。ただし、カードによって<strong>どこの値段を出しているか</strong>が違います。
            このページでは、その違いと、数字を見るときのコツを説明します。
          </>
        }
      />

      <h2>1. 値段は2種類：フリマ相場とショップ参考価格</h2>
      <p>
        このサイトの値段には、<strong>フリマ相場</strong>と<strong>ショップ参考価格</strong>の2種類があります。
      </p>
      <Figure caption="フリマ相場は ER・PR のカードだけ。そのほかのカードは、お店の販売価格を参考として出しています。">
        <SourcesDiagram />
      </Figure>
      <p>
        フリマ相場は、Yahoo!フリマでいま販売中になっている出品の値段の平均です。
        出品の多い ER（アンコールレア）と PR（プレミアムレア）のカードを対象に、毎日1回計算し直しています。
        いまフリマ相場が出ているカードは <strong>{fleaCount}枚</strong> です。
      </p>
      <p>
        ノーマルやレアのカードは、フリマに1枚ずつ出品されることが少なく、平均を出しても数字が安定しません。
        そのため、カードショップの通販サイトに出ている販売価格を「ショップ参考価格」として出しています（いま {shopOnly}枚）。
        お店の値札なので、フリマ相場とは分けて見てください。
      </p>

      <h2>2. フリマ相場は「売りたい値段」の平均</h2>
      <p>
        フリマの出品の値段は、売る人が付けた希望の値段です。実際に売れた値段ではないので、売れる値段より少し高めに出ることがよくあります。
        「この値段で必ず買える」という数字ではなく、「いまはだいたいこのくらいで出回っている」という目安として使ってください。
      </p>
      {ex ? (
        <Figure
          caption={
            <>
              例: {ex.name}（{ex.idol_name}）。このページを作り直した日（毎晩更新）の時点で、フリマ相場は {yen(ex.flea!)}
              {ex.shop ? `、ショップ参考価格は ${yen(ex.shop)}` : ""}です。
              <Link href={cardHref(ex)}>カードのページ</Link>では、毎日の値動きをグラフで見られます。
            </>
          }
        >
          <div className="guide-example">
            <CardPic imageKey={ex.official_code} alt={`${ex.name}（${ex.idol_name}）`} width={140} landscape={ex.is_landscape} />
            <dl className="doc-kv">
              <dt>フリマ相場</dt>
              <dd>{yen(ex.flea!)}</dd>
              {ex.shop ? (
                <>
                  <dt>ショップ参考価格</dt>
                  <dd>{yen(ex.shop)}</dd>
                </>
              ) : null}
            </dl>
          </div>
        </Figure>
      ) : null}

      <h2>3. 出品数を見て、数字の確かさを判断する</h2>
      <p>
        カードのページには、平均のもとにした出品の数も出しています。出品が少ないと、1件の高い出品で平均が大きく上がったり下がったりします。
        そのため、出品が3件より少ない日は、その日の平均をグラフに入れないようにしています。
        出品数が少ないカードは「だいたいこのくらい」と幅を持って見るのがおすすめです。
      </p>
      <Point title="セットや別のカードは数えていません">
        コーデ一式のまとめ売りや、別のカードとの取り違えなど、そのカード1枚の値段とは言えない出品は、なるべく計算に入れないようにしています。
        気になるときは、カードのページの「出品・取引の内訳」で、もとにした出品を1件ずつ確かめられます。
      </Point>

      <h2>4. 美品・傷あり・すべて</h2>
      <p>
        フリマ相場は、出品されているカードの状態で「美品」「傷あり」に分けた平均も見られます。
        ファイルに入れて飾りたいなら「美品」、遊ぶために使うなら「すべて」や「傷あり」を目安にすると、自分に合った値段が分かります。
        状態の分け方は出品の説明の言葉をもとにしているので、実際の状態は写真で確かめてください。
      </p>

      <h2>5. 前日比・7日間・30日間</h2>
      <p>
        「前日比」「7日間」「30日間」は、それぞれ前の日・7日前・30日前のフリマ相場と比べた差です。
        新しい弾が出た直後は値段が高く、時間がたつと落ち着くことがよくあります。
        1日だけの数字で決めずに、グラフでここ数週間の流れを見てから考えると、高いときに慌てて買うことを防げます。
        気になるカードは<Link href="/mylist">マイリスト</Link>にハートを付けておくと、まとめて見返せます。
      </p>

      <h2>まとめ</h2>
      <ul>
        <li>ER・PR はフリマ相場、そのほかはショップ参考価格</li>
        <li>フリマ相場は希望の値段の平均。売れる値段より少し高め</li>
        <li>出品数が少ないときは、数字がぶれやすい</li>
        <li>状態で値段は変わる。写真で確かめる</li>
        <li>1日の数字より、グラフの流れを見る</li>
      </ul>

      <MoreGuides current={SLUG} />
    </article>
  );
}
