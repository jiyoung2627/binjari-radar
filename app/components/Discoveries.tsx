import Link from "next/link";
import type { Row } from "@/lib/data";
import { computeInsights, type InsightRow } from "@/lib/insights";
import { TIER_LABEL, timesText } from "@/lib/opportunity";
import { weekLabel } from "@/lib/week";
import Seats from "./Seats";
import { josa } from "@/lib/josa";

const gr = (key: string) => `https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}`;

/** 업종 이름(자세히 보기)과 GenRank.com 원본 링크를 한 묶음으로 */
function Name({ r, times = false }: { r: InsightRow; times?: boolean }) {
  return (
    <span className="dc-name">
      <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false}>
        {r.name}
      </Link>
      {times && <span className="dc-times">1등 {timesText(r.leaderRate)}</span>}
      <a className="dc-src" href={gr(r.key)} target="_blank" rel="noopener noreferrer" aria-label={`${r.name} GenRank.com 원본 (새 창)`}>
        원본
      </a>
    </span>
  );
}

/** 첫 화면 '이번 주 발견': 목록만 봐서는 안 보이는 사실을 근거(업종·원본 링크)와 함께 */
export default function Discoveries({ rows, week }: { rows: Row[]; week: string | null }) {
  const ins = computeInsights(rows);
  const [top, ...morePairs] = ins.pairs;
  if (!top && !ins.scattered.length && !ins.unanimous.length) return null;

  return (
    <section className="disc" aria-labelledby="disc-title">
      <div className="disc-head">
        <h2 id="disc-title">이번 주 발견</h2>
        <p>
          데이터가 충분한 가게·서비스 업종 {ins.base}개를 GenRank.com{week ? ` ${weekLabel(week)}` : ""} 데이터로 견주어 찾은 사실이에요. 업종
          이름을 누르면 자세히, &lsquo;원본&rsquo;을 누르면 GenRank.com 페이지가 열려요.
        </p>
      </div>

      <div className="disc-grid">
        {top && (
          <article className="dc dc-wide">
            <p className="dc-kicker">같은 분야라도 결과가 갈려요</p>
            <h3 className="dc-title">
              {top.parent} 분야에서 {josa(`‘${top.open.name}’`, "은/는")} 1등이 10번 중 {timesText(top.open.leaderRate)},{" "}
              {josa(`‘${top.locked.name}’`, "은/는")} {timesText(top.locked.leaderRate)} 나와요
            </h3>
            <div className="dc-vs">
              <div className="dc-side">
                <span className="tag tag-open">{TIER_LABEL.open}</span>
                <Name r={top.open} />
                <Seats rate={top.open.leaderRate} size="sm" />
              </div>
              <div className="dc-side">
                <span className="tag tag-locked">{TIER_LABEL.locked}</span>
                <Name r={top.locked} />
                <Seats rate={top.locked.leaderRate} size="sm" />
              </div>
            </div>
            {morePairs.length > 0 && (
              <ul className="dc-pairs">
                {morePairs.slice(0, 3).map((p) => (
                  <li key={p.parent}>
                    <span className="dc-parent">{p.parent}</span>
                    <span className="dc-po"><Name r={p.open} times /></span>
                    <span className="dc-arrow" aria-hidden>↔</span>
                    <span className="dc-pl"><Name r={p.locked} times /></span>
                  </li>
                ))}
              </ul>
            )}
            <p className="dc-so">
              가까운 업종으로 방향을 조금만 틀어도 AI 추천의 빈자리가 크게 달라질 수 있어요. 이런 차이가 있는 분야가 {ins.pairs.length}곳이에요.
            </p>
          </article>
        )}

        {ins.scattered.length > 0 && (
          <article className="dc">
            <p className="dc-kicker dc-k-open">새 가게에 틈이 있어요</p>
            <h3 className="dc-title">AI마다 1등이 다른 업종 {ins.scattered.length}개</h3>
            <p className="dc-body">
              AI 6곳 중 같은 브랜드를 1등으로 꼽은 곳이 2곳 이하예요. 손님이 어느 AI에 묻느냐에 따라 추천이 달라서, 아직 자리가 굳지
              않았어요.
            </p>
            <ul className="dc-chips">
              {ins.scattered.slice(0, 4).map((r) => (
                <li key={r.key}>
                  <Name r={r} />
                  <span className="dc-agree">
                    같은 1등 꼽은 AI {r.agree}/{r.aiCount}곳
                  </span>
                </li>
              ))}
            </ul>
          </article>
        )}

        {ins.unanimous.length > 0 && (
          <article className="dc">
            <p className="dc-kicker dc-k-locked">같은 방식으로는 어려워요</p>
            <h3 className="dc-title">AI 6곳이 모두 같은 1등을 꼽은 업종 {ins.unanimous.length}개</h3>
            <p className="dc-body">모든 AI가 같은 브랜드를 1등으로 꼽고, 10번 중 5번 넘게 추천해요. 더 좁은 분야나 다른 손님층을 노려야 해요.</p>
            <ul className="dc-chips">
              {ins.unanimous.slice(0, 4).map((r) => (
                <li key={r.key}>
                  <Name r={r} times />
                </li>
              ))}
            </ul>
          </article>
        )}

        {ins.easing.length > 0 && (
          <article className="dc dc-wide">
            <p className="dc-kicker dc-k-open">지난주와 달라졌어요</p>
            <h3 className="dc-title">지난주보다 1등 쏠림이 줄어든 업종 {ins.easing.length}개</h3>
            <ul className="dc-chips">
              {ins.easing.slice(0, 6).map((r) => (
                <li key={r.key}>
                  <Name r={r} times />
                  <span className="dc-agree chg-down">1등 {-(r.change ?? 0)}번 줄었어요</span>
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
      <p className="dc-note">횟수와 묶음은 이 서비스가 GenRank.com 데이터로 계산했어요. AI 추천 기준이며 매출이나 시장 점유율이 아니에요.</p>
    </section>
  );
}
