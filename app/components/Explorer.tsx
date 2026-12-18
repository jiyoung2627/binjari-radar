"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, timesText, type Tier } from "@/lib/opportunity";
import Seats from "./Seats";
import MethodButton from "./MethodButton";
import SeatKey from "./SeatKey";
import CountUp from "./CountUp";

type Sort = "open" | "locked" | "data";

/** 분포 막대: 단계별 업종 수 비율만큼 초록→노랑→빨강, 경계는 부드럽게 섞는다 */
function gradStyle(c: Record<Tier, number>, total: number): React.CSSProperties {
  if (!total) return {};
  const a = (c.open / total) * 100;
  const b = ((c.open + c.contested) / total) * 100;
  const blend = 4; // 경계에서 섞이는 폭(%)
  const stops = [
    `var(--open) 0%`,
    `var(--open) ${Math.max(0, a - blend)}%`,
    `var(--contested) ${Math.min(100, a + blend)}%`,
    `var(--contested) ${Math.max(0, b - blend)}%`,
    `var(--locked) ${Math.min(100, b + blend)}%`,
    `var(--locked) 100%`,
  ];
  return { background: `linear-gradient(90deg, ${stops.join(", ")})` };
}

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

  // 처음 열 때는 가만히, 사용자가 거르기를 바꿨을 때만 목록에 움직임을 준다
  const [filtered, setFiltered] = useState(false);
  useEffect(() => {
    setFiltered((f) => f || tier !== "all" || root !== "" || sort !== "open" || hideLow);
  }, [tier, root, sort, hideLow]);

  const tabs: { t: Tier | "all"; n: number; label: string }[] = [
    { t: "all", n: rows.length, label: "전체" },
    { t: "open", n: counts.open, label: TIER_LABEL.open },
    { t: "contested", n: counts.contested, label: TIER_LABEL.contested },
    { t: "locked", n: counts.locked, label: TIER_LABEL.locked },
  ];

  return (
    <section aria-label="업종 목록">
      <div className="overview">
        <div className="overview-head">
          <p className="overview-title">
            <span className="ov-label">지금까지 살펴본 업종</span>
            <span className="ov-num">
              <CountUp to={rows.length} />개
            </span>
          </p>
          <p className="ov-sub">매일 아침 새 업종이 계산돼서 조금씩 늘어나요.</p>
        </div>
        <div className="grad" aria-hidden style={gradStyle(counts, rows.length)}>
          {(["open", "contested", "locked"] as Tier[]).map((t) =>
            counts[t] ? (
              <span key={t} className="grad-seg" style={{ flexGrow: counts[t] }}>
                {Math.round((counts[t] / rows.length) * 100)}%
              </span>
            ) : null,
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

      <div className="list-intro">
        <p>
          손님이 AI에게 이 업종을 추천해 달라고 <b>10번</b> 물었을 때, <b>1등 브랜드가 몇 번 추천되는지</b>예요. 적을수록
          다른 가게에 기회가 많아요.
        </p>
        <SeatKey />
      </div>

      <ol
        key={`${tier}-${root}-${sort}-${hideLow}`}
        className={filtered ? "ledger ledger-anim" : "ledger"}
        aria-label={`업종 ${shown.length}개`}
      >
        <li className="ledger-head" aria-hidden>
          <span>업종</span>
          <span>AI에게 10번 물었을 때</span>
          <span className="r">1등 브랜드 추천</span>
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
                <Seats rate={r.leaderRate} label={`10번 중 1등 브랜드 추천 ${timesText(r.leaderRate)}`} />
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
        실제로는 AI 6곳에 4주 동안 수십 번 물은 결과를 10번 기준으로 바꾼 값이에요. 횟수와 단계 구분은 이 서비스가
        GenRank.com 데이터로 계산했어요. <MethodButton>계산 방법 보기</MethodButton>
        {updatedAt && <> (마지막 계산 {new Date(updatedAt).toLocaleDateString("ko-KR")})</>}
      </p>
    </section>
  );
}
