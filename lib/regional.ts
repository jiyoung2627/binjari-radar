/**
 * 지역 질문 하나("{업종}--{지역}")의 4주 결과로, 그 지역에서 AI 추천이 한 가게에 얼마나 몰리는지 계산한다.
 * 전국 지표와 같은 방식: 지수에 반영되는 AI(가중치 > 0)마다 "언급 횟수 / 질문 횟수"를 구해 평균 낸다.
 */
import { tierOf, type Tier } from "./opportunity";

export type RegionalModel = { model_id: string; name?: string; weight: number };
export type RegionalCell = { entity_id: string; model_id: string; trials: number; mentions: number };
export type RegionalEntity = { id: string; name: string };

export type RegionalMetrics = {
  leaderName: string;
  leaderRate: number;
  secondName: string | null;
  secondRate: number;
  /** 결과가 있는 AI 수 */
  aiCount: number;
  /** AI 한 곳당 4주 동안 물은 횟수의 최소·최대 */
  minTrials: number;
  maxTrials: number;
  /** 한 번이라도 추천된 가게 수 */
  shops: number;
  tier: Tier;
  lowData: boolean;
  /** 이 지역에서 자주 추천된 가게 상위 10곳 (1위부터) */
  top: { name: string; rate: number }[];
};

/** 지역 질문은 AI 한 곳에 4주 동안 몇 번만 묻는다. 이보다 적으면 "데이터 적음" */
export const REGIONAL_MIN_TRIALS = 4;

export function regionalMetrics(
  models: RegionalModel[],
  cells: RegionalCell[],
  entities: RegionalEntity[],
): RegionalMetrics | null {
  const scored = models.filter((m) => m.weight > 0).map((m) => m.model_id);
  // AI마다 질문 횟수: 그 AI의 칸 중 가장 큰 trials
  const trialsBy = new Map<string, number>();
  for (const c of cells) {
    if (!scored.includes(c.model_id)) continue;
    trialsBy.set(c.model_id, Math.max(trialsBy.get(c.model_id) ?? 0, c.trials));
  }
  const ids = scored.filter((id) => (trialsBy.get(id) ?? 0) > 0);
  if (!ids.length) return null;

  const names = new Map(entities.map((e) => [e.id, e.name]));
  const rate = new Map<string, number>();
  for (const c of cells) {
    if (!ids.includes(c.model_id) || c.mentions <= 0) continue;
    const t = trialsBy.get(c.model_id)!;
    rate.set(c.entity_id, (rate.get(c.entity_id) ?? 0) + Math.min(1, c.mentions / t) / ids.length);
  }
  const ranked = [...rate].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;

  const trials = ids.map((id) => trialsBy.get(id)!);
  const leaderRate = ranked[0][1];
  const minTrials = Math.min(...trials);
  return {
    leaderName: names.get(ranked[0][0]) ?? "이름 없는 가게",
    leaderRate,
    secondName: ranked[1] ? (names.get(ranked[1][0]) ?? null) : null,
    secondRate: ranked[1]?.[1] ?? 0,
    aiCount: ids.length,
    minTrials,
    maxTrials: Math.max(...trials),
    shops: ranked.length,
    tier: tierOf(leaderRate),
    lowData: minTrials < REGIONAL_MIN_TRIALS || ids.length < 3,
    top: ranked.slice(0, 10).map(([id, rate]) => ({ name: names.get(id) ?? "이름 없는 가게", rate })),
  };
}

/** 전국과 지역의 1등 쏠림을 말로 비교 */
export function compareToNational(regionName: string, regional: number, national: number): string {
  const r = Math.round(regional * 10);
  const n = Math.round(national * 10);
  if (r === n) return `${regionName}도 전국과 경쟁 상황이 비슷해요.`;
  if (r > n) return `${regionName}에서는 전국보다 AI 추천이 한 가게에 더 몰려 있어요.`;
  return `${regionName}에서는 전국보다 AI 추천이 덜 몰려 있어서, 새 가게가 들어갈 틈이 더 있어 보여요.`;
}
