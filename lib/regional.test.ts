import { describe, expect, it } from "vitest";
import { compareToNational, regionalMetrics } from "./regional";

const models = [
  { model_id: "a", weight: 0.5 },
  { model_id: "b", weight: 0.5 },
  { model_id: "x", weight: 0 }, // 지수에 안 들어가는 AI는 빼고 계산
];
const entities = [
  { id: "s1", name: "가게1" },
  { id: "s2", name: "가게2" },
];

describe("regionalMetrics", () => {
  it("AI마다 언급 비율을 구해 평균 내고, 가장 많이 추천된 가게를 1등으로 본다", () => {
    const m = regionalMetrics(
      models,
      [
        { entity_id: "s1", model_id: "a", trials: 4, mentions: 4 },
        { entity_id: "s1", model_id: "b", trials: 4, mentions: 2 },
        { entity_id: "s2", model_id: "a", trials: 4, mentions: 1 },
        { entity_id: "s2", model_id: "x", trials: 4, mentions: 4 },
      ],
      entities,
    )!;
    expect(m.leaderName).toBe("가게1");
    expect(m.leaderRate).toBeCloseTo(0.75);
    expect(m.secondRate).toBeCloseTo(0.125);
    expect(m.aiCount).toBe(2);
    expect(m.tier).toBe("locked");
    expect(m.lowData).toBe(true); // AI 2곳뿐
    expect(m.top.map((t) => t.name)).toEqual(["가게1", "가게2"]);
  });

  it("결과가 없으면 null", () => {
    expect(regionalMetrics(models, [], entities)).toBeNull();
  });
});

describe("compareToNational", () => {
  it("10번 기준 횟수로 비교한다", () => {
    expect(compareToNational("부산", 0.5, 0.3)).toContain("더 몰려");
    expect(compareToNational("부산", 0.1, 0.3)).toContain("덜 몰려");
    expect(compareToNational("부산", 0.31, 0.29)).toContain("비슷");
  });
});
