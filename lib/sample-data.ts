/**
 * 샘플 데이터 — 전부 가짜입니다.
 * API 키가 없을 때 화면을 미리 보기 위한 용도이며, 실제 GenRank.com 데이터가 아닙니다.
 * 브랜드·AI 이름도 일부러 실제와 다르게 지었습니다.
 */
import type { CategoryRaw, Citations, Matrix, Questions, Rankings, RegionalResult } from "./genrank";
import { GenRankError } from "./errors";

// 항상 같은 결과가 나오는 간단한 난수 (seed 기반)
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const TREE: Record<string, { name: string; children: string[] }> = {
  food: { name: "음식점", children: ["파스타", "돼지국밥", "오마카세", "비건 식당", "수제버거", "마라탕"] },
  cafe: { name: "카페·디저트", children: ["베이글", "스페셜티 커피", "케이크 주문제작", "젤라토", "약과·전통디저트"] },
  beauty: { name: "뷰티", children: ["두피 관리", "남성 헤어컷", "네일", "퍼스널컬러 진단"] },
  health: { name: "건강·의료", children: ["치과 교정", "도수치료", "필라테스", "산후조리원"] },
  life: { name: "생활 서비스", children: ["이사업체", "입주청소", "반려견 유치원", "자전거 수리", "세탁 구독"] },
  edu: { name: "교육", children: ["코딩 학원", "성인 영어회화", "드럼 레슨"] },
};

const SYL = ["가", "나", "다", "라", "마", "바", "사", "아", "자", "차", "카", "타", "파", "하"];
const brand = (i: number) => `샘플브랜드 ${SYL[i % SYL.length]}${i >= SYL.length ? Math.floor(i / SYL.length) : ""}`;

type Built = { raw: CategoryRaw; scores: number[]; names: string[] };
const built: Record<string, Built> = {};
export const categories: CategoryRaw[] = [];

let n = 0;
for (const [pkey, p] of Object.entries(TREE)) {
  categories.push({ key: pkey, name_ko: p.name, level: 1, parent_key: null, questions: 0, brands: 0, leaders: [] });
  p.children.forEach((name, ci) => {
    const key = `${pkey}-${ci + 1}`;
    const r = rng(1000 + n * 77);
    n++;
    // 카테고리마다 "쏠림 정도"를 다르게
    const skew = 0.4 + r() * 2.6;
    const count = 8 + Math.floor(r() * 10);
    const names = Array.from({ length: count }, (_, i) => brand((n * 3 + i) % 40));
    const scores = names.map((_, i) => +(100 / Math.pow(i + 1, skew) * (0.85 + r() * 0.3)).toFixed(2)).sort((a, b) => b - a);
    const questions = n % 11 === 0 ? 4 : 10 + Math.floor(r() * 40); // 일부는 일부러 데이터 부족
    const raw: CategoryRaw = {
      key,
      name_ko: name,
      level: 2,
      parent_key: pkey,
      questions,
      brands: count,
      leaders: scores.slice(0, 3).map((s, i) => ({ id: `${key}-b${i}`, slug: `${key}-b${i}`, name: names[i], score: s })),
    };
    categories.push(raw);
    built[key] = { raw, scores, names };
  });
}

const SURFACES = ["A", "B", "C", "D", "E", "F"].map((x, i) => ({
  model_id: `sample/ai-${x.toLowerCase()}`,
  name: `AI 서비스 ${x}`,
  role: (i < 5 ? "scored" : "observed") as "scored" | "observed",
  weight: i < 5 ? 0.2 : 0,
}));

export function bundle(key: string) {
  const b = built[key];
  if (!b) {
    throw new GenRankError(404, "NOT_FOUND", "not found");
  }
  const parent = categories.find((c) => c.key === b.raw.parent_key)!;
  const r = rng(key.length * 999 + b.scores[0] * 10);
  const top = Math.min(10, b.names.length);

  const rankings: Rankings = {
    week_start: "2026-12-13",
    methodology_version: "샘플",
    total: b.names.length,
    rankings: b.names.slice(0, top).map((name, i) => ({
      id: `${key}-b${i}`,
      slug: `${key}-b${i}`,
      name,
      rank: i + 1,
      score: b.scores[i],
      previous_rank: r() < 0.2 ? null : Math.max(1, i + 1 + Math.round((r() - 0.5) * 4)),
    })),
  };

  const max = b.scores[0];
  const level = 0.12 + 0.6 * r(); // 업종마다 1위가 얼마나 자주 언급되는지 다르게
  const matrix: Matrix = {
    surfaces: SURFACES,
    rows: b.names.slice(0, Math.min(8, top)).map((name, i) => ({
      id: `${key}-b${i}`,
      name,
      rank: i + 1,
      cells: SURFACES.map((s) => {
        const trials = 20;
        const base = (b.scores[i] / max) * level;
        const mentions = Math.max(0, Math.min(trials, Math.round(trials * base * (0.6 + r() * 0.8))));
        return { model_id: s.model_id, trials, mentions };
      }),
    })),
  };

  const qWords = ["추천해 줘", "어디가 좋아?", "잘하는 곳 알려줘", "가성비 좋은 곳은?", "후기 좋은 곳 추천"];
  const questions: Questions = {
    total: b.raw.questions,
    questions: qWords.slice(0, 3).map((w, i) => ({ id: `${key}-q${i}`, slug: `${key}-q${i}`, text: `(샘플) ${b.raw.name_ko} ${w}` })),
  };
  const citations: Citations = {
    domains: [
      { domain: "blog.sample.example", type: "blog", responses: 14 },
      { domain: "map.sample.example", type: "directory", responses: 11 },
      { domain: "review.sample.example", type: "review", responses: 8 },
      { domain: "news.sample.example", type: "news", responses: 5 },
      { domain: "wiki.sample.example", type: "reference", responses: 3 },
    ],
  };

  return {
    questions,
    citations,
    detail: { category: { key, name_ko: b.raw.name_ko, parent_key: parent.key }, ancestors: [{ key: parent.key, name_ko: parent.name_ko }] },
    rankings,
    matrix,
  };
}

/* ---------- 샘플 지역 (가짜) ---------- */
const SAMPLE_REGIONS = [
  { slug: "sample-seoul", name: "샘플시", sido: "샘플시", level: "sido", geo: [37.566, 126.978] as [number, number], available: true },
  { slug: "sample-seoul-a", name: "샘플시 가구", sido: "샘플시", level: "sigungu", geo: [37.517, 127.047] as [number, number], available: true },
  { slug: "sample-seoul-b", name: "샘플시 나구", sido: "샘플시", level: "sigungu", geo: [37.566, 126.902] as [number, number], available: false },
  { slug: "sample-do", name: "샘플도", sido: "샘플도", level: "sido", geo: [35.18, 129.076] as [number, number], available: true },
];

export function regionsFor(leaf: string) {
  return built[leaf] ? SAMPLE_REGIONS : [];
}

export function regionalResult(leaf: string, region: string): RegionalResult {
  if (!built[leaf] || !SAMPLE_REGIONS.some((r) => r.slug === region)) throw new GenRankError(404, "NOT_FOUND", "not found");
  const r = rng(leaf.length * 31 + region.length * 7);
  const shops = Array.from({ length: 8 }, (_, i) => ({ id: `${region}-s${i}`, name: `샘플 가게 ${String.fromCharCode(65 + i)}` }));
  const models = SURFACES.map((s) => ({ model_id: s.model_id, name: s.name, weight: s.weight }));
  const cells = shops.flatMap((e, i) =>
    models.map((m) => ({ entity_id: e.id, model_id: m.model_id, trials: 4, mentions: Math.max(0, Math.round(4 * r() * (1 - i * 0.12))) })),
  );
  return {
    question: { text: "샘플 지역 질문", slug: `${leaf}--${region}` },
    week_start: "2026-12-13",
    models,
    cells_4w: { from_week: "2026-11-22", to_week: "2026-12-13", cells },
    entities: shops,
  };
}
