# 빈자리 레이더

**AI 추천 속에서 아직 확실한 1등이 없는 업종을 찾아주는 예비 창업자용 웹 서비스**

출처: [GenRank.com](https://www.genrank.com/ko-kr)

## 왜 만들었나

요즘 사람들은 "근처 ○○ 추천해 줘"를 AI에게 묻습니다. 창업을 준비하는 사람에게는
"이 업종은 AI들이 이미 같은 1등을 꼽는가, 아직 빈자리가 있는가?"가 새로운 판단 기준이 됩니다.
빈자리 레이더는 GenRank.com 데이터로 이 질문에 답합니다.

## 기능

- **업종 목록**: 업종별 *빈자리 지수*(0~100)로 정렬·검색·분야별 필터
- **업종 상세**: 빈자리 지수, AI별로 가장 많이 언급한 브랜드, 브랜드 × AI 언급률 표, GenRank.com 순위 상위 10
- **계산 방법 페이지**: 공식, 기준, 한계를 모두 공개

## 계산 방법 (요약)

- `빈자리 지수 = 100 × (1 − 쏠림도)`, `쏠림도 = (1위 비중 − 1/3) ÷ (2/3)`, `1위 비중 = s1 ÷ (s1+s2+s3)`
- GenRank.com 점수는 같은 카테고리·같은 주 안에서만 비교한다는 원칙에 따라, **카테고리 안에서 비율을 만든 뒤** 그 비율만 비교합니다.
- 질문 10개 미만 또는 브랜드 5개 미만 업종은 제외합니다.
- 빈자리 지수와 AI 합의 판단은 **이 서비스가 계산한 값이며 GenRank.com의 공식 지표가 아닙니다.**

자세한 내용: `/method` 페이지, 코드: `lib/opportunity.ts` (테스트: `lib/opportunity.test.ts`)

## 사용한 GenRank.com API (v2, language=ko)

| 엔드포인트 | 용도 |
|---|---|
| `GET /categories` | 업종 목록·상위 3개 브랜드 점수 (요청 1번으로 전체) |
| `GET /categories/{key}` | 업종 이름·상위 분류 |
| `GET /categories/{key}/rankings` | 순위 상위 10, 지난주 대비 |
| `GET /categories/{key}/matrix` | AI별 브랜드 언급 횟수 (최근 4주) |

- 모든 호출은 **서버에서만** 합니다 (`lib/genrank.ts`, `server-only`). API 키는 브라우저에 전달되지 않습니다.
- 응답은 6시간 캐시해 요청 한도를 아낍니다.
- 데이터는 API로만 가져오며 사이트 화면을 긁어오지 않습니다. 색인 전체를 다시 제공하지 않습니다.

## 실행 방법

```bash
npm install
cp .env.example .env.local   # GENRANK_API_KEY= 뒤에 본인 키 입력 (이 파일은 Git에 올라가지 않음)
npm run dev                  # http://localhost:3000
npm test                     # 계산 로직 테스트
```

키를 넣지 않으면 **샘플(가짜) 데이터 모드**로 동작하며 화면 상단에 표시됩니다.

배포(Vercel): 저장소를 연결하고 Environment Variables에 `GENRANK_API_KEY`를 추가합니다.

## 사용한 도구와 출처

- 데이터: GenRank.com API (출처: GenRank.com)
- 프레임워크: Next.js 16, React 19 (MIT)
- 글꼴: Pretendard (SIL Open Font License)
- **AI 도구**: 기획 정리, 코드 작성, 화면 디자인에 Claude(Anthropic)를 사용했습니다. 아이디어 선택, 계산 기준 결정, 검토와 배포는 제작자가 했습니다.

## 고지

GenRank.com은 이 서비스나 특정 브랜드를 보증하지 않으며, 이 서비스도 특정 브랜드를 추천하거나 평가하지 않습니다.
"AI 추천에서의 빈자리"는 실제 매출이나 시장 점유율을 뜻하지 않습니다.
