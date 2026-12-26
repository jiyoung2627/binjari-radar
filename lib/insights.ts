import { timesInTen, tierOf, type Tier } from "./opportunity";

/**
 * 첫 화면 '이번 주 발견': 업종 목록 하나만 봐서는 안 보이는 사실을 계산해 근거와 함께 꺼낸다.
 * 모두 GenRank.com 데이터로 이 서비스가 계산한 값이다.
 */

export type InsightRow = {
  key: string;
  name: string;
  parent: string;
  root: string;
  leaderRate: number;
  secondRate: number;
  agree: number;
  aiCount: number;
  lowData: boolean;
  change: number | null;
};

/** 같은 분야 안에서 가장 빈자리가 많은 업종과 가장 굳어진 업종 한 쌍 */
export type SplitPair = { parent: string; open: InsightRow; locked: InsightRow; gap: number };

export type Insights = {
  /** 몇 개 업종을 보고 계산했나 (가게·서비스 업종, 데이터 적은 업종 뺌) */
  base: number;
  /** 같은 분야인데 결과가 크게 갈린 쌍 (차이 큰 순) */
  pairs: SplitPair[];
  /** AI마다 1등으로 꼽는 브랜드가 다른 업종 (같은 1등을 꼽은 AI가 3분의 1 이하) */
  scattered: InsightRow[];
  /** AI가 모두 같은 1등을 꼽고, 1등이 절반 이상 추천되는 업종 */
  unanimous: InsightRow[];
  /** 지난주보다 1등 쏠림이 줄어든 업종 (많이 줄어든 순). 지난주 값이 없으면 빈 배열 */
  easing: InsightRow[];
};

const t10 = (r: InsightRow) => timesInTen(r.leaderRate);
const tier = (r: InsightRow): Tier => tierOf(r.leaderRate);

export function computeInsights(all: InsightRow[]): Insights {
  // 예비 창업자 기준: 가게·서비스 업종을 먼저, 없으면 전체에서
  const store = all.filter((r) => r.root === "서비스" && !r.lowData);
  const rows = store.length ? store : all.filter((r) => !r.lowData);

  // 1) 같은 분야(중간 분류) 안에서 빈자리 많음과 강자 있음이 함께 있는 곳
  const byParent = new Map<string, InsightRow[]>();
  for (const r of rows) {
    if (!r.parent || r.parent === r.root) continue; // 맨 위 분류 자체는 '같은 분야'로 보지 않는다
    byParent.set(r.parent, [...(byParent.get(r.parent) ?? []), r]);
  }
  const pairs: SplitPair[] = [];
  for (const [parent, list] of byParent) {
    const opens = list.filter((r) => tier(r) === "open");
    const locks = list.filter((r) => tier(r) === "locked");
    if (!opens.length || !locks.length) continue;
    const open = opens.reduce((a, b) => (b.leaderRate < a.leaderRate ? b : a));
    const locked = locks.reduce((a, b) => (b.leaderRate > a.leaderRate ? b : a));
    pairs.push({ parent, open, locked, gap: t10(locked) - t10(open) });
  }
  pairs.sort((a, b) => b.gap - a.gap || a.parent.localeCompare(b.parent, "ko"));

  // 2) AI마다 1등이 다른 업종: 같은 1등을 꼽은 AI가 3분의 1 이하
  const scattered = rows
    .filter((r) => r.aiCount >= 3 && r.agree * 3 <= r.aiCount)
    .sort((a, b) => a.agree - b.agree || a.leaderRate - b.leaderRate || a.name.localeCompare(b.name, "ko"));

  // 3) AI 모두 같은 1등 + 강자 있음
  const unanimous = rows
    .filter((r) => r.aiCount >= 3 && r.agree === r.aiCount && tier(r) === "locked")
    .sort((a, b) => b.leaderRate - a.leaderRate || a.name.localeCompare(b.name, "ko"));

  // 4) 지난주보다 쏠림이 줄어든 업종
  const easing = rows
    .filter((r) => (r.change ?? 0) < 0)
    .sort((a, b) => (a.change ?? 0) - (b.change ?? 0) || a.name.localeCompare(b.name, "ko"));

  return { base: rows.length, pairs, scattered, unanimous, easing };
}
