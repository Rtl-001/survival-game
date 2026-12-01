// Controls-only play plan shared by the rules test and the real browser pilot.
module.exports = function createKeeperPilot(W, getState) {
  return function plan() {
    const s = getState(), p = s.player, d = W.daynight(s), fire = s.buildings[0];
    const press = [], nearFire = W.distance(p, fire) < 105;
    if (!p.tool && W.canAfford(s, W.RECIPES[2])) press.push('3');
    else if (nearFire && !fire.hood && W.canAfford(s, W.RECIPES[3])) press.push('4');
    if (nearFire) {
      if (fire.fuel < W.TUNE.fuel.capacity - W.TUNE.fuel.perWood && s.inventory.wood) press.push('f');
      if (p.hunger < 73 && !s.inventory.meal && s.inventory.berry && fire.fuel > W.TUNE.food.cookingFire * 2) press.push('c');
    }
    if (p.hunger < 66 && (s.inventory.meal || s.inventory.berry)) press.push('q');
    let target, gather = false;
    if (d.night || d.phase > .54) target = { x: 40, y: 12 };
    else {
      const kind = !p.tool && s.inventory.stone < 3 ? 'stone' : s.inventory.wood < 18 ? 'wood' : s.inventory.berry < 8 ? 'berry' : !fire.hood && s.inventory.stone < 2 ? 'stone' : null;
      target = kind ? W.nearest(s.resources, p, 2000, r => r.kind === kind && r.left > 0) : fire;
      gather = !!kind && !!target && W.distance(p, target) < 65;
    }
    const threat = W.nearest(s.creatures, p, 117), destination = target || fire;
    const moving = !gather && W.distance(p, destination) > 25;
    return {
      press, gather, attack: !!threat,
      x: moving ? destination.x - p.x : 0,
      y: moving ? destination.y - p.y : 0,
      aim: threat ? { x: threat.x, y: threat.y } : { x: p.x + 70, y: p.y },
    };
  };
};
