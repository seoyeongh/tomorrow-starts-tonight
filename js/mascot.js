// 달/해 캐릭터가 화면 가운데에서 인사하고 들어가는 안내.
// 그림은 코드 안의 SVG라 별도 이미지 파일이 필요 없고, 상황에 따라 표정과 멘트가 바뀌어요.
import { getState } from "./store.js";
import { formatTime } from "./sleepMath.js";
import { pickLine } from "./mascotLines.js";

let hideTimer = null;
let queued = null;

const INK_M = "#5a4a22";
const INK_S = "#6a4310";
const strokeM = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="${INK_M}" stroke-width="${w}" stroke-linecap="round"/>`;
const strokeS = (d) => `<path d="${d}" fill="none" stroke="${INK_S}" stroke-width="2.6" stroke-linecap="round"/>`;
const dotM = (x) => `<circle cx="${x}" cy="57" r="2.9" fill="${INK_M}"/><circle cx="${x + 1}" cy="56" r="1" fill="#fff"/>`;
const dotS = (x) => `<circle cx="${x}" cy="44" r="3.2" fill="${INK_S}"/><circle cx="${x + 1.1}" cy="42.8" r="1.1" fill="#fff"/>`;
const fillM = (d) => `<path d="${d}" fill="${INK_M}" stroke="${INK_M}" stroke-width="1.4" stroke-linejoin="round"/>`;
const fillS = (d) => `<path d="${d}" fill="${INK_S}" stroke="${INK_S}" stroke-width="1.6" stroke-linejoin="round"/>`;

// 연출: 먼저 "👀" 눈을 동그랗게 뜨고 두리번거리다가(look), 눈이 곡선으로 바뀌며 생긋 웃어요(smile).
// smile 얼굴이 상황별 표정이에요: sleepy(졸린 미소) happy(방긋) wink(윙크) cheer(활짝) gentle(포근한 위로)
const MOON_FACES = {
  sleepy: () => strokeM("M17 57q3.5 3.5 7 0M33 57q3.5 3.5 7 0") + strokeM("M25.5 64q3.5 3.5 7 0"),
  happy: () => strokeM("M17 58q3.5-4 7 0M33 58q3.5-4 7 0") + fillM("M24.5 63.5q4.5 5.5 9 0z"),
  wink: () => dotM(20.5) + strokeM("M33 58q3.5-4 7 0") + strokeM("M25.5 64q3.5 3.5 7 0"),
  cheer: () => strokeM("M17 58q3.5-4 7 0M33 58q3.5-4 7 0") + fillM("M23.5 63q5.5 8 11 0z"),
  gentle: () => strokeM("M17 58q3.5 3.5 7 0M33 58q3.5 3.5 7 0") + strokeM("M26 64.5q2.5 2.5 5 0"),
};
const SUN_FACES = {
  happy: () => strokeS("M36 44q4-5 8 0M52 44q4-5 8 0") + fillS("M42 54q6 7 12 0z"),
  cheer: () => strokeS("M36 44q4-5 8 0M52 44q4-5 8 0") + fillS("M39 52q9 13 18 0z") + '<ellipse cx="48" cy="59" rx="4" ry="2.6" fill="#f08a8a"/>',
  wink: () => dotS(40) + strokeS("M52 44q4-5 8 0") + fillS("M42 54q6 7 12 0z"),
  gentle: () => strokeS("M36 43q4 4 8 0M52 43q4 4 8 0") + strokeS("M43 55q5 5 10 0"),
};

// 👀 두리번거리는 얼굴: 흰자 + 움직이는 눈동자 + 작은 동그란 입
const eyeM = (x) => `<circle cx="${x}" cy="57" r="4.6" fill="#fff" stroke="${INK_M}" stroke-width="1.2"/>`;
const eyeS = (x) => `<circle cx="${x}" cy="44" r="5.6" fill="#fff" stroke="${INK_S}" stroke-width="1.2"/>`;
const LOOK_MOON = `<g class="face-look">${eyeM(20.5)}${eyeM(36.5)}
  <g class="pupils"><circle cx="20.5" cy="57.4" r="2.3" fill="${INK_M}"/><circle cx="36.5" cy="57.4" r="2.3" fill="${INK_M}"/></g>
  <circle cx="29" cy="65" r="1.7" fill="${INK_M}"/></g>`;
const LOOK_SUN = `<g class="face-look">${eyeS(40)}${eyeS(56)}
  <g class="pupils"><circle cx="40" cy="44.4" r="2.9" fill="${INK_S}"/><circle cx="56" cy="44.4" r="2.9" fill="${INK_S}"/></g>
  <circle cx="48" cy="56" r="2.1" fill="${INK_S}"/></g>`;

export function moonSvg(face) {
  const f = (MOON_FACES[face] || MOON_FACES.sleepy)();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
  <path d="M54 14.9A36 36 0 1 0 79.8 62.3A27 27 0 0 1 54 14.9Z" fill="#ecd48c"/>${LOOK_MOON}<g class="face-smile">${f}</g>
  <circle cx="15" cy="65" r="3.8" fill="#f2a0a0" opacity=".75"/><circle cx="43" cy="65" r="3.8" fill="#f2a0a0" opacity=".75"/>
  <path d="M74 18l1.8 4.2 4.2 1.8-4.2 1.8L74 30l-1.8-4.2L68 24l4.2-1.8z" fill="#f1dfa8"/></svg>`;
}
export function sunSvg(face) {
  const f = (SUN_FACES[face] || SUN_FACES.happy)();
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
  <g stroke="#ffcf6e" stroke-width="5" stroke-linecap="round"><path d="M48 6v8M48 82v8M6 48h8M82 48h8M18 18l6 6M72 72l6 6M78 18l-6 6M18 78l6-6"/></g>
  <circle cx="48" cy="48" r="26" fill="#ffd36e"/>${LOOK_SUN}<g class="face-smile">${f}</g>
  <circle cx="33" cy="54" r="4" fill="#f59a8a" opacity=".8"/><circle cx="63" cy="54" r="4" fill="#f59a8a" opacity=".8"/></svg>`;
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
export function showMascot(kind, { delay = 0, ms = 1950, ctx = {} } = {}) {
  clearTimeout(hideTimer);
  setTimeout(() => {
    const conf = getState().confirmed;
    const line = pickLine(kind, { hour: new Date().getHours(), bed: conf ? formatTime(conf.bed) : "", ...ctx });
    if (!line) return;

    document.querySelector(".mascot")?.remove();
    const el = document.createElement("div");
    el.className = `mascot mascot-${line.who}`;
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="mascot-art">${line.who === "moon" ? moonSvg(line.face) : sunSvg(line.face)}<div class="mascot-stars" aria-hidden="true"></div></div><p class="mascot-text"></p><p class="mascot-sub"></p>`;
    el.querySelector(".mascot-text").textContent = line.text;
    const sub = el.querySelector(".mascot-sub");
    sub.textContent = line.sub || "";
    sub.hidden = !line.sub;

    const COLORS = ["#f6e5ae", "#fff6d6", "#ffd98a", "#ffc9d6", "#d9e6ff"]; // 금빛 · 흰빛 · 살구 · 연분홍 · 연하늘
    const rnd = (min, max) => min + Math.random() * (max - min);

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

    document.body.appendChild(el);
    hideTimer = setTimeout(() => el.remove(), ms + 50);
  }, delay);
}
