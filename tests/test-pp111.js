'use strict';
/* PP-111 (WS-AUDIT2, Medium) — Puzzle identifier isolation: rune ids
 * are scoped per level at the TRIGGER (PP-88 entityLive gate, PP-62
 * order gate scoped by levelId) but were NOT at the EFFECT.
 * lightRune(r) (app/index.html) lit every platform in the global
 * `platforms` array whose `litBy` equalled r.id, with no level/world
 * check — and the shipped campaign reused the same rune ids (and
 * segment ids) across levels: rune-1 existed in World 6 Levels 1-3,
 * World 7 Level 3 and World 8 Level 2 (likewise rune-2/rune-3 and
 * seg-a/seg-b). All 24 levels are built into one course at load, so
 * in adventure mode stepping on World 6 Level 1's rune-1 also lit
 * the seg-a segments of Levels 2 and 3 and of World 7 Level 3 — the
 * ordered puzzle chain of the later levels was partly pre-solved
 * before the player ever reached them, and their own rune-1s became
 * no-ops. validateLevel() only checked uniqueness WITHIN one level
 * and validateManifest() never checked rune ids across levels, so
 * nothing caught the reuse.
 *
 * FIX (WS-FIX2): the shipped data is namespaced (w6l1-rune-1,
 * w6l2-rune-1, w6l3-rune-1, w7l3-rune-1, w8l2-rune-1; seg-a/b/c/d
 * likewise, in the 5 level JSON files), lightRune() only lights
 * platforms whose levelId matches the rune's (null===null keeps
 * direct-builder arenas working), and validateManifest() rejects a
 * campaign that reuses a rune or segment id across levels.
 * Checks 1 and 3 were rewritten for the fixed world (the originals
 * asserted the collision existed); check 2 is the same live
 * cross-level check, updated to the namespaced ids.
 * Run: node tests/test-pp111.js — EXPECTED: PASS on fixed source.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateManifest } = require('../src/levelFormat');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-111 — puzzle identifier isolation');

check('shipped data has unique rune ids per level (namespaced)', () => {
  const h = loadGame();
  const ids = h.game.builtLevels
    .filter((b) => (b.level.puzzles || []).some((p) => p.id === 'rune-1'))
    .map((b) => b.level.id);
  assert.equal(ids.length, 0, 'bare rune-1 still exists in the shipped campaign (' + ids.join(', ') + ')');
  const expected = {
    'world6-level1-first-light': ['w6l1-rune-1'],
    'world6-level2-rune-garden': ['w6l2-rune-1', 'w6l2-rune-2', 'w6l2-rune-3'],
    'world6-level3-the-long-night': ['w6l3-rune-1', 'w6l3-rune-2', 'w6l3-rune-3'],
    'world7-level3-throne-of-ice': ['w7l3-rune-1', 'w7l3-rune-2'],
    'world8-level2-auroras-farewell': ['w8l2-rune-1', 'w8l2-rune-2'],
  };
  Object.keys(expected).forEach((levelId) => {
    const got = (h.game.builtLevels.find((b) => b.level.id === levelId) || { level: { puzzles: [] } })
      .level.puzzles.map((p) => p.id);
    /* Compare as joined strings: the built levels live in the harness
       vm realm, so a cross-realm array fails deepStrictEqual on its
       prototype even when the contents match. */
    assert.equal(got.join(','), expected[levelId].join(','), 'rune ids in ' + levelId);
  });
  // No segment id is shared between two levels either.
  const segOwners = {};
  h.game.builtLevels.forEach((b) => {
    (b.level.platforms || []).forEach((p) => {
      if (!p.seg) return;
      if (segOwners[p.seg] && segOwners[p.seg] !== b.level.id) {
        throw new Error('segment ' + p.seg + ' reused in ' + segOwners[p.seg] + ' and ' + b.level.id);
      }
      segOwners[p.seg] = b.level.id;
    });
  });
});

check('stepping on World 6 Level 1 w6l1-rune-1 lights ONLY its own level\'s segments', () => {
  const h = loadGame();
  const g = h.game;
  const l1rune = g.runes.find((r) => r.id === 'w6l1-rune-1' && r.levelId === 'world6-level1-first-light');
  const l2seg = g.platforms.find((p) => p.seg === 'w6l2-seg-a' && p.levelId === 'world6-level2-rune-garden');
  const l3seg = g.platforms.find((p) => p.seg === 'w6l3-seg-a' && p.levelId === 'world6-level3-the-long-night');
  const w7seg = g.platforms.find((p) => p.seg === 'w7l3-seg-a' && p.levelId === 'world7-level3-throne-of-ice');
  assert.ok(l1rune && l2seg && l3seg && w7seg, 'setup failed: rune/segment objects not found');
  assert.equal(l2seg.lit, false, 'setup failed: L2 seg-a already lit');
  g.startGame(); // adventure: every level live
  g.G.pos.set(0, 16.5, -776); // onto the W6-L1 rune tile
  let litAt = -1;
  for (let i = 0; i < 30; i++) { h.runFrames(1, 1 / 60); if (l1rune.lit) { litAt = i; break; } }
  assert.ok(litAt >= 0, 'setup failed: L1 w6l1-rune-1 never lit after teleporting onto it');
  const crossLit = [l2seg, l3seg, w7seg].filter((p) => p.lit).map((p) => p.levelId);
  assert.equal(crossLit.length, 0,
    'cross-level activation: stepping on W6-L1 w6l1-rune-1 lit seg-a in ' + crossLit.join(', '));
});

/* F-04 (WS-FIX4, 2026-12-07): the lightRune() levelId guard is pinned
 * by a synthetic cross-level collision. Check 2 above passes with or
 * without the runtime guard (FINAL2): the shipped data is namespaced,
 * so the ids can no longer collide and the guard is never exercised.
 * This check re-points a FOREIGN segment's litBy at the W6-L1 rune
 * (a synthetic collision of exactly the class PP-111 fixed) and steps
 * on the rune: with the guard present the foreign segment stays dark
 * (its levelId differs from the rune's) while the rune's OWN segment
 * lights; with the guard removed the foreign segment lights and this
 * check fails. The foreign litBy is restored afterwards, so the test
 * leaves no state behind. */
check('F-04: lightRune() levelId guard stays dark on a foreign segment pointed at the same rune id', () => {
  const h = loadGame();
  const g = h.game;
  const l1rune = g.runes.find((r) => r.id === 'w6l1-rune-1' && r.levelId === 'world6-level1-first-light');
  const ownSeg = g.platforms.find((p) => p.seg === 'w6l1-seg-a' && p.levelId === 'world6-level1-first-light');
  const foreign = g.platforms.find((p) => p.seg === 'w6l2-seg-a' && p.levelId === 'world6-level2-rune-garden');
  assert.ok(l1rune && ownSeg && foreign, 'setup failed: rune/segment objects not found');
  assert.equal(ownSeg.lit, false, 'setup failed: own segment already lit');
  assert.equal(foreign.lit, false, 'setup failed: foreign segment already lit');
  const savedLitBy = foreign.litBy;
  foreign.litBy = 'w6l1-rune-1'; // synthetic id collision across levels
  try {
    g.startGame(); // adventure: every level live
    g.G.pos.set(0, 16.5, -776); // onto the W6-L1 rune tile
    let litAt = -1;
    for (let i = 0; i < 30; i++) { h.runFrames(1, 1 / 60); if (l1rune.lit) { litAt = i; break; } }
    assert.ok(litAt >= 0, 'setup failed: L1 w6l1-rune-1 never lit after teleporting onto it');
    assert.equal(ownSeg.lit, true,
      'own-level segment did not light when its rune was stepped on (guard over-broad?)');
    assert.equal(foreign.lit, false,
      'lightRune() levelId guard missing: stepping on W6-L1 w6l1-rune-1 lit the FOREIGN W6-L2 segment pointed at the same id');
  } finally {
    foreign.litBy = savedLitBy;
  }
});

check('validateManifest() rejects a campaign that reuses a rune id across levels', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
  const levelsById = {};
  manifest.worlds.forEach((w) => w.levels.forEach((f) => {
    const lv = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    levelsById[lv.id] = lv;
  }));
  // The shipped campaign passes (ids are namespaced now).
  const shipped = validateManifest(manifest, levelsById);
  assert.ok(shipped.ok, 'shipped campaign must pass cross-level rune check: ' + shipped.errors.join('; '));
  // A synthetic reuse is rejected: clone W6 L1's rune into W6 L2.
  const tampered = JSON.parse(JSON.stringify(levelsById));
  tampered['world6-level2-rune-garden'].puzzles[0].id = 'w6l1-rune-1';
  const res = validateManifest(manifest, tampered);
  assert.ok(!res.ok, 'manifest validation passed although w6l1-rune-1 is reused across two levels (no cross-level rune-id check)');
  assert.ok(res.errors.some((e) => e.indexOf('w6l1-rune-1') >= 0),
    'rejection does not name the reused id: ' + res.errors.join('; '));
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
