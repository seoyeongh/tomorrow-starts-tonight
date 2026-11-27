// 실행: node tests/sound.test.mjs
import assert from "node:assert/strict";
import { SOUNDS, TIMER_OPTIONS, volumeToGain, remainingSec, fadeFactor, formatClock, timerLabel, normalizeSound, DEFAULT_SOUND } from "../js/soundMix.js";

let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };

check("소리 5종, id 중복 없음", () => { assert.equal(SOUNDS.length, 5); assert.equal(new Set(SOUNDS.map((s) => s.id)).size, 5); });
check("타이머 선택지에 '계속(0)' 포함", () => assert.ok(TIMER_OPTIONS.includes(0)));
check("음량 0은 무음, 1은 base", () => { assert.equal(volumeToGain(0, 0.9), 0); assert.equal(volumeToGain(1, 0.9), 0.9); });
check("음량은 0~1로 제한", () => { assert.equal(volumeToGain(5), 1); assert.equal(volumeToGain(-1), 0); assert.equal(volumeToGain("abc"), 0); });
check("남은 시간: 계속이면 null", () => assert.equal(remainingSec(null, 1000), null));
check("남은 시간 계산/올림/0 미만 없음", () => { assert.equal(remainingSec(61000, 1000), 60); assert.equal(remainingSec(1500, 1000), 1); assert.equal(remainingSec(0, 5000), 0); });
check("페이드: 계속이면 1", () => assert.equal(fadeFactor(null), 1));
check("페이드: 30초 넘게 남으면 1", () => assert.equal(fadeFactor(120), 1));
check("페이드: 15초 남으면 0.5, 0초면 0", () => { assert.equal(fadeFactor(15), 0.5); assert.equal(fadeFactor(0), 0); });
check("페이드: 짧은 타이머(20초)는 절반부터", () => { assert.equal(fadeFactor(10, 30, 20), 1); assert.equal(fadeFactor(5, 30, 20), 0.5); });
check("시계 표기", () => { assert.equal(formatClock(75), "01:15"); assert.equal(formatClock(3725), "1:02:05"); assert.equal(formatClock(-3), "00:00"); });
check("타이머 이름", () => { assert.equal(timerLabel(0), "계속"); assert.equal(timerLabel(30), "30분"); assert.equal(timerLabel(120), "2시간"); assert.equal(timerLabel(90), "90분"); });
check("정리: null이면 기본값(빗소리만 켜짐, 30분)", () => {
  const n = normalizeSound(null);
  assert.equal(n.timerMin, 30); assert.equal(n.on.rain, true); assert.equal(n.on.waves, false);
});
check("정리: 이상한 값 보정", () => {
  const n = normalizeSound({ on: { rain: 1 }, vol: { rain: 9, waves: "x" }, timerMin: 7 });
  assert.equal(n.vol.rain, 1); assert.equal(n.vol.waves, 0); assert.equal(n.timerMin, 30); assert.equal(n.on.rain, true);
});
check("정리: 저장값 유지", () => {
  const n = normalizeSound({ on: { wind: true }, vol: { wind: 0.3 }, timerMin: 0 });
  assert.equal(n.timerMin, 0); assert.equal(n.vol.wind, 0.3); assert.equal(n.on.rain, false);
});
console.log(`\n${pass}개 통과`);
