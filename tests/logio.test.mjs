// 실행: node tests/logio.test.mjs
import assert from "node:assert/strict";
import { exportJson, exportCsv, csvCell, parseImport, mergeLogs, APP_ID } from "../js/logIO.js";
let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };
const E = (date, mood, extra = {}) => ({ date, mood, note: "", sleepMin: 450, bed: 1410, wake: 420, ...extra });
const A = [E("2026-12-01", 3), E("2026-12-02", 4, { note: "잘 잠, \"푹\"" }), E("2026-12-03", 5)];

check("JSON 내보내기 → 가져오기 왕복 동일", () => {
  const r = parseImport(exportJson(A));
  assert.ok(r.ok); assert.equal(r.logs.length, 3);
  assert.deepEqual(r.logs.map((l) => l.date), ["2026-12-03", "2026-12-02", "2026-12-01"]);
  assert.equal(r.logs.find((l) => l.date === "2026-12-02").note, "잘 잠, \"푹\"");
});
check("JSON에 앱 식별자/버전", () => { const d = JSON.parse(exportJson(A)); assert.equal(d.app, APP_ID); assert.equal(d.version, 1); });
check("기록 배열만 있는 JSON도 가져오기", () => assert.equal(parseImport(JSON.stringify(A)).logs.length, 3));
check("BOM 붙은 파일도 가져오기", () => assert.ok(parseImport("﻿" + exportJson(A)).ok));
check("깨진 파일 거부", () => assert.equal(parseImport("{abc").ok, false));
check("다른 앱 JSON 거부", () => assert.equal(parseImport('{"app":"other","logs":[]}').ok, false));
check("유효 기록 0건이면 거부", () => assert.equal(parseImport(JSON.stringify([{ date: "x", mood: 9 }])).ok, false));
check("일부 잘못된 항목은 건너뛰고 개수 알림", () => {
  const r = parseImport(JSON.stringify([...A, { date: "bad", mood: 3 }]));
  assert.equal(r.logs.length, 3); assert.equal(r.skipped, 1);
});
check("CSV: BOM으로 시작, 헤더, 오래된 날짜부터", () => {
  const c = exportCsv(A); const lines = c.trim().split("\r\n");
  assert.ok(c.startsWith("﻿날짜,")); assert.equal(lines.length, 4); assert.ok(lines[1].startsWith("2026-12-01,3,"));
});
check("CSV: 시각 표기와 쉼표/따옴표 이스케이프", () => {
  const c = exportCsv(A);
  assert.ok(c.includes("450,23:30,07:00")); assert.ok(c.includes('"잘 잠, ""푹"""'));
});
check("CSV: 계획 없는 기록은 빈 칸", () => assert.ok(exportCsv([E("2026-12-01", 3, { sleepMin: null, bed: null, wake: null })]).includes("2026-12-01,3,,,,")));
check("CSV: 수식 주입 방지", () => { assert.equal(csvCell("=1+1"), "'=1+1"); assert.equal(csvCell("@a"), "'@a"); assert.equal(csvCell("-5"), "'-5"); });
check("합치기: 겹치면 가져온 쪽 우선, 기존 유지", () => {
  const m = mergeLogs([E("2026-12-01", 1), E("2026-12-09", 2)], [E("2026-12-01", 5), E("2026-12-02", 4)]);
  assert.equal(m.logs.length, 3); assert.equal(m.added, 1); assert.equal(m.replaced, 1);
  assert.equal(m.logs.find((l) => l.date === "2026-12-01").mood, 5);
  assert.ok(m.logs.some((l) => l.date === "2026-12-09"));
});
check("합치기: 빈 기록에 가져오기", () => assert.equal(mergeLogs([], A).added, 3));
console.log(`\n${pass}개 통과`);
