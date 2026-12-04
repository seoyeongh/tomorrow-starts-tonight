// 실행: node tests/help.test.mjs
import assert from "node:assert/strict";
import { HELP_SECTIONS, helpCount } from "../js/helpContent.js";
let pass = 0;
const check = (n, f) => { try { f(); pass++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };
const all = HELP_SECTIONS.flatMap((s) => s.items);

check("분류 3개 이상, 항목이 충분함", () => { assert.ok(HELP_SECTIONS.length >= 3); assert.ok(helpCount() >= 12); assert.equal(helpCount(), all.length); });
check("모든 분류에 제목과 항목이 있음", () => assert.ok(HELP_SECTIONS.every((s) => s.title && s.items.length > 0)));
check("모든 항목에 질문과 답이 있음", () => assert.ok(all.every((i) => i.q.trim().length > 3 && i.a.trim().length > 10)));
check("질문 중복 없음", () => assert.equal(new Set(all.map((i) => i.q)).size, all.length));
check("핵심 주제가 포함됨(소리/기록 사라짐/알림/동작 줄이기/백업/수면 시간 범위)", () => {
  const t = JSON.stringify(HELP_SECTIONS);
  for (const w of ["무음 스위치", "기록이 사라졌어요", "서버가 없어서", "동작 줄이기", "백업 파일", "4시간~12시간"]) assert.ok(t.includes(w), w);
});
check("앱 설명과 맞는 숫자: 30분 전/10분 전, 타이머 30초 페이드", () => {
  const t = JSON.stringify(HELP_SECTIONS);
  assert.ok(t.includes("30분 전") && t.includes("10분 전") && t.includes("30초"));
});
console.log(`\n${pass}개 통과`);
