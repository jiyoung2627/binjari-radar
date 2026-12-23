import type { MetadataRoute } from "next";
import { getRows } from "@/lib/data";

const BASE = "https://binjari-radar.vercel.app";

/** 검색엔진용 주소 목록: 첫 화면, 계산 방법, 업종 창 379개 */
export default function sitemap(): MetadataRoute.Sitemap {
  const { rows, updatedAt } = getRows();
  const lastModified = updatedAt ? new Date(updatedAt) : new Date();
  return [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/method`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    ...rows.map((r) => ({
      url: `${BASE}/c/${encodeURIComponent(r.key)}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
