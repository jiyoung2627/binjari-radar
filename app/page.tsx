import Link from "next/link";
import { getRows } from "@/lib/data";
import Explorer from "./components/Explorer";
import Seats from "./components/Seats";

export default function Home() {
  const { rows, updatedAt } = getRows();
  // 첫 화면 예시: 데이터가 충분한 업종 중 빈자리가 가장 많은 곳 (실제 데이터)
  const example = [...rows].filter((r) => !r.lowData).sort((a, b) => b.index - a.index)[0];
  const filled = example ? Math.round(example.leaderRate * 10) : 0;

  return (
    <>
      <section className="hero">
        <div>
          <h1>AI가 아직 1등을 정하지 못한 업종을 찾아보세요</h1>
          <p className="lead">
            손님들은 이제 &ldquo;근처 미용실 추천해 줘&rdquo;를 AI에게 묻습니다. 업종마다 AI에게 10번 물었을 때 1위
            브랜드가 몇 번 나오는지 세어 보면, 아직 자리가 비어 있는 업종이 보여요.
          </p>
        </div>
        {example && (
          <div className="example">
            <p className="what">지금 빈자리가 가장 많은 업종</p>
            <p className="name">
              <Link href={`/c/${encodeURIComponent(example.key)}`}>{example.name}</Link>
            </p>
            <Seats rate={example.leaderRate} size="lg" />
            <p className="read">
              AI에게 10번 물으면 1위 브랜드는 <b>{filled}번</b> 나와요. 나머지 <b>{10 - filled}자리</b>는 아직 비어
              있어요.
            </p>
          </div>
        )}
      </section>

      {rows.length === 0 ? (
        <p className="empty">업종 지표를 계산하고 있어요. 매일 아침 자동으로 채워지니 내일 다시 와 주세요.</p>
      ) : (
        <Explorer rows={rows} updatedAt={updatedAt} />
      )}
    </>
  );
}
