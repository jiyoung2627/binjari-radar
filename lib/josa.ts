/**
 * 받침에 맞는 조사 고르기: josa("헬스장", "을/를") → "헬스장을", josa("카페", "을/를") → "카페를"
 * 끝 글자가 한글이 아니면(영문·숫자) 읽는 소리로 대강 판단한다.
 */
const DIGIT_FINAL = new Set(["0", "1", "3", "6", "7", "8"]); // 영, 일, 삼, 육, 칠, 팔 → 받침 있음
const LETTER_FINAL = /[lmnrLMNR]$/; // 엘, 엠, 엔, 알

function hasFinal(word: string): boolean {
  const w = word.replace(/[’'"”)\]\s.]+$/u, "");
  const ch = w[w.length - 1] ?? "";
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 !== 0;
  if (DIGIT_FINAL.has(ch)) return true;
  return LETTER_FINAL.test(ch);
}

/** pair: "을/를", "은/는", "이/가", "과/와", "으로/로", "이에요/예요" (앞이 받침 있을 때 / 없을 때) */
export function josa(word: string, pair: string): string {
  const [withFinal, without] = pair.split("/");
  if (pair === "으로/로") {
    const w = word.replace(/[’'"”)\]\s.]+$/u, "");
    const c = w.charCodeAt(w.length - 1);
    // ㄹ 받침은 "로"
    if (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 8) return word + without;
  }
  return word + (hasFinal(word) ? withFinal : without);
}
