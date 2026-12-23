"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, timesText, type Tier } from "@/lib/opportunity";
import Seats from "./Seats";
import MethodButton from "./MethodButton";
import SeatKey from "./SeatKey";
import CountUp from "./CountUp";
import { weekLabel } from "@/lib/week";
import { CompareDialog, CompareTray, MAX_COMPARE } from "./Compare";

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

export default function Explorer({ rows, updatedAt, week }: { rows: Row[]; updatedAt: string | null; week: string | null }) {
  // 측정 주가 아직 최신 주로 바뀌지 않은 업종 (매일 자동 계산이 차례로 바꾼다)
  const isOld = (r: Row) => !!week && r.week !== week;
  const oldCount = rows.filter(isOld).length;
  const [q, setQ] = useState("");
  const [root, setRoot] = useState("");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [sort, setSort] = useState<Sort>("open");
  const [hideLow, setHideLow] = useState(false);

  // 비교: 담은 업종 키(순서 유지), 비교 창 열림
  const [picked, setPicked] = useState<string[]>([]);
  const [cmpOpen, setCmpOpen] = useState(false);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);
  const pickedRows = picked.map((k) => byKey.get(k)).filter((r): r is Row => !!r);
  const togglePick = (key: string) =>
    setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : p.length >= MAX_COMPARE ? p : [...p, key]));

  // 상세 페이지의 "빈자리 많은 업종 보기" 링크(?tier=open)로 들어오면 그 단계만 보여준다
  // 비교 주소(?cmp=a,b)로 들어오면 그 업종들을 담고 비교 창을 연다
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tier");
    if (t === "open" || t === "contested" || t === "locked") setTier(t);
    const keys = (sp.get("cmp") ?? "").split(",").filter((k) => byKey.has(k)).slice(0, MAX_COMPARE);
    if (keys.length) setPicked(keys);
    if (keys.length >= 2) setCmpOpen(true);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 담은 업종을 주소에 적어 두어, 주소를 보내면 같은 비교를 볼 수 있게 한다 (홈 화면에서만)
  useEffect(() => {
    if (!ready || window.location.pathname !== "/") return;
    const url = new URL(window.location.href);
    if (picked.length) url.searchParams.set("cmp", picked.join(","));
    else url.searchParams.delete("cmp");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [picked, ready]);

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
          <p className="ov-sub">
            {week ? (
              <>
                GenRank.com <b>{weekLabel(week)}</b> 데이터 기준이에요.
                {oldCount > 0 && <> 그중 {oldCount}개 업종은 아직 지난 데이터라 매일 차례로 바뀌어요.</>}
              </>
            ) : (
              <>매일 아침 새 업종이 계산돼서 조금씩 늘어나요.</>
            )}
          </p>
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
          다른 가게에 기회가 많아요. 고민 중인 업종이 여럿이면 오른쪽 <b>비교</b>를 눌러 2~3개를 나란히 볼 수 있어요.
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
        {shown.map((r) => {
          const on = picked.includes(r.key);
          const full = !on && picked.length >= MAX_COMPARE;
          return (
          <li key={r.key} className={on ? "entry entry-picked" : "entry"}>
            <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false}>
              <span className="c-nm">
                <span className="nm">{r.name}</span>
                <span className={`tag tag-${r.tier}`}>{TIER_LABEL[r.tier]}</span>
                {r.lowData && <span className="tag tag-low">데이터 적음</span>}
                {isOld(r) && <span className="tag tag-low">지난 데이터</span>}
                {r.regions > 0 && <span className="tag tag-region">지역별 보기</span>}
                <span className="pr">{r.parent}</span>
              </span>
              <span className="c-seats">
                <Seats rate={r.leaderRate} label={`10번 중 1등 브랜드 추천 ${timesText(r.leaderRate)}`} />
              </span>
              <span className={`c-idx r times idx-${r.tier}`}>
                <small>10번 중</small> {timesText(r.leaderRate)}
              </span>
            </Link>
            <button
              type="button"
              className="cmp-toggle"
              aria-pressed={on}
              disabled={full}
              title={full ? `${MAX_COMPARE}개까지 비교할 수 있어요` : undefined}
              aria-label={on ? `${r.name} 비교에서 빼기` : `${r.name} 비교에 담기`}
              onClick={() => togglePick(r.key)}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden focusable="false">
                {on ? (
                  <path d="M2.5 7.4 5.6 10.3 11.5 3.8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <path d="M7 2.5v9M2.5 7h9" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                )}
              </svg>
              {on ? "담음" : "비교"}
            </button>
          </li>
          );
        })}
        {shown.length === 0 && <li className="empty">조건에 맞는 업종이 없어요. 검색어나 분야를 바꿔 보세요.</li>}
      </ol>

      <CompareTray
        picked={pickedRows}
        onRemove={togglePick}
        onClear={() => setPicked([])}
        onOpen={() => setCmpOpen(true)}
      />
      <CompareDialog open={cmpOpen && pickedRows.length >= 2} rows={pickedRows} week={week} onClose={() => setCmpOpen(false)} />

      <p className="list-note">
        실제로는 AI 6곳에 4주 동안 수십 번 물은 결과를 10번 기준으로 바꾼 값이에요. 횟수와 단계 구분은 이 서비스가
        GenRank.com 데이터로 계산했어요. <MethodButton>계산 방법 보기</MethodButton>
        {updatedAt && <> (마지막 계산 {new Date(updatedAt).toLocaleDateString("ko-KR")})</>}
      </p>
    </section>
  );
}
