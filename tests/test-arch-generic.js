'use strict';
/* WS-ARCH2 — generic-architecture completion checks (brief §8).
 *
 * Every world/level must flow through the same code path; per-world
 * code survives only where a world genuinely has unique mechanics,
 * and then via data (theme/mechanics flags), never via a world-number
 * branch. This file pins the three per-world branches the arch wave
 * removed (PP-94) and the data-driven paths that replace them:
 *
 *  1. Crystal spikes/crabs: driven by the level theme flag
 *     (level.theme.crystal, set in the World 4 level files), NOT by
 *     `level.world === 4` — flipping the flag flips the visual.
 *  2. Fish zone ownership: the world passed by the loader, never a
 *     z-coordinate formula (the old z<=-79.5 fallback is gone).
 *  3. Registry/ordering/init/achievements/navigation: all read the
 *     generated registry + CAMPAIGN_MANIFEST (see also
 *     tests/test-pp94-repro.js for the registry generation proof).
 *
 * Run: node tests/test-arch-generic.js (wired into run-all.js as arch9
 * and into tests/run-arch.js).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseLevel } = require('../src/levelFormat');
const { buildLevel } = require('../src/levelLoader');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('ARCH2 — generic architecture: no per-world branches, data-driven paths');

const repo = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');
const loaderSrc = fs.readFileSync(path.join(repo, 'src', 'levelLoader.js'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', 'manifest.json'), 'utf8'));

/* ---- 1. No per-world numeric branches anywhere in game/loader code ---- */
check('no world-number branch in the loader or the game (level.world === N)', () => {
  assert.ok(!/level\.world\s*===\s*\d/.test(loaderSrc),
    'src/levelLoader.js still branches on a world number');
  assert.ok(!/level\.world\s*===\s*\d/.test(html),
    'app/index.html still branches on a world number');
  assert.ok(!/\bworld\s*===\s*[456]/.test(html),
    'app/index.html still has a world === 4/5/6 branch');
  for (const f of fs.readdirSync(path.join(repo, 'src')).filter((x) => x.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(repo, 'src', f), 'utf8');
    assert.ok(!/level\.world\s*===\s*\d/.test(s), 'src/' + f + ' branches on a world number');
  }
});

/* ---- 2. Crystal visuals are driven by the theme flag ---- */
function recordingBuilders() {
  const calls = [];
  function rec(name, args, ret) { calls.push({ fn: name, args: args }); return ret; }
  const decor = (type) => (x, top, z, s) => rec(type, [x, top, z, s], { type: type, x: x, top: top, z: z, scale: s });
  return {
    calls: calls,
    builders: {
      addPlatform: (x, z, w, d, top, opts) => rec('addPlatform', [x, z, w, d, top, opts], { x: x, z: z, w: w, d: d, top: top, opts: opts }),
      makeFish: (x, y, z, world) => rec('makeFish', [x, y, z, world], { x: x, y: y, z: z }),
      makeCrab: (x, z, top, range, axis, speed, opts) => rec('makeCrab', [x, z, top, range, axis, speed, opts], { x: x, z: z, top: top }),
      makeWisp: (x, z, top, range, axis, speed) => rec('makeWisp', [x, z, top, range, axis, speed], { x: x, z: z, top: top }),
      addRune: (pz, world) => rec('addRune', [pz, world], Object.assign({}, pz)),
      addSpikes: (x, z, top, opts) => rec('addSpikes', [x, z, top, opts], { x: x, z: z, top: top }),
      addPine: decor('addPine'), addMound: decor('addMound'),
      addSnowman: (x, top, z) => rec('addSnowman', [x, top, z], { type: 'snowman', x: x, top: top, z: z }),
      addCrystal: decor('addCrystal'), addArch: decor('addArch'), addLantern: decor('addLantern'),
      addWindmill: decor('addWindmill'), addShelter: decor('addShelter'), addWindsock: decor('addWindsock'),
      addFlag: decor('addFlag'), addLanternArch: decor('addLanternArch'), addNightPine: decor('addNightPine'),
      addWindZone: (hz, world) => rec('addWindZone', [hz, world], Object.assign({}, hz)),
      makeCheckpoint: (x, z, top) => rec('makeCheckpoint', [x, z, top], { x: x, z: z, top: top }),
      markCollapsing: (p) => rec('markCollapsing', [p], p),
    },
  };
}
function crystalOptsFor(file) {
  const r = parseLevel(fs.readFileSync(path.join(repo, 'src', 'levels', file), 'utf8'));
  assert.strictEqual(r.ok, true, file + ' must parse: ' + JSON.stringify(r.errors));
  const rec = recordingBuilders();
  buildLevel(r.level, rec.builders);
  return {
    level: r.level,
    spikes: rec.calls.filter((c) => c.fn === 'addSpikes').map((c) => c.args[3]),
    crabs: rec.calls.filter((c) => c.fn === 'makeCrab').map((c) => c.args[6]),
  };
}

check('World 4 levels carry the crystal theme flag in their data; other worlds do not', () => {
  for (const f of ['world4-level1.json', 'world4-level2.json', 'world4-level3.json']) {
    const d = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', f), 'utf8'));
    assert.strictEqual(d.theme.crystal, true, f + ' theme.crystal must be true');
  }
  for (const f of ['world1-level1.json', 'world2-level1.json', 'world3-level1.json',
    'world5-level1-first-gust.json', 'world5-level2-shelter-run.json', 'world5-level3-whiteout-pass.json',
    'world6-level1-first-light.json', 'world6-level2-rune-garden.json', 'world6-level3-the-long-night.json']) {
    const d = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', f), 'utf8'));
    assert.ok(!d.theme || d.theme.crystal !== true, f + ' must not carry theme.crystal');
  }
});

check('crystal flag ON (World 4) gives crystal spike/crab opts; flag OFF (World 5) gives plain opts', () => {
  const w4 = crystalOptsFor('world4-level1.json');
  assert.ok(w4.spikes.length > 0 && w4.crabs.length > 0, 'world4-level1 must have spikes and crabs to check');
  w4.spikes.forEach((o) => assert.deepStrictEqual(o, { crystal: true }, 'W4 spike opt'));
  w4.crabs.forEach((o) => assert.deepStrictEqual(o, { crystal: true }, 'W4 crab opt'));
  const w5 = crystalOptsFor('world5-level2-shelter-run.json');
  assert.ok(w5.spikes.length > 0 && w5.crabs.length > 0, 'world5-level2 must have spikes and crabs to check');
  w5.spikes.forEach((o) => assert.strictEqual(o, undefined, 'W5 spike must have no crystal opt'));
  w5.crabs.forEach((o) => assert.strictEqual(o, undefined, 'W5 crab must have no crystal opt'));
});

check('flipping the theme flag flips the visual (the flag, not the world number, decides)', () => {
  // A World 5 level with the flag forced on renders crystal.
  const w5 = parseLevel(fs.readFileSync(path.join(repo, 'src', 'levels', 'world5-level2-shelter-run.json'), 'utf8')).level;
  w5.theme.crystal = true;
  const recOn = recordingBuilders();
  buildLevel(w5, recOn.builders);
  recOn.calls.filter((c) => c.fn === 'addSpikes').forEach((c) => assert.deepStrictEqual(c.args[3], { crystal: true }, 'flagged W5 spike'));
  recOn.calls.filter((c) => c.fn === 'makeCrab').forEach((c) => assert.deepStrictEqual(c.args[6], { crystal: true }, 'flagged W5 crab'));
  // A World 4 level with the flag forced off renders plain.
  const w4 = parseLevel(fs.readFileSync(path.join(repo, 'src', 'levels', 'world4-level1.json'), 'utf8')).level;
  w4.theme.crystal = false;
  const recOff = recordingBuilders();
  buildLevel(w4, recOff.builders);
  recOff.calls.filter((c) => c.fn === 'addSpikes').forEach((c) => assert.strictEqual(c.args[3], undefined, 'unflagged W4 spike'));
  recOff.calls.filter((c) => c.fn === 'makeCrab').forEach((c) => assert.strictEqual(c.args[6], undefined, 'unflagged W4 crab'));
});

/* ---- 3. Fish zone ownership: world from the loader, never coordinates ---- */
check('no coordinate-derived fish zone (the z-threshold fallback is gone)', () => {
  assert.ok(!/z<=-79\.5\?3/.test(html), 'app/index.html still maps z<=-79.5 to zone 3');
  assert.ok(!/z<=-36\.5\?2/.test(html), 'app/index.html still maps z<=-36.5 to zone 2');
  assert.ok(/zone:world\}/.test(html), 'makeFish must tag zone from its world argument (zone:world)');
});

/* ---- 4. Registry-driven helpers, achievements, navigation (live game) ---- */
const h = loadGame();
check('world/level helpers read the generated registry (no per-world copies)', () => {
  assert.strictEqual(h.game.worldLevels(4).length, 3, 'worldLevels(4) must be 3');
  assert.strictEqual(h.game.worldLevels(1).length, 3, 'worldLevels(1) must be 3');
  assert.strictEqual(h.game.totalFish(), 207, 'totalFish() must be 207');
  assert.strictEqual(h.game.worldFishTotal(4), 25, 'worldFishTotal(4) must be 25');
  assert.strictEqual(h.game.themeFor(h.game.levelById('world4-level1')).crystal, true,
    'themeFor(W4) must carry the crystal flag from level data');
  assert.ok(!h.game.themeFor(h.game.levelById('world5-level1-first-gust')).crystal,
    'themeFor(W5) must not carry the crystal flag');
  assert.strictEqual(h.game.worldName(4), 'Crystal Caverns', 'worldName(4) must come from the manifest');
});

check('world achievements derive from the manifest (win/secret ids exist, worlds 1-3 have none)', () => {
  const achIds = h.game.ACHIEVEMENTS.map((a) => a.id);
  manifest.worlds.forEach((w) => {
    if (w.winAch) {
      assert.ok(achIds.includes(w.winAch), 'manifest winAch ' + w.winAch + ' has no ACHIEVEMENTS entry');
      assert.strictEqual(h.game.worldWinAch(w.id), w.winAch, 'worldWinAch(' + w.id + ')');
    } else {
      assert.strictEqual(h.game.worldWinAch(w.id), null, 'worldWinAch(' + w.id + ') must be null');
    }
    if (w.secretAch) {
      assert.ok(achIds.includes(w.secretAch), 'manifest secretAch ' + w.secretAch + ' has no ACHIEVEMENTS entry');
      assert.strictEqual(h.game.worldSecretAch(w.id), w.secretAch, 'worldSecretAch(' + w.id + ')');
    } else {
      assert.strictEqual(h.game.worldSecretAch(w.id), null, 'worldSecretAch(' + w.id + ') must be null');
    }
  });
});

check('controller navigation on the start screen lists every manifest world', () => {
  assert.strictEqual(h.game.G.state, 'start', 'setup: not on the start screen');
  const list = h.game.navList();
  manifest.worlds.forEach((w) => {
    assert.ok(list.includes('lvlBtn' + w.id), 'navList omits World ' + w.id + ' (lvlBtn' + w.id + ')');
  });
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
