// 버튼을 눌렀을 때 금빛으로 반짝이는 효과 (별가루 + 빛 번짐 + 훑고 지나가는 광택)
// 움직임 줄이기 설정을 켠 기기에서는 별가루 없이 빛 번짐만 아주 짧게 보여요.

const STARS = ["✦", "✧", "✦", "·", "✦"];

export function sparkle(el, { count = 12 } = {}) {
  if (!el || !el.isConnected) return;

  el.classList.remove("sparkle-glow");
  void el.offsetWidth; // 같은 버튼을 연달아 눌러도 다시 재생되게
  el.classList.add("sparkle-glow");
  setTimeout(() => el.classList.remove("sparkle-glow"), 1100);

  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  const r = el.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "sparkle-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;

  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "sparkle-star";
    s.textContent = STARS[i % STARS.length];
    const x = Math.random() * 100; // 버튼 위쪽 가장자리를 따라 흩어짐
    const drift = (Math.random() - 0.5) * 60;
    s.style.cssText =
      `left:${x}%;top:${Math.random() < 0.7 ? 0 : 100}%;` +
      `--dx:${drift.toFixed(0)}px;--dy:${(-18 - Math.random() * 34).toFixed(0)}px;` +
      `--s:${(0.7 + Math.random() * 0.9).toFixed(2)};--d:${Math.floor(Math.random() * 280)}ms`;
    layer.appendChild(s);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 1600);
}
