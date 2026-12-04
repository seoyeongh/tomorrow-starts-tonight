import { getState, update } from "../store.js";
import { formatTime, formatDuration } from "../sleepMath.js";
import {
  MOODS, dateKey, prettyDate, normalizeLogs, upsertLog, removeLog, lastDays, averageMood, moodBySleep,
} from "../log.js";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let picked = null; // 오늘 고른 점수 (저장 전)
let draftNote = "";
let flash = "";

export function renderLog(root, ctx) {
  const s = getState();
  const logs = normalizeLogs(s.logs);
  const today = dateKey();
  const todayLog = logs.find((l) => l.date === today) || null;
  if (picked === null) picked = todayLog ? todayLog.mood : 0;
  if (!draftNote && todayLog) draftNote = todayLog.note;
  const note = flash;
  flash = "";

  const week = lastDays(logs, today, 7);
  const weekAvg = averageMood(week);
  const byHours = moodBySleep(logs);
  const plan = s.confirmed;

  root.innerHTML = `
    <p class="brand">Tomorrow starts tonight.</p>
    <h2 class="section-label">오늘 아침 컨디션</h2>

    <section class="card log-form">
      <p class="log-date">${prettyDate(today)}${todayLog ? " · 기록됨" : ""}</p>
      ${plan ? `<p class="plan-note" style="margin:0 0 12px">어젯밤 계획: ${formatTime(plan.bed)} 취침 → ${formatTime(plan.wake)} 기상 · ${formatDuration(plan.sleepMin)}</p>` : `<p class="plan-note" style="margin:0 0 12px">정해 둔 수면 계획이 없어서 컨디션만 기록돼요.</p>`}
      <div class="mood-row" role="radiogroup" aria-label="오늘 아침 컨디션">
        ${MOODS.map(
          (m) => `<button class="mood ${picked === m.v ? "is-sel" : ""}" role="radio" aria-checked="${picked === m.v}" data-mood="${m.v}">
            <span class="mood-face" aria-hidden="true">${m.face}</span><span class="mood-n">${m.v}</span><span class="mood-l">${m.label}</span></button>`
        ).join("")}
      </div>
      <label class="field" style="margin:var(--space-3) 0 0">
        <span>한 줄 메모 (선택)</span>
        <input class="input" id="log-note" maxlength="100" placeholder="예: 새벽에 한 번 깼어요" value="${esc(draftNote)}" />
      </label>
      <p class="plan-note plan-flash" ${note ? "" : "hidden"}>${esc(note)}</p>
      <div class="actions" style="margin-top:var(--space-3)">
        <button class="btn btn-primary" id="log-save">${todayLog ? "오늘 기록 수정" : "기록하기"}</button>
        ${todayLog ? '<button class="btn btn-danger" id="log-del">오늘 기록 삭제</button>' : ""}
      </div>
    </section>

    <h2 class="section-label" style="margin-top:var(--space-4)">최근 7일</h2>
    <section class="card">
      <div class="week">
        ${week
          .map((d) => {
            const day = "일월화수목금토"[new Date(d.date.replace(/-/g, "/")).getDay()];
            return `<div class="week-col ${d.date === today ? "is-today" : ""}">
              <div class="week-bar-wrap"><div class="week-bar" style="height:${d.mood ? d.mood * 20 : 0}%"></div></div>
              <span class="week-n">${d.mood ?? "–"}</span><span class="week-d">${day}</span></div>`;
          })
          .join("")}
      </div>
      <p class="plan-note" style="margin-top:12px">${weekAvg === null ? "이번 주 기록이 아직 없어요." : `이번 주 평균 컨디션 ${weekAvg}점 (5점 만점)`}</p>
    </section>

    ${
      byHours.length
        ? `<h2 class="section-label" style="margin-top:var(--space-4)">수면 시간별 컨디션</h2>
      <section class="card">
        ${byHours
          .map(
            (b) => `<div class="bysleep"><span>${formatDuration(b.sleepMin)}</span>
            <div class="cmp-bar"><span style="width:${b.avg * 20}%"></span></div>
            <strong>${b.avg}</strong><small>${b.count}일</small></div>`
          )
          .join("")}
        <p class="plan-note">같은 수면 시간이 2번 이상 기록된 경우만 보여 드려요.</p>
      </section>`
        : ""
    }

    <h2 class="section-label" style="margin-top:var(--space-4)">지난 기록</h2>
    ${
      logs.length
        ? `<div class="log-list">${logs
            .slice(0, 30)
            .map((l) => {
              const m = MOODS[l.mood - 1];
              return `<div class="log-item"><span class="log-face">${m.face}</span>
              <div class="log-body"><strong>${prettyDate(l.date)} · ${l.mood}점 ${m.label}</strong>
              <small>${l.sleepMin ? formatDuration(l.sleepMin) + " 계획" : "계획 없음"}${l.note ? " · " + esc(l.note) : ""}</small></div></div>`;
            })
            .join("")}</div>`
        : `<div class="empty">아직 기록이 없어요.<br />일어나서 컨디션을 남겨 보세요.</div>`
    }
  `;

  const noteEl = root.querySelector("#log-note");
  noteEl.oninput = () => (draftNote = noteEl.value);

  root.querySelectorAll("[data-mood]").forEach((b) => {
    b.onclick = () => {
      picked = Number(b.dataset.mood);
      root.querySelectorAll("[data-mood]").forEach((x) => {
        const on = x === b;
        x.classList.toggle("is-sel", on);
        x.setAttribute("aria-checked", on);
      });
    };
  });

  root.querySelector("#log-save").onclick = () => {
    if (!picked) {
      flash = "컨디션 점수를 먼저 골라 주세요.";
      return renderLog(root, ctx);
    }
    const cur = getState();
    const entry = {
      date: today,
      mood: picked,
      note: draftNote.trim(),
      sleepMin: cur.confirmed ? cur.confirmed.sleepMin : null,
      bed: cur.confirmed ? cur.confirmed.bed : null,
      wake: cur.confirmed ? cur.confirmed.wake : null,
    };
    update({ logs: upsertLog(normalizeLogs(cur.logs), entry) });
    flash = "기록했어요. 좋은 하루 보내세요.";
    renderLog(root, ctx);
  };

  const del = root.querySelector("#log-del");
  if (del)
    del.onclick = () => {
      update({ logs: removeLog(normalizeLogs(getState().logs), today) });
      picked = 0;
      draftNote = "";
      renderLog(root, ctx);
    };
}
