import Link from "next/link";
import Seats from "../components/Seats";
import { ALLOWED_ROOTS, CONTESTED_AT, LOCKED_AT, MIN_BRANDS, MIN_QUESTIONS, MIN_TRIALS } from "@/lib/opportunity";

export const metadata = { title: "계산 방법 — 빈자리 레이더" };

const p = (x: number) => `${Math.round(x * 100)}%`;

export default function Method() {
  return (
    <article className="prose">
      <h1>계산 방법과 한계</h1>
      <p>
        빈자리 레이더는 GenRank.com이 공개한 데이터를 바탕으로, 이 서비스가 직접 지표를 계산해요. 이 지표들은 GenRank.com의
        공식 지표가 아니에요. 계산 코드도 GitHub에 모두 공개되어 있어요.
      </p>

      <h2>1. 1위 언급률</h2>
      <p>
        업종마다 GenRank.com 순위 1위 브랜드가, 지수에 반영되는 AI 서비스들의 답변에 얼마나 자주 등장하는지 봐요.
      </p>
      <code className="formula">{`AI별 언급률 = 1위 브랜드 언급 횟수 ÷ 그 AI에게 한 질문 횟수   (최근 4주)
1위 언급률  = AI별 언급률의 단순 평균
빈자리 지수 = 100 × (1 − 1위 언급률)`}</code>
      <div className="seat-demo">
        <Seats rate={0.2} />
        <span>빈자리 지수 80: AI에게 10번 물으면 1위 브랜드가 2번 나와요. 8자리가 비어 있어요.</span>
      </div>
      <ul>
        <li><b>1위 언급률 {p(LOCKED_AT)} 이상</b>: 빨강, 강자 있음 — AI 답변 두 번 중 한 번 이상 1위가 나와요.</li>
        <li><b>{p(CONTESTED_AT)} 이상 {p(LOCKED_AT)} 미만</b>: 노랑, 경쟁 중</li>
        <li><b>{p(CONTESTED_AT)} 미만</b>: 파랑, 빈자리 많음 — 1위조차 AI 답변에 드물게 나와요.</li>
      </ul>

      <h2>왜 이렇게 계산하나요?</h2>
      <p>
        GenRank.com 점수는 상한이 없어서 같은 업종·같은 주 안에서만 비교해야 해요. 그래서 업종끼리 비교할 때는 점수를 쓰지
        않고, 0~100% 사이의 <b>언급률</b>만 써요. 언급률은 &ldquo;AI에게 물었을 때 실제로 이름이 나온 비율&rdquo;이라
        업종이 달라도 같은 뜻으로 읽을 수 있어요.
      </p>

      <h2>2. AI 1위 일치</h2>
      <p>
        각 AI가 가장 자주 언급한 브랜드가 GenRank.com 1위와 같은지 세요. 여러 AI가 같은 브랜드를 꼽을수록 그 업종의 1위는
        AI 추천에서 자리를 굳힌 거예요.
      </p>
      <ul>
        <li>GenRank.com 지수에 반영되는 AI만 세고, &lsquo;참고용&rsquo; AI는 표에만 보여줘요.</li>
        <li>어떤 브랜드도 언급하지 않은 AI는 판단에서 빼요. 동률이면 그 브랜드들을 모두 1위로 봐요.</li>
      </ul>

      <h2>3. 어떤 업종을 다루나요?</h2>
      <ul>
        <li>창업과 관련 있는 분야({ALLOWED_ROOTS.join(", ")})의 가장 구체적인 업종만 다뤄요.</li>
        <li>질문이 {MIN_QUESTIONS}개 미만이거나 언급된 브랜드가 {MIN_BRANDS}개 미만인 업종은 빼요.</li>
        <li>
          AI 한 곳당 질문 횟수가 {MIN_TRIALS}번 미만이면 <b>데이터 적음</b>으로 표시해요. 숫자가 크게 흔들릴 수 있으니
          참고만 해 주세요.
        </li>
      </ul>

      <h2>4. 데이터는 언제 바뀌나요?</h2>
      <p>
        업종 목록의 지표는 GitHub Actions가 매일 아침(일요일 제외) GenRank.com API 요청 한도 안에서 이어서 계산해 저장해요.
        업종 상세 페이지는 방문할 때 불러온 데이터를 최대 6시간 동안 보관해요. 그래서 목록과 상세의 숫자가 잠시 다를 수
        있어요.
      </p>

      <h2>5. 한계</h2>
      <ul>
        <li>&ldquo;AI 추천에서의 빈자리&rdquo;일 뿐, 실제 매출이나 시장 점유율을 뜻하지 않아요.</li>
        <li>전국 단위 질문 기준이에요. 동네마다 AI 추천은 다를 수 있어요.</li>
        <li>AI마다 같은 비중으로 평균을 냈어요. 실제 사용자 수는 AI마다 달라요.</li>
        <li>이 서비스는 특정 브랜드를 추천하거나 평가하지 않으며, GenRank.com도 이 서비스나 특정 브랜드를 보증하지 않아요.</li>
      </ul>

      <h2>데이터 출처</h2>
      <p>
        출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com</a> (한국어
        지수, GenRank.com API v2). 데이터는 API로만 가져오며, 사이트 화면을 긁어오지 않아요. 저장소에는 이 서비스가 계산한
        값만 저장하고, 브랜드 순위나 GenRank.com 점수는 저장하지 않아요.
      </p>
      <p><Link href="/">← 업종 목록으로</Link></p>
    </article>
  );
}
