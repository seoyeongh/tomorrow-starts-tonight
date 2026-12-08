// 소리 엔진. 켜 둔 소리 조합을 브라우저가 미리 합쳐서 "반복되는 소리 파일"로 만든 뒤 오디오 플레이어로 틀어요.
// (실시간 합성은 화면이 꺼지면 멈추지만, 오디오 플레이어는 화면이 꺼져도 계속 재생돼요. 아이폰·갤럭시 모두)
// 화면을 바꿔도 소리가 끊기지 않도록 이 모듈이 하나의 상태를 계속 들고 있어요.
import { SOUNDS, volumeToGain, remainingSec, fadeFactor, FADE_SEC } from "./soundMix.js";
import { makeSeamlessLoop, limitPeak, encodeWav } from "./wav.js";

const SR = 22050; // 소리 품질(수면 소리는 이 정도로 충분해요)
const LOOP_SEC = 32; // 반복되는 한 덩어리 길이
const FADE_LOOP_SEC = 3; // 반복 이음새를 부드럽게 섞는 길이

let el = null; // <audio>
let blobUrl = null;
let playing = false;
let endAt = null;
let totalSec = Infinity;
let ticker = null;
let wanted = { on: {}, vol: {} };
let renderTimer = null;
let renderToken = 0;
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());
export const onAudioChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const isSupported = () => !!(window.OfflineAudioContext || window.webkitOfflineAudioContext) && typeof Audio !== "undefined";
export const isPlaying = () => playing;
export const timeLeft = () => remainingSec(endAt, Date.now()); // null = 계속

// 바로 재생을 시작할 때 쓰는 아주 짧은 무음 (사용자 터치 안에서 재생 허락을 받아 두는 용도)
const SILENT = (() => {
  try {
    return URL.createObjectURL(new Blob([encodeWav(new Float32Array(2205), SR)], { type: "audio/wav" }));
  } catch {
    return "";
  }
})();

function getEl() {
  if (!el) {
    el = new Audio();
    el.loop = true;
    el.preload = "auto";
    el.setAttribute("playsinline", "");
    el.addEventListener("timeupdate", tick); // 화면이 꺼져도 재생 중에는 이 이벤트로 타이머를 확인해요
    el.addEventListener("pause", () => {
      // 전화 등으로 시스템이 멈춘 경우에도 상태를 맞춰 줘요
      if (playing && !el.ended && el.src === blobUrl && !renderingSwap) stop();
    });
  }
  return el;
}
let renderingSwap = false;

/* ---------- 잠금 화면 컨트롤 ---------- */
function setMediaSession() {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: "수면 사운드", artist: "Tomorrow starts tonight." });
    navigator.mediaSession.setActionHandler("pause", () => stop());
    navigator.mediaSession.setActionHandler("stop", () => stop());
    navigator.mediaSession.setActionHandler("play", () => play({ ...wantedFull() }));
  } catch {
    /* 지원하지 않는 기기는 건너뜀 */
  }
}
let lastTimerMin = 30;
const wantedFull = () => ({ on: wanted.on, vol: wanted.vol, timerMin: lastTimerMin });

/* ---------- 잡음 원료 (파일을 만드는 동안만 사용) ---------- */
function noise(ctx, type, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  if (type === "white") {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } else if (type === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0; // brown: 낮고 묵직함
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.start(0);
  return s;
}
const biquad = (ctx, type, freq, q = 0.7) => {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
};
const gainNode = (ctx, v) => {
  const g = ctx.createGain();
  g.gain.value = v;
  return g;
};
function lfo(ctx, freq, depth, target) {
  const o = ctx.createOscillator();
  o.frequency.value = freq;
  o.connect(gainNode(ctx, depth)).connect(target);
  o.start(0);
}

/* ---------- 소리별 합성 방법. id는 soundMix.js의 SOUNDS와 같아야 해요 ---------- */
const DUR = LOOP_SEC + FADE_LOOP_SEC;
const BUILDERS = {
  rain(ctx, out) {
    noise(ctx, "pink", DUR).connect(biquad(ctx, "highpass", 600)).connect(biquad(ctx, "lowpass", 8000)).connect(out);
    noise(ctx, "white", DUR).connect(biquad(ctx, "bandpass", 4500, 0.6)).connect(gainNode(ctx, 0.12)).connect(out);
  },
  waves(ctx, out) {
    const lp = biquad(ctx, "lowpass", 500);
    const swell = gainNode(ctx, 0.55);
    noise(ctx, "brown", DUR).connect(lp).connect(swell).connect(gainNode(ctx, 2.2)).connect(out);
    lfo(ctx, 0.125, 0.45, swell.gain); // 32초에 정확히 4번 → 이음새 없이 이어져요
    lfo(ctx, 0.125, 260, lp.frequency);
  },
  wind(ctx, out) {
    const bp = biquad(ctx, "bandpass", 420, 0.9);
    const swell = gainNode(ctx, 0.6);
    noise(ctx, "pink", DUR).connect(bp).connect(swell).connect(gainNode(ctx, 1.6)).connect(out);
    lfo(ctx, 0.0625, 0.35, swell.gain);
    lfo(ctx, 0.125, 140, bp.frequency);
  },
  white(ctx, out) {
    noise(ctx, "white", DUR).connect(biquad(ctx, "lowpass", 9000)).connect(out);
  },
  deep(ctx, out) {
    noise(ctx, "brown", DUR).connect(biquad(ctx, "lowpass", 700)).connect(gainNode(ctx, 2.5)).connect(out);
  },
};

/** 지금 켜 둔 소리 조합을 한 덩어리 소리 파일(WAV)로 만들어요 */
async function renderMixUrl(mix) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const total = Math.floor(SR * DUR);
  const ctx = new OAC(1, total, SR);
  for (const s of SOUNDS) {
    if (!mix.on[s.id] || !BUILDERS[s.id]) continue;
    const g = gainNode(ctx, volumeToGain(mix.vol[s.id], s.base)); // 소리마다 음량을 파일에 미리 반영
    g.connect(ctx.destination);
    BUILDERS[s.id](ctx, g);
  }
  const rendered = await new Promise((resolve, reject) => {
    const p = ctx.startRendering((e, b) => (b ? resolve(b) : e && e.renderedBuffer && resolve(e.renderedBuffer)));
    if (p && p.then) p.then(resolve, reject);
    ctx.oncomplete = (e) => resolve(e.renderedBuffer);
  });
  const loop = makeSeamlessLoop(rendered.getChannelData(0), Math.floor(SR * LOOP_SEC), Math.floor(SR * FADE_LOOP_SEC));
  limitPeak(loop);
  return URL.createObjectURL(new Blob([encodeWav(loop, SR)], { type: "audio/wav" }));
}

async function applyMix() {
  const token = ++renderToken;
  const anyOn = SOUNDS.some((s) => wanted.on[s.id]);
  const a = getEl();
  if (!anyOn) {
    a.pause();
    return;
  }
  let url;
  try {
    url = await renderMixUrl(wanted);
  } catch {
    if (token === renderToken) stop();
    return;
  }
  if (token !== renderToken || !playing) {
    URL.revokeObjectURL(url);
    return;
  }
  const old = blobUrl;
  renderingSwap = true;
  blobUrl = url;
  a.src = url;
  a.loop = true;
  try {
    await a.play();
  } catch {
    /* 재생 허락이 없으면 사용자가 다시 눌러야 해요 */
  }
  renderingSwap = false;
  if (old) URL.revokeObjectURL(old);
  emit();
}

/** 화면에서 바뀐 설정을 엔진에 반영 (재생 중일 때만 소리가 바뀜. 연달아 바뀌면 마지막 것만 반영) */
export function setMix({ on, vol }) {
  wanted = { on: { ...on }, vol: { ...vol } };
  if (!playing) return;
  clearTimeout(renderTimer);
  renderTimer = setTimeout(applyMix, 350);
}

function tick() {
  if (!playing) return;
  const left = timeLeft();
  if (left == null) return;
  if (left <= 0) return stop();
  // 안드로이드·PC는 음량으로 서서히 작아지게 해요. 아이폰은 오디오 음량 조절이 막혀 있어 그대로 이어지다 꺼져요
  if (el) el.volume = fadeFactor(left, FADE_SEC, totalSec);
  emit();
}

/** 재생 시작. 반드시 사용자의 터치/클릭 안에서 호출해야 해요. 반환: 성공 여부 */
export async function play({ on, vol, timerMin }) {
  if (!isSupported()) return false;
  const a = getEl();
  // 터치가 끝나기 전에 무음으로 먼저 재생을 시작해서 아이폰의 재생 허락을 받아 둬요 (await보다 앞에서!)
  const unlock = a.src !== blobUrl || !blobUrl;
  if (unlock && SILENT) a.src = SILENT;
  a.loop = true;
  a.volume = 1;
  const first = a.play();
  wanted = { on: { ...on }, vol: { ...vol } };
  lastTimerMin = timerMin;
  playing = true;
  setTimer(timerMin);
  setMediaSession();
  clearInterval(ticker);
  ticker = setInterval(tick, 1000);
  emit();
  try {
    await first;
  } catch {
    playing = false;
    clearInterval(ticker);
    emit();
    return false;
  }
  if (!SOUNDS.some((s) => wanted.on[s.id])) return true;
  await applyMix();
  return playing;
}

export function stop() {
  playing = false;
  renderToken++;
  clearTimeout(renderTimer);
  clearInterval(ticker);
  ticker = null;
  endAt = null;
  if (el) {
    el.pause();
    el.volume = 1;
  }
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }
  emit();
}

/** 타이머 다시 맞춤(분). 0이면 계속 재생. 지금부터 다시 셈 */
export function setTimer(min) {
  lastTimerMin = min;
  if (min > 0) {
    totalSec = min * 60;
    endAt = Date.now() + totalSec * 1000;
  } else {
    totalSec = Infinity;
    endAt = null;
  }
  if (el) el.volume = 1;
  emit();
}
