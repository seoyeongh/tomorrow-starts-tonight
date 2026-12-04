// 달/해 캐릭터가 말풍선과 함께 잠깐 나타났다 사라지는 안내.
// 그림은 코드 안의 SVG라 별도 이미지 파일이 필요 없어요.

const MOON = `<svg viewBox="0 0 96 96" aria-hidden="true">
  <path d="M54 14.9A36 36 0 1 0 79.8 62.3A27 27 0 0 1 54 14.9Z" fill="#ecd48c"/>
  <path d="M17 57q3.5 3.5 7 0M33 57q3.5 3.5 7 0" fill="none" stroke="#5a4a22" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="15" cy="65" r="3.8" fill="#f2a0a0" opacity=".75"/><circle cx="43" cy="65" r="3.8" fill="#f2a0a0" opacity=".75"/>
  <path d="M25.5 64q3.5 3.5 7 0" fill="none" stroke="#5a4a22" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M74 18l1.8 4.2 4.2 1.8-4.2 1.8L74 30l-1.8-4.2L68 24l4.2-1.8z" fill="#f1dfa8"/>
</svg>`;

const SUN = `<svg viewBox="0 0 96 96" aria-hidden="true">
  <g stroke="#ffcf6e" stroke-width="5" stroke-linecap="round">
    <path d="M48 6v8M48 82v8M6 48h8M82 48h8M18 18l6 6M72 72l6 6M78 18l-6 6M18 78l6-6"/></g>
  <circle cx="48" cy="48" r="26" fill="#ffd36e"/>
  <path d="M36 44q4-5 8 0M52 44q4-5 8 0" fill="none" stroke="#6a4310" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="33" cy="54" r="4" fill="#f59a8a" opacity=".8"/><circle cx="63" cy="54" r="4" fill="#f59a8a" opacity=".8"/>
  <path d="M42 54q6 7 12 0z" fill="#6a4310" stroke="#6a4310" stroke-width="1.6" stroke-linejoin="round"/>
</svg>`;

// 상황별 캐릭터와 문구. 문구는 여기서만 바꾸면 돼요.
export const MASCOTS = {
  plan: { who: "moon", text: "10분 전에 알려드릴게요!" },
  goodnight: { who: "moon", text: "잘 자요, 좋은 꿈 꿔요" },
  morning: { who: "sun", text: "좋은 하루 보내세요!" },
};

let hideTimer = null;
let queued = null;

/** 화면 이동 뒤에 보여 주고 싶을 때 먼저 예약해 두면, 도착한 화면에서 flushMascot()이 보여 줘요. */
export const queueMascot = (kind) => (queued = kind);
export function flushMascot(delay = 250) {
  const k = queued;
  queued = null;
  if (k) showMascot(k, { delay });
}

export function showMascot(kind, { delay = 0, ms = 3200 } = {}) {
  const m = MASCOTS[kind];
  if (!m) return;
  clearTimeout(hideTimer);
  setTimeout(() => {
    document.querySelector(".mascot")?.remove();
    const el = document.createElement("div");
    el.className = `mascot mascot-${m.who}`;
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="mascot-art">${m.who === "moon" ? MOON : SUN}</div><div class="mascot-bubble"></div>`;
    el.querySelector(".mascot-bubble").textContent = m.text;
    el.onclick = () => dismiss(el);
    document.body.appendChild(el);
    hideTimer = setTimeout(() => dismiss(el), ms);
  }, delay);
}

function dismiss(el) {
  if (!el.isConnected || el.classList.contains("is-out")) return;
  el.classList.add("is-out");
  setTimeout(() => el.remove(), 450);
}
