# カドソバ（アイカツ）の15秒CM

Remotion で作る縦型（1080×1920、30fps、15秒）のCMが2本。声は2本とも VOICEVOX 春日部つむぎ。
一番伝えたいのは「グラフで値動きが見られる」。画面はユーザーが撮った本物のサイトの写真と録画を使う。

| 版 | 流れ | BGM |
|---|---|---|
| TikTok（`CmTikTok`） | 上がってる？下がってる？→ 価格ランキングの写真でグラフが描かれる（7日間 +2,640円）→ 録画（ランキングをスワイプ → 値上がり）→ 検索 | bgm-a（128BPM） |
| YouTube ショート（`CmShorts`） | 売りどき、わかる？（トップの録画）→ グラフの写真 → 録画（パラレルの価格ランキング）→ 録画（値上がり ＋8.0%）→ 検索 | bgm-b（120BPM） |

TikTok もショートも、画面の下（説明文）と右（いいね等）がアプリの表示で隠れるので、大事なものは上 150〜下 1440px に置く。
サイトの画面を大きく映す場面は、グラフを隠さないよう字幕を上に出す（`src/lines.ts` の `top`）。

### サイトの写真・録画（リポジトリには入れない）

カード画像が写っているので `public/shots/` は `.gitignore` 済み。作り直すときは次の3つを置く:

- `public/shots/odette.jpg` … 価格ランキングのオデットスワンのスクリーンショット（1179×1770）
- `public/shots/site.mp4` … スマホの画面録画を 30fps の mp4 にしたもの（`ffmpeg -i 録画.mov -an -vf fps=30 -c:v libx264 -crf 18 -pix_fmt yuv420p site.mp4`）
- `public/shots/site-last.jpg` … 録画の最後の1枚（`ffmpeg -sseof -0.1 -i site.mp4 -frames:v 1 site-last.jpg`）

写真の中のグラフの位置は `src/real.tsx` の `PLOT`・`LAST` に書いてある（別の写真にしたら直す）。

## 作り方

```
npm install
tools/setup.sh                    # フォントを落とし、BGM を作る（tools/make_bgm.py、一から合成）
npx remotion render src/index.ts CmTikTok out/cm-tiktok.mp4
npx remotion render src/index.ts CmShorts out/cm-shorts.mp4
```

- 台本と出すタイミングは `src/lines.ts`。字幕も同じ文を出す。
- ナレーションは VOICEVOX で作って `public/audio/narr-*.wav` に入れてある（リポジトリに同梱、`src/narration.json` は `available: true`）。
  BGM は少し下げ、最後の画面にクレジット（「VOICEVOX:春日部つむぎ」）が出る。
  台本を変えたら `VV=<voicevox_core の場所> python tools/make_narration.py` で作り直す
  （春日部つむぎ style 8。話速 1.12・抑揚 1.25。間は詰めるが早口にはしない）。
- 配る版は音量をそろえる: `ffmpeg -i out/cm-tiktok.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5 -c:a aac -b:a 192k cm-tiktok.mp4`
- 値段は 2026-11-04 の実際の相場（販売中の出品の平均）。「実売」とは書かない。
- 画像はサイトのバナー（`public/img/`）とサイトの写真・録画（`public/shots/`）。フォントは Zen Maru Gothic（SIL Open Font License）。

## 「前回からどれだけ動いた？」動画（`CmDiff`、2026-11-17〜、約28秒）

前回の動画（CmRanking、11/15 のパラレル TOP10）と今日を比べ、順位の入れ替わり（線）→ 上がったカード → 下がったカード → 1位 → 「全カードのグラフはプロフィールのリンクから」。
カドソバの `RankingDiff`（nichirin-market/cm）と同じ流れ。**GitHub Actions も DB も使わない**（公開サイトの作り置きのカードのページを読むだけ）。

```
python tools/make_diff_data.py      # src/diff.json・src/snapshots/<今日>.json・public/cards/（絵。リポジトリには入れない）
VV=<VOICEVOX一式> <その venv の python> tools/make_diff_narration.py   # 台本・声（narr-df-*.wav）・src/diff-timeline.json
npx remotion render src/index.ts CmDiff out/diff-raw.mp4
ffmpeg -i out/diff-raw.mp4 -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p \
  -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:a aac -b:a 192k -movflags +faststart out/aikatsu-diff.mp4
```

- 「前回」は `src/snapshots/` の一番新しい日。作るたびに今日の分が足される
- 値動きはカードのページのグラフと同じ点（パラレル版の販売中の平均、出品3件以上の日）。BGM はランキング動画の `bgm-rank.wav`（`tools/setup.sh` で作る）
- 売る側の言葉（売りどき・儲かる）は使わない

## 再販のお知らせ（`CmRestock`）と使い方PV（`CmGuide`）（2027-01-02〜、43秒・45秒）

- `CmRestock` … 日めくりカレンダーを1枚ずつやぶって、重版の日と発売日を見せる。商品の写真（公式の引用）は動画に使わず、自分の絵（`ProductArt`）とカードの絵だけ
- `CmGuide` … 1枚の大きなすごろくをコマが進み、1マスで1つの機能を見せる（検索・値段・ランキング・推し・アルバム・交換・新商品）

```
node tools/shoot_guide.js                                     # 公開サイトの画面（public/shots/guide）と src/guide-shots.json
VV=<VOICEVOX一式> <venv の python> tools/make_restock_narration.py   # 声と長さ。使い方PVは make_guide_narration.py
npx remotion render src/index.ts CmRestock out/CmRestock-raw.mp4
```

- 付録のカードの絵は `public/cards/EP-〜.webp`（サイトの front-large.webp。リポジトリには入れない）、交換カードの見本は `tools/shoot_album.js` の trade.jpg
- 値段はカードのページ（美品）とランキング（傷ありもふくむ）で平均の出し方がちがう。並べて見せるときは、両方が同じ金額のカードを選ぶ（今回はスノープリンセス★）
