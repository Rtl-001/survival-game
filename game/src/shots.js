/* Fixed seeded checkpoints: no animation clock, browser timestamp or random global. */
(() => {
  WW.stageShot = function stageShot(name, seed) {
    const s = WW.createWorld(seed);
    s.mode = 'play'; s.muted = true;
    s.shot = ['cover', 'gather', 'night', 'craft'].includes(name) ? name : 'cover';
    s.inventory = { wood: 16, stone: 11, berry: 7, meal: 3 };
    s.player.x = 32; s.player.y = 80; s.player.face = -.4;
    s.camera = { x: 10, y: 20 };
    s.time = WW.CYCLE * .565; s.player.hp = 87; s.player.hunger = 68;
    s.buildings[0].fuel = 71;
    // Keep a worked clearing around this saved camp, with forage at its edges.
    s.resources = s.resources.filter(r => !(r.x > -70 && r.x < 278 && r.y > -100 && r.y < 162));
    s.resources.push(WW.makeResource('stone', -83, 129, 9), WW.makeResource('berry', -171, -28, 10));
    // Stage structures through the same recipes used by live play.
    WW.chooseRecipe(s, 1); WW.build(s, 128, 45);
    s.particles = []; s.texts = [];
    if (s.shot === 'cover') {
      WW.spawnCreature(s, 'moth', 183, 61); WW.spawnCreature(s, 'shellback', 218, -17);
      WW.spawnCreature(s, 'moth', 267, 116);
      WW.notify(s, 'Dusk is here. Burn the wood — or build one more wall?');
    } else if (s.shot === 'gather') {
      s.time = WW.CYCLE * .29; s.weatherOverride = 'clear';
      s.player.x = -101; s.player.y = 97; s.camera = { x: -110, y: 62 };
      s.resources.push(WW.makeResource('wood', -147, 91, 12), WW.makeResource('berry', -61, 135, 8));
      WW.gather(s); s.player.attack = .19;
      WW.notify(s, 'Gathered driftwood. Tonight’s shelter starts with one branch.');
    } else if (s.shot === 'night') {
      s.time = WW.CYCLE * .735; s.player.hp = 64; s.player.hunger = 53;
      s.player.tool = true; s.player.x = 41; s.player.y = 73; s.player.face = -.02; s.player.attack = .14;
      s.camera = { x: 21, y: 21 }; s.buildings[0].hood = true;
      s.inventory.wood += 6; s.inventory.stone += 3;
      WW.chooseRecipe(s, 0); WW.build(s, -108, 58);
      s.buildings[0].fuel = 58;
      WW.spawnCreature(s, 'moth', 160, -32); WW.spawnCreature(s, 'moth', -158, 9);
      WW.spawnCreature(s, 'shellback', 170, 91); WW.spawnCreature(s, 'shellback', 254, 13);
      WW.burst(s, 145, 85, '#efbe8b', 12); s.texts = [];
      WW.notify(s, 'The hood saves fuel. The bramble holds. Keep swinging.');
    } else {
      s.time = WW.CYCLE * .45; s.weatherOverride = 'fog';
      s.player.x = -44; s.player.y = 62; s.player.face = .2;
      s.camera = { x: 0, y: 18 }; s.buildings[0].hood = true;
      WW.chooseRecipe(s, 1); s.aim = { x: 81, y: 77 };
      WW.spawnCreature(s, 'shellback', 244, 8);
    }
    return s;
  };
})();
