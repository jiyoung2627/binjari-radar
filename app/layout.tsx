import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { isSampleMode } from "@/lib/genrank";

export const metadata: Metadata = {
  title: "빈자리 레이더 — AI 추천 속 아직 1등이 없는 시장 찾기",
  description:
    "AI 서비스들이 추천하는 브랜드 데이터(출처: GenRank.com)로, 아직 확실한 강자가 없는 업종을 찾아주는 예비 창업자용 도구",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sample = isSampleMode();
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        {sample && (
          <div className="sample-banner" role="status">
            지금은 <b>샘플(가짜) 데이터</b>로 보여주는 미리보기예요. 실제 GenRank.com 데이터가 아닙니다.
          </div>
        )}
        <header className="site-header">
          <div className="wrap header-inner">
            <Link href="/" className="logo">
              <span className="logo-mark" aria-hidden>◎</span> 빈자리 레이더
            </Link>
            <nav>
              <Link href="/method">계산 방법</Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site-footer">
          <div className="wrap">
            <p className="source">
              출처:{" "}
              <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">
                GenRank.com
              </a>
              <span className="source-en"> · Source: GenRank.com</span>
            </p>
            <p>
              브랜드 순위와 AI별 언급 횟수는 GenRank.com 데이터입니다. <b>빈자리 지수</b>와 <b>AI 1위 일치</b>은 이
              서비스가 그 데이터로 직접 계산한 값이며 GenRank.com의 공식 지표가 아닙니다. GenRank.com은 이 서비스나 특정
              브랜드를 보증하지 않으며, 이 서비스도 특정 브랜드를 추천하거나 평가하지 않습니다.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
