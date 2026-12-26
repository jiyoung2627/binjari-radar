/**
 * 업종별 지표 자동 계산 (GitHub Actions에서 매일 실행)
 *
 * - GenRank.com API를 요청 한도 안에서만 호출한다. 분당 한도에 걸리면 기다리고,
 *   하루 한도에 걸리면 지금까지 계산한 것만 저장하고 끝낸다. 다음 실행이 이어서 계산한다.
 * - 저장하는 것은 이 서비스가 계산한 값(언급률 평균 등)과 업종 이름·개수뿐이다.
 *   브랜드 이름이나 GenRank.com 점수·순위는 저장하지 않는다 (색인 재배포 금지 준수).
 *
 * 실행: GENRANK_API_KEY=... node --experimental-strip-types scripts/compute-metrics.mts
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { eligibleCategories, metricsFromMatrix, type CategoryLite, type Surface, type MatrixRow } from "../lib/opportunity.ts";

const BASE = process.env.GENRANK_BASE ?? "https://www.genrank.com/api/v2"; // 테스트용으로만 바꿈
const OUT = new URL("../data/metrics.json", import.meta.url);
const KEY = process.env.GENRANK_API_KEY;
const MAX_CALLS = Number(process.env.MAX_CALLS ?? 900); // 한 번 실행에 쓸 최대 요청 수
const STALE_DAYS = 6; // 측정 주를 알 수 없을 때만 쓰는 기준: 이보다 오래된 계산을 다시 한다

if (!KEY) {
  console.error("GENRANK_API_KEY가 없어요. GitHub 저장소 Settings → Secrets에 등록해 주세요.");
  process.exit(1);
}

type Entry = {
  name: string;
  parent: string;
  root: string;
  questions: number;
  regionalQuestions: number;
  brands: number;
  aiCount: number;
  minTrials: number;
  leaderRate: number;
  secondRate: number;
  agree: number;
  /** GenRank.com 측정 주(에디션 week_start). 화면에 "몇 주 데이터인지" 적는 데 쓴다 */
  week?: string;
  /** 지역 질문이 공개된 지역 수 (0이면 지역별로 볼 수 없음) */
  regions?: number;
  /** 지난 측정 주의 1등 추천률과 그 주 (새 주로 다시 계산할 때 옮겨 둔다) */
  prevRate?: number;
  prevWeek?: string;
  computedAt: string;
};
type File = { version: 1; language: "ko"; updatedAt: string; categories: Record<string, Entry> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
let stopAfterThis = "";

class Stop extends Error {}

async function get<T>(path: string, params: Record<string, string | number> = {}): Promise<T | null> {
  const url = new URL(BASE + path);
  url.searchParams.set("language", "ko");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  for (let attempt = 0; attempt < 5; attempt++) {
    if (calls >= MAX_CALLS) throw new Stop(`이번 실행의 요청 수 상한(${MAX_CALLS})에 도달`);
    if (stopAfterThis) throw new Stop(stopAfterThis);
    calls++;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` } });

    // 분당 한도가 거의 찼으면 미리 쉬어 간다
    const remaining = Number(res.headers.get("x-ratelimit-remaining") ?? "1");
    const reset = Number(res.headers.get("x-ratelimit-reset") ?? "0");

    if (res.ok) {
      // 하루 한도는 사이트(업종 상세 화면)와 함께 쓴다 → 30%는 방문자 몫으로 남긴다
      const dayLimit = Number(res.headers.get("x-quota-limit") ?? "0");
      const dayLeft = Number(res.headers.get("x-quota-remaining") ?? "1e9");
      if (calls === 1) console.log(`하루 한도: ${res.headers.get("x-quota-remaining") ?? "?"}/${res.headers.get("x-quota-limit") ?? "?"}회 남음, 분당 ${res.headers.get("x-ratelimit-limit") ?? "?"}회`);
      if (dayLimit && dayLeft <= Math.max(20, Math.ceil(dayLimit * 0.3))) {
        stopAfterThis = `오늘 한도의 30%(${dayLeft}회)는 사이트 방문자 몫으로 남겨둠`;
      }
      if (remaining <= 0) await sleep(waitMs(reset, 61_000));
      return (await res.json()) as T;
    }
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    if (res.status === 429 && body.code === "QUOTA_EXCEEDED") {
      const h = (n: string) => res.headers.get(n) ?? "-";
      console.log(`  한도 정보: ${body.message ?? ""} | 하루 ${h("x-quota-remaining")}/${h("x-quota-limit")}, 초기화 ${h("x-quota-reset")}, 다시 시도 ${h("retry-after")}초`);
      throw new Stop("요청 한도 소진");
    }
    if (res.status === 429 || res.status === 503) {
      const retry = Number(res.headers.get("retry-after") ?? "60");
      console.log(`  잠시 대기 ${retry}초 (${body.code ?? res.status})`);
      await sleep((retry + 1) * 1000);
      continue;
    }
    if (res.status === 404 || res.status === 410) return null; // 없어진 업종
    throw new Error(`${path} → HTTP ${res.status} ${body.code ?? ""}`);
  }
  throw new Error(`${path} → 재시도 초과`);
}

function waitMs(reset: number, fallback: number) {
  if (!reset) return fallback;
  // reset이 초 단위 시각(epoch)인지, 남은 초인지 모두 처리
  const ms = reset > 1e9 ? reset * 1000 - Date.now() : reset * 1000;
  return Math.min(Math.max(ms + 500, 1000), 65_000);
}

function load(): File {
  try {
    return JSON.parse(readFileSync(OUT, "utf8")) as File;
  } catch {
    return { version: 1, language: "ko", updatedAt: "", categories: {} };
  }
}

function save(f: File) {
  f.updatedAt = new Date().toISOString();
  const sortedCats = Object.fromEntries(Object.entries(f.categories).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ ...f, categories: sortedCats }, null, 1) + "\n");
}

async function main() {
  const file = load();
  const list = await get<{ categories: CategoryLite[] }>("/categories", { limit: 1000 });
  if (!list) throw new Error("카테고리 목록을 받지 못했어요");
  const targets = eligibleCategories(list.categories);
  const keep = new Set(targets.map((t) => t.key));

  // 더 이상 대상이 아닌 업종은 지운다
  for (const k of Object.keys(file.categories)) if (!keep.has(k)) delete file.categories[k];

  // 업종 정보(이름·개수)는 매번 최신으로
  for (const t of targets) {
    const e = file.categories[t.key];
    if (e) Object.assign(e, { name: t.name, parent: t.parent, root: t.root, questions: t.questions, regionalQuestions: t.regionalQuestions, brands: t.brands });
  }

  // 지금 GenRank.com의 측정 주: 에디션은 모든 업종이 함께 바뀌므로 한 업종의 순위 응답으로 확인한다 (요청 1번)
  let week = "";
  if (targets[0]) {
    const r = await get<{ week_start?: string }>(`/categories/${encodeURIComponent(targets[0].key)}/rankings`, { limit: 1 });
    week = r?.week_start ?? "";
  }
  console.log(`측정 주: ${week || "확인 못 함"}`);

  // 업종마다 지역 질문이 있는 지역 수 (요청 1번): 목록에 "지역별" 표시를 하는 데 쓴다
  const regionCount = new Map<string, number>();
  const regionList = await get<{ regions: { leaves?: { key: string; published: boolean }[] }[] }>("/regions").catch(() => null);
  for (const r of regionList?.regions ?? [])
    for (const l of r.leaves ?? []) if (l.published) regionCount.set(l.key, (regionCount.get(l.key) ?? 0) + 1);
  if (regionList) for (const [k, e] of Object.entries(file.categories)) e.regions = regionCount.get(k) ?? 0;

  // 다시 계산할 업종: 아직 없거나, 측정 주가 지금과 다르거나(새 주 데이터가 나왔으면 다시), 주를 모르면 오래된 것
  const staleBefore = Date.now() - STALE_DAYS * 86_400_000;
  const needs = (k: string) => {
    const e = file.categories[k];
    if (!e) return true;
    if (week) return e.week !== week;
    return Date.parse(e.computedAt) < staleBefore;
  };
  // 순서: 아직 없는 업종 → 측정 주를 모르는 업종 → 예전 주 업종, 같은 묶음에서는 오래된 계산부터
  const rank = (k: string) => (!file.categories[k] ? 0 : !file.categories[k].week ? 1 : 2);
  const at = (k: string) => Date.parse(file.categories[k]?.computedAt ?? "0") || 0;
  const queue = targets.filter((t) => needs(t.key)).sort((a, b) => rank(a.key) - rank(b.key) || at(a.key) - at(b.key));

  console.log(`대상 업종 ${targets.length}개, 이번에 계산할 업종 ${queue.length}개`);
  let done = 0;
  try {
    for (const t of queue) {
      const m = await get<{ surfaces: Surface[]; rows: MatrixRow[] }>(`/categories/${encodeURIComponent(t.key)}/matrix`, { limit: 10 });
      const metrics = m ? metricsFromMatrix(m.surfaces, m.rows) : null;
      if (!metrics) {
        delete file.categories[t.key];
      } else {
        const r = (x: number) => Math.round(x * 1000) / 1000;
        // 지난주 값: 새 주로 바뀌었으면 직전 값을 옮겨 두고, 같은 주를 다시 계산하면 있던 지난주 값을 그대로 둔다
        const old = file.categories[t.key];
        const prev =
          old && week && old.week && old.week !== week
            ? { prevRate: old.leaderRate, prevWeek: old.week }
            : old?.prevWeek
              ? { prevRate: old.prevRate, prevWeek: old.prevWeek }
              : {};
        file.categories[t.key] = {
          name: t.name,
          parent: t.parent,
          root: t.root,
          questions: t.questions,
          regionalQuestions: t.regionalQuestions,
          brands: t.brands,
          aiCount: metrics.aiCount,
          minTrials: metrics.minTrials,
          leaderRate: r(metrics.leaderRate),
          secondRate: r(metrics.secondRate),
          agree: metrics.agree,
          ...(week ? { week } : {}),
          ...(regionList ? { regions: regionCount.get(t.key) ?? 0 } : {}),
          ...prev,
          computedAt: new Date().toISOString(),
        };
      }
      done++;
      if (done % 25 === 0) {
        save(file);
        console.log(`  ${done}/${queue.length} 저장`);
      }
    }
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    console.log(`멈춤: ${e.message}. 다음 실행에서 이어서 계산해요.`);
  }
  save(file);
  console.log(`완료: ${done}개 계산, 요청 ${calls}번, 저장된 업종 ${Object.keys(file.categories).length}개`);
}

main().catch((e) => {
  // 한도가 남아 있지 않아 시작하지 못한 것은 실패가 아니다: 데이터는 그대로 두고 다음 실행에서 이어간다
  if (e instanceof Stop) {
    console.log(`오늘은 건너뜀: ${e.message}. 저장된 데이터는 그대로예요.`);
    process.exit(0);
  }
  console.error(e);
  process.exit(1);
});
