/**
 * 좌석 10칸: AI에게 10번 물었을 때 1위 브랜드가 "차지한" 자리.
 * 채워진 칸 = 1위 브랜드가 나온 횟수, 빈칸 = 빈자리.
 * 미세먼지 지수처럼 앞자리(적게 차지)는 파랑, 가운데는 노랑, 뒷자리(많이 차지)는 빨강으로 칠한다.
 */
export const SEAT_COLORS = [
  "#7fb0ef", "#93bdf2", // 1~2칸: 빈자리 많음 (파스텔 파랑)
  "#f8de86", "#f6d46e", "#f3c95c", // 3~5칸: 경쟁 중 (파스텔 노랑)
  "#f5b08a", "#f4a48a", "#f2988c", "#ef8c8a", "#ec8086", // 6칸 이상: 강자 있음 (파스텔 빨강)
];

export default function Seats({ rate, size = "md", label }: { rate: number; size?: "sm" | "md" | "lg"; label?: string }) {
  const filled = Math.max(0, Math.min(10, Math.round(rate * 10)));
  return (
    <span className={`seats seats-${size}`} role="img" aria-label={label ?? `AI 답변 10번 중 1위 브랜드 약 ${filled}번`}>
      {SEAT_COLORS.map((c, i) => (
        <span key={i} className={i < filled ? "seat on" : "seat"} style={i < filled ? { background: c } : undefined} />
      ))}
    </span>
  );
}
