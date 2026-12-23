import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import Logo from "./components/Logo";
import MethodButton from "./components/MethodButton";
import { isSampleMode } from "@/lib/genrank";

export const metadata: Metadata = {
  metadataBase: new URL("https://binjari-radar.vercel.app"),
  openGraph: { type: "website", locale: "ko_KR", siteName: "빈자리 레이더" },
  title: "빈자리 레이더 — AI 추천 속 아직 1등이 없는 업종 찾기",
  description:
    "AI에게 10번 물었을 때 1등 브랜드가 몇 번 추천되는지로, 아직 강자가 없는 업종을 찾아주는 예비 창업자용 도구 (출처: GenRank.com)",
};

export default function RootLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  const sample = isSampleMode();
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* 제목: IBM Plex Sans KR, 본문: Pretendard */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>
        {sample && (
          <p className="sample-banner" role="status">
            지금은 샘플(가짜) 데이터로 보여주는 미리보기예요. 실제 GenRank.com 데이터가 아닙니다.
          </p>
        )}
        <header className="site-header">
          <div className="wrap header-inner">
            <Link href="/" className="logo" aria-label="빈자리 레이더 처음으로">
              <Logo />
              <span className="logo-word">빈자리 레이더</span>
            </Link>
            <nav>
              <MethodButton className="nav-button" icon />
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        {modal}
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <div>
              <p className="source">
                출처:{" "}
                <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">
                  GenRank.com
                </a>
              </p>
              <p className="source-en">Source: GenRank.com</p>
            </div>
            <p className="disclaimer">
              브랜드 순위와 AI별 언급 횟수는 GenRank.com 데이터예요. 10번 중 몇 번인지와 단계 구분, 같은 1등을 꼽은 AI 수는
              이 서비스가 그 데이터로 직접 계산한 값이며 GenRank.com의 공식 지표가 아니에요. GenRank.com은 이 서비스나 특정 브랜드를
              보증하지 않으며, 이 서비스도 특정 브랜드를 추천하거나 평가하지 않아요.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
