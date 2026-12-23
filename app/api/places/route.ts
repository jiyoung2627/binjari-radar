import { NextResponse } from "next/server";
import { getRegionalResult, getRegionsFor } from "@/lib/genrank";
import { regionalMetrics } from "@/lib/regional";
import { findPlace, hasKakao } from "@/lib/kakao";

// 카카오 결과는 저장하지 않는다: 이 경로는 늘 새로 계산하고, 응답도 어디에도 캐시하지 않게 한다
export const dynamic = "force-dynamic";

/**
 * 고른 지역에서 AI가 자주 추천한 가게(GenRank.com 지역 결과 상위 10곳)의 위치를 카카오 장소 검색으로 찾는다.
 * - 가게 이름은 사용자가 보낸 값이 아니라, 서버가 GenRank.com 결과에서 직접 꺼낸다(아무 검색어나 대신 검색해 주지 않음).
 */
export async function GET(req: Request) {
  const noStore = { "Cache-Control": "no-store" };
  if (!hasKakao()) return NextResponse.json({ enabled: false, places: [] }, { headers: noStore });

  const sp = new URL(req.url).searchParams;
  const leaf = sp.get("leaf") ?? "";
  const region = sp.get("region") ?? "";
  if (!/^[a-z0-9-]{1,80}$/.test(leaf) || !/^[a-z0-9-]{1,80}$/.test(region)) {
    return NextResponse.json({ error: "업종이나 지역 값이 올바르지 않아요." }, { status: 400, headers: noStore });
  }
  try {
    const opt = (await getRegionsFor(leaf)).find((o) => o.slug === region);
    if (!opt?.geo) return NextResponse.json({ error: "이 업종은 그 지역 데이터가 없어요." }, { status: 404, headers: noStore });

    const res = await getRegionalResult(leaf, region);
    const m = regionalMetrics(res.models, res.cells_4w?.cells ?? [], res.entities ?? []);
    const top = m?.top ?? [];
    // 시·도는 넓게, 시·군·구는 좁게 찾는다
    const radius = opt.level === "sido" ? 20000 : 8000;
    const found = await Promise.all(
      top.map(async (t, i) => ({
        rank: i + 1,
        name: t.name,
        rate: t.rate,
        place: await findPlace(t.name, opt.geo!, radius).catch(() => null),
      })),
    );
    return NextResponse.json({ enabled: true, places: found }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "가게 위치를 불러오지 못했어요. 잠시 뒤 다시 골라 주세요." }, { status: 502, headers: noStore });
  }
}
