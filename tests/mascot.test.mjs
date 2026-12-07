// 실행: node tests/mascot.test.mjs
import assert from "node:assert/strict";
import { pickLine, LINES, streakLine, periodOf } from "../js/mascotLines.js";
import { streakDays } from "../js/log.js";
let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const L = (d) => ({ date: d, mood: 3 });

check("시간대 구분", () => {
  assert.equal(periodOf(7), "dawn"); assert.equal(periodOf(13), "day"); assert.equal(periodOf(22), "evening");
  assert.equal(periodOf(0), "late"); assert.equal(periodOf(4), "late"); assert.equal(periodOf(5), "dawn");
});
check("계획 멘트: 취침 시각 자리({bed})가 멘트에 있음", () =>
  assert.ok(Object.values(LINES.plan).flat().some((l) => (l.text + l.sub).includes("{bed}"))));
check("취침 시각을 모르면 {bed} 멘트를 건너뜀", () => {
  for (let i = 0; i < 30; i++) {
    const r = pickLine("plan", { hour: 21 }, () => (i % 5) / 5);
    assert.ok(!(r.text + r.sub).includes("{bed}") && !(r.text + r.sub).includes("잘 시간"), r.text + r.sub);
  }
});
check("계획 멘트: 모든 멘트가 알람 설정을 안내", () => assert.ok(Object.values(LINES.plan).flat().every((l) => (l.text + l.sub).includes("알람"))));
check("계획 멘트: {bed}가 남지 않고 취침 시각으로 바뀜", () => {
  let withBed = 0;
  for (let i = 0; i < 40; i++) {
    const r = pickLine("plan", { hour: 21, bed: "23:30" }, () => (i % 4) / 4);
    const t = r.text + r.sub;
    assert.ok(!t.includes("{bed}"), t);
    if (t.includes("23:30")) withBed++;
  }
  assert.ok(withBed > 0);
});
check("계획 멘트: 새벽엔 늦은 시간용", () => assert.ok(LINES.plan.late.some((l) => l.text === pickLine("plan", { hour: 2, bed: "03:00" }, () => 0).text)));
check("잘 자요 멘트는 달", () => assert.equal(pickLine("goodnight", { hour: 22 }).who, "moon"));
check("잘 자요 멘트: 모든 시간대(0~23시) 문구 있음", () => {
  for (let h = 0; h < 24; h++) assert.ok(pickLine("goodnight", { hour: h }).text.length > 3);
});
check("아침 기록 멘트는 해", () => assert.equal(pickLine("morning", { hour: 8, mood: 4 }).who, "sun"));
check("컨디션 5점은 활짝 웃는 표정", () => assert.equal(pickLine("morning", { hour: 8, mood: 5 }, () => 0).face, "cheer"));
check("컨디션 낮으면 위로 표정, 시간대 무관", () => {
  assert.equal(pickLine("morning", { hour: 20, mood: 1 }, () => 0).face, "gentle");
  assert.equal(pickLine("morning", { hour: 8, mood: 2 }, () => 0).face, "gentle");
});
check("저녁에 기록하면 저녁 인사", () => assert.ok(LINES.morning.evening.some((l) => l.text === pickLine("morning", { hour: 20, mood: 4 }, () => 0).text)));
check("같은 멘트가 연달아 안 나옴", () => {
  const a = pickLine("morning", { hour: 8, mood: 4 }, () => 0).text;
  const b = pickLine("morning", { hour: 8, mood: 4 }, () => 0).text;
  assert.notEqual(a, b);
});
check("연속 기록 한마디", () => {
  assert.equal(streakLine(0, 5), ""); assert.ok(streakLine(1, 1).includes("첫 기록"));
  assert.ok(streakLine(2, 2).includes("2일째")); assert.ok(streakLine(3, 3).includes("3일 연속"));
  assert.ok(streakLine(7, 9).includes("일주일")); assert.ok(streakLine(30, 40).includes("30일"));
});
check("아침 멘트에 연속 기록이 sub로 붙음", () => assert.ok(pickLine("morning", { hour: 8, mood: 4, streak: 3, total: 3 }).sub.includes("3일")));
check("야단치는 말 없음", () => {
  const all = JSON.stringify(LINES);
  for (const w of ["왜 ", "안 ", "못 ", "게으", "실망", "또 "]) assert.ok(!all.includes(w), w);
});
check("표정 이름이 정해진 것만 사용", () => {
  const ok = new Set(["sleepy", "happy", "wink", "cheer", "gentle"]);
  const all = [...Object.values(LINES.plan).flat(), ...Object.values(LINES.goodnight).flat(), ...Object.values(LINES.morning).flat()];
  assert.ok(all.every((l) => ok.has(l.face)));
});
check("연속 기록 일수 계산", () => {
  const logs = [L("2026-12-04"), L("2026-12-03"), L("2026-12-02"), L("2026-11-30")];
  assert.equal(streakDays(logs, "2026-12-04"), 3);
  assert.equal(streakDays(logs, "2026-12-05"), 0);
  assert.equal(streakDays([L("2026-12-04")], "2026-12-04"), 1);
});
check("계획 멘트 큰 글씨는 항상 '계획에 맞춰 지금 알람을 설정하세요!'", () =>
  assert.ok(Object.values(LINES.plan).flat().every((l) => l.text === "계획에 맞춰 지금 알람을 설정하세요!")));
check("계획 멘트 작은 글씨는 위로 한마디", () =>
  assert.ok(Object.values(LINES.plan).flat().every((l) => /수고|애썼|고생|토닥|해냈/.test(l.sub))));
check("달(잠자리) 멘트에 토닥토닥이 포함된 것이 있음", () =>
  assert.ok(JSON.stringify(LINES.goodnight).includes("토닥토닥") && JSON.stringify(LINES.plan).includes("토닥토닥")));
check("캘린더 추가한 경우(planCal)는 알람 안내 없이 포근한 말만", () => {
  for (const l of Object.values(LINES.planCal).flat()) assert.ok(!(l.text + l.sub).includes("알람을 설정") && !(l.text + l.sub).includes("알람 시각"), l.text);
  const r = pickLine("planCal", { hour: 21, bed: "23:30" }, () => 0);
  assert.equal(r.who, "moon"); assert.ok(r.text.length > 3 && !(r.text + r.sub).includes("{bed}"));
});
check("추가하지 않은 경우(plan)는 알람 설정 안내가 큰 글씨", () => assert.equal(pickLine("plan", { hour: 21, bed: "23:30" }, () => 0).text, "계획에 맞춰 지금 알람을 설정하세요!"));
console.log(`\n${pass}개 통과`);
