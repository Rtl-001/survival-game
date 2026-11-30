(() => {
  WW.createInput = function createInput(canvas, getState, restart) {
    const keys = new Set();
    const pointer = { x: 405, y: 260, down: false };
    const point = event => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - rect.left) * 768 / rect.width;
      pointer.y = (event.clientY - rect.top) * 480 / rect.height;
    };
    const resumeOrStart = s => {
      if (s.mode === 'dead' || s.mode === 'won') { restart(); return true; }
      if (s.mode === 'title') { s.mode = 'play'; WW.sound('dawn', s.muted); return true; }
      if (s.mode === 'help' || s.mode === 'paused') { s.mode = 'play'; return true; }
      return false;
    };
    window.addEventListener('keydown', event => {
      const k = event.key.toLowerCase(), s = getState();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) event.preventDefault();
      keys.add(k);
      if (event.repeat || s.shot) return;
      if (k === 'm') { s.muted = !s.muted; return; }
      if (k === 'enter' || k === 'r' && (s.mode === 'dead' || s.mode === 'won')) { resumeOrStart(s); return; }
      if (k === 'escape') {
        if (s.placement) s.placement = null;
        else if (s.mode === 'play') s.mode = 'paused';
        else if (s.mode === 'paused' || s.mode === 'help') s.mode = 'play';
        return;
      }
      if (k === 'h') { s.mode = s.mode === 'play' ? 'help' : s.mode === 'help' ? 'play' : s.mode; return; }
      if (k === 'p') { s.mode = s.mode === 'play' ? 'paused' : s.mode === 'paused' ? 'play' : s.mode; return; }
      if (s.mode !== 'play') return;
      if (/^[1-4]$/.test(k)) {
        WW.chooseRecipe(s, Number(k) - 1);
        if (s.placement && ['hatchet', 'hood'].includes(s.placement.kind)) WW.build(s, s.player.x, s.player.y);
      }
      if (k === 'f') WW.fuel(s);
      if (k === 'c') WW.cook(s);
      if (k === 'q') WW.eat(s);
    });
    window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      keys.clear(); pointer.down = false;
      const s = getState(); if (s.mode === 'play' && !s.shot) s.mode = 'paused';
    });
    canvas.addEventListener('pointermove', point);
    canvas.addEventListener('pointerdown', event => {
      event.preventDefault(); point(event); canvas.focus();
      const s = getState(); if (s.shot) return;
      if (event.button === 2) { s.placement = null; return; }
      if (event.button !== 0 || resumeOrStart(s)) return;
      if (pointer.x >= 625 && pointer.x <= 754 && pointer.y >= 125 && pointer.y < 322) {
        WW.chooseRecipe(s, Math.floor((pointer.y - 125) / 49));
        if (s.placement && ['hatchet', 'hood'].includes(s.placement.kind)) WW.build(s, s.player.x, s.player.y);
        return;
      }
      if (pointer.y < 99 || pointer.y > 366 || pointer.x > 620) return;
      const aim = WW.screenToWorld(s, pointer.x, pointer.y);
      s.aim = aim; s.player.face = Math.atan2(aim.y - s.player.y, aim.x - s.player.x);
      if (s.placement) WW.build(s, aim.x, aim.y);
      else { WW.attack(s); pointer.down = true; }
    });
    window.addEventListener('pointerup', () => { pointer.down = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    return {
      read(s) {
        return {
          x: Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')),
          y: Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup')),
          gather: keys.has('e'), attack: keys.has(' ') || pointer.down,
          aim: WW.screenToWorld(s, pointer.x, pointer.y),
        };
      },
    };
  };
})();
