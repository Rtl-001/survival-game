/* Standard-library simulation checks. Run: node --test tests/survival.test.cjs */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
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
test('striking kills creatures and recovers flint', () => {
  const s = fresh(); s.player.tool = true; s.player.face = 0;
  W.spawnCreature(s, 'moth', s.player.x + 35, s.player.y);
  W.attack(s); assert.equal(s.creatures.length, 0); assert.equal(s.inventory.stone, 1); assert.equal(s.kills, 1);
});
test('death, three dawns and restart states are reachable', () => {
  const s = fresh(); W.damage(s, 100); assert.equal(s.mode, 'dead');
  const live = fresh();
  for (let i = 1; i <= 3; i++) { live.time = W.CYCLE * i - .01; W.step(live, .02); }
  assert.equal(live.mode, 'won'); assert.equal(live.nights, 3);
  assert.equal(fresh().player.hp, 100);
});
test('four named screenshots are seeded repeatable states and show gameplay', () => {
  for (const name of ['cover', 'gather', 'night', 'craft']) {
    const a = W.stageShot(name, 7), b = W.stageShot(name, 7);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.equal(a.mode, 'play'); assert.ok(a.buildings.length >= 2);
    assert.ok(a.inventory.wood > 0);
  }
});

test('an unfed keeper starves even inside a safe, lit camp', () => {
  const s = fresh(); s.player.hunger = 0;
  for (let i = 0; i < 50 * 60 && s.mode === 'play'; i++) W.step(s, 1 / 60);
  assert.equal(s.mode, 'dead'); assert.equal(s.player.hp, 0);
});

test('a full foraging, crafting and defensive run survives three nights', () => {
  const s = fresh(), dt = 1 / 30;
  let target = null, finishedResource = null;
  for (let tick = 0; tick < 16000 && s.mode === 'play'; tick++) {
    const p = s.player, d = W.daynight(s), fire = s.buildings[0];
    if (s.inventory.wood >= 4 && s.inventory.stone >= 3 && !p.tool) { W.chooseRecipe(s, 2); W.build(s, p.x, p.y); }
    if (W.distance(p, fire) < 105) {
      if (s.inventory.wood >= 6 && s.inventory.stone >= 2 && !fire.hood) { W.chooseRecipe(s, 3); W.build(s, p.x, p.y); }
      if (fire.fuel < 67 && s.inventory.wood) W.fuel(s);
      if (p.hunger < 73 && !s.inventory.meal && s.inventory.berry && fire.fuel > 16) W.cook(s);
    }
    if (p.hunger < 66 && (s.inventory.meal || s.inventory.berry)) W.eat(s);
    let gather = false;
    if (d.night || d.phase > .54) target = { x: 62, y: 28 };
    else {
      const needed = !p.tool && s.inventory.stone < 3 ? 'stone' : s.inventory.wood < 18 ? 'wood' : s.inventory.berry < 8 ? 'berry' : !fire.hood && s.inventory.stone < 2 ? 'stone' : null;
      if (needed) {
        const r = W.nearest(s.resources, p, 2000, r => r.kind === needed && r.left > 0 && r !== finishedResource);
        target = r;
        if (r && W.distance(p, r) < 65) { const old = r.left; W.gather(s); gather = true; if (old && !r.left) finishedResource = r; }
      } else target = fire;
    }
    const threat = W.nearest(s.creatures, p, 117);
    const destination = target || fire;
    const distance = W.distance(p, destination);
    W.step(s, dt, {
      x: !gather && distance > 25 ? destination.x - p.x : 0,
      y: !gather && distance > 25 ? destination.y - p.y : 0,
      attack: !!threat,
      aim: threat || { x: p.x + 70, y: p.y },
    });
  }
  assert.equal(s.mode, 'won', JSON.stringify({ hp: s.player.hp, hunger: s.player.hunger, time: s.time, inventory: s.inventory, gathered: s.gathered, kills: s.kills }));
  assert.ok(s.gathered > 30); assert.ok(s.built >= 2); assert.ok(s.kills > 0);
});
