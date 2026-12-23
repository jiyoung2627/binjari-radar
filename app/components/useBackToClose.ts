"use client";

import { useEffect, useRef } from "react";

/**
 * 휴대폰에서 '뒤로 가기'를 누르면 사이트를 나가지 않고 열린 창만 닫히게 한다.
 * 창이 열릴 때 같은 주소로 기록을 하나 쌓고, 뒤로 가기(popstate)가 오면 창을 닫는다.
 * 버튼이나 Esc로 닫으면 쌓아 둔 기록을 스스로 걷어 낸다.
 */
export function useBackToClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...window.history.state, binjariDialog: true }, "", window.location.href);
    let pushed = true;
    const onPop = () => {
      pushed = false;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (pushed && window.history.state?.binjariDialog) window.history.back();
    };
  }, [open]);
}
