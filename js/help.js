// 도움말 창: 화면 맨 아래의 작은 "도움말" 링크를 누르면 열려요.
import { getState } from "./store.js";
import { normalizeLogs } from "./log.js";
import { isSupported } from "./audio.js";
import { HELP_SECTIONS } from "./helpContent.js";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** 내 기기 상태 점검. 반환: [{ label, value, ok }] — ok가 false면 주의 표시 */
export function deviceStatus() {
  let canStore = false;
  try {
    localStorage.setItem("tst.check", "1");
    localStorage.removeItem("tst.check");
    canStore = true;
  } catch {
    /* 저장이 막혀 있음 */
  }
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const logs = normalizeLogs(getState().logs).length;
  return [
    { label: "소리 재생", value: isSupported() ? "사용할 수 있어요" : "이 브라우저에서는 안 돼요", ok: isSupported() },
    { label: "기록 저장", value: canStore ? "정상" : "막혀 있어요 (시크릿 모드인지 확인)", ok: canStore },
    { label: "동작 줄이기", value: reduce ? "켜짐 · 캐릭터 연출이 간단해져요" : "꺼짐", ok: true },
    { label: "저장된 기록", value: `${logs}건`, ok: true },
  ];
}

let els = null;
let lastFocus = null;

function build() {
  const backdrop = document.createElement("div");
  backdrop.className = "sheet-backdrop help-backdrop";
  backdrop.hidden = true;
  const sheet = document.createElement("section");
  sheet.className = "sheet help-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "help-title");
  sheet.hidden = true;
  document.body.append(backdrop, sheet);
  backdrop.onclick = close;
  els = { backdrop, sheet };
}

function onKey(e) {
  if (e.key === "Escape") close();
}

export function openHelp() {
  if (!els) build();
  lastFocus = document.activeElement;

  const status = deviceStatus();
  els.sheet.innerHTML = `
    <div class="help-head">
      <h2 id="help-title">도움말</h2>
      <button class="help-close" id="help-close" aria-label="도움말 닫기">✕</button>
    </div>
    <p class="help-lead">딱 봐서는 알기 어려운 것들을 모았어요.</p>

    <h3 class="help-cat">내 기기 상태</h3>
    <ul class="help-status">
      ${status.map((s) => `<li class="${s.ok ? "" : "is-warn"}"><span>${esc(s.label)}</span><strong>${esc(s.value)}</strong></li>`).join("")}
    </ul>

    ${HELP_SECTIONS.map(
      (sec) => `
      <h3 class="help-cat">${esc(sec.title)}</h3>
      ${sec.items
        .map(
          (it) => `<details class="help-item"><summary>${esc(it.q)}</summary><p>${esc(it.a).replace(/\n/g, "<br />")}</p></details>`
        )
        .join("")}`
    ).join("")}
  `;
  els.backdrop.hidden = false;
  els.sheet.hidden = false;
  els.sheet.scrollTop = 0;
  document.body.style.overflow = "hidden"; // 뒤 화면이 같이 스크롤되지 않게
  document.addEventListener("keydown", onKey);
  els.sheet.querySelector("#help-close").onclick = close;
  els.sheet.querySelector("#help-close").focus();
}

export function close() {
  if (!els || els.sheet.hidden) return;
  els.sheet.hidden = true;
  els.backdrop.hidden = true;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", onKey);
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

/** 맨 아래 "도움말" 링크 연결 */
export function initHelp() {
  const btn = document.getElementById("help-open");
  if (btn) btn.onclick = openHelp;
}
