// 아침 컨디션 기록의 계산 (화면과 분리된 순수 함수)

export const MOODS = [
  { v: 1, face: "😫", label: "매우 피곤" },
  { v: 2, face: "😕", label: "피곤" },
  { v: 3, face: "😐", label: "보통" },
  { v: 4, face: "🙂", label: "개운" },
  { v: 5, face: "😄", label: "아주 개운" },
];

const pad2 = (n) => String(n).padStart(2, "0");

/** Date -> "YYYY-MM-DD" (기기의 현지 날짜) */
export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** "YYYY-MM-DD"에서 n일 전/후 */
export function shiftKey(key, days) {
  const [y, m, d] = key.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d + days));
}

/** "YYYY-MM-DD" -> "12월 4일 (금)" */
export function prettyDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  const w = "일월화수목금토"[new Date(y, m - 1, d).getDay()];
  return `${m}월 ${d}일 (${w})`;
}

/** 저장된 기록을 안전하게 정리: 올바른 항목만, 날짜 중복 제거(뒤의 것 우선), 최신순 */
export function normalizeLogs(raw) {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map();
  for (const e of raw) {
    if (!e || typeof e !== "object") continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) continue;
    const mood = Math.round(Number(e.mood));
    if (!(mood >= 1 && mood <= 5)) continue;
    const sleepMin = Number(e.sleepMin);
    byDate.set(e.date, {
      date: e.date,
      mood,
      note: String(e.note ?? "").slice(0, 100),
      sleepMin: Number.isFinite(sleepMin) && sleepMin > 0 ? Math.round(sleepMin) : null,
      bed: typeof e.bed === "number" ? e.bed : null,
      wake: typeof e.wake === "number" ? e.wake : null,
    });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** 같은 날짜 기록은 덮어쓰기 */
export function upsertLog(logs, entry) {
  return normalizeLogs([...logs.filter((l) => l.date !== entry.date), entry]);
}

export function removeLog(logs, date) {
  return logs.filter((l) => l.date !== date);
}

/** 최근 n일(오늘 포함) 칸. 기록 없으면 mood null. 오래된 날 -> 오늘 순 */
export function lastDays(logs, todayKeyStr, n = 7) {
  const map = new Map(logs.map((l) => [l.date, l]));
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = shiftKey(todayKeyStr, -i);
    out.push({ date: k, mood: map.has(k) ? map.get(k).mood : null });
  }
  return out;
}

/** 평균 (소수 첫째 자리). 기록 없으면 null */
export function averageMood(entries) {
  const v = entries.map((e) => e.mood).filter((m) => typeof m === "number");
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
}

/**
 * 수면 시간별 평균 컨디션. 30분 단위 반올림으로 묶음. 기록이 2개 이상인 구간만.
 * 반환: [{ sleepMin, avg, count }] 수면 시간 짧은 순
 */
export function moodBySleep(logs) {
  const g = new Map();
  for (const l of logs) {
    if (!l.sleepMin) continue;
    const k = Math.round(l.sleepMin / 30) * 30;
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(l);
  }
  return [...g.entries()]
    .filter(([, arr]) => arr.length >= 2)
    .map(([sleepMin, arr]) => ({ sleepMin, avg: averageMood(arr), count: arr.length }))
    .sort((a, b) => a.sleepMin - b.sleepMin);
}

/** 오늘부터 거꾸로 하루도 빠짐없이 이어진 기록 일수. 오늘 기록이 없으면 0 */
export function streakDays(logs, todayKeyStr) {
  const have = new Set(logs.map((l) => l.date));
  let n = 0;
  let k = todayKeyStr;
  while (have.has(k)) {
    n++;
    k = shiftKey(k, -1);
  }
  return n;
}
