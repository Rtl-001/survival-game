(() => {
  WW.damage = (s, amount) => {
    const p = s.player;
    if (p.invulnerable > 0) return;
    p.hp = Math.max(0, p.hp - amount); p.invulnerable = .65; s.shake = .2;
    WW.burst(s, p.x, p.y, '#e48779', 12); WW.sound('hurt', s.muted);
    if (!p.hp) { s.mode = 'dead'; WW.notify(s, 'The wick remembers every keeper.'); }
  };
  WW.gather = s => {
    if (s.gatherCooldown > 0) return;
    const r = WW.nearest(s.resources, s.player, 80, o => o.left > 0);
    if (!r) {
      const wall = WW.nearest(s.buildings, s.player, 70, b => b.kind === 'wall' && b.hp > 0 && b.hp < b.maxHp);
      if (wall && s.inventory.wood) { wall.hp = Math.min(wall.maxHp, wall.hp + 40); s.inventory.wood--; s.gatherCooldown = .6; WW.floatText(s, wall.x, wall.y, '+40 REPAIRED'); return; }
      return;
    }
    s.gatherCooldown = s.player.tool ? .3 : .5;
    const amount = r.kind === 'berry' ? 2 : s.player.tool ? 3 : 2;
    s.inventory[r.kind] += amount; s.gathered += amount; r.left--; r.flash = .25;
    if (!r.left) r.regrow = r.kind === 'berry' ? 90 : 130;
    s.player.face = Math.atan2(r.y - s.player.y, r.x - s.player.x); s.player.attack = .2;
    WW.burst(s, r.x, r.y, r.kind === 'wood' ? '#cbb77b' : r.kind === 'berry' ? '#df8fa8' : '#b5cebf', 12);
    WW.floatText(s, r.x, r.y, '+' + amount + ' ' + (r.kind === 'berry' ? 'BERRIES' : r.kind === 'stone' ? 'FLINT' : 'WOOD'));
    WW.sound('gather', s.muted);
  };
  WW.step = function survivalStep(s, dt, input = {}) {
    if (s.mode !== 'play') return;
    const before = WW.daynight(s), p = s.player, food = WW.TUNE.food;
    s.time += dt; s.elapsed += dt;
    p.cooldown = Math.max(0, p.cooldown - dt); p.attack = Math.max(0, p.attack - dt); p.invulnerable = Math.max(0, p.invulnerable - dt);
    s.gatherCooldown = Math.max(0, s.gatherCooldown - dt); s.messageTimer -= dt; s.nightBannerTimer = Math.max(0, s.nightBannerTimer - dt); s.shake = Math.max(0, s.shake - dt);
    const d = WW.daynight(s);
    if (before.label !== 'NIGHT' && d.label === 'NIGHT') {
      WW.notify(s, d.storm ? 'NIGHT 3 — THE STORM BESIEGES THE LIGHT' : 'NIGHT ' + d.day + ' — THE ISLAND HUNGERS', WW.TUNE.ui.nightBannerSeconds, true);
    }
    if (d.phase > WW.TUNE.day.dawn && d.day - 1 > s.nights) {
      s.nights = d.day - 1; WW.notify(s, 'DAWN • Night ' + s.nights + ' survived. The island breathes again.'); WW.sound('dawn', s.muted);
      p.hp = Math.min(100, p.hp + food.dawnHeal);
      if (s.nights >= 3) { s.mode = 'won'; return; }
    }
    const len = Math.hypot(input.x || 0, input.y || 0) || 1;
    const speed = d.storm && !WW.inLight(s, p) ? WW.TUNE.storm.outsideLightSpeed : d.weather === 'rain' && !WW.inLight(s, p) ? 105 : 123;
    const nx = p.x + (input.x || 0) / len * speed * dt, ny = p.y + (input.y || 0) / len * speed * dt;
    if (WW.onLand(nx, ny, 25) && !s.buildings.some(b => b.kind === 'wall' && b.hp > 0 && WW.distance(b, { x: nx, y: ny }) < WW.TUNE.build.wallCollision)) { p.x = nx; p.y = ny; }
    if (input.aim) { s.aim = input.aim; p.face = Math.atan2(input.aim.y - p.y, input.aim.x - p.x); }
    if (input.gather) WW.gather(s);
    if (input.attack && !s.placement) WW.attack(s);
    p.hunger = Math.max(0, p.hunger - dt * (food.hungerDrain + (len > 1 ? food.movementDrain : 0)));
    if (!p.hunger) {
      // Starvation is continuous; combat invulnerability must not slow it down.
      p.hp = Math.max(0, p.hp - dt * food.starvation);
      if (!p.hp) { s.mode = 'dead'; WW.notify(s, 'Even a bright wick needs a fed keeper.'); }
    }
    else if (p.hunger > food.healAbove && WW.inLight(s, p)) p.hp = Math.min(100, p.hp + dt * food.healRate);
    for (const b of s.buildings) {
      b.pulse = Math.max(0, b.pulse - dt * 1.2);
      if ('fuel' in b && b.hp > 0) {
        const t = WW.TUNE.fuel, burn = d.night ? t.nightBurn : t.dayBurn;
        const rainBurn = d.weather === 'rain' && !b.hood ? t.rainBurn : 1;
        const stormBurn = d.storm && !b.hood ? WW.TUNE.storm.exposedBurnMultiplier : 1;
        b.fuel = Math.max(0, b.fuel - dt * burn * rainBurn * stormBurn);
      }
    }
    for (const r of s.resources) {
      r.flash = Math.max(0, r.flash - dt);
      if (!r.left && (r.regrow -= dt) <= 0) r.left = r.kind === 'wood' ? 3 : 2;
    }
    WW.updateCreatures(s, dt);
    for (const e of s.particles) { e.life -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 65 * dt; }
    for (const t of s.texts) { t.life -= dt; t.y -= dt * 17; }
    s.particles = s.particles.filter(e => e.life > 0); s.texts = s.texts.filter(e => e.life > 0);
    const lookX = WW.clamp((s.aim.x - p.x) * .12, -34, 34), lookY = WW.clamp((s.aim.y - p.y) * .10, -22, 22);
    s.camera.x += (p.x + lookX - s.camera.x) * Math.min(1, dt * 5);
    s.camera.y += (p.y + lookY - s.camera.y) * Math.min(1, dt * 5);
  };
})();
