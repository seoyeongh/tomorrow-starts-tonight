// 기록 내보내기/가져오기 (화면과 분리된 순수 함수)
import { normalizeLogs } from "./log.js";
import { formatTime } from "./sleepMath.js";

export const APP_ID = "tomorrow-starts-tonight";
export const FORMAT_VERSION = 1;

/** JSON 파일 내용 */
export function exportJson(logs, now = new Date()) {
  return JSON.stringify(
    { app: APP_ID, version: FORMAT_VERSION, exportedAt: now.toISOString(), logs: normalizeLogs(logs) },
    null,
    2
  );
}

/** CSV 한 칸 처리: 따옴표 이스케이프 + 엑셀 수식 실행 방지(= + - @ 로 시작하면 앞에 ' 추가) */
export function csvCell(v) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 엑셀용 CSV. 한글이 깨지지 않도록 맨 앞에 BOM을 붙여요. 오래된 날짜부터 */
export function exportCsv(logs) {
  const head = ["날짜", "컨디션(1-5)", "메모", "계획 수면 시간(분)", "계획 취침", "계획 기상"];
  const rows = normalizeLogs(logs)
    .slice()
    .reverse()
    .map((l) => [
      l.date,
      l.mood,
      l.note,
      l.sleepMin ?? "",
      l.bed === null ? "" : formatTime(l.bed),
      l.wake === null ? "" : formatTime(l.wake),
    ]);
  return "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * 가져온 파일 읽기. 반환: { ok:true, logs, skipped } 또는 { ok:false, error }
 * 이 앱의 JSON 형식, 또는 기록 배열만 있는 JSON을 받아요.
 */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(String(text).replace(/^﻿/, ""));
  } catch {
    return { ok: false, error: "읽을 수 없는 파일이에요." };
  }
  let arr = null;
  if (Array.isArray(data)) arr = data;
  else if (data && typeof data === "object" && data.app === APP_ID && Array.isArray(data.logs)) arr = data.logs;
  if (!arr) return { ok: false, error: "이 앱에서 내보낸 기록 파일이 아니에요." };

  const logs = normalizeLogs(arr);
  if (!logs.length) return { ok: false, error: "불러올 수 있는 기록이 없어요." };
  return { ok: true, logs, skipped: arr.length - logs.length };
}

/** 합치기: 날짜가 겹치면 가져온 쪽이 우선, 기존 기록은 지우지 않아요. 반환: { logs, added, replaced } */
export function mergeLogs(current, incoming) {
  const cur = normalizeLogs(current);
  const inc = normalizeLogs(incoming);
  const curDates = new Set(cur.map((l) => l.date));
  const replaced = inc.filter((l) => curDates.has(l.date)).length;
  return { logs: normalizeLogs([...cur, ...inc]), added: inc.length - replaced, replaced };
}

export const fileStamp = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
