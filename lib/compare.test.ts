import { describe, expect, it } from "vitest";
import { rankForStartup } from "./compare";

const row = (key: string, leaderRate: number, secondRate: number, agree: number, lowData = false) => ({
  key,
  name: key,
  leaderRate,
  secondRate,
  agree,
  aiCount: 6,
  lowData,
});

describe("rankForStartup", () => {
  it("1등 쏠림이 적은 업종이 먼저", () => {
    const r = rankForStartup([row("a", 0.5, 0.2, 5), row("b", 0.1, 0.1, 2), row("c", 0.3, 0.2, 3)]);
    expect(r.map((x) => x.row.key)).toEqual(["b", "c", "a"]);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3]);
    expect(r[0].reasons[0]).toContain("가장 적어요");
  });
  it("쏠림이 같으면 AI 의견이 갈리는 쪽이 먼저", () => {
    const r = rankForStartup([row("a", 0.1, 0.1, 5), row("b", 0.1, 0.1, 2)]);
    expect(r.map((x) => x.row.key)).toEqual(["b", "a"]);
    expect(r[0].reasons.join()).toContain("갈려요");
  });
  it("모두 같으면 공동 순위", () => {
    const r = rankForStartup([row("a", 0.1, 0.1, 3), row("b", 0.1, 0.1, 3)]);
    expect(r.map((x) => x.rank)).toEqual([1, 1]);
  });
  it("데이터가 적으면 알려 준다", () => {
    const r = rankForStartup([row("a", 0.1, 0.1, 3, true), row("b", 0.5, 0.1, 3)]);
    expect(r[0].reasons.join()).toContain("데이터가 적어서");
  });
});
