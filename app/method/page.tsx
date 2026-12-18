import Link from "next/link";
import { MIN_BRANDS, MIN_QUESTIONS } from "@/lib/opportunity";

export const metadata = { title: "계산 방법 — 빈자리 레이더" };

export default function Method() {
  return (
    <article className="prose">
      <h1>계산 방법과 한계</h1>
      <p>
        빈자리 레이더는 GenRank.com이 공개한 데이터를 바탕으로, 이 서비스가 직접 두 가지 값을 계산해요. 두 값 모두
        GenRank.com의 공식 지표가 아니에요. 계산에 쓴 코드도 GitHub에 공개되어 있어요.
      </p>

      <h2>1. 빈자리 지수 (0~100)</h2>
      <p>업종마다 GenRank.com 순위 상위 3개 브랜드의 점수(s1 ≥ s2 ≥ s3)를 가져와서 이렇게 계산해요.</p>
      <code className="formula">{`1위 비중 = s1 ÷ (s1 + s2 + s3)          → 1/3 ~ 1
쏠림도   = (1위 비중 − 1/3) ÷ (2/3)      → 0 ~ 1
빈자리 지수 = 100 × (1 − 쏠림도)`}</code>
      <ul>
        <li><b>70 이상</b>: 빈자리 많음 — 상위 브랜드들의 점수가 비슷해요.</li>
        <li><b>40~69</b>: 경쟁 중</li>
        <li><b>40 미만</b>: 강자 있음 — 1위 점수가 크게 앞서요.</li>
      </ul>

      <h2>왜 이렇게 계산하나요?</h2>
      <p>
        GenRank.com 점수는 상한이 없어서, 같은 업종·같은 주 안에서만 비교해야 해요. 그래서 점수를 업종끼리 직접
        비교하지 않고, <b>각 업종 안에서 비율</b>을 먼저 만든 다음 그 비율만 견줘요. 점수가 6·3·1이든 600·300·100이든
        빈자리 지수는 같아요.
      </p>

      <h2>2. AI 합의 판단</h2>
      <p>
        업종 상세 페이지에서는 GenRank.com이 제공하는 AI별 언급 횟수(최근 4주)를 써요. 각 AI가 가장 자주 언급한
        브랜드(언급 횟수 ÷ 질문 횟수가 가장 높은 브랜드)가 GenRank.com 종합 1위와 같은지 세요.
      </p>
      <ul>
        <li>GenRank.com 지수에 반영되는 AI만 세고, &lsquo;참고용&rsquo; AI는 표에만 보여줘요.</li>
        <li>어떤 브랜드도 언급하지 않은 AI는 판단에서 빼요.</li>
        <li>동률이면 그 브랜드들을 모두 1위로 봐요.</li>
      </ul>

      <h2>3. 데이터가 적은 업종은 빼요</h2>
      <p>
        질문이 {MIN_QUESTIONS}개 미만이거나 언급된 브랜드가 {MIN_BRANDS}개 미만인 업종은 숫자가 크게 흔들려서 계산하지
        않아요. 빠진 업종은 목록 아래에서 이유와 함께 볼 수 있어요.
      </p>

      <h2>4. 한계</h2>
      <ul>
        <li>&ldquo;AI 추천에서의 빈자리&rdquo;일 뿐, 실제 매출이나 시장 점유율을 뜻하지 않아요.</li>
        <li>상위 3개 브랜드만 보기 때문에 4위 아래의 분포는 반영되지 않아요.</li>
        <li>AI 답변은 주마다 바뀔 수 있어요. 데이터는 최대 6시간마다 새로 불러와요.</li>
        <li>이 서비스는 특정 브랜드를 추천하거나 평가하지 않으며, GenRank.com도 이 서비스나 특정 브랜드를 보증하지 않아요.</li>
      </ul>

      <h2>데이터 출처</h2>
      <p>
        출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com</a> (한국어
        지수, GenRank.com API v2). 데이터는 API로만 가져오며, 사이트 화면을 긁어오지 않아요.
      </p>
      <p><Link href="/">← 업종 목록으로</Link></p>
    </article>
  );
}
