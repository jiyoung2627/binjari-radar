"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, seatCaption, timesInTen, timesText } from "@/lib/opportunity";
import { weekLabel } from "@/lib/week";
import { bestOn, rankForStartup, type Ranked } from "@/lib/compare";
import { josa } from "@/lib/josa";
import CloseIcon from "./CloseIcon";
import Seats from "./Seats";
import CopyLink from "./CopyLink";
import { useBackToClose } from "./useBackToClose";
import SaveButton from "./SaveButton";

export const MAX_COMPARE = 3;

/** 1등과 2등의 차이를 말로 */
function gapText(r: Row) {
  const gap = timesInTen(r.leaderRate) - timesInTen(r.secondRate);
  if (gap <= 0) return "1등과 2등이 엇비슷해요";
  if (gap === 1) return "1등이 2등보다 조금 앞서요";
  return `1등이 2등보다 ${gap}번 더 추천돼요`;
}

/** 맨 위 한 문장: 어느 업종이 새 가게에 가장 유리한지 */
function verdict(ranked: Ranked<Row>[]) {
  const top = ranked.filter((x) => x.rank === 1);
  if (top.length === ranked.length) return "고른 업종은 세 기준 모두 엇비슷해요. 아래 표에서 데이터 양과 지역 결과까지 함께 보고 정해 보세요.";
  const names = top.map((x) => `'${x.row.name}'`).join(", ");
  return top.length > 1
    ? `새 가게가 AI 추천에 들어가기 가장 좋은 곳은 ${josa(names, "이에요/예요")}. 둘은 거의 같은 조건이에요.`
    : `새 가게가 AI 추천에 들어가기 가장 좋은 곳은 ${josa(names, "이에요/예요")}.`;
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
  useBackToClose(open, onClose);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.classList.toggle("no-scroll", open);
  }, [open]);

  // 추천 순서대로 줄 세우고, 기준마다 가장 유리한 칸에 표시한다
  const ranked = rows.length >= 2 ? rankForStartup(rows) : [];
  const cols = ranked.map((x) => x.row);
  const topKeys = new Set(ranked.filter((x) => x.rank === 1 && ranked.some((y) => y.rank !== 1)).map((x) => x.row.key));
  const rankOf = new Map(ranked.map((x) => [x.row.key, x.rank]));
  const tied = (rank: number) => ranked.filter((x) => x.rank === rank).length > 1;
  const winFewest = bestOn(cols, (r) => timesInTen(r.leaderRate));
  const winClose = bestOn(cols, (r) => timesInTen(r.leaderRate) - timesInTen(r.secondRate));
  const winSplit = bestOn(cols, (r) => (r.aiCount ? r.agree / r.aiCount : 1));
  const cell = (r: Row) => (topKeys.has(r.key) ? "col-top" : undefined);
  const Win = ({ on }: { on: boolean }) => (on ? <span className="cmp-win">가장 유리</span> : null);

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

          <p className="cmp-verdict">{verdict(ranked)}</p>

          <ol className="cmp-rank" aria-label="새 가게에 유리한 순서">
            {ranked.map((x) => (
              <li key={x.row.key} className={topKeys.has(x.row.key) ? "is-top" : undefined}>
                <span className="cmp-rank-no">{tied(x.rank) ? `공동 ${x.rank}순위` : `${x.rank}순위`}</span>
                <span className="cmp-rank-name">{x.row.name}</span>
                <span className={`cmp-rank-tier idx-${x.row.tier}`}>{TIER_LABEL[x.row.tier]}</span>
                <ul className="cmp-rank-why">
                  {x.reasons.slice(0, 2).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="cmp-how">
            순서는 ① 1등 쏠림이 적을수록 ② AI마다 꼽는 1등이 갈릴수록 ③ 1등과 2등이 붙어 있을수록 앞에 둬요.
          </p>
          <CopyLink label="이 비교 링크 복사" />

          {ranked[0] && (
            <div className="cmp-next" aria-label="다음 할 일">
              <p className="cmp-next-h">다음 할 일: 1순위 &lsquo;{ranked[0].row.name}&rsquo;부터 확인해 보세요</p>
              <div className="cmp-next-actions">
                <Link href={`/c/${encodeURIComponent(ranked[0].row.key)}`} scroll={false} onClick={onClose} className="jump-link">
                  {ranked[0].row.regions > 0 ? "열어서 우리 동네 결과 보기" : "열어서 자세히 보기"}
                </Link>
                <SaveButton categoryKey={ranked[0].row.key} t={timesInTen(ranked[0].row.leaderRate)} week={ranked[0].row.week} />
                <a className="next-ext" href="https://bigdata.sbiz.or.kr" target="_blank" rel="noopener noreferrer">
                  실제 상권은 소상공인365에서
                </a>
              </div>
            </div>
          )}

          <div className="cmp-scroll">
            <table className="cmp-table" style={{ "--cols": rows.length } as React.CSSProperties}>
              <thead>
                <tr>
                  <td />
                  {cols.map((r) => (
                    <th key={r.key} scope="col" className={cell(r)}>
                      <span className={topKeys.has(r.key) ? "cmp-pill is-top" : "cmp-pill"}>
                        {tied(rankOf.get(r.key)!) ? "공동 " : ""}
                        {rankOf.get(r.key)}순위
                      </span>
                      <span className="cmp-name">{r.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">경쟁 상황과 AI 추천 현황<small>1등 쏠림이 적을수록 유리</small></th>
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
                      <Win on={winFewest.has(r.key)} />
                      <b className={`cmp-times idx-${r.tier}`}>{TIER_LABEL[r.tier]}</b>
                      <Seats rate={r.leaderRate} label={seatCaption(r.leaderRate)} />
                      <span className="seat-cap">{seatCaption(r.leaderRate)}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">1등과 2등의 차이<small>붙어 있을수록 유리</small></th>
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
                      <Win on={winClose.has(r.key)} />
                      {gapText(r)}
                      <span className="cmp-sub">
                        1등 {timesText(r.leaderRate)}, 2등 {timesText(r.secondRate)}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">같은 1등을 가장 많이 추천한 AI<small>적을수록(의견이 갈릴수록) 유리</small></th>
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
                      <Win on={winSplit.has(r.key)} />
                      {r.aiCount}곳 중 <b>{r.agree}곳</b>
                      <span className="cmp-sub">{r.agree * 2 <= r.aiCount ? "AI마다 1등이 달라요" : "AI 대부분이 같은 1등을 꼽아요"}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">GenRank.com이 살펴본 브랜드<small>참고</small></th>
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
                      {r.brands}개
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">AI에게 물은 질문<small>많을수록 믿을 만해요</small></th>
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
                      {r.questions}개{r.lowData && <span className="tag tag-low">데이터 적음</span>}
                    </td>
                  ))}
                </tr>
                <tr className="cmp-links">
                  <td />
                  {cols.map((r) => (
                    <td key={r.key} className={cell(r)}>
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
