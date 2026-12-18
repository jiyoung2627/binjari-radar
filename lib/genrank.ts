import "server-only"; // 이 파일이 브라우저 코드에 섞이면 빌드가 실패한다 → API 키 노출 방지

import type { CategoryLite, MatrixRow, Surface } from "./opportunity";
import * as sample from "./sample-data";
import { GenRankError } from "./errors";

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
