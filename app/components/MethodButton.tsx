"use client";

import CloseIcon from "./CloseIcon";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import MethodContent from "./MethodContent";
import { useBackToClose } from "./useBackToClose";

/** "계산 방법"을 누르면 페이지를 옮기지 않고 그 자리에서 창으로 보여준다 */
export default function MethodButton({
  children = "계산 방법",
  className,
  icon = false,
}: {
  children?: React.ReactNode;
  className?: string;
  icon?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useBackToClose(open, () => setOpen(false));
  // 창은 문서 맨 끝(body)에 붙인다: 이 버튼이 문단(<p>) 안에 있어도 HTML 구조가 깨지지 않게
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.classList.toggle("no-scroll", open);
  }, [open, mounted]);

  return (
    <>
      <button
        type="button"
        className={className ?? "link-button"}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        {icon && (
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            aria-hidden
            focusable="false"
          >
            <circle
              cx="8"
              cy="8"
              r="7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M6.2 6.1a1.9 1.9 0 0 1 3.7.5c0 1.2-1.9 1.5-1.9 2.7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="8" cy="11.6" r="0.9" fill="currentColor" />
          </svg>
        )}
        {children}
      </button>
      {mounted &&
        createPortal(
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
                  <button
                    type="button"
                    className="sheet-close"
                    onClick={() => setOpen(false)}
                  >
                    <CloseIcon />
                    닫기
                  </button>
                </div>
                <MethodContent />
              </div>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
