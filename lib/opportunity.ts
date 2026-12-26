/**
 * 빈자리 계산 (이 서비스가 직접 계산하는 값 — GenRank.com 공식 지표가 아님)
 *
 * 핵심 지표: "1위 언급률"
 *   GenRank.com 순위 1위 브랜드가, 지수에 반영되는 AI들의 답변에 평균 몇 %나 등장하는가.
 *   (언급률 = 언급 횟수 ÷ 질문 횟수, 최근 4주, AI마다 구한 뒤 단순 평균)
 *
 * 원칙
 * 1. GenRank.com 점수(score)는 같은 카테고리·같은 주 안에서만 비교한다.
 *    → 업종끼리 비교할 때는 점수를 쓰지 않고, 0~100% 비율인 언급률만 쓴다.
 * 2. 데이터가 적은 업종은 빼지 않고 "데이터 적음"으로 표시한다.
 * 3. 계산 방법은 /method 페이지와 이 파일에 그대로 공개한다.
 *
 * 이 파일은 사이트(Next.js)와 자동 계산 스크립트(scripts/compute-metrics.ts)가 함께 쓴다.
 * 그래서 Node가 타입만 지우고 바로 실행할 수 있는 문법만 쓴다.
 */

/* ---------- 기준값 ---------- */

/** 1등 언급률이 이 이상이면 "강자 있음" (= 10번 중 5번 이상, 반올림 기준과 맞춤) */
export const LOCKED_AT = 0.45;
/** 1등 언급률이 이 이상이면 "경쟁 중"(= 10번 중 3~4번), 미만이면 "빈자리 많음"(= 0~2번) */
export const CONTESTED_AT = 0.25;
/** AI 한 곳당 질문 횟수가 이보다 적으면 "데이터 적음" */
export const MIN_TRIALS = 16;

/** 창업과 관련 있는 최상위 분류만 다룬다 (인물·콘텐츠 등은 제외) */
export const ALLOWED_ROOTS = ["서비스", "제품", "소프트웨어 및 디지털 제품"];
// "장소 및 위치"는 국가·도시·해변처럼 창업 업종이 아닌 항목이 섞여 있어 제외
/** 업종으로 다룰 최소 조건 */
export const MIN_QUESTIONS = 3;
export const MIN_BRANDS = 5;

/* ---------- 타입 ---------- */

export type Surface = { model_id: string; name: string; role: "scored" | "observed"; weight: number };
export type MatrixRow = {
  id: string;
  name: string;
  rank: number;
  cells: { model_id: string; trials: number; mentions: number }[];
};

export type Tier = "open" | "contested" | "locked";

export const TIER_LABEL: Record<Tier, string> = {
  open: "빈자리 많음",
  contested: "경쟁 중",
  locked: "강자 있음",
};

export type CategoryMetrics = {
  /** 판단에 쓴 AI 수 (지수 반영 AI 중 질문 기록이 있는 곳) */
  aiCount: number;
  /** AI 한 곳당 가장 적은 질문 횟수 */
  minTrials: number;
  /** 1위 브랜드의 평균 언급률 (0~1) */
  leaderRate: number;
  /** 2위 브랜드의 평균 언급률 (0~1) */
  secondRate: number;
  /** 각 AI가 가장 자주 언급한 브랜드가 1위와 같은 AI 수 */
  agree: number;
};

/* ---------- 계산 ---------- */

export function tierOf(leaderRate: number): Tier {
  if (leaderRate >= LOCKED_AT) return "locked";
  if (leaderRate >= CONTESTED_AT) return "contested";
  return "open";
}

/** 빈자리 지수 0~100 = AI 답변 100번 중 1위 브랜드가 "나오지 않는" 횟수 */
export function indexOf(leaderRate: number): number {
  return Math.round(100 * (1 - Math.min(1, Math.max(0, leaderRate))));
}

/** AI가 10번 추천할 때 1등 브랜드가 나오는 횟수 (그래프 아래 작은 숫자로 쓴다) */
export function timesInTen(rate: number): number {
  return Math.max(0, Math.min(10, Math.round(rate * 10)));
}
export const timesText = (rate: number) => (timesInTen(rate) === 0 ? "1번 미만" : `${timesInTen(rate)}번`);

/** 좌석 그래프 아래에 작게 붙이는 숫자: "추천 10번 중 1등 3번" */
export const seatCaption = (rate: number) => `추천 10번 중 1등 ${timesText(rate)}`;

export const isLowData = (m: Pick<CategoryMetrics, "minTrials">) => m.minTrials < MIN_TRIALS;

function rateOf(row: MatrixRow | undefined, modelIds: string[]): number {
  if (!row) return 0;
  const rates: number[] = [];
  for (const id of modelIds) {
    const c = row.cells.find((x) => x.model_id === id);
    if (c && c.trials > 0) rates.push(c.mentions / c.trials);
  }
  return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : 0;
}

/** matrix 응답 하나로 업종 지표를 만든다. 판단할 AI가 없으면 null */
export function metricsFromMatrix(surfaces: Surface[], rows: MatrixRow[]): CategoryMetrics | null {
  const sorted = [...rows].sort((a, b) => a.rank - b.rank);
  // 지수에 반영되는 AI 중, 실제로 질문 기록이 있는 곳만
  const ids = surfaces
    .filter((s) => s.role === "scored")
    .map((s) => s.model_id)
    .filter((id) => sorted.some((r) => r.cells.some((c) => c.model_id === id && c.trials > 0)));
  if (!ids.length || !sorted.length) return null;

  const trials = ids.map((id) => Math.max(0, ...sorted.map((r) => r.cells.find((c) => c.model_id === id)?.trials ?? 0)));
  const c = consensusOf(surfaces, sorted);
  return {
    aiCount: ids.length,
    minTrials: Math.min(...trials),
    leaderRate: rateOf(sorted[0], ids),
    secondRate: rateOf(sorted[1], ids),
    agree: c.agreeCount,
  };
}

/* ---------- 상세: AI별 1위 ---------- */

export type AiPick = {
  modelId: string;
  aiName: string;
  /** 이 AI가 가장 자주 언급한 브랜드(동률이면 여러 개) */
  topBrands: string[];
  topRate: number;
  agreesWithLeader: boolean;
};

export type Consensus = {
  leaderName: string | null;
  picks: AiPick[];
  agreeCount: number;
  aiCount: number;
  label: string;
};

/** 지수에 반영되는(scored) AI만 사용해 "AI마다 1위가 같은가"를 본다. */
export function consensusOf(surfaces: Surface[], rows: MatrixRow[]): Consensus {
  const scored = surfaces.filter((s) => s.role === "scored");
  const leader = [...rows].sort((a, b) => a.rank - b.rank)[0] ?? null;

  const picks: AiPick[] = [];
  for (const s of scored) {
    let best = -1;
    let names: string[] = [];
    for (const r of rows) {
      const cell = r.cells.find((c) => c.model_id === s.model_id);
      if (!cell || cell.trials <= 0) continue;
      const rate = cell.mentions / cell.trials;
      if (rate > best + 1e-9) {
        best = rate;
        names = [r.name];
      } else if (Math.abs(rate - best) <= 1e-9) {
        names.push(r.name);
      }
    }
    if (best <= 0) continue; // 이 AI는 아무 브랜드도 언급하지 않음 → 판단 보류
    picks.push({
      modelId: s.model_id,
      aiName: s.name,
      topBrands: names,
      topRate: best,
      agreesWithLeader: leader ? names.includes(leader.name) : false,
    });
  }

  const agreeCount = picks.filter((p) => p.agreesWithLeader).length;
  const aiCount = picks.length;

  let label: string;
  if (aiCount === 0) label = "판단할 데이터가 부족해요";
  else if (agreeCount === aiCount) label = "AI들이 한목소리로 같은 1등을 꼽아요";
  else if (agreeCount / aiCount >= 0.5) label = "대부분의 AI가 같은 1등을 꼽지만 이견도 있어요";
  else label = "AI마다 가장 많이 언급하는 브랜드가 달라요";

  return { leaderName: leader?.name ?? null, picks, agreeCount, aiCount, label };
}

/* ---------- 업종 고르기 ---------- */

export type CategoryLite = {
  key: string;
  name_ko: string;
  level: number;
  parent_key: string | null;
  questions: number;
  regional_questions?: number;
  brands: number;
};

export type Eligible = {
  key: string;
  name: string;
  parent: string;
  root: string;
  questions: number;
  regionalQuestions: number;
  brands: number;
};

/** 가장 아래 단계(하위 분류가 없는) 업종 중, 창업 관련 분야이면서 최소 조건을 넘는 것 */
export function eligibleCategories(cats: CategoryLite[]): Eligible[] {
  const byKey = new Map(cats.map((c) => [c.key, c]));
  const hasChild = new Set(cats.map((c) => c.parent_key).filter(Boolean) as string[]);
  const rootOf = (c: CategoryLite) => {
    let cur: CategoryLite | undefined = c;
    for (let i = 0; i < 10 && cur?.parent_key; i++) cur = byKey.get(cur.parent_key);
    return cur;
  };
  const out: Eligible[] = [];
  for (const c of cats) {
    if (c.level < 2 || hasChild.has(c.key)) continue;
    const root = rootOf(c);
    if (!root || !ALLOWED_ROOTS.includes(root.name_ko)) continue;
    if (c.questions < MIN_QUESTIONS || c.brands < MIN_BRANDS) continue;
    out.push({
      key: c.key,
      name: c.name_ko,
      parent: (c.parent_key && byKey.get(c.parent_key)?.name_ko) || "",
      root: root.name_ko,
      questions: c.questions,
      regionalQuestions: c.regional_questions ?? 0,
      brands: c.brands,
    });
  }
  return out;
}

/** 지난주 대비 변화 문장: +면 1등 쏠림이 커진 것(새 가게에는 불리), -면 줄어든 것 */
export function changeText(change: number | null): string {
  if (change === null) return "";
  if (change === 0) return "지난주와 같아요";
  return change > 0 ? `지난주보다 1등 ${change}번 늘었어요` : `지난주보다 1등 ${-change}번 줄었어요`;
}
