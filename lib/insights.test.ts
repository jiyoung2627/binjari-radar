import { describe, expect, it } from "vitest";
import { computeInsights, type InsightRow } from "./insights";

const r = (name: string, parent: string, leaderRate: number, extra: Partial<InsightRow> = {}): InsightRow => ({
  key: name,
  name,
  parent,
  root: "서비스",
  leaderRate,
  secondRate: 0.05,
  agree: 3,
  aiCount: 6,
  lowData: false,
  change: null,
  ...extra,
});

describe("computeInsights", () => {
  it("같은 분야 안에서 빈자리 많음과 강자 있음을 짝지어 차이 큰 순으로", () => {
    const out = computeInsights([
      r("음악학원", "교육", 0.08),
      r("과외", "교육", 0.8),
      r("수학학원", "교육", 0.3),
      r("세차", "자동차", 0.1),
      r("딜러", "자동차", 0.55),
    ]);
    expect(out.pairs.map((p) => [p.parent, p.open.name, p.locked.name, p.gap])).toEqual([
      ["교육", "음악학원", "과외", 7],
      ["자동차", "세차", "딜러", 5],
    ]);
  });

  it("맨 위 분류 자체와 데이터 적은 업종은 빼고, 가게·서비스 업종을 먼저 본다", () => {
    const out = computeInsights([
      r("A", "서비스", 0.05),
      r("B", "서비스", 0.9),
      r("C", "교육", 0.05, { lowData: true }),
      r("D", "교육", 0.9),
      r("E", "제품군", 0.05, { root: "제품" }),
    ]);
    expect(out.pairs).toEqual([]);
    expect(out.base).toBe(3);
  });

  it("AI마다 1등이 다른 업종과 모두 같은 1등인 업종을 고른다", () => {
    const out = computeInsights([
      r("흩어짐", "x", 0.1, { agree: 1 }),
      r("둘", "x", 0.2, { agree: 2 }),
      r("셋", "x", 0.2, { agree: 3 }),
      r("만장일치", "x", 0.7, { agree: 6 }),
      r("만장일치지만 약함", "x", 0.3, { agree: 6 }),
    ]);
    expect(out.scattered.map((x) => x.name)).toEqual(["흩어짐", "둘"]);
    expect(out.unanimous.map((x) => x.name)).toEqual(["만장일치"]);
  });

  it("지난주보다 쏠림이 줄어든 업종만 많이 줄어든 순으로", () => {
    const out = computeInsights([
      r("a", "x", 0.2, { change: -1 }),
      r("b", "x", 0.2, { change: -3 }),
      r("c", "x", 0.2, { change: 2 }),
      r("d", "x", 0.2, { change: null }),
    ]);
    expect(out.easing.map((x) => x.name)).toEqual(["b", "a"]);
  });
});
