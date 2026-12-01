(() => {
  WW.text = (c, text, x, y, size = 11, color = WW.CREAM, font = 'monospace', align = 'left') => {
    c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = color; c.fillText(text, x, y);
  };
  WW.panel = (c, x, y, w, h, fill = '#17393bed') => {
    WW.poly(c, [[x + 5, y], [x + w - 5, y], [x + w, y + 5], [x + w, y + h - 5], [x + w - 5, y + h], [x + 5, y + h], [x, y + h - 5], [x, y + 5]], fill, '#809778', 1);
    c.fillStyle = '#d1b77a'; c.fillRect(x + 6, y + 5, 2, 2); c.fillRect(x + w - 8, y + h - 7, 2, 2);
  };
  WW.icon = (c, kind, x, y, scale = 1) => {
    const p = WW.poly, e = WW.ellipse, l = WW.line;
    c.save(); c.translate(x, y); c.scale(scale, scale);
    if (kind === 'wood') {
      p(c, [[-12, -2], [7, -11], [13, -4], [-7, 6]], '#b59760'); e(c, -8, 1, 4, 5, '#e0c68d', '#445d4d'); l(c, [[-1, -3], [9, -7]], '#e0c68d', 1);
    } else if (kind === 'stone') p(c, [[-11, 4], [-9, -6], [1, -12], [12, -4], [8, 6], [-2, 9]], '#b3c6b0');
    else if (kind === 'berry') { e(c, -5, 0, 6, 7, '#d78fa2', '#735c61'); e(c, 5, -3, 6, 7, '#e4a5af', '#735c61'); l(c, [[0, -7], [5, -14], [10, -13]], '#a4c38e', 2); }
    else if (kind === 'meal') { e(c, 0, 3, 14, 6, '#83a983', '#314c45'); e(c, -4, -1, 6, 6, '#d6a85f'); e(c, 5, -2, 6, 6, '#e2bc78'); l(c, [[-6, -10], [-8, -14], [-6, -18]], '#d9d4a9'); }
    else if (kind === 'hatchet') { l(c, [[-6, 9], [5, -10]], '#c7a56b', 4); p(c, [[1, -12], [8, -17], [17, -8], [11, -1], [5, -4]], '#c9d4bb'); }
    else if (kind === 'wall') { for (let i = -1; i <= 1; i++) p(c, [[i * 8 - 3, 8], [i * 8 - 3, -7], [i * 8, -14], [i * 8 + 3, -7], [i * 8 + 3, 8]], '#b9a271'); l(c, [[-13, 0], [13, 0]], '#72936e', 3); }
    else if (kind === 'hood') { l(c, [[-13, 9], [-13, -6], [13, -6], [13, 9]], '#b6a273', 2); p(c, [[-19, -5], [0, -19], [19, -5], [0, -8]], '#91b087'); }
    else if (kind === 'fire') WW.flame(c, 0, 9, .55, 1);
    c.restore();
  };
  WW.drawHUD = (c, s) => {
    const t = WW.text, panel = WW.panel, d = WW.daynight(s), p = s.player, cover = s.shot === 'cover';
    panel(c, 14, 12, 740, 61);
    t(c, 'WICKWILD', 30, 42, 27, WW.CREAM, 'Georgia');
    t(c, 'THE LAST LITTLE LIGHT', 31, 59, 8.5, '#9bb39a');
    const bar = (x, y, n, label, color) => {
      t(c, label, x, y, 9, '#ced2b3'); t(c, `${Math.ceil(n)}/100`, x + 137, y, 9, '#e8dcad', 'monospace', 'right');
      WW.poly(c, [[x, y + 5], [x + 137, y + 5], [x + 133, y + 15], [x, y + 15]], '#102e32', '#6e8670', 1);
      c.fillStyle = color; c.fillRect(x + 3, y + 8, 130 * n / 100, 4);
    };
    bar(217, 32, p.hp, 'HEALTH', '#d6907e'); bar(391, 32, p.hunger, 'HUNGER', '#d3b86c');
    t(c, p.tool ? 'FLINT HATCHET EQUIPPED' : 'KEEPER OF THE SHELL', 217, 61, 8, '#9cb89c');
    t(c, 'NIGHTS ' + s.nights + '/3', 528, 61, 8, '#cfbf8e', 'monospace', 'right');
    WW.ellipse(c, 585, 41, 18, 18, '#254e4c', '#8da98b');
    const a = d.phase * Math.PI * 2 - Math.PI / 2;
    WW.line(c, [[585, 41], [585 + Math.cos(a) * 13, 41 + Math.sin(a) * 13]], '#e3bd70', 2);
    WW.ellipse(c, 585 + Math.cos(a) * 13, 41 + Math.sin(a) * 13, 3, 3, '#edcf86');
    t(c, 'DAY ' + d.day + ' · ' + d.label, 616, 35, 10, WW.GOLD);
    t(c, d.storm ? 'STORM / LIGHT UNDER SIEGE' : d.weather === 'rain' ? 'RAIN / FIRE FADES' : d.weather === 'fog' ? 'MIST / LIGHT SHRINKS' : 'CLEAR / FORAGE', 616, 53, 8, '#a4bead');
    if (!cover) {
      t(c, '✦', 23, 94, 13, WW.GOLD);
      t(c, s.shot === 'gather' ? 'YOUR LAMP DRAWS MOTHS. GATHER FAST — OR FALL BACK.' : 'KEEP THE BEACON LIT. SURVIVE THREE NIGHTS.', 43, 92, 9, '#e5dcad');
      panel(c, 625, 91, 129, 248);
      t(c, 'FIELDCRAFT', 639, 110, 11, '#e5c888');
      WW.line(c, [[637, 119], [741, 119]], '#607b65');
      WW.RECIPES.forEach((r, i) => {
        const y = 126 + i * 49, selected = s.placement === r, ready = WW.canAfford(s, r);
        if (selected) { c.fillStyle = '#b4a06a32'; c.fillRect(631, y - 1, 117, 46); }
        t(c, String(i + 1), 637, y + 15, 12, ready ? WW.GOLD : '#7d9784');
        WW.icon(c, r.kind, 664, y + 11, .62);
        t(c, r.name, 636, y + 31, r.name.length > 12 ? 9 : 10, selected ? '#ffe3a1' : '#d9d9b8');
        t(c, Object.entries(r.cost).map(([k, n]) => `${n}${k === 'wood' ? 'w' : 'f'}`).join(' + '), 739, y + 13, 9, ready ? '#aec09a' : '#8c9d89', 'monospace', 'right');
        if (i < 3) WW.line(c, [[638, y + 42], [740, y + 42]], '#3a5b50');
      });
      t(c, 'click card / press 1–4', 689, 353, 8, '#e5d5a6', 'monospace', 'center');
    }
    if (s.placement && !cover) {
      panel(c, 19, 316, 588, 46, '#243f3cec');
      t(c, s.placement.name.toUpperCase() + '  /  ' + s.placement.hint, 32, 335, 11, WW.GOLD);
      t(c, 'CLICK to craft / place nearby     ESC or RIGHT CLICK to cancel', 32, 351, 9, '#c4ceb0');
    } else if (s.messageTimer > 0) {
      panel(c, 19, 334, 588, 28, '#203b37e6'); t(c, s.message, 32, 352, s.message.length > 75 ? 8 : 10, '#e4d9ad');
    }
    if (!cover) {
      panel(c, 16, 377, 451, 68);
      t(c, 'SATCHEL', 28, 392, 8, '#a7b797');
      ['wood', 'stone', 'berry', 'meal', 'hatchet'].forEach((kind, i) => {
        const x = 48 + i * 84;
        WW.icon(c, kind, x, 414, .82);
        t(c, kind === 'hatchet' ? p.tool ? 'YES' : '—' : String(s.inventory[kind]).padStart(2, '0'), x + 22, 419, 17, WW.CREAM, 'Georgia');
        t(c, ['WOOD', 'FLINT', 'BERRIES', 'ROAST', 'TOOL'][i], x + 6, 436, 8, '#a9b99c', 'monospace', 'center');
      });
    }
    const fire = WW.nearest(s.buildings, p, 350, b => 'fuel' in b && b.hp > 0);
    panel(c, 479, 377, 128, 68);
    WW.icon(c, 'fire', 497, 406, .7);
    t(c, fire?.kind === 'fire' ? 'HEARTH' : 'BEACON', 514, 394, 9, '#cfbf8b');
    t(c, fire ? Math.ceil(100 * fire.fuel / WW.TUNE.fuel.capacity) + '%' : 'AWAY', 514, 415, 20, WW.GOLD, 'Georgia');
    t(c, fire?.hood ? 'RAIN SHELTERED' : 'F : +' + WW.TUNE.fuel.perWood + ' / 1 WOOD', 491, 435, 8, '#b2bea0');
    if (cover) return;
    t(c, 'RAW  +' + WW.TUNE.food.raw.hunger, 689, 394, 10, '#dba2a6', 'monospace', 'center');
    t(c, 'ROAST  +' + WW.TUNE.food.roast.hunger, 689, 412, 10, WW.GOLD, 'monospace', 'center');
    t(c, 'C : 1 BERRY + ' + WW.TUNE.food.cookingFire + ' FIRE', 689, 432, 8, '#b1bea1', 'monospace', 'center');
    c.fillStyle = '#112e32f5'; c.fillRect(0, 455, 768, 25);
    t(c, 'WASD move   E gather   CLICK / SPACE strike   Q eat   F fuel   C cook', 20, 471, 9, '#b8c6ac');
    t(c, 'H help  P pause  M sound', 748, 471, 8, '#8ca995', 'monospace', 'right');
    if (s.nightBannerTimer > 0) {
      c.save(); c.globalAlpha = Math.min(1, s.nightBannerTimer * 3);
      panel(c, 80, 122, 608, 55, '#163334f2');
      t(c, s.nightBanner, 384, 157, 24, WW.GOLD, 'Georgia', 'center');
      c.restore();
    }
  };
  WW.drawOverlay = (c, s) => {
    const t = WW.text, won = s.mode === 'won';
    if (!won) { c.fillStyle = '#0c252bd9'; c.fillRect(0, 0, 768, 480); }
    WW.panel(c, won ? 169 : 143, won ? 164 : 101, won ? 430 : 482, won ? 168 : 272, won ? '#203d3cd9' : '#203d3cf5');
    t(c, s.mode === 'title' ? 'WICKWILD' : won ? 'A NEW LITTLE LIGHT' : s.mode === 'dead' ? 'THE WICK WENT QUIET' : s.mode === 'help' ? 'A KEEPER’S FIELD NOTES' : 'A MOMENT OF STILLNESS', 384, won ? 193 : 148, s.mode === 'title' ? 38 : 24, WW.CREAM, 'Georgia', 'center');
    t(c, 'THE LAST LITTLE LIGHT', 384, won ? 216 : 171, 10, WW.GOLD, 'monospace', 'center');
    const lines = s.mode === 'title' || s.mode === 'help' ? [
      'The island sleeps by day. At night, it hungers.',
      'Gather wood, flint and berries. Build before dusk.',
      'Moths fear fire. Shellbacks need a wall or a hatchet.',
      'Burn wood for safety — or save it for shelter.',
      'Cook berries for more food, at the cost of fire.',
      'Keep yourself alive through three nights.',
    ] : s.mode === 'paused' ? ['The tide can wait.', 'Press P or Escape to return to the island.'] : [
      s.mode === 'won' ? 'You carried a small warmth through a great darkness.' : 'Another keeper will find the shell still warm.',
      `${s.nights} NIGHTS  /  ${s.gathered} GATHERED  /  ${s.built} BUILT  /  ${s.kills} CREATURES`,
      'SCORE  ' + WW.score(s),
      `NIGHTS ×${WW.TUNE.score.night} + GATHERED ×${WW.TUNE.score.gathered} + BUILT ×${WW.TUNE.score.built} + KILLS ×${WW.TUNE.score.kill}`,
    ];
    lines.forEach((line, i) => t(c, line, 384, (won ? 244 : 204) + i * 21, line.startsWith('SCORE ') ? 22 : i === 3 && s.mode !== 'title' && s.mode !== 'help' ? 8 : 10, line.startsWith('SCORE ') ? WW.GOLD : '#c4cfb1', line.startsWith('SCORE ') ? 'Georgia' : 'monospace', 'center'));
    t(c, s.mode === 'title' ? '[ ENTER OR CLICK TO WAKE THE KEEPER ]' : s.mode === 'dead' || s.mode === 'won' ? '[ ENTER / R / CLICK TO BEGIN AGAIN ]' : s.mode === 'paused' ? '[ P / ESC TO RETURN ]' : '[ H / ESC TO RETURN ]', 384, won ? 324 : 354, 11, WW.GOLD, 'monospace', 'center');
  };
})();
