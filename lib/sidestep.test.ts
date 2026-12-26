import { describe, expect, it } from "vitest";
import { sidesteps, type SideItem } from "./sidestep";

const it_ = (key: string, parent: string, leaderRate: number, lowData = false): SideItem => ({ key, name: key, parent, leaderRate, lowData });

describe("sidesteps", () => {
  const items = [
    it_("과외", "교육", 0.8),
    it_("음악학원", "교육", 0.08),
    it_("미술학원", "교육", 0.2),
    it_("수학학원", "교육", 0.78), // 10번 기준으로 같은 8번 → 제외
    it_("코딩", "교육", 0.05, true), // 데이터 적음 → 제외
    it_("세차", "자동차", 0.05), // 다른 분야 → 제외
  ];

  it("같은 분야에서 쏠림이 1번 이상 적은 곳을 적은 순으로", () => {
    expect(sidesteps(items, items[0]).map((x) => x.key)).toEqual(["음악학원", "미술학원"]);
  });

  it("이미 가장 비어 있으면 빈 배열", () => {
    expect(sidesteps(items, items[1])).toEqual([]);
  });
});
