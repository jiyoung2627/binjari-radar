"use client";

import CloseIcon from "./CloseIcon";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * 업종 상세를 띄우는 창. 닫으면 이전 화면(목록)으로 돌아간다.
 * standalone: 주소로 바로 들어오거나 새로고침한 경우. 뒤로 갈 목록이 없으니 첫 화면으로 간다.
 */
export default function DetailModal({ children, standalone = false }: { children: React.ReactNode; standalone?: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.classList.add("no-scroll");
    return () => document.documentElement.classList.remove("no-scroll");
  }, []);

  const close = () => (standalone ? router.push("/", { scroll: false }) : router.back());

  return (
    <dialog
      ref={ref}
      className="sheet sheet-wide"
      aria-label="업종 자세히 보기"
      onCancel={(e) => {
        e.preventDefault(); // Esc: 직접 닫고 주소도 되돌린다
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // 바깥(어두운 부분)을 누르면 닫기
      }}
    >
      <div className="sheet-inner detail-sheet">
        <div className="sheet-float">
          <button type="button" className="sheet-close" onClick={close}>
            <CloseIcon />
            닫기
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
