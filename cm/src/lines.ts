// ナレーションの台本と、出すタイミング（秒）。テロップ（字幕）も同じ文を出す。
// 声は2本とも VOICEVOX 春日部つむぎ（tools/make_narration.py で作る）。最後にクレジットを出す。
// 間は詰めるが、早口にはしない（話速 1.12、文と文のあいだ 0.2秒）。
// 画面はユーザーが撮ったサイトの写真・録画（2026-11-05、public/shots/、リポジトリには入れない）。「実売」とは書かない。

export type Line = { at: number; text: string; file: string; top?: boolean; noSub?: boolean };

// TikTok 版: 「上がってる？下がってる？」で掴んで、グラフ（サイトの画面の写真）→ 画面の録画 → 検索
export const LINES_TT: Line[] = [
  { at: 0.15, text: "アイカツの相場を見るならココ！", file: "narr-tt-1.wav" },
  { at: 2.25, text: "カドソバなら、値動きがグラフでひと目でわかる！", file: "narr-tt-2.wav", top: true },
  { at: 5.2, text: "人気カードの相場を、どんどんチェック！", file: "narr-tt-3.wav", top: true },
  { at: 7.9, text: "値上がりランキングも、毎日更新！", file: "narr-tt-4.wav", top: true },
  { at: 10.55, text: "カドソバ アイカツで、検索してね！", file: "narr-tt-5.wav" },
];

// YouTube ショート版: 「売りどき」で掴んで（トップページの録画）、グラフ → ランキングの録画 → 値上がり → 検索
export const LINES_YT: Line[] = [
  { at: 0.15, text: "アイカツの相場を見るならココ！", file: "narr-yt-1.wav" },
  { at: 2.1, text: "値動きのグラフで、相場の流れがまるわかり！", file: "narr-yt-2.wav", top: true },
  { at: 5.05, text: "パラレルの価格ランキングも、スワイプでチェック！", file: "narr-yt-3.wav", top: true },
  { at: 8.05, text: "値上がりしてるカードも、毎日更新でわかるよ。", file: "narr-yt-4.wav", top: true },
  { at: 11.15, text: "カドソバ アイカツで、検索！", file: "narr-yt-5.wav" },
];

// プレイヤー向け版: ゲームで遊んでいる女性向け（2026-11-13、ユーザー指示「ターゲットは女性・ゲームプレイしてる方、除外は転売ヤー」）。
// 「売りどき」「儲かる」など売る側の言葉は使わず、集める・ほしい・推しの言葉でそろえる
export const LINES_GM: Line[] = [
  { at: 0.15, text: "推しのコーデ、そろえたい！", file: "narr-gm-1.wav" },
  { at: 2.05, text: "でも、このカードの相場っていくら？", file: "narr-gm-2.wav" },
  { at: 4.45, text: "カドソバなら、値動きがグラフでわかる！", file: "narr-gm-3.wav", top: true },
  { at: 6.95, text: "高すぎる値段で、買わなくてすむよ。", file: "narr-gm-4.wav", top: true },
  { at: 9.5, text: "ほしいカードは、マイリストにハート！", file: "narr-gm-5.wav" },
  { at: 11.85, text: "カドソバ アイカツで、検索してね！", file: "narr-gm-6.wav" },
];

// 相場ランキング トップ10（2026-11-15、ユーザー指示「トップ10のランキング動画を作成したい」）。
// 2026-11-15 時点のパラレル（ER・PR）の販売中の平均（inspect の RANK）。順位・名前・価格は画面に大きく出すので字幕は出さない
export const LINES_RK: Line[] = [
  { at: 0.3, text: "アイカツ！アンコール、パラレル相場ランキング！", file: "narr-rk-1.wav", noSub: true },
  { at: 3.67, text: "10位！天の川コズミックカチューシャ、6500円！", file: "narr-rk-2.wav", noSub: true },
  { at: 7.63, text: "9位！天の川コズミックブーツ、6610円！", file: "narr-rk-3.wav", noSub: true },
  { at: 11.46, text: "8位！天の川コズミックワンショルダー、6770円！", file: "narr-rk-4.wav", noSub: true },
  { at: 15.78, text: "7位！リルリボンストーリー、8830円！", file: "narr-rk-5.wav", noSub: true },
  { at: 18.91, text: "6位！オーロラペガサス、9060円！", file: "narr-rk-6.wav", noSub: true },
  { at: 22.03, text: "5位！オーロラキス ドレープスカート、1万1430円！", file: "narr-rk-7.wav", noSub: true },
  { at: 26.56, text: "4位！オーロラキス バレエシューズ、1万1920円！", file: "narr-rk-8.wav", noSub: true },
  { at: 31.3, text: "第3位は、オーロラキス キャミソール！1万5580円！", file: "narr-rk-9.wav", noSub: true },
  { at: 36.39, text: "第2位は、オーロラキス リボン！1万6370円！", file: "narr-rk-10.wav", noSub: true },
  { at: 41.33, text: "そして第1位は……オデットスワン！4万9430円！", file: "narr-rk-11.wav", noSub: true },
  { at: 45.9, text: "値動きは、カドソバ アイカツで検索してね！", file: "narr-rk-12.wav" },
];

// プロモーションPV（2026-11-15、ユーザー指示「アイカツのプロモーションPV作成して」）。サイトの画面（スマホの枠）を大きく見せるので字幕は上
export const LINES_PV: Line[] = [
  { at: 0.3, text: "アイカツ！アンコールのカード相場、ここでまるわかり！", file: "narr-pv-1.wav", noSub: true },
  { at: 4.1, text: "毎日更新！フリマの販売中の平均が、すぐわかる！", file: "narr-pv-2.wav", top: true },
  { at: 8.7, text: "価格ランキングは、グラフつきで値動きもチェック！", file: "narr-pv-3.wav", top: true },
  { at: 12.8, text: "値上がり・値下がりも、順位でひと目でわかるよ。", file: "narr-pv-4.wav", top: true },
  { at: 17.1, text: "カードを開けば、美品・傷ありの相場も見られる！", file: "narr-pv-5.wav", top: true },
  { at: 21.6, text: "パラレルも、ぜんぶそろってる！", file: "narr-pv-6.wav", top: true },
  { at: 24.8, text: "ほしいカードは、マイリストにハート！", file: "narr-pv-7.wav", top: true },
  { at: 28.2, text: "カドソバ アイカツで、検索してね！", file: "narr-pv-8.wav" },
];

export const CREDIT = "VOICEVOX:春日部つむぎ";
