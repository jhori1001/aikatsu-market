import type { Metadata } from "next";
import Link from "next/link";
import { guideBySlug } from "@/lib/guides";
import { cardHref, getGuideCards } from "@/lib/guideData";
import { SITE } from "@/lib/site";
import { CardPic, Figure, GuideHead, MoreGuides, Point } from "@/components/GuideParts";

export const dynamic = "force-static";
const SLUG = "buying-checklist";
const g = guideBySlug(SLUG)!;

export const metadata: Metadata = {
  title: `${g.title}｜${SITE.name}`,
  description: g.description,
  alternates: { canonical: `/guide/${SLUG}` },
};

/** ばらで買うか、一式で買うかの考え方の図 */
function BundleDiagram() {
  const col = (x: number, title: string, color: string, good: string[], care: string[]) => (
    <g>
      <rect x={x} y="10" width="300" height="300" rx="20" fill="#fff" stroke={color} strokeWidth="4" />
      <text x={x + 150} y="54" fontSize="27" fontWeight="900" textAnchor="middle" fill={color}>{title}</text>
      {good.map((t, i) => (
        <text key={t} x={x + 22} y={100 + i * 36} fontSize="21" fontWeight="700" fill="currentColor">○ {t}</text>
      ))}
      {care.map((t, i) => (
        <text key={t} x={x + 22} y={100 + (good.length + i) * 36 + 12} fontSize="21" fontWeight="700" fill="#b3477d">△ {t}</text>
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 640 320" width="100%" role="img" aria-label="ばらで買う場合と一式で買う場合の比べ方">
      {col(10, "1枚ずつ買う", "#e8408a", ["欲しいカードだけ", "状態を選べる", "少しずつ集められる"], ["送料が毎回かかる", "そろうまで時間がかかる"])}
      {col(330, "一式で買う", "#7c6be0", ["一度にそろう", "送料が1回ですむ", "1枚あたり安いことも"], ["いらないカードも入る", "1枚ずつ確かめにくい"])}
    </svg>
  );
}

export default async function Page() {
  const cards = await getGuideCards();
  // 横長のカードの例（アクセサリーなど）。値段の出ているものから1枚
  const wide = cards.filter((c) => c.is_landscape && !c.is_parallel && c.price != null).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0];
  const tall = wide ? cards.find((c) => !c.is_landscape && !c.is_parallel && c.brand === wide.brand && c.idol_name === wide.idol_name) : undefined;

  return (
    <article className="doc guide">
      <GuideHead
        slug={SLUG}
        lead={
          <>
            ゲームで手に入らなかったカードや、推しのコーデの足りない1枚を探すとき、フリマはとても便利です。
            一方で、パラレル版かどうかの書き方がばらばらだったり、コーデ一式のまとめ売りが多かったりと、アイカツのカードならではの気をつけどころもあります。
            ここでは、買う前に確かめたいことを順番にまとめました。
          </>
        }
      />

      <h2>1. カードの番号とレアリティを確かめる</h2>
      <p>
        同じアイドル・同じブランドでも、トップス・ボトムス・シューズ・アクセサリーで別のカードになっています。
        出品のタイトルや写真から、<strong>カードの番号（例: E1-30）</strong>と<strong>レアリティ（N・R・PR・ER）</strong>を読みとり、欲しいカードと同じかを見比べましょう。
        当サイトのカードのページにも、番号とレアリティを出しています。
      </p>

      <h2>2. パラレル版かどうか</h2>
      <p>
        PR と ER には、通常版とパラレル版があり、値段が大きく違います。
        フリマのタイトルでは「パラレル」「ER★」などと書かれることが多いですが、書き方は人それぞれです。
        <strong>タイトルではなく写真で</strong>、表面の仕上げを確かめるのが確実です。
        値段の違いは<Link href="/guide/parallel-list">ER・PRとパラレルの一覧</Link>で見られます。
      </p>

      <h2>3. 横長のカードは向きに注意</h2>
      <p>
        アクセサリーなどの一部のカードは、横長の絵になっています。
        出品の写真が縦向きに撮られていると、別のカードに見えたり、傷が見えにくかったりすることがあります。
        写真を回して、絵柄と番号をしっかり確かめましょう。
      </p>
      {wide ? (
        <Figure
          caption={
            <>
              横長のカードの例：<Link href={cardHref(wide)}>{wide.name}</Link>（{wide.category}）
              {tall ? (
                <>
                  。左は同じコーデの縦長のカード（<Link href={cardHref(tall)}>{tall.name}</Link>）です
                </>
              ) : null}
              。
            </>
          }
        >
          <div className="guide-cards">
            {tall ? <CardPic imageKey={tall.official_code} alt={`${tall.name}（${tall.idol_name}）`} width={110} /> : null}
            <CardPic imageKey={wide.official_code} alt={`${wide.name}（${wide.idol_name}）`} width={110} landscape />
          </div>
        </Figure>
      ) : null}

      <h2>4. 1枚ずつ買う？一式で買う？</h2>
      <p>
        アイカツのカードは、コーデ一式やアイドルごとにまとめて出品されることがよくあります。
        どちらがよいかは、欲しいカードの数と、いらないカードがどれだけ入っているかで変わります。
      </p>
      <Figure caption="1枚ずつ買うのと、一式で買うのとの比べ方。">
        <BundleDiagram />
      </Figure>
      <p>
        一式の値段が安いかどうかは、入っているカードの値段を足して比べると分かります。
        <Link href="/guide/coord-sets">コーデをそろえる前に</Link>で、ブランド・アイドルごとの合計の目安を出しています。
      </p>

      <h2>5. 写真で状態を見る</h2>
      <ul>
        <li><strong>表面</strong>：キラキラした仕上げのカードは、線のような擦り傷が目立ちやすい。光が当たった写真で確かめる</li>
        <li><strong>角とふち</strong>：白く欠けていないか、つぶれていないか</li>
        <li><strong>反り</strong>：湿気で曲がっていないか。横から撮った写真があると安心</li>
        <li><strong>裏面</strong>：裏の写真もあるか。無ければ出品者にお願いしてみる</li>
      </ul>

      <h2>6. 値段・送料・出品者</h2>
      <p>
        値段は、当サイトのフリマ相場やショップ参考価格と比べてみましょう。フリマ相場は出品の希望の値段の平均なので、実際に売れる値段は少し下のことが多いです。
        送料が込みかどうか、スリーブや硬いケースに入れて送ってくれるかも確かめます。
        出品者の評価に「写真と違った」「届かない」などが続いていないかも見ておきましょう。
      </p>
      <Point title="こんな出品には気をつけて" tone="warn">
        相場よりずっと安いのに説明が少ない出品や、フリマの外でのやり取りに誘ってくる相手には注意しましょう。
        フリマの外で取引すると、トラブルのときに補償が受けられません。
      </Point>

      <h2>7. 届いたら</h2>
      <p>
        カードが届いたら、評価をする前に、番号・パラレルかどうか・状態が説明どおりかを確かめます。
        気になるところがあれば、評価の前に取引の画面から出品者に相談しましょう。
      </p>

      <h2>チェックリスト</h2>
      <ul className="guide-check">
        <li>カードの番号とレアリティが、欲しいカードと同じ</li>
        <li>パラレル版かどうかを、写真で確かめた</li>
        <li>横長のカードは、向きを直して絵柄を確かめた</li>
        <li>一式の出品は、1枚ずつの合計と比べた</li>
        <li>表面・角・反り・裏面に気になるところがない</li>
        <li>送料と包み方、出品者の評価を確かめた</li>
      </ul>

      <MoreGuides current={SLUG} />
    </article>
  );
}
