import Link from "next/link";

/** 없는 주소로 들어왔을 때 (예: 오타가 난 업종 주소) */
export default function NotFound() {
  return (
    <section className="not-found">
      <h1>찾는 페이지가 없어요</h1>
      <p>주소가 바뀌었거나 아직 살펴보지 않은 업종일 수 있어요. 첫 화면에서 업종 이름으로 찾아보세요.</p>
      <Link href="/" className="story-button">
        첫 화면으로 가기
      </Link>
    </section>
  );
}
