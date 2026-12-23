"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { TIER_LABEL, seatCaption, type Tier } from "@/lib/opportunity";
import { searchRows } from "@/lib/search";

export type SearchItem = { key: string; name: string; parent: string; tier: Tier; leaderRate: number };

const POPULAR = ["카페", "미용실", "헬스장", "치과", "꽃집", "치킨집"];

/** 목록에 검색어를 넘기고 목록으로 내려간다 (Explorer가 이 신호를 받는다) */
export function showInList(q: string) {
  window.dispatchEvent(new CustomEvent("binjari:search", { detail: q }));
  document.getElementById("list")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** 첫 화면의 "내 업종 찾기": 입력하면 바로 아래에 맞는 업종이 뜨고, 누르면 업종 창이 열린다 */
export default function HeroSearch({ items }: { items: SearchItem[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  // 업종을 골라 창을 열면 결과 목록을 접는다. 다시 입력하거나 검색창을 누르면 펼친다
  const [folded, setFolded] = useState(false);
  const listId = useId();
  const hits = useMemo(() => (q.trim() ? searchRows(items, q).slice(0, 6) : []), [items, q]);
  const all = useMemo(() => (q.trim() ? searchRows(items, q).length : 0), [items, q]);

  const open = (key: string) => {
    setFolded(true);
    router.push(`/c/${encodeURIComponent(key)}`, { scroll: false });
  };

  return (
    <div className="hs">
      <label className="hs-label" htmlFor={`${listId}-input`}>
        창업하려는 업종을 찾아보세요
      </label>
      <div className="hs-box">
        <svg className="hs-icon" width="20" height="20" viewBox="0 0 20 20" aria-hidden focusable="false">
          <circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m13 13 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id={`${listId}-input`}
          className="hs-input"
          type="search"
          autoComplete="off"
          placeholder="예: 카페, 미용실, 헬스장"
          value={q}
          role="combobox"
          aria-expanded={hits.length > 0 && !folded}
          aria-controls={listId}
          onFocus={() => setFolded(false)}
          aria-activedescendant={hits[active] ? `${listId}-${active}` : undefined}
          onChange={(e) => {
            setQ(e.target.value);
            setFolded(false);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, hits.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && hits[active]) {
              e.preventDefault();
              open(hits[active].key);
            } else if (e.key === "Escape") {
              setQ("");
            }
          }}
        />
      </div>

      {!q.trim() && (
        <div className="hs-popular">
          <span>많이 찾는 업종</span>
          {POPULAR.map((p) => (
            <button key={p} type="button" className="hs-chip" onClick={() => setQ(p)}>
              {p}
            </button>
          ))}
        </div>
      )}

      {q.trim() && !folded && (
        <div className="hs-results">
          {hits.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="찾은 업종">
              {hits.map((r, i) => (
                <li key={r.key} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <Link
                    href={`/c/${encodeURIComponent(r.key)}`}
                    scroll={false}
                    className={i === active ? "hs-hit is-active" : "hs-hit"}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => setFolded(true)}
                  >
                    <span className="hs-name">
                      {r.name}
                      <small>{r.parent}</small>
                    </span>
                    <span className={`hs-times idx-${r.tier}`}>
                      {TIER_LABEL[r.tier]}
                      <small>{seatCaption(r.leaderRate)}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hs-empty">
              &lsquo;{q.trim()}&rsquo;에 맞는 업종을 아직 찾지 못했어요. 더 짧거나 비슷한 말로 찾아보세요. (예: 카페, 학원, 병원)
            </p>
          )}
          {all > hits.length && (
            <button type="button" className="hs-more" onClick={() => showInList(q.trim())}>
              맞는 업종 {all}개를 목록에서 모두 보기
            </button>
          )}
        </div>
      )}
    </div>
  );
}
