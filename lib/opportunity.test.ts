import { describe, expect, it } from "vitest";
import {
  consensusOf,
  eligibleCategories,
  indexOf,
  isLowData,
  metricsFromMatrix,
  tierOf,
  timesInTen,
  type CategoryLite,
} from "./opportunity";

const surfaces = [
  { model_id: "m1", name: "AI1", role: "scored" as const, weight: 1 },
  { model_id: "m2", name: "AI2", role: "scored" as const, weight: 1 },
  { model_id: "m3", name: "AI3", role: "observed" as const, weight: 0 },
];
const row = (name: string, rank: number, m1: number, m2: number, m3: number, trials = 20) => ({
  id: name,
  name,
  rank,
  cells: [
    { model_id: "m1", trials, mentions: m1 },
    { model_id: "m2", trials, mentions: m2 },
    { model_id: "m3", trials, mentions: m3 },
  ],
});

describe("metricsFromMatrix", () => {
  it("1위 언급률은 지수 반영(scored) AI만 평균낸다", () => {
    const m = metricsFromMatrix(surfaces, [row("A", 1, 16, 4, 20), row("B", 2, 6, 14, 0)])!;
    expect(m.aiCount).toBe(2);
    expect(m.leaderRate).toBeCloseTo((0.8 + 0.2) / 2);
    expect(m.secondRate).toBeCloseTo((0.3 + 0.7) / 2);
    expect(m.agree).toBe(1); // AI1만 A를 가장 많이 언급
  });

  it("순서가 섞여 와도 rank 1을 1위로 본다", () => {
    const m = metricsFromMatrix(surfaces, [row("B", 2, 0, 0, 0), row("A", 1, 10, 10, 0)])!;
    expect(m.leaderRate).toBeCloseTo(0.5);
  });

  it("질문 기록이 없는 AI는 빼고, 하나도 없으면 null", () => {
    const empty = row("A", 1, 0, 0, 0, 0);
    expect(metricsFromMatrix(surfaces, [empty])).toBeNull();
  });

  it("질문 횟수가 적으면 데이터 적음", () => {
    const m = metricsFromMatrix(surfaces, [row("A", 1, 1, 1, 0, 8)])!;
    expect(isLowData(m)).toBe(true);
  });
});

describe("tier / index", () => {
  it("단계는 '10번 중 횟수'와 정확히 맞는다 (0~2 / 3~4 / 5 이상)", () => {
    for (let n = 0; n <= 10; n++) {
      for (const r of [n / 10 - 0.049, n / 10, n / 10 + 0.049].filter((x) => x >= 0 && x <= 1)) {
        if (timesInTen(r) !== n) continue;
        expect(tierOf(r)).toBe(n <= 2 ? "open" : n <= 4 ? "contested" : "locked");
      }
    }
  });
  it("언급률 기준으로 단계를 나눈다", () => {
    expect(tierOf(0.1)).toBe("open");
    expect(tierOf(0.3)).toBe("contested");
    expect(tierOf(0.6)).toBe("locked");
  });
  it("빈자리 지수 = 100 × (1 − 1위 언급률)", () => {
    expect(indexOf(0.2)).toBe(80);
    expect(indexOf(1.5)).toBe(0);
  });
});

describe("consensusOf", () => {
  it("언급이 0인 AI는 판단에서 뺀다", () => {
    const c = consensusOf(surfaces, [row("A", 1, 8, 0, 9), row("B", 2, 3, 0, 1)]);
    expect(c.aiCount).toBe(1);
    expect(c.agreeCount).toBe(1);
  });
});

describe("eligibleCategories", () => {
  const cats: CategoryLite[] = [
    { key: "svc", name_ko: "서비스", level: 1, parent_key: null, questions: 900, brands: 9000 },
    { key: "beauty", name_ko: "뷰티 및 미용 서비스", level: 2, parent_key: "svc", questions: 59, brands: 2000 },
    { key: "hair", name_ko: "미용실", level: 3, parent_key: "beauty", questions: 8, regional_questions: 73, brands: 450 },
    { key: "tiny", name_ko: "작은 업종", level: 3, parent_key: "beauty", questions: 1, brands: 50 },
    { key: "ppl", name_ko: "인물", level: 1, parent_key: null, questions: 100, brands: 100 },
    { key: "pop", name_ko: "팝 아티스트", level: 2, parent_key: "ppl", questions: 5, brands: 80 },
  ];
  it("창업 관련 분야의 가장 아래 업종만 고른다", () => {
    const e = eligibleCategories(cats);
    expect(e.map((x) => x.key)).toEqual(["hair"]);
    expect(e[0]).toMatchObject({ parent: "뷰티 및 미용 서비스", root: "서비스", regionalQuestions: 73 });
  });
});

import { changeText } from "./opportunity";
describe("changeText", () => {
  it("지난주 대비 변화를 말로", () => {
    expect(changeText(null)).toBe("");
    expect(changeText(0)).toBe("지난주와 같아요");
    expect(changeText(2)).toBe("지난주보다 1등 2번 늘었어요");
    expect(changeText(-1)).toBe("지난주보다 1등 1번 줄었어요");
  });
});
