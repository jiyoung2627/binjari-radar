"use client";

/** 창 안의 다른 구역으로 부드럽게 내려가는 버튼 (주소는 바꾸지 않는다) */
export default function JumpButton({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="jump-link"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById(to)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }}
    >
      {children}
    </button>
  );
}
