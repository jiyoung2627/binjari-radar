/** "2026-12-13" → "12월 13일 주" (GenRank.com 에디션의 시작일 기준) */
export function weekLabel(week: string | null | undefined): string {
  if (!week) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(week);
  if (!m) return week;
  return `${Number(m[2])}월 ${Number(m[3])}일 주`;
}
