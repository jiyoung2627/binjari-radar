/**
 * 좌석 10칸: AI에게 10번 물었을 때 1위 브랜드가 "차지한" 자리.
 * 채워진 칸 = 1위 브랜드가 나온 횟수, 빈칸 = 빈자리.
 */
export default function Seats({ rate, size = "md", label }: { rate: number; size?: "sm" | "md" | "lg"; label?: string }) {
  const filled = Math.max(0, Math.min(10, Math.round(rate * 10)));
  return (
    <span
      className={`seats seats-${size}`}
      role="img"
      aria-label={label ?? `AI 답변 10번 중 1위 브랜드 약 ${filled}번`}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={i < filled ? "seat on" : "seat"} />
      ))}
    </span>
  );
}
