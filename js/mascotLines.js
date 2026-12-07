// 캐릭터 멘트 고르기 (화면과 분리된 순수 함수).
// 말투: 다정한 존댓말. 응원과 칭찬만 하고, 야단치거나 죄책감을 주는 말은 쓰지 않아요.
// 멘트를 바꾸거나 늘리고 싶으면 이 파일의 목록만 고치면 돼요. {bed} 는 취침 시각으로 바뀌어요.

export const LINES = {
  // 수면 계획을 정했을 때 (달). 계획을 평가하지 않고, 하루를 토닥이는 위로가 앞에 와요. 10분 전 안내 약속은 작은 글씨로.
  plan: {
    normal: [
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "오늘 하루도 수고했어요. {bed}에 푹 잘 수 있게요", face: "happy" },
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "토닥토닥, 오늘도 잘 해냈어요", face: "sleepy" },
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "고생 많았어요. 알람 시각은 아래에 있어요", face: "happy" },
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "오늘 하루, 애썼어요", face: "sleepy" },
    ],
    late: [
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "늦은 시간까지 애썼어요. {bed}에 잘 수 있게요", face: "sleepy" },
      { text: "계획에 맞춰 지금 알람을 설정하세요!", sub: "오늘도 고생 많았어요. 알람 시각은 아래에 있어요", face: "happy" },
    ],
  },
  // 캘린더 알림을 추가한 경우: 알람 안내 없이 포근한 말만
  planCal: {
    normal: [
      { text: "오늘 하루도 정말 수고했어요", sub: "{bed}에 편히 쉴 수 있게 도울게요", face: "happy" },
      { text: "토닥토닥, 오늘도 잘 해냈어요", sub: "이제 편히 쉴 준비를 해요", face: "sleepy" },
      { text: "고생 많았어요", sub: "푹 쉬어요. 내일의 나를 위해서요", face: "happy" },
      { text: "오늘 하루, 애썼어요", sub: "알림은 캘린더가 알려 줄 거예요", face: "sleepy" },
    ],
    late: [
      { text: "늦은 시간까지 애썼어요. 토닥토닥", sub: "이제 편히 쉬어도 괜찮아요", face: "sleepy" },
      { text: "오늘도 고생 많았어요", sub: "푹 쉬어요", face: "happy" },
    ],
  },
  // 사운드를 틀었을 때 / 안내 카드에서 사운드로 넘어왔을 때 (달)
  goodnight: {
    evening: [
      { text: "오늘 하루도 고생 많았어요. 잘 자요, 좋은 꿈 꿔요", sub: "", face: "sleepy" },
      { text: "편안한 소리와 함께 스르르 잠들어요", sub: "잘 자요", face: "sleepy" },
      { text: "오늘도 수고했어요. 내일 아침에 만나요", sub: "잘 자요 ☾", face: "happy" },
      { text: "토닥토닥, 오늘도 잘 버텼어요", sub: "편안하게 잘 자요", face: "sleepy" },
      { text: "눈을 감고 천천히 숨을 쉬어 봐요", sub: "잘 자요, 좋은 꿈 꿔요", face: "sleepy" },
    ],
    late: [
      { text: "늦은 시간까지 수고했어요. 이제 푹 자요", sub: "", face: "sleepy" },
      { text: "내일의 나를 위해 지금부터 쉬어요. 잘 자요", sub: "", face: "wink" },
      { text: "조용한 밤이에요. 눈을 감아 볼까요?", sub: "좋은 꿈 꿔요", face: "sleepy" },
    ],
    dawn: [
      { text: "아직 더 자도 괜찮아요. 포근하게 쉬어요", sub: "잘 자요", face: "sleepy" },
      { text: "조금만 더 눈을 붙여 봐요", sub: "좋은 꿈 꿔요", face: "sleepy" },
    ],
    day: [
      { text: "잠깐 쉬어 가도 좋아요. 편안한 시간 보내요", sub: "", face: "happy" },
      { text: "낮의 쉼도 보약이래요. 푹 쉬어요", sub: "", face: "wink" },
    ],
  },
  // 아침 컨디션을 기록했을 때 (해). 점수별
  morning: {
    5: [
      { text: "개운하다니 저도 기뻐요! 오늘 하루 신나게 보내요", face: "cheer" },
      { text: "최고의 아침이네요! 좋은 하루 보내세요", face: "cheer" },
    ],
    4: [
      { text: "상쾌한 아침이네요! 좋은 하루 보내세요", face: "happy" },
      { text: "기분 좋은 시작이에요. 오늘도 힘내요!", face: "wink" },
    ],
    3: [
      { text: "기록 완료! 오늘도 좋은 하루 보내세요", face: "wink" },
      { text: "차분한 아침이에요. 천천히 시작해 봐요", face: "happy" },
    ],
    low: [
      { text: "피곤한 아침이었군요. 오늘은 천천히 가도 괜찮아요", face: "gentle" },
      { text: "기록해 줘서 고마워요. 오늘 밤엔 더 푹 잘 수 있을 거예요", face: "gentle" },
    ],
    evening: [
      { text: "오늘도 수고했어요. 기록해 줘서 고마워요", face: "happy" },
      { text: "기록 완료! 오늘 하루도 정말 잘 보냈어요", face: "wink" },
    ],
    dawn: [{ text: "아직 새벽이에요. 기록 고마워요, 조금 더 쉬어도 좋아요", face: "gentle" }],
  },
};

/** 연속 기록 일수에 따른 한마디 */
export function streakLine(streak, total) {
  if (streak >= 30) return "30일 연속 기록! 정말 대단해요 ✦";
  if (streak >= 14) return "2주 연속 기록 중이에요. 멋져요 ✦";
  if (streak >= 7) return "일주일 연속 기록! 정말 멋져요 ✦";
  if (streak >= 3) return `${streak}일 연속 기록 중이에요 ✦`;
  if (streak === 2) return "2일째 기록 중이에요. 좋은 습관이 되고 있어요";
  if (total === 1) return "첫 기록이에요. 시작이 반이래요 ✦";
  return "";
}

/** 시간대 이름 (0~23시) */
export function periodOf(hour) {
  if (hour >= 5 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 24) return "evening";
  return "late"; // 0~4시
}

const last = {}; // 같은 멘트가 연달아 나오지 않게 마지막 번호를 기억

function choose(key, list, rand) {
  if (list.length === 1) return list[0];
  let i = Math.floor(rand() * list.length);
  if (i === last[key]) i = (i + 1) % list.length;
  last[key] = i;
  return list[i];
}

/**
 * 멘트 고르기. ctx: { hour, bed("23:30"), mood(1~5), streak, total }
 * 반환: { who, text, sub, face }
 */
export function pickLine(kind, ctx = {}, rand = Math.random) {
  const hour = Number.isFinite(ctx.hour) ? ctx.hour : 12;
  const fill = (s) => String(s || "").replace("{bed}", ctx.bed || "잘 시간");

  if (kind === "plan" || kind === "planCal") {
    const late = hour >= 0 && hour < 5;
    // 취침 시각을 모르면 {bed}가 들어간 멘트는 빼요
    const pool = LINES[kind][late ? "late" : "normal"].filter((l) => ctx.bed || !(l.text + l.sub).includes("{bed}"));
    const pick = choose(`${kind}-${late}`, pool, rand);
    return { who: "moon", text: fill(pick.text), sub: fill(pick.sub), face: pick.face };
  }

  if (kind === "goodnight") {
    const p = periodOf(hour);
    const pick = choose(`good-${p}`, LINES.goodnight[p === "day" ? "day" : p === "dawn" ? "dawn" : p], rand);
    return { who: "moon", text: pick.text, sub: pick.sub, face: pick.face };
  }

  if (kind === "morning") {
    const mood = Math.round(Number(ctx.mood));
    let group = mood >= 5 ? 5 : mood === 4 ? 4 : mood === 3 ? 3 : "low";
    // 컨디션이 좋지 않을 때는 시간대 인사보다 위로가 우선
    if (group !== "low") {
      if (hour >= 17) group = "evening";
      else if (hour < 5) group = "dawn";
    }
    const pick = choose(`morn-${group}`, LINES.morning[group], rand);
    return { who: "sun", text: pick.text, sub: streakLine(ctx.streak || 0, ctx.total || 0), face: pick.face };
  }

  return null;
}
