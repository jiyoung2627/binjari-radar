import { getRows } from "@/lib/data";
import Explorer from "./components/Explorer";

export default function Home() {
  const { rows, updatedAt } = getRows();

  return (
    <>
      <section className="hero">
        <h1>
          창업 아이템, <em>AI 추천 속 빈자리</em>부터 찾아보세요
        </h1>
        <p className="lead">
          요즘 손님들은 &ldquo;근처 미용실 추천해 줘&rdquo;를 AI에게 물어봅니다. 업종마다 AI 답변에 1위 브랜드가 얼마나
          자주 등장하는지 보면, 아직 확실한 강자가 없는 업종이 보여요.
        </p>
        <div className="steps" aria-label="이용 방법">
          <div className="step">
            <b><span className="num">1</span>업종 둘러보기</b>
            빈자리 지수가 높을수록 AI 답변에서 1위 브랜드가 드물게 나와요.
          </div>
          <div className="step">
            <b><span className="num">2</span>AI별로 비교하기</b>
            업종을 누르면 AI마다 어떤 브랜드를 가장 많이 언급했는지 보여줘요.
          </div>
          <div className="step">
            <b><span className="num">3</span>근거와 한계 읽기</b>
            숫자를 어떻게 계산했는지, 어디까지 믿어도 되는지 함께 알려드려요.
          </div>
        </div>
      </section>

      {rows.length === 0 ? (
        <div className="notice" style={{ marginTop: 24 }}>
          업종 지표를 계산하고 있어요. 매일 아침 자동으로 채워지니 잠시 뒤에 다시 와 주세요.
        </div>
      ) : (
        <Explorer rows={rows} updatedAt={updatedAt} />
      )}
    </>
  );
}
