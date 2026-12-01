/* Check the unchanged hand-in using final images, or temporarily use QA renders.
 * The manager's screenshot directory is restored exactly after the check. */
const { readFileSync, readdirSync, statSync, existsSync, mkdirSync, mkdtempSync, copyFileSync, unlinkSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = resolve(__dirname, '..'), qa = join(root, '.qa');
mkdirSync(qa, { recursive: true });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function manifest(directory, prefix = '') {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name), name = prefix + entry.name;
    assert.ok(!entry.isSymbolicLink(), 'No symlinks in an export');
    if (entry.isDirectory()) files.push(...manifest(path, name + '/'));
    else files.push({ name, bytes: statSync(path).size, sha256: hash(readFileSync(path)) });
  }
  return files;
}
const added = [], kit = '/home/hatch/workspace/makefun-survival-game-meta/kit/best-survival-game-20261130-2200-kit/starter';
try {
  const source = manifest(join(root, 'game'));
  const sourceBytes = source.reduce((n, file) => n + file.bytes, 0);
  assert.ok(sourceBytes < 150 * 1024);
  assert.deepEqual(JSON.parse(readFileSync(join(root, '.makefun/owner.json'), 'utf8')), { wallet: '2WetpeXKbuqoydURRju3iUEXKYhs7bbFH6k8pg7QGUgp' });
  if (existsSync(kit)) {
    for (const file of ['vendor/makefun-game.ts', 'LICENSE', 'serve.ts']) assert.equal(hash(readFileSync(join(root, file))), hash(readFileSync(join(kit, file))), file + ' must stay unchanged');
    const logic = file => readFileSync(file, 'utf8').split("import { cpSync")[1];
    assert.equal(logic(join(root, 'main.ts')), logic(join(kit, 'main.ts')), 'Dossier logic changed');
  }
  const scenes = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  assert.deepEqual(scenes.map(s => new URLSearchParams(s.query).get('shot')), ['cover', 'gather', 'night', 'craft', 'won', 'rain']);
  for (const scene of scenes) {
    assert.equal(new URLSearchParams(scene.query).get('seed'), '7');
    const capture = join(qa, scene.name);
    assert.ok(existsSync(capture), 'Missing review capture: ' + scene.name);
    assert.ok(statSync(capture).size <= 262144, 'Oversized screenshot: ' + scene.name);
  }
  if (!readdirSync(join(root, 'screenshots')).some(file => !file.startsWith('.'))) {
    for (const scene of scenes.filter(s => ['1-cover.jpg', '2-gather.jpg', '3-night.jpg', '5-won.jpg'].includes(s.name))) {
      const capture = join(qa, scene.name), destination = join(root, 'screenshots', scene.name);
      assert.ok(existsSync(capture), 'Run node tests/browser-check.cjs before exporting without manager screenshots');
      copyFileSync(capture, destination); added.push(destination);
    }
  }
  const protectedFiles = spawnSync('git', ['diff', '--exit-code', 'HEAD', '--', 'main.ts', 'vendor/', 'README.md', '.makefun/', 'LICENSE'], { cwd: root, encoding: 'utf8' });
  assert.equal(protectedFiles.status, 0, 'A protected file changed: ' + protectedFiles.stdout);
  const temporary = mkdtempSync(join(qa, 'export-'));
  const outputs = ['a', 'b'].map(name => {
    const out = join(temporary, name);
    const result = spawnSync(process.execPath, ['main.ts'], { cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return out;
  });
  assert.deepEqual(manifest(outputs[0]), manifest(outputs[1]), 'Two exports differ');
  const report = {
    sourceFiles: source.length, sourceBytes,
    exportedFiles: manifest(outputs[0]).length,
    dossierBytes: statSync(join(outputs[0], 'dossier.json')).size,
    dossierSHA256: hash(readFileSync(join(outputs[0], 'dossier.json'))),
    identicalExports: true, unchangedKitLogic: true, protectedFilesUnchanged: true,
    screenshotSource: added.length ? 'temporary real browser review renders; removed after verification' : 'manager screenshot set',
  };
  writeFileSync(join(qa, 'export-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally {
  for (const file of added) unlinkSync(file);
}
