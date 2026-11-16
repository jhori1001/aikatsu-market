/**
 * 値上がり順・値下がり順で選べる期間（日）。2026-11-16、ユーザー指示「1日・7日・30日・60日・90日に分けて」。
 * ブラウザ側の部品（CardListView）からも読むので、DBを読む realPrice.ts とは分けておく。
 */
export const CHANGE_PERIODS = [1, 7, 30, 60, 90] as const;
export type ChangePeriod = (typeof CHANGE_PERIODS)[number];
export type Change = { amount: number | null; ratio: number | null };
