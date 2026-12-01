/* Wickwild's shared dimensions and palette. No external assets or libraries. */
window.WW = {
  WIDTH: 768, HEIGHT: 480,
  INK: '#122a30', CREAM: '#f3dfac', GOLD: '#e9b963', TEAL: '#83c1b2',
  clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
  distance: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
};

// R2 balance lives here. Fuel is in units; the HUD and shell arc show % capacity.
WW.TUNE = {
  day: { seconds: 130, start: 18, dusk: .43, night: .59, dawn: .07 },
  fuel: {
    // 52 / .85 = 61.18s: even a hooded full tank cannot span the 62.4s night.
    capacity: 52, perWood: 22, dayBurn: .29, nightBurn: .85, rainBurn: 1.8,
    beaconStart: 43, hearthStart: 35, refuelCeiling: .83, low: 20,
  },
  light: { beacon: 142, hearth: 113, minimum: .62, fullAt: 35, rain: .8, fog: .85, mothInset: 12 },
  lantern: { radius: 70, lure: 200, release: 12, flickerSeconds: .8, flickerHz: 18, pulse: .22, particles: 6 },
  spawn: {
    minimum: 2.8, base: 7.4, perDay: 1.4,
    mothMinimum: .5, mothBase: .78, mothPerDay: .09,
    limit: 12, initialDelay: 4, dayGrace: 3, radiusX: 330, radiusY: 255,
  },
  storm: {
    startNight: 3, spawnIntervalScale: .76, creatureLimit: 16, mothThresholdShift: -.08, mothMinimum: .35,
    exposedLightScale: .68, exposedBurnMultiplier: 1.30, outsideLightSpeed: 96,
    rainStreakCount: 130, rainSpeed: 150, rainFallSpeed: 360, rainSlant: 12, rainLength: 24,
  },
  food: {
    raw: { hunger: 13, health: 1 }, roast: { hunger: 31, health: 9 }, cookingFire: 8,
    maximum: 100, startHunger: 85, fullAbove: 96, hungerDrain: .5, movementDrain: .04,
    starvation: 2.4, healAbove: 65, healRate: .23, dawnHeal: 13,
  },
  build: { reach: 150, wallPlayerClearance: 34, wallSpacing: 60, fireSpacing: 48, resourceSpacing: 28, wallCollision: 27 },
  score: { night: 500, gathered: 4, built: 45, kill: 30 },
  ui: { nightBannerSeconds: 2.5, fuelBlinkHz: 2 },
};
WW.CYCLE = WW.TUNE.day.seconds;
WW.START_TIME = WW.TUNE.day.start;
