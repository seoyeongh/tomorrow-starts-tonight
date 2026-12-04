// 달/해 캐릭터가 화면 가운데에서 인사하고 들어가는 안내.
// 그림은 코드 안의 SVG라 별도 이미지 파일이 필요 없고, 상황에 따라 표정과 멘트가 바뀌어요.
import { getState } from "./store.js";
import { formatTime } from "./sleepMath.js";
import { pickLine } from "./mascotLines.js";

// 밤(달)의 배경 연출. "moonlight" = 은은한 달빛, "sparkle" = 예전의 반짝이. 마음에 안 들면 이 한 줄만 바꾸세요.
// (아침의 해는 늘 반짝이예요)
export const MOON_STYLE = "moonlight";

let hideTimer = null;
let queued = null;

const INK_M = "#5a4a22";
const INK_S = "#6a4310";

// 연출: 먼저 살짝 미소 지은 얼굴(calm)로 나와서 → 눈웃음 + 활짝 웃는 얼굴(beam)로 바뀌고 → 들어가요.
// 컨디션이 낮은 날은 활짝 대신 포근하게 웃는 얼굴(gentle)로 바뀌어요.
const eyeM = (x) => `<ellipse cx="${x}" cy="57" rx="3.3" ry="4" fill="${INK_M}"/><circle cx="${x - 1.1}" cy="55.4" r="1.4" fill="#fff"/><circle cx="${x + 1.2}" cy="58.6" r=".75" fill="#fff"/>`;
const eyeS = (x) => `<ellipse cx="${x}" cy="46" rx="3.5" ry="4.3" fill="${INK_S}"/><circle cx="${x - 1.2}" cy="44.3" r="1.5" fill="#fff"/><circle cx="${x + 1.3}" cy="47.8" r=".8" fill="#fff"/>`;
const arcM = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK_M}" stroke-width="${w}" stroke-linecap="round"/>`;
const arcS = (d, w = 2.8) => `<path d="${d}" fill="none" stroke="${INK_S}" stroke-width="${w}" stroke-linecap="round"/>`;
const blushM = (k = 0.8, rx = 4.6, ry = 3.1) => `<ellipse class="blush" cx="12.5" cy="64.5" rx="${rx}" ry="${ry}" fill="#f59aa2" opacity="${k}"/><ellipse class="blush" cx="41.5" cy="64.5" rx="${rx}" ry="${ry}" fill="#f59aa2" opacity="${k}"/>`;
const blushS = (k = 0.85, rx = 5.2, ry = 3.4) => `<ellipse class="blush" cx="31.5" cy="54.5" rx="${rx}" ry="${ry}" fill="#f59a8a" opacity="${k}"/><ellipse class="blush" cx="64.5" cy="54.5" rx="${rx}" ry="${ry}" fill="#f59a8a" opacity="${k}"/>`;

const MOON_FACE = {
  calm: () => eyeM(19) + eyeM(35) + arcM("M25.5 63.2q3.5 3.2 7 0", 2.2) + blushM(),
  beam: () =>
    arcM("M15.5 58.5q3.5-5.5 7 0") + arcM("M31.5 58.5q3.5-5.5 7 0") +
    `<path d="M24.6 62.2q4.4 8 8.8 0z" fill="${INK_M}" stroke="${INK_M}" stroke-width="1.4" stroke-linejoin="round"/>` +
    blushM(1, 5.2, 3.5),
  // 포근하게 웃어 주는 얼굴: 눈은 얕은 눈웃음, 입은 다문 채 넓고 부드러운 미소
  soft: () => arcM("M15.5 58.2q3.5-4 7 0", 2.3) + arcM("M31.5 58.2q3.5-4 7 0", 2.3) + arcM("M24.6 63q4.4 4.2 8.8 0", 2.3) + blushM(0.95, 5, 3.3),
  gentle: () => arcM("M15.5 58q3.5 3.8 7 0") + arcM("M31.5 58q3.5 3.8 7 0") + arcM("M26 64q3 2.6 6 0", 2.2) + blushM(0.85),
};
const SUN_FACE = {
  calm: () => eyeS(40) + eyeS(56) + arcS("M44 54q4 3.8 8 0", 2.3) + blushS(),
  beam: () =>
    arcS("M35.5 47.5q4.5-6.5 9 0") + arcS("M51.5 47.5q4.5-6.5 9 0") +
    `<path d="M41 53q7 11.5 14 0z" fill="${INK_S}" stroke="${INK_S}" stroke-width="1.5" stroke-linejoin="round"/>` +
    blushS(1, 5.8, 3.8),
  gentle: () => arcS("M35.5 46.5q4.5 4.5 9 0") + arcS("M51.5 46.5q4.5 4.5 9 0") + arcS("M44 55q4 3.4 8 0", 2.3) + blushS(),
};

// 아침의 해: 활짝(beam), 컨디션이 낮은 날은 포근한 위로(gentle). 잠자리의 달은 늘 부드러운 미소(soft)
const finalOf = (face) => (face === "gentle" ? "gentle" : "beam");

export function moonSvg() {
  const end = "soft";
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
  <path d="M54 14.9A36 36 0 1 0 79.8 62.3A27 27 0 0 1 54 14.9Z" fill="#ecd48c"/>
  <path d="M20 24A30 30 0 0 0 12 46" fill="none" stroke="#f7e8b4" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  <g class="face-calm">${MOON_FACE.calm()}</g><g class="face-beam">${MOON_FACE[end]()}</g>
  <path d="M74 18l1.8 4.2 4.2 1.8-4.2 1.8L74 30l-1.8-4.2L68 24l4.2-1.8z" fill="#f1dfa8"/></svg>`;
}
export function sunSvg(face) {
  const end = finalOf(face);
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
  <g stroke="#ffcf6e" stroke-width="5" stroke-linecap="round"><path d="M48 6v8M48 82v8M6 48h8M82 48h8M18 18l6 6M72 72l6 6M78 18l-6 6M18 78l6-6"/></g>
  <circle cx="48" cy="48" r="26" fill="#ffd36e"/>
  <path d="M30 34A22 22 0 0 1 42 26" fill="none" stroke="#fff0b8" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  <g class="face-calm">${SUN_FACE.calm()}</g><g class="face-beam">${SUN_FACE[end]()}</g></svg>`;
}

/** 화면 이동 뒤에 보여 주고 싶을 때 먼저 예약해 두면, 도착한 화면에서 flushMascot()이 보여 줘요. */
export const queueMascot = (kind) => (queued = kind);
export function flushMascot(delay = 250) {
  const k = queued;
  queued = null;
  if (k) showMascot(k, { delay });
}

/**
 * kind: "plan"(달) | "goodnight"(달) | "morning"(해)
 * ctx: 멘트에 반영할 정보. morning이면 { mood, streak, total }. 시각과 취침 시간은 알아서 읽어요.
 */
export function showMascot(kind, { delay = 0, ms, ctx = {} } = {}) {
  clearTimeout(hideTimer);
  setTimeout(() => {
    const conf = getState().confirmed;
    const line = pickLine(kind, { hour: new Date().getHours(), bed: conf ? formatTime(conf.bed) : "", ...ctx });
    if (!line) return;

    document.querySelector(".mascot")?.remove();
    const el = document.createElement("div");
    el.className = `mascot mascot-${line.who}`;
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="mascot-art">${line.who === "moon" ? moonSvg() : sunSvg(line.face)}<div class="mascot-stars" aria-hidden="true"></div></div><p class="mascot-text"></p><p class="mascot-sub"></p>`;
    el.querySelector(".mascot-text").textContent = line.text;
    const sub = el.querySelector(".mascot-sub");
    sub.textContent = line.sub || "";
    sub.hidden = !line.sub;

    const COLORS = ["#f6e5ae", "#fff6d6", "#ffd98a", "#fffdf2", "#ffe9a0"]; // 노란빛과 흰빛만 (금빛 · 아이보리 · 진한 노랑 · 순백 · 연노랑)
    const rnd = (min, max) => min + Math.random() * (max - min);

    if (line.who === "moon" && MOON_STYLE === "moonlight") {
      addMoonlight(el);
    } else {
      // 캐릭터 둘레로 터져 나오는 별가루 (2겹)
      const stars = el.querySelector(".mascot-stars");
      const N = 36;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + rnd(0, 0.3);
        const r = i % 2 ? rnd(70, 120) : rnd(120, 190);
        const star = document.createElement("span");
        star.className = "mascot-star";
        star.textContent = ["✦", "✧", "✦", "★", "·"][i % 5];
        star.style.cssText =
          `--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;` +
          `--s:${rnd(0.8, 1.7).toFixed(2)};--z:${Math.round(rnd(14, 30))}px;` +
          `--c:${COLORS[i % COLORS.length]};--d:${Math.floor(rnd(60, 450))}ms`;
        stars.appendChild(star);
      }

      // 화면 곳곳에서 반짝이는 별 (배경 전체가 반짝)
      const glitter = document.createElement("div");
      glitter.className = "mascot-glitter";
      glitter.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 34; i++) {
        const g = document.createElement("span");
        g.className = "mascot-glit";
        g.textContent = ["✦", "✧", "·", "✦"][i % 4];
        g.style.cssText =
          `left:${rnd(2, 96).toFixed(1)}%;top:${rnd(3, 94).toFixed(1)}%;--z:${Math.round(rnd(9, 22))}px;` +
          `--c:${COLORS[i % COLORS.length]};--d:${Math.floor(rnd(0, 800))}ms`;
        glitter.appendChild(g);
      }
      el.appendChild(glitter);
    }

    document.body.appendChild(el);
    // 해(아침 인사)는 약 1.9초, 달(잠자리)은 여유 있게 0.5초 더 오래 머물러요
    const total = ms ?? (line.who === "moon" ? 2450 : 1950);
    hideTimer = setTimeout(() => el.remove(), total + 50);
  }, delay);
}

/**
 * 달빛 연출: 위에서 내려오는 은은한 빛줄기 + 캐릭터에서 퍼지는 달빛 물결 + 천천히 떠오르는 빛 알갱이.
 * 색은 크림색·연노랑·흰색만 써요. (스타일은 screens.css의 .moonlight 부분)
 */
function addMoonlight(el) {
  const rnd = (min, max) => min + Math.random() * (max - min);
  const art = el.querySelector(".mascot-art");

  // 캐릭터 둘레로 번지는 달빛 물결 (살며시 두 번)
  const rings = document.createElement("div");
  rings.className = "moon-rings";
  rings.setAttribute("aria-hidden", "true");
  [0, 380].forEach((d) => {
    const r = document.createElement("span");
    r.className = "moon-ring";
    r.style.setProperty("--d", `${650 + d}ms`);
    rings.appendChild(r);
  });
  art.insertBefore(rings, art.firstChild);

  const layer = document.createElement("div");
  layer.className = "moonlight";
  layer.setAttribute("aria-hidden", "true");

  const beam = document.createElement("div");
  beam.className = "moon-beam";
  layer.appendChild(beam);

  // 천천히 떠오르며 깜빡이는 빛 알갱이
  const TONES = ["#fff6d6", "#fffdf2", "#ffe9a0", "#f6e5ae"];
  for (let i = 0; i < 22; i++) {
    const m = document.createElement("span");
    m.className = "moon-mote";
    const size = rnd(3, 8);
    m.style.cssText =
      `left:${rnd(8, 92).toFixed(1)}%;top:${rnd(22, 84).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
      `--c:${TONES[i % TONES.length]};--d:${Math.floor(rnd(0, 900))}ms;--rise:${Math.round(rnd(26, 60))}px`;
    layer.appendChild(m);
  }
  el.appendChild(layer);
}
