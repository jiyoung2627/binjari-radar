"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, seatCaption, timesInTen, timesText } from "@/lib/opportunity";
import { weekLabel } from "@/lib/week";
import CloseIcon from "./CloseIcon";
import Seats from "./Seats";
import CopyLink from "./CopyLink";

export const MAX_COMPARE = 3;

/** 1등과 2등의 차이를 말로 */
function gapText(r: Row) {
  const gap = timesInTen(r.leaderRate) - timesInTen(r.secondRate);
  if (gap <= 0) return "1등과 2등이 엇비슷해요";
  if (gap === 1) return "1등이 2등보다 조금 앞서요";
  return `1등이 2등보다 ${gap}번 더 추천돼요`;
}

/** 고른 업종 중 1등 쏠림이 가장 적은 곳을 한 문장으로 (같은 횟수인 업종은 함께 말한다) */
function verdict(rows: Row[]) {
  if (rows.length < 2) return "";
  const best = Math.min(...rows.map((r) => timesInTen(r.leaderRate)));
  const ties = rows.filter((r) => timesInTen(r.leaderRate) === best);
  const times = timesText(ties[0].leaderRate);
  const names = ties.map((r) => `'${r.name}'`).join(", ");
  if (ties.length === rows.length)
    return `고른 업종 모두 경쟁 상황이 엇비슷해요(추천 10번 중 1등 ${times}). 아래에서 2등과의 차이와 AI들의 의견을 같이 보세요.`;
  if (ties.length > 1)
    return `${names} 업종이 1등 쏠림이 가장 적어요(추천 10번 중 1등 ${times}). 둘 사이는 2등과의 차이와 AI들의 의견으로 비교해 보세요.`;
  return `고른 업종 중에서는 ${names}의 1등 쏠림이 가장 적어요(추천 10번 중 1등 ${times}). 새 가게가 AI 추천에 들어갈 자리가 가장 넓어요.`;
}

/** 아래에 붙어 있는 비교함: 담은 업종과 "나란히 비교하기" 버튼 */
export function CompareTray({
  picked,
  onRemove,
  onClear,
  onOpen,
}: {
  picked: Row[];
  onRemove: (key: string) => void;
  onClear: () => void;
  onOpen: () => void;
}) {
  if (picked.length === 0) return null;
  return (
    <div className="cmp-tray" role="region" aria-label="비교할 업종">
      <div className="cmp-tray-in">
        <p className="cmp-count">
          비교할 업종 <b>{picked.length}</b>/{MAX_COMPARE}
        </p>
        <ul className="cmp-chips">
          {picked.map((r) => (
            <li key={r.key}>
              <span>{r.name}</span>
              <button type="button" onClick={() => onRemove(r.key)} aria-label={`${r.name} 빼기`}>
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
        <div className="cmp-actions">
          <button type="button" className="cmp-clear" onClick={onClear}>
            비우기
          </button>
          <button type="button" className="cmp-go" onClick={onOpen} disabled={picked.length < 2}>
            {picked.length < 2 ? "하나 더 담아 주세요" : "나란히 비교하기"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 고른 업종 2~3개를 같은 기준으로 나란히 보여주는 창 */
export function CompareDialog({
  open,
  rows,
  week,
  onClose,
}: {
  open: boolean;
  rows: Row[];
  week: string | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.classList.toggle("no-scroll", open);
  }, [open]);

  // 1등 쏠림이 가장 적은 업종(같은 횟수면 모두)을 표에서 살짝 강조
  const bestTimes = rows.length ? Math.min(...rows.map((r) => timesInTen(r.leaderRate))) : -1;
  const isBest = (r: Row) => timesInTen(r.leaderRate) === bestTimes && rows.some((x) => timesInTen(x.leaderRate) !== bestTimes);

  return (
    <dialog
      ref={ref}
      className="sheet sheet-wide"
      aria-labelledby="cmp-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && rows.length >= 2 && (
        <div className="sheet-inner">
          <div className="sheet-head">
            <h2 id="cmp-title">업종 나란히 비교</h2>
            <button type="button" className="sheet-close" onClick={onClose}>
              <CloseIcon />
              닫기
            </button>
          </div>

          <p className="cmp-verdict">{verdict(rows)}</p>
          <CopyLink label="이 비교 링크 복사" />

          <div className="cmp-scroll">
            <table className="cmp-table" style={{ "--cols": rows.length } as React.CSSProperties}>
              <thead>
                <tr>
                  <td />
                  {rows.map((r) => (
                    <th key={r.key} scope="col" className={isBest(r) ? "cmp-best" : undefined}>
                      <span className="cmp-name">{r.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">경쟁 상황과 AI 추천 현황</th>
                  {rows.map((r) => (
                    <td key={r.key}>
                      <b className={`cmp-times idx-${r.tier}`}>{TIER_LABEL[r.tier]}</b>
                      <Seats rate={r.leaderRate} label={seatCaption(r.leaderRate)} />
                      <span className="seat-cap">{seatCaption(r.leaderRate)}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">1등과 2등의 차이</th>
                  {rows.map((r) => (
                    <td key={r.key}>
                      {gapText(r)}
                      <span className="cmp-sub">
                        1등 {timesText(r.leaderRate)}, 2등 {timesText(r.secondRate)}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">같은 1등을 가장 많이 추천한 AI</th>
                  {rows.map((r) => (
                    <td key={r.key}>
                      {r.aiCount}곳 중 <b>{r.agree}곳</b>
                      <span className="cmp-sub">{r.agree * 2 <= r.aiCount ? "AI마다 1등이 달라요" : "AI 대부분이 같은 1등을 꼽아요"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">GenRank.com이 살펴본 브랜드</th>
                  {rows.map((r) => (
                    <td key={r.key}>{r.brands}개</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">AI에게 물은 질문</th>
                  {rows.map((r) => (
                    <td key={r.key}>
                      {r.questions}개{r.lowData && <span className="tag tag-low">데이터 적음</span>}
                    </td>
                  ))}
                </tr>
                <tr className="cmp-links">
                  <td />
                  {rows.map((r) => (
                    <td key={r.key}>
                      <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false} onClick={onClose} className="cmp-more">
                        자세히 보기
                      </Link>
                      <a
                        className="cmp-gr"
                        href={`https://www.genrank.com/ko-kr/c/${encodeURIComponent(r.key)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        GenRank.com 원본
                      </a>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <p className="cmp-note">
            출처: GenRank.com{week ? `, ${weekLabel(week)} 데이터` : ""}. 횟수와 단계, 비교 문장은 이 서비스가 계산했어요. 위 링크를 보내면 같은 비교를 다른 사람도
            볼 수 있어요.
          </p>
        </div>
      )}
    </dialog>
  );
}
