import CategoryDetail from "../../../c/[key]/Detail";
import DetailModal from "../../../components/DetailModal";

export const revalidate = 21600;

/** 목록에서 업종을 누르면 페이지를 옮기지 않고 창으로 보여준다 (주소는 /c/업종 으로 바뀌어 공유·새로고침 가능) */
export default async function CategoryModal({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return (
    <DetailModal>
      <CategoryDetail categoryKey={decodeURIComponent(key)} inModal />
    </DetailModal>
  );
}
