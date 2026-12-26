import Link from "next/link";
import { getRows, latestWeek, type Row } from "@/lib/data";
import { TIER_LABEL, seatCaption, type Tier } from "@/lib/opportunity";
import Explorer from "./components/Explorer";
import Seats from "./components/Seats";
import SeatKey from "./components/SeatKey";
import HeroBackdrop from "./components/HeroBackdrop";
import HeroSearch from "./components/HeroSearch";
import HeroHelp from "./components/HeroHelp";
import Discoveries from "./components/Discoveries";
import { computeInsights } from "@/lib/insights";

const TIER_RANGE: Record<Tier, string> = {
  open: "추천 10번 중 1등 0~2번: 1등도 드물게 추천돼요",
  contested: "추천 10번 중 1등 3~4번: 여러 브랜드가 엇비슷해요",
  locked: "추천 10번 중 1등 5번 이상: 1등이 자주 추천돼요",
};

const NEXT_STEP: Record<Tier, string> = {
  open: "“1등도 자주 추천되지 않네. AI가 참고하는 지도·블로그에 가게 소개부터 올려 둬야겠다.”",
  contested: "“엇비슷하게 경쟁 중이구나. 우리 가게만의 차별점을 분명히 해야겠다.”",
  locked: "“1등이 추천을 거의 다 가져가네. 더 좁은 분야나 다른 동네를 찾아봐야겠다.”",
};

/** 받침이 있으면 "을", 없으면 "를" */
function objectParticle(word: string) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return "를";
  return (c - 0xac00) % 28 ? "을" : "를";
}

export default function Home() {
  const { rows, updatedAt } = getRows();

  // 색 읽는 법: 단계마다 실제 업종 하나씩
  const pick = (t: Tier): Row | undefined => {
    // 가게·서비스 업종을 먼저 예로 든다 (없으면 전체에서)
    const store = rows.filter((r) => r.tier === t && !r.lowData && r.root === "서비스");
    const list = store.length ? store : rows.filter((r) => r.tier === t && !r.lowData);
    if (t === "open") return list.sort((a, b) => b.index - a.index)[0];
    if (t === "locked") return list.sort((a, b) => a.index - b.index)[0];
    return list.sort((a, b) => Math.abs(a.leaderRate - 0.37) - Math.abs(b.leaderRate - 0.37))[0];
  };
  const examples = (["open", "contested", "locked"] as Tier[]).map((t) => ({ t, r: pick(t) })).filter((x) => x.r);

  // 예시: 누구나 아는 업종 하나를 실제 데이터로 따라가 본다
  const STORY_TOPICS: [RegExp, string][] = [[/카페/, "카페"], [/미용|헤어/, "미용실"], [/음식|외식|식당/, "식당"], [/헬스|피트니스|필라테스/, "운동 시설"]];
  const story = (() => {
    for (const [re, topic] of STORY_TOPICS) {
      const r = rows.filter((x) => re.test(x.name) && !x.lowData).sort((a, b) => b.questions - a.questions)[0];
      if (r) return { topic, r };
    }
    const r = rows.find((x) => !x.lowData);
    return r ? { topic: r.name, r } : null;
  })();

  return (
    <>
      <section className="hero-band">
        <HeroBackdrop />
        <div className="hero-top">
          <h1>
            <span>창업하려는 업종,</span>
            <span className="nw">AI는 이미 1등을 정했을까요?</span>
          </h1>
          <div className="hero-lead">
            <p>요즘 손님들은 가게를 AI에게 추천받아요.</p>
            <p>
              빈자리 레이더는 ChatGPT·네이버·Gemini 등 AI 6곳의 실제 답변으로, 업종마다 1등 브랜드가 얼마나 자주
              추천되는지 보여줘요.
            </p>
            <p>1등도 드물게 추천되는 업종일수록 새 가게에도 기회가 있어요.</p>
          </div>
        </div>

        <HeroSearch
          items={rows.map(({ key, name, parent, tier, leaderRate, lowData }) => ({ key, name, parent, tier, leaderRate, lowData }))}
          exampleKey={computeInsights(rows).pairs[0]?.locked.key}
        />

        <HeroHelp>
          {examples.length > 0 && (
            <div className="legend" aria-label="읽는 법">
              <p className="legend-title">이렇게 읽어요</p>

              <p className="legend-h">칸 10개의 뜻</p>
              <p className="legend-sub">AI가 이 업종을 10번 추천할 때, 1등 브랜드가 나온 만큼 칸이 차요. 이게 AI 추천 현황이에요.</p>
              <SeatKey />

              <p className="legend-h">경쟁 상황 세 가지</p>
              <ul>
                {examples.map(({ t, r }) => (
                  <li key={t}>
                    <div className="legend-top">
                      <span className={`tag tag-${t}`}>{TIER_LABEL[t]}</span>
                      <span className="legend-range">{TIER_RANGE[t]}</span>
                    </div>
                    <div className="legend-ex">
                      <Seats rate={r!.leaderRate} size="sm" />
                      <span>
                        예:{" "}
                        <Link href={`/c/${encodeURIComponent(r!.key)}`} className="legend-name" scroll={false}>
                          {r!.name}
                        </Link>{" "}
                        ({seatCaption(r!.leaderRate)})
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {story && (
            <div className="story" aria-label="사용 예시">
              <p className="story-title">
                <span className="story-tag">예시</span>
                {story.topic} 창업을 고민 중이라면 이렇게 써 보세요
              </p>

              <ol className="story-steps">
                <li>
                  <p className="step-head">
                    위 검색창에 &lsquo;{story.topic}&rsquo;{objectParticle(story.topic)} 입력해요
                  </p>
                  <div className="mini-row" aria-hidden>
                    <span className="mini-name">{story.r.name}</span>
                    <Seats rate={story.r.leaderRate} size="sm" />
                    <span className={`mini-times idx-${story.r.tier}`}>{TIER_LABEL[story.r.tier]}</span>
                  </div>
                </li>
                <li>
                  <p className="step-head">눌러서 자세히 봐요</p>
                  <p className="step-body">AI에게 실제로 한 질문, AI가 추천한 브랜드, 우리 동네 결과까지 확인해요.</p>
                </li>
                <li>
                  <p className="step-head">다음 할 일을 정해요</p>
                  <p className="thought">{NEXT_STEP[story.r.tier]}</p>
                </li>
              </ol>

              <Link className="story-button" href={`/c/${encodeURIComponent(story.r.key)}`} scroll={false}>
                &lsquo;{story.r.name}&rsquo; 직접 열어 보기
              </Link>
            </div>
          )}
        </HeroHelp>
      </section>

      {rows.length > 0 && <Discoveries rows={rows} week={latestWeek(rows)} />}

      {rows.length === 0 ? (
        <p className="empty">업종 지표를 계산하고 있어요. 자동으로 채워지니 잠시 뒤에 다시 와 주세요.</p>
      ) : (
        <Explorer rows={rows} updatedAt={updatedAt} week={latestWeek(rows)} />
      )}
    </>
  );
}
