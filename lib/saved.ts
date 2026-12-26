/**
 * 관심 업종: 이 브라우저에만 저장한다 (로그인·서버 저장 없음).
 * 저장할 때의 '추천 10번 중 1등' 횟수와 측정 주를 같이 적어 두고, 다음에 왔을 때 지금 값과 비교한다.
 */

export type SavedItem = { t: number; w: string | null; at: number };
export type Saved = Record<string, SavedItem>;

const KEY = "binjari:saved:v1";
export const SAVED_EVENT = "binjari:saved";
export const MAX_SAVED = 20;

export function readSaved(): Saved {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === "object" ? (v as Saved) : {};
  } catch {
    return {};
  }
}

function write(s: Saved) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 방문 동안만 */
  }
  window.dispatchEvent(new CustomEvent(SAVED_EVENT));
}

export function toggleSaved(key: string, t: number, w: string | null): boolean {
  const s = readSaved();
  if (s[key]) {
    delete s[key];
    write(s);
    return false;
  }
  // 너무 많아지면 가장 오래된 것부터 뺀다
  const keys = Object.keys(s).sort((a, b) => s[a].at - s[b].at);
  while (keys.length >= MAX_SAVED) delete s[keys.shift()!];
  s[key] = { t, w, at: Date.now() };
  write(s);
  return true;
}

export function removeSaved(key: string) {
  const s = readSaved();
  delete s[key];
  write(s);
}

/** 저장할 때와 지금을 비교한 한 줄 */
export function sinceSavedText(savedT: number, nowT: number): string {
  const d = nowT - savedT;
  if (d === 0) return "저장할 때와 같아요";
  return d < 0 ? `저장할 때보다 1등 ${-d}번 줄었어요` : `저장할 때보다 1등 ${d}번 늘었어요`;
}
