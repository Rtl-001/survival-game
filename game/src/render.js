(() => {
  WW.screenToWorld = (s, x, y) => ({ x: x - 324 + s.camera.x, y: y - 242 + s.camera.y });
  WW.worldToScreen = (s, x, y) => ({ x: x + 324 - s.camera.x, y: y + 242 - s.camera.y });
  WW.render = function render(c, s) {
    const d = WW.daynight(s), t = s.time;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 768, 480);
    c.save();
    const shake = s.shake > 0 ? Math.sin(t * 80) * 3 : 0;
    c.translate(324 - s.camera.x + shake, 242 - s.camera.y);
    WW.drawTerrain(c, s);
    const drawables = [
      ...s.resources.map(o => ({ y: o.y, draw: () => WW.drawResource(c, o, t) })),
      ...s.buildings.map(o => ({ y: o.y, draw: () => WW.drawBuilding(c, o, s) })),
      ...s.creatures.map(o => ({ y: o.y, draw: () => WW.drawCreature(c, o, s) })),
      { y: s.player.y, draw: () => WW.drawKeeper(c, s) },
    ];
    drawables.sort((a, b) => a.y - b.y).forEach(o => { if (Math.abs(o.y - s.camera.y) < 430) o.draw(); });
    c.save(); c.globalCompositeOperation = 'multiply';
    c.fillStyle = d.darkness > 0 ? `rgba(40,48,79,${d.darkness * .78})` : '#f0e8c61c';
    c.fillRect(s.camera.x - 500, s.camera.y - 350, 1100, 850); c.restore();
    for (const b of s.buildings) {
      const radius = WW.lightRadius(b, s);
      if (!radius) continue;
      c.save(); c.globalCompositeOperation = 'screen';
      const g = c.createRadialGradient(b.x, b.y - 13, 3, b.x, b.y - 13, radius);
      g.addColorStop(0, '#ffb84f78'); g.addColorStop(.25, '#f4ab4855'); g.addColorStop(.7, '#d7a74c22'); g.addColorStop(1, '#d7a74c00');
      c.fillStyle = g; c.fillRect(b.x - radius, b.y - radius - 13, radius * 2, radius * 2);
      c.restore();
      c.save(); c.setLineDash([2, 8]); WW.ellipse(c, b.x, b.y, radius, radius * .73, null, '#d8bf7728', 1); c.restore();
      for (let i = 0; i < 7; i++) {
        const rise = (t * (8 + i) + i * 11) % 67;
        WW.ellipse(c, b.x + Math.sin(t * 2 + i) * (3 + i), b.y - 22 - rise, 1, 1.5, '#ffe1a899');
      }
      // The hot heart remains bright after the world's night wash.
      WW.flame(c, b.x + (b.kind === 'beacon' ? 4 : 0), b.y - (b.kind === 'beacon' ? 12 : 7), b.kind === 'beacon' ? 1 : .8, t);
    }
    if (d.darkness > .5) {
      const p = s.player, glow = c.createRadialGradient(p.x, p.y - 20, 0, p.x, p.y - 20, 55);
      glow.addColorStop(0, '#f8cd6926'); glow.addColorStop(1, '#f8cd6900');
      c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = glow; c.fillRect(p.x - 55, p.y - 75, 110, 110); c.restore();
    }
    if (s.placement) {
      const a = s.aim, valid = WW.placementCheck(s, a.x, a.y);
      WW.ellipse(c, a.x, a.y, 28, 17, valid ? '#cbd59644' : '#d38e8b44', valid ? '#d3e4a1' : '#e6a6a1', 1.5);
      if (['wall', 'fire'].includes(s.placement.kind)) WW.drawBuilding(c, { kind: s.placement.kind, x: a.x, y: a.y, hp: 100, maxHp: 100, fuel: 35 }, s, true);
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
      c.save(); c.strokeStyle = '#a7c9c84a'; c.lineWidth = 1;
      for (let i = 0; i < 110; i++) {
        const x = ((WW.hash(i, 71) * 900 - t * 90) % 900 + 900) % 900 - 40;
        const y = (WW.hash(i, 94) * 570 + t * 260) % 570 - 50;
        WW.line(c, [[x, y], [x - 7, y + 17]], '#a7c9c84a', 1);
      }
      c.restore();
    }
    if (d.weather === 'fog') {
      for (let i = 0; i < 5; i++) {
        const x = 100 + Math.sin(t * .03 + i) * 130 + i * 110, y = 140 + i % 3 * 80;
        const g = c.createRadialGradient(x, y, 10, x, y, 180); g.addColorStop(0, '#b4c8b91a'); g.addColorStop(1, '#b4c8b900'); c.fillStyle = g; c.fillRect(x - 180, y - 180, 360, 360);
      }
    }
    const vignette = c.createRadialGradient(345, 232, 160, 345, 232, 470);
    vignette.addColorStop(0, '#0e2c3000'); vignette.addColorStop(1, '#09252b66'); c.fillStyle = vignette; c.fillRect(0, 0, 768, 480);
    WW.drawHUD(c, s);
    if (s.mode !== 'play') WW.drawOverlay(c, s);
  };
})();
