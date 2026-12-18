/** 좌석 칸 범례: 찬 칸 = 1등 브랜드가 추천된 횟수, 빈칸 = 다른 브랜드에 남은 기회 */
export default function SeatKey() {
  return (
    <span className="seat-key">
      <span className="k">
        <i className="seat-mini on" aria-hidden />
        1등 브랜드가 추천됨
      </span>
      <span className="k">
        <i className="seat-mini" aria-hidden />
        다른 브랜드에 남은 기회
      </span>
    </span>
  );
}
