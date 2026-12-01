/* Real Chromium checks over its native protocol; no npm dependencies.
 * CHROME_PATH=/path/to/chrome node tests/browser-check.cjs
 * Captures six review images in .qa/ and the four-image dossier selection. */
const { spawn } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, unlinkSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const createKeeperPilot = require('./keeper-pilot.cjs');
const root = resolve(__dirname, '..'), qa = join(root, '.qa');
mkdirSync(qa, { recursive: true });
mkdirSync(join(qa, 'chrome'), { recursive: true });
writeFileSync(join(qa, 'browser-result.json'), JSON.stringify({ status: 'running' }) + '\n');
const wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['serve.ts', '--port', '8098'], { cwd: root, stdio: 'ignore' });
const managed = !process.env.CHROME_PATH && existsSync('/opt/hatch/bin/hatch-chromium-sandbox');
const policy = '/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
const browser = spawn(process.env.CHROME_PATH || (managed ? '/opt/hatch/bin/hatch-chromium-sandbox' : 'chromium'), [
  '--headless', '--disable-dev-shm-usage', '--disable-gpu',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--remote-debugging-pipe', '--user-data-dir=' + join(qa, 'chrome'),
  ...(managed ? ['--hatch-sandbox-read=' + root, '--hatch-webgl-allowed-domains-file=' + policy,
    '--hatch-webgl-allowed-domains-sha256=' + createHash('sha256').update(readFileSync(policy)).digest('hex')] : []),
  'about:blank',
], { cwd: root, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let browserLog = '';
browser.stderr.on('data', data => { browserLog = (browserLog + data).slice(-5000); });
browser.stdio[3].on('error', () => {});
browser.on('exit', code => { if (code) console.error('Browser exit ' + code + ': ' + browserLog); });
const errors = [], external = [], report = {};
function jpegSize(bytes) {
  for (let i = 2; i + 9 < bytes.length; i += 2 + bytes.readUInt16BE(i + 2)) {
    if ([0xc0, 0xc1, 0xc2].includes(bytes[i + 1])) return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
  }
  throw new Error('Missing JPEG dimensions');
}
async function main() {
  let id = 0, sessionId, buffered = '';
  const pending = new Map();
  const receive = m => {
    if (m.id) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ': ' + (m.params.exceptionDetails.exception?.description || ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
    if (m.method === 'Network.requestWillBeSent') {
      const url = m.params.request.url;
      if (!/^(http:\/\/127\.0\.0\.1:8098\/|file:|data:|about:)/.test(url)) external.push(url);
    }
    if (m.method === 'Fetch.requestPaused') {
      // The managed browser has a separate network namespace. Forward only this
      // test server's loopback responses through CDP, preserving its actual bytes.
      fetch(m.params.request.url).then(async response => send('Fetch.fulfillRequest', {
        requestId: m.params.requestId, responseCode: response.status,
        responseHeaders: [...response.headers].map(([name, value]) => ({ name, value })),
        body: Buffer.from(await response.arrayBuffer()).toString('base64'),
      })).catch(error => errors.push(String(error)));
    }
  };
  browser.stdio[4].on('data', chunk => {
    buffered += chunk;
    let split;
    while ((split = buffered.indexOf('\0')) >= 0) {
      const json = buffered.slice(0, split); buffered = buffered.slice(split + 1);
      if (json) receive(JSON.parse(json));
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const key = ++id;
    const timer = setTimeout(() => { pending.delete(key); reject(new Error('CDP timeout ' + method + ': ' + browserLog)); }, 10000);
    pending.set(key, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
    browser.stdio[3].write(JSON.stringify({ id: key, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  const target = await send('Target.createTarget', { url: 'about:blank' });
  const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }); sessionId = attached.sessionId;
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const navigate = async url => {
    await send('Page.navigate', { url });
    for (let i = 0; i < 100; i++) {
      await wait(30);
      if (await evaluate('location.href === ' + JSON.stringify(url) + ' && document.documentElement?.dataset.ready === "true"')) return;
    }
    throw new Error('Page readiness timeout: ' + url);
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable'); await send('Network.enable');
  if (managed) await send('Fetch.enable', { patterns: [{ urlPattern: 'http://127.0.0.1:8098/*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: 768, height: 480, deviceScaleFactor: 1, mobile: false });
  const scenes = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  const dossierNames = ['1-cover.jpg', '2-gather.jpg', '3-night.jpg', '5-won.jpg'];
  for (const scene of scenes) {
    const url = 'http://127.0.0.1:8098/' + scene.query;
    await navigate(url);
    const image = await evaluate('document.querySelector("canvas").toDataURL()');
    const firstShot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    await wait(200);
    assert.equal(await evaluate('document.querySelector("canvas").toDataURL()'), image, scene + ' changed with wall-clock time');
    await navigate(url);
    assert.equal(await evaluate('document.querySelector("canvas").toDataURL()'), image, scene + ' changed after reload');
    const screenshot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    assert.equal(screenshot.data, firstShot.data, scene.name + ' JPEG bytes changed after reload');
    const bytes = Buffer.from(screenshot.data, 'base64');
    assert.ok(bytes.length <= 262144, scene.name + ' exceeded the screenshot cap');
    assert.deepEqual(jpegSize(bytes), { width: 768, height: 480 });
    writeFileSync(join(qa, scene.name), bytes);
    report[scene.name] = { ...await evaluate('({mode:Wickwild.state.mode,structures:Wickwild.state.buildings.length,creatures:Wickwild.state.creatures.length,time:Wickwild.state.time})'), bytes: bytes.length, width: 768, height: 480, byteStable: true };
  }
  // The protected kit accepts four images. Keep all six review captures, and
  // export cover/gather/night/win for the dossier's four distinct moments.
  for (const name of dossierNames) writeFileSync(join(root, 'screenshots', name), readFileSync(join(qa, name)));
  for (const name of readdirSync(join(root, 'screenshots'))) {
    if (/^[1-6]-(cover|gather|night|craft|won|rain)\.jpg$/.test(name) && !dossierNames.includes(name)) unlinkSync(join(root, 'screenshots', name));
  }
  report.dossierSelection = dossierNames;
  report.rendering = await evaluate(`(() => {
    const check = (value, message) => { if (!value) throw new Error(message); };
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 480;
    const c = canvas.getContext('2d'), terrainState = WW.createWorld(9842), onLand = WW.onLand;
    let landChecks = 0;
    try {
      WW.onLand = (...args) => { landChecks++; return onLand(...args); };
      WW.drawTerrain(c, terrainState); check(landChecks === 900, 'Terrain did not cache all grass');
      terrainState.camera.x += 600; WW.drawTerrain(c, terrainState);
      check(landChecks === 900, 'Terrain rebuilt when only the camera moved');
      terrainState.seed++; WW.drawTerrain(c, terrainState);
      check(landChecks === 1800, 'Terrain did not rebuild for a new seed');
      terrainState.seed--; WW.drawTerrain(c, terrainState);
      check(landChecks === 1800, 'Terrain lost its previous seed cache');
    } finally { WW.onLand = onLand; }

    const s = WW.stageShot('night', 7); s.weatherOverride = 'clear';
    for (const b of s.buildings) if ('fuel' in b) b.fuel = WW.TUNE.fuel.capacity;
    const radial = c.createRadialGradient.bind(c);
    let gradients = 0;
    c.createRadialGradient = (...args) => { gradients++; return radial(...args); };
    WW.render(c, s); gradients = 0;
    s.camera.x += 17.25; s.camera.y -= 9.5; s.player.x += 31;
    for (const b of s.buildings) { b.x += 25; b.y += 12; }
    WW.render(c, s);
    check(gradients === 0, 'Warm render allocated a light or vignette gradient');
    const cached = canvas.toDataURL(), fill = c.fillRect.bind(c);
    c.fillRect = (x, y, w, h) => {
      if (c.globalCompositeOperation === 'screen' && c.fillStyle instanceof CanvasGradient) {
        const r = w / 2, g = radial(0, 0, r === 55 ? 0 : 3, 0, 0, r);
        const stops = r === 55 ? [[0, '#f8cd6926'], [1, '#f8cd6900']] :
          [[0, '#ffb84f78'], [.25, '#f4ab4855'], [.7, '#d7a74c22'], [1, '#d7a74c00']];
        for (const [offset, color] of stops) g.addColorStop(offset, color);
        c.fillStyle = g;
      }
      fill(x, y, w, h);
    };
    WW.render(c, s);
    check(canvas.toDataURL() === cached, 'Cached gradients shifted after moving lights or camera');
    c.fillRect = fill;

    const lantern = WW.createWorld(7); lantern.mode = 'play'; lantern.time = WW.CYCLE * .62; lantern.weatherOverride = 'clear';
    WW.render(c, lantern); gradients = 0;
    lantern.player.x += 31; lantern.camera.x -= 17;
    WW.render(c, lantern); check(gradients === 0, 'Warm lantern glow allocated a gradient');
    const steadyLantern = canvas.toDataURL();
    lantern.lanternFlicker = WW.TUNE.lantern.flickerSeconds; WW.render(c, lantern);
    check(canvas.toDataURL() !== steadyLantern, 'A lantern lock did not visibly pulse the glow');
    check(lantern.lanternFlicker === WW.TUNE.lantern.flickerSeconds, 'Rendering changed the lantern timer');
    c.createRadialGradient = radial;

    const names = ['drawTerrain', 'drawResource', 'drawBuilding', 'drawCreature', 'drawKeeper', 'drawHUD'];
    const originals = Object.fromEntries(names.map(name => [name, WW[name]])), order = [];
    try {
      for (const name of names) WW[name] = (c, o) => {
        if (name !== 'drawTerrain' && name !== 'drawHUD') order.push(name + ':' + (name === 'drawKeeper' ? 'keeper' : o.id));
      };
      s.camera = { x: 0, y: 0 }; s.player.x = 0; s.player.y = 0; s.time = WW.CYCLE * .25;
      s.resources = [{x:0,y:0,left:0,id:'tie'}, {x:0,y:-1,left:0,id:'first'},
        {x:560,y:0,left:0,id:'right'}, {x:-560,y:0,left:0,id:'left'}, {x:0,y:430,left:0,id:'below'}];
      s.buildings = [{kind:'wall',x:0,y:0,hp:100,id:'wall'}]; s.creatures = [{x:0,y:0,id:'moth'}];
      const expected = 'drawResource:first,drawResource:tie,drawBuilding:wall,drawCreature:moth,drawKeeper:keeper';
      for (let i = 0; i < 2; i++) {
        order.length = 0; WW.render(c, s); check(order.join(',') === expected, 'Painter order or culling changed');
      }
      s.resources = []; s.buildings = []; s.creatures = []; s.placement = WW.RECIPES[1];
      for (const aim of [null, undefined]) {
        s.aim = aim; order.length = 0; WW.render(c, s);
        check(order.join(',') === 'drawKeeper:keeper', 'Drawable pool retained a removed entity');
      }
    } finally { Object.assign(WW, originals); }
    return {terrainCachedBySeed:true,allGrassCached:true,warmGradientAllocations:gradients,
      movingLightPixelsMatch:true,lanternGlowCached:true,lanternFlickerVisible:true,painterOrderAndCulling:true,missingAimSafe:true};
  })()`);
  report.presentation = await evaluate(`(() => {
    const check = (value, message) => { if (!value) throw new Error(message); };
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 480;
    const c = canvas.getContext('2d'), originals = {}, labels = [], panels = [], flames = [], rings = [];
    let world, hud;
    const wrap = (name, record) => {
      originals[name] = WW[name]; WW[name] = (...args) => { record(...args); return originals[name](...args); };
    };
    try {
      wrap('drawTerrain', c => { world = c.getTransform(); });
      wrap('drawHUD', c => { hud = c.getTransform(); });
      wrap('text', (c, text) => labels.push(text));
      wrap('panel', (c, x, y, w, h, fill) => panels.push({x,y,w,h,fill}));
      wrap('flame', (c, x, y, size, time, tint = 0) => flames.push({x,y,size,tint}));
      wrap('ellipse', (c, x, y, rx, ry, fill, stroke, width) => {
        if (stroke === WW.GOLD && width === 2) rings.push({x,y,rx,alpha:c.globalAlpha});
      });
      const cover = WW.stageShot('cover', 7); WW.render(c, cover);
      check(Math.abs(world.a - 1.4) < 1e-6 && Math.abs(world.d - 1.4) < 1e-6 && Math.abs(world.e - 286) < 1e-5 && Math.abs(world.f - 208) < 1e-5, 'Cover focal zoom is wrong');
      check(hud.a === 1 && hud.d === 1 && hud.e === 0 && hud.f === 0, 'HUD inherited the world zoom');
      check(panels.length === 3 && labels.includes('BEACON') && labels.includes(cover.message), 'Cover needs status, notification and beacon only');
      check(!labels.some(text => /FIELDCRAFT|SATCHEL|RAW|ROAST|WASD|KEEP THE BEACON/.test(text)), 'Cover retained full HUD content');
      const expected = 1 + .07 * Math.sin(cover.time * 2.4) * (.4 + .6 * .8);
      check(Math.abs(WW.firePulse(cover.buildings[0], cover) - expected) < 1e-12, 'Fuel-weighted breathing changed');
      check(flames.some(f => f.x === 4 && f.y === -14 && Math.abs(f.size - expected) < 1e-12), 'Beacon flame did not breathe');

      labels.length = 0; panels.length = 0; flames.length = 0;
      const night = WW.stageShot('night', 7); night.weatherOverride = 'clear';
      for (const b of night.buildings) if ('fuel' in b) b.fuel = WW.TUNE.fuel.low - 1;
      night.buildings[0].pulse = .5; WW.render(c, night);
      check(labels.includes('FIELDCRAFT') && labels.includes('SATCHEL'), 'Other scenes lost the full HUD');
      for (const b of night.buildings.filter(b => 'fuel' in b)) {
        const tint = .25 + .2 * Math.sin(night.time * 11 + b.x);
        const size = (b.kind === 'beacon' ? 1 : .8) * WW.firePulse(b, night);
        check(flames.some(f => Math.abs(f.tint - tint) < 1e-12 && Math.abs(f.size - size) < 1e-12), 'A fuelled building lost breathing or its red alarm');
      }
      check(rings.some(r => r.rx === 71.5 && Math.abs(r.alpha - .275) < 1e-7), 'Refuel ring radius or opacity changed');

      panels.length = 0; c.clearRect(0, 0, 768, 480);
      WW.drawOverlay(c, WW.stageShot('won', 7));
      const panel = panels[0];
      check(panel.w === 430 && panel.y + panel.h / 2 === 248 && panel.y + panel.h < 334 && panel.fill === '#203d3cd9', 'Victory panel geometry or opacity changed');
      check(c.getImageData(0, 0, 1, 1).data[3] === 0, 'Victory overlay obscured the surrounding dawn');
      return {worldOnlyZoom:true,minimalCoverHUD:true,fullNightHUD:true,breathingAndLowFuelAlarm:true,refuelRing:true,transparentVictory:true};
    } finally { Object.assign(WW, originals); }
  })()`);
  await navigate('http://127.0.0.1:8098/');
  assert.equal(await evaluate('Wickwild.state.mode'), 'title');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
  assert.equal(await evaluate('Wickwild.state.mode'), 'play');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA' });
  await wait(600);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA' });
  const x = await evaluate('Wickwild.state.player.x'); assert.ok(x < -30, 'WASD failed to move');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'e', code: 'KeyE' });
  await wait(750);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE' });
  assert.ok(await evaluate('Wickwild.state.gathered > 0'), 'E failed to gather');
  const live = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  writeFileSync(join(qa, 'live-first-pass.jpg'), Buffer.from(live.data, 'base64'));
  report.keyboard = { movedToX: x, gathered: await evaluate('Wickwild.state.gathered') };
  const key = async (key, code = key) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code });
  };
  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  await evaluate(`(() => {
    const s = Wickwild.state, r = s.resources.find(r => r.kind === 'stone' && r.x === 108);
    for (let i = 0; i < 180 && WW.distance(s.player, r) > 50; i++) WW.step(s, 1/60, {x:r.x-s.player.x,y:r.y-s.player.y});
  })()`);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'e', code: 'KeyE' }); await wait(800);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE' });
  assert.ok(await evaluate('Wickwild.state.inventory.stone >= 2'), 'Flint could not be gathered');
  await click(690, 190);
  assert.equal(await evaluate('Wickwild.state.placement?.kind'), 'wall');
  const place = await evaluate(`(() => {
    const s = Wickwild.state;
    for (const [x,y] of [[75,24],[70,-30],[85,5],[0,95]]) {
      const p = {x:s.player.x+x,y:s.player.y+y};
      if (WW.placementCheck(s,p.x,p.y)) return WW.worldToScreen(s,p.x,p.y);
    }
  })()`);
  assert.ok(place, 'No nearby legal building position'); await click(place.x, place.y);
  assert.equal(await evaluate('Wickwild.state.built'), 1, 'Mouse placement failed');
  await evaluate(`(() => {
    const s = Wickwild.state, destination = {x:40,y:40};
    for (let i = 0; i < 180 && WW.distance(s.player,destination) > 10; i++) WW.step(s,1/60,{x:destination.x-s.player.x,y:destination.y-s.player.y});
  })()`);
  await evaluate('Wickwild.state.buildings[0].fuel = 10');
  const oldFuel = await evaluate('Wickwild.state.buildings[0].fuel'); await key('f', 'KeyF');
  const capacity = await evaluate('WW.TUNE.fuel.capacity');
  assert.ok(Math.abs(await evaluate('Wickwild.state.buildings[0].fuel') - Math.min(capacity, oldFuel + 22)) < .3, 'F did not refuel');
  await key('c', 'KeyC'); assert.equal(await evaluate('Wickwild.state.inventory.meal'), 1, 'C did not cook');
  await key('q', 'KeyQ'); assert.equal(await evaluate('Wickwild.state.inventory.meal'), 0, 'Q did not eat');
  await key('p', 'KeyP'); const pausedTime = await evaluate('Wickwild.state.time'); await wait(180);
  assert.equal(await evaluate('Wickwild.state.time'), pausedTime, 'Pause leaked simulation time');
  await key('p', 'KeyP'); await key('h', 'KeyH'); assert.equal(await evaluate('Wickwild.state.mode'), 'help');
  await key('Escape', 'Escape'); assert.equal(await evaluate('Wickwild.state.mode'), 'play');
  await evaluate('WW.damage(Wickwild.state, 100)');
  await key('Escape', 'Escape'); assert.equal(await evaluate('Wickwild.state.mode'), 'dead', 'Escape must not revive a dead keeper');
  await key('Enter', 'Enter'); assert.equal(await evaluate('Wickwild.state.mode'), 'play');
  assert.equal(await evaluate('Wickwild.state.player.hp'), 100);
  report.mouseAndActions = 'craft/place, fuel, cook, eat, pause, help, death and restart passed';
  report.wallRegression = await evaluate(`(() => {
    const s = Wickwild.state; s.player.x = 400; s.player.y = 0; s.resources = []; s.buildings = [];
    s.inventory.wood = 3; s.inventory.stone = 1; WW.chooseRecipe(s, 1);
    if (WW.placementCheck(s,434,0) || !WW.build(s,434.001,0)) throw new Error('Wall clearance regression');
    for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      s.player.x = 400; s.player.y = 0; WW.step(s,1/60,{x,y});
      if (x && (s.player.x-400)*x <= 0 || y && s.player.y*y <= 0) throw new Error('Wall trapped a movement direction');
    }
    return {wallDistance:34.001,directionsPassed:8};
  })()`);
  await navigate(pathToFileURL(join(root, 'game/index.html')).href + '?shot=night&seed=7');
  assert.equal(await evaluate('Wickwild.state.shot'), 'night');
  report.fileProtocol = 'passed';

  // Only the test clock is accelerated. The production RAF loop, fixed physics,
  // keyboard/mouse handlers, resource costs and outcomes all run unchanged.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `{
    const nativeFrame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => nativeFrame(now => callback(now * 4));
  }` });
  await navigate('http://127.0.0.1:8098/'); await key('Enter', 'Enter');
  await evaluate(`(() => {
    const plan = (${createKeeperPilot.toString()})(WW, () => Wickwild.state);
    const held = new Set(), canvas = document.querySelector('canvas');
    const keyEvent = (type,key) => window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
    window.__keeperRun = {refuels:[0,0,0],checkpoints:[],startedAt:performance.now()};
    const timer = setInterval(() => {
      const s = Wickwild.state, run = window.__keeperRun;
      if (s.mode !== 'play') {
        for (const key of held) keyEvent('keyup',key);
        clearInterval(timer); run.finished = true; return;
      }
      const input = plan(), wanted = new Set();
      if (input.x > 6) wanted.add('d'); else if (input.x < -6) wanted.add('a');
      if (input.y > 6) wanted.add('s'); else if (input.y < -6) wanted.add('w');
      if (input.gather) wanted.add('e'); if (input.attack) wanted.add(' ');
      for (const key of held) if (!wanted.has(key)) { keyEvent('keyup',key); held.delete(key); }
      for (const key of wanted) if (!held.has(key)) { keyEvent('keydown',key); held.add(key); }
      const point = WW.worldToScreen(s,input.aim.x,input.aim.y), rect = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.left+point.x*rect.width/768,clientY:rect.top+point.y*rect.height/480,bubbles:true}));
      for (const key of input.press) {
        const wood = s.inventory.wood;
        keyEvent('keydown',key); keyEvent('keyup',key);
        if (key === 'f' && s.inventory.wood < wood && WW.daynight(s).night) run.refuels[s.nights]++;
      }
      if (run.checkpoints.length < s.nights) run.checkpoints.push({night:s.nights,hp:s.player.hp,hunger:s.player.hunger,kills:s.kills,wood:s.inventory.wood});
    }, 50);
  })()`);
  let full;
  for (let i = 0; i < 180; i++) {
    await wait(1000);
    full = await evaluate(`({mode:Wickwild.state.mode,elapsed:Wickwild.state.elapsed,nights:Wickwild.state.nights,hp:Wickwild.state.player.hp,hunger:Wickwild.state.player.hunger,gathered:Wickwild.state.gathered,built:Wickwild.state.built,kills:Wickwild.state.kills,score:WW.score(Wickwild.state),refuels:window.__keeperRun.refuels,checkpoints:window.__keeperRun.checkpoints})`);
    writeFileSync(join(qa, 'full-run-progress.json'), JSON.stringify(full, null, 2) + '\n');
    if (i % 10 === 0) console.log('Full browser run: ' + JSON.stringify(full));
    if (full.mode !== 'play') break;
  }
  assert.equal(full.mode, 'won', 'Controls-only browser run did not survive: ' + JSON.stringify(full));
  assert.equal(full.nights, 3); assert.ok(full.elapsed > 381); assert.ok(full.gathered > 30); assert.ok(full.built >= 2); assert.ok(full.kills > 0);
  assert.ok(full.refuels.every(n => n > 0), 'Browser run skipped a nightly refuel');
  report.fullRun = { ...full, clockScale: 4, controlsOnly: true };
  const victory = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  writeFileSync(join(qa, 'full-run-won.jpg'), Buffer.from(victory.data, 'base64'));
  assert.deepEqual(errors, [], 'Browser console errors'); assert.deepEqual(external, [], 'External requests');
  report.errors = errors; report.externalRequests = external;
  writeFileSync(join(qa, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  writeFileSync(join(qa, 'browser-result.json'), JSON.stringify({exitCode:process.exitCode || 0,errors,external}) + '\n');
  browser.kill(); server.kill(); browser.stdio[3].destroy(); browser.stdio[4].destroy(); browser.stderr.destroy(); browser.unref(); server.unref();
});
