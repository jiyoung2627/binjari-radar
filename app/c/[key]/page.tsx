import { getCategories, getCategoryBundle } from "@/lib/genrank";
import CategoryDetail from "./Detail";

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
    const { detail } = await getCategoryBundle(decodeURIComponent(key));
    return { title: `${detail.category.name_ko} — 빈자리 레이더` };
  } catch {
    return { title: "빈자리 레이더" };
  }
}

export default async function CategoryPage({ params }: Params) {
  const { key } = await params;
  return <CategoryDetail categoryKey={decodeURIComponent(key)} />;
}
