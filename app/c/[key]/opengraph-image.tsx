import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getRows } from "@/lib/data";
import { TIER_LABEL, seatCaption, timesInTen, type Tier } from "@/lib/opportunity";

/** 업종마다 링크 미리보기 그림: 업종 이름, 경쟁 상황, 칸 10개, 출처 */
export const alt = "빈자리 레이더 업종 경쟁 상황";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 86400;

const INK: Record<Tier, string> = { open: "#0f7a5f", contested: "#8a6400", locked: "#b8322a" };
const SOFT: Record<Tier, string> = { open: "#e0f5ed", contested: "#fdf3d3", locked: "#fde6e3" };
const SEAT = ["#8fd8bf", "#8fd8bf", "#f6d46e", "#f6d46e", "#f6d46e", "#f29a90", "#f29a90", "#f29a90", "#f29a90", "#f29a90"];

/** 그림에 쓰는 글자만 담은 한글 글꼴을 받아 온다 (실패하면 null → 기본 그림으로) */
async function font(text: string, weight: 500 | 700): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(text)}`, {
        signal: AbortSignal.timeout(4000),
      })
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function fallback() {
  const png = await readFile(path.join(process.cwd(), "app/opengraph-image.png"));
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600" } });
}

export default async function Image({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const r = getRows().rows.find((x) => x.key === decodeURIComponent(key));
  if (!r) return fallback();

  const label = TIER_LABEL[r.tier];
  const cap = `AI 추천 현황: ${seatCaption(r.leaderRate)}`;
  const lines = { title: r.name, label, cap, brand: "빈자리 레이더", src: "출처: GenRank.com", parent: r.parent, ask: "창업하려는 업종, AI는 이미 1등을 정했을까요?" };
  const all = Object.values(lines).join("") + "경쟁상황";
  const [bold, regular] = await Promise.all([font(all, 700), font(all, 500)]);
  if (!bold || !regular) return fallback();

  const n = timesInTen(r.leaderRate);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff", padding: "64px 72px", fontFamily: "Noto Sans KR", color: "#17201d" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", gap: 6 }}>
            <div style={{ width: 22, height: 22, borderRadius: 6, background: "#3fb893" }} />
            <div style={{ width: 22, height: 22, borderRadius: 6, background: "#d2efe4" }} />
            <div style={{ width: 22, height: 22, borderRadius: 6, background: "#d2efe4" }} />
          </div>
          <div style={{ fontSize: 30, fontWeight: 700 }}>{lines.brand}</div>
          <div style={{ fontSize: 26, color: "#5a6662", marginLeft: 12 }}>{lines.ask}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 70 }}>
          <div style={{ fontSize: 28, color: "#5a6662" }}>{lines.parent}</div>
          <div style={{ fontSize: r.name.length > 14 ? 64 : 78, fontWeight: 700, lineHeight: 1.15, marginTop: 6 }}>{lines.title}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: "auto" }}>
          <div style={{ display: "flex", flexDirection: "column", background: SOFT[r.tier], borderRadius: 20, padding: "22px 30px" }}>
            <div style={{ fontSize: 24, color: "#5a6662" }}>경쟁 상황</div>
            <div style={{ fontSize: 56, fontWeight: 700, color: INK[r.tier], lineHeight: 1.1 }}>{lines.label}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", gap: 10 }}>
              {SEAT.map((c, i) => (
                <div key={i} style={{ width: 40, height: 40, borderRadius: 9, background: i < n ? c : "#ffffff", border: i < n ? "none" : "3px solid #c9d1ce" }} />
              ))}
            </div>
            <div style={{ fontSize: 28 }}>{lines.cap}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#5a6662", marginTop: 28 }}>{lines.src}</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Noto Sans KR", data: regular, weight: 500 }, { name: "Noto Sans KR", data: bold, weight: 700 }] },
  );
}
