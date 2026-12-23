import { describe, expect, it } from "vitest";
import { josa } from "./josa";

describe("josa", () => {
  it("받침에 맞춰 고른다", () => {
    expect(josa("헬스장", "을/를")).toBe("헬스장을");
    expect(josa("카페 및 베이커리", "을/를")).toBe("카페 및 베이커리를");
    expect(josa("‘투썸’", "은/는")).toBe("‘투썸’은");
    expect(josa("‘컴포즈커피’", "은/는")).toBe("‘컴포즈커피’는");
    expect(josa("서울", "으로/로")).toBe("서울로");
    expect(josa("1번", "으로/로")).toBe("1번으로");
  });
  it("영문·숫자도 대강 맞춘다", () => {
    expect(josa("GS25", "이/가")).toBe("GS25가");
    expect(josa("CU", "이/가")).toBe("CU가");
    expect(josa("BBQ", "이/가")).toBe("BBQ가");
  });
});
