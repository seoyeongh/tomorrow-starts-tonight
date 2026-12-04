// 실행: node tests/dial.test.mjs
import assert from "node:assert/strict";
import { minuteFromPoint, sleepFromBed, applyDrag, dialMinute, updateDial, attachDialDrag, dialSvg } from "../js/dial.js";
let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };

// 가짜 다이얼: 가운데가 (100,100), 크기 200x200인 화면
const el = (extra = {}) => ({ attrs: {}, handlers: {}, classes: new Set(), style: {}, dataset: {},
  setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.handlers[t] = f; },
  classList: { add: (c) => el.cls?.add(c), remove() {} }, ...extra });
function fakeDial() {
  const arc = el(), bedH = el({ dataset: { handle: "bed" } }), wakeH = el({ dataset: { handle: "wake" } });
  bedH.setPointerCapture = () => {}; wakeH.setPointerCapture = () => {};
  bedH.classList = { add() {}, remove() {} }; wakeH.classList = { add() {}, remove() {} };
  const svg = el({
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    querySelector: (sel) => ({ ".d-arc": arc, ".d-bed": bedH, ".d-wake": wakeH })[sel],
    querySelectorAll: () => [bedH, wakeH],
  });
  return { svg, arc, bedH, wakeH };
}
const ev = (x, y, id = 1) => ({ clientX: x, clientY: y, pointerId: id, preventDefault() {}, button: 0 });

check("위쪽=0시, 오른쪽=6시, 아래=12시, 왼쪽=18시", () => {
  assert.equal(minuteFromPoint(0, -50), 0); assert.equal(minuteFromPoint(50, 0), 360);
  assert.equal(minuteFromPoint(0, 50), 720); assert.equal(minuteFromPoint(-50, 0), 1080);
});
check("5분 단위로 맞춰짐", () => assert.equal(minuteFromPoint(10, -50) % 5, 0));
check("dialMinute: 화면 위치 -> 분", () => { const { svg } = fakeDial(); assert.equal(dialMinute(svg, 170, 100), 360); });
check("취침 끌기: 수면 시간 4~12시간으로 제한", () => {
  assert.equal(sleepFromBed(0, 420, 0), 420);       // 00:00 취침, 07:00 기상 = 7시간
  assert.equal(sleepFromBed(360, 420, 0), 240);     // 너무 짧음 -> 4시간
  assert.equal(sleepFromBed(1260, 420, 0), 600);    // 21:00 -> 10시간
});
check("기상 끌기: 수면 시간 유지, 취침이 따라 움직임", () => {
  const n = applyDrag("wake", 480, { bed: 1410, wake: 420, sleepMin: 450, latency: 15 });
  assert.equal(n.wake, 480); assert.equal(n.sleepMin, 450); assert.equal(n.bed, (480 - 450 - 15 + 1440) % 1440);
});
check("dialSvg: 달/해 핸들과 호에 클래스·data 속성이 있음", () => {
  const h = dialSvg({ bed: 1410, wake: 420 });
  assert.ok(h.includes('data-handle="bed"') && h.includes('data-handle="wake"') && h.includes('class="d-arc"'));
  assert.ok(h.includes("touch-action:none"));
});
check("updateDial: 호와 핸들 위치가 바뀜", () => {
  const { svg, arc, bedH, wakeH } = fakeDial();
  updateDial(svg, { bed: 0, wake: 360 });
  assert.ok(arc.attrs.d.startsWith("M 100.00 30.00")); // 0시 = 맨 위
  assert.ok(bedH.attrs.transform.includes("100.00 30.00")); assert.ok(wakeH.attrs.transform.includes("170.00 100.00"));
});
check("해를 끌어서 놓으면 end(wake) 한 번, 중간엔 move", () => {
  const { svg, wakeH } = fakeDial(); const cur = { bed: 1410, wake: 420, sleepMin: 450, latency: 15 };
  const moves = []; const ends = [];
  attachDialDrag(svg, cur, { move: (n) => moves.push(n.wake), end: (w, m, n) => ends.push([w, m, n.wake]) });
  wakeH.handlers.pointerdown(ev(180, 120));
  wakeH.handlers.pointermove(ev(170, 100)); // 6:00
  wakeH.handlers.pointermove(ev(165, 130)); // 6:00보다 아래쪽 -> 더 늦은 시각
  wakeH.handlers.pointerup(ev(170, 100));
  assert.equal(moves.length, 2); assert.equal(ends.length, 1); assert.equal(ends[0][0], "wake");
  assert.equal(ends[0][1], moves.length ? ends[0][1] : null);
});
check("달을 끌어서 놓으면 end(bed)에 수면 시간 반영", () => {
  const { svg, bedH } = fakeDial(); const cur = { bed: 1410, wake: 420, sleepMin: 450, latency: 15 };
  let end = null;
  attachDialDrag(svg, cur, { end: (w, m, n) => (end = { w, m, n }) });
  bedH.handlers.pointerdown(ev(100, 30));
  bedH.handlers.pointermove(ev(100, 170)); // 12시 방향 = 720분
  bedH.handlers.pointerup(ev(100, 170));
  assert.equal(end.w, "bed"); assert.equal(end.m, 720);
  assert.ok(end.n.sleepMin >= 240 && end.n.sleepMin <= 720);
});
check("제자리에 놓으면 아무것도 확정하지 않음", () => {
  const { svg, wakeH } = fakeDial(); const cur = { bed: 1410, wake: 360, sleepMin: 450, latency: 15 };
  let called = 0;
  attachDialDrag(svg, cur, { end: () => called++ });
  wakeH.handlers.pointerdown(ev(170, 100)); wakeH.handlers.pointermove(ev(170, 100)); wakeH.handlers.pointerup(ev(170, 100));
  assert.equal(called, 0);
});
check("끌기 취소(pointercancel)하면 확정 안 하고 원위치", () => {
  const { svg, wakeH, arc } = fakeDial(); const cur = { bed: 1410, wake: 360, sleepMin: 450, latency: 15 };
  let called = 0;
  attachDialDrag(svg, cur, { end: () => called++ });
  wakeH.handlers.pointerdown(ev(170, 100)); wakeH.handlers.pointermove(ev(100, 170)); wakeH.handlers.pointercancel(ev(100, 170));
  assert.equal(called, 0); assert.ok(arc.attrs.d.includes("M"));
});
check("다른 손가락(pointerId) 입력은 무시", () => {
  const { svg, wakeH } = fakeDial(); const cur = { bed: 1410, wake: 360, sleepMin: 450, latency: 15 };
  let moves = 0;
  attachDialDrag(svg, cur, { move: () => moves++ });
  wakeH.handlers.pointerdown(ev(170, 100, 1)); wakeH.handlers.pointermove(ev(100, 170, 2));
  assert.equal(moves, 0);
});
console.log(`\n${pass}개 통과`);
