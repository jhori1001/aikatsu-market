import React from "react";
import { CmRestock, RESTOCK_FRAMES } from "./CmRestock";
import { CmGuide, GUIDE_FRAMES } from "./CmGuide";
import { CmUpdate, UPDATE_FRAMES } from "./CmUpdate";
import { ALBUM_FRAMES, CmAlbum } from "./CmAlbum";
import { Composition } from "remotion";
import { CmShorts } from "./CmShorts";
import { CmGamer } from "./CmGamer";
import { CmTikTok } from "./CmTikTok";
import { CmRanking, RANKING_FRAMES } from "./CmRanking";
import { CmPromo, PROMO_FRAMES } from "./CmPromo";
import { CmDiff, DIFF_FRAMES } from "./CmDiff";
import { CmChance, CHANCE_FRAMES } from "./CmChance";
import { CmCoord, COORD_FRAMES } from "./CmCoord";
import { CmIdol, IDOL_FRAMES } from "./CmIdol";
import { CmSince, SINCE_FRAMES } from "./CmSince";
import { CmRankLive, RANK_LIVE_FRAMES } from "./CmRankLive";
import { CmBoard, BOARD_FRAMES } from "./CmBoard";
import { CmPromoYt, PromoYtThumb } from "./CmPromoYt";
import { CmRow2, ROW2_FRAMES, Row2Thumb } from "./CmRow2";
import { CmSlide30, SLIDE30_FRAMES, Slide30Thumb } from "./CmSlide30";
import { CmIntro, INTRO_FRAMES } from "./CmIntro";

// 15秒（30fps × 450フレーム）、縦型 1080×1920。TikTok 用と YouTube ショート用の2本
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CmTikTok" component={CmTikTok} durationInFrames={450} fps={30} width={1080} height={1920} />
    <Composition id="CmShorts" component={CmShorts} durationInFrames={450} fps={30} width={1080} height={1920} />
    <Composition id="CmGamer" component={CmGamer} durationInFrames={450} fps={30} width={1080} height={1920} />
    {/* 相場ランキング トップ10（約50秒） */}
    <Composition id="CmRanking" component={CmRanking} durationInFrames={RANKING_FRAMES} fps={30} width={1080} height={1920} />
    {/* プロモーションPV（32秒） */}
    <Composition id="CmPromo" component={CmPromo} durationInFrames={PROMO_FRAMES} fps={30} width={1080} height={1920} />
    {/* インスタ用: BGM なし（アプリの中の曲を重ねる） */}
    <Composition id="CmPromoNoBgm" component={CmPromo} durationInFrames={PROMO_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ bgm: false }} />
    {/* 前回のパラレルTOP10からどれだけ動いたか（2026-11-17〜、約28秒） */}
    {/* 買うなら今がチャンス！？ パラレルTOP10・直近30日（2026-11-24〜、約57秒） */}
    <Composition id="CmChance" component={CmChance} durationInFrames={CHANCE_FRAMES} fps={30} width={1080} height={1920} />
    {/* BGM なし（アプリの中の曲を重ねる用） */}
    <Composition id="CmChanceNoBgm" component={CmChance} durationInFrames={CHANCE_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ bgm: false }} />
    {/* 推しコーデ一式いくら？（2026-12-09〜） */}
    <Composition id="CmCoord" component={CmCoord} durationInFrames={COORD_FRAMES} fps={30} width={1080} height={1920} />
    {/* アイドル紹介（2026-12-30〜、約27秒） */}
    <Composition id="CmIdol" component={CmIdol} durationInFrames={IDOL_FRAMES} fps={30} width={1080} height={1920} />
    {/* 稼働日に買ってたら、いまいくら？（2026-12-12〜） */}
    <Composition id="CmSince" component={CmSince} durationInFrames={SINCE_FRAMES} fps={30} width={1080} height={1920} />
    {/* 相場ランキング（毎回のデータで作る版。2026-12-16〜、2弾の動画） */}
    <Composition id="CmRankLive" component={CmRankLive} durationInFrames={RANK_LIVE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CmDiff" component={CmDiff} durationInFrames={DIFF_FRAMES} fps={30} width={1080} height={1920} />
    {/* 前日比のスコアボード版（2026-12-18〜。CmDiff と同じデータ・声で、見た目だけちがう） */}
    <Composition id="CmBoard" component={CmBoard} durationInFrames={BOARD_FRAMES} fps={30} width={1080} height={1920} />
    {/* サイト紹介（2026-12-23〜、60秒） */}
    <Composition id="CmIntro" component={CmIntro} durationInFrames={INTRO_FRAMES} fps={30} width={1080} height={1920} />
    {/* アップデート紹介（2026-12-27、約33秒） */}
    <Composition id="CmUpdate" component={CmUpdate} durationInFrames={UPDATE_FRAMES} fps={30} width={1080} height={1920} />
    {/* アルバム機能の紹介（2027-01-01、約30秒） */}
    <Composition id="CmAlbum" component={CmAlbum} durationInFrames={ALBUM_FRAMES} fps={30} width={1080} height={1920} />
    {/* 再販・新商品の紹介（日めくりカレンダー、2027-01-02、約43秒） */}
    <Composition id="CmRestock" component={CmRestock} durationInFrames={RESTOCK_FRAMES} fps={30} width={1080} height={1920} />
    {/* サイト全体の使い方PV（すごろく、2027-01-02、約45秒） */}
    <Composition id="CmGuide" component={CmGuide} durationInFrames={GUIDE_FRAMES} fps={30} width={1080} height={1920} />
    {/* YouTube 用の横長スライドショー（高いカード TOP30、約3分）と、そのサムネイル */}
    <Composition id="CmSlide30" component={CmSlide30} durationInFrames={SLIDE30_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Slide30Thumb" component={Slide30Thumb} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* YouTube 用、2弾だけの TOP30 が右から左へ流れる版（60fps）と、そのサムネイル */}
    <Composition id="CmRow2" component={CmRow2} durationInFrames={ROW2_FRAMES} fps={60} width={1920} height={1080} />
    <Composition id="Row2Thumb" component={Row2Thumb} durationInFrames={1} fps={60} width={1920} height={1080} />
    {/* YouTube 用のプロモーションムービー（横長、約40秒）と、そのサムネイル */}
    <Composition id="CmPromoYt" component={CmPromoYt} durationInFrames={INTRO_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="PromoYtThumb" component={PromoYtThumb} durationInFrames={1} fps={30} width={1920} height={1080} />
  </>
);
