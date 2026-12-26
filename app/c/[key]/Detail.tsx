import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankError, friendlyError, getCategoryBundle, getAllRegionsFor } from "@/lib/genrank";
import RegionPicker from "../../components/RegionPicker";
import CopyLink from "../../components/CopyLink";
import JumpButton from "../../components/JumpButton";
import BrowseTier from "../../components/BrowseTier";
import { TIER_LABEL, seatCaption, changeText, consensusOf, isLowData, metricsFromMatrix, tierOf, timesInTen, timesText, MIN_TRIALS, type Tier } from "@/lib/opportunity";
import Seats from "../../components/Seats";
import { weekLabel } from "@/lib/week";
import { josa } from "@/lib/josa";
import { getRows } from "@/lib/data";
import SaveButton from "../../components/SaveButton";
import PickButton from "../../components/PickButton";

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** 손님 입장의 한 문장: AI가 10번 추천할 때 1등 브랜드가 몇 번 나오는지 */
function readable(rate: number, category: string, leader?: string) {
  const n = timesInTen(rate);
  const who = leader ? `1등 브랜드 ‘${leader}’` : "1등 브랜드";
  const ask = `AI가 ${josa(`‘${category}’`, "을/를")} 10번 추천하면`;
  if (n <= 0) return `${ask} ${josa(who, "은/는")} 1번도 안 나올 만큼 드물어요. 다른 브랜드에 기회가 많아요.`;
  if (n >= 10) return `${ask} 매번 ${josa(who, "이/가")} 나와요.`;
  return `${ask} 그중 ${n}번은 ${josa(who, "이에요/예요")}. 나머지 ${10 - n}번은 다른 브랜드에 기회가 있어요.`;
}

/** 단계별로 예비 창업자가 해 볼 수 있는 것 (단정하지 않는 표현) */
const GUIDE: Record<Tier, { title: string; points: string[] }> = {
  open: {
    title: "AI 추천에 아직 기회가 많은 업종이에요",
    points: [
      "1등 브랜드도 드물게 추천돼서, 새로 시작하는 가게가 추천에 들어갈 틈이 있을 수 있어요.",
      "아래 'AI가 참고한 사이트'에 가게 소개와 후기를 꾸준히 쌓아 두면 AI가 찾아낼 가능성을 높일 수 있어요.",
      "AI에게 실제로 물어본 질문을 보고, 손님이 어떤 말로 찾는지 가게 소개에 반영해 보세요.",
    ],
  },
  contested: {
    title: "여러 브랜드가 엇비슷하게 추천되는 업종이에요",
    points: [
      "1등이 확실히 굳어지지 않아서, 분명한 차별점이 있으면 비집고 들어갈 여지가 있어요.",
      "아래 브랜드별 언급률을 보고 AI마다 누구를 더 추천하는지 비교해 보세요.",
      "AI가 참고한 사이트에서 경쟁 브랜드들이 어디에 소개되어 있는지 확인해 보세요.",
    ],
  },
  locked: {
    title: "1등 브랜드가 AI 추천을 거의 차지한 업종이에요",
    points: [
      "같은 방식으로 경쟁하면 AI 추천에 들어가기 어려울 수 있어요.",
      "더 좁은 세부 업종이나 특정 지역, 특정 손님층을 노리는 방법을 생각해 보세요.",
      "비슷한 분야에서 빈자리가 많은 업종이 있는지 함께 살펴보세요.",
    ],
  },
};

/** 인용 출처 종류를 읽기 쉬운 말로 (모르는 값은 그대로) */
const SOURCE_TYPE: Record<string, string> = {
  blog: "블로그", news: "뉴스", review: "리뷰", reviews: "리뷰", community: "커뮤니티", forum: "커뮤니티", ugc: "커뮤니티",
  social: "SNS", video: "영상", directory: "지도·업체 목록", map: "지도", maps: "지도", listing: "업체 목록",
  brand: "브랜드 공식", official: "공식 사이트", owned: "브랜드 공식", reference: "백과사전", wiki: "백과사전",
  commerce: "쇼핑", ecommerce: "쇼핑", marketplace: "쇼핑", government: "공공기관", public: "공공기관", gov: "공공기관",
  portal: "포털", search: "포털", media: "언론", press: "언론", magazine: "매거진", academic: "학술", education: "교육",
  corporate: "기업", company: "기업", other: "기타",
};
// 모르는 영어 분류가 오면 그대로 보이지 않게 "기타"로 둔다
const sourceType = (t?: string) => (t ? SOURCE_TYPE[t.toLowerCase()] ?? (/^[a-z_ -]+$/i.test(t) ? "기타" : t) : "");

/** 표 칸 색: 좌석과 같은 기준(초록·노랑·빨강)으로 언급률을 칠한다 */
function heatClass(rate: number) {
  if (rate <= 0) return "heat heat-0";
  const t = tierOf(rate);
  return `heat heat-${t}${t === "locked" ? " heat-strong" : ""}`;
}

export default async function CategoryDetail({ categoryKey: key, inModal = false }: { categoryKey: string; inModal?: boolean }) {

  let data;
  try {
    data = await getCategoryBundle(key);
  } catch (e) {
    if (e instanceof GenRankError && (e.status === 404 || e.status === 410)) notFound();
    return (
      <>
        <p className="crumb"><Link href="/">업종 목록으로</Link></p>
        <div className="error">
          {friendlyError(e)}{" "}
          <a href={`/c/${encodeURIComponent(key)}`}>다시 불러오기</a>
        </div>
      </>
    );
  }

  const { detail, rankings, matrix, questions, citations } = data;
  // 지난주 대비 변화는 매주 저장해 둔 계산값에서 가져온다
  const allRows = getRows().rows;
  const stored = allRows.find((r) => r.key === key);
  // 같은 분야에서 1등 쏠림이 이 업종보다 적은 업종 (다음 할 일: 비슷한 업종과 견주어 보기)
  const siblings = stored
    ? allRows
        .filter((r) => r.key !== key && r.parent === stored.parent && !r.lowData && r.leaderRate < stored.leaderRate)
        .sort((a, b) => a.leaderRate - b.leaderRate)
        .slice(0, 3)
    : [];
  // 지역 질문이 있는 업종이면 "우리 동네에서는?"을 보여준다 (지역 목록은 하루 1번만 불러옴)
  const allRegions = await getAllRegionsFor(key).catch(() => []);
  // 지역 데이터가 하나라도 있으면 "우리 동네" 구역을 보여 준다 (지도에는 데이터 없는 지역도 회색으로)
  const regions = allRegions.filter((r) => r.available);
  const m = metricsFromMatrix(matrix.surfaces, matrix.rows);
  const consensus = consensusOf(matrix.surfaces, matrix.rows);
  const parent = detail.ancestors[detail.ancestors.length - 1];
  const surfaces = [...matrix.surfaces].sort((a, b) => (a.role === b.role ? 0 : a.role === "scored" ? -1 : 1));
  const tier = m ? tierOf(m.leaderRate) : null;
  const rows = [...matrix.rows].sort((a, b) => a.rank - b.rank);
  // 데이터 이용 조건: 온라인에서는 가능한 한 해당 GenRank.com 페이지로 링크한다
  const genrankUrl = `https://www.genrank.com/ko-kr/c/${encodeURIComponent(detail.category.key)}`;
  // 브랜드 이름 → GenRank.com 브랜드 페이지 (순위 응답의 slug를 쓰고, 없으면 이름으로)
  const slugOf = new Map<string, string>();
  for (const r of rankings.rankings) {
    slugOf.set(r.id, r.slug);
    slugOf.set(r.name, r.slug);
  }
  const brandUrl = (idOrName: string, name?: string) =>
    `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slugOf.get(idOrName) ?? slugOf.get(name ?? "") ?? name ?? idOrName)}`;
  const Brand = ({ id, name }: { id?: string; name: string }) => (
    <a className="gr-link" href={brandUrl(id ?? name, name)} target="_blank" rel="noopener noreferrer" title="GenRank.com 브랜드 페이지">
      {name}
    </a>
  );

  // AI별: 1위 브랜드 언급률 + 그 AI가 가장 많이 언급한 브랜드
  const leader = rows[0];
  const perAi = consensus.picks.map((p) => {
    const cell = leader?.cells.find((c) => c.model_id === p.modelId);
    return { ...p, leaderRate: cell && cell.trials > 0 ? cell.mentions / cell.trials : 0 };
  });

  return (
    <>
      <p className="crumb">
        {inModal ? null : <><Link href="/">업종 목록</Link> / </>}
        {parent ? parent.name_ko : null}
      </p>

      <header className="d-head">
        <div className="d-main">
          <h1>
            {detail.category.name_ko}
            {m && isLowData(m) && <span className="tag tag-low">데이터 적음</span>}
          </h1>
          {m ? (
            <p className="read">{readable(m.leaderRate, detail.category.name_ko, rows[0]?.name)}</p>
          ) : (
            <p className="read">판단할 데이터가 아직 없어요.</p>
          )}
          <p className="d-meta">
            출처:{" "}
            <a href={genrankUrl} target="_blank" rel="noopener noreferrer">
              GenRank.com
            </a>
            {rankings.week_start ? `, ${weekLabel(rankings.week_start)} 데이터` : ""}. AI 답변은 그 주까지 최근 4주를 모은 거예요.
            브랜드 이름과 질문을 누르면 GenRank.com 원본 페이지가 열려요.
          </p>
          <div className="d-actions">
            {m && regions.length > 0 && (
              <JumpButton to="region">
                <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden focusable="false">
                  <path d="M8 14.5s4.5-4.3 4.5-8a4.5 4.5 0 0 0-9 0c0 3.7 4.5 8 4.5 8Z" fill="none" stroke="currentColor" strokeWidth="1.7" />
                  <circle cx="8" cy="6.5" r="1.6" fill="currentColor" />
                </svg>
                우리 동네 지도로 보기
              </JumpButton>
            )}
            {m && <SaveButton categoryKey={key} t={timesInTen(m.leaderRate)} week={rankings.week_start ?? null} />}
            <CopyLink label="이 업종 링크 복사" />
          </div>
        </div>
        {m && (
          <div className={`score score-${tier}`}>
            <span className="score-label">경쟁 상황</span>
            <b className={tier ? `idx-${tier}` : ""}>{tier ? TIER_LABEL[tier] : ""}</b>
            <Seats rate={m.leaderRate} label={seatCaption(m.leaderRate)} />
            <span className="seat-cap">AI 추천 현황: {seatCaption(m.leaderRate)}</span>
            {stored?.change != null && (
              <span className={stored.change > 0 ? "chg chg-up" : stored.change < 0 ? "chg chg-down" : "chg"}>
                {changeText(stored.change)}
              </span>
            )}
          </div>
        )}
      </header>

      {m && regions.length > 0 && (
        <section className="block block-region" id="region">
          <h2>
            우리 동네에서는 어떨까?<span className="who-made">이 서비스 계산</span>
          </h2>
          <p className="desc">
            GenRank.com은 이 업종을 지역마다 따로 물어봐요. 창업할 지역을 고르면, 그 지역의 경쟁 상황을 전국과 나란히
            보여줘요. 가게 수가 아니라 AI 추천이 얼마나 몰리는지예요.
          </p>
          <RegionPicker leaf={key} regions={allRegions} nationalRate={m.leaderRate} />
        </section>
      )}


      {tier && (
        <section className={`guide guide-${tier}`}>
          <h2>{GUIDE[tier].title}</h2>
          <ul>
            {GUIDE[tier].points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {tier !== "open" && (
            <p className="guide-link">
              <BrowseTier tier="open">빈자리 많은 업종 둘러보기</BrowseTier>
            </p>
          )}
        </section>
      )}

      {m && (
        <section className="block next" aria-labelledby="next-title">
          <h2 id="next-title">다음 할 일</h2>
          <p className="desc">경쟁 상황을 봤다면, 이 순서로 이어서 확인해 보세요.</p>
          <ol className="next-steps">
            <li>
              <p className="next-h">우리 동네로 좁혀 보기</p>
              {regions.length > 0 ? (
                <>
                  <p className="next-b">같은 업종도 지역마다 AI 추천이 몰리는 정도가 달라요. 창업할 지역을 골라 전국과 비교해 보세요.</p>
                  <JumpButton to="region">우리 동네 지도로 가기</JumpButton>
                </>
              ) : (
                <p className="next-b">이 업종은 GenRank.com에 아직 지역별 질문이 없어요. 전국 결과를 기준으로 보세요.</p>
              )}
            </li>
            <li>
              <p className="next-h">비슷한 업종과 견주어 보기</p>
              {siblings.length > 0 ? (
                <>
                  <p className="next-b">같은 {stored?.parent} 분야에서 1등 쏠림이 이 업종보다 적은 곳이에요.</p>
                  <ul className="next-sibs">
                    {siblings.map((r) => (
                      <li key={r.key}>
                        <Link href={`/c/${encodeURIComponent(r.key)}`} scroll={false}>
                          {r.name}
                        </Link>
                        <span className={`idx-${r.tier}`}>{TIER_LABEL[r.tier]}</span>
                        <span className="next-cap">{seatCaption(r.leaderRate)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="next-b">같은 분야에서 이 업종보다 1등 쏠림이 적은 곳은 없어요. 다른 분야와 나란히 비교해 보세요.</p>
              )}
              <PickButton categoryKey={key} />
            </li>
            <li>
              <p className="next-h">저장해 두고 다음 주에 다시 보기</p>
              <p className="next-b">GenRank.com 데이터는 매주 새로 나와요. 저장해 두면 첫 화면 &lsquo;내 관심 업종&rsquo;에서 달라진 점을 먼저 보여 줘요.</p>
              <SaveButton categoryKey={key} t={timesInTen(m.leaderRate)} week={rankings.week_start ?? null} />
            </li>
            {citations && citations.domains.length > 0 && (
              <li>
                <p className="next-h">AI가 참고하는 곳에 가게 알리기</p>
                <p className="next-b">
                  AI는 답할 때 {citations.domains.slice(0, 2).map((d) => d.domain).join(", ")} 같은 사이트를 가장 많이 참고했어요. 문을 열면 이런 곳에 가게
                  정보와 후기를 먼저 올려 두세요.
                </p>
                <JumpButton to="sources">AI가 참고한 사이트 보기</JumpButton>
              </li>
            )}
            <li>
              <p className="next-h">실제 상권도 함께 확인하기</p>
              <p className="next-b">
                빈자리 레이더는 AI 추천만 봐요. 유동인구, 매출, 점포 수 같은 실제 상권 정보는 소상공인시장진흥공단의 소상공인365에서 확인할 수 있어요.
              </p>
              <a className="next-ext" href="https://bigdata.sbiz.or.kr" target="_blank" rel="noopener noreferrer">
                소상공인365 빅데이터 상권분석 열기
              </a>
            </li>
          </ol>
        </section>
      )}

      {questions && questions.questions.length > 0 && (
        <section className="block">
          <h2>
            AI에게 이런 질문을 했어요<a className="who-made who-link" href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 원본 보기</a>
          </h2>
          <p className="desc">
            GenRank.com은 이런 질문을 AI {m?.aiCount ?? 6}곳에 4주 동안 되풀이해서 물어요. &lsquo;AI 추천 현황&rsquo;은 이
            답변들을 모아서 센 거예요.
          </p>
          <ul className="questions">
            {questions.questions.slice(0, 3).map((q) => (
              <li key={q.id}>
                <a className="gr-link" href={`https://www.genrank.com/ko-kr/q/${encodeURIComponent(q.slug)}`} target="_blank" rel="noopener noreferrer" title="GenRank.com에서 이 질문의 AI 답변 보기">
                  &ldquo;{q.text}&rdquo;
                </a>
              </li>
            ))}
          </ul>
          {(questions.total ?? 0) > 3 && <p className="fine">외 {(questions.total ?? 0) - 3}개 질문</p>}
        </section>
      )}

      {m && (
        <section className="block">
          <h2>
            1등과 2등 브랜드가 추천된 횟수<span className="who-made">이 서비스 계산</span>
          </h2>
          <p className="desc">
            지수에 반영되는 AI {m.aiCount}곳에 최근 4주 동안 물은 결과의 평균이에요. AI 한 곳당 질문은 {m.minTrials}번
            이상이에요.
            {isLowData(m) ? ` 기준(${MIN_TRIALS}번)보다 적어서 숫자가 흔들릴 수 있어요.` : ""}
          </p>
          <div className="compare">
            <div className="row">
              <span className="lbl">1등 <b>{rows[0] && <Brand id={rows[0].id} name={rows[0].name} />}</b></span>
              <Seats rate={m.leaderRate} />
              <span className="val">{timesText(m.leaderRate)} <small>({pct(m.leaderRate)})</small></span>
            </div>
            {rows[1] && (
              <div className="row second">
                <span className="lbl">2등 <b><Brand id={rows[1].id} name={rows[1].name} /></b></span>
                <Seats rate={m.secondRate} />
                <span className="val">{timesText(m.secondRate)} <small>({pct(m.secondRate)})</small></span>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="block">
        <h2>
          AI마다 다르게 볼까?<span className="who-made">이 서비스 계산</span>
        </h2>
        <p className="desc">
          {consensus.label}. AI {consensus.aiCount}곳 중 {consensus.agreeCount}곳이 1등 브랜드를 가장 많이
          추천했어요.
        </p>
        <ul className="ai-list">
          {perAi.map((p) => (
            <li key={p.modelId}>
              <span className="ai-name">{p.aiName}</span>
              <Seats rate={p.leaderRate} size="sm" label={`${p.aiName}에서 1등 브랜드 추천 ${timesText(p.leaderRate)}`} />
              <span className="ai-pick">
                {p.agreesWithLeader ? (
                  <span className="same">1등 브랜드를 가장 많이 추천</span>
                ) : (
                  <>
                    가장 많이 언급:{" "}
                    <b>
                      {p.topBrands.map((b, i) => (
                        <span key={b}>
                          {i > 0 && ", "}
                          <Brand name={b} />
                        </span>
                      ))}
                    </b> ({pct(p.topRate)})
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {citations && citations.domains.length > 0 && (
        <section className="block" id="sources">
          <h2>
            AI가 참고한 사이트<a className="who-made who-link" href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 원본 보기</a>
          </h2>
          <p className="desc">
            이 업종 질문에 답할 때 AI들이 출처로 가장 많이 단 사이트예요. 손님이 AI에게 물었을 때 이런 곳의 정보가 답변에
            쓰여요.
          </p>
          <ol className="sources">
            {citations.domains.slice(0, 6).map((d) => (
              <li key={d.domain}>
                <span className="src-name">{d.domain}</span>
                {d.type && <span className="tag tag-low">{sourceType(d.type)}</span>}
                <span className="src-count">답변 {d.responses}개에서 인용</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="block">
        <h2>
          브랜드별 AI 언급률<a className="who-made who-link" href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 원본 보기</a>
        </h2>
        <p className="desc">
          칸 색은 좌석과 같아요. 초록은 드물게, 노랑은 꽤 자주, 빨강은 절반 이상 언급했다는 뜻이에요. 언급률은 언급 횟수를 질문 횟수로 나눈 값이에요(최근 4주).
          참고용 AI는 GenRank.com 지수에 반영되지 않아 계산에서도 뺐어요.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>브랜드</th>
                {surfaces.map((s) => (
                  <th key={s.model_id} style={{ textAlign: "center" }}>
                    {s.name}
                    {s.role === "observed" ? " (참고용)" : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.rank}</td>
                  <td><Brand id={r.id} name={r.name} /></td>
                  {surfaces.map((s) => {
                    const c = r.cells.find((x) => x.model_id === s.model_id);
                    const rate = c && c.trials > 0 ? c.mentions / c.trials : 0;
                    return (
                      <td key={s.model_id} className={heatClass(rate)} title={c ? `${c.mentions}/${c.trials}` : "데이터 없음"}>
                        {c && c.trials > 0 ? pct(rate) : "–"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block">
        <h2>
          GenRank.com 순위 상위 10<a className="who-made who-link" href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 원본 보기</a>
        </h2>
        <p className="desc">
          {rankings.week_start} 에디션 기준이에요(방법론 {rankings.methodology_version}). 전체 {rankings.total}개
          브랜드의 순위는 <a href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 업종 페이지</a>에서
          볼 수 있어요.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>브랜드</th>
                <th className="num">지난주보다</th>
              </tr>
            </thead>
            <tbody>
              {rankings.rankings.map((r) => {
                const d = r.previous_rank == null ? null : r.previous_rank - r.rank;
                return (
                  <tr key={r.id}>
                    <td>{r.rank}</td>
                    <td><Brand id={r.id} name={r.name} /></td>
                    <td className="num">
                      {d == null ? (
                        <span className="same-rank">새로 들어옴</span>
                      ) : d > 0 ? (
                        <span className="up">{d}계단 올라감</span>
                      ) : d < 0 ? (
                        <span className="down">{-d}계단 내려감</span>
                      ) : (
                        <span className="same-rank">그대로</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="notes">
        <h2>이렇게 읽어 주세요</h2>
        <ul>
          <li>AI가 자주 언급하지 않는다고 실제 시장에 강자가 없다는 뜻은 아니에요. AI 추천 기준으로 본 빈자리예요.</li>
          <li>
            {regions.length > 0
              ? "'우리 동네에서는 어떨까?'를 뺀 나머지는 전국 단위 질문 기준이에요."
              : "전국 단위 질문 기준이에요. 동네마다 AI 추천은 다를 수 있어요."}
          </li>
          <li>이 페이지는 특정 브랜드를 추천하거나 평가하지 않아요. 순위는 표시된 에디션 날짜 기준이에요.</li>
        </ul>
      </section>
    </>
  );
}
