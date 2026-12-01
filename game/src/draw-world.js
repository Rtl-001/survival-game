(() => {
  WW.poly = (c, points, fill, stroke = WW.INK, width = 2) => {
    c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  };
  WW.ellipse = (c, x, y, rx, ry, fill, stroke = null, width = 1) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  };
  WW.line = (c, points, color, width = 1) => {
    c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = color; c.lineWidth = width; c.stroke();
  };
  const terrainCache = new Map();
  function drawStaticTerrain(c, seed) {
    const e = WW.ellipse, line = WW.line;
    for (let i = 0; i < 90; i++) {
      const x = (WW.hash(i, seed) - .5) * 2100, y = (WW.hash(i, 29) - .5) * 1500;
      line(c, [[x, y], [x + 12, y - 2], [x + 24, y]], '#42716c', 1);
    }
    e(c, 0, 9, 902, 608, '#699283', '#183c40', 4);
    e(c, 0, 0, 884, 592, '#b6b58a');
    e(c, 0, -5, 864, 575, '#638c73');
    e(c, 0, -12, 848, 559, '#527e68');
    // A winding tidal inlet makes the island legible even close to the beacon.
    c.beginPath(); c.moveTo(-900, 310); c.bezierCurveTo(-470, 340, -420, 110, -280, 95);
    c.bezierCurveTo(-170, 85, -130, 155, -242, 177); c.bezierCurveTo(-390, 197, -320, 440, -770, 520);
    c.closePath(); c.fillStyle = '#9cae83'; c.fill(); c.lineWidth = 13; c.strokeStyle = '#73937a'; c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#b1ba8b'; c.stroke();
    c.beginPath(); c.moveTo(-910, 327); c.bezierCurveTo(-450, 350, -394, 124, -278, 111);
    c.bezierCurveTo(-214, 102, -179, 151, -258, 161); c.bezierCurveTo(-414, 180, -330, 443, -790, 510); c.closePath();
    c.fillStyle = '#315f5c'; c.fill();
    for (let i = 0; i < 35; i++) {
      const x = -450 + WW.hash(i, 8) * 240, y = 122 + WW.hash(i, 6) * 180;
      line(c, [[x, y], [x + 9, y - 1]], '#7aab95', 1);
    }
    for (let i = 0; i < 900; i++) {
      const x = (WW.hash(i, seed + 9) - .5) * 1690, y = (WW.hash(i, 811) - .5) * 1100;
      if (!WW.onLand(x, y, 45) || x < -190 && x > -520 && y > 94 && y < 310) continue;
      const n = WW.hash(i, 5);
      if (n > .88) { e(c, x, y, 15 + n * 9, 6, '#618971'); continue; }
      line(c, [[x - 3, y], [x - 5, y - 6], [x, y], [x + 3, y - 8]], n > .5 ? '#84a17b' : '#396a5b', 1.1);
      if (n < .1) { e(c, x, y - 7, 2, 2, '#d6bd7e'); e(c, x + 4, y - 4, 1.3, 1.3, '#e8c887'); }
    }
    // Worn radial stepping stones lead to the keeper's shell.
    for (let i = 0; i < 9; i++) e(c, 22 + Math.sin(i * .7) * 9, 44 + i * 24, 13, 5, i % 2 ? '#85997d' : '#93a084', '#426c5c');
    e(c, 0, -2, 92, 49, '#687e60');
    e(c, 0, -2, 79, 42, null, '#9b9b71', 1.4);
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      e(c, Math.cos(a) * 78, Math.sin(a) * 41 - 2, 5, 3, '#a5ac88', '#456a59');
    }
    for (let i = 0; i < 7; i++) {
      const x = -185 + i * 47, y = -170 + Math.sin(i * 2) * 24;
      e(c, x, y, 4, 2, '#2a5e54'); e(c, x - 1, y - 3, 3, 3, '#83c2b5', '#254b4b');
      line(c, [[x + 2, y - 2], [x + 6, y - 6]], '#b1d5b7');
    }
  }
  WW.drawTerrain = (c, s) => {
    c.fillStyle = '#254a50'; c.fillRect(s.camera.x - 500, s.camera.y - 350, 1100, 800);
    let terrain = terrainCache.get(s.seed);
    if (!terrain) {
      terrain = document.createElement('canvas'); terrain.width = 2200; terrain.height = 1600;
      const context = terrain.getContext('2d'); context.translate(1100, 800);
      drawStaticTerrain(context, s.seed); terrainCache.set(s.seed, terrain);
    }
    c.drawImage(terrain, -1100, -800);
  };
  WW.drawResource = (c, r, time) => {
    const e = WW.ellipse, p = WW.poly, l = WW.line;
    c.save(); c.translate(r.x, r.y);
    if (r.flash > 0) c.translate(Math.sin(r.flash * 50) * 3, 0);
    if (r.kind === 'wood') {
      e(c, 6, 3, r.left ? 32 : 17, 10, '#294f433d');
      if (!r.left) {
        p(c, [[-9, 0], [-9, -14], [8, -14], [11, 1]], '#a48d5b'); e(c, 0, -14, 9, 4, '#ddbf80', '#405c43'); l(c, [[-4, -14], [4, -14]], '#9b7c51');
      } else {
        p(c, [[-7, 0], [-5, -56], [3, -64], [7, 0], [0, 4]], '#9e8758');
        l(c, [[-1, -4], [0, -54]], '#d2b879', 2);
        for (let j = 0; j < 3; j++) {
          const y = -18 - j * 19, w = 30 - j * 6;
          p(c, [[-w, y], [-w + 8, y - 13], [-11, y - 16], [0, y - 41], [11, y - 17], [w - 5, y - 10], [w, y], [8, y - 3], [1, y + 4]], j % 2 ? '#487f69' : '#366b59', '#234c43', 1.8);
          l(c, [[-w + 8, y - 3], [-9, y - 9], [0, y - 28]], '#83a57a', 1.4);
          l(c, [[7, y - 9], [w - 9, y - 4]], '#68946e', 1.4);
        }
        e(c, 0, -80, 2, 2, '#e2be77');
      }
    } else if (r.kind === 'stone') {
      e(c, 0, 2, 24, 9, '#2c504646');
      p(c, [[-23, 0], [-20, -18], [-6, -30], [11, -26], [24, -7], [16, 3], [-6, 6]], r.left ? '#a0b5a1' : '#698d7d');
      p(c, [[-20, -18], [-6, -30], [-4, -10], [-23, 0]], '#c5c7a3', null);
      p(c, [[-4, -10], [-6, -30], [11, -26], [24, -7], [9, -5]], '#829e90', null);
      l(c, [[-4, -10], [9, -5], [16, 3]], '#476f65', 1.5);
      l(c, [[1, -23], [6, -17], [3, -12]], '#e3dbac', 1.8);
      if (r.left) { p(c, [[-10, -8], [-5, -15], [0, -8], [-5, -2]], '#c5e3c2', '#58887a', 1); }
    } else {
      e(c, 0, 2, 25, 8, '#294f434f');
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4, x = Math.cos(a) * 14, y = Math.sin(a) * 5 - 10;
        l(c, [[0, 0], [x, y - 7]], '#204d45', 2);
        e(c, x, y, 11, 7, i % 2 ? '#568b70' : '#709d74', '#2c5a4e', 1.5);
        if (r.left) { e(c, x + 2, y - 4, 4.5, 5.5, '#d68a9a', '#5b5057', 1.3); e(c, x + 1, y - 6, 1, 1.5, '#ffe0b6'); }
      }
    }
    if (r.flash > 0) { c.globalAlpha = r.flash * 2; e(c, 0, -18, 26, 25, '#ffedc1'); }
    c.restore();
  };
})();
