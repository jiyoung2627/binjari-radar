import { friendlyError, getCategories } from "@/lib/genrank";
import { isExcluded, scoreCategory, type CategoryResult, type Excluded } from "@/lib/opportunity";
import Explorer from "./components/Explorer";

export const revalidate = 21600; // 6시간마다 새 데이터

export default async function Home() {
  let results: CategoryResult[] = [];
  let excluded: Excluded[] = [];
  let parents: { key: string; name: string }[] = [];
  let error: string | null = null;

  try {
    const cats = await getCategories();
    parents = cats.filter((c) => c.level === 1).map((c) => ({ key: c.key, name: c.name_ko }));
    // 상위 분류(level 1)는 하위 업종을 합친 묶음이라 계산 대상에서 뺀다
    for (const c of cats.filter((c) => c.level > 1)) {
      const r = scoreCategory(c);
      if (isExcluded(r)) excluded.push(r);
      else results.push(r);
    }
  } catch (e) {
    error = friendlyError(e);
  }

  return (
    <>
      <section className="hero">
        <h1>
          창업 아이템, <em>AI 추천 속 빈자리</em>부터 찾아보세요
        </h1>
        <p className="lead">
          요즘 손님들은 &ldquo;근처 맛집 추천해 줘&rdquo;를 AI에게 물어봅니다. 업종마다 AI들이 매번 같은 1등을 꼽는지,
          아니면 아직 뚜렷한 강자가 없는지 한눈에 비교해 보세요.
        </p>
        <div className="steps">
          <div className="step">
            <b><span className="num">1</span>업종 둘러보기</b>
            빈자리 지수가 높을수록 AI 추천에서 1위 쏠림이 약해요.
          </div>
          <div className="step">
            <b><span className="num">2</span>AI별 1위 확인</b>
            업종을 누르면 AI마다 어떤 브랜드를 가장 많이 언급했는지 보여줘요.
          </div>
          <div className="step">
            <b><span className="num">3</span>근거와 한계 읽기</b>
            숫자를 어떻게 계산했는지, 어디까지 믿어도 되는지 함께 알려드려요.
          </div>
        </div>
      </section>

      {error ? (
        <div className="error">{error}</div>
      ) : (
        <Explorer results={results} parents={parents} excluded={excluded} />
      )}
    </>
  );
}
