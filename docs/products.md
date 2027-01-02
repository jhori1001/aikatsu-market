# 予約・新商品情報（/products、2027-01-01〜）

アイカツ！アンコールの関連商品の、発売日・値段・付くカード・予約の状況をまとめるページ。管理画面とSNS連携は作らない（ユーザー指示）。

## しくみ

| もの | 場所 |
|---|---|
| 商品のデータ（人が確かめて書く） | `frontend/content/products/products.json` |
| 見に行く所の一覧 | `frontend/content/products/sources.json` |
| 見回りの記録・見つけた変化（自動） | `state.json`・`events.json`（同じ場所） |
| 見回り | `scripts/products/watch.py`（`watch-products.yml` が 10:20 と 18:20） |
| 状態の決め方・並び | `frontend/src/lib/products.ts` |
| お店へのリンクとID | `frontend/src/lib/affiliate.ts` |
| クリックの記録 | カドソバの `functions/aikatsu/api/[[path]].js` → D1 `product_clicks` |

見回りは**変化を見つけて記録するだけ**で、サイトの文は変えない。毎日の確認（12:17 の予約実行の E）で中身を確かめてから products.json を直す。

## 状態（推測で書かない）

- `statusBy: official` … `watch` の公式ページで確かめられるもの。ページが変わらなければ、最終確認の時刻が自動で進む
- `statusBy: manual` … お店を見て確かめたもの。予約受付中などは**3日で自動で「確認中」**に落ちる
- `statusBy: ended` … 受付が終わり、もう変わらないもの
- 確かめたあとに公式ページが変わったら、予約受付中・開始前・売り切れ・再入荷は自動で「確認中」になる
- `exact: true` で発売日を過ぎ、その日以降に公式ページが変わっていないと確かめられたら「発売中」。できなければ「確認中」
- 「発売中」は発売日を過ぎたという意味。在庫のことは言わない

## 商品を足す・直すとき

1. 公式のページで、発売日・値段・付くカードを確かめる（分からないことは「確認中」「発表されていません」と書く）
2. products.json を直し、`checkedAt`（確かめた時刻）と `history`（動き）を書く。Amazon の ASIN は商品名まで見て確かめる
3. 公式の文を写さず、自分の言葉で書く。一覧の絵は `ProductArt.tsx`、付くカードが分かればカードの絵
4. そのお店だけの商品は `only` に文を入れる（Amazon・楽天のボタンが出なくなる。転売品へ案内しない）
5. `python scripts/products/check.py` を流す
6. events.json の見終わったものは `reviewed: true` にする

## 公式の写真の引用（2027-01-02〜）

ユーザーが弁護士に確かめたうえでの判断で、**引用**として載せる。守ること:

- 商品ページの説明の下だけ。一覧・ホーム・広告のボタンには使わない
- 切り抜き・文字入れ・色変えをしない。引用元のリンクと © を必ず付ける。1商品1枚
- 取るのは robots.txt で確かめられる公式のページだけ。**Amazon の写真は使わない**（アソシエイトの規約が別にある）
- 写真はリポジトリに入れない。`quote` に書くと、書き出しのとき `images.py build` が置く
- 入れる前に写真の中身を必ず見る（公式が「NOW DESIGNING」の仮の絵のことがある）。**ドレスアップコレクションは本物の写真待ち**（公式 news/012.php を毎日の確認 E で見る）。同じアドレスのまま写真が変わったときは、src の最後に `?2` のように足すと取り直す
- やめるとき・連絡が来たときは、`quote` を `null` にして書き出せば消える

## 自動で見られない所

オールアイカツ！公式ポータル（文字が取れない）・プレミアムバンダイの商品ページ（機械には中身を返さない）・Amazon（規約で禁止）・楽天（APIのアプリIDが要る）・あみあみ（robots.txt が読めない）・公式X（robots.txt で禁止）。
避けて通る工夫はしない。毎日の確認で、検索して分かる範囲を見る。

## アフィリエイトのID

GitHub の Settings → Secrets and variables → Actions → **Variables** に入れると、全商品にいっぺんに効く（入れたら build-static を流す）。

- `AMAZON_TAG` … 空なら今のID
- `RAKUTEN_AFFILIATE_ID` … 空なら `affiliate.ts` の今のID（2027-01-02 に設定）。IDがあるとボタンが出て、PRの文とプライバシーポリシーも自動で変わる

## クリックの見方（購入の数ではない）

D1 `kadosoba-album` で調べる。同じページで続けて押した分は1回。ロボットは数えない。だれが押したかは残さない。

```sql
-- 商品ごと（30日）
select item, sum(n) c from product_clicks where day >= date('now','+9 hours','-29 days') group by item order by c desc;
-- 日ごと・お店ごと
select day, shop, sum(n) c from product_clicks group by day, shop order by day desc;
```

## テスト

`python scripts/products/tests/watch_test.py <空のフォルダ>`（見回りの判定）、`python scripts/products/check.py`（データ）。
