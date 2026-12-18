// 임시: 실제 API 응답의 "구조"만 확인하고 곧 삭제한다. 키·원문 데이터는 내보내지 않는다.
export const dynamic = "force-dynamic";

const shape = (v: unknown, depth = 0): unknown => {
  if (Array.isArray(v)) return depth > 2 ? `array(${v.length})` : { array: v.length, first: v.length ? shape(v[0], depth + 1) : null };
  if (v && typeof v === "object") return depth > 3 ? "object" : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x, depth + 1)]));
  return typeof v;
};

export async function GET() {
  const key = "services-restaurant-brands";
  const out: Record<string, unknown> = {};
  for (const [name, path] of [
    ["questions", `/categories/${key}/questions?language=ko&limit=5`],
    ["citations", `/categories/${key}/citations?language=ko&limit=6&urls=0`],
    ["citations_default", `/categories/${key}/citations?language=ko`],
  ]) {
    const res = await fetch("https://www.genrank.com/api/v2" + path, {
      headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    out[name] = { status: res.status, code: (body as { code?: string } | null)?.code ?? null, shape: res.ok ? shape(body) : null };
  }
  return Response.json(out);
}
