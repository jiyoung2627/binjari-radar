import "server-only"; // 카카오 REST API 키가 브라우저로 가지 않게

/**
 * 카카오 로컬 API(키워드로 장소 검색)로 가게 위치를 찾는다.
 * 카카오 이용 정책: 결과는 실시간으로만 쓰고 저장하지 않는다 → fetch 캐시를 끄고, 응답도 캐시하지 않게 한다.
 */
export type Place = { name: string; address: string; lat: number; lng: number; url: string };

export const hasKakao = () => !!process.env.KAKAO_REST_API_KEY;

/** center 근처(반경 m)에서 이름이 가장 잘 맞는 곳 하나. 못 찾으면 null */
export async function findPlace(name: string, center: [number, number], radius: number): Promise<Place | null> {
  const url = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
  url.searchParams.set("query", name);
  url.searchParams.set("y", String(center[0]));
  url.searchParams.set("x", String(center[1]));
  url.searchParams.set("radius", String(Math.min(20000, Math.max(1000, radius))));
  url.searchParams.set("size", "5");
  url.searchParams.set("sort", "accuracy");
  const res = await fetch(url, {
    headers: { Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}` },
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`kakao ${res.status}`);
  const body = (await res.json()) as {
    documents: { place_name: string; address_name: string; road_address_name: string; x: string; y: string; place_url: string }[];
  };
  const doc = body.documents?.[0];
  if (!doc) return null;
  return {
    name: doc.place_name,
    address: doc.road_address_name || doc.address_name,
    lat: Number(doc.y),
    lng: Number(doc.x),
    url: doc.place_url,
  };
}
