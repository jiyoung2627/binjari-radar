"use client";

import { useRouter } from "next/navigation";

/**
 * 업종 창에서 "빈자리 많은 업종 둘러보기": 창을 닫고 목록을 그 단계로 거른 뒤 목록으로 내려간다.
 * (첫 화면이 이미 떠 있으면 신호로 바로 거르고, 아니면 주소의 ?tier= 로 거른다)
 */
export default function BrowseTier({ tier, children }: { tier: "open" | "contested" | "locked"; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <a
      href={`/?tier=${tier}`}
      onClick={(e) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("binjari:tier", { detail: tier }));
        router.push(`/?tier=${tier}`, { scroll: false });
      }}
    >
      {children}
    </a>
  );
}
