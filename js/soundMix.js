// 사운드 믹서의 설정과 계산 (소리를 내지 않는 순수 함수들)

// 소리 목록. 추가/삭제는 여기서, 실제 합성 방법은 audio.js의 BUILDERS와 id를 맞춰요.
export const SOUNDS = [
  { id: "rain", name: "빗소리", icon: "🌧", base: 0.9 },
  { id: "waves", name: "파도", icon: "🌊", base: 1.0 },
  { id: "wind", name: "바람", icon: "🍃", base: 0.9 },
  { id: "white", name: "화이트 노이즈", icon: "〰", base: 0.35 },
  { id: "deep", name: "깊은 저음", icon: "◌", base: 1.0 },
];

// 타이머 선택지(분). 0 = 계속(끄기 전까지 재생)
export const TIMER_OPTIONS = [15, 30, 60, 90, 120, 0];

export const FADE_SEC = 30; // 타이머가 끝나기 전 이 시간 동안 서서히 작아짐

export const DEFAULT_SOUND = {
  on: { rain: true },
  vol: { rain: 0.6, waves: 0.6, wind: 0.5, white: 0.5, deep: 0.5 },
  timerMin: 30,
};

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : 0));

/** 슬라이더 값(0~1) -> 실제 음량. 귀에는 제곱 곡선이 자연스러워요. */
export function volumeToGain(vol, base = 1) {
  const v = clamp01(vol);
  return v * v * base;
}

/** 타이머 남은 초. endAt이 null(계속)이면 null */
export function remainingSec(endAt, now) {
  if (endAt == null) return null;
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

/** 끝나기 직전 줄어드는 배율(1 -> 0). 계속 재생이면 항상 1 */
export function fadeFactor(remaining, fadeSec = FADE_SEC, totalSec = Infinity) {
  if (remaining == null) return 1;
  const f = Math.min(fadeSec, totalSec / 2);
  if (f <= 0) return remaining > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, remaining / f));
}

/** 초 -> "mm:ss" 또는 "h:mm:ss" */
export function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${String(m).padStart(2, "0")}:${r}`;
}

/** 타이머 칩 글자 */
export function timerLabel(min) {
  if (!min) return "계속";
  if (min >= 60 && min % 60 === 0) return `${min / 60}시간`;
  return `${min}분`;
}

/** 저장된 값이 이상해도 안전하게 정리 */
export function normalizeSound(raw) {
  const d = DEFAULT_SOUND;
  const r = raw && typeof raw === "object" ? raw : {};
  const on = {};
  const vol = {};
  for (const s of SOUNDS) {
    on[s.id] = r.on && typeof r.on === "object" ? !!r.on[s.id] : !!d.on[s.id];
    vol[s.id] = r.vol && r.vol[s.id] !== undefined ? clamp01(r.vol[s.id]) : d.vol[s.id];
  }
  const t = Number(r.timerMin);
  const timerMin = TIMER_OPTIONS.includes(t) ? t : d.timerMin;
  return { on, vol, timerMin };
}
