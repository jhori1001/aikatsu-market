import React from "react";
import { Composition } from "remotion";
import { CmShorts } from "./CmShorts";
import { CmGamer } from "./CmGamer";
import { CmTikTok } from "./CmTikTok";
import { CmRanking, RANKING_FRAMES } from "./CmRanking";
import { CmPromo, PROMO_FRAMES } from "./CmPromo";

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
  </>
);
