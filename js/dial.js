// 24시간 원형 시간표. 자정이 맨 위, 시계 방향으로 흐릅니다.
// 취침~기상 구간을 금색 호로 보여 주고, 달(취침)과 해(기상)를 끌어서 시간을 바꿀 수 있어요.
// 휠 피커(wheel.js)와 같은 계산(applyDrag)을 써서 두 방법의 결과가 항상 같아요.
import { DAY, mod, calcBed, formatTime } from "./sleepMath.js";

export const SLEEP_MIN = 240; // 4시간
export const SLEEP_MAX = 720; // 12시간

const CX = 100, CY = 100, R = 70;

/* ---------- 순수 계산 (화면 없이 테스트 가능) ---------- */

/** 화면 좌표 -> 자정 기준 분(5분 단위). 중심에서 위쪽이 0시 */
export function minuteFromPoint(dx, dy) {
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  deg = (deg + 360) % 360;
  return mod(Math.round(((deg / 360) * DAY) / 5) * 5);
}

/** 취침 시각을 bedMin으로 바꿨을 때의 수면 시간(분). 4~12시간 범위로 제한 */
export function sleepFromBed(bedMin, wake, latency) {
  const span = mod(wake - bedMin);
  const raw = span - latency;
  if (raw < SLEEP_MIN) return SLEEP_MIN;
  if (raw > SLEEP_MAX) {
    const mid = (SLEEP_MAX + SLEEP_MIN + DAY) / 2; // 반대편으로 넘어가는 경계
    return raw < mid ? SLEEP_MAX : SLEEP_MIN;
  }
  return raw;
}

/** 취침 또는 기상 시각을 바꿨을 때의 결과. 반환: { bed, wake, sleepMin } */
export function applyDrag(which, minute, cur) {
  if (which === "wake") {
    const wake = mod(minute);
    return { wake, sleepMin: cur.sleepMin, bed: calcBed(wake, cur.sleepMin, cur.latency) };
  }
  const sleepMin = sleepFromBed(minute, cur.wake, cur.latency);
  return { wake: cur.wake, sleepMin, bed: calcBed(cur.wake, sleepMin, cur.latency) };
}

/* ---------- 그리기 ---------- */

const pt = (min, r = R) => {
  const a = (min / DAY) * 2 * Math.PI - Math.PI / 2;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const f = (n) => n.toFixed(2);

function arcPath(bed, wake) {
  const [x1, y1] = pt(bed);
  const [x2, y2] = pt(wake);
  const span = mod(wake - bed) || DAY;
  const large = span > DAY / 2 ? 1 : 0;
  return `M ${f(x1)} ${f(y1)} A ${R} ${R} 0 ${large} 1 ${f(x2)} ${f(y2)}`;
}

export function dialSvg(plan) {
  const [bx, by] = pt(plan.bed);
  const [wx, wy] = pt(plan.wake);

  // 3시간마다 눈금과 숫자 (0, 3, 6, ... 21)
  let ticks = "";
  for (let h = 0; h < 24; h += 1) {
    const m = h * 60;
    const major = h % 3 === 0;
    const [x1, y1] = pt(m, R + 11);
    const [x2, y2] = pt(m, R + (major ? 17 : 14));
    ticks += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="var(--ivory-faint)" stroke-width="${major ? 1.4 : 0.8}" opacity="${major ? 0.9 : 0.5}"/>`;
    if (major) {
      const [tx, ty] = pt(m, R + 25);
      ticks += `<text x="${f(tx)}" y="${f(ty + 3)}" text-anchor="middle" font-size="9" fill="var(--ivory-dim)">${h}</text>`;
    }
  }

  return `<svg viewBox="0 0 200 200" role="group"
      aria-label="24시간 시간표. 취침 ${formatTime(plan.bed)}부터 기상 ${formatTime(plan.wake)}까지">
    <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="var(--card-line)" stroke-width="14"/>
    ${ticks}
    <path class="d-arc" d="${arcPath(plan.bed, plan.wake)}" fill="none" stroke="var(--gold)" stroke-width="14" stroke-linecap="butt"/>
    <g class="d-handle d-wake" data-handle="wake" transform="translate(${f(wx)} ${f(wy)})" style="touch-action:none;cursor:grab">
      <circle class="d-hit" r="19" fill="rgba(201,178,124,0.16)"/>
      <circle r="11" fill="var(--gold)"/>
      <text y="4" text-anchor="middle" font-size="11" pointer-events="none">☀</text>
    </g>
    <g class="d-handle d-bed" data-handle="bed" transform="translate(${f(bx)} ${f(by)})" style="touch-action:none;cursor:grab">
      <circle class="d-hit" r="19" fill="rgba(201,178,124,0.16)"/>
      <circle r="11" fill="var(--bg)" stroke="var(--gold)" stroke-width="3"/>
      <text y="4" text-anchor="middle" font-size="11" pointer-events="none">🌙</text>
    </g>
  </svg>`;
}

/* ---------- 끌어서 바꾸기 ---------- */

/** 화면 위치(clientX/Y) -> 자정 기준 분(5분 단위). svg의 가운데를 원의 중심으로 봐요 */
export function dialMinute(svg, clientX, clientY) {
  const r = svg.getBoundingClientRect();
  return minuteFromPoint(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
}

/** 끄는 동안 그림만 바꿔요 (다시 그리지 않고 속성만 바꿔서 끌기가 끊기지 않아요) */
export function updateDial(svg, { bed, wake }) {
  const [bx, by] = pt(bed);
  const [wx, wy] = pt(wake);
  svg.querySelector(".d-arc").setAttribute("d", arcPath(bed, wake));
  svg.querySelector(".d-bed").setAttribute("transform", `translate(${f(bx)} ${f(by)})`);
  svg.querySelector(".d-wake").setAttribute("transform", `translate(${f(wx)} ${f(wy)})`);
  svg.setAttribute("aria-label", `24시간 시간표. 취침 ${formatTime(bed)}부터 기상 ${formatTime(wake)}까지`);
}

/**
 * 달/해를 끌 수 있게 연결해요.
 * cur: { bed, wake, sleepMin, latency }  (끌기 시작할 때의 값)
 * on.move(n, which): 끄는 중 계속 불림. n = { bed, wake, sleepMin }
 * on.end(which, minute, n): 손을 뗐을 때 한 번 불림 (값이 바뀐 경우만)
 */
export function attachDialDrag(svg, cur, on = {}) {
  svg.querySelectorAll(".d-handle").forEach((h) => {
    let active = null;

    h.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      active = { id: e.pointerId, which: h.dataset.handle, minute: null };
      h.setPointerCapture && h.setPointerCapture(e.pointerId);
      h.classList.add("is-dragging");
      h.style.cursor = "grabbing";
    });

    h.addEventListener("pointermove", (e) => {
      if (!active || e.pointerId !== active.id) return;
      const minute = dialMinute(svg, e.clientX, e.clientY);
      active.minute = minute;
      const n = applyDrag(active.which, minute, cur);
      updateDial(svg, n);
      on.move && on.move(n, active.which);
    });

    const finish = (e, cancelled) => {
      if (!active || e.pointerId !== active.id) return;
      const { which, minute } = active;
      active = null;
      h.classList.remove("is-dragging");
      h.style.cursor = "grab";
      if (cancelled || minute === null) {
        updateDial(svg, cur); // 취소하면 원래 자리로
        on.move && on.move(cur, which);
        return;
      }
      const n = applyDrag(which, minute, cur);
      if (minute !== cur[which]) on.end && on.end(which, minute, n);
      else {
        updateDial(svg, cur);
        on.move && on.move(cur, which);
      }
    };
    h.addEventListener("pointerup", (e) => finish(e, false));
    h.addEventListener("pointercancel", (e) => finish(e, true));
  });
}
