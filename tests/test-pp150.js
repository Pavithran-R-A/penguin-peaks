'use strict';
/* PP-150 (High) — Historical record provenance (WS-NEW6).
 *
 * src/saveStore.js sanitize() used to stamp an unversioned
 * historical bestTime with the CURRENT campaign dimensions
 * ({levels:24, worlds:8}, no fingerprint, no provenance), so an
 * ambiguous old record was silently read as a current-campaign best
 * and compared by time against runs on different content
 * (reproduced 2026-12-08 on base c73396a: bestTimeCampaign was
 * exactly {"levels":24,"worlds":8}).
 *
 * FIX: an unversioned record is stamped with
 * provenance:'historical-unversioned' and the campaign content
 * fingerprint when the index carries one (fingerprint:null =
 * "unknown revision", never a guess at the current one); a migrated
 * v1/v2 record carries provenance:'migrated-v1v2'; unstamped world
 * bests are named in the worldBestProvenance side map (the record
 * itself keeps its exact {time, fish} shape). winGame()/winWorld()
 * treat any record whose provenance is present and not 'current' as
 * stale — superseded however slow the current win is, archived with
 * its provenance kept. The campaignFingerprint (PP-127) IS the
 * stable gameplay revision identifier: it hashes geometry, physics,
 * objectives, timing rules and movement constants per level, so it
 * fits the role without a second identifier. New bests are stamped
 * provenance:'current' with the live fingerprint.
 * Run: node tests/test-pp150.js
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave, migrate } = require('../src/saveStore');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const m = Object.assign({}, seed || {});
  return { getItem(k) { return k in m ? m[k] : null; }, setItem(k, v) { m[k] = String(v); }, _m: m };
}
function saveWith(extra) {
  const base = { schemaVersion: 3, bestZone: [8, 0, 0], lifetimeFish: 8, wins: 0, bestTime: 0,
    ach: {}, unlockedWorld: 3, worldBest: {}, levels: {} };
  return JSON.stringify(Object.assign(base, extra || {}));
}

console.log('PP-150 — historical record provenance');

check('an unversioned v3 bestTime is stamped historical-unversioned, never silently current', () => {
  const r = new SaveStore(memStore({ penguinPeaksSaveV1: saveWith({ bestTime: 95.5 }) })).load();
  assert.equal(r.status, 'ok', 'status was ' + r.status);
  assert.equal(r.data.bestTime, 95.5, 'the record itself must be preserved');
  assert.equal(r.data.bestTimeCampaign.provenance, 'historical-unversioned',
    'provenance was ' + JSON.stringify(r.data.bestTimeCampaign));
  assert.equal(r.data.bestTimeCampaign.levels, 24, 'the stamp must still name the campaign size it was found under');
  assert.strictEqual(r.data.bestTimeCampaign.fingerprint, null,
    'without an index fingerprint the revision is unknown (null), never guessed as current');
});

check('the game passes its live fingerprint through the campaign index', () => {
  const h = loadGame({ save: saveWith({ bestTime: 95.5 }) });
  const live = h.game.campaignFingerprint();
  assert.equal(typeof live, 'string', 'no live fingerprint');
  assert.ok(/^pp1-[0-9a-f]{8}$/.test(live), 'live fingerprint has the wrong shape: ' + live);
  assert.equal(h.game.save.bestTimeCampaign.fingerprint, live,
    'the historical stamp must carry the live fingerprint, got ' + JSON.stringify(h.game.save.bestTimeCampaign));
  assert.equal(h.game.save.bestTimeCampaign.provenance, 'historical-unversioned');
});

check('a migrated v1/v2 bestTime carries migrated-v1v2 provenance, never a current stamp', () => {
  const data = migrate({ schemaVersion: 2, bestZone: [8, 0, 0], lifetimeFish: 8, wins: 0, bestTime: 50.5 });
  assert.equal(data.bestTime, 50.5, 'migration must preserve bestTime');
  assert.equal(data.bestTimeCampaign.levels, 3, 'migrated record must stay a 3-world record');
  assert.equal(data.bestTimeCampaign.provenance, 'migrated-v1v2', 'provenance was ' + JSON.stringify(data.bestTimeCampaign));
  assert.strictEqual(data.bestTimeCampaign.fingerprint, null, 'the pre-fingerprint era has no revision to name');
});

check('an unstamped world best is named historical in the side map and keeps its exact shape', () => {
  const r = new SaveStore(memStore({ penguinPeaksSaveV1: saveWith({ worldBest: { 1: { time: 40, fish: 8 } } }) })).load();
  assert.deepStrictEqual(r.data.worldBest[1], { time: 40, fish: 8 },
    'the record shape must stay exactly {time, fish}');
  assert.equal(r.data.worldBestProvenance[1], 'historical-unversioned',
    'provenance map was ' + JSON.stringify(r.data.worldBestProvenance));
});

check('a stamped world best needs no side-map entry (its own stamp speaks)', () => {
  const r = new SaveStore(memStore({ penguinPeaksSaveV1: saveWith({ worldBest: { 4: { time: 60, fish: 25, levels: 2 } } }) })).load();
  assert.equal(r.data.worldBest[4].levels, 2, 'the 2-level stamp must survive load');
  assert.equal(r.data.worldBestProvenance[4], undefined, 'a stamped record must not also be side-mapped');
});

check('a campaign win supersedes a historical-unversioned best however slow, archiving it with provenance', () => {
  const h = loadGame({ save: saveWith({ bestTime: 100 }) });
  const g = h.game, G = g.G;
  assert.equal(g.save.bestTimeCampaign.provenance, 'historical-unversioned', 'setup: stamp was not historical');
  g.startGame();
  G.time = 400; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  assert.equal(g.save.bestTime, 400, 'the current win must become the best despite being slower');
  assert.equal(g.save.bestTimeCampaign.provenance, 'current', 'the new best must be stamped current');
  assert.equal(g.save.bestTimeCampaign.fingerprint, g.campaignFingerprint(), 'the new best must carry the live fingerprint');
  assert.equal(g.save.legacyBestTimes.length, 1, 'the superseded record must be archived');
  assert.equal(g.save.legacyBestTimes[0].provenance, 'historical-unversioned', 'the archive must keep the provenance');
});

check('a world win supersedes an unstamped world best however slow, archiving it with provenance', () => {
  const h = loadGame({ save: saveWith({ worldBest: { 4: { time: 60, fish: 25 } } }) });
  const g = h.game, G = g.G;
  assert.equal(g.save.worldBestProvenance[4], 'historical-unversioned', 'setup: world best was not marked historical');
  G.mode = 'world'; G.world = 4; G.time = 200; G.runInvalid = false;
  G.levelFish = { 'world4-level1': 8, 'world4-level2': 8, 'world4-level3': 9 };
  g.winWorld();
  assert.equal(g.save.worldBest[4].time, 200, 'the current-shape win must become the world best despite being slower');
  assert.equal(g.save.worldBestProvenance[4], undefined, 'the new stamped best must clear the provenance entry');
  assert.equal(g.save.legacyWorldBests.length, 1, 'the superseded world record must be archived');
  assert.equal(g.save.legacyWorldBests[0].provenance, 'historical-unversioned', 'the archive must keep the provenance');
});

check('a current-provenance best is still compared by time (a slower win does NOT supersede it)', () => {
  const h = loadGame();
  const fp = h.game.campaignFingerprint();
  const h2 = loadGame({ save: saveWith({ bestTime: 100,
    bestTimeCampaign: { levels: 24, worlds: 8, fingerprint: fp, provenance: 'current' } }) });
  const g = h2.game, G = g.G;
  g.startGame();
  G.time = 400; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  assert.equal(g.save.bestTime, 100, 'a slower win must not displace a proven-current best');
  assert.equal(g.save.legacyBestTimes.length, 0, 'nothing should be archived');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-150 CHECKS PASSED');
