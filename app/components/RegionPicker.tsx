"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { RegionOption } from "@/lib/genrank";
import { TIER_LABEL, seatCaption, tierOf } from "@/lib/opportunity";
import { compareToNational, type RegionalMetrics } from "@/lib/regional";
import { weekLabel } from "@/lib/week";
import Seats from "./Seats";
import { josa } from "@/lib/josa";
import type { Tier } from "@/lib/opportunity";
import type { Shop } from "./RegionMap";

// 지도는 브라우저에서만 그린다 (서버에서는 자리만 잡아 둔다)
// 지도 코드를 못 받아 오면(예: 오래 열어 둔 창에서 사이트가 새로 배포된 경우) 빈칸 대신 안내를 보여 준다
function MapFailed() {
  return (
    <div className="region-map region-map-loading">
      지도를 불러오지 못했어요.{" "}
      <button type="button" className="link-button" onClick={() => window.location.reload()}>
        새로고침
      </button>
    </div>
  );
}
const RegionMap = dynamic(() => import("./RegionMap").catch(() => ({ default: MapFailed })), {
  ssr: false,
  loading: () => <div className="region-map region-map-loading">지도를 불러오는 중이에요…</div>,
});

/** 네이버 지도에서 가게 위치 찾기: "해운대구 모모스커피 마린시티점" */
const naverMap = (region: string, shop: string) =>
  `https://map.naver.com/p/search/${encodeURIComponent(`${region.split(" ").pop()} ${shop}`)}`;

type Answer = {
  region: string;
  question: string;
  week: string;
  fromWeek: string | null;
  toWeek: string | null;
  metrics: RegionalMetrics | null;
};

/** 업종 창 안에서 창업할 지역을 고르면, 그 지역의 AI 추천 쏠림을 전국과 나란히 보여준다 */
export default function RegionPicker({
  leaf,
  regions,
  nationalRate,
}: {
  leaf: string;
  regions: RegionOption[];
  nationalRate: number;
}) {
  const [region, setRegion] = useState("");
  const [state, setState] = useState<{ status: "idle" | "loading" | "done" | "error"; data?: Answer; error?: string }>({
    status: "idle",
  });
  const asked = useRef(0);
  // 다시 시도 버튼, 오래 걸릴 때 안내
  const [retry, setRetry] = useState(0);
  const [slow, setSlow] = useState(false);
  // 불러온 지역의 경쟁 상황: 지도에 색으로 칠한다
  const [tiers, setTiers] = useState<Record<string, Tier>>({});
  // 데이터 없는 지역 핀을 눌렀을 때 알려 주기
  const [missing, setMissing] = useState("");
  // 이 지역에서 AI가 추천한 가게의 위치 (카카오 장소 검색, 실시간으로만 쓰고 저장하지 않음)
  const [shops, setShops] = useState<{ status: "idle" | "loading" | "done" | "off" | "error"; list: Shop[] }>({ status: "idle", list: [] });

  // 시·도별로 묶어서 고르기 쉽게
  const groups = useMemo(() => {
    const g = new Map<string, RegionOption[]>();
    for (const r of regions) g.set(r.sido, [...(g.get(r.sido) ?? []), r]);
    return [...g];
  }, [regions]);

  useEffect(() => {
    if (!region) return;
    let live = true;
    setShops({ status: "loading", list: [] });
    fetch(`/api/places?leaf=${encodeURIComponent(leaf)}&region=${encodeURIComponent(region)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((b: { enabled?: boolean; places?: Shop[] }) => {
        if (!live) return;
        if (b.enabled === false) setShops({ status: "off", list: [] });
        else setShops({ status: b.places ? "done" : "error", list: b.places ?? [] });
      })
      .catch(() => live && setShops({ status: "error", list: [] }));
    return () => {
      live = false;
    };
  }, [leaf, region]);

  useEffect(() => {
    if (!region) return;
    const id = ++asked.current;
    setState({ status: "loading" });
    setSlow(false);
    // 5초가 넘으면 기다리는 중이라고 알리고, 15초가 넘으면 멈추고 다시 시도하게 한다
    const ctrl = new AbortController();
    const slowTimer = setTimeout(() => id === asked.current && setSlow(true), 5000);
    const stopTimer = setTimeout(() => ctrl.abort(), 15000);
    fetch(`/api/region?leaf=${encodeURIComponent(leaf)}&region=${encodeURIComponent(region)}`, { signal: ctrl.signal })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (id !== asked.current) return;
        if (!r.ok) setState({ status: "error", error: body.error ?? "지역 데이터를 불러오지 못했어요." });
        else {
          setState({ status: "done", data: body as Answer });
          const t = (body as Answer).metrics?.tier;
          if (t) setTiers((x) => ({ ...x, [region]: t }));
        }
      })
      .catch((e) => {
        if (id !== asked.current) return;
        setState({
          status: "error",
          error:
            e?.name === "AbortError"
              ? "응답이 너무 늦어 멈췄어요. GenRank.com이 잠시 바쁠 수 있어요."
              : "지역 결과를 받지 못했어요. 인터넷 연결을 확인해 주세요.",
        });
      })
      .finally(() => {
        clearTimeout(slowTimer);
        clearTimeout(stopTimer);
        if (id === asked.current) setSlow(false);
      });
    return () => {
      clearTimeout(slowTimer);
      clearTimeout(stopTimer);
    };
  }, [leaf, region, retry]);

  const d = state.data;
  const m = d?.metrics;

  return (
    <div className="region">
      <label className="region-pick">
        <span>창업할 지역</span>
        <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">지역을 골라 주세요 (데이터 있는 곳 {regions.filter((r) => r.available).length}곳)</option>
          {groups.map(([sido, list]) => (
            <optgroup key={sido} label={sido}>
              {list.map((r) => (
                <option key={r.slug} value={r.slug} disabled={!r.available}>
                  {r.level === "sido" ? `${r.name} 전체` : r.name}
                  {r.available ? "" : " (데이터 없음)"}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {regions.some((r) => r.geo) && (
        <div className="region-map-wrap">
          <RegionMap
            regions={regions}
            selected={region}
            tiers={tiers}
            shops={shops.list}
            onSelect={(slug) => {
              const r = regions.find((x) => x.slug === slug);
              if (r && !r.available) {
                setMissing(r.name);
                return;
              }
              setMissing("");
              setRegion(slug);
            }}
          />
          {missing && (
            <p className="region-missing" role="status">
              {josa(missing, "은/는")} GenRank.com이 아직 이 업종을 물어보지 않아서 결과가 없어요. 가까운 다른 지역을 골라 보세요.
            </p>
          )}
          <p className="map-legend" aria-hidden>
            <svg className="lg-pin" width="11" height="15" viewBox="0 0 24 32">
              <path d="M12 31s10-10.4 10-18.5A10 10 0 0 0 2 12.5C2 20.6 12 31 12 31Z" fill="#7d8a85" />
              <circle cx="12" cy="12.5" r="3.6" fill="#fff" />
            </svg>{" "}
            지역 (누르면 골라요)
            <span className="lg-dot" /> AI가 추천한 가게 (클수록 자주 추천)
            <svg className="lg-pin" width="11" height="15" viewBox="0 0 24 32" style={{ marginLeft: 12 }}>
              <path d="M12 31s10-10.4 10-18.5A10 10 0 0 0 2 12.5C2 20.6 12 31 12 31Z" fill="#fff" stroke="#a9b3af" strokeWidth="2" />
            </svg>{" "}
            아직 데이터 없는 지역
          </p>
          <p className="region-map-note">
            {!region && "핀을 누르면 그 지역을 골라요. 지역을 고르면 그 지역에서 AI가 추천한 가게들이 동그라미로 지도에 나와요."}
            <span className="touch-only"> 휴대폰에서는 두 손가락으로 지도를 키우거나 줄여요.</span>
            {region && shops.status === "loading" && "이 지역에서 AI가 추천한 가게의 위치를 찾는 중이에요…"}
            {region && shops.status === "done" && shops.list.length === 0 && "이 지역은 AI가 추천한 가게 목록이 아직 없어서 지도에 동그라미가 없어요."}
            {region && shops.status === "done" && shops.list.length > 0 && !shops.list.some((x) => x.place) &&
              "AI가 추천한 가게의 위치를 카카오 장소 검색에서 찾지 못했어요. 아래 순위에서 '위치 보기'로 확인해 보세요."}
            {region && shops.status === "done" && shops.list.some((x) => x.place) && (
              <>
                동그라미가 이 지역에서 AI가 추천한 가게예요. 클수록 자주 추천됐고, 누르면 순위와 주소가 나와요. (찾은 가게{" "}
                {shops.list.filter((s) => s.place).length}/{shops.list.length}곳, 가게 위치: 카카오 장소 검색)
              </>
            )}
            {region && shops.status === "off" && "핀을 누르면 그 지역을 골라요. 불러온 지역은 경쟁 상황 색으로 칠해져요."}
            {region && shops.status === "error" && "가게 위치를 불러오지 못했어요. 다른 지역을 골랐다가 다시 골라 주세요."}
          </p>
        </div>
      )}

      <div className="region-out" aria-live="polite">
        {state.status === "idle" && <p className="region-hint">지역을 고르면 그 지역에서 물은 결과를 바로 불러와요.</p>}
        {state.status === "loading" && (
          <div className="region-loading" role="status">
            <span className="region-skel" aria-hidden>
              <i /><i /><i />
            </span>
            {slow ? "조금 오래 걸리고 있어요. GenRank.com에서 이 지역 결과를 받아 오는 중이에요…" : "지역 결과를 불러오는 중이에요…"}
          </div>
        )}
        {state.status === "error" && (
          <p className="region-hint region-err">
            {state.error}{" "}
            <button type="button" className="link-button" onClick={() => setRetry((n) => n + 1)}>
              다시 시도
            </button>
          </p>
        )}
        {state.status === "done" && d && !m && <p className="region-hint">이 지역은 아직 판단할 만큼 답변이 모이지 않았어요.</p>}
        {state.status === "done" && d && m && (
          <div className="region-card">
            <p className="region-read">
              {compareToNational(d.region, m.leaderRate, nationalRate)}
              {m.lowData && <span className="tag tag-low">데이터 적음</span>}
            </p>
            <div className="region-rows">
              <div className="region-row">
                <span className="region-lbl">전국</span>
                <span className="region-seats">
                  <Seats rate={nationalRate} label={`전국: ${seatCaption(nationalRate)}`} />
                  <span className="seat-cap">{seatCaption(nationalRate)}</span>
                </span>
                <b className={`region-val idx-${tierOf(nationalRate)}`}>{TIER_LABEL[tierOf(nationalRate)]}</b>
              </div>
              <div className="region-row">
                <span className="region-lbl">{d.region}</span>
                <span className="region-seats">
                  <Seats rate={m.leaderRate} label={`${d.region}: ${seatCaption(m.leaderRate)}`} />
                  <span className="seat-cap">{seatCaption(m.leaderRate)}</span>
                </span>
                <b className={`region-val idx-${m.tier}`}>{TIER_LABEL[m.tier]}</b>
              </div>
            </div>
            <p className="region-who">
              이 지역 추천 1위는 <b>{m.leaderName}</b>{" "}
              <a className="map-link" href={naverMap(d.region, m.leaderName)} target="_blank" rel="noopener noreferrer">
                위치 보기
              </a>
              {m.secondName && (
                <>
                  , 2위는 <b>{m.secondName}</b>{" "}
                  <a className="map-link" href={naverMap(d.region, m.secondName)} target="_blank" rel="noopener noreferrer">
                    위치 보기
                  </a>
                </>
              )}
              . AI가 한 번이라도 추천한 곳은 모두 {m.shops}곳이에요.
            </p>
            <p className="region-fine">
              {d.question && <>질문 &ldquo;{d.question}&rdquo;. </>}
              지역 질문은 AI {m.aiCount}곳에 4주 동안 한 곳당 {m.minTrials === m.maxTrials ? m.minTrials : `${m.minTrials}~${m.maxTrials}`}번만 물어서,
              전국보다 숫자가 크게 흔들릴 수 있어요. 출처:{" "}
              <a href={`https://www.genrank.com/ko-kr/c/${encodeURIComponent(leaf)}/r/${encodeURIComponent(region)}`} target="_blank" rel="noopener noreferrer">
                GenRank.com
              </a>
              {d.week ? `, ${weekLabel(d.week)} 데이터` : ""}. &lsquo;위치 보기&rsquo;는 네이버 지도에서 이름으로 찾아요.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
