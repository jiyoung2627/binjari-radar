/**
 * 업종 비교의 추천 순서: 새 가게가 AI 추천에 들어가기 쉬운 순서로 줄 세운다.
 * 1) 1등 쏠림이 적을수록 (추천 10번 중 1등 횟수)
 * 2) AI들 의견이 갈릴수록 (같은 1등을 가장 많이 추천한 AI의 비율이 낮을수록)
 * 3) 1등과 2등이 붙어 있을수록 (차이가 작을수록)
 * 세 가지가 모두 같으면 같은 순위로 본다.
 */
import { timesInTen } from "./opportunity";

export type CompareInput = { key: string; name: string; leaderRate: number; secondRate: number; agree: number; aiCount: number; lowData: boolean };

export type Ranked<T> = { row: T; rank: number; reasons: string[] };

const keyOf = (r: CompareInput) => [
  timesInTen(r.leaderRate),
  r.aiCount ? r.agree / r.aiCount : 1,
  timesInTen(r.leaderRate) - timesInTen(r.secondRate),
];

/** 한 기준에서 가장 유리한 업종들 (모두 같으면 빈 배열) */
export function bestOn<T extends CompareInput>(rows: T[], pick: (r: T) => number): Set<string> {
  const vals = rows.map(pick);
  const min = Math.min(...vals);
  if (vals.every((v) => v === min)) return new Set();
  return new Set(rows.filter((r) => pick(r) === min).map((r) => r.key));
}

export function rankForStartup<T extends CompareInput>(rows: T[]): Ranked<T>[] {
  const sorted = [...rows].sort((a, b) => {
    const ka = keyOf(a);
    const kb = keyOf(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return 0;
  });
  const fewest = bestOn(rows, (r) => timesInTen(r.leaderRate));
  const split = bestOn(rows, (r) => (r.aiCount ? r.agree / r.aiCount : 1));
  const close = bestOn(rows, (r) => timesInTen(r.leaderRate) - timesInTen(r.secondRate));

  let rank = 0;
  let prev: number[] | null = null;
  return sorted.map((row, i) => {
    const k = keyOf(row);
    if (!prev || k.some((v, j) => v !== prev![j])) rank = i + 1;
    prev = k;
    const reasons: string[] = [];
    if (fewest.has(row.key)) reasons.push("1등 쏠림이 가장 적어요");
    if (split.has(row.key)) reasons.push("AI마다 꼽는 1등이 가장 많이 갈려요");
    if (close.has(row.key)) reasons.push("1등과 2등이 가장 붙어 있어요");
    if (!reasons.length) {
      if (rank === 1) reasons.push("세 기준을 합쳐 보면 가장 유리해요");
      else {
        // 1순위와 견줘서 무엇이 불리한지 말한다
        const [t, ag, gp] = keyOf(row);
        const [t0, ag0, gp0] = keyOf(sorted[0]);
        if (t > t0) reasons.push(`1순위보다 1등 쏠림이 커요 (추천 10번 중 1등 ${t}번)`);
        else if (ag > ag0) reasons.push("1순위보다 AI들이 같은 1등을 더 많이 꼽아요");
        else if (gp > gp0) reasons.push("1순위보다 1등과 2등 차이가 커요");
        else reasons.push("1순위와 거의 같은 조건이에요");
      }
    }
    if (row.lowData) reasons.push("데이터가 적어서 참고만 해 주세요");
    return { row, rank, reasons };
  });
}
