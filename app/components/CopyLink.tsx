"use client";

import { useState } from "react";

/** 지금 보고 있는 화면의 주소를 복사한다 (업종 창, 비교 창) */
export default function CopyLink({ label = "링크 복사" }: { label?: string }) {
  const [done, setDone] = useState<"" | "ok" | "fail">("");
  const copy = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setDone("ok");
    } catch {
      // 클립보드를 쓸 수 없는 브라우저: 주소를 직접 복사할 수 있게 보여준다
      window.prompt("이 주소를 복사해서 보내세요", url);
      setDone("fail");
    }
    setTimeout(() => setDone(""), 2200);
  };
  return (
    <button type="button" className={done === "ok" ? "copy-link is-done" : "copy-link"} onClick={copy}>
      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden focusable="false">
        {done === "ok" ? (
          <path d="M3 8.4 6.3 11.5 13 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <path d="M6.6 9.4a3 3 0 0 0 4.2 0l2.1-2.1a3 3 0 0 0-4.2-4.2L7.9 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M9.4 6.6a3 3 0 0 0-4.2 0L3.1 8.7a3 3 0 0 0 4.2 4.2l.8-.9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span aria-live="polite">{done === "ok" ? "복사했어요" : label}</span>
    </button>
  );
}
