import Link from "next/link";
import { notFound } from "next/navigation";
import { GenRankError, friendlyError, getCategories, getCategoryBundle } from "@/lib/genrank";
import { TIER_LABEL, consensusOf, isExcluded, scoreCategory } from "@/lib/opportunity";

export const revalidate = 21600;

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
  const cats = await getCategories().catch(() => []);
  const c = cats.find((x) => x.key === decodeURIComponent(key));
  return { title: c ? `${c.name_ko} — 빈자리 레이더` : "빈자리 레이더" };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

function heatStyle(rate: number) {
  const a = Math.min(1, rate) * 0.85 + 0.05;
  return { background: `rgba(59, 91, 253, ${a.toFixed(2)})`, color: rate > 0.45 ? "#fff" : "#1b2440" };
}

export default async function CategoryPage({ params }: Params) {
  const { key: rawKey } = await params;
  const key = decodeURIComponent(rawKey);

  let data;
  let cats;
  try {
    [data, cats] = await Promise.all([getCategoryBundle(key), getCategories()]);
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
  const catRaw = cats.find((c) => c.key === key);
  const scored = catRaw ? scoreCategory(catRaw) : null;
  const consensus = consensusOf(matrix.surfaces, matrix.rows);
  const parent = detail.ancestors[detail.ancestors.length - 1];
  const surfaces = [...matrix.surfaces].sort((a, b) => (a.role === b.role ? 0 : a.role === "scored" ? -1 : 1));

  return (
    <>
      <p className="crumb">
        <Link href="/">업종 목록</Link>
        {parent ? ` / ${parent.name_ko}` : ""}
      </p>
      <div className="detail-head">
        <h1>{detail.category.name_ko}</h1>
        {scored && !isExcluded(scored) && <span className={`badge tier-${scored.tier}`}>{TIER_LABEL[scored.tier]}</span>}
      </div>

      <div className="two">
        {/* 빈자리 지수 */}
        <section className="panel">
          <h2>
            빈자리 지수 <span className="tag tag-calc">이 서비스 계산</span>
          </h2>
          <p className="desc">상위 3개 브랜드의 GenRank.com 점수 안에서 1위가 차지하는 비중으로 계산했어요.</p>
          {scored && !isExcluded(scored) ? (
            <>
              <div className="big">{scored.index}<span style={{ fontSize: 20, color: "var(--sub)" }}> / 100</span></div>
              <dl className="kv">
                <dt>상위 3곳 중 1위 비중</dt>
                <dd>{pct(scored.topShare)}</dd>
                <dt>1위 점수 ÷ 2위 점수</dt>
                <dd>{scored.gap.toFixed(2)}배</dd>
                <dt>데이터</dt>
                <dd>질문 {scored.questions}개 · 브랜드 {scored.brands}개</dd>
              </dl>
            </>
          ) : (
            <p className="verdict">{scored ? `계산하지 않았어요 — ${scored.reason}` : "계산할 정보가 없어요"}</p>
          )}
        </section>

        {/* AI 합의 */}
        <section className="panel">
          <h2>
            AI들의 1위는 같을까? <span className="tag tag-calc">이 서비스 계산</span>
          </h2>
          <p className="desc">최근 4주 동안 각 AI가 가장 자주 언급한 브랜드가 GenRank.com 1위와 같은지 셌어요.</p>
          <div className="big">
            {consensus.agreeCount}
            <span style={{ fontSize: 20, color: "var(--sub)" }}> / {consensus.aiCount}곳</span>
          </div>
          <p className="verdict">{consensus.label}</p>
          <dl className="kv">
            <dt>AI들이 꼽은 1위 종류</dt>
            <dd>{consensus.distinctTops}가지</dd>
          </dl>
        </section>
      </div>

      <section className="panel">
        <h2>
          AI별로 가장 많이 언급한 브랜드 <span className="tag tag-data">GenRank.com 데이터</span>
        </h2>
        <p className="desc">
          파란 테두리는 GenRank.com 종합 1위({consensus.leaderName ?? "-"})와 같은 브랜드를 꼽은 AI예요. 언급률 = 언급 횟수 ÷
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
          합의 계산에서도 뺐어요.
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
              {matrix.rows.map((r) => (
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
          {rankings.week_start} 주 기준 · 방법론 {rankings.methodology_version} · 전체 {rankings.total}개 브랜드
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
          <li>이 페이지는 특정 브랜드를 추천하거나 평가하지 않아요.</li>
          <li>
            더 자세한 원본 데이터는{" "}
            <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com</a>에서 확인할 수
            있어요.
          </li>
        </ul>
      </div>
    </>
  );
}
