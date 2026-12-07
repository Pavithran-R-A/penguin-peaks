'use strict';
/* PP-63 — enemies/fish from inactive levels are live during world-mode
 * play (engine defect, not W5 data only): W5 L3's crab patrols across
 * the W6 L1 entry pad and its secret fish is collectible from W6 play.
 *
 * Fix: in world mode an enemy, hazard or fish is live only if its
 * level/world is the current world (entityLive in app/index.html);
 * adventure mode stays ungated (continuous campaign by design).
 *
 * Regression tests (DEFECT_REGISTER.md PP-63 spec + generality probe):
 *  - start World 6, stand on the L1 entry pad for 10 s, hearts stay 3;
 *  - no W5-level fish is taken during a W6 L1 completion (including the
 *    W5 L3 secret fish, which sits just above the shared entry pad);
 *  - generality: NO enemy from any other world moves during World 6
 *    play, while the sim itself keeps running (the gate is per-world,
 *    not a frozen sim).
 * PP-65 (same gate, missed loop): the checkpoint loop was never gated,
 * so a foreign world's checkpoint activated at a W5/W6 start — the
 * last two checks below pin that (start W5/W6, no foreign checkpoint
 * active, G.spawn unchanged; W6 + 5 units north on the normal route).
 * Usage: node tests/test-pp63.js (wired into run-all.js as pp63).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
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

console.log('PP-63 — cross-world enemy/fish bleed in world mode');

check('World 6 entry pad is safe: 10 s standing where the W5 crab patrols, hearts stay 3', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  assert.equal(G.hearts, 3, 'setup: hearts not 3 at start');
  // The W5 L3 crab 3 patrols x 3.4..5.4 at z -764 — stand in its path
  // on the entry pad (pad #0: x -6..6, z -771..-761, top 16). WS-REZ: was z −457.
  G.pos.set(4.4, 16, -764);
  G.vel.set(0, 0, 0);
  h.runFrames(600, 1 / FPS); // 10 s
  assert.equal(G.hearts, 3, 'a foreign crab hit the penguin on the entry pad (hearts ' + G.hearts + ')');
  // The stand really happened on the pad (not a respawn elsewhere).
  assert.ok(G.pos.x >= -6 && G.pos.x <= 6 && G.pos.z >= -771 && G.pos.z <= -761,
    'penguin left the entry pad during the stand: (' + G.pos.x.toFixed(1) + ',' + G.pos.z.toFixed(1) + ')');
  assert.ok(G.gameClock >= 9, 'sim did not run the full 10 s (gameClock ' + G.gameClock + ')');
});

check('no W5 fish is taken during a W6 L1 completion — not even the secret fish above the pad', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  // Stand on the W5 L3 secret ledge #11 (9,18.5,-768), directly under
  // its secret fish (9,19.5,-768) — the old build collected it here. WS-REZ: was z −461.
  G.pos.set(9, 18.5, -768);
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  const secret = g.fishes.find((f) => f.levelId === 'world5-level3-whiteout-pass' && Math.abs(f.mesh.position.x - 9) < 0.5 && Math.abs(f.mesh.position.z + 768) < 0.5);
  assert.ok(secret, 'setup: W5 L3 secret fish not found');
  assert.equal(secret.taken, false, 'W5 L3 secret fish was collected from W6 play');
  assert.strictEqual(G.levelFish['world5-level3-whiteout-pass'], undefined, 'W5 L3 fish counted during W6 play');
  // Complete the W6 L1 goal for real; still no W5 fish taken.
  const lv = g.levelById('world6-level1-first-light');
  G.levelFish[lv.id] = lv.fishRequired;
  G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(G.levelId, 'world6-level2-rune-garden', 'W6 L1 did not complete');
  assert.ok(g.fishes.filter((f) => (f.levelId || '').indexOf('world5-') === 0).every((f) => !f.taken),
    'a World 5 fish was taken during the W6 L1 completion');
  assert.strictEqual(G.levelFish['world5-level3-whiteout-pass'], undefined, 'W5 L3 fish counted during the W6 L1 completion');
});

check('generality: no enemy from any other world moves during World 6 play', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  // Capture every enemy's patrol position before the run starts.
  const before = g.enemies.map((e) => ({ id: e.levelId, x: e.mesh.position.x, z: e.mesh.position.z }));
  g.startGameAtWorld(6);
  G.pos.set(0, 16, -764); // W6-L1 entry pad — WS-REZ: was −457
  G.vel.set(0, 0, 0);
  h.runFrames(600, 1 / FPS); // 10 s
  assert.ok(G.gameClock >= 9, 'sim did not run the full 10 s');
  g.enemies.forEach((e, i) => {
    if ((e.levelId || '').indexOf('world6-') === 0) return; // the current world's enemies are live
    assert.strictEqual(e.mesh.position.x, before[i].x, 'foreign enemy moved in x: ' + e.levelId);
    assert.strictEqual(e.mesh.position.z, before[i].z, 'foreign enemy moved in z: ' + e.levelId);
  });
  // The sim itself kept running: at least one World 6 wisp patrolled.
  const moved = g.enemies.filter((e) => (e.levelId || '').indexOf('world6-') === 0)
    .some((e, j) => {
      const b = before[g.enemies.indexOf(e)];
      return Math.hypot(e.mesh.position.x - b.x, e.mesh.position.z - b.z) > 0.05;
    });
  assert.ok(moved, 'no World 6 enemy moved — the sim may be frozen, not gated');
});

check('PP-65: no foreign checkpoint activates at a World 5 start — spawn stays put', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // W5 L1 spawn is the W4 L3 goal island, where W4 L3 checkpoint 2
  // (id 8, world4-level3) stands — the old build activated it on the
  // first frames and hijacked G.spawn to its platform centre.
  assert.deepStrictEqual([G.spawn.x, G.spawn.y, G.spawn.z], [0, 10.2, -577], 'setup: W5 spawn is not the L1 spawn'); /* WS-REZ: was −270 */
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS); // 10 frames, no input
  const foreign = g.checkpoints.filter((c) => c.active && (c.levelId || '').indexOf('world4-') === 0);
  assert.strictEqual(foreign.length, 0, 'foreign W4 checkpoint(s) active at the W5 start: ' + foreign.map((c) => c.levelId + '#' + c.id).join(','));
  assert.deepStrictEqual([G.spawn.x, G.spawn.y, G.spawn.z], [0, 10.2, -577], 'G.spawn hijacked from the W5 start');
  // The W5 run's own checkpoints are untouched by the gate.
  assert.ok(g.checkpoints.filter((c) => (c.levelId || '').indexOf('world5-') === 0).every((c) => !c.active), 'a W5 checkpoint activated at spawn');
});

check('PP-65: no foreign checkpoint activates at a World 6 start, even walking 5 units north', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  assert.deepStrictEqual([G.spawn.x, G.spawn.y, G.spawn.z], [0, 16, -764], 'setup: W6 spawn is not the L1 spawn'); /* WS-REZ: was −457 */
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS); // 10 frames, no input
  let foreign = g.checkpoints.filter((c) => c.active && (c.levelId || '').indexOf('world5-') === 0);
  assert.strictEqual(foreign.length, 0, 'foreign W5 checkpoint(s) active at the W6 start: ' + foreign.map((c) => c.levelId + '#' + c.id).join(','));
  assert.deepStrictEqual([G.spawn.x, G.spawn.y, G.spawn.z], [0, 16, -764], 'G.spawn hijacked from the W6 start');
  // Walk 5 units north from the spawn, on the ordinary route to the
  // first platform — the old build activated W5 L3 checkpoint 2 here.
  G.pos.set(0, 16, -462);
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  foreign = g.checkpoints.filter((c) => c.active && (c.levelId || '').indexOf('world5-') === 0);
  assert.strictEqual(foreign.length, 0, 'foreign W5 checkpoint(s) active after walking north: ' + foreign.map((c) => c.levelId + '#' + c.id).join(','));
  assert.deepStrictEqual([G.spawn.x, G.spawn.y, G.spawn.z], [0, 16, -764], 'G.spawn hijacked after walking north');
});

if (failures) { console.log(`PP-63: ${failures} FAILURE(S)`); process.exitCode = 1; }
else console.log('PP-63: ALL PASS');
