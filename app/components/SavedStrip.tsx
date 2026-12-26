"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, seatCaption, timesInTen } from "@/lib/opportunity";
import { SAVED_EVENT, readSaved, removeSaved, sinceSavedText, type Saved } from "@/lib/saved";
import { weekLabel } from "@/lib/week";
import CloseIcon from "./CloseIcon";

/**
 * 첫 화면 '내 관심 업종': 저장해 둔 업종이 저장할 때보다 어떻게 바뀌었는지 먼저 보여 준다.
 * 아직 저장한 업종이 없으면 저장하는 방법을 한 줄로 알려 준다.
 */
export default function SavedStrip({ rows, week, onCompare }: { rows: Row[]; week: string | null; onCompare: (keys: string[]) => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    const sync = () => setSaved(readSaved());
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SAVED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const byKey = new Map(rows.map((r) => [r.key, r]));
  const items = saved
    ? Object.entries(saved)
        .filter(([k]) => byKey.has(k))
        .sort((a, b) => b[1].at - a[1].at)
        .map(([k, s]) => ({ r: byKey.get(k)!, s }))
    : [];

  if (!items.length) {
    return (
      <div className="saved saved-empty" aria-label="내 관심 업종">
        <p>
          <b>내 관심 업종</b> 업종 창에서 <span className="saved-star" aria-hidden>☆</span> &lsquo;관심 업종으로 저장&rsquo;을 누르면, 다음에 왔을 때
          저장할 때와 달라진 점을 여기서 먼저 보여 줘요. GenRank.com 데이터는 매주 새로 나와요.
        </p>
      </div>
    );
  }

  const newWeek = items.filter(({ s }) => week && s.w && s.w !== week).length;
  return (
    <section className="saved" aria-label="내 관심 업종">
      <div className="saved-head">
        <h2>내 관심 업종 {items.length}개</h2>
        <p className="saved-sub">
          {newWeek > 0 ? (
            <>저장한 뒤로 새 주 데이터가 나온 업종이 {newWeek}개 있어요. 아래에서 달라진 점을 확인하세요.</>
          ) : (
            <>저장할 때와 비교해요. 새 주 데이터{week ? `(지금 ${weekLabel(week)})` : ""}가 나오면 바뀐 점이 여기 먼저 보여요.</>
          )}
        </p>
      </div>
      <ul className="saved-list">
        {items.map(({ r, s }) => {
          const nowT = timesInTen(r.leaderRate);
          const d = nowT - s.t;
          return (
            <li key={r.key}>
              <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false} className="saved-item">
                <span className="saved-name">
                  {r.name}
                  {week && s.w && s.w !== week && <span className="tag tag-region">새 주 데이터</span>}
                </span>
                <span className={`saved-tier idx-${r.tier}`}>{TIER_LABEL[r.tier]}</span>
                <span className="saved-cap">{seatCaption(r.leaderRate)}</span>
                <span className={d < 0 ? "saved-chg chg-down" : d > 0 ? "saved-chg chg-up" : "saved-chg"}>{sinceSavedText(s.t, nowT)}</span>
              </Link>
              <button type="button" className="saved-x" onClick={() => removeSaved(r.key)} aria-label={`${r.name} 관심 업종에서 빼기`}>
                <CloseIcon />
              </button>
            </li>
          );
        })}
      </ul>
      {items.length >= 2 && (
        <button type="button" className="link-button saved-cmp" onClick={() => onCompare(items.slice(0, 3).map(({ r }) => r.key))}>
          {items.length > 3 ? "최근 저장한 3개 나란히 비교하기" : "저장한 업종 나란히 비교하기"}
        </button>
      )}
    </section>
  );
}
