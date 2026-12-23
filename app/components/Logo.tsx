/** 로고 마크: 좌석 세 칸 중 한 칸만 찬 모습 (= 빈자리) */
export default function Logo({ size = 15 }: { size?: number }) {
  const gap = Math.round(size * 0.3);
  const w = size * 3 + gap * 2;
  const r = size * 0.32;
  return (
    <svg width={w} height={size} viewBox={`0 0 ${w} ${size}`} aria-hidden focusable="false">
      <rect className="logo-seat" x="0" y="0" width={size} height={size} rx={r} fill="#3fb893" />
      <rect className="logo-seat" x={size + gap} y="0" width={size} height={size} rx={r} fill="#d2efe4" />
      <rect className="logo-seat" x={(size + gap) * 2} y="0" width={size} height={size} rx={r} fill="#d2efe4" />
    </svg>
  );
}
