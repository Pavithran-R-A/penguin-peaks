'use strict';
/* PP-81 — profile startup construction of the entire campaign;
 * implement appropriate resource lifecycle management.
 *
 * BUILT_LEVELS builds all 24 levels (meshes, geometries, entities)
 * at boot, and no dispose path exists anywhere — nothing can ever
 * release a level's resources.
 *
 * Fix: profile the boot build (counts recorded here); give buildLevel
 * a per-level resource inventory and add disposeBuiltLevel() /
 * disposeCampaign() (remove scene objects, dispose per-mesh
 * geometries, never shared materials, never the shared beam
 * geometry); expose campaignResources() accounting via __game.
 * Full per-world streaming unload is NOT wired here: adventure mode
 * requires the continuous course and no rebuild path exists, so a
 * dispose without rebuild would break adventure play (see register).
 * Usage: node tests/test-pp81.js (wired into run-all.js as pp81).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseLevel } = require('../src/levelFormat');
const { buildLevel, disposeBuiltLevel } = require('../src/levelLoader');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

/* Minimal fake THREE objects for the Node-side loader test: parent /
 * remove tracking plus a disposing geometry. */
function fakeGeo() { return { disposed: false, dispose() { this.disposed = true; } }; }
function fakeObj(geo) {
  const o = {
    geometry: geo || null, children: [], parent: null, userData: {},
    add(c) { c.parent = this; this.children.push(c); return this; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; return this; },
  };
  return o;
}
function fakeBuilders(scene) {
  function mesh() { const m = fakeObj(fakeGeo()); scene.add(m); return m; }
  function group() { const g = fakeObj(null); scene.add(g); return g; }
  return {
    addPlatform: () => { const p = { mesh: mesh(), tip: mesh() }; return p; },
    makeFish: () => { const f = { mesh: group() }; f.mesh.add(fakeObj(fakeGeo())); return f; },
    makeCrab: () => { const e = { mesh: group() }; e.mesh.add(fakeObj(fakeGeo())); return e; },
    makeWisp: () => { const e = { mesh: group() }; e.mesh.add(fakeObj(fakeGeo())); return e; },
    addSpikes: () => { const hz = { x: 0, z: 0, top: 0, r: 1, mesh: group() }; hz.mesh.add(fakeObj(fakeGeo())); return hz; },
    addPine: () => group(), addMound: () => mesh(), addSnowman: () => group(),
    addCrystal: () => group(), addArch: () => group(), addLantern: () => group(),
    addWindmill: () => group(), addShelter: () => group(), addWindsock: () => group(),
    addFlag: () => group(), addLanternArch: () => group(), addNightPine: () => group(),
    addWindZone: (hz) => ({ type: hz.type, x: hz.x, z: hz.z }),
    makeCheckpoint: () => { const c = { x: 0, z: 0, top: 0, visual: { group: group() }, beam: group() }; return c; },
    addRune: (pz) => { const r = { mesh: group(), id: pz.id }; r.mesh.add(fakeObj(fakeGeo())); return r; },
    markCollapsing: (p) => p,
  };
}

console.log('PP-81 — campaign construction must be profiled and releasable');

check('boot build profile: 24 levels, 207 fish, all entities constructed', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  const res = g.campaignResources();
  console.log('    profile: ' + JSON.stringify(res));
  assert.equal(res.levels, 24, 'expected 24 built levels (got ' + res.levels + ')');
  assert.equal(res.fishes, 207, 'expected 207 fish (got ' + res.fishes + ')');
  assert.ok(res.platforms > 50, 'expected dozens of platforms (got ' + res.platforms + ')');
  assert.equal(res.disposed, 0, 'nothing may be disposed at boot');
  assert.equal(typeof g.disposeBuiltLevel, 'function', 'no disposeBuiltLevel lifecycle API exists');
});

check('disposeBuiltLevel releases one level\'s scene objects + geometries (Node loader)', () => {
  const level = parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'world1-level1.json'), 'utf8')).level;
  const scene = fakeObj(null);
  const built = buildLevel(level, fakeBuilders(scene));
  const before = scene.children.length;
  assert.ok(before > 0, 'setup: stub builders added nothing to the scene');
  const geos = [];
  (function collect(o) {
    if (!o || typeof o !== 'object') return;
    if (o.geometry) geos.push(o.geometry);
    (o.children || []).forEach(collect);
  })(scene);
  assert.ok(geos.length > 0, 'setup: no geometries tracked');
  disposeBuiltLevel(built, scene);
  assert.equal(built.disposed, true, 'built level must be marked disposed');
  assert.equal(scene.children.length, 0, 'scene must be empty after disposing the only level');
  assert.ok(geos.every((geo) => geo.disposed), 'every per-mesh geometry must be disposed');
  disposeBuiltLevel(built, scene); // idempotent: no throw, no double work
  assert.equal(scene.children.length, 0, 'second dispose must be a no-op');
});

check('disposeBuiltLevel never disposes a shared geometry', () => {
  const level = parseLevel(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'world1-level1.json'), 'utf8')).level;
  const scene = fakeObj(null);
  const builders = fakeBuilders(scene);
  const shared = fakeGeo();
  // One checkpoint beam shares its geometry with every other beam.
  const origCheckpoint = builders.makeCheckpoint;
  builders.makeCheckpoint = () => {
    const c = origCheckpoint();
    const beam = fakeObj(shared);
    beam.userData.ppSharedGeo = true;
    scene.add(beam);
    c.beam = beam;
    return c;
  };
  const built = buildLevel(level, builders);
  disposeBuiltLevel(built, scene);
  assert.equal(shared.disposed, false, 'shared beam geometry must survive disposal');
  assert.equal(built.disposed, true, 'level must still be marked disposed');
});

check('live game: disposing one built level removes its meshes from the scene', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  const before = g.scene.children.length;
  assert.ok(before > 0, 'setup: scene has no children');
  g.disposeBuiltLevel(g.builtLevels[0], g.scene);
  assert.equal(g.builtLevels[0].disposed, true, 'live built level must be marked disposed');
  assert.ok(g.scene.children.length < before, 'scene children must drop after disposal (' + before + ' -> ' + g.scene.children.length + ')');
  assert.equal(g.campaignResources().disposed, 1, 'accounting must report 1 disposed level');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-81 CHECKS PASSED');
