import "server-only";

import metricsFile from "../data/metrics.json";
import { isSampleMode } from "./genrank";
import * as sample from "./sample-data";
import { indexOf, isLowData, metricsFromMatrix, tierOf, type Tier } from "./opportunity";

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
});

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
