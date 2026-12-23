import { describe, expect, it } from "vitest";
import { matchScore, searchRows } from "./search";

const rows = [
  { name: "카페 및 베이커리", parent: "서비스" },
  { name: "헬스장", parent: "피트니스 및 트레이닝 서비스" },
  { name: "PT 스튜디오", parent: "피트니스 및 트레이닝 서비스" },
  { name: "꽃집", parent: "웨딩 및 이벤트 서비스" },
  { name: "외식 프랜차이즈", parent: "서비스" },
  { name: "네일샵", parent: "뷰티 및 미용 서비스" },
  { name: "네일 케어", parent: "뷰티 및 퍼스널케어" },
];

describe("업종 찾기", () => {
  it("흔히 쓰는 말로도 찾는다", () => {
    expect(searchRows(rows, "빵집")[0].name).toBe("카페 및 베이커리");
    expect(searchRows(rows, "치킨집")[0].name).toBe("외식 프랜차이즈");
    expect(searchRows(rows, "헬스")[0].name).toBe("헬스장");
  });
  it("띄어쓰기와 대소문자를 가리지 않는다", () => {
    expect(searchRows(rows, "pt스튜디오")[0].name).toBe("PT 스튜디오");
    expect(searchRows(rows, "카페및")[0].name).toBe("카페 및 베이커리");
  });
  it("이름이 정확히 같으면 맨 위", () => {
    expect(searchRows(rows, "네일샵")[0].name).toBe("네일샵");
  });
  it("분야 이름으로도 찾지만 순서는 뒤로", () => {
    expect(searchRows(rows, "피트니스").map((r) => r.name)).toContain("PT 스튜디오");
  });
  it("맞지 않으면 0", () => {
    expect(matchScore(rows[0], "자동차")).toBe(0);
  });
});
