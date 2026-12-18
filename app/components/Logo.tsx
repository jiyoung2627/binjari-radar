/** 로고 마크: 둥근 의자(빈자리) 위로 퍼지는 레이더 신호 */
export default function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect x="0" y="0" width="32" height="32" rx="9" fill="#2f7be0" />
      {/* 레이더 신호 */}
      <path d="M19.5 9.2a4.2 4.2 0 0 1 3.3 3.3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M19.5 5.2a8.2 8.2 0 0 1 7.3 7.3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.6" />
      {/* 의자: 등받이 + 좌석 + 다리 */}
      <rect x="7" y="10" width="5" height="12" rx="2.5" fill="#fff" />
      <rect x="7" y="17.5" width="14" height="5" rx="2.5" fill="#fff" />
      <rect x="8.5" y="21" width="2.6" height="6" rx="1.3" fill="#fff" />
      <rect x="17" y="21" width="2.6" height="6" rx="1.3" fill="#fff" />
    </svg>
  );
}
