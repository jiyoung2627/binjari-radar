import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankError, friendlyError, getCategories, getCategoryBundle } from "@/lib/genrank";
import { TIER_LABEL, consensusOf, indexOf, isLowData, metricsFromMatrix, tierOf, MIN_TRIALS } from "@/lib/opportunity";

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
  if (inTen <= 0) return "1위 브랜드도 AI 답변 10번 중 1번이 채 안 나와요.";
  if (inTen >= 10) return "AI 답변마다 거의 항상 1위 브랜드가 나와요.";
  return `AI 답변 10번 중 1위 브랜드는 약 ${inTen}번 나와요.`;
}

function heatStyle(rate: number) {
  const a = Math.min(1, rate) * 0.85 + 0.05;
  return { background: `rgba(59, 91, 253, ${a.toFixed(2)})`, color: rate > 0.45 ? "#fff" : "#1b2440" };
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
        <p className="crumb"><Link href="/">← 업종 목록</Link></p>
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
  const leader = [...matrix.rows].sort((a, b) => a.rank - b.rank);
  // 데이터 이용 조건: 온라인에서는 가능한 한 해당 GenRank.com 페이지로 링크한다
  const genrankUrl = `https://www.genrank.com/ko-kr/c/${encodeURIComponent(detail.category.key)}`;

  return (
    <>
      <p className="crumb">
        <Link href="/">업종 목록</Link>
        {parent ? ` / ${parent.name_ko}` : ""}
      </p>
      <div className="detail-head">
        <h1>{detail.category.name_ko}</h1>
        <div>
          {tier && <span className={`badge tier-${tier}`}>{TIER_LABEL[tier]}</span>}
          {m && isLowData(m) && <span className="badge low">데이터 적음</span>}
        </div>
      </div>

      <div className="two">
        <section className="panel">
          <h2>
            빈자리 지수 <span className="tag tag-calc">이 서비스 계산</span>
          </h2>
          <p className="desc">AI 답변 100번 중 1위 브랜드가 나오지 않는 횟수예요. 높을수록 1위가 드물게 등장해요.</p>
          {m ? (
            <>
              <div className="big">
                {indexOf(m.leaderRate)}
                <span style={{ fontSize: 20, color: "var(--sub)" }}> / 100</span>
              </div>
              <p className="verdict">{readable(m.leaderRate)}</p>
              <div className="meter" aria-label="1위와 2위 브랜드 평균 언급률">
                <div className="row">
                  <span>1위 브랜드</span>
                  <span className="track"><span style={{ width: `${Math.max(2, m.leaderRate * 100)}%` }} /></span>
                  <b>{pct(m.leaderRate)}</b>
                </div>
                <div className="row">
                  <span>2위 브랜드</span>
                  <span className="track"><span className="second" style={{ width: `${Math.max(2, m.secondRate * 100)}%` }} /></span>
                  <b>{pct(m.secondRate)}</b>
                </div>
              </div>
              <p className="desc" style={{ margin: "8px 0 0" }}>
                AI {m.aiCount}곳의 평균 언급률 · AI 한 곳당 질문 {m.minTrials}번 이상
                {isLowData(m) ? ` (기준 ${MIN_TRIALS}번 미만이라 숫자가 흔들릴 수 있어요)` : ""}
              </p>
            </>
          ) : (
            <p className="verdict">판단할 데이터가 아직 없어요.</p>
          )}
        </section>

        <section className="panel">
          <h2>
            AI들의 1위는 같을까? <span className="tag tag-calc">이 서비스 계산</span>
          </h2>
          <p className="desc">각 AI가 가장 자주 언급한 브랜드가 GenRank.com 1위 브랜드와 같은지 셌어요.</p>
          <div className="big">
            {consensus.agreeCount}
            <span style={{ fontSize: 20, color: "var(--sub)" }}> / {consensus.aiCount}곳</span>
          </div>
          <p className="verdict">{consensus.label}</p>
        </section>
      </div>

      <section className="panel">
        <h2>
          AI별로 가장 많이 언급한 브랜드 <span className="tag tag-data">GenRank.com 데이터</span>
        </h2>
        <p className="desc">
          파란 테두리는 GenRank.com 1위({consensus.leaderName ?? "-"})와 같은 브랜드를 꼽은 AI예요. 언급률 = 언급 횟수 ÷
          질문 횟수 (최근 4주).
        </p>
        <div className="ai-grid">
          {consensus.picks.map((p) => (
            <div key={p.modelId} className={`ai ${p.agreesWithLeader ? "agree" : ""}`}>
              <div className="who">{p.aiName}</div>
              <div className="pick">{p.topBrands.join(", ")}</div>
              <div className="rate">언급률 {pct(p.topRate)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>
          브랜드 × AI 언급률 <span className="tag tag-data">GenRank.com 데이터</span>
        </h2>
        <p className="desc">
          색이 진할수록 그 AI가 그 브랜드를 자주 언급했어요. &lsquo;참고용&rsquo; AI는 GenRank.com 지수에 반영되지 않아
          계산에서도 뺐어요.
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
              {leader.map((r) => (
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

      <section className="panel">
        <h2>
          GenRank.com 순위 상위 10 <span className="tag tag-data">GenRank.com 데이터</span>
        </h2>
        <p className="desc">
          {rankings.week_start} 에디션 · 방법론 {rankings.methodology_version} · 전체 {rankings.total}개 브랜드 ·{" "}
          <a href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com에서 전체 순위 보기</a>
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>브랜드</th>
                <th className="num">지난주 대비</th>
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
                      {d == null ? <span className="same">신규</span> : d > 0 ? <span className="up">▲{d}</span> : d < 0 ? <span className="down">▼{-d}</span> : <span className="same">–</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="notice">
        <b>이렇게 읽어 주세요</b>
        <ul>
          <li>AI가 자주 언급하지 않는다고 실제 시장에 강자가 없다는 뜻은 아니에요. &ldquo;AI 추천 기준으로 본 빈자리&rdquo;예요.</li>
          <li>전국 단위 질문 기준이에요. 동네마다 AI 추천은 다를 수 있어요.</li>
          <li>이 페이지는 특정 브랜드를 추천하거나 평가하지 않아요. 순위는 표시된 에디션 날짜 기준이에요.</li>
          <li>
            이 업종의 원본 순위는{" "}
            <a href={genrankUrl} target="_blank" rel="noopener noreferrer">GenRank.com 업종 페이지</a>에서 확인할 수
            있어요.
          </li>
        </ul>
      </div>
    </>
  );
}
