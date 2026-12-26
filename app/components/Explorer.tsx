"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Row } from "@/lib/data";
import { TIER_LABEL, changeText, seatCaption, type Tier } from "@/lib/opportunity";
import Seats from "./Seats";
import MethodButton from "./MethodButton";
import SeatKey from "./SeatKey";
import CountUp from "./CountUp";
import { weekLabel } from "@/lib/week";
import { CompareDialog, CompareTray, MAX_COMPARE } from "./Compare";
import { searchRows } from "@/lib/search";
import SavedStrip from "./SavedStrip";

type Sort = "mix" | "open" | "locked" | "data" | "change";

/** 글자로 정한 섞기 씨앗 (서버와 브라우저가 같은 순서를 만들게) */
function seedFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 씨앗이 같으면 늘 같은 순서로 섞는다 */
function shuffled<T>(list: T[], seed: number): T[] {
  const out = [...list];
  // mulberry32: 짧고 고르게 섞이는 난수
  let a = seed | 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 서버와 브라우저가 늘 같은 글자를 만들도록, 한국 시간 날짜를 직접 만든다 */
function kstDate(iso: string) {
  const d = new Date(Date.parse(iso) + 9 * 3600_000);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}
type Kind = "store" | "product" | "all";

/** 가게·서비스 창업 업종인지(서비스 분야), 제품 브랜드인지 */
const isStore = (r: Row) => r.root === "서비스";
const KINDS: { k: Kind; label: string }[] = [
  { k: "store", label: "가게·서비스 창업" },
  { k: "product", label: "제품 브랜드" },
  { k: "all", label: "전체" },
];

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
  // 처음에는 섞어서: 한 단계만 몰려 보이지 않게
  const [sort, setSort] = useState<Sort>("mix");
  // 섞는 순서: 서버와 첫 화면은 측정 주로 정한 같은 순서, 화면이 뜬 뒤 방문마다 새로 섞는다
  const [shuffleSeed, setShuffleSeed] = useState(() => seedFrom(week ?? "binjari"));
  useEffect(() => setShuffleSeed(Math.floor(Math.random() * 2 ** 31)), []);
  const [hideLow, setHideLow] = useState(false);
  // 처음에는 가게·서비스 창업 업종부터 (그런 업종이 없으면 전체)
  const [kind, setKind] = useState<Kind>(() => (rows.some(isStore) ? "store" : "all"));

  // 종류(가게·서비스 / 제품)에 맞는 업종만. 단계 수, 분포 막대, 분야 목록이 모두 이걸 따른다
  const kindRows = useMemo(
    () => rows.filter((r) => kind === "all" || (kind === "store" ? isStore(r) : !isStore(r))),
    [rows, kind],
  );
  const kindCount = useMemo(() => ({ store: rows.filter(isStore).length, product: rows.filter((r) => !isStore(r)).length, all: rows.length }), [rows]);

  // 첫 화면 검색창의 "목록에서 모두 보기": 검색어를 받아 전체 종류에서 찾는다
  useEffect(() => {
    const on = (e: Event) => {
      setQ((e as CustomEvent<string>).detail);
      setKind("all");
      setTier("all");
      setRoot("");
    };
    // 업종 창의 "둘러보기": 그 단계로 거르고 목록으로 내려간다
    const onTier = (e: Event) => {
      const t = (e as CustomEvent<Tier>).detail;
      setTier(t);
      setRoot("");
      setQ("");
      setTimeout(() => document.getElementById("list")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    };
    window.addEventListener("binjari:search", on);
    window.addEventListener("binjari:tier", onTier);
    return () => {
      window.removeEventListener("binjari:search", on);
      window.removeEventListener("binjari:tier", onTier);
    };
  }, []);

  // 지난주 대비: 1등 쏠림이 줄어든(새 가게에 유리해진) 업종과 커진 업종 수
  const hasChange = kindRows.some((r) => r.change !== null);
  const down = kindRows.filter((r) => (r.change ?? 0) < 0).length;
  const up = kindRows.filter((r) => (r.change ?? 0) > 0).length;

  // 비교: 담은 업종 키(순서 유지), 비교 창 열림
  const [picked, setPicked] = useState<string[]>([]);
  const [cmpOpen, setCmpOpen] = useState(false);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);
  const pickedRows = picked.map((k) => byKey.get(k)).filter((r): r is Row => !!r);
  const togglePick = (key: string) =>
    setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : p.length >= MAX_COMPARE ? p : [...p, key]));

  // 업종 창의 "이 업종 비교에 담기": 빼지는 않고 담기만 한다. 결과를 창에 알려 준다
  useEffect(() => {
    const on = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      if (!byKey.has(key)) return;
      setPicked((p) => {
        const ok = p.includes(key) || p.length < MAX_COMPARE;
        setTimeout(() => window.dispatchEvent(new CustomEvent("binjari:picked", { detail: { key, ok } })), 0);
        return ok && !p.includes(key) ? [...p, key] : p;
      });
    };
    window.addEventListener("binjari:pick", on);
    return () => window.removeEventListener("binjari:pick", on);
  }, [byKey]);

  // 상세 페이지의 "빈자리 많은 업종 보기" 링크(?tier=open)로 들어오면 그 단계만 보여준다
  // 비교 주소(?cmp=a,b)로 들어오면 그 업종들을 담고 비교 창을 연다
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tier");
    if (t === "open" || t === "contested" || t === "locked") {
      setTier(t);
      // 업종 창의 "둘러보기"로 왔으면 걸러진 목록이 바로 보이게 내려간다
      setTimeout(() => document.getElementById("list")?.scrollIntoView({ block: "start" }), 50);
    }
    const keys = (sp.get("cmp") ?? "").split(",").filter((k) => byKey.has(k)).slice(0, MAX_COMPARE);
    if (keys.length) setPicked(keys);
    if (keys.length >= 2) setCmpOpen(true);
    // 업종 창에서 담고 첫 화면으로 돌아온 경우: 이번 방문 동안 담아 둔 업종을 되살린다
    if (!keys.length) {
      try {
        const kept = JSON.parse(window.sessionStorage.getItem("binjari:picked") ?? "[]");
        if (Array.isArray(kept)) setPicked(kept.filter((k) => typeof k === "string" && byKey.has(k)).slice(0, MAX_COMPARE));
      } catch {
        /* 저장이 막힌 브라우저 */
      }
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 담은 업종을 주소에 적어 두어, 주소를 보내면 같은 비교를 볼 수 있게 한다 (홈 화면에서만)
  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem("binjari:picked", JSON.stringify(picked));
    } catch {
      /* 저장이 막힌 브라우저 */
    }
  }, [picked, ready]);
  useEffect(() => {
    if (!ready || window.location.pathname !== "/") return;
    const url = new URL(window.location.href);
    if (picked.length) url.searchParams.set("cmp", picked.join(","));
    else url.searchParams.delete("cmp");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [picked, ready]);

  // 분야: 지금 종류 안의 중간 분류(미용, 의료, 교육 …)
  const roots = useMemo(() => [...new Set(kindRows.map((r) => r.parent))].sort((a, b) => a.localeCompare(b, "ko")), [kindRows]);

  const counts = useMemo(() => {
    const c = { open: 0, contested: 0, locked: 0 };
    kindRows.forEach((r) => c[r.tier]++);
    return c;
  }, [kindRows]);

  const shown = useMemo(() => {
    const base = kindRows.filter(
      (r) => (!root || r.parent === root) && (tier === "all" || r.tier === tier) && (!hideLow || !r.lowData),
    );
    // 검색어가 있으면 잘 맞는 순서로 (흔히 쓰는 말도 찾음)
    if (q.trim()) return searchRows(base, q);
    if (sort === "change")
      return [...base].sort((a, b) => Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0) || (a.change ?? 0) - (b.change ?? 0));
    if (sort === "mix") return shuffled(base, shuffleSeed);
    const list = [...base];
    list.sort((a, b) =>
      sort === "open"
        ? b.index - a.index || b.questions - a.questions
        : sort === "locked"
          ? a.index - b.index
          : b.questions + b.regionalQuestions - (a.questions + a.regionalQuestions),
    );
    return list;
  }, [kindRows, q, root, tier, sort, hideLow, shuffleSeed]);

  // 처음 열 때는 가만히, 사용자가 거르기를 바꿨을 때만 목록에 움직임을 준다
  const [filtered, setFiltered] = useState(false);
  useEffect(() => {
    setFiltered((f) => f || tier !== "all" || root !== "" || sort !== "mix" || hideLow || kind !== "store");
  }, [tier, root, sort, hideLow, kind]);

  const tabs: { t: Tier | "all"; n: number; label: string }[] = [
    { t: "all", n: kindRows.length, label: "전체" },
    { t: "open", n: counts.open, label: TIER_LABEL.open },
    { t: "contested", n: counts.contested, label: TIER_LABEL.contested },
    { t: "locked", n: counts.locked, label: TIER_LABEL.locked },
  ];

  return (
    <section aria-label="업종 목록" id="list">
      <SavedStrip
        rows={rows}
        week={week}
        onCompare={(keys) => {
          setPicked(keys);
          setCmpOpen(true);
        }}
      />
      <div className="kinds" role="group" aria-label="업종 종류">
        {KINDS.map(({ k, label }) => (
          <button
            key={k}
            type="button"
            className="kind"
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              setRoot("");
            }}
          >
            {label} <b>{kindCount[k]}</b>
          </button>
        ))}
      </div>
      <div className="overview">
        <div className="overview-head">
          <p className="overview-title">
            <span className="ov-label">
              {kind === "store" ? "가게·서비스 창업 업종" : kind === "product" ? "제품 브랜드 업종" : "지금까지 살펴본 업종"}
            </span>
            <span className="ov-num">
              <CountUp to={kindRows.length} />개
            </span>
          </p>
          <p className="ov-sub">
            {week ? (
              <>
                GenRank.com <b>{weekLabel(week)}</b> 데이터 기준이에요.
                {oldCount > 0 && <> 그중 {oldCount}개 업종은 아직 지난 데이터라 매일 차례로 바뀌어요.</>}
                {hasChange && (down > 0 || up > 0) && (
                  <>
                    {" "}
                    지난주보다 1등 쏠림이 <b className="idx-open">줄어든 업종 {down}개</b>, <b className="idx-locked">커진 업종 {up}개</b>
                    예요.{" "}
                    <button type="button" className="link-button" onClick={() => setSort("change")}>
                      바뀐 업종 먼저 보기
                    </button>
                  </>
                )}
              </>
            ) : (
              <>출처: GenRank.com. 새 주 데이터가 나오면 자동으로 다시 계산해요.</>
            )}
          </p>
        </div>
        <div className="grad" aria-hidden style={gradStyle(counts, kindRows.length)}>
          {(["open", "contested", "locked"] as Tier[]).map((t) =>
            counts[t] ? (
              <span key={t} className="grad-seg" style={{ flexGrow: counts[t] }}>
                {Math.round((counts[t] / kindRows.length) * 100)}%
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
          <option value="mix">섞어서 보기</option>
          <option value="open">빈자리 많은 순</option>
          <option value="locked">빈자리 적은 순</option>
          <option value="data">데이터 많은 순</option>
          {hasChange && <option value="change">지난주보다 많이 바뀐 순</option>}
        </select>
        <label className="check">
          <input type="checkbox" checked={hideLow} onChange={(e) => setHideLow(e.target.checked)} />
          데이터 적은 업종 숨기기
        </label>
      </div>

      <div className="list-intro">
        <p>
          <b>AI 추천 현황</b>은 AI가 이 업종을 10번 추천할 때 1등 브랜드가 나온 만큼 칸이 찬 그림이에요. 칸이 적게 찰수록
          다른 가게에 기회가 많아서 <b>경쟁 상황</b>이 &lsquo;빈자리 많음&rsquo;에 가까워요. 고민 중인 업종이 여럿이면 오른쪽 <b>비교</b>를 눌러 2~3개를 나란히 볼 수 있고, 그 아래 <b>원본</b>을 누르면 GenRank.com 업종 페이지가 열려요.
        </p>
        <SeatKey />
      </div>

      <ol
        key={`${kind}-${tier}-${root}-${sort}-${hideLow}`}
        className={filtered ? "ledger ledger-anim" : "ledger"}
        aria-label={`업종 ${shown.length}개`}
      >
        <li className="ledger-head" aria-hidden>
          <span>업종</span>
          <span>AI 추천 현황</span>
          <span className="r">경쟁 상황</span>
        </li>
        {shown.map((r) => {
          const on = picked.includes(r.key);
          const full = !on && picked.length >= MAX_COMPARE;
          return (
          <li key={r.key} className={on ? "entry entry-picked" : "entry"}>
            <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false}>
              <span className="c-nm">
                <span className="nm">{r.name}</span>
                {r.lowData && <span className="tag tag-low">데이터 적음</span>}
                {isOld(r) && <span className="tag tag-low">지난 데이터</span>}
                {r.regions > 0 && <span className="tag tag-region">지역별 보기</span>}
                <span className="pr">{r.parent}</span>
              </span>
              <span className="c-seats">
                <Seats rate={r.leaderRate} label={seatCaption(r.leaderRate)} />
                <span className="seat-cap">{seatCaption(r.leaderRate)}</span>
                {r.change !== null && r.change !== 0 && (
                  <span className={r.change > 0 ? "chg chg-up" : "chg chg-down"}>{changeText(r.change)}</span>
                )}
              </span>
              <span className={`c-idx r verdict idx-${r.tier}`}>{TIER_LABEL[r.tier]}</span>
            </Link>
            <div className="entry-side">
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
            <a
              className="entry-src"
              href={`https://www.genrank.com/ko-kr/c/${encodeURIComponent(r.key)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${r.name} GenRank.com 원본 페이지 (새 창)`}
            >
              원본
            </a>
            </div>
          </li>
          );
        })}
        {shown.length === 0 && (
          <li className="empty">
            조건에 맞는 업종이 없어요. 검색어나 분야를 바꿔 보세요.
            {kind !== "all" && (
              <>
                {" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setKind("all");
                    setRoot("");
                    setTier("all");
                  }}
                >
                  전체 종류에서 찾기
                </button>
              </>
            )}
          </li>
        )}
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
        {updatedAt && <> (마지막 계산 {kstDate(updatedAt)})</>}
      </p>
    </section>
  );
}
