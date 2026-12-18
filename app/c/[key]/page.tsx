import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankError, friendlyError, getCategories, getCategoryBundle } from "@/lib/genrank";
import { TIER_LABEL, consensusOf, indexOf, isLowData, metricsFromMatrix, tierOf, MIN_TRIALS } from "@/lib/opportunity";
import Seats from "../../components/Seats";

export const revalidate = 21600; // 상세 데이터는 6시간 캐시

type Params = { params: Promise<{ key: string }> };

// 미리보기용 정적 내보내기(STATIC_EXPORT=1)일 때만 샘플 페이지를 미리 만든다.
// 실제 배포에서는 빈 배열 → 방문할 때 만들어서 API 한도를 아낀다.
export async function generateStaticParams() {
  if (process.env.STATIC_EXPORT !== "1") return [];
  const cats = await getCategories();
  return cats.filter((c) => c.level > 1).map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: Params) {
  const { key } = await params;
  try {
    const { detail } = await getCategoryBundle(decodeURIComponent(key));
    return { title: `${detail.category.name_ko} — 빈자리 레이더` };
  } catch {
    return { title: "빈자리 레이더" };
  }
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** 1위 언급률을 사람이 읽기 쉬운 한 문장으로 */
function readable(rate: number) {
  const inTen = Math.round(rate * 10);
  if (inTen <= 0) return "AI에게 10번 물어도 1위 브랜드는 한 번 나올까 말까 해요.";
  if (inTen >= 10) return "AI에게 물을 때마다 거의 항상 1위 브랜드가 나와요.";
  return `AI에게 10번 물으면 1위 브랜드는 ${inTen}번 나와요. 나머지 ${10 - inTen}자리는 아직 비어 있어요.`;
}

function heatStyle(rate: number) {
  // 잉크 색(초록빛 검정)의 농도로 언급률을 표시
  const a = Math.min(1, rate) * 0.82 + 0.04;
  return { background: `rgba(23, 32, 29, ${a.toFixed(2)})`, color: rate > 0.42 ? "#fff" : "#17201d" };
}

export default async function CategoryPage({ params }: Params) {
  const { key: rawKey } = await params;
  const key = decodeURIComponent(rawKey);

  let data;
  try {
    data = await getCategoryBundle(key);
  } catch (e) {
    if (e instanceof GenRankError && (e.status === 404 || e.status === 410)) notFound();
    return (
      <>
        <p className="crumb"><Link href="/">업종 목록으로</Link></p>
        <div className="error">{friendlyError(e)}</div>
      </>
    );
  }

  const { detail, rankings, matrix } = data;
  const m = metricsFromMatrix(matrix.surfaces, matrix.rows);
  const consensus = consensusOf(matrix.surfaces, matrix.rows);
  const parent = detail.ancestors[detail.ancestors.length - 1];
  const surfaces = [...matrix.surfaces].sort((a, b) => (a.role === b.role ? 0 : a.role === "scored" ? -1 : 1));
  const tier = m ? tierOf(m.leaderRate) : null;
  const rows = [...matrix.rows].sort((a, b) => a.rank - b.rank);
  // 데이터 이용 조건: 온라인에서는 가능한 한 해당 GenRank.com 페이지로 링크한다
  const genrankUrl = `https://www.genrank.com/ko-kr/c/${encodeURIComponent(detail.category.key)}`;

  // AI별: 1위 브랜드 언급률 + 그 AI가 가장 많이 언급한 브랜드
  const leader = rows[0];
  const perAi = consensus.picks.map((p) => {
    const cell = leader?.cells.find((c) => c.model_id === p.modelId);
    return { ...p, leaderRate: cell && cell.trials > 0 ? cell.mentions / cell.trials : 0 };
  });

  return (
    <>
      <p className="crumb">
        <Link href="/">업종 목록</Link>
        {parent ? <> / {parent.name_ko}</> : null}
      </p>

      <header className="d-head">
        <div>
          <h1>{detail.category.name_ko}</h1>
          {m ? <p className="read">{readable(m.leaderRate)}</p> : <p className="read">판단할 데이터가 아직 없어요.</p>}
          <p style={{ margin: "14px 0 0" }}>
            {tier && <span className={`tag tag-${tier}`} style={{ marginLeft: 0 }}>{TIER_LABEL[tier]}</span>}
            {m && isLowData(m) && <span className="tag tag-low">데이터 적음</span>}
          </p>
        </div>
        {m && (
          <div className="big">
            <b className={tier ? `idx-${tier}` : ""}>{indexOf(m.leaderRate)}</b>
            <span>빈자리 지수 (100점 만점)</span>
          </div>
        )}
      </header>

      {m && (
        <section className="block">
          <h2>
            1위와 2위가 차지한 자리<span className="who-made">이 서비스 계산</span>
          </h2>
          <p className="desc">
            지수에 반영되는 AI {m.aiCount}곳에 최근 4주 동안 물은 결과의 평균이에요. AI 한 곳당 질문은 {m.minTrials}번
            이상이에요.
            {isLowData(m) ? ` 기준(${MIN_TRIALS}번)보다 적어서 숫자가 흔들릴 수 있어요.` : ""}
          </p>
          <div className="compare">
            <div className="row">
              <span className="lbl">1위 <b>{rows[0]?.name}</b></span>
              <Seats rate={m.leaderRate} />
              <span className="val">{pct(m.leaderRate)}</span>
            </div>
            {rows[1] && (
              <div className="row second">
                <span className="lbl">2위 <b>{rows[1].name}</b></span>
                <Seats rate={m.secondRate} />
                <span className="val">{pct(m.secondRate)}</span>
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
          {consensus.label}. AI {consensus.aiCount}곳 중 {consensus.agreeCount}곳이 GenRank.com 1위 브랜드를 가장 많이
          언급했어요.
        </p>
        <ul className="ai-list">
          {perAi.map((p) => (
            <li key={p.modelId}>
              <span className="ai-name">{p.aiName}</span>
              <Seats rate={p.leaderRate} size="sm" label={`${p.aiName}에서 1위 브랜드 언급률 ${pct(p.leaderRate)}`} />
              <span className="ai-pick">
                {p.agreesWithLeader ? (
                  <span className="same">1위와 같은 브랜드를 가장 많이 언급</span>
                ) : (
                  <>
                    가장 많이 언급: <b>{p.topBrands.join(", ")}</b> ({pct(p.topRate)})
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="block">
        <h2>
          브랜드별 AI 언급률<span className="who-made">GenRank.com 데이터</span>
        </h2>
        <p className="desc">
          칸이 진할수록 그 AI가 그 브랜드를 자주 언급했어요. 언급률은 언급 횟수를 질문 횟수로 나눈 값이에요(최근 4주).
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
                  <td>{r.name}</td>
                  {surfaces.map((s) => {
                    const c = r.cells.find((x) => x.model_id === s.model_id);
                    const rate = c && c.trials > 0 ? c.mentions / c.trials : 0;
                    return (
                      <td key={s.model_id} className="heat" style={heatStyle(rate)} title={c ? `${c.mentions}/${c.trials}` : "데이터 없음"}>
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
          GenRank.com 순위 상위 10<span className="who-made">GenRank.com 데이터</span>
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
                    <td>{r.name}</td>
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
          <li>전국 단위 질문 기준이에요. 동네마다 AI 추천은 다를 수 있어요.</li>
          <li>이 페이지는 특정 브랜드를 추천하거나 평가하지 않아요. 순위는 표시된 에디션 날짜 기준이에요.</li>
        </ul>
      </section>
    </>
  );
}
