"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { RegionOption } from "@/lib/genrank";
import { tierOf, timesInTen, type Tier } from "@/lib/opportunity";

export type Shop = {
  rank: number;
  name: string;
  rate: number;
  place: { name: string; address: string; lat: number; lng: number; url: string } | null;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const TIER_COLOR: Record<Tier, string> = { open: "#3fb893", contested: "#e7b93a", locked: "#e0685c" };

/**
 * 지역 고르기 지도: 이 업종의 지역 데이터가 있는 곳마다 점을 찍고, 누르면 그 지역을 고른다.
 * 이미 불러온 지역은 경쟁 상황 색으로 칠해서, 둘러볼수록 지도가 채워진다.
 */
export default function RegionMap({
  regions,
  selected,
  tiers,
  shops = [],
  onSelect,
}: {
  regions: RegionOption[];
  selected: string;
  tiers: Record<string, Tier>;
  shops?: Shop[];
  onSelect: (slug: string) => void;
}) {
  const shopLayer = useRef<L.LayerGroup | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onSelect);
  pick.current = onSelect;

  // 지도 만들기 (한 번)
  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
    // OpenStreetMap 기본 지도 (키 없이 쓰고, 출처를 지도 아래에 적는다)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    shopLayer.current = L.layerGroup().addTo(m);
    const pts = regions.filter((r) => r.geo).map((r) => r.geo as [number, number]);
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 11 });
    else m.setView([36.4, 127.9], 6);
    map.current = m;
    // 창이 열리며 크기가 자리 잡은 뒤 한 번 더 맞춘다 (회색 빈칸 방지)
    const t = window.setTimeout(() => m.invalidateSize(), 300);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 점 그리기: 고른 지역은 크게, 불러온 지역은 단계 색으로
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    const ordered = [...regions].sort((a, b) => Number(a.slug === selected) - Number(b.slug === selected));
    for (const r of ordered) {
      if (!r.geo) continue;
      const t = tiers[r.slug];
      const on = r.slug === selected;
      const color = t ? TIER_COLOR[t] : "#7d8a85";
      L.circleMarker(r.geo, {
        radius: on ? 10 : r.level === "sido" ? 6 : 4.5,
        color: on ? "#17201d" : "#ffffff",
        weight: on ? 3 : 1.5,
        fillColor: color,
        fillOpacity: t || on ? 0.95 : 0.55,
      })
        .bindTooltip(r.name, { direction: "top", offset: [0, -6] })
        .on("click", () => pick.current(r.slug))
        .addTo(g);
    }
  }, [regions, selected, tiers]);

  // 멀리서 볼 때 점이 뭉치지 않게: 확대할수록 점을 조금씩 키운다
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    const fit = () => {
      const k = Math.min(1.6, Math.max(0.8, (m.getZoom() - 6) / 3 + 0.8));
      g.eachLayer((l) => {
        const c = l as L.CircleMarker & { _base?: number };
        if (c._base === undefined) c._base = c.getRadius();
        c.setRadius(c._base * k);
      });
    };
    fit();
    m.on("zoomend", fit);
    return () => {
      m.off("zoomend", fit);
    };
  }, [regions, selected, tiers]);

  // 고른 지역에서 AI가 추천한 가게: 클수록 자주 추천, 색은 그 가게가 추천된 정도
  useEffect(() => {
    const m = map.current;
    const g = shopLayer.current;
    if (!m || !g) return;
    g.clearLayers();
    const found = shops.filter((s) => s.place);
    for (const s of [...found].reverse()) {
      const p = s.place!;
      const n = timesInTen(s.rate);
      const color = { open: "#3fb893", contested: "#e7b93a", locked: "#e0685c" }[tierOf(s.rate)];
      L.circleMarker([p.lat, p.lng], {
        radius: 7 + Math.min(1, s.rate) * 16,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.85,
        className: "shop-dot",
      })
        .bindTooltip(`${s.rank}위 ${esc(s.name)}`, { direction: "top", offset: [0, -6] })
        .bindPopup(
          `<div class="shop-pop"><b>${s.rank}위 ${esc(s.name)}</b>` +
            `<span>AI 추천 10번 중 ${n === 0 ? "1번 미만" : `${n}번`}</span>` +
            `<span class="addr">${esc(p.address)}</span>` +
            `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">카카오맵에서 보기</a></div>`,
        )
        .addTo(g);
    }
    if (found.length) {
      const b = L.latLngBounds(found.map((s) => [s.place!.lat, s.place!.lng] as [number, number]));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      m.flyToBounds(b, { padding: [40, 40], maxZoom: 15, animate: !reduce, duration: 0.7 });
    }
  }, [shops]);

  // 고른 지역으로 다가가기
  useEffect(() => {
    const r = regions.find((x) => x.slug === selected);
    if (!map.current || !r?.geo) return;
    const zoom = Math.max(map.current.getZoom(), r.level === "sido" ? 9 : 11);
    // 움직임 줄이기 설정이면 날아가지 않고 바로 옮긴다
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.current.setView(r.geo, zoom);
    else map.current.flyTo(r.geo, zoom, { duration: 0.6 });
  }, [regions, selected]);

  return <div ref={box} className="region-map" role="application" aria-label="지역 고르기 지도: 점을 누르면 그 지역을 골라요" />;
}
