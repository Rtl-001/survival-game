/* Fixed seeded checkpoints: no animation clock, browser timestamp or random global. */
(() => {
  WW.stageShot = function stageShot(name, seed) {
    const s = WW.createWorld(seed);
    s.mode = 'play'; s.muted = true;
    s.shot = ['cover', 'gather', 'night', 'craft', 'won', 'rain'].includes(name) ? name : 'cover';
    s.inventory = { wood: 16, stone: 11, berry: 7, meal: 3 };
    s.player.x = 32; s.player.y = 80; s.player.face = -.4;
    s.camera = { x: 10, y: 20 };
    s.time = WW.CYCLE * .565; s.player.hp = 87; s.player.hunger = 68;
    s.buildings[0].fuel = WW.TUNE.fuel.capacity * .71;
    // Keep a worked clearing around this saved camp, with forage at its edges.
    s.resources = s.resources.filter(r => !(r.x > -70 && r.x < 278 && r.y > -100 && r.y < 162));
    s.resources.push(WW.makeResource('stone', -83, 129, 9), WW.makeResource('berry', -171, -28, 10));
    // Stage structures through the same recipes used by live play.
    WW.chooseRecipe(s, 1); WW.build(s, 128, 45);
    s.particles = []; s.texts = [];
    const burst = (x, y, color, count) => {
      const first = s.particles.length;
      WW.burst(s, x, y, color, count);
      for (let i = first; i < s.particles.length; i++) {
        const e = s.particles[i]; e.x += e.vx * .12; e.y += e.vy * .12; e.life -= .12;
      }
    };
    if (s.shot === 'cover') {
      s.time = WW.CYCLE * .548; s.buildings[0].fuel = WW.TUNE.fuel.capacity * .8;
      s.zoom = 1.4; s.zoomFocus = { x: 70, y: 35 }; s.buildings[0].y = -2;
      s.actorScale = { keeper: 1.35, creature: 1.3 };
      WW.spawnCreature(s, 'moth', 168, 88); WW.spawnCreature(s, 'shellback', 200, 2);
      WW.spawnCreature(s, 'moth', 258, 124);
      WW.notify(s, 'Dusk is here. Burn the wood — or build one more wall?');
    } else if (s.shot === 'gather') {
      s.time = WW.CYCLE * .62; s.weatherOverride = 'clear';
      s.player.x = -218; s.player.y = 64; s.player.tool = true; s.camera = { x: -125, y: 40 };
      s.resources = s.resources.filter(r => WW.distance(r, s.player) > 115);
      s.resources.push(WW.makeResource('wood', -264, 58, 12), WW.makeResource('berry', -178, 152, 8));
      WW.gather(s); s.player.attack = .19;
      burst(-264, 37, '#d2b879', 10);
      WW.spawnCreature(s, 'shellback', -330, -30);
      WW.spawnCreature(s, 'moth', -195, -37); WW.spawnCreature(s, 'moth', -139, 49);
      WW.spawnCreature(s, 'moth', -170, 99);
      s.messageTimer = 0;
      WW.updateCreatures(s, 0);
      for (const e of s.particles.filter(e => e.color === '#eee4ca')) {
        e.x += e.vx * .12; e.y += e.vy * .12; e.life -= .12;
      }
    } else if (s.shot === 'night') {
      s.time = WW.CYCLE * (2 + .735); s.nights = 2; s.player.hp = 64; s.player.hunger = 53;
      s.player.tool = true; s.player.x = 41; s.player.y = 73; s.player.face = -.02; s.player.attack = .14;
      s.camera = { x: 21, y: 21 }; s.buildings[0].hood = false;
      s.inventory.wood += 6; s.inventory.stone += 3;
      WW.chooseRecipe(s, 0); WW.build(s, -108, 58);
      s.buildings[0].fuel = WW.TUNE.fuel.capacity * .58;
      WW.spawnCreature(s, 'moth', 160, -32); WW.spawnCreature(s, 'moth', -158, 9);
      WW.spawnCreature(s, 'moth', 214, -78);
      WW.spawnCreature(s, 'shellback', 170, 91); WW.spawnCreature(s, 'shellback', 254, 13);
      WW.spawnCreature(s, 'shellback', -35, 100); WW.spawnCreature(s, 'shellback', 80, 105);
      const striker = WW.spawnCreature(s, 'shellback', 99, 52);
      striker.face = Math.atan2(45 - striker.y, 128 - striker.x); striker.attack = .14; striker.cooldown = .85;
      WW.spawnCreature(s, 'shellback', 150, 28); WW.spawnCreature(s, 'shellback', 130, 95);
      WW.spawnCreature(s, 'shellback', 26, 82); WW.spawnCreature(s, 'shellback', -65, 72);
      WW.burst(s, 145, 85, '#efbe8b', 12); s.texts = [];
      burst(116, 48, '#ffc46b', 12);
      WW.notify(s, 'STORM SIEGE — HOLD THE LIGHT.');
    } else if (s.shot === 'craft') {
      s.time = WW.CYCLE * .45; s.weatherOverride = 'fog';
      s.player.x = -44; s.player.y = 62; s.player.face = .2;
      s.camera = { x: 0, y: 18 }; s.buildings[0].hood = true;
      WW.chooseRecipe(s, 1); s.aim = { x: 81, y: 77 };
      WW.spawnCreature(s, 'shellback', 244, 8);
    } else if (s.shot === 'won') {
      s.time = (3 + WW.TUNE.day.dawn) * WW.CYCLE - .01;
      s.nights = 2; s.gathered = 108; s.built = 7; s.kills = 23;
      s.player.tool = true; s.player.hp = 72; s.player.hunger = 54;
      s.buildings[0].hood = true; s.buildings[0].fuel = WW.TUNE.fuel.capacity * .65;
      WW.step(s, .02);
    } else if (s.shot === 'rain') {
      s.time = WW.CYCLE * .765; s.weatherOverride = 'rain';
      s.player.x = 51; s.player.y = 29; s.player.face = -2.6;
      s.camera = { x: 4, y: 8 }; s.buildings[0].hood = false; s.buildings[0].fuel = 0;
      WW.fuel(s);
      WW.spawnCreature(s, 'moth', 125, 66); WW.spawnCreature(s, 'shellback', 218, -18);
      WW.notify(s, 'RAIN • Exposed light ×' + WW.TUNE.light.rain.toFixed(2) + '. One wood restores ' + WW.TUNE.fuel.perWood + ' fire.');
    }
    return s;
  };
})();
