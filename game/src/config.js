/* Wickwild's shared dimensions and palette. No external assets or libraries. */
window.WW = {
  WIDTH: 768, HEIGHT: 480, CYCLE: 130, START_TIME: 18,
  INK: '#122a30', CREAM: '#f3dfac', GOLD: '#e9b963', TEAL: '#83c1b2',
  clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
  distance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
};
