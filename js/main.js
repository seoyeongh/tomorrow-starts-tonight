import { renderHome } from "./screens/home.js";
import { renderCompare } from "./screens/compare.js";
import { renderSound } from "./screens/sound.js";
import { renderLog } from "./screens/log.js";
import { initHelp } from "./help.js";
import { renderStart, renderNow } from "./screens/start.js";

const screen = document.getElementById("screen");
const tabs = [...document.querySelectorAll(".tab")];

const SCREENS = {
  start: () => renderStart(screen, { go }),
  now: () => renderNow(screen, { go }),
  home: () => renderHome(screen, { go }),
  compare: () => renderCompare(screen, { go }),
  sound: () => renderSound(screen, { go }),
  log: () => renderLog(screen, { go }),
};

let current = "start"; // 앱을 열면 선택 화면부터

export function go(tab) {
  if (!SCREENS[tab]) tab = "home";
  current = tab;
  tabs.forEach((t) => {
    if (t.dataset.tab === tab) t.setAttribute("aria-current", "page");
    else t.removeAttribute("aria-current");
  });
  SCREENS[tab]();
  window.scrollTo(0, 0);
}

tabs.forEach((t) => t.addEventListener("click", () => go(t.dataset.tab)));

initHelp();
go(current);
