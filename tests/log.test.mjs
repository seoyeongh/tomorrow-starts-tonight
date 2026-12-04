// 실행: node tests/log.test.mjs
import assert from "node:assert/strict";
import { dateKey, shiftKey, prettyDate, normalizeLogs, upsertLog, removeLog, lastDays, averageMood, moodBySleep, MOODS } from "../js/log.js";
let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };
const E = (date, mood, sleepMin = 450) => ({ date, mood, sleepMin, note: "", bed: 1410, wake: 420 });

check("점수 단계 5개(1~5)", () => assert.deepEqual(MOODS.map((m) => m.v), [1, 2, 3, 4, 5]));
check("dateKey 형식", () => assert.equal(dateKey(new Date(2026, 11, 4)), "2026-12-04"));
check("shiftKey 월 넘김", () => { assert.equal(shiftKey("2026-12-01", -1), "2026-11-30"); assert.equal(shiftKey("2026-12-31", 1), "2027-01-01"); });
check("prettyDate 요일", () => assert.equal(prettyDate("2026-12-04"), "12월 4일 (금)"));
check("정리: 잘못된 항목 제거", () => assert.equal(normalizeLogs([null, { date: "x", mood: 3 }, { date: "2026-12-01", mood: 9 }, E("2026-12-02", 4)]).length, 1));
check("정리: 배열 아니면 빈 배열", () => assert.deepEqual(normalizeLogs("abc"), []));
check("정리: 최신순", () => assert.equal(normalizeLogs([E("2026-12-01", 3), E("2026-12-03", 4)])[0].date, "2026-12-03"));
check("같은 날 덮어쓰기", () => {
  const r = upsertLog([E("2026-12-04", 2)], E("2026-12-04", 5));
  assert.equal(r.length, 1); assert.equal(r[0].mood, 5);
});
check("삭제", () => assert.equal(removeLog([E("2026-12-04", 2)], "2026-12-04").length, 0));
check("최근 7일: 7칸, 마지막은 오늘, 없는 날 null", () => {
  const d = lastDays([E("2026-12-04", 4), E("2026-12-02", 2)], "2026-12-04", 7);
  assert.equal(d.length, 7); assert.equal(d[6].date, "2026-12-04"); assert.equal(d[6].mood, 4);
  assert.equal(d[4].mood, 2); assert.equal(d[5].mood, null); assert.equal(d[0].date, "2026-11-28");
});
check("평균", () => { assert.equal(averageMood([{ mood: 3 }, { mood: 4 }]), 3.5); assert.equal(averageMood([]), null); });
check("수면 시간별: 2개 이상만, 30분 단위 묶음", () => {
  const r = moodBySleep([E("2026-12-01", 4, 450), E("2026-12-02", 2, 455), E("2026-12-03", 5, 360)]);
  assert.equal(r.length, 1); assert.equal(r[0].sleepMin, 450); assert.equal(r[0].avg, 3); assert.equal(r[0].count, 2);
});
check("계획 없는 기록(sleepMin null)은 수면별 통계 제외", () =>
  assert.equal(moodBySleep([E("2026-12-01", 4, null), E("2026-12-02", 4, null)]).length, 0));
console.log(`\n${pass}개 통과`);
