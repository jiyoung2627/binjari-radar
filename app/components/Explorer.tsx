"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TIER_LABEL, type CategoryResult, type Excluded, type Tier } from "@/lib/opportunity";

type Props = {
  results: CategoryResult[];
  parents: { key: string; name: string }[];
  excluded: Excluded[];
};

type Sort = "open" | "locked" | "questions";

export default function Explorer({ results, parents, excluded }: Props) {
  const [q, setQ] = useState("");
  const [parent, setParent] = useState<string | null>(null);
  const [tier, setTier] = useState<Tier | "all">("all");
  const [sort, setSort] = useState<Sort>("open");

  const parentName = useMemo(() => new Map(parents.map((p) => [p.key, p.name])), [parents]);

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = results.filter(
      (r) =>
        (!parent || r.parentKey === parent) &&
        (tier === "all" || r.tier === tier) &&
        (!query || r.name.toLowerCase().includes(query) || (parentName.get(r.parentKey ?? "") ?? "").includes(query)),
    );
    list.sort((a, b) =>
      sort === "open" ? b.index - a.index : sort === "locked" ? a.index - b.index : b.questions - a.questions,
    );
    return list;
  }, [results, q, parent, tier, sort, parentName]);

  return (
    <section aria-label="업종 목록">
      <div className="controls">
        <input
          className="search"
          type="search"
          placeholder="업종 검색 (예: 카페, 치과, 이사)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="업종 검색"
        />
        <select className="select" value={tier} onChange={(e) => setTier(e.target.value as Tier | "all")} aria-label="단계로 거르기">
          <option value="all">모든 단계</option>
          <option value="open">{TIER_LABEL.open}</option>
          <option value="contested">{TIER_LABEL.contested}</option>
          <option value="locked">{TIER_LABEL.locked}</option>
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="정렬">
          <option value="open">빈자리 많은 순</option>
          <option value="locked">강자 뚜렷한 순</option>
          <option value="questions">데이터 많은 순</option>
        </select>
      </div>

      <div className="chips" role="group" aria-label="분야">
        <button className="chip" aria-pressed={parent === null} onClick={() => setParent(null)}>
          전체
        </button>
        {parents.map((p) => (
          <button key={p.key} className="chip" aria-pressed={parent === p.key} onClick={() => setParent(p.key)}>
            {p.name}
          </button>
        ))}
      </div>

      <p className="result-meta">
        업종 {shown.length}개 · 빈자리 지수는 이 서비스가 계산한 값이에요 (<Link href="/method">계산 방법</Link>)
      </p>

      <div className="grid">
        {shown.map((r) => (
          <Link key={r.key} href={`/c/${encodeURIComponent(r.key)}`} className="card">
            <div className="card-top">
              <div>
                <div className="parent">{parentName.get(r.parentKey ?? "") ?? ""}</div>
                <h3>{r.name}</h3>
                <span className={`badge tier-${r.tier}`} style={{ marginTop: 8 }}>
                  {TIER_LABEL[r.tier]}
                </span>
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
              <span>상위 3곳 중 1위 비중 {Math.round(r.topShare * 100)}%</span>
              <span>질문 {r.questions}개</span>
            </div>
          </Link>
        ))}
      </div>

      {shown.length === 0 && <p className="result-meta">조건에 맞는 업종이 없어요.</p>}

      {excluded.length > 0 && (
        <details className="excluded">
          <summary>데이터가 적어 계산에서 뺀 업종 {excluded.length}개 보기</summary>
          <p>데이터가 적으면 숫자가 크게 흔들려서, 잘못된 &ldquo;빈자리&rdquo;로 보일 수 있어 뺐어요.</p>
          <ul>
            {excluded.map((x) => (
              <li key={x.key}>
                {x.name} — {x.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
