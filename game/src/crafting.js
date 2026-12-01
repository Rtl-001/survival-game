// Wickwild craft/burn tradeoff: craft shelter and tools, or feed the beacon;
// every log either burns for light or builds a bramble wall.
(() => {
  WW.RECIPES = [
    { kind: 'fire', name: 'Hearth', cost: { wood: 4, stone: 2 }, hint: 'A second safe circle' },
    { kind: 'wall', name: 'Bramble wall', cost: { wood: 3, stone: 1 }, hint: 'Stops shellbacks' },
    { kind: 'hatchet', name: 'Flint hatchet', cost: { wood: 4, stone: 3 }, hint: 'Gather & strike twice as hard' },
    { kind: 'hood', name: 'Rain hood', cost: { wood: 6, stone: 2 }, hint: 'Shelters a nearby fire' },
  ];
  WW.canAfford = (s, recipe) => Object.entries(recipe.cost).every(([k, n]) => s.inventory[k] >= n);
  WW.chooseRecipe = (s, index) => {
    const recipe = WW.RECIPES[index];
    if (!recipe || s.mode !== 'play') return false;
    if (recipe.kind === 'hatchet' && s.player.tool) { WW.notify(s, 'Your flint hatchet is already equipped.'); return false; }
    s.placement = s.placement === recipe ? null : recipe;
    if (!WW.canAfford(s, recipe)) WW.notify(s, 'Gather more: ' + Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + '));
    return true;
  };
  WW.placementCheck = (s, x, y) => {
    if (!s.placement) return false;
    if (!WW.canAfford(s, s.placement)) return false;
    if (s.placement.kind === 'hatchet') return !s.player.tool;
    if (s.placement.kind === 'hood') return !!WW.nearest(s.buildings, s.player, 115, b => 'fuel' in b && !b.hood && b.hp > 0);
    const t = WW.TUNE.build, distance = WW.distance(s.player, { x, y });
    if (s.placement.kind === 'wall' && distance <= t.wallPlayerClearance) return false;
    return WW.onLand(x, y, 35) && distance < t.reach && !s.buildings.some(b => b.hp > 0 && WW.distance(b, { x, y }) < (b.kind === 'wall' ? t.wallSpacing : t.fireSpacing)) && !s.resources.some(r => r.left > 0 && WW.distance(r, { x, y }) < t.resourceSpacing);
  };
  WW.build = function build(s, x, y) {
    if (!WW.placementCheck(s, x, y)) { WW.notify(s, 'Need materials, open ground, or a nearby unsheltered fire.'); return false; }
    const r = s.placement;
    for (const [k, n] of Object.entries(r.cost)) s.inventory[k] -= n;
    if (r.kind === 'hatchet') s.player.tool = true;
    else if (r.kind === 'hood') WW.nearest(s.buildings, s.player, 115, b => 'fuel' in b && !b.hood && b.hp > 0).hood = true;
    else s.buildings.push({ kind: r.kind, x, y, pulse: 0, hp: r.kind === 'wall' ? 105 : 90, maxHp: r.kind === 'wall' ? 105 : 90, ...(r.kind === 'fire' ? { fuel: WW.TUNE.fuel.hearthStart, hood: false } : {}) });
    s.built++; s.placement = null;
    WW.notify(s, r.name + ' made. Make the daylight count.');
    WW.burst(s, x, y, WW.GOLD, 18); WW.sound('build', s.muted);
    return true;
  };
  WW.fuel = s => {
    const t = WW.TUNE.fuel;
    const f = WW.nearest(s.buildings, s.player, 110, b => 'fuel' in b && b.hp > 0);
    if (!f) return WW.notify(s, 'Move closer to a hearth or the shell beacon.');
    if (!s.inventory.wood) return WW.notify(s, 'A little wood would keep the dark away.');
    if (f.fuel > t.capacity * t.refuelCeiling) return WW.notify(s, 'The fire is full. Save your wood.');
    s.inventory.wood--; f.fuel = Math.min(t.capacity, f.fuel + t.perWood); f.pulse = 1;
    WW.floatText(s, f.x, f.y, '+' + t.perWood + ' FIRE', WW.GOLD); WW.burst(s, f.x, f.y, '#ffc66b'); WW.sound('fuel', s.muted);
  };
  WW.cook = s => {
    const cost = WW.TUNE.food.cookingFire;
    const f = WW.nearest(s.buildings, s.player, 110, b => 'fuel' in b && b.hp > 0 && b.fuel >= cost);
    if (!f || !s.inventory.berry) return WW.notify(s, 'Cooking needs 1 berry and ' + cost + ' fire, beside a lit hearth.');
    s.inventory.berry--; s.inventory.meal++; f.fuel -= cost;
    WW.floatText(s, s.player.x, s.player.y, '+1 GLOW ROAST', WW.GOLD); WW.sound('eat', s.muted);
  };
  WW.eat = s => {
    const kind = s.inventory.meal ? 'meal' : s.inventory.berry ? 'berry' : null;
    if (!kind) return WW.notify(s, 'Find pink glowberries in the undergrowth.');
    const t = WW.TUNE.food, food = kind === 'meal' ? t.roast : t.raw;
    if (s.player.hunger > t.fullAbove) return WW.notify(s, 'You are full. Save it for later.');
    s.inventory[kind]--; s.player.hunger = Math.min(t.maximum, s.player.hunger + food.hunger);
    s.player.hp = Math.min(100, s.player.hp + food.health);
    WW.floatText(s, s.player.x, s.player.y, '+' + food.hunger + ' HUNGER' + (kind === 'meal' ? ' / +' + food.health + ' HP' : ''), '#b6e1ae'); WW.sound('eat', s.muted);
  };
})();
