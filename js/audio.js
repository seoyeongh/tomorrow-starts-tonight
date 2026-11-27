// 소리 합성 엔진 (Web Audio). 음원 파일이나 인터넷 없이 브라우저가 직접 소리를 만들어요.
// 화면을 바꿔도 소리가 끊기지 않도록 이 모듈이 하나의 상태를 계속 들고 있어요.
import { SOUNDS, volumeToGain, remainingSec, fadeFactor, FADE_SEC } from "./soundMix.js";

let ctx = null;
let master = null;
const live = {}; // id -> { gain, stop() }  (켜져서 실제로 소리 나는 중인 것들)
let playing = false;
let endAt = null;
let totalSec = Infinity;
let ticker = null;
let wanted = { on: {}, vol: {} };
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());
export const onAudioChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export const isSupported = () => !!(window.AudioContext || window.webkitAudioContext);
export const isPlaying = () => playing;
export const timeLeft = () => remainingSec(endAt, Date.now()); // null = 계속

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
  }
  return ctx;
}

/* ---------- 잡음 원료 ---------- */
const bufferCache = {};
function noiseBuffer(type) {
  if (bufferCache[type]) return bufferCache[type];
  const len = ctx.sampleRate * 8;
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
    // brown: 적분한 잡음. 낮고 묵직함
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // 반복 이음새 클릭 방지: 양 끝을 짧게 이어 붙임
  const fade = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    d[len - fade + i] = d[len - fade + i] * (1 - t) + d[i] * t;
  }
  bufferCache[type] = buf;
  return buf;
}

function loopSource(type) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(type);
  s.loop = true;
  s.loopEnd = s.buffer.duration - 0.05;
  s.start(0, Math.random() * 2);
  return s;
}

function lfo(freq, depth, target, offsetHz) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = freq;
  g.gain.value = depth;
  o.connect(g).connect(target);
  o.start(0, 0);
  return o;
}

function biquad(type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/* ---------- 소리별 합성 방법. id는 soundMix.js의 SOUNDS와 같아야 해요 ---------- */
const BUILDERS = {
  rain(out) {
    const a = loopSource("pink");
    const hp = biquad("highpass", 600);
    const lp = biquad("lowpass", 8000);
    a.connect(hp).connect(lp).connect(out);
    const b = loopSource("white"); // 빗방울의 반짝이는 느낌
    const bp = biquad("bandpass", 4500, 0.6);
    const bg = ctx.createGain();
    bg.gain.value = 0.12;
    b.connect(bp).connect(bg).connect(out);
    return [a, b];
  },
  waves(out) {
    const a = loopSource("brown");
    const lp = biquad("lowpass", 500);
    const swell = ctx.createGain();
    swell.gain.value = 0.55;
    const boost = ctx.createGain();
    boost.gain.value = 2.2;
    a.connect(lp).connect(swell).connect(boost).connect(out);
    // 약 8초 주기로 커졌다 작아지는 물결
    const o1 = lfo(0.12, 0.45, swell.gain);
    const o2 = lfo(0.12, 260, lp.frequency);
    return [a, o1, o2];
  },
  wind(out) {
    const a = loopSource("pink");
    const bp = biquad("bandpass", 420, 0.9);
    const swell = ctx.createGain();
    swell.gain.value = 0.6;
    const boost = ctx.createGain();
    boost.gain.value = 1.6;
    a.connect(bp).connect(swell).connect(boost).connect(out);
    const o1 = lfo(0.07, 0.35, swell.gain);
    const o2 = lfo(0.13, 140, bp.frequency);
    return [a, o1, o2];
  },
  white(out) {
    const a = loopSource("white");
    const lp = biquad("lowpass", 9000);
    a.connect(lp).connect(out);
    return [a];
  },
  deep(out) {
    const a = loopSource("brown");
    const lp = biquad("lowpass", 700);
    const boost = ctx.createGain();
    boost.gain.value = 2.5;
    a.connect(lp).connect(boost).connect(out);
    return [a];
  },
};

function startSound(id) {
  if (live[id] || !BUILDERS[id]) return;
  const meta = SOUNDS.find((s) => s.id === id);
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  const nodes = BUILDERS[id](gain);
  live[id] = { gain, nodes, base: meta ? meta.base : 1 };
  applyVolume(id);
}

function stopSound(id) {
  const s = live[id];
  if (!s) return;
  delete live[id];
  const t = ctx.currentTime;
  s.gain.gain.cancelScheduledValues(t);
  s.gain.gain.setTargetAtTime(0, t, 0.08);
  setTimeout(() => {
    s.nodes.forEach((n) => { try { n.stop(); } catch { /* 이미 멈춤 */ } });
    try { s.gain.disconnect(); } catch { /* 무시 */ }
  }, 500);
}

function applyVolume(id) {
  const s = live[id];
  if (!s) return;
  const g = volumeToGain(wanted.vol[id], s.base);
  s.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.05);
}

/** 화면에서 바뀐 설정을 엔진에 반영 (재생 중일 때만 소리가 바뀜) */
export function setMix({ on, vol }) {
  wanted = { on: { ...on }, vol: { ...vol } };
  if (!playing || !ctx) return;
  for (const s of SOUNDS) {
    if (wanted.on[s.id]) {
      startSound(s.id);
      applyVolume(s.id);
    } else stopSound(s.id);
  }
}

function tick() {
  const left = timeLeft();
  if (left == null) return;
  if (left <= 0) return stop();
  if (master) master.gain.setTargetAtTime(fadeFactor(left, FADE_SEC, totalSec), ctx.currentTime, 0.3);
  emit();
}

/** 재생 시작. 반드시 사용자의 터치/클릭 안에서 호출해야 해요. 반환: 성공 여부 */
export async function play({ on, vol, timerMin }) {
  if (!getCtx()) return false;
  try {
    await ctx.resume();
  } catch {
    return false;
  }
  wanted = { on: { ...on }, vol: { ...vol } };
  playing = true;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.value = 1;
  setTimer(timerMin);
  setMix(wanted);
  clearInterval(ticker);
  ticker = setInterval(tick, 1000);
  emit();
  return true;
}

export function stop() {
  playing = false;
  clearInterval(ticker);
  ticker = null;
  endAt = null;
  if (ctx) {
    Object.keys(live).forEach(stopSound);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.value = 1;
  }
  emit();
}

/** 타이머 다시 맞춤(분). 0이면 계속 재생. 지금부터 다시 셈 */
export function setTimer(min) {
  if (min > 0) {
    totalSec = min * 60;
    endAt = Date.now() + totalSec * 1000;
  } else {
    totalSec = Infinity;
    endAt = null;
  }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
  }
  emit();
}
