"use client";

import { useEffect, useState } from "react";
import { SAVED_EVENT, readSaved, toggleSaved } from "@/lib/saved";

/** 관심 업종 저장: 다음에 왔을 때 첫 화면 '내 관심 업종'에서 달라진 점을 먼저 보여 준다 */
export default function SaveButton({ categoryKey, t, week, className = "save-btn" }: { categoryKey: string; t: number; week: string | null; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(!!readSaved()[categoryKey]);
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SAVED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [categoryKey]);

  return (
    <button type="button" className={className} aria-pressed={on} onClick={() => setOn(toggleSaved(categoryKey, t, week))}>
      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden focusable="false">
        <path
          d="M8 1.8 9.9 5.7l4.2.6-3 3 .7 4.2L8 11.5l-3.8 2 .7-4.2-3-3 4.2-.6Z"
          fill={on ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {on ? "관심 업종에 저장됨" : "관심 업종으로 저장"}
    </button>
  );
}
