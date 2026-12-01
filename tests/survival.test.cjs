/* Standard-library simulation checks. Run: node --test tests/survival.test.cjs */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const createKeeperPilot = require('./keeper-pilot.cjs');
const context = vm.createContext({ Math, console });
context.window = context;
for (const file of ['config', 'random', 'world', 'daynight', 'crafting', 'creatures', 'survival', 'shots']) {
  vm.runInContext(readFileSync(path.join(__dirname, '../game/src', file + '.js'), 'utf8'), context, { filename: file });
}
const W = context.WW;
W.sound = () => {};
const fresh = () => { const s = W.createWorld(7); s.mode = 'play'; return s; };

test('gathering finances a real wall; placement cannot overspend or overlap', () => {
  const s = fresh(); s.player.x = -92; s.player.y = 60;
  W.gather(s); assert.equal(s.inventory.wood, 4); assert.equal(s.gathered, 2);
  s.gatherCooldown = 0; s.player.x = 108; s.player.y = 55; W.gather(s);
  assert.equal(s.inventory.stone, 2);
  W.chooseRecipe(s, 1); assert.equal(W.build(s, 145, 100), true);
  assert.equal(s.inventory.wood, 1); assert.equal(s.buildings.length, 2);
  W.chooseRecipe(s, 1); assert.equal(W.build(s, 145, 100), false);
});
test('cooking trades fire for a more efficient food and healing', () => {
  const s = fresh(); s.player.y = 45; s.player.hunger = 30; s.player.hp = 50;
  const fuel = s.buildings[0].fuel;
  W.cook(s); assert.equal(s.inventory.meal, 1); assert.equal(s.buildings[0].fuel, fuel - 8);
  W.eat(s); assert.equal(s.player.hunger, 61); assert.equal(s.player.hp, 59);
  W.eat(s); assert.equal(s.player.hunger, 74);
});
test('rain burns exposed wood faster; hoods protect a real hearth', () => {
  const s = fresh(); s.weatherOverride = 'rain';
  const fuel = s.buildings[0].fuel;
  W.step(s, 1); const exposed = fuel - s.buildings[0].fuel;
  s.buildings[0].fuel = fuel; s.buildings[0].hood = true; W.step(s, 1);
  assert.ok(exposed > (fuel - s.buildings[0].fuel) * 1.7);
});
test('moths flee light while shellbacks close in on the fire', () => {
  const s = fresh(); s.time = W.CYCLE * .7;
  const a = W.spawnCreature(s, 'moth', 70, -12), b = W.spawnCreature(s, 'shellback', 90, -12);
  W.updateCreatures(s, .1); assert.ok(a.x > 70); assert.ok(b.x < 90);
});
test('a moth dives at an exposed lantern before applying beacon recoil', () => {
  const s = fresh(); s.time = W.CYCLE * .62; s.weatherOverride = 'clear';
  s.player.x = 180; s.player.y = s.buildings[0].y;
  const c = W.spawnCreature(s, 'moth', 100, s.player.y), before = W.distance(c, s.player);
  c.phase = -s.time * 2;
  assert.equal(W.inLight(s, s.player), false);
  assert.ok(W.distance(c, s.buildings[0]) < W.lightRadius(s.buildings[0], s) - W.TUNE.light.mothInset);
  W.updateCreatures(s, .1);
  assert.equal(c.lured, true); assert.ok(W.distance(c, s.player) < before);
  assert.equal(c.x, 105.4); assert.equal(s.lanternFlicker, W.TUNE.lantern.flickerSeconds);
});
test('a keeper inside beacon light preserves the exact moth recoil step', () => {
  const s = fresh(); s.time = W.CYCLE * .62; s.weatherOverride = 'clear';
  s.player.x = 20; s.player.y = s.buildings[0].y;
  const c = W.spawnCreature(s, 'moth', 100, s.player.y); c.phase = -s.time * 2;
  assert.equal(W.inLight(s, s.player), true);
  W.updateCreatures(s, .1);
  assert.equal(c.x, 105.4); assert.equal(c.y, s.player.y);
  assert.equal(c.lured, false); assert.equal(s.lanternFlicker, 0); assert.equal(s.particles.length, 0);
});
test('shellbacks choose an exposed nearer lantern, otherwise retaining the fire target', () => {
  const s = fresh(); s.time = W.CYCLE * .62; s.weatherOverride = 'clear';
  s.player.x = 230; s.player.y = s.buildings[0].y;
  const nearPlayer = W.spawnCreature(s, 'shellback', 180, s.player.y);
  const nearFire = W.spawnCreature(s, 'shellback', 80, s.player.y);
  W.updateCreatures(s, .1);
  assert.equal(nearPlayer.lured, true); assert.ok(nearPlayer.x > 180);
  assert.equal(nearFire.lured, false); assert.ok(nearFire.x < 80);
  s.player.x = 40; nearPlayer.x = 100;
  W.updateCreatures(s, .1); assert.equal(nearPlayer.lured, false); assert.ok(nearPlayer.x < 100);
  s.buildings = []; const x = nearPlayer.x;
  W.updateCreatures(s, .1); assert.equal(nearPlayer.lured, false); assert.ok(nearPlayer.x < x);
});
test('lantern glow never grants building light or safe-camp healing', () => {
  const s = fresh(); s.buildings = []; s.player.hp = 50;
  s.lanternFlicker = W.TUNE.lantern.flickerSeconds;
  assert.equal(W.inLight(s, s.player), false);
  assert.equal(W.inLight(s, { x: s.player.x + W.TUNE.lantern.radius / 2, y: s.player.y }), false);
  W.step(s, .1); assert.equal(s.player.hp, 50);
  const lit = fresh(); assert.equal(W.inLight(lit, lit.player), true);
  lit.buildings[0].fuel = 0; assert.equal(W.inLight(lit, lit.player), false);
});
test('lantern lure is night-only and strictly inside its configured range', () => {
  const s = fresh(); s.weatherOverride = 'clear'; s.player.x = 300; s.player.y = s.buildings[0].y;
  const c = W.spawnCreature(s, 'moth', 100, s.player.y);
  W.updateCreatures(s, 0); assert.equal(c.lured, false);
  s.time = W.CYCLE * .62;
  W.updateCreatures(s, 0); assert.equal(c.lured, false);
  s.player.x -= .001; W.updateCreatures(s, 0); assert.equal(c.lured, true);
  s.time = W.CYCLE * 1.2; W.updateCreatures(s, 0); assert.equal(c.lured, false);
});
test('a latched lantern lure stays locked through the release band without retriggering', () => {
  const s = fresh(); s.time = W.CYCLE * .62; s.weatherOverride = 'clear';
  s.player.x = 300; s.player.y = s.buildings[0].y;
  const c = W.spawnCreature(s, 'moth', s.player.x - W.TUNE.lantern.lure + 1, s.player.y);
  W.updateCreatures(s, 0); assert.equal(c.lured, true);
  const particles = s.particles.length;
  c.x = s.player.x - W.TUNE.lantern.lure - W.TUNE.lantern.release / 2;
  W.updateCreatures(s, .1);
  assert.equal(W.distance(c, s.player) > W.TUNE.lantern.lure, true);
  assert.equal(c.lured, true); assert.equal(s.particles.length, particles);
  assert.ok(Math.abs(s.lanternFlicker - (W.TUNE.lantern.flickerSeconds - .1)) < 1e-8);
  c.x = s.player.x - W.TUNE.lantern.lure - W.TUNE.lantern.release - .001;
  W.updateCreatures(s, 0); assert.equal(c.lured, false);
  c.x = s.player.x - W.TUNE.lantern.lure - W.TUNE.lantern.release / 2;
  W.updateCreatures(s, 0); assert.equal(c.lured, false);
});
test('lantern locks burst only on switches and defers notices through an active message', () => {
  const s = fresh(); s.time = W.CYCLE * .62; s.weatherOverride = 'clear'; s.messageTimer = 0;
  s.player.x = 180; s.player.y = s.buildings[0].y;
  const shell = W.spawnCreature(s, 'shellback', 140, s.player.y);
  W.updateCreatures(s, 0); assert.equal(shell.lured, true); assert.equal(s.lanternNoticeNight, null);
  const moth = W.spawnCreature(s, 'moth', 100, s.player.y);
  W.updateCreatures(s, 0); assert.match(s.message, /moths found your lamp/);
  assert.equal(s.particles.length, W.TUNE.lantern.particles * 2);
  W.notify(s, 'Do not spam.'); W.updateCreatures(s, .1);
  assert.equal(s.message, 'Do not spam.'); assert.equal(s.particles.length, W.TUNE.lantern.particles * 2);
  assert.ok(Math.abs(s.lanternFlicker - (W.TUNE.lantern.flickerSeconds - .1)) < 1e-8);
  s.player.x = 0; W.updateCreatures(s, 0); assert.equal(moth.lured, false);
  s.player.x = 180; s.time = W.CYCLE * 1.02; W.updateCreatures(s, 0);
  assert.equal(moth.lured, true); assert.equal(s.message, 'Do not spam.');
  s.player.x = 0; W.updateCreatures(s, 0);
  s.player.x = 180; s.time = W.CYCLE * 1.62; W.updateCreatures(s, 0);
  assert.equal(s.message, 'Do not spam.'); assert.equal(s.lanternNoticeNight, 1);
  s.messageTimer = 0; W.updateCreatures(s, 0);
  assert.match(s.message, /moths found your lamp/); assert.equal(s.lanternNoticeNight, 2);
  s.player.x = 0; W.updateCreatures(s, W.TUNE.lantern.flickerSeconds); assert.equal(s.lanternFlicker, 0);
});
test('striking kills creatures and recovers flint', () => {
  const s = fresh(); s.player.tool = true; s.player.face = 0;
  W.spawnCreature(s, 'moth', s.player.x + 35, s.player.y);
  W.attack(s); assert.equal(s.creatures.length, 0); assert.equal(s.inventory.stone, 1); assert.equal(s.kills, 1);
});
test('death, three dawns and restart states are reachable', () => {
  const s = fresh(); W.damage(s, 100); assert.equal(s.mode, 'dead');
  const live = fresh();
  for (let i = 1; i <= 3; i++) {
    live.time = W.CYCLE * i - .01; W.step(live, .02);
    assert.equal(live.mode, 'play'); assert.equal(live.nights, i - 1);
    live.time = W.CYCLE * (i + W.TUNE.day.dawn) - .01; W.step(live, .02);
    assert.equal(live.nights, i); assert.match(live.message, new RegExp('DAWN • Night ' + i + ' survived'));
  }
  assert.equal(live.mode, 'won'); assert.equal(live.nights, 3);
  assert.equal(fresh().player.hp, 100);
});
test('six named screenshots are seeded repeatable states with real settlement and refueling', () => {
  for (const name of ['cover', 'gather', 'night', 'craft', 'won', 'rain']) {
    const a = W.stageShot(name, 7), b = W.stageShot(name, 7);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.equal(a.mode, name === 'won' ? 'won' : 'play'); assert.ok(a.buildings.length >= 2);
    assert.ok(a.inventory.wood > 0);
    if (name === 'won') { assert.equal(a.nights, 3); assert.ok(W.daynight(a).phase > .07); assert.equal(W.score(a), 2937); }
    if (name === 'rain') {
      assert.equal(a.buildings[0].hood, false); assert.equal(a.buildings[0].fuel, 22);
      assert.ok(a.texts.some(t => t.text === '+22 FIRE'));
      assert.ok(W.lightRadius(a.buildings[0], a) < W.TUNE.light.beacon * .8);
    }
  }
});

test('cover close-up keeps the beacon, keeper and threats in frame; other scenes retain normal zoom', () => {
  const s = W.stageShot('cover', 7);
  assert.equal(W.daynight(s).label, 'DUSK');
  assert.equal(s.buildings[0].fuel, W.TUNE.fuel.capacity * .8);
  assert.equal(s.zoom, 1.4); assert.deepEqual({ ...s.zoomFocus }, { x: 70, y: 35 });
  assert.equal(s.buildings[0].y, -2);
  for (const [o, width, height, scale] of [
    [s.player, 52, 56, s.actorScale.keeper], [s.buildings[0], 50, 90, 1],
    ...s.creatures.map(o => [o, 36, 49, s.actorScale.creature]),
  ]) {
    const x = 324 - s.camera.x + s.zoomFocus.x + (o.x - s.zoomFocus.x) * s.zoom;
    const y = 242 - s.camera.y + s.zoomFocus.y + (o.y - s.zoomFocus.y) * s.zoom;
    assert.ok(x - width * scale * s.zoom > 0 && x + width * scale * s.zoom < 768, 'Actor leaves the frame horizontally');
    assert.ok(y - height * scale * s.zoom > 73 && y + 12 * scale * s.zoom < 480, 'Actor leaves the visible world vertically');
  }
  for (const name of ['gather', 'night', 'craft', 'won', 'rain']) {
    const other = W.stageShot(name, 7); assert.equal(other.actorScale, undefined); assert.equal(other.zoom, undefined);
  }
  assert.equal(fresh().actorScale, undefined); assert.equal(fresh().zoom, undefined);
});

test('gather chips and the wall-striking night shellback are deterministic staged action', () => {
  const gather = W.stageShot('gather', 7), night = W.stageShot('night', 7);
  assert.equal(W.daynight(night).day, 1); assert.equal(W.daynight(night).storm, false); assert.equal(night.buildings[0].hood, true);
  assert.equal(night.message, 'The hood saves fuel. The bramble holds. Keep swinging.');
  const chips = gather.particles.filter(e => e.color === '#d2b879');
  assert.equal(chips.length, 10); assert.ok(new Set(chips.map(e => e.x)).size > 1);
  assert.ok(gather.creatures.some(c => c.kind === 'shellback' && c.x === -330 && c.y === -30));
  const striker = night.creatures.find(c => c.x === 99 && c.y === 52);
  assert.equal(striker.kind, 'shellback'); assert.equal(striker.attack, .14);
  assert.equal(striker.face, Math.atan2(-7, 29)); assert.equal(striker.cooldown, .85);
  assert.equal(night.creatures.length, 7); assert.equal(night.nightBannerTimer, 0);
  const sparks = night.particles.filter(e => e.color === '#ffc46b');
  assert.equal(sparks.length, 12); assert.ok(new Set(sparks.map(e => e.x)).size > 1);
});

test('third-night storm spans the after-midnight tail and clear weather disables it', () => {
  const s = fresh();
  s.time = W.CYCLE * .7; assert.equal(W.daynight(s).storm, false);
  s.time = W.CYCLE * 1.7; assert.equal(W.daynight(s).storm, false);
  s.time = W.CYCLE * 2.7; assert.equal(W.daynight(s).storm, true); assert.equal(W.daynight(s).weather, 'rain');
  s.time = W.CYCLE * 3.03; assert.equal(W.daynight(s).day, 4); assert.equal(W.daynight(s).storm, true);
  s.weatherOverride = 'clear'; assert.equal(W.daynight(s).storm, false); assert.equal(W.daynight(s).weather, 'clear');
});

test('storm pressure is additive for exposed fires and outside-light movement', () => {
  const rainLight = fresh(); rainLight.time = W.CYCLE * 1.7; rainLight.weatherOverride = 'rain';
  const stormLight = fresh(); stormLight.time = W.CYCLE * 2.7;
  assert.ok(W.lightRadius(stormLight.buildings[0], stormLight) < W.lightRadius(rainLight.buildings[0], rainLight));
  rainLight.buildings[0].hood = true; stormLight.buildings[0].hood = true;
  assert.equal(W.lightRadius(stormLight.buildings[0], stormLight), W.lightRadius(rainLight.buildings[0], rainLight));

  const rainFuel = fresh(); rainFuel.time = W.CYCLE * 1.7; rainFuel.weatherOverride = 'rain'; rainFuel.buildings[0].fuel = W.TUNE.fuel.capacity;
  const stormFuel = fresh(); stormFuel.time = W.CYCLE * 2.7; stormFuel.buildings[0].fuel = W.TUNE.fuel.capacity;
  W.step(rainFuel, 1); W.step(stormFuel, 1);
  assert.ok(stormFuel.buildings[0].fuel < rainFuel.buildings[0].fuel);
  rainFuel.buildings[0].fuel = W.TUNE.fuel.capacity; stormFuel.buildings[0].fuel = W.TUNE.fuel.capacity;
  rainFuel.buildings[0].hood = true; stormFuel.buildings[0].hood = true;
  W.step(rainFuel, 1); W.step(stormFuel, 1);
  assert.equal(stormFuel.buildings[0].fuel, rainFuel.buildings[0].fuel);

  const move = (time, weatherOverride, x, y) => {
    const s = fresh(); s.time = time; s.weatherOverride = weatherOverride; s.player.x = x; s.player.y = y;
    const before = s.player.x; W.step(s, .1, { x: 1 }); return s.player.x - before;
  };
  assert.ok(move(W.CYCLE * 2.7, null, 300, 0) < move(W.CYCLE * 1.7, 'rain', 300, 0));
  assert.equal(move(W.CYCLE * 2.7, null, 0, 0), move(W.CYCLE * 1.7, 'rain', 0, 0));
});
test('the gather still shows clear daylight gathering with one distant shellback', () => {
  const s = W.stageShot('gather', 7);
  assert.equal(W.daynight(s).label, 'DAYLIGHT'); assert.equal(W.daynight(s).night, false); assert.equal(s.weatherOverride, 'clear');
  assert.ok(s.player.attack > 0); assert.ok(s.gathered > 0);
  assert.ok(s.resources.some(r => r.flash > 0));
  assert.equal(s.creatures.length, 1); assert.equal(s.creatures[0].kind, 'shellback');
  assert.equal(s.message, 'Gathered driftwood. Tonight’s shelter starts with one branch.');
  assert.ok(s.buildings[0].fuel > 0);
});

test('depleted berries stay empty for 90 seconds before regrowing', () => {
  const s = fresh(), r = W.makeResource('berry', s.player.x, s.player.y);
  s.resources = [r]; r.left = 1; s.spawnTimer = Infinity;
  W.gather(s); assert.equal(r.left, 0);
  W.step(s, 89.9); assert.equal(r.left, 0);
  W.step(s, .11); assert.equal(r.left, 2);
});

test('an unfed keeper starves even inside a safe, lit camp', () => {
  const s = fresh(); s.player.hunger = 0;
  for (let i = 0; i < 50 * 60 && s.mode === 'play'; i++) W.step(s, 1 / 60);
  assert.equal(s.mode, 'dead'); assert.equal(s.player.hp, 0);
});

test('a full foraging, crafting and defensive run survives three nights', () => {
  const s = fresh(), dt = 1 / 30;
  const plan = createKeeperPilot(W, () => s);
  const refuels = [0, 0, 0];
  for (let tick = 0; tick < 16000 && s.mode === 'play'; tick++) {
    const input = plan();
    for (const key of input.press) {
      if (key === '3' || key === '4') { W.chooseRecipe(s, Number(key) - 1); W.build(s, s.player.x, s.player.y); }
      if (key === 'f') { W.fuel(s); if (W.daynight(s).night) refuels[s.nights]++; }
      if (key === 'c') W.cook(s);
      if (key === 'q') W.eat(s);
    }
    W.step(s, dt, input);
  }
  assert.equal(s.mode, 'won', JSON.stringify({ hp: s.player.hp, hunger: s.player.hunger, time: s.time, inventory: s.inventory, gathered: s.gathered, kills: s.kills }));
  assert.ok(s.gathered > 30); assert.ok(s.built >= 2); assert.ok(s.kills > 0);
  assert.ok(refuels.every(n => n > 0), 'Each night must need a refuel');
});

test('walls reject feet and enforce 60px spacing; the closest legal wall leaves all eight exits free', () => {
  for (const [wx, wy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const s = fresh(); s.player.x = 400; s.player.y = 0; s.inventory = { wood: 3, stone: 1, berry: 0, meal: 0 };
      W.chooseRecipe(s, 1);
      assert.equal(W.placementCheck(s, 400, 0), false);
      assert.equal(W.placementCheck(s, 400 + wx * 34, wy * 34), false);
      assert.equal(W.build(s, 400 + wx * 34.001, wy * 34.001), true);
      const x = s.player.x, y = s.player.y;
      W.step(s, 1 / 60, { x: dx, y: dy });
      assert.ok(dx ? (s.player.x - x) * dx > 0 : s.player.x === x);
      assert.ok(dy ? (s.player.y - y) * dy > 0 : s.player.y === y);
    }
  }
  const s = fresh(); s.player.x = 400; s.player.y = 0; s.inventory.wood = 9; s.inventory.stone = 3;
  W.chooseRecipe(s, 1); assert.equal(W.build(s, 450, 0), true);
  W.chooseRecipe(s, 1); assert.equal(W.placementCheck(s, 509.999, 0), false); assert.equal(W.placementCheck(s, 510, 0), true);
});

test('the tightest legal five-wall ring still lets the keeper walk out', () => {
  const radius = Math.max(W.TUNE.build.wallPlayerClearance, W.TUNE.build.wallSpacing / (2 * Math.sin(Math.PI / 5))) + .001;
  let maxDisplacement = 0;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const s = fresh(); s.player.x = 400; s.player.y = 0; s.resources = []; s.buildings = [];
    s.inventory.wood = 15; s.inventory.stone = 5;
    const origin = { x: s.player.x, y: s.player.y };
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      W.chooseRecipe(s, 1);
      assert.equal(W.build(s, origin.x + Math.cos(angle) * radius, origin.y + Math.sin(angle) * radius), true);
    }
    for (let tick = 0; tick < 180; tick++) W.step(s, 1 / 60, { x, y });
    maxDisplacement = Math.max(maxDisplacement, W.distance(s.player, origin));
  }
  assert.ok(maxDisplacement > 250, 'The keeper is trapped: maximum displacement ' + maxDisplacement.toFixed(1) + 'px');
});

test('fuel adds exactly 22, caps at 52, and cannot cover an entire clear hooded night', () => {
  const s = fresh(), fire = s.buildings[0];
  W.fuel(s); assert.equal(fire.fuel, 52); assert.equal(s.inventory.wood, 1);
  s.player.y = 45; fire.fuel = 5; s.inventory.wood = 2;
  W.fuel(s); assert.equal(fire.fuel, 27); assert.equal(s.inventory.wood, 1); assert.equal(s.texts.at(-1).text, '+22 FIRE');
  fire.fuel = 40; W.fuel(s); assert.equal(fire.fuel, 52);
  fire.hood = true; s.weatherOverride = 'clear'; s.time = W.CYCLE * .6;
  W.step(s, 1); assert.ok(Math.abs(fire.fuel - 51.15) < 1e-8);
  assert.ok(W.TUNE.fuel.capacity / W.TUNE.fuel.nightBurn < (1 + W.TUNE.day.dawn - W.TUNE.day.night) * W.CYCLE);
});

test('all buildings start without a pulse; only successful refuels trigger and reset its decay', () => {
  const s = fresh(), beacon = s.buildings[0];
  assert.equal(beacon.pulse, 0);
  s.player.x = 400; s.player.y = 0; s.inventory.wood = 20; s.inventory.stone = 8;
  W.chooseRecipe(s, 0); assert.equal(W.build(s, 460, 0), true);
  W.chooseRecipe(s, 1); assert.equal(W.build(s, 400, 80), true);
  assert.ok(s.buildings.every(b => b.pulse === 0));
  const hearth = s.buildings.find(b => b.kind === 'fire');
  W.fuel(s); assert.equal(hearth.pulse, 1); assert.equal(beacon.pulse, 0);
  W.step(s, .25); assert.ok(Math.abs(hearth.pulse - .7) < 1e-8);
  hearth.fuel = 10; W.fuel(s); assert.equal(hearth.pulse, 1);
  W.step(s, 1); assert.equal(hearth.pulse, 0);
  hearth.fuel = W.TUNE.fuel.capacity; W.fuel(s); assert.equal(hearth.pulse, 0);
  hearth.fuel = 10; s.inventory.wood = 0; W.fuel(s); assert.equal(hearth.pulse, 0);
  s.player.x = 0; s.player.y = 45; s.inventory.wood = 2; W.fuel(s); assert.equal(beacon.pulse, 1);
});

test('fog shrinks even a hooded beacon to 85%; rain shrinks exposed light to 80%', () => {
  const s = fresh(), f = s.buildings[0]; s.weatherOverride = 'clear'; const clear = W.lightRadius(f, s);
  f.hood = true; s.weatherOverride = 'fog'; assert.ok(Math.abs(W.lightRadius(f, s) - clear * .85) < 1e-8);
  f.hood = false; s.weatherOverride = 'rain'; assert.ok(Math.abs(W.lightRadius(f, s) - clear * .8) < 1e-8);
});

test('moths enter the last 12px of light, then recoil', () => {
  const s = fresh(); s.time = W.CYCLE * .7; s.weatherOverride = 'clear';
  const f = s.buildings[0], radius = W.lightRadius(f, s);
  s.player.x = radius + 50; s.player.y = f.y;
  const probe = W.spawnCreature(s, 'moth', radius - 6, f.y), inner = W.spawnCreature(s, 'moth', radius - 18, f.y);
  const x1 = probe.x, x2 = inner.x;
  W.updateCreatures(s, .02); assert.ok(probe.x > x1); assert.ok(inner.x > x2);
  // The outer moth advanced toward the keeper; put the keeper inside to distinguish recoil.
  s.player.x = 0; const x3 = probe.x; W.updateCreatures(s, .02); assert.ok(probe.x < x3);
});

test('spawn curves keep day 1–2 values and step up in the third-night storm', () => {
  [1, 2].forEach((day, i) => {
    const s = fresh(); s.time = W.CYCLE * (day - 1 + .7); s.spawnTimer = 0;
    s.rng = () => [.68, .59, .50][i]; W.updateCreatures(s, .01);
    assert.ok(Math.abs(s.spawnTimer - [6, 4.6][i]) < 1e-8); assert.equal(s.creatures[0].kind, 'moth');
    s.creatures = []; s.spawnTimer = 0; s.rng = () => [.70, .61, .52][i]; W.updateCreatures(s, .01);
    assert.equal(s.creatures[0].kind, 'shellback');
  });
  const normal = fresh(); normal.time = W.CYCLE * 2.7; normal.weatherOverride = 'clear'; normal.spawnTimer = 0; normal.rng = () => .47;
  W.updateCreatures(normal, .01);
  assert.ok(Math.abs(normal.spawnTimer - 3.2) < 1e-8); assert.equal(normal.creatures[0].kind, 'moth');
  const storm = fresh(); storm.time = W.CYCLE * 2.7; storm.spawnTimer = 0; storm.rng = () => .47;
  W.updateCreatures(storm, .01);
  assert.ok(Math.abs(storm.spawnTimer - 3.2 * W.TUNE.storm.spawnIntervalScale) < 1e-8);
  assert.equal(storm.creatures[0].kind, 'shellback'); assert.ok(W.TUNE.storm.creatureLimit > W.TUNE.spawn.limit);
});

test('storm shifts the floored moth threshold to 43% on day 3 and 42% after midnight', () => {
  for (const [time, threshold] of [[2.7, .43], [3.03, .42]]) {
    for (const [roll, kind] of [[threshold - .000001, 'moth'], [threshold + .000001, 'shellback']]) {
      const s = fresh(); s.time = W.CYCLE * time; s.spawnTimer = 0; s.rng = () => roll;
      assert.equal(W.daynight(s).storm, true);
      W.updateCreatures(s, 0); assert.equal(s.creatures[0].kind, kind, 'Storm threshold at cycle ' + time + ', roll ' + roll);
    }
  }
});

test('night transition announces a centered 2.5-second banner exactly once', () => {
  const s = fresh(); s.time = W.CYCLE * W.TUNE.day.night - .01;
  W.step(s, .02); assert.equal(s.nightBanner, 'NIGHT 1 — THE ISLAND HUNGERS'); assert.equal(s.nightBannerTimer, 2.5);
  W.notify(s, 'A pickup must not erase the night banner.'); W.step(s, .5);
  assert.equal(s.nightBannerTimer, 2); W.step(s, 2.01); assert.equal(s.nightBannerTimer, 0);
  const storm = fresh(); storm.time = W.CYCLE * (2 + W.TUNE.day.night) - .01;
  W.step(storm, .02); assert.equal(storm.nightBanner, 'NIGHT 3 — THE STORM BESIEGES THE LIGHT');
});

test('overlapping creatures separate gently and deterministically', () => {
  const run = () => {
    const s = fresh(); s.time = W.CYCLE * .7; s.weatherOverride = 'clear'; s.spawnTimer = Infinity;
    const a = W.spawnCreature(s, 'shellback', 200, 10), b = W.spawnCreature(s, 'shellback', 201, 10.5);
    for (let i = 0; i < 12; i++) W.updateCreatures(s, 1 / 30);
    return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, dist: W.distance(a, b) };
  };
  const first = run(), second = run();
  assert.ok(first.dist > 20);
  assert.deepEqual(first, second);
  const s = fresh(); s.time = W.CYCLE * .7; s.weatherOverride = 'clear'; s.spawnTimer = Infinity;
  const stunned = W.spawnCreature(s, 'shellback', 200, 10), peer = W.spawnCreature(s, 'shellback', 201, 10);
  stunned.stun = .5; W.updateCreatures(s, .1);
  assert.equal(stunned.x, 200); assert.equal(stunned.y, 10); assert.ok(W.distance(stunned, peer) > 1);
});
