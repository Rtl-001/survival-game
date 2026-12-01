(() => {
  WW.onLand = (x, y, margin = 0) => (x / (880 - margin)) ** 2 + (y / (590 - margin)) ** 2 < 1;
  WW.makeResource = (kind, x, y, n = 0) => ({ kind, x, y, n, left: kind === 'wood' ? 3 : 2, flash: 0, regrow: 0 });
  WW.createWorld = function createWorld(seed = 7) {
    const rng = WW.random(seed);
    const resources = [WW.makeResource('wood', -92, 28, 1), WW.makeResource('stone', 108, 25, 2), WW.makeResource('berry', -24, 112, 3)];
    for (let i = 0; i < 115; i++) {
      const a = rng() * Math.PI * 2, r = 170 + rng() * 650;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * .67;
      if (WW.onLand(x, y, 48) && !resources.some(o => Math.hypot(o.x - x, o.y - y) < 49)) {
        resources.push(WW.makeResource(['wood', 'wood', 'berry', 'stone'][i % 4], x, y, rng() * 100));
      }
    }
    return {
      seed, rng, time: WW.START_TIME, elapsed: 0, mode: 'title', shot: null,
      player: { x: 0, y: 72, hp: 100, hunger: WW.TUNE.food.startHunger, face: -.8, attack: 0, cooldown: 0, invulnerable: 0, tool: false },
      inventory: { wood: 2, stone: 0, berry: 2, meal: 0 }, resources,
      buildings: [{ kind: 'beacon', x: 0, y: -12, fuel: WW.TUNE.fuel.beaconStart, pulse: 0, hp: 180, maxHp: 180, hood: false }],
      creatures: [], particles: [], texts: [], camera: { x: 0, y: 30 },
      lanternFlicker: 0, lanternNoticeNight: null,
      aim: { x: 75, y: 72 }, placement: null, gatherCooldown: 0, spawnTimer: WW.TUNE.spawn.initialDelay,
      kills: 0, gathered: 0, built: 0, nights: 0, shake: 0, muted: false,
      message: 'Gather before dusk. The dark is hungry.', messageTimer: 6, nightBanner: '', nightBannerTimer: 0,
      weatherOverride: null, journal: [],
    };
  };
  WW.notify = (s, text, seconds = 4, banner = false) => {
    s.message = text; s.messageTimer = seconds;
    if (banner) { s.nightBanner = text; s.nightBannerTimer = seconds; }
  };
  WW.score = s => s.nights * WW.TUNE.score.night + s.gathered * WW.TUNE.score.gathered + s.built * WW.TUNE.score.built + s.kills * WW.TUNE.score.kill;
  WW.burst = (s, x, y, color, count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = s.rng() * Math.PI * 2, v = 14 + s.rng() * 65;
      s.particles.push({ x, y: y - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: .65, color, size: 1.5 + s.rng() * 3 });
    }
  };
  WW.floatText = (s, x, y, text, color = WW.CREAM) => s.texts.push({ x, y: y - 42, text, color, life: 1.3 });
  WW.nearest = (objects, p, range, predicate = () => true) => {
    let best = null, d = range;
    for (const o of objects) {
      const next = WW.distance(o, p);
      if (predicate(o) && next < d) { best = o; d = next; }
    }
    return best;
  };
})();
