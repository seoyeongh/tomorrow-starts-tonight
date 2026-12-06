import { getState, update } from "../store.js";
import { wakeFromNow, formatTime, formatDuration } from "../sleepMath.js";
import { nowMinutes } from "../routine.js";
import { PRESETS } from "./compare.js";

const LATENCY_OPTIONS = [0, 10, 15, 20, 30];
// 기본은 6 / 7시간 30분 / 9시간. 위 화살표를 누르면 더 짧은 쪽, 아래 화살표를 누르면 더 긴 쪽 선택지가 하나씩 나와요 (4~12시간 범위)
const SHORTER = [270, 240]; // 4시간 30분, 4시간
const LONGER = [630, 720]; // 10시간 30분, 12시간
let showShort = 0;
let showLong = 0;

/** 앱을 열면 가장 먼저 나오는 선택 화면 */
export function renderStart(root, ctx) {
  showShort = 0;
  showLong = 0;
  const s = getState();
  root.innerHTML = `
    <p class="brand">Tomorrow starts tonight.</p>
    <h2 class="section-label">무엇을 도와 드릴까요?</h2>
    <div class="start-list">
      <button class="start-card" data-go="now">
        <span class="start-ico" aria-hidden="true">☾</span>
        <span class="start-txt"><strong>지금 바로 잘래요</strong><small>지금 누우면 몇 시에 일어나야 개운한지 알려 드려요</small></span>
      </button>
      <button class="start-card" data-go="home">
        <span class="start-ico" aria-hidden="true">☀</span>
        <span class="start-txt"><strong>내일 약속이 있어요</strong><small>약속 시간에 맞춰 몇 시에 자야 하는지 계산해 드려요</small></span>
      </button>
    </div>
    ${s.confirmed ? `<button class="btn btn-ghost" data-go="home" style="margin-top:var(--space-3)">정해 둔 계획 보기 (${formatTime(s.confirmed.bed)} 취침)</button>` : ""}
  `;
  root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => ctx.go(b.dataset.go)));
}

/** 지금 자면: 잠드는 시간 선택 → 기상 시각 보여 주기 */
export function renderNow(root, ctx) {
  const s = getState();
  const now = nowMinutes();
  root.innerHTML = `
    <p class="brand">Tomorrow starts tonight.</p>
    <h2 class="section-label">지금 자면</h2>
    <p class="cmp-base">지금 <strong>${formatTime(now)}</strong> 기준</p>
    <h2 class="section-label">잠드는 데 걸리는 시간</h2>
    <div class="snd-timers" role="radiogroup" aria-label="잠드는 데 걸리는 시간">
      ${LATENCY_OPTIONS.map((v) => `<button class="chip ${v === s.latency ? "is-sel" : ""}" role="radio" aria-checked="${v === s.latency}" data-lat="${v}">${v === 0 ? "바로" : v + "분"}</button>`).join("")}
    </div>
    <h2 class="section-label" style="margin-top:var(--space-4)">이때 일어나면 개운해요</h2>
    <button class="btn more-btn" data-more="short" ${showShort >= SHORTER.length ? "disabled" : ""}>▲ 더 짧게 자려면</button>
    <div class="cmp-list">
      ${[...SHORTER.slice(0, showShort).reverse(), ...PRESETS, ...LONGER.slice(0, showLong)].map((m) => `
        <button class="cmp-card" data-min="${m}">
          <div class="cmp-head"><span class="cmp-title">${formatDuration(m)} 자면</span></div>
          <div class="cmp-bed"><small>☀ 기상</small><strong>${formatTime(wakeFromNow(now, m, s.latency))}</strong></div>
          <p class="cmp-note">${s.latency ? `잠드는 시간 ${s.latency}분 포함` : "바로 잠든다고 계산"}</p>
        </button>`).join("")}
    </div>
    <button class="btn more-btn" data-more="long" ${showLong >= LONGER.length ? "disabled" : ""}>▼ 더 길게 자려면</button>
    <p class="plan-note">누르면 그 기상 시간으로 수면 계획 화면이 열려요.</p>
    <div class="actions"><button class="btn btn-ghost" data-back>← 처음으로</button></div>
  `;
  root.querySelectorAll("[data-lat]").forEach((b) => {
    b.onclick = () => {
      update({ latency: Number(b.dataset.lat) });
      renderNow(root, ctx);
    };
  });
  root.querySelectorAll(".cmp-card[data-min]").forEach((b) => {
    b.onclick = () => {
      const m = Number(b.dataset.min);
      const cur = getState();
      update({ sleepMin: m, useCustom: false, useManualWake: true, manualWake: formatTime(wakeFromNow(nowMinutes(), m, cur.latency)) });
      ctx.go("home");
    };
  });
  root.querySelectorAll("[data-more]").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.more === "short") showShort = Math.min(SHORTER.length, showShort + 1);
      else showLong = Math.min(LONGER.length, showLong + 1);
      const y = window.scrollY;
      renderNow(root, ctx);
      window.scrollTo(0, y);
    };
  });
  root.querySelector("[data-back]").onclick = () => ctx.go("start");
}
