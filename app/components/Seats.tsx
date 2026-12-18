/**
 * 좌석 10칸: AI에게 10번 물었을 때 1위 브랜드가 "차지한" 자리.
 * 채워진 칸 = 1위 브랜드가 나온 횟수, 빈칸 = 빈자리.
 * 미세먼지 지수처럼 앞자리(적게 차지)는 파랑, 가운데는 노랑, 뒷자리(많이 차지)는 빨강으로 칠한다.
 */
export const SEAT_COLORS = [
  "#86d6bb", "#9fdfc9", // 1~2칸: 빈자리 많음 (파스텔 민트)
  "#f8de86", "#f6d46e", "#f3c95c", // 3~5칸: 경쟁 중 (파스텔 노랑)
  "#f5b08a", "#f4a48a", "#f2988c", "#ef8c8a", "#ec8086", // 6칸 이상: 강자 있음 (파스텔 빨강)
];

import { tierOf, timesInTen } from "../../lib/opportunity";

/** 자리 순서 색을 쓰되, 단계(빈자리 많음/경쟁 중/강자 있음)와 색이 어긋나지 않게 마지막 칸을 맞춘다 */
function colorsFor(rate: number, filled: number): string[] {
  const c = SEAT_COLORS.slice(0, filled);
  if (!filled) return c;
  const tier = tierOf(rate);
  const last = filled - 1;
  if (tier === "locked" && last < 5) c[last] = SEAT_COLORS[5]; // 강자 있음이면 빨간 칸이 꼭 하나는 보이게
  if (tier === "contested" && last < 2) c[last] = SEAT_COLORS[2]; // 경쟁 중이면 노란 칸이 꼭 하나는 보이게
  if (tier === "open") for (let i = 2; i < filled; i++) c[i] = SEAT_COLORS[1]; // 빈자리 많음이면 노랑·빨강이 섞이지 않게
  return c;
}

export default function Seats({ rate, size = "md", label }: { rate: number; size?: "sm" | "md" | "lg"; label?: string }) {
  const filled = timesInTen(rate);
  const colors = colorsFor(rate, filled);
  return (
    <span className={`seats seats-${size}`} role="img" aria-label={label ?? `AI 답변 10번 중 1위 브랜드 약 ${filled}번`}>
      {SEAT_COLORS.map((_, i) => (
        <span
          key={i}
          className={i < filled ? "seat on" : "seat"}
          style={i < filled ? ({ background: colors[i], "--i": i } as React.CSSProperties) : undefined}
        />
      ))}
    </span>
  );
}
