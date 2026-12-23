"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RegionOption } from "@/lib/genrank";
import { TIER_LABEL, seatCaption, tierOf } from "@/lib/opportunity";
import { compareToNational, type RegionalMetrics } from "@/lib/regional";
import { weekLabel } from "@/lib/week";
import Seats from "./Seats";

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

  // 시·도별로 묶어서 고르기 쉽게
  const groups = useMemo(() => {
    const g = new Map<string, RegionOption[]>();
    for (const r of regions) g.set(r.sido, [...(g.get(r.sido) ?? []), r]);
    return [...g];
  }, [regions]);

  useEffect(() => {
    if (!region) return;
    const id = ++asked.current;
    setState({ status: "loading" });
    fetch(`/api/region?leaf=${encodeURIComponent(leaf)}&region=${encodeURIComponent(region)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (id !== asked.current) return;
        if (!r.ok) setState({ status: "error", error: body.error ?? "지역 데이터를 불러오지 못했어요." });
        else setState({ status: "done", data: body as Answer });
      })
      .catch(() => id === asked.current && setState({ status: "error", error: "인터넷 연결을 확인하고 다시 골라 주세요." }));
  }, [leaf, region]);

  const d = state.data;
  const m = d?.metrics;

  return (
    <div className="region">
      <label className="region-pick">
        <span>창업할 지역</span>
        <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">지역을 골라 주세요 ({regions.length}곳)</option>
          {groups.map(([sido, list]) => (
            <optgroup key={sido} label={sido}>
              {list.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.level === "sido" ? `${r.name} 전체` : r.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="region-out" aria-live="polite">
        {state.status === "idle" && <p className="region-hint">지역을 고르면 그 지역에서 물은 결과를 바로 불러와요.</p>}
        {state.status === "loading" && <p className="region-hint">지역 결과를 불러오는 중이에요…</p>}
        {state.status === "error" && <p className="region-hint region-err">{state.error}</p>}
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
              이 지역 추천 1위는 <b>{m.leaderName}</b>
              {m.secondName && (
                <>
                  , 2위는 <b>{m.secondName}</b>
                </>
              )}
              . AI가 한 번이라도 추천한 곳은 모두 {m.shops}곳이에요.
            </p>
            <p className="region-fine">
              {d.question && <>질문 &ldquo;{d.question}&rdquo;. </>}
              지역 질문은 AI {m.aiCount}곳에 4주 동안 한 곳당 {m.minTrials === m.maxTrials ? m.minTrials : `${m.minTrials}~${m.maxTrials}`}번만 물어서,
              전국보다 숫자가 크게 흔들릴 수 있어요. 출처: GenRank.com{d.week ? `, ${weekLabel(d.week)} 데이터` : ""}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
