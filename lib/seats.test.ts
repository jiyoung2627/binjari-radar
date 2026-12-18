import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Seats, { SEAT_COLORS } from "../app/components/Seats";

const colorsOf = (rate: number) => [...renderToStaticMarkup(createElement(Seats, { rate })).matchAll(/background:(#[0-9a-f]{6})/g)].map((m) => m[1]);
const RED = SEAT_COLORS.slice(5), YELLOW = SEAT_COLORS.slice(2, 5), FIRST = SEAT_COLORS.slice(0, 2);

describe("좌석 색이 단계와 맞는지", () => {
  it("강자 있음(50% 이상)이면 빨간 칸이 하나는 있다", () => {
    for (const r of [0.5, 0.52, 0.54, 0.7, 1]) expect(colorsOf(r).some((c) => RED.includes(c))).toBe(true);
  });
  it("경쟁 중이면 빨간 칸이 없고 노란 칸이 있다", () => {
    for (const r of [0.25, 0.3, 0.44, 0.49]) {
      const c = colorsOf(r);
      expect(c.some((x) => RED.includes(x))).toBe(false);
      expect(c.some((x) => YELLOW.includes(x))).toBe(true);
    }
  });
  it("빈자리 많음이면 첫 색만 쓴다", () => {
    for (const r of [0, 0.05, 0.15, 0.24]) expect(colorsOf(r).every((x) => FIRST.includes(x))).toBe(true);
  });
});
