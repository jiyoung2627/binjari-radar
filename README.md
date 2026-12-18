# 빈자리 레이더

**AI 추천 속에서 아직 확실한 1등이 없는 업종을 찾아주는 예비 창업자용 웹 서비스**

출처: [GenRank.com](https://www.genrank.com/ko-kr)

## 왜 만들었나

요즘 사람들은 "근처 ○○ 추천해 줘"를 AI에게 묻습니다. 창업을 준비하는 사람에게는
"이 업종은 AI들이 이미 같은 1등을 꼽는가, 아직 빈자리가 있는가?"가 새로운 판단 기준이 됩니다.
빈자리 레이더는 GenRank.com 데이터로 이 질문에 답합니다.

## 기능

- **업종 목록**: 창업 관련 세부 업종(미용실, 치과, 헬스장 등)을 *빈자리 지수*로 정렬·검색·분야별 필터, "데이터 적음" 표시
- **업종 상세**: 1위·2위 브랜드 평균 언급률, AI별로 가장 많이 언급한 브랜드, 브랜드 × AI 언급률 표, GenRank.com 순위 상위 10
- **계산 방법 페이지**: 공식, 기준, 한계를 모두 공개

## 계산 방법 (요약)

- `AI별 언급률 = 1위 브랜드 언급 횟수 ÷ 질문 횟수 (최근 4주)`, `1위 언급률 = 지수 반영 AI들의 평균`
- `빈자리 지수 = 100 × (1 − 1위 언급률)` → AI 답변 100번 중 1위 브랜드가 나오지 않는 횟수
- 1위 언급률 50% 이상 "강자 있음", 25~50% "경쟁 중", 25% 미만 "빈자리 많음"
- GenRank.com 점수는 같은 카테고리·같은 주 안에서만 비교한다는 원칙에 따라, **업종끼리는 점수가 아닌 언급률(0~100%)만 비교**합니다.
- AI 한 곳당 질문 16번 미만이면 "데이터 적음"으로 표시합니다.
- 빈자리 지수와 AI 1위 일치는 **이 서비스가 계산한 값이며 GenRank.com의 공식 지표가 아닙니다.**

코드: `lib/opportunity.ts` (테스트: `lib/opportunity.test.ts`)

## 구조

```
GitHub Actions (매일 아침, 일요일 제외)
  └ scripts/compute-metrics.mts : 요청 한도 안에서 업종별 지표를 이어서 계산
      └ data/metrics.json        : 계산값만 저장 (브랜드 이름·점수·순위는 저장하지 않음)
          └ Vercel 자동 배포 → 목록 화면은 API를 쓰지 않음
업종 상세 화면 : 방문 시 API 호출, 6시간 캐시 (서버에서만 호출)
```

## 사용한 GenRank.com API (v2, language=ko)

| 엔드포인트 | 용도 |
|---|---|
| `GET /categories` | 업종 목록·질문 수·브랜드 수 |
| `GET /categories/{key}` | 업종 이름·상위 분류 |
| `GET /categories/{key}/matrix` | AI별 브랜드 언급 횟수 (최근 4주) |
| `GET /categories/{key}/rankings` | 순위 상위 10, 지난주 대비 |

- 모든 호출은 **서버에서만** 합니다 (`lib/genrank.ts`는 `server-only`). API 키는 브라우저에 전달되지 않습니다.
- 자동 계산은 분당·일일 한도를 지키며(429 응답 시 대기, 일일 한도 소진 시 중단 후 다음 날 이어서) 실행됩니다.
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
자동 계산(GitHub Actions): 저장소 Settings → Secrets and variables → Actions에 `GENRANK_API_KEY`를 추가합니다.

## 사용한 도구와 출처

- 데이터: GenRank.com API (출처: GenRank.com)
- 프레임워크: Next.js 16, React 19 (MIT)
- 글꼴: Pretendard (SIL Open Font License)
- **AI 도구**: 기획 정리, 코드 작성, 화면 디자인에 Claude(Anthropic)를 사용했습니다. 아이디어 선택, 계산 기준 결정, 검토와 배포는 제작자가 했습니다.

## 고지

GenRank.com은 이 서비스나 특정 브랜드를 보증하지 않으며, 이 서비스도 특정 브랜드를 추천하거나 평가하지 않습니다.
"AI 추천에서의 빈자리"는 실제 매출이나 시장 점유율을 뜻하지 않습니다.
