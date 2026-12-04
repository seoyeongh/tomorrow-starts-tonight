import { getState, update } from "../store.js";
import { formatTime, formatDuration } from "../sleepMath.js";
import { sparkle } from "../sparkle.js";
import { showMascot } from "../mascot.js";
import { exportJson, exportCsv, parseImport, mergeLogs, fileStamp } from "../logIO.js";
import {
  streakDays, MOODS, dateKey, prettyDate, normalizeLogs, upsertLog, removeLog, lastDays, averageMood, moodBySleep,
} from "../log.js";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let picked = null; // 오늘 고른 점수 (저장 전)
let draftNote = "";
let flash = "";
let ioMsg = "";
let shineCtx = {}; // 저장한 컨디션과 연속 기록 (해의 멘트에 반영)
let shineSave = false; // 저장 직후 다시 그릴 때 한 번만 반짝임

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
              <div class="log-body"><strong>${prettyDate(l.date)}</strong>
              <span class="log-score"><b class="log-pt">${l.mood}점</b><span class="log-lab">${m.label}</span></span>
              <small>${l.sleepMin ? formatDuration(l.sleepMin) + " 계획" : "계획 없음"}${l.note ? " · " + esc(l.note) : ""}</small></div></div>`;
            })
            .join("")}</div>`
        : `<div class="empty">아직 기록이 없어요.<br />일어나서 컨디션을 남겨 보세요.</div>`
    }

    <h2 class="section-label" style="margin-top:var(--space-4)">기록 백업</h2>
    <section class="card">
      <p class="plan-note" style="margin:0 0 12px">기록은 이 폰의 브라우저에만 저장돼요. 기기를 바꾸거나 데이터를 지우기 전에 내보내 두세요.</p>
      <div class="io-group">
        <p class="io-label">기록 내보내기</p>
        <div class="io-pair">
          <button class="btn" id="io-json" ${logs.length ? "" : "disabled"}>백업 파일</button>
          <button class="btn" id="io-csv" ${logs.length ? "" : "disabled"}>엑셀 파일</button>
        </div>
      </div>
      <div class="io-group">
        <p class="io-label">기록 가져오기</p>
        <button class="btn" id="io-import">백업 파일 불러오기</button>
        <input type="file" id="io-file" accept=".json,application/json" hidden />
      </div>
      <div class="io-group">
        <p class="io-label">방법 설명서</p>
        <button class="btn" id="io-help" aria-expanded="false" aria-controls="io-guide">설명 보기</button>
      </div>
      <div class="io-guide" id="io-guide" hidden>
        <h3>백업 파일</h3>
        <p>지금까지의 기록을 나중에 다시 불러올 수 있는 저장본으로 만들어요. 폰에서는 공유 창이 뜨면 "파일에 저장"이나 "나에게 보내기"를 고르세요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 해 두면 좋아요.</p>
        <h3>엑셀 파일</h3>
        <p>엑셀이나 숫자(Numbers)에서 열 수 있는 표로 저장해요. 날짜, 컨디션, 메모, 수면 시간이 열로 들어가요. 보기와 분석용이라 앱으로 다시 불러오지는 못해요.</p>
        <h3>백업 파일 불러오기</h3>
        <p>위에서 만든 백업 파일을 골라요. 확인 창에서 새로 추가되는 건수와 덮어쓰는 건수를 보고 확인을 누르면 합쳐져요. 같은 날짜는 파일의 기록이 우선이고, 기존 기록은 지워지지 않아요.</p>
        <h3>다른 기기로 옮기려면</h3>
        <p>① 옮기기 전 기기에서 "백업 파일" → ② 파일을 에어드롭, 카카오톡 나에게 보내기, 메일 등으로 전달(받은 파일은 "파일"에 저장) → ③ 새 기기에서 "백업 파일 불러오기".</p>
      </div>
      <p class="plan-note plan-flash" id="io-msg" ${ioMsg ? "" : "hidden"}>${esc(ioMsg)}</p>
    </section>
  `;
  ioMsg = "";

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
    const after = normalizeLogs(getState().logs);
    shineCtx = { mood: picked, streak: streakDays(after, today), total: after.length };
    shineSave = true;
    renderLog(root, ctx);
  };

  bindBackup(root, ctx);

  if (shineSave) {
    shineSave = false;
    sparkle(root.querySelector("#log-save"));
    showMascot("morning", { delay: 450, ctx: shineCtx });
  }

  const del = root.querySelector("#log-del");
  if (del)
    del.onclick = () => {
      update({ logs: removeLog(normalizeLogs(getState().logs), today) });
      picked = 0;
      draftNote = "";
      renderLog(root, ctx);
    };
}

/* ---------- 백업: 내보내기 / 가져오기 ---------- */
function bindBackup(root, ctx) {
  const msg = (t) => {
    ioMsg = t;
    renderLog(root, ctx);
  };

  // 폰이면 공유 시트(파일에 저장 등), 안 되면 일반 다운로드
  async function save(filename, content, type) {
    const file = new File([content], filename, { type });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return "내보냈어요.";
      }
    } catch (e) {
      if (e && e.name === "AbortError") return "취소했어요."; // 공유 창을 닫은 경우
      /* 공유 실패 시 아래 다운로드로 */
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return `${filename} 파일을 저장했어요.`;
  }

  const logs = () => normalizeLogs(getState().logs);
  const j = root.querySelector("#io-json");
  const c = root.querySelector("#io-csv");
  if (j) j.onclick = async () => msg(await save(`tomorrow-starts-tonight-기록-${fileStamp()}.json`, exportJson(logs()), "application/json"));
  if (c) c.onclick = async () => msg(await save(`tomorrow-starts-tonight-기록-${fileStamp()}.csv`, exportCsv(logs()), "text/csv;charset=utf-8"));

  const help = root.querySelector("#io-help");
  const guide = root.querySelector("#io-guide");
  help.onclick = () => {
    const open = guide.hidden;
    guide.hidden = !open;
    help.setAttribute("aria-expanded", String(open));
    help.classList.toggle("is-open", open);
    if (open) guide.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const input = root.querySelector("#io-file");
  root.querySelector("#io-import").onclick = () => input.click();
  input.onchange = async () => {
    const f = input.files && input.files[0];
    input.value = "";
    if (!f) return;
    let text;
    try {
      text = await f.text();
    } catch {
      return msg("파일을 읽지 못했어요.");
    }
    const r = parseImport(text);
    if (!r.ok) return msg(r.error);
    const m = mergeLogs(logs(), r.logs);
    const ok = window.confirm(
      `기록 ${r.logs.length}건을 불러올까요?\n새로 추가 ${m.added}건, 같은 날짜 덮어쓰기 ${m.replaced}건\n(기존 기록은 지워지지 않아요)`
    );
    if (!ok) return msg("가져오기를 취소했어요.");
    update({ logs: m.logs });
    msg(`가져왔어요. 새로 ${m.added}건, 덮어쓰기 ${m.replaced}건${r.skipped ? `, 읽지 못한 ${r.skipped}건 제외` : ""}.`);
  };
}
