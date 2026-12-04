import { getState, update } from "../store.js";
import { SOUNDS, TIMER_OPTIONS, normalizeSound, timerLabel, formatClock } from "../soundMix.js";
import { showMascot, flushMascot } from "../mascot.js";
import { play, stop, setMix, setTimer, isPlaying, timeLeft, isSupported, onAudioChange } from "../audio.js";

let flash = "";
let unsub = null;
let clockTimer = null;

export function renderSound(root, ctx) {
  const note = flash;
  flash = "";
  unsub && unsub();
  clearInterval(clockTimer);

  flushMascot(); // 안내 카드에서 넘어왔다면 달이 인사
  const mix = normalizeSound(getState().sound);
  const playing = isPlaying();
  const supported = isSupported();

  root.innerHTML = `
    <p class="brand">Tomorrow starts tonight.</p>
    <h2 class="section-label">수면 사운드</h2>

    <section class="card snd-main">
      <p class="snd-status" id="snd-status"></p>
      <button class="btn btn-primary snd-play" id="snd-play" ${supported ? "" : "disabled"}>${playing ? "■ 정지" : "▶ 재생"}</button>
      <p class="plan-note plan-flash" id="snd-note" ${note ? "" : "hidden"}>${note}</p>
      ${supported ? "" : '<p class="error" style="margin:12px 0 0">이 브라우저에서는 소리를 낼 수 없어요.</p>'}
    </section>

    <h2 class="section-label" style="margin-top:var(--space-4)">소리 섞기</h2>
    <div class="snd-list">
      ${SOUNDS.map(
        (s) => `
        <div class="snd-item ${mix.on[s.id] ? "is-on" : ""}" data-id="${s.id}">
          <div class="snd-row">
            <span class="snd-name"><span class="snd-ico" aria-hidden="true">${s.icon}</span>${s.name}</span>
            <button class="snd-switch" role="switch" aria-checked="${mix.on[s.id]}" aria-label="${s.name} ${mix.on[s.id] ? "끄기" : "켜기"}"><span></span></button>
          </div>
          <div class="snd-vol">
            <span aria-hidden="true">🔈</span>
            <input type="range" min="0" max="100" step="1" value="${Math.round(mix.vol[s.id] * 100)}" aria-label="${s.name} 음량" ${mix.on[s.id] ? "" : "disabled"} />
            <output>${Math.round(mix.vol[s.id] * 100)}</output>
          </div>
        </div>`
      ).join("")}
    </div>

    <h2 class="section-label" style="margin-top:var(--space-4)">자동 종료</h2>
    <div class="snd-timers" role="radiogroup" aria-label="자동 종료 시간">
      ${TIMER_OPTIONS.map(
        (m) => `<button class="chip ${m === mix.timerMin ? "is-sel" : ""}" role="radio" aria-checked="${m === mix.timerMin}" data-timer="${m}">${timerLabel(m)}</button>`
      ).join("")}
    </div>
    <p class="plan-note" id="snd-timer-note"></p>
  `;

  const save = (patch) => {
    const next = normalizeSound({ ...getState().sound, ...patch });
    update({ sound: next });
    return next;
  };
  const rerender = () => renderSound(root, ctx);

  const paintStatus = () => {
    const el = root.querySelector("#snd-status");
    const tn = root.querySelector("#snd-timer-note");
    if (!el || !el.isConnected) return;
    const m = normalizeSound(getState().sound);
    const left = timeLeft();
    if (isPlaying()) {
      el.textContent = left == null ? "재생 중 · 끌 때까지 계속" : `재생 중 · ${formatClock(left)} 뒤에 서서히 꺼져요`;
      el.classList.add("is-on");
    } else {
      el.textContent = "정지됨";
      el.classList.remove("is-on");
    }
    tn.textContent = m.timerMin
      ? `재생을 시작하면 ${timerLabel(m.timerMin)} 뒤에 마지막 30초 동안 서서히 작아지다가 꺼져요.`
      : "직접 정지할 때까지 계속 재생돼요.";
  };
  paintStatus();

  // 재생/정지
  root.querySelector("#snd-play").onclick = async () => {
    if (isPlaying()) {
      stop();
      return;
    }
    const m = normalizeSound(getState().sound);
    if (!SOUNDS.some((s) => m.on[s.id])) {
      flash = "소리를 하나 이상 켜 주세요.";
      rerender();
      return;
    }
    const ok = await play(m);
    if (ok) showMascot("goodnight", { delay: 200 });
    if (!ok) {
      flash = "소리를 시작하지 못했어요. 한 번 더 눌러 주세요.";
      rerender();
    }
  };

  // 켜기/끄기, 음량
  root.querySelectorAll(".snd-item").forEach((item) => {
    const id = item.dataset.id;
    const range = item.querySelector("input[type=range]");
    const out = item.querySelector("output");

    item.querySelector(".snd-switch").onclick = () => {
      const cur = normalizeSound(getState().sound);
      const next = save({ on: { ...cur.on, [id]: !cur.on[id] } });
      setMix(next);
      rerender();
    };

    range.oninput = () => {
      out.textContent = range.value;
      const cur = normalizeSound(getState().sound);
      setMix({ on: cur.on, vol: { ...cur.vol, [id]: Number(range.value) / 100 } }); // 드래그 중에는 소리만 바꿈
    };
    range.onchange = () => {
      const cur = normalizeSound(getState().sound);
      save({ vol: { ...cur.vol, [id]: Number(range.value) / 100 } });
    };
  });

  // 타이머
  root.querySelectorAll("[data-timer]").forEach((b) => {
    b.onclick = () => {
      const min = Number(b.dataset.timer);
      save({ timerMin: min });
      if (isPlaying()) setTimer(min); // 재생 중이면 지금부터 다시 셈
      rerender();
    };
  });

  // 재생 상태가 바뀌면(타이머 종료 포함) 화면 갱신, 남은 시간은 1초마다 표시
  unsub = onAudioChange(() => {
    if (!root.isConnected || !root.querySelector("#snd-play")) return unsub && unsub();
    const btn = root.querySelector("#snd-play");
    btn.textContent = isPlaying() ? "■ 정지" : "▶ 재생";
    paintStatus();
  });
  clockTimer = setInterval(() => {
    if (!root.querySelector("#snd-status")) return clearInterval(clockTimer);
    paintStatus();
  }, 1000);
}
