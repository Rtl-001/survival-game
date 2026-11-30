/* Real Chromium checks over its native protocol; no npm dependencies.
 * CHROME_PATH=/path/to/chrome node tests/browser-check.cjs
 * Captures review images in .qa/. The manager owns final screenshots/. */
const { spawn } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync, existsSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const root = resolve(__dirname, '..'), qa = join(root, '.qa');
mkdirSync(qa, { recursive: true });
mkdirSync(join(qa, 'chrome'), { recursive: true });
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
async function main() {
  let id = 0, sessionId, buffered = '';
  const pending = new Map();
  const receive = m => {
    if (m.id) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ': ' + (m.params.exceptionDetails.exception?.description || ''));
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
  const scenes = ['cover', 'gather', 'night', 'craft'];
  for (const [i, scene] of scenes.entries()) {
    const url = `http://127.0.0.1:8098/?shot=${scene}&seed=7`;
    await navigate(url);
    const image = await evaluate('document.querySelector("canvas").toDataURL()');
    await wait(200);
    assert.equal(await evaluate('document.querySelector("canvas").toDataURL()'), image, scene + ' changed with wall-clock time');
    await navigate(url);
    assert.equal(await evaluate('document.querySelector("canvas").toDataURL()'), image, scene + ' changed after reload');
    const screenshot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    writeFileSync(join(qa, `${i + 1}-${scene}.jpg`), Buffer.from(screenshot.data, 'base64'));
    report[scene] = await evaluate('({mode:Wickwild.state.mode,structures:Wickwild.state.buildings.length,creatures:Wickwild.state.creatures.length,time:Wickwild.state.time})');
  }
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
  const oldFuel = await evaluate('Wickwild.state.buildings[0].fuel'); await key('f', 'KeyF');
  assert.ok(await evaluate('Wickwild.state.buildings[0].fuel') > oldFuel + 20, 'F did not refuel');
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
  await navigate(pathToFileURL(join(root, 'game/index.html')).href + '?shot=night&seed=7');
  assert.equal(await evaluate('Wickwild.state.shot'), 'night');
  report.fileProtocol = 'passed';
  assert.deepEqual(errors, [], 'Browser console errors'); assert.deepEqual(external, [], 'External requests');
  report.errors = errors; report.externalRequests = external;
  writeFileSync(join(qa, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  browser.kill(); server.kill(); browser.stdio[3].destroy(); browser.stdio[4].destroy(); browser.stderr.destroy(); browser.unref(); server.unref();
});
