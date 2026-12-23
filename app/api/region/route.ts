import { NextResponse } from "next/server";
import { friendlyError, getRegionalResult, getRegionsFor, GenRankError } from "@/lib/genrank";
import { regionalMetrics } from "@/lib/regional";

/**
 * 업종 창에서 고른 지역 하나의 결과를 계산해서 돌려준다.
 * - 이 업종에 실제로 공개된 지역만 받는다(아무 값이나 GenRank.com에 넘기지 않음).
 * - 계산한 값과 1·2등 가게 이름만 돌려준다. 결과는 하루 동안 저장해 요청 한도를 아낀다.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const leaf = sp.get("leaf") ?? "";
  const region = sp.get("region") ?? "";
  if (!/^[a-z0-9-]{1,80}$/.test(leaf) || !/^[a-z0-9-]{1,80}$/.test(region)) {
    return NextResponse.json({ error: "업종이나 지역 값이 올바르지 않아요." }, { status: 400 });
  }
  try {
    const options = await getRegionsFor(leaf);
    const opt = options.find((o) => o.slug === region);
    if (!opt) return NextResponse.json({ error: "이 업종은 그 지역 데이터가 없어요." }, { status: 404 });

    const res = await getRegionalResult(leaf, region);
    const m = regionalMetrics(res.models, res.cells_4w?.cells ?? [], res.entities ?? []);
    return NextResponse.json(
      {
        region: opt.name,
        question: res.question?.text ?? "",
        week: res.week_start,
        fromWeek: res.cells_4w?.from_week ?? null,
        toWeek: res.cells_4w?.to_week ?? null,
        metrics: m,
      },
      { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } },
    );
  } catch (e) {
    const status = e instanceof GenRankError ? (e.status === 404 ? 404 : e.status === 429 ? 429 : 502) : 500;
    return NextResponse.json({ error: friendlyError(e) }, { status });
  }
}
