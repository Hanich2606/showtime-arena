import confetti from 'canvas-confetti';

const GOLD = ['#f8c94a', '#fff1b8', '#c8901c', '#ffffff'];

export function burst(colors: string[] = GOLD, particleCount = 140) {
  confetti({ particleCount, spread: 90, startVelocity: 55, origin: { y: 0.6 }, colors, zIndex: 70 });
}

export function sideCannons(colors: string[] = GOLD, ms = 2500) {
  const end = Date.now() + ms;
  const frame = () => {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.75 }, colors, zIndex: 70 });
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.75 }, colors, zIndex: 70 });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
}

export function fireworks(ms = 4000) {
  const end = Date.now() + ms;
  const id = window.setInterval(() => {
    if (Date.now() > end) return window.clearInterval(id);
    confetti({
      particleCount: 60,
      startVelocity: 30,
      spread: 360,
      ticks: 70,
      origin: { x: 0.15 + Math.random() * 0.7, y: Math.random() * 0.4 + 0.05 },
      colors: GOLD,
      zIndex: 70,
    });
  }, 350);
}
