// 임시 점검 페이지: 실제 데이터 모양을 확인하기 위한 집계 통계만 보여준다. 확인이 끝나면 삭제한다.
import { getCategories, getCategoryBundle } from "@/lib/genrank";
import { scoreCategory, isExcluded } from "@/lib/opportunity";

export const revalidate = 3600;
export const metadata = { title: "data check", robots: { index: false, follow: false } };

const pct = (a: number[], p: number) => {
  if (!a.length) return "-";
  const s = [...a].sort((x, y) => x - y);
  return String(s[Math.min(s.length - 1, Math.floor(p * s.length))]);
};
const dist = (a: number[]) => `n=${a.length} min=${pct(a, 0)} p25=${pct(a, 0.25)} p50=${pct(a, 0.5)} p75=${pct(a, 0.75)} p90=${pct(a, 0.9)} max=${pct(a, 1)}`;

export default async function DataCheck() {
  const cats = await getCategories();
  const byKey = new Map(cats.map((c) => [c.key, c]));
  const levels = [...new Set(cats.map((c) => c.level))].sort();
  const childCount = new Map<string, number>();
  for (const c of cats) if (c.parent_key) childCount.set(c.parent_key, (childCount.get(c.parent_key) ?? 0) + 1);

  const rows = levels.map((lv) => {
    const g = cats.filter((c) => c.level === lv);
    const leaf = g.filter((c) => !childCount.has(c.key));
    const geo: Record<string, number> = {};
    g.forEach((c) => (geo[String(c.geo_mode)] = (geo[String(c.geo_mode)] ?? 0) + 1));
    const idx = g.map((c) => scoreCategory({ ...c, questions: Math.max(c.questions, 99), brands: Math.max(c.brands, 99) })).filter((r) => !isExcluded(r)).map((r) => (isExcluded(r) ? 0 : r.index));
    return {
      lv,
      count: g.length,
      leaf: leaf.length,
      geo: JSON.stringify(geo),
      q: dist(g.map((c) => c.questions)),
      rq: dist(g.map((c) => (c as unknown as { regional_questions?: number }).regional_questions ?? -1)),
      b: dist(g.map((c) => c.brands)),
      leaders: dist(g.map((c) => c.leaders?.length ?? 0)),
      idx: dist(idx),
    };
  });

  const names = ["카페 및 베이커리", "외식 프랜차이즈", "스터디카페 및 독서실", "네일", "헤어"];
  const picks = cats.filter((c) => names.some((n) => c.name_ko.includes(n))).slice(0, 3);
  const samples = cats.filter((c) => c.level >= 3).sort((a, b) => b.questions + ((b as any).regional_questions ?? 0) - a.questions - ((a as any).regional_questions ?? 0)).slice(0, 25);

  const matrices = await Promise.all(
    picks.map(async (c) => {
      try {
        const { matrix, rankings } = await getCategoryBundle(c.key);
        const scored = matrix.surfaces.map((s) => `${s.name}[${s.role}]`).join(", ");
        const top = matrix.rows.slice(0, 5).map((r) => {
          const rates = r.cells.map((x) => (x.trials ? Math.round((100 * x.mentions) / x.trials) : -1));
          const trials = r.cells.map((x) => x.trials);
          return `#${r.rank} rates%=${rates.join("/")} trials=${trials.join("/")}`;
        });
        return { name: c.name_ko, key: c.key, level: c.level, total: rankings.total, scored, top };
      } catch (e) {
        return { name: c.name_ko, key: c.key, level: c.level, total: -1, scored: String(e), top: [] };
      }
    }),
  );

  return (
    <article className="prose" style={{ maxWidth: 1000 }}>
      <h1>data check (임시)</h1>
      <p>categories total={cats.length}</p>
      <h2>레벨별</h2>
      {rows.map((r) => (
        <pre key={r.lv} className="formula">{`level ${r.lv}: count=${r.count} leaf=${r.leaf} geo=${r.geo}
 questions ${r.q}
 regional  ${r.rq}
 brands    ${r.b}
 leaders   ${r.leaders}
 index     ${r.idx}`}</pre>
      ))}
      <h2>세부 업종 샘플 (질문 많은 순 25)</h2>
      <pre className="formula">
        {samples
          .map((c) => {
            const r = scoreCategory({ ...c, questions: 99, brands: 99 });
            const p = byKey.get(c.parent_key ?? "");
            return `${c.key} | ${c.name_ko} | L${c.level} | parent=${p?.name_ko ?? "-"} | geo=${c.geo_mode} | q=${c.questions} rq=${(c as any).regional_questions} b=${c.brands} | idx=${isExcluded(r) ? "x" : r.index} share=${isExcluded(r) ? "-" : Math.round(r.topShare * 100)}`;
          })
          .join("\n")}
      </pre>
      <h2>매트릭스 샘플</h2>
      {matrices.map((m) => (
        <pre key={m.key} className="formula">{`${m.name} (${m.key}, L${m.level}) brands=${m.total}
 surfaces: ${m.scored}
 ${m.top.join("\n ")}`}</pre>
      ))}
    </article>
  );
}
