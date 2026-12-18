/**
 * 첫 화면 배경: 아주 옅은 좌석 칸들이 천천히 켜졌다 꺼진다 (AI 추천 자리가 찼다 비는 느낌).
 * 글자 뒤에 깔리고 눌리지 않으며, 움직임 줄이기 설정이면 멈춘다.
 */
const COLS = 36;
const ROWS = 11;

export default function HeroBackdrop() {
  return (
    <div className="backdrop" aria-hidden>
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        // 겹치지 않는 간단한 규칙으로 일부 칸만 켜지게 (매번 같은 무늬)
        const lit = (i * 37) % 11 === 0 || (i * 53) % 17 === 0;
        const delay = ((i * 97) % 36) / 10; // 0~3.6초
        return <i key={i} className={lit ? "lit" : undefined} style={lit ? { animationDelay: `${delay}s` } : undefined} />;
      })}
    </div>
  );
}
