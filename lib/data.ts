import "server-only";

import metricsFile from "../data/metrics.json";
import { isSampleMode } from "./genrank";
import * as sample from "./sample-data";
import { indexOf, isLowData, metricsFromMatrix, tierOf, timesInTen, type Tier } from "./opportunity";

/**
 * 목록 화면용 데이터.
 * - 실제 모드: GitHub Actions가 매일 계산해 저장한 data/metrics.json 을 읽는다 (방문할 때 API를 쓰지 않음).
 * - 샘플 모드: 가짜 데이터로 같은 계산을 한다.
 */

export type Row = {
  key: string;
  name: string;
  parent: string;
  root: string;
  questions: number;
  regionalQuestions: number;
  brands: number;
  aiCount: number;
  agree: number;
  leaderRate: number;
  secondRate: number;
  index: number;
  tier: Tier;
  lowData: boolean;
  /** GenRank.com 측정 주(예: 2026-12-13). 모르면 null */
  week: string | null;
  /** 지역별로 볼 수 있는 지역 수 */
  regions: number;
  /** 지난주보다 '추천 10번 중 1등' 횟수가 얼마나 바뀌었나 (+면 쏠림이 커짐). 지난주 값이 없으면 null */
  change: number | null;
  prevWeek: string | null;
};

type Stored = {
  name: string;
  parent: string;
  root: string;
  questions: number;
  regionalQuestions: number;
  brands: number;
  aiCount: number;
  minTrials: number;
  leaderRate: number;
  secondRate: number;
  agree: number;
  week?: string;
  regions?: number;
  prevRate?: number;
  prevWeek?: string;
  computedAt: string;
};

const toRow = (key: string, s: Stored): Row => ({
  key,
  name: s.name,
  parent: s.parent,
  root: s.root,
  questions: s.questions,
  regionalQuestions: s.regionalQuestions,
  brands: s.brands,
  aiCount: s.aiCount,
  agree: s.agree,
  leaderRate: s.leaderRate,
  secondRate: s.secondRate,
  index: indexOf(s.leaderRate),
  tier: tierOf(s.leaderRate),
  lowData: isLowData(s),
  week: s.week ?? null,
  regions: s.regions ?? 0,
  change: s.prevWeek && typeof s.prevRate === "number" ? timesInTen(s.leaderRate) - timesInTen(s.prevRate) : null,
  prevWeek: s.prevWeek ?? null,
});

/** 목록 전체의 측정 주: 저장된 업종 중 가장 최근 주 */
export function latestWeek(rows: Row[]): string | null {
  return rows.reduce<string | null>((w, r) => (r.week && (!w || r.week > w) ? r.week : w), null);
}

export function getRows(): { rows: Row[]; updatedAt: string | null } {
  if (isSampleMode()) {
    const rows: Row[] = [];
    for (const c of sample.categories.filter((c) => c.level > 1)) {
      const { matrix } = sample.bundle(c.key);
      const m = metricsFromMatrix(matrix.surfaces, matrix.rows);
      const parent = sample.categories.find((p) => p.key === c.parent_key)?.name_ko ?? "";
      if (m)
        rows.push(
          toRow(c.key, {
            ...m,
            name: c.name_ko,
            parent,
            root: parent,
            questions: c.questions,
            regionalQuestions: 0,
            brands: c.brands,
            week: "2026-12-13",
            regions: 4,
            // 샘플: 지난주 값도 그럴듯하게
            prevRate: Math.max(0, m.leaderRate + ((c.key.length % 5) - 2) * 0.1),
            prevWeek: "2026-12-06",
            computedAt: "",
          }),
        );
    }
    return { rows, updatedAt: null };
  }
  const f = metricsFile as { updatedAt: string; categories: Record<string, Stored> };
  return {
    rows: Object.entries(f.categories).map(([k, s]) => toRow(k, s)),
    updatedAt: f.updatedAt || null,
  };
}
