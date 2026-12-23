import { TIER_LABEL, metricsFromMatrix, tierOf, timesText } from "@/lib/opportunity";
import { getCategories, getCategoryBundle } from "@/lib/genrank";
import CategoryDetail from "./Detail";
import Home from "../../page";
import DetailModal from "../../components/DetailModal";

export const revalidate = 21600; // 상세 데이터는 6시간 캐시

type Params = { params: Promise<{ key: string }> };

// 미리보기용 정적 내보내기(STATIC_EXPORT=1)일 때만 샘플 페이지를 미리 만든다.
// 실제 배포에서는 빈 배열 → 방문할 때 만들어서 API 한도를 아낀다.
export async function generateStaticParams() {
  if (process.env.STATIC_EXPORT !== "1") return [];
  const cats = await getCategories();
  return cats.filter((c) => c.level > 1).map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: Params) {
  const { key } = await params;
  try {
    const { detail, matrix } = await getCategoryBundle(decodeURIComponent(key));
    const m = metricsFromMatrix(matrix.surfaces, matrix.rows);
    const name = detail.category.name_ko;
    const title = `${name} — 빈자리 레이더`;
    // 링크를 보냈을 때 미리보기에 이 업종의 결과가 한 줄로 보이게
    const description = m
      ? `'${name}' 경쟁 상황: ${TIER_LABEL[tierOf(m.leaderRate)]}. AI가 10번 추천하면 1등 브랜드는 ${timesText(m.leaderRate)} 나와요. 출처: GenRank.com`
      : `AI 추천 속 '${name}' 업종의 빈자리를 살펴봐요. 출처: GenRank.com`;
    return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
  } catch {
    return { title: "빈자리 레이더" };
  }
}

/**
 * 업종 주소로 바로 들어오거나 새로고침해도, 목록에서 눌렀을 때와 똑같이 첫 화면 위에 창으로 띄운다.
 * (창 안의 내용도 처음 HTML에 들어 있어 검색엔진이 읽을 수 있다)
 */
export default async function CategoryPage({ params }: Params) {
  const { key } = await params;
  return (
    <>
      <Home />
      <DetailModal standalone>
        <CategoryDetail categoryKey={decodeURIComponent(key)} inModal />
      </DetailModal>
    </>
  );
}
