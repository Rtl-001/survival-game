(() => {
  WW.spawnCreature = (s, kind, x, y) => {
    const c = { kind, x, y, hp: kind === 'moth' ? 42 : 85, phase: s.rng() * 7, hit: 0, cooldown: 0, stun: 0 };
    s.creatures.push(c); return c;
  };
  WW.attack = s => {
    const p = s.player;
    if (p.cooldown > 0) return;
    p.cooldown = p.tool ? .37 : .5; p.attack = .23;
    WW.sound('hit', s.muted);
    for (const c of s.creatures) {
      const angle = Math.atan2(c.y - p.y, c.x - p.x);
      if (WW.distance(c, p) < (p.tool ? 96 : 80) && Math.cos(angle - p.face) > -.25) {
        c.hp -= p.tool ? 42 : 25; c.hit = .18; c.stun = .5;
        c.x += Math.cos(angle) * 24; c.y += Math.sin(angle) * 24;
        WW.burst(s, c.x, c.y, c.kind === 'moth' ? '#bfb6de' : '#ed8e72');
        if (c.hp <= 0) {
          s.kills++; s.inventory.stone++; WW.floatText(s, c.x, c.y, '+1 FLINT', WW.GOLD);
        }
      }
    }
    s.creatures = s.creatures.filter(c => c.hp > 0);
  };
  WW.updateCreatures = (s, dt) => {
    const d = WW.daynight(s), p = s.player, t = WW.TUNE.spawn, storm = WW.TUNE.storm;
    const playerInBeaconLight = WW.inLight(s, p);
    s.lanternFlicker = Math.max(0, s.lanternFlicker - dt);
    if (d.night) {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0 && s.creatures.length < (d.storm ? storm.creatureLimit : t.limit)) {
        const a = s.rng() * Math.PI * 2;
        const normalMothThreshold = Math.max(t.mothMinimum, t.mothBase - d.day * t.mothPerDay);
        const mothThreshold = d.storm ? Math.max(storm.mothMinimum, normalMothThreshold + storm.mothThresholdShift) : normalMothThreshold;
        WW.spawnCreature(s, s.rng() < mothThreshold ? 'moth' : 'shellback', p.x + Math.cos(a) * t.radiusX, p.y + Math.sin(a) * t.radiusY);
        s.spawnTimer = Math.max(t.minimum, t.base - d.day * t.perDay) * (d.storm ? storm.spawnIntervalScale : 1);
      }
    } else s.spawnTimer = Math.min(s.spawnTimer, t.dayGrace);
    if (dt > 0 && s.creatures.length > 1) {
      const scale = Math.min(1, dt * 5), isWall = b => b.kind === 'wall' && b.hp > 0;
      const offsets = s.creatures.map(() => [0, 0]);
      for (let i = 0; i < s.creatures.length; i++) {
        const a = s.creatures[i];
        for (let j = i + 1; j < s.creatures.length; j++) {
          const b = s.creatures[j];
          const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
          if (dist < 26) {
            const nx = dist > 1e-6 ? dx / dist : 1, ny = dist > 1e-6 ? dy / dist : 0;
            const push = (26 - dist) * .5 * scale;
            if (a.stun <= 0) { offsets[i][0] -= nx * push; offsets[i][1] -= ny * push; }
            if (b.stun <= 0) { offsets[j][0] += nx * push; offsets[j][1] += ny * push; }
          }
        }
      }
      for (let i = 0; i < s.creatures.length; i++) {
        const c = s.creatures[i], [ox, oy] = offsets[i];
        if ((ox || oy) && !WW.nearest(s.buildings, { x: c.x + ox, y: c.y + oy }, 33, isWall)) {
          c.x += ox; c.y += oy;
        }
      }
    }
    for (const c of s.creatures) {
      c.hit = Math.max(0, c.hit - dt); c.cooldown -= dt; c.stun -= dt;
      let target = p, flee = false;
      const fire = WW.nearest(s.buildings, c, 350, b => 'fuel' in b && b.hp > 0 && b.fuel > 0);
      const playerDistance = WW.distance(c, p);
      const lureRadius = WW.TUNE.lantern.lure + (c.lured ? WW.TUNE.lantern.release : 0);
      const lured = d.night && !playerInBeaconLight && playerDistance < lureRadius &&
        (c.kind === 'moth' || playerDistance < WW.distance(c, fire || p));
      if (c.kind === 'moth') {
        if (lured) { target = p; flee = false; }
        else if (!d.night || fire && WW.distance(c, fire) < WW.lightRadius(fire, s) - WW.TUNE.light.mothInset) { target = fire || p; flee = true; }
      } else if (fire && !lured) target = fire;
      if (lured && !c.lured) {
        s.lanternFlicker = WW.TUNE.lantern.flickerSeconds;
        WW.burst(s, p.x - 18, p.y - 1, '#eee4ca', WW.TUNE.lantern.particles);
      }
      if (lured && c.kind === 'moth' && s.lanternNoticeNight !== (d.day - (d.phase <= WW.TUNE.day.dawn ? 1 : 0)) && s.messageTimer <= 0) {
        const night = d.day - (d.phase <= WW.TUNE.day.dawn ? 1 : 0);
        s.lanternNoticeNight = night;
        WW.notify(s, 'The moths found your lamp — gather fast, or fall back to the fire.');
      }
      c.lured = lured;
      const angle = Math.atan2(target.y - c.y, target.x - c.x) + Math.sin(s.time * 2 + c.phase) * .12;
      const speed = (c.kind === 'moth' ? 51 + d.day * 3 : 32 + d.day * 2) * (flee ? -1 : 1);
      if (c.stun <= 0) {
        const nx = c.x + Math.cos(angle) * speed * dt, ny = c.y + Math.sin(angle) * speed * dt;
        const wall = WW.nearest(s.buildings, { x: nx, y: ny }, 33, b => b.kind === 'wall' && b.hp > 0);
        if (wall) {
          if (c.cooldown <= 0) { wall.hp -= c.kind === 'shellback' ? 17 : 7; c.cooldown = .85; WW.burst(s, wall.x, wall.y, '#b0a578', 4); }
        } else { c.x = nx; c.y = ny; }
      }
      if (!flee && WW.distance(c, p) < 27 && c.cooldown <= 0) {
        WW.damage(s, c.kind === 'moth' ? 10 : 17); c.cooldown = 1.1;
      } else if (target !== p && !flee && WW.distance(c, target) < 35 && c.cooldown <= 0) {
        target.hp -= 12; target.fuel = Math.max(0, target.fuel - 4); c.cooldown = 1;
        WW.burst(s, target.x, target.y, '#ffbe71', 4);
      }
    }
    s.creatures = s.creatures.filter(c => WW.distance(c, p) < 650);
  };
})();
