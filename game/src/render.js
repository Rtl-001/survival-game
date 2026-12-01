(() => {
  const drawables = [], lightGradients = new Map(), sortByY = (a, b) => a.y - b.y;
  let vignette, playerGlow, lanternGlow;
  function queueDrawable(ref, kind, index) {
    const entry = drawables[index] || (drawables[index] = {});
    entry.x = ref.x; entry.y = ref.y; entry.kind = kind; entry.ref = ref;
  }
  WW.screenToWorld = (s, x, y) => ({ x: x - 324 + s.camera.x, y: y - 242 + s.camera.y });
  WW.worldToScreen = (s, x, y) => ({ x: x + 324 - s.camera.x, y: y + 242 - s.camera.y });
  WW.render = function render(c, s) {
    const d = WW.daynight(s), t = s.time;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 768, 480);
    c.save();
    const shake = s.shake > 0 ? Math.sin(t * 80) * 3 : 0;
    c.translate(324 - s.camera.x + shake, 242 - s.camera.y);
    if (s.zoom) {
      c.translate(s.zoomFocus.x, s.zoomFocus.y); c.scale(s.zoom, s.zoom); c.translate(-s.zoomFocus.x, -s.zoomFocus.y);
    }
    WW.drawTerrain(c, s);
    let count = 0;
    for (const o of s.resources) queueDrawable(o, 'resource', count++);
    for (const o of s.buildings) queueDrawable(o, 'building', count++);
    for (const o of s.creatures) queueDrawable(o, 'creature', count++);
    queueDrawable(s.player, 'keeper', count++); drawables.length = count;
    drawables.sort(sortByY);
    for (const o of drawables) {
      if (Math.abs(o.x - s.camera.x) >= 560 || Math.abs(o.y - s.camera.y) >= 430) continue;
      switch (o.kind) {
        case 'resource': WW.drawResource(c, o.ref, t); break;
        case 'building': WW.drawBuilding(c, o.ref, s); break;
        case 'creature': WW.drawCreature(c, o.ref, s); break;
        case 'keeper': WW.drawKeeper(c, s); break;
      }
    }
    c.save(); c.globalCompositeOperation = 'multiply';
    c.fillStyle = d.darkness > 0 ? `rgba(40,48,79,${d.darkness * .78})` : '#f0e8c61c';
    c.fillRect(s.camera.x - 500, s.camera.y - 350, 1100, 850); c.restore();
    for (const b of s.buildings) {
      if (b.pulse > 0) {
        const ring = 24 + (1 - b.pulse) * 95;
        c.save(); c.globalAlpha = b.pulse * .55;
        WW.ellipse(c, b.x, b.y, ring, ring * .55, null, WW.GOLD, 2); c.restore();
      }
      const radius = WW.lightRadius(b, s);
      if (!radius) continue;
      const pulse = WW.firePulse(b, s);
      c.save(); c.translate(b.x, b.y - 13); c.globalCompositeOperation = 'screen';
      // Scale the cached glow so breathing never changes gameplay light or cache keys.
      c.scale(pulse, pulse);
      const roundedRadius = Math.round(radius);
      let g = lightGradients.get(roundedRadius);
      if (!g) {
        g = c.createRadialGradient(0, 0, 3, 0, 0, roundedRadius);
        g.addColorStop(0, '#ffb84f78'); g.addColorStop(.25, '#f4ab4855'); g.addColorStop(.7, '#d7a74c22'); g.addColorStop(1, '#d7a74c00');
        lightGradients.set(roundedRadius, g);
        if (lightGradients.size > 64) lightGradients.clear();
      }
      c.fillStyle = g; c.fillRect(-radius, -radius, radius * 2, radius * 2);
      c.restore();
      c.save(); c.setLineDash([2, 8]); WW.ellipse(c, b.x, b.y, radius, radius * .73, null, '#d8bf7728', 1); c.restore();
      for (let i = 0; i < 7; i++) {
        const rise = (t * (8 + i) + i * 11) % 67;
        WW.ellipse(c, b.x + Math.sin(t * 2 + i) * (3 + i), b.y - 22 - rise, 1, 1.5, '#ffe1a899');
      }
      // The hot heart remains bright after the world's night wash.
      const tint = b.fuel < WW.TUNE.fuel.low ? .25 + .2 * Math.sin(t * 11 + b.x) : 0;
      WW.flame(c, b.x + (b.kind === 'beacon' ? 4 : 0), b.y - (b.kind === 'beacon' ? 12 : 7), (b.kind === 'beacon' ? 1 : .8) * pulse, t, tint);
    }
    if (d.darkness > .5) {
      const p = s.player;
      c.save(); c.translate(p.x, p.y - 20); c.globalCompositeOperation = 'screen';
      if (!playerGlow) {
        playerGlow = c.createRadialGradient(0, 0, 0, 0, 0, 55);
        playerGlow.addColorStop(0, '#f8cd6926'); playerGlow.addColorStop(1, '#f8cd6900');
      }
      c.fillStyle = playerGlow; c.fillRect(-55, -55, 110, 110); c.restore();
    }
    // Preserve the three approved v3 stills; live keepers always carry this light.
    if (!['cover', 'night', 'won'].includes(s.shot)) {
      const p = s.player, lantern = WW.TUNE.lantern, radius = lantern.radius;
      const pulse = 1 + s.lanternFlicker / lantern.flickerSeconds * lantern.pulse * (1 + Math.sin(t * lantern.flickerHz));
      c.save(); c.translate(p.x - 18, p.y - 15); c.scale(pulse, pulse); c.globalCompositeOperation = 'screen';
      if (!lanternGlow) {
        lanternGlow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
        lanternGlow.addColorStop(0, '#ffdf8bbb'); lanternGlow.addColorStop(.25, '#ffc66d77');
        lanternGlow.addColorStop(.65, '#f4bb4b2a'); lanternGlow.addColorStop(1, '#f4bb4b00');
      }
      c.fillStyle = lanternGlow; c.fillRect(-radius, -radius, radius * 2, radius * 2); c.restore();
    }
    if (s.placement && s.aim) {
      const a = s.aim, valid = WW.placementCheck(s, a.x, a.y);
      WW.ellipse(c, a.x, a.y, 28, 17, valid ? '#cbd59644' : '#d38e8b44', valid ? '#d3e4a1' : '#e6a6a1', 1.5);
      if (['wall', 'fire'].includes(s.placement.kind)) WW.drawBuilding(c, { kind: s.placement.kind, x: a.x, y: a.y, hp: 100, maxHp: 100, fuel: 35, pulse: 0 }, s, true);
    }
    for (const e of s.particles) { c.globalAlpha = Math.min(1, e.life * 2); c.fillStyle = e.color; c.fillRect(e.x, e.y, e.size, e.size); }
    c.globalAlpha = 1;
    for (const e of s.texts) { c.globalAlpha = Math.min(1, e.life * 3); WW.text(c, e.text, e.x, e.y, 10, e.color, 'monospace', 'center'); }
    c.globalAlpha = 1;
    const near = WW.nearest(s.resources, s.player, 80, r => r.left > 0);
    if (near && !s.placement && s.mode === 'play') {
      const label = 'E  ' + (near.kind === 'wood' ? 'GATHER WOOD' : near.kind === 'stone' ? 'CHIP FLINT' : 'PICK BERRIES');
      const y = Math.min(near.y - (near.kind === 'wood' ? 103 : 47), s.player.y - 68);
      WW.panel(c, near.x - 61, y - 12, 122, 20, '#173c37e6'); WW.text(c, label, near.x, y + 2, 9, '#f0dca5', 'monospace', 'center');
    }
    c.restore();
    if (d.weather === 'rain') {
      const storm = d.storm, count = storm ? WW.TUNE.storm.rainStreakCount : 110;
      c.save(); c.strokeStyle = '#a7c9c84a'; c.lineWidth = 1;
      for (let i = 0; i < count; i++) {
        const x = ((WW.hash(i, 71) * 900 - t * (storm ? WW.TUNE.storm.rainSpeed : 90)) % 900 + 900) % 900 - 40;
        const y = (WW.hash(i, 94) * 570 + t * (storm ? WW.TUNE.storm.rainFallSpeed : 260)) % 570 - 50;
        WW.line(c, [[x, y], [x - (storm ? WW.TUNE.storm.rainSlant : 7), y + (storm ? WW.TUNE.storm.rainLength : 17)]], '#a7c9c84a', 1);
      }
      c.restore();
    }
    if (d.weather === 'fog') {
      for (let i = 0; i < 5; i++) {
        const x = 100 + Math.sin(t * .03 + i) * 130 + i * 110, y = 140 + i % 3 * 80;
        const g = c.createRadialGradient(x, y, 10, x, y, 180); g.addColorStop(0, '#b4c8b91a'); g.addColorStop(1, '#b4c8b900'); c.fillStyle = g; c.fillRect(x - 180, y - 180, 360, 360);
      }
    }
    if (!vignette) {
      vignette = c.createRadialGradient(324, 242, 160, 324, 242, 470);
      vignette.addColorStop(0, '#0e2c3000'); vignette.addColorStop(1, '#09252b66');
    }
    c.fillStyle = vignette; c.fillRect(0, 0, 768, 480);
    WW.drawHUD(c, s);
    if (s.mode !== 'play') WW.drawOverlay(c, s);
  };
})();
