"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, timesText, type Tier } from "@/lib/opportunity";
import Seats from "./Seats";
import MethodButton from "./MethodButton";

type Sort = "open" | "locked" | "data";

export default function Explorer({ rows, updatedAt }: { rows: Row[]; updatedAt: string | null }) {
  const [q, setQ] = useState("");
  const [root, setRoot] = useState("");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [sort, setSort] = useState<Sort>("open");
  const [hideLow, setHideLow] = useState(false);

  // 상세 페이지의 "빈자리 많은 업종 보기" 링크(?tier=open)로 들어오면 그 단계만 보여준다
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tier");
    if (t === "open" || t === "contested" || t === "locked") setTier(t);
  }, []);

  const roots = useMemo(() => [...new Set(rows.map((r) => r.root))].sort((a, b) => a.localeCompare(b, "ko")), [rows]);

  const counts = useMemo(() => {
    const c = { open: 0, contested: 0, locked: 0 };
    rows.forEach((r) => c[r.tier]++);
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (!root || r.root === root) &&
        (tier === "all" || r.tier === tier) &&
        (!hideLow || !r.lowData) &&
        (!query || r.name.toLowerCase().includes(query) || r.parent.toLowerCase().includes(query)),
    );
    list.sort((a, b) =>
      sort === "open"
        ? b.index - a.index || b.questions - a.questions
        : sort === "locked"
          ? a.index - b.index
          : b.questions + b.regionalQuestions - (a.questions + a.regionalQuestions),
    );
    return list;
  }, [rows, q, root, tier, sort, hideLow]);

  const tabs: { t: Tier | "all"; n: number; label: string }[] = [
    { t: "all", n: rows.length, label: "전체" },
    { t: "open", n: counts.open, label: TIER_LABEL.open },
    { t: "contested", n: counts.contested, label: TIER_LABEL.contested },
    { t: "locked", n: counts.locked, label: TIER_LABEL.locked },
  ];

  return (
    <section aria-label="업종 목록">
      <div className="overview">
        <p className="overview-title">
          지금까지 살펴본 업종 <b>{rows.length}개</b>
        </p>
        <div className="dist" aria-hidden>
          {(["open", "contested", "locked"] as Tier[]).map((t) =>
            counts[t] ? <span key={t} className={`dist-${t}`} style={{ flexGrow: counts[t] }} /> : null,
          )}
        </div>
        <div className="tiers" role="group" aria-label="단계로 거르기">
          {tabs.map(({ t, n, label }) => (
            <button key={t} className={`tier-tab t-${t}`} aria-pressed={tier === t} onClick={() => setTier(t)}>
              {t !== "all" && <i className={`dot dot-${t}`} aria-hidden />}
              <span className="tl">{label}</span>
              <b>{n}개</b>
            </button>
          ))}
        </div>
      </div>

      <div className="tools">
        <input
          className="search"
          type="search"
          placeholder="업종 이름으로 찾기 (예: 미용실, 카페)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="업종 이름으로 찾기"
        />
        <select className="select" value={root} onChange={(e) => setRoot(e.target.value)} aria-label="분야">
          <option value="">모든 분야</option>
          {roots.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="정렬">
          <option value="open">빈자리 많은 순</option>
          <option value="locked">빈자리 적은 순</option>
          <option value="data">데이터 많은 순</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={hideLow} onChange={(e) => setHideLow(e.target.checked)} />
          데이터 적은 업종 숨기기
        </label>
      </div>

      <ol className="ledger" aria-label={`업종 ${shown.length}개`}>
        <li className="ledger-head" aria-hidden>
          <span>업종</span>
          <span>AI에게 10번 물었을 때 1위 브랜드가 나온 자리</span>
          <span className="r">1위 브랜드 등장</span>
        </li>
        {shown.map((r) => (
          <li key={r.key} className="entry">
            <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false}>
              <span className="c-nm">
                <span className="nm">{r.name}</span>
                <span className={`tag tag-${r.tier}`}>{TIER_LABEL[r.tier]}</span>
                {r.lowData && <span className="tag tag-low">데이터 적음</span>}
                <span className="pr">{r.parent}</span>
              </span>
              <span className="c-seats">
                <Seats rate={r.leaderRate} label={`1위 브랜드 언급률 ${Math.round(r.leaderRate * 100)}%`} />
              </span>
              <span className={`c-idx r times idx-${r.tier}`}>
                <small>10번 중</small> {timesText(r.leaderRate)}
              </span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="empty">조건에 맞는 업종이 없어요. 검색어나 분야를 바꿔 보세요.</li>}
      </ol>

      <p className="list-note">
        10번 중 몇 번인지와 단계 구분은 이 서비스가 GenRank.com 데이터로 계산한 값이에요. 적게 나올수록 빈자리가
        많아요. <MethodButton>계산 방법 보기</MethodButton>
        {updatedAt && <> (마지막 계산 {new Date(updatedAt).toLocaleDateString("ko-KR")})</>}
      </p>
    </section>
  );
}
