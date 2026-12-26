import { timesInTen } from "./opportunity";

/**
 * 옆 칸 찾기: 고른 업종과 같은 분야에서 1등 쏠림이 더 적은(새 가게가 AI 추천에 들어갈 틈이 더 큰) 업종.
 * 쏠림이 1번 이상 적은 곳만, 적은 순으로.
 */
export type SideItem = { key: string; name: string; parent: string; leaderRate: number; lowData?: boolean };

export function sidesteps<T extends SideItem>(items: T[], base: T, limit = 3): T[] {
  const baseT = timesInTen(base.leaderRate);
  return items
    .filter((r) => r.key !== base.key && r.parent === base.parent && !r.lowData && timesInTen(r.leaderRate) < baseT)
    .sort((a, b) => a.leaderRate - b.leaderRate || a.name.localeCompare(b.name, "ko"))
    .slice(0, limit);
}
