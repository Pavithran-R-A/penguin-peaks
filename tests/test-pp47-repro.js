'use strict';
/* WS-PPREPRO — PP-47 (brief PP-43): W4/W5 fish are assigned to legacy
 * World 3 by coordinate-based classification.
 * REPRO ONLY — no fix. Standalone: NOT wired into tests/run-all.js.
 * Run: node tests/test-pp47-repro.js   (expect FAILs on d310b59)
 * FIXED by WS-PPFIX-ENGINE (generic runtime, 2026-12-05): fish.zone is
 * now the level's world; collecting W4/W5 fish never moves bestZone[2].
 * Check 3's pinned value (51 -> 0) and check 4's expected proof values
 * were updated by the coordinator at integration, after regenerating
 * proof-w4.json / proof-w5.json on the fixed game.
 *
 * Evidence in code: app/index.html:803 — makeFish tags every fish
 *   zone:(z<=-79.5?3:(z<=-36.5?2:1))
 * so ALL 51 W4+W5 fish (z -120..-462) get zone 3. The authoritative
 * level/world metadata exists (buildLevel tags fish.levelId +
 * fishIndex, :1294-1295) but the pickup path (:3558-3564) increments
 * G.zoneFish[f.zone-1] / saveData.bestZone[f.zone-1] and awards
 * ACH_WORLD_FEAST / ACH_COMPLETIONIST off the zone count, never
 * consulting levelId. Committed proof evidence shows the result:
 * tests/evidence/proof-w4.json bestZone [8,8,25],
 * tests/evidence/proof-w5.json bestZone [8,8,26,8] (4th slot is the
 * prover's seeded [8,8,8,8], never written by the game).
 * Fix acceptance: fish ownership derives from levelId/world metadata;
 * collecting W4/W5 fish never moves bestZone[2]; W4 row exists in the
 * Collection panel (it does — :2280-2293 — but from per-level records,
 * not from bestZone).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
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
    unlockedWorld: 5, schemaVersion: 3,
    worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 }, 4: { time: 100, fish: 25 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
/* Teleport-pickup every fish of one world (direct-state setup, m2a
 * style — the input-driven proof is tests/proof-w4.cjs / proof-w5.cjs). */
function collectWorld(h, world) {
  const g = h.game, G = g.G;
  const fish = g.fishes.filter((f) => { const lv = g.levelById(f.levelId); return lv && lv.world === world; });
  for (const f of fish) {
    if (f.taken) continue;
    G.pos.set(f.mesh.position.x, f.mesh.position.y - 0.9, f.mesh.position.z);
    G.vel.set(0, 0, 0);
    h.runFrames(2, 1 / FPS);
  }
  return fish.length;
}

console.log('PP-47 (brief PP-43) repro — coordinate-based fish zone classification');

check('every W4/W5 fish carries its own world zone, not legacy zone 3', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  for (const w of [4, 5]) {
    const fish = g.fishes.filter((f) => { const lv = g.levelById(f.levelId); return lv && lv.world === w; });
    assert.ok(fish.length > 0, 'no fish for world ' + w);
    const zones = [...new Set(fish.map((f) => f.zone))];
    assert.deepStrictEqual(zones, [w], 'world ' + w + ' fish zones are ' + JSON.stringify(zones) + ' (expected [' + w + '])');
  }
});

check('collecting all 25 W4 fish in adventure mode leaves bestZone[2] at 8', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  assert.strictEqual(collectWorld(h, 4), 25, 'W4 fish count');
  assert.strictEqual(G.zoneFish[2], 0, 'zoneFish[2] is ' + G.zoneFish[2] + ' after W4-only collection (no W3 fish collected this run, expected 0)');
  assert.strictEqual(g.save.bestZone[2], 8, 'in-memory bestZone[2] is ' + g.save.bestZone[2] + ' (expected 8, the seeded W3 best)');
});

check('collecting all 26 W5 fish too still leaves bestZone[2] at 8 (not 51)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  collectWorld(h, 4);
  assert.strictEqual(collectWorld(h, 5), 26, 'W5 fish count');
  assert.strictEqual(G.zoneFish[2], 0, 'zoneFish[2] is ' + G.zoneFish[2] + ' after W4+W5 collection (expected 0 — no W4/W5 fish counts as World 3)');
  assert.strictEqual(g.save.bestZone[2], 8, 'in-memory bestZone[2] is ' + g.save.bestZone[2] + ' (expected 8)');
});

check('committed proof evidence records the fix: proof-w4.json bestZone [8,8,8]', () => {
  // Coordinator update 2026-12-06: the proof JSONs were regenerated on the
  // fixed game (WS-PPFIX-ENGINE generic runtime). They must now show the
  // seeded bestZone untouched ([8,8,8] / [8,8,8,8]) — the leak values
  // [8,8,25] / [8,8,26,8] must be gone.
  const raw = fs.readFileSync(path.join(__dirname, 'evidence', 'proof-w4.json'), 'utf8');
  assert.ok(/"bestZone":\s*\[\s*8,\s*8,\s*8\s*\]/.test(raw),
    'proof-w4.json does not contain bestZone [8,8,8] — fix not visible in committed evidence');
  assert.ok(!/"bestZone":\s*\[\s*8,\s*8,\s*25\s*\]/.test(raw),
    'proof-w4.json still contains the leaked bestZone [8,8,25]');
  const raw5 = fs.readFileSync(path.join(__dirname, 'evidence', 'proof-w5.json'), 'utf8');
  assert.ok(/"bestZone":\s*\[\s*8,\s*8,\s*8,\s*8\s*\]/.test(raw5),
    'proof-w5.json does not contain bestZone [8,8,8,8] — fix not visible in committed evidence');
  assert.ok(!/"bestZone":\s*\[\s*8,\s*8,\s*26,\s*8\s*\]/.test(raw5),
    'proof-w5.json still contains the leaked bestZone [8,8,26,8]');
});

console.log(failures ? ('PP-47 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-47 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
