"use client";

import { useState } from "react";

/** 휴대폰에서는 "읽는 법과 예시"를 접어 두고 누르면 펼친다. 컴퓨터 화면에서는 늘 펼쳐 둔다(CSS) */
export default function HeroHelp({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="help-toggle" aria-expanded={open} aria-controls="hero-help" onClick={() => setOpen((o) => !o)}>
        {open ? "읽는 법과 예시 접기" : "처음이라면: 읽는 법과 예시 보기"}
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden focusable="false">
          <path d="M3 5.2 7 9l4-3.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id="hero-help" className={open ? "hero-cards is-open" : "hero-cards"}>
        {children}
      </div>
    </>
  );
}
