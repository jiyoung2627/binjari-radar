import type { MetadataRoute } from "next";

/** 모든 페이지를 검색엔진에 열어 둔다. 지역 결과를 계산하는 /api 만 뺀다 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: "https://binjari-radar.vercel.app/sitemap.xml",
  };
}
