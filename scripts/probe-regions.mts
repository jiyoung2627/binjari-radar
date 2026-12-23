/**
 * 임시 점검: 지역 데이터가 얼마나 있는지 개수와 응답 모양만 확인한다 (브랜드 이름·점수는 출력하지 않음).
 * 확인이 끝나면 이 파일과 워크플로를 지운다.
 */
import { readFileSync } from "node:fs";

const BASE = "https://www.genrank.com/api/v2";
const KEY = process.env.GENRANK_API_KEY!;
const get = async (path: string) => {
  const u = new URL(BASE + path);
  u.searchParams.set("language", "ko");
  const r = await fetch(u, { headers: { Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(`${path} ${r.status} ${await r.text()}`);
  return r.json() as Promise<any>;
};
const shape = (v: any, d = 0): any =>
  Array.isArray(v) ? (v.length ? [shape(v[0], d + 1)] : []) : v && typeof v === "object" && d < 4
    ? Object.fromEntries(Object.keys(v).map((k) => [k, shape(v[k], d + 1)])) : typeof v;

const ours = new Set(Object.keys(JSON.parse(readFileSync("data/metrics.json", "utf8")).categories));
const { regions } = await get("/regions");
const byLevel: Record<string, number> = {};
let pairs = 0, pub = 0, oursPairs = 0, oursPub = 0;
const perLeaf = new Map<string, number>();
const weeks: Record<string, number> = {};
for (const r of regions) {
  byLevel[r.level] = (byLevel[r.level] ?? 0) + 1;
  for (const l of r.leaves ?? []) {
    pairs++; if (l.published) pub++;
    weeks[l.weeks_measured] = (weeks[l.weeks_measured] ?? 0) + 1;
    if (ours.has(l.key)) { oursPairs++; if (l.published) oursPub++; perLeaf.set(l.key, (perLeaf.get(l.key) ?? 0) + 1); }
  }
}
console.log("지역 수(단계별):", JSON.stringify(byLevel));
console.log("지역 이름 예:", regions.filter((r: any) => (r.leaves ?? []).length).slice(0, 25).map((r: any) => `${r.name_ko}(${r.level}, 업종 ${r.leaves.length})`).join(", "));
console.log(`(업종,지역) 쌍: 전체 ${pairs}, 공개 ${pub} / 우리 업종 ${oursPairs}, 공개 ${oursPub}`);
console.log(`지역 데이터가 있는 우리 업종: ${perLeaf.size}개`);
console.log("업종별 지역 수 상위:", [...perLeaf].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => `${k}:${n}`).join(", "));
console.log("측정 주 수 분포:", JSON.stringify(weeks));
console.log("지역 응답 모양:", JSON.stringify(shape(regions[0])));

// 응답 모양: 가장 지역이 많은 업종의 첫 지역 질문 하나 (1회)
const [leaf] = [...perLeaf].sort((a, b) => b[1] - a[1])[0] ?? [];
const reg = regions.find((r: any) => (r.leaves ?? []).some((l: any) => l.key === leaf && l.published));
if (leaf && reg) {
  const res = await get(`/questions/${encodeURIComponent(`${leaf}--${reg.slug}`)}/results`);
  console.log("질문 결과 모양:", JSON.stringify(shape(res)));
  const cells = res.cells_4w?.cells ?? [];
  const ents = new Set(cells.map((c: any) => c.entity_id));
  const models = new Set(cells.map((c: any) => c.model_id));
  const trials = cells.map((c: any) => c.trials);
  console.log(`예시(${leaf} / ${reg.name_ko}): 4주 ${res.cells_4w?.from_week}~${res.cells_4w?.to_week}, AI ${models.size}곳, 가게 ${ents.size}곳, AI별 질문 횟수 ${Math.min(...trials)}~${Math.max(...trials)}`);
  console.log("AI 역할:", JSON.stringify((res.models ?? []).map((m: any) => [m.model_id, m.weight, m.collection])));
}
