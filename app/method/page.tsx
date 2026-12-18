import Link from "next/link";
import MethodContent from "../components/MethodContent";

export const metadata = { title: "계산 방법 — 빈자리 레이더" };

export default function Method() {
  return (
    <article className="prose">
      <h1>계산 방법과 한계</h1>
      <MethodContent />
      <p>
        <Link href="/">업종 목록으로</Link>
      </p>
    </article>
  );
}
