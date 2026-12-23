/** 업종을 누른 뒤 창 내용이 오기 전까지: 바로 창을 띄우고 '불러오는 중'을 보여 준다 */
export default function Loading() {
  return (
    <div className="sheet-loading" role="status" aria-live="polite">
      <div className="sheet-loading-box">
        <span className="sheet-loading-seats" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        업종 정보를 불러오는 중이에요…
      </div>
    </div>
  );
}
