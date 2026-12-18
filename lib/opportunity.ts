/**
 * 빈자리 지수 계산 (이 서비스가 직접 계산하는 값 — GenRank.com 공식 지표가 아님)
 *
 * 원칙
 * 1. GenRank.com 점수는 "같은 카테고리, 같은 주" 안에서만 비교한다.
 *    → 카테고리 안에서 비율을 만든 뒤, 그 비율만 카테고리끼리 견준다.
 *      (원래 점수끼리 카테고리를 넘어 비교하지 않는다.)
 * 2. 데이터가 적은 카테고리는 결과가 흔들리므로 계산에서 뺀다.
 * 3. 계산 방법은 /method 페이지에 그대로 공개한다.
 */

export const MIN_QUESTIONS = 10; // 질문이 이보다 적으면 제외
export const MIN_BRANDS = 5; // 언급된 브랜드가 이보다 적으면 제외

export type Leader = { id: string; slug: string; name: string; score: number };

export type CategoryInput = {
  key: string;
  name_ko: string;
  level: number;
  parent_key: string | null;
  questions: number;
  brands: number;
  leaders: Leader[];
};

export type Tier = "open" | "contested" | "locked";

export type CategoryResult = {
  key: string;
  name: string;
  parentKey: string | null;
  questions: number;
  brands: number;
  leaderName: string;
  /** 상위 3개 점수 합에서 1위가 차지하는 비율 (0.333~1) */
  topShare: number;
  /** 1위 점수 ÷ 2위 점수 */
  gap: number;
  /** 빈자리 지수 0~100 (높을수록 1위 쏠림이 약함) */
  index: number;
  tier: Tier;
};

export type Excluded = { key: string; name: string; reason: string };

export function tierOf(index: number): Tier {
  if (index >= 70) return "open";
  if (index >= 40) return "contested";
  return "locked";
}

export const TIER_LABEL: Record<Tier, string> = {
  open: "빈자리 많음",
  contested: "경쟁 중",
  locked: "강자 있음",
};

/** 한 카테고리 안의 상위 3개 점수만으로 계산한다. */
export function scoreCategory(c: CategoryInput): CategoryResult | Excluded {
  const name = c.name_ko;
  if (c.questions < MIN_QUESTIONS)
    return { key: c.key, name, reason: `질문 ${c.questions}개 (기준 ${MIN_QUESTIONS}개 미만)` };
  if (c.brands < MIN_BRANDS)
    return { key: c.key, name, reason: `브랜드 ${c.brands}개 (기준 ${MIN_BRANDS}개 미만)` };

  const top = [...c.leaders]
    .filter((l) => Number.isFinite(l.score) && l.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (top.length < 3) return { key: c.key, name, reason: "상위 3개 브랜드 점수가 부족" };

  const [s1, s2, s3] = top.map((t) => t.score);
  const topShare = s1 / (s1 + s2 + s3);
  // 1/3(세 브랜드가 똑같음) → 0, 1(1위가 전부) → 1 로 늘려 펴기
  const concentration = Math.min(1, Math.max(0, (topShare - 1 / 3) / (2 / 3)));
  const index = Math.round(100 * (1 - concentration));

  return {
    key: c.key,
    name,
    parentKey: c.parent_key,
    questions: c.questions,
    brands: c.brands,
    leaderName: top[0].name,
    topShare,
    gap: s1 / s2,
    index,
    tier: tierOf(index),
  };
}

export function isExcluded(r: CategoryResult | Excluded): r is Excluded {
  return "reason" in r;
}

/* ---------- 상세: AI별 1위 (matrix 데이터) ---------- */

export type Surface = { model_id: string; name: string; role: "scored" | "observed"; weight: number };
export type MatrixRow = {
  id: string;
  name: string;
  rank: number;
  cells: { model_id: string; trials: number; mentions: number }[];
};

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
  distinctTops: number;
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
  const distinctTops = new Set(picks.flatMap((p) => p.topBrands)).size;
  const aiCount = picks.length;

  let label: string;
  if (aiCount === 0) label = "판단할 데이터가 부족해요";
  else if (agreeCount === aiCount) label = "AI들이 한목소리로 같은 1위를 꼽아요";
  else if (agreeCount / aiCount >= 0.5) label = "대부분의 AI가 같은 1위를 꼽지만 이견도 있어요";
  else label = "AI마다 1위가 달라요 — 아직 확실한 강자가 없어요";

  return { leaderName: leader?.name ?? null, picks, agreeCount, aiCount, distinctTops, label };
}
