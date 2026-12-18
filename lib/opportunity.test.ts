import { describe, expect, it } from "vitest";
import { consensusOf, isExcluded, scoreCategory, type CategoryInput } from "./opportunity";

const base: CategoryInput = {
  key: "k",
  name_ko: "테스트",
  level: 2,
  parent_key: "p",
  questions: 20,
  brands: 10,
  leaders: [],
};
const L = (name: string, score: number) => ({ id: name, slug: name, name, score });

describe("scoreCategory", () => {
  it("세 브랜드 점수가 같으면 빈자리 지수 100", () => {
    const r = scoreCategory({ ...base, leaders: [L("a", 5), L("b", 5), L("c", 5)] });
    expect(isExcluded(r)).toBe(false);
    if (!isExcluded(r)) expect(r.index).toBe(100);
  });

  it("1위가 압도하면 지수가 낮다", () => {
    const r = scoreCategory({ ...base, leaders: [L("a", 98), L("b", 1), L("c", 1)] });
    if (!isExcluded(r)) {
      expect(r.index).toBeLessThan(10);
      expect(r.tier).toBe("locked");
    }
  });

  it("점수의 절대 크기와 상관없이 비율만 본다 (카테고리 간 점수 직접 비교 안 함)", () => {
    const a = scoreCategory({ ...base, leaders: [L("a", 6), L("b", 3), L("c", 1)] });
    const b = scoreCategory({ ...base, leaders: [L("a", 600), L("b", 300), L("c", 100)] });
    if (!isExcluded(a) && !isExcluded(b)) expect(a.index).toBe(b.index);
  });

  it("데이터가 적으면 제외", () => {
    expect(isExcluded(scoreCategory({ ...base, questions: 3, leaders: [L("a", 1), L("b", 1), L("c", 1)] }))).toBe(true);
    expect(isExcluded(scoreCategory({ ...base, brands: 2, leaders: [L("a", 1), L("b", 1), L("c", 1)] }))).toBe(true);
    expect(isExcluded(scoreCategory({ ...base, leaders: [L("a", 1), L("b", 1)] }))).toBe(true);
  });
});

describe("consensusOf", () => {
  const surfaces = [
    { model_id: "m1", name: "AI1", role: "scored" as const, weight: 1 },
    { model_id: "m2", name: "AI2", role: "scored" as const, weight: 1 },
    { model_id: "m3", name: "AI3", role: "observed" as const, weight: 0 },
  ];
  const rows = [
    { id: "a", name: "A", rank: 1, cells: [{ model_id: "m1", trials: 10, mentions: 8 }, { model_id: "m2", trials: 10, mentions: 2 }, { model_id: "m3", trials: 10, mentions: 9 }] },
    { id: "b", name: "B", rank: 2, cells: [{ model_id: "m1", trials: 10, mentions: 3 }, { model_id: "m2", trials: 10, mentions: 7 }, { model_id: "m3", trials: 10, mentions: 1 }] },
  ];

  it("scored AI만 세고, 1위와 같은지 판단한다", () => {
    const c = consensusOf(surfaces, rows);
    expect(c.aiCount).toBe(2);
    expect(c.agreeCount).toBe(1);
    expect(c.distinctTops).toBe(2);
  });

  it("언급이 0인 AI는 판단에서 뺀다", () => {
    const c = consensusOf(surfaces, rows.map((r) => ({ ...r, cells: r.cells.map((x) => (x.model_id === "m2" ? { ...x, mentions: 0 } : x)) })));
    expect(c.aiCount).toBe(1);
    expect(c.agreeCount).toBe(1);
  });
});
