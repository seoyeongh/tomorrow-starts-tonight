// 캘린더에 "취침 10분 전" 알림 넣기 (서버 없이 .ics 파일을 만들어 폰의 캘린더로 보내요)
import { formatTime } from "./sleepMath.js";

// 배포 주소를 바꾸면 여기만 고치세요
export const SITE_URL = "https://seoyeongh.github.io/tomorrow-starts-tonight/";

const pad = (n) => String(n).padStart(2, "0");

/** Date -> "20261207T225000" (기기의 현지 시각, 시간대 표시 없음 = 폰의 시간대를 따라가요) */
export function icsLocal(d) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}
const icsUtc = (d) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** now 이후에 처음 오는 (취침 시각 - 10분)의 Date */
export function nextAlertTime(bedMin, now = new Date(), minutesBefore = 10) {
  const target = (((bedMin - minutesBefore) % 1440) + 1440) % 1440;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(target / 60), target % 60, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

/** .ics 파일 내용. 일정이 시작되는 순간(= 취침 10분 전)에 알림이 울려요 */
export function buildIcs(bedMin, now = new Date()) {
  const start = nextAlertTime(bedMin, now);
  const end = new Date(start.getTime() + 10 * 60000);
  const uid = `bed-${icsLocal(start)}@tomorrow-starts-tonight`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tomorrow starts tonight//KO",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsUtc(now)}`,
    `DTSTART:${icsLocal(start)}`,
    `DTEND:${icsLocal(end)}`,
    `SUMMARY:취침 10분 전 · 수면 준비`,
    `DESCRIPTION:${formatTime(bedMin)}에 잘 수 있게 화면을 줄이고 편히 쉴 준비를 해요.\\n사운드 고르러 가기: ${SITE_URL}`,
    `URL:${SITE_URL}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:취침 10분 전이에요",
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** .ics 파일을 폰으로 넘겨요. 아이폰은 캘린더 추가 창이 뜨고, 안드로이드는 파일이 내려받아져요. */
export function sendToCalendar(bedMin) {
  const blob = new Blob([buildIcs(bedMin)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  if (!ios) a.download = "취침10분전.ics"; // 아이폰은 내려받지 않고 바로 열어야 캘린더가 떠요
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** "캘린더에 추가할까요?" 팝업. O면 true, X면 false로 끝나요 */
export function askCalendar(bedMin) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "ask-wrap";
    wrap.innerHTML = `
      <div class="ask-backdrop"></div>
      <section class="ask-dialog" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <p class="ask-ico" aria-hidden="true">🗓</p>
        <h2 id="ask-title">캘린더에 10분 전 알림을 추가할까요?</h2>
        <p class="ask-sub">${formatTime(bedMin - 10)}에 폰 캘린더가 알려 줘요.<br />앱을 닫아도 울려요.</p>
        <div class="ask-btns">
          <button class="ask-no" aria-label="추가하지 않기">✕</button>
          <button class="ask-yes" aria-label="캘린더에 추가">○</button>
        </div>
      </section>`;
    const done = (v) => {
      document.removeEventListener("keydown", onKey);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e) => e.key === "Escape" && done(false);
    document.addEventListener("keydown", onKey);
    wrap.querySelector(".ask-yes").onclick = () => {
      sendToCalendar(bedMin); // 버튼을 누른 그 순간에 열어야 폰이 막지 않아요
      done(true);
    };
    wrap.querySelector(".ask-no").onclick = () => done(false);
    wrap.querySelector(".ask-backdrop").onclick = () => done(false);
    document.body.appendChild(wrap);
    wrap.querySelector(".ask-yes").focus();
  });
}
