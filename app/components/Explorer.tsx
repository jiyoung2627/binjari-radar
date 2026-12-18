"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, type Tier } from "@/lib/opportunity";

type Sort = "open" | "locked" | "data";

const pct = (x: number) => Math.round(x * 100);

export default function Explorer({ rows, updatedAt }: { rows: Row[]; updatedAt: string | null }) {
  const [q, setQ] = useState("");
  const [root, setRoot] = useState<string | null>(null);
  const [parent, setParent] = useState("");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [sort, setSort] = useState<Sort>("open");
  const [hideLow, setHideLow] = useState(false);

  const roots = useMemo(() => [...new Set(rows.map((r) => r.root))].sort(), [rows]);
  const parents = useMemo(
    () => [...new Set(rows.filter((r) => !root || r.root === root).map((r) => r.parent))].sort((a, b) => a.localeCompare(b, "ko")),
    [rows, root],
  );

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (!root || r.root === root) &&
        (!parent || r.parent === parent) &&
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
  }, [rows, q, root, parent, tier, sort, hideLow]);

  const counts = useMemo(() => {
    const c = { open: 0, contested: 0, locked: 0 };
    rows.forEach((r) => c[r.tier]++);
    return c;
  }, [rows]);

  return (
    <section aria-label="업종 목록">
      <div className="summary" role="group" aria-label="단계별 업종 수 (누르면 거르기)">
        <button className="sum" aria-pressed={tier === "all"} onClick={() => setTier("all")}>
          <b>{rows.length}</b>전체 업종
        </button>
        {(["open", "contested", "locked"] as Tier[]).map((t) => (
          <button key={t} className={`sum sum-${t}`} aria-pressed={tier === t} onClick={() => setTier(tier === t ? "all" : t)}>
            <b>{counts[t]}</b>{TIER_LABEL[t]}
          </button>
        ))}
      </div>

      <div className="controls">
        <input
          className="search"
          type="search"
          placeholder="업종 검색 (예: 미용실, 치과, 카페)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="업종 검색"
        />
        <select className="select" value={parent} onChange={(e) => setParent(e.target.value)} aria-label="세부 분야">
          <option value="">모든 세부 분야</option>
          {parents.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select className="select" value={tier} onChange={(e) => setTier(e.target.value as Tier | "all")} aria-label="단계로 거르기">
          <option value="all">모든 단계</option>
          <option value="open">{TIER_LABEL.open}</option>
          <option value="contested">{TIER_LABEL.contested}</option>
          <option value="locked">{TIER_LABEL.locked}</option>
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="정렬">
          <option value="open">빈자리 많은 순</option>
          <option value="locked">강자 뚜렷한 순</option>
          <option value="data">데이터 많은 순</option>
        </select>
      </div>

      <div className="chips" role="group" aria-label="분야">
        <button className="chip" aria-pressed={root === null} onClick={() => { setRoot(null); setParent(""); }}>
          전체
        </button>
        {roots.map((r) => (
          <button key={r} className="chip" aria-pressed={root === r} onClick={() => { setRoot(r); setParent(""); }}>
            {r}
          </button>
        ))}
        <label className="toggle">
          <input type="checkbox" checked={hideLow} onChange={(e) => setHideLow(e.target.checked)} /> 데이터 적은 업종 숨기기
        </label>
      </div>

      <p className="result-meta">
        업종 {shown.length}개 · 빈자리 지수는 이 서비스가 계산한 값이에요 (<Link href="/method">계산 방법</Link>)
        {updatedAt && <> · {new Date(updatedAt).toLocaleDateString("ko-KR")} 계산</>}
      </p>

      <div className="grid">
        {shown.map((r) => (
          <Link key={r.key} href={`/c/${encodeURIComponent(r.key)}`} className="card">
            <div className="card-top">
              <div>
                <div className="parent">{r.parent}</div>
                <h3>{r.name}</h3>
                <span className={`badge tier-${r.tier}`} style={{ marginTop: 8 }}>
                  {TIER_LABEL[r.tier]}
                </span>
                {r.lowData && <span className="badge low">데이터 적음</span>}
              </div>
              <div className="index-num">
                {r.index}
                <small>빈자리 지수</small>
              </div>
            </div>
            <div className="bar" aria-hidden>
              <span className={`fill-${r.tier}`} style={{ width: `${Math.max(4, r.index)}%` }} />
            </div>
            <div className="facts">
              <span>AI 답변 100번 중 1위 브랜드 {pct(r.leaderRate)}번</span>
              <span>같은 1위 꼽은 AI {r.agree}/{r.aiCount}곳</span>
            </div>
          </Link>
        ))}
      </div>

      {shown.length === 0 && <p className="result-meta">조건에 맞는 업종이 없어요.</p>}
    </section>
  );
}
