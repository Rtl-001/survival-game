(() => {
  WW.firePulse = (b, s) => 1 + .07 * Math.sin(s.time * 2.4 + b.x * .13) * (.4 + .6 * b.fuel / WW.TUNE.fuel.capacity);
  WW.flame = (c, x, y, size, t, tint = 0) => {
    const sway = Math.sin(t * 7) * 2;
    const outline = [[-10, 0], [-14, -13], [-5, -24], [-3 + sway, -41], [6, -28], [5, -18], [11, -25], [14, -10], [8, 1]];
    c.save(); c.translate(x, y); c.scale(size, size);
    WW.poly(c, outline, '#f3a04d', '#8f6a44', 1);
    WW.poly(c, [[-6, -2], [-7, -12], [1 + sway, -28], [3, -13], [8, -8], [5, 1]], '#ffe8a0', null);
    WW.ellipse(c, 0, -3, 4, 4, '#fff1bd');
    if (tint > 0) { c.globalAlpha *= tint; WW.poly(c, outline, '#ef493d'); }
    c.restore();
  };
  WW.drawBuilding = (c, b, s, ghost = false) => {
    const e = WW.ellipse, p = WW.poly, l = WW.line;
    c.save(); c.translate(b.x, b.y);
    if (ghost) c.globalAlpha = .65;
    if (b.hp <= 0) { e(c, 0, 0, 22, 8, '#3d5346'); l(c, [[-18, -5], [12, 3], [18, -10]], '#9c926c', 4); c.restore(); return; }
    e(c, 4, 4, b.kind === 'beacon' ? 50 : 30, 13, '#153c3d55');
    if (b.kind === 'wall') {
      l(c, [[-28, -10], [28, -10]], '#3c5142', 8);
      for (let i = 0; i < 5; i++) {
        const x = -25 + i * 12;
        p(c, [[x - 4, 1], [x - 5, -27], [x, -38 - i % 2 * 5], [x + 5, -28], [x + 4, 0]], '#b29c6b');
        l(c, [[x, -29], [x + 1, -4]], '#e1c388', 1);
      }
      l(c, [[-32, -16], [31, -16]], '#4a6251', 4);
      l(c, [[-30, -19], [-13, -10], [5, -19], [21, -10], [30, -18]], '#89a875', 2);
    } else {
      e(c, 0, -1, b.kind === 'beacon' ? 42 : 26, b.kind === 'beacon' ? 19 : 12, '#a6a57e', '#254841', 2);
      if (b.kind === 'beacon') {
        p(c, [[-32, -5], [-42, -23], [-38, -49], [-26, -67], [-4, -80], [19, -75], [36, -57], [39, -33], [29, -10], [8, 2]], '#d5c391', '#3b5549', 3);
        p(c, [[-32, -5], [-38, -29], [-29, -51], [-11, -64], [8, -62], [25, -47], [29, -26], [18, -6]], '#9f9c73', null);
        for (let i = 0; i < 7; i++) {
          c.beginPath(); c.moveTo(-25 + i * 8, -4); c.bezierCurveTo(-55 + i * 11, -40, -23 + i * 9, -78, 3 + i * 3, -76 + i);
          c.strokeStyle = i % 2 ? '#ede0b0' : '#b1ae83'; c.lineWidth = 2; c.stroke();
        }
        e(c, 4, -27, 22, 25, '#263e38', '#d6c69b', 3);
        e(c, 5, -21, 16, 17, '#754e37');
        if (b.fuel > 0) WW.flame(c, 4, -12, WW.firePulse(b, s), s.time);
        l(c, [[-22, -4], [29, -3]], '#655f44', 3);
        p(c, [[-8, -74], [-1, -88], [3, -79], [12, -85], [10, -72]], '#91aa7b');
      } else {
        for (let i = 0; i < 7; i++) { const a = i * .898; e(c, Math.cos(a) * 22, Math.sin(a) * 8 - 4, 6, 4, '#aeb294', '#35534a'); }
        l(c, [[-14, -3], [12, -12]], '#ab8050', 5); l(c, [[-13, -12], [13, -4]], '#b28a58', 5);
        if (b.fuel > 0) WW.flame(c, 0, -7, .8 * WW.firePulse(b, s), s.time);
      }
      if (b.hood) {
        l(c, [[-41, 2], [-41, -86]], '#7b7955', 4); l(c, [[42, 2], [42, -86]], '#7b7955', 4);
        p(c, [[-50, -82], [-16, -104], [12, -109], [52, -83], [27, -79], [4, -85], [-22, -77]], '#527c61');
        l(c, [[-38, -83], [9, -103], [36, -84]], '#a3b583', 1.8);
      }
      if (b.kind === 'beacon') {
        const fuel = WW.clamp(b.fuel / WW.TUNE.fuel.capacity, 0, 1), start = -Math.PI / 2;
        c.save(); c.lineWidth = 2.5;
        c.beginPath(); c.ellipse(0, -40, 46, 48, 0, start, start + Math.PI * 2);
        c.strokeStyle = '#e9b96333'; c.stroke();
        // World time keeps the low-fuel blink reproducible in screenshot scenes.
        if (b.fuel < WW.TUNE.fuel.low && Math.floor(s.time * WW.TUNE.ui.fuelBlinkHz * 2) % 2) c.globalAlpha *= .18;
        c.beginPath(); c.ellipse(0, -40, 46, 48, 0, start, start + Math.PI * 2 * fuel);
        c.strokeStyle = WW.GOLD; c.stroke();
        e(c, Math.cos(start + Math.PI * 2 * fuel) * 46, -40 + Math.sin(start + Math.PI * 2 * fuel) * 48, 2.5, 2.5, WW.GOLD);
        c.restore();
      }
    }
    if (b.hp < b.maxHp) { c.fillStyle = '#233d38'; c.fillRect(-20, 9, 40, 3); c.fillStyle = '#d7af78'; c.fillRect(-20, 9, 40 * b.hp / b.maxHp, 3); }
    c.restore();
  };
  WW.drawKeeper = (c, s) => {
    const p = s.player, e = WW.ellipse, poly = WW.poly, l = WW.line;
    const scale = s.actorScale?.keeper ?? 1;
    c.save(); c.translate(p.x, p.y); c.scale(scale, scale);
    e(c, 1, 2, 15, 6, '#153b3c70');
    const moving = Math.hypot(p.x - s.camera.x, p.y - s.camera.y) > 9;
    const bob = moving ? Math.sin(s.time * 13) * 1.5 : Math.sin(s.time * 2) * .5;
    c.translate(0, bob);
    if (p.invulnerable > 0 && Math.floor(s.time * 14) % 2) c.globalAlpha = .5;
    l(c, [[-5, -9], [-7, 0]], '#233e3c', 6); l(c, [[5, -9], [8, 0]], '#233e3c', 6);
    poly(c, [[-9, -28], [5, -30], [14, -11], [3, -5], [-13, -10]], '#dbd6ae', '#263f3c', 2);
    poly(c, [[-9, -25], [-14, -12], [-3, -15], [2, -7], [0, -26]], '#99b7a3', null);
    l(c, [[-10, -12], [10, -10]], '#e4c781', 3);
    e(c, -1, -34, 11, 12, '#c18a57', '#263f3c', 2);
    poly(c, [[-14, -37], [-10, -48], [-1, -53], [11, -45], [13, -34], [1, -39]], '#d19b50');
    l(c, [[-13, -37], [12, -35]], '#f3cd80', 3);
    e(c, 3, -33, 1.3, 1.7, '#152e32');
    poly(c, [[-8, -26], [6, -27], [4, -21], [-7, -20], [-17, -23], [-22, -31]], '#c97562', '#5f5044', 1.3);
    const a = p.face + (p.attack > 0 ? -1 + p.attack * 8 : .4);
    c.save(); c.translate(6, -21); c.rotate(a);
    l(c, [[0, 0], [19, 0]], '#a77f50', 4);
    if (p.tool) poly(c, [[13, -3], [17, -13], [26, -8], [24, 4], [17, 3]], '#bbcec0');
    else l(c, [[17, 0], [26, -3]], '#e9c47f', 3);
    c.restore();
    l(c, [[-10, -23], [-17, -18]], '#d4c59d', 4);
    poly(c, [[-23, -20], [-13, -20], [-12, -9], [-24, -9]], '#e3b85b', '#354b40', 1.5);
    e(c, -18, -15, 2, 3, '#fff0b4');
    if (p.attack > 0) {
      c.beginPath(); c.arc(0, -14, 42, p.face - 1.1, p.face + 1.1); c.strokeStyle = '#ffebbc'; c.lineWidth = 4; c.stroke();
      c.beginPath(); c.arc(0, -14, 49, p.face - .7, p.face + .6); c.strokeStyle = '#f1d39b80'; c.lineWidth = 1.5; c.stroke();
    }
    c.restore();
  };
  WW.drawCreature = (c, o, s) => {
    const e = WW.ellipse, p = WW.poly, l = WW.line;
    const scale = s.actorScale?.creature ?? 1;
    c.save(); c.translate(o.x, o.y); c.scale(scale, scale); e(c, 0, 3, 22, 7, '#112f3c55');
    if (o.kind === 'shellback' && o.attack > 0) c.rotate(o.face - Math.PI / 2);
    if (o.hit > 0) c.globalAlpha = .65;
    if (o.kind === 'moth') {
      if (o.lured) {
        c.rotate(Math.atan2(s.player.y - 15 - o.y, s.player.x - 18 - o.x) + Math.PI / 2);
        l(c, [[-13, 22], [-13, 39]], '#e6dcc67a', 2);
        l(c, [[13, 17], [13, 31]], '#e6dcc67a', 1.5);
      }
      const flap = Math.sin(s.time * 8 + o.phase) * 4;
      p(c, [[-3, -13], [-20, -43 + flap], [-34, -28], [-26, -5], [-9, -8], [0, -3]], '#847b9b', '#2a3549', 2);
      p(c, [[3, -13], [19, -43 - flap], [34, -28], [26, -5], [9, -8], [0, -3]], '#9e91b0', '#2a3549', 2);
      l(c, [[-5, -13], [-23, -28], [-26, -18]], '#cab9c1', 1.3); l(c, [[6, -13], [23, -28], [26, -18]], '#e1c6c8', 1.3);
      e(c, -22, -20, 4, 5, '#b8a4b6', '#d4bdc1', 1); e(c, 22, -20, 4, 5, '#b8a4b6', '#e2c5c8', 1);
      e(c, -22, -20, 1.5, 2, '#47455f'); e(c, 22, -20, 1.5, 2, '#47455f');
      e(c, 0, -13, 7, 13, '#35414f', '#253342', 2);
      p(c, [[-9, -24], [-5, -35], [0, -30], [5, -35], [9, -24], [0, -16]], '#ded5be', '#454752', 1.3);
      e(c, -3, -25, 2, 2.7, '#e8a584'); e(c, 3, -25, 2, 2.7, '#e8a584');
      l(c, [[-4, -6], [-11, 2], [-16, 1]], '#b6a6b9', 1.5); l(c, [[4, -6], [11, 2], [16, 1]], '#b6a6b9', 1.5);
    } else {
      for (let i = 0; i < 3; i++) {
        const y = -4 - i * 6, walk = Math.sin(s.time * 5 + i) * 3;
        l(c, [[-12, y], [-24, y + walk], [-28, y + 8]], '#b08372', 3);
        l(c, [[12, y], [24, y - walk], [28, y + 8]], '#b08372', 3);
      }
      p(c, [[-20, -9], [-22, -23], [-13, -34], [4, -37], [20, -25], [23, -11], [11, -3], [-9, -3]], '#bd8070', '#394448', 2);
      p(c, [[-20, -23], [-13, -34], [4, -37], [1, -17]], '#dbab86', null);
      l(c, [[1, -17], [4, -34], [15, -25]], '#ecc69a', 2); l(c, [[1, -17], [19, -12]], '#915d60', 2);
      l(c, [[-10, -18], [-13, -24], [-6, -29], [1, -25], [-2, -19], [-6, -21]], '#8d6262', 1.4);
      e(c, 0, -6, 10, 7, '#4a424a', '#333b43'); e(c, -5, -7, 2, 2, '#ffd29b'); e(c, 5, -7, 2, 2, '#ffd29b');
    }
    if (o.hit > 0) { c.fillStyle = '#f2c49b'; c.fillRect(-15, -49, 30 * Math.max(0, o.hp) / (o.kind === 'moth' ? 42 : 85), 3); }
    c.restore();
  };
})();
