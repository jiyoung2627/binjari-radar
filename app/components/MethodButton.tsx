"use client";

import { useEffect, useRef, useState } from "react";
import MethodContent from "./MethodContent";

/** "계산 방법"을 누르면 페이지를 옮기지 않고 그 자리에서 창으로 보여준다 */
export default function MethodButton({ children = "계산 방법", className }: { children?: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.classList.toggle("no-scroll", open);
  }, [open]);

  return (
    <>
      <button type="button" className={className ?? "link-button"} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {children}
      </button>
      <dialog
        ref={ref}
        className="sheet"
        aria-labelledby="method-title"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false); // 바깥(어두운 부분)을 누르면 닫기
        }}
      >
        {open && (
          <div className="sheet-inner prose">
            <div className="sheet-head">
              <h2 id="method-title">계산 방법과 한계</h2>
              <button type="button" className="sheet-close" onClick={() => setOpen(false)}>
                닫기
              </button>
            </div>
            <MethodContent />
          </div>
        )}
      </dialog>
    </>
  );
}
