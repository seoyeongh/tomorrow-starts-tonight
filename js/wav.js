// 소리 파일 만들기용 순수 함수 (화면·오디오 장치 없이 테스트 가능)

/** 끝부분(tail)을 시작부분에 섞어서, 반복 재생해도 이음새가 들리지 않는 루프로 만들어요.
 *  rendered 길이 = loopLen + fadeLen. 반환: 길이 loopLen의 새 배열 */
export function makeSeamlessLoop(rendered, loopLen, fadeLen) {
  const out = new Float32Array(loopLen);
  for (let i = 0; i < loopLen; i++) out[i] = rendered[i];
  for (let i = 0; i < fadeLen; i++) {
    const t = i / fadeLen;
    // 같은 세기로 이어지게 sin/cos 곡선으로 섞음. i=0에서는 끝부분(rendered[loopLen])에서 그대로 이어져요
    out[i] = rendered[i] * Math.sin((t * Math.PI) / 2) + rendered[loopLen + i] * Math.cos((t * Math.PI) / 2);
  }
  return out;
}

/** 너무 크면 찌그러지지 않게 전체를 줄여요(작은 소리는 그대로) */
export function limitPeak(samples, ceiling = 0.92) {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak > ceiling) {
    const k = ceiling / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= k;
  }
  return peak;
}

/** 16비트 모노 WAV 파일 바이트 */
export function encodeWav(samples, sampleRate) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // 모노
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Uint8Array(buf);
}
