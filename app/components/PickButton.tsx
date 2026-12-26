"use client";

import { useEffect, useState } from "react";

type Result = { key: string; ok: boolean };

/** 업종 창에서 이 업종을 첫 화면의 비교함에 담는다 (목록이 신호를 받아 담고, 결과를 알려 준다) */
export default function PickButton({ categoryKey }: { categoryKey: string }) {
  const [state, setState] = useState<"idle" | "done" | "full">("idle");
  useEffect(() => {
    const on = (e: Event) => {
      const r = (e as CustomEvent<Result>).detail;
      if (r.key === categoryKey) setState(r.ok ? "done" : "full");
    };
    window.addEventListener("binjari:picked", on);
    return () => window.removeEventListener("binjari:picked", on);
  }, [categoryKey]);

  return (
    <button
      type="button"
      className="save-btn"
      aria-pressed={state === "done"}
      onClick={() => window.dispatchEvent(new CustomEvent("binjari:pick", { detail: categoryKey }))}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden focusable="false">
        {state === "done" ? (
          <path d="M2.5 7.4 5.6 10.3 11.5 3.8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M7 2.5v9M2.5 7h9" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        )}
      </svg>
      {state === "done"
        ? "비교함에 담았어요. 창을 닫으면 아래에 있어요"
        : state === "full"
          ? "비교함이 가득 찼어요(3개). 하나를 빼고 담아 주세요"
          : "이 업종 비교에 담기"}
    </button>
  );
}
