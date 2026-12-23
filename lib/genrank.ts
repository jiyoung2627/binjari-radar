import "server-only"; // 이 파일이 브라우저 코드에 섞이면 빌드가 실패한다 → API 키 노출 방지

import type { CategoryLite, MatrixRow, Surface } from "./opportunity";
import * as sample from "./sample-data";
import { GenRankError } from "./errors";
import { geoOf } from "./region-geo";

/**
 * GenRank.com API v2 호출 (서버 전용)
 * - API 키는 환경변수 GENRANK_API_KEY 에서만 읽는다. 코드/저장소에 절대 넣지 않는다.
 * - 키가 없으면 "샘플 데이터 모드"로 동작한다. 샘플은 가짜 데이터이며 화면에 분명히 표시된다.
 * - 같은 요청은 6시간 동안 캐시해 하루 요청 한도를 아낀다.
 */

const BASE = "https://www.genrank.com/api/v2";
const REVALIDATE_SECONDS = 60 * 60 * 6;

export const isSampleMode = () => !process.env.GENRANK_API_KEY;

export { GenRankError };

async function get<T>(path: string, params: Record<string, string | number> = {}, revalidate = REVALIDATE_SECONDS): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set("language", "ko");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    next: { revalidate },
  });
  if (!res.ok) {
    let code = "UNKNOWN";
    let msg = res.statusText;
    try {
      const body = (await res.json()) as { error?: string; code?: string };
      code = body.code ?? code;
      msg = body.error ?? msg;
    } catch {}
    throw new GenRankError(res.status, code, msg);
  }
  return (await res.json()) as T;
}

/* ---------- 카테고리 목록 (요청 1번으로 전체) ---------- */

export type CategoryRaw = CategoryLite & {
  name_en?: string;
  geo_mode?: string | null;
  leaders?: { id: string; slug: string; name: string; score: number }[];
};

export async function getCategories(): Promise<CategoryRaw[]> {
  if (isSampleMode()) return sample.categories;
  const data = await get<{ total: number; categories: CategoryRaw[] }>("/categories", { limit: 1000 });
  return data.categories;
}

/* ---------- 지역 (지역 목록은 하루 1번, 지역 결과는 지역마다 하루 1번) ---------- */

type RegionRaw = {
  id: string;
  slug: string;
  level: string;
  parent_id: string | null;
  name_ko: string;
  leaves?: { key: string; published: boolean; weeks_measured: number }[];
};

export type RegionOption = {
  slug: string;
  name: string;
  sido: string;
  level: "sido" | "sigungu" | string;
  geo: [number, number] | null;
  /** 이 업종의 지역 질문 결과가 있는지 (없으면 지도에 회색 빈 핀, 목록에서는 고를 수 없음) */
  available: boolean;
};

/** 이 업종의 지역 질문이 공개된 지역 목록. 시·도 이름순, 시·도 다음에 그 안의 시·군·구 */
export async function getRegionsFor(leaf: string): Promise<RegionOption[]> {
  return (await getAllRegionsFor(leaf)).filter((r) => r.available);
}

/** 모든 지역 + 이 업종 데이터가 있는지 표시. 아직 데이터가 없는 지역도 지도에 보여 주려고 쓴다 */
export async function getAllRegionsFor(leaf: string): Promise<RegionOption[]> {
  if (isSampleMode()) return sample.regionsFor(leaf);
  const { regions } = await get<{ regions: RegionRaw[] }>("/regions", {}, 86400);
  const byId = new Map(regions.map((r) => [r.id, r]));
  const out: RegionOption[] = [];
  for (const r of regions) {
    const available = (r.leaves ?? []).some((l) => l.key === leaf && l.published);
    const parent = r.parent_id ? byId.get(r.parent_id) : undefined;
    const sido = r.level === "sido" ? r.name_ko : (parent?.name_ko ?? "");
    out.push({ slug: r.slug, name: r.level === "sido" ? r.name_ko : `${sido} ${r.name_ko}`.trim(), sido, level: r.level, geo: geoOf(r.slug, sido), available });
  }
  return out.sort((a, b) => a.sido.localeCompare(b.sido, "ko") || (a.level === "sido" ? -1 : b.level === "sido" ? 1 : a.name.localeCompare(b.name, "ko")));
}

export type RegionalResult = {
  question: { text: string; slug: string };
  week_start: string;
  models: { model_id: string; name: string; weight: number }[];
  cells_4w?: { from_week: string; to_week: string; cells: { entity_id: string; model_id: string; trials: number; mentions: number }[] };
  entities: { id: string; name: string }[];
};

/** 지역 질문 하나의 최근 4주 결과 (하루 캐시) */
export async function getRegionalResult(leaf: string, region: string): Promise<RegionalResult> {
  if (isSampleMode()) return sample.regionalResult(leaf, region);
  return get<RegionalResult>(`/questions/${encodeURIComponent(`${leaf}--${region}`)}/results`, {}, 86400);
}

/* ---------- 카테고리 상세 (요청 3번, 각각 캐시) ---------- */

export type CategoryDetail = {
  category: { key: string; name_ko: string; parent_key: string | null };
  ancestors: { key: string; name_ko: string }[];
};
export type Rankings = {
  week_start: string;
  methodology_version: string;
  total: number;
  rankings: { id: string; slug: string; name: string; rank: number; score: number; previous_rank: number | null }[];
};
export type Matrix = { surfaces: Surface[]; rows: MatrixRow[] };
export type Questions = { total?: number; questions: { id: string; slug: string; text: string; status?: string }[] };
export type Citations = {
  week_start?: string;
  answers?: { model_id: string; asked: number; answers: number; cited_answers: number }[];
  types?: { type: string; responses?: number; share?: number }[];
  domains: { domain: string; type?: string; responses: number; questions?: number; models?: number }[];
};

export async function getCategoryBundle(key: string) {
  if (isSampleMode()) return sample.bundle(key);
  const k = encodeURIComponent(key);
  const [detail, rankings, matrix, questions, citations] = await Promise.all([
    get<CategoryDetail>(`/categories/${k}`),
    get<Rankings>(`/categories/${k}/rankings`, { limit: 10 }),
    get<Matrix>(`/categories/${k}/matrix`, { limit: 10 }),
    // 아래 두 개는 없어도 페이지가 보이도록 실패를 허용한다
    get<Questions>(`/categories/${k}/questions`, { limit: 5 }, 86400).catch(() => null), // 질문 목록은 잘 안 바뀜 → 24시간
    get<Citations>(`/categories/${k}/citations`, { limit: 6, urls: 0 }, 86400).catch(() => null), // 주 단위 데이터 → 24시간
  ]);
  return { detail, rankings, matrix, questions, citations };
}

/** 사용자에게 보여줄 친절한 오류 문구 */
export function friendlyError(e: unknown): string {
  if (e instanceof GenRankError) {
    if (e.code === "RATE_LIMITED") return "요청이 잠시 몰렸어요. 1분 뒤에 다시 시도해 주세요.";
    if (e.code === "QUOTA_EXCEEDED") return "오늘 데이터 요청 한도를 다 썼어요. 내일 다시 찾아와 주세요.";
    if (e.status === 404) return "이 카테고리를 찾을 수 없어요.";
    if (e.status === 410) return "더 이상 제공되지 않는 카테고리예요.";
    if (e.status === 401) return "API 키 설정을 확인해 주세요.";
  }
  return "데이터를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.";
}
