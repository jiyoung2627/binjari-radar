import { describe, expect, it } from "vitest";
import { weekLabel } from "./week";

describe("weekLabel", () => {
  it("에디션 날짜를 'M월 D일 주'로 바꾼다", () => {
    expect(weekLabel("2026-12-13")).toBe("12월 13일 주");
    expect(weekLabel("2027-01-03")).toBe("1월 3일 주");
  });
  it("값이 없으면 빈 문자열", () => {
    expect(weekLabel(null)).toBe("");
    expect(weekLabel(undefined)).toBe("");
  });
});
