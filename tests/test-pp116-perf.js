'use strict';
/* WS-PERF — PP-116: platformAt() is the sim's hot spot; goalIslandOf()
 * is recomputed per level per step in the position-follow.
 *
 * STANDALONE benchmark/guard test — NOT wired into tests/run-all.js
 * (its wall-time budgets are VM-load sensitive by design; see below).
 * Run: node tests/test-pp116-perf.js
 *
 * Evidence (2026-12-07, this VM, Node harness, base 40c8b05):
 * - node --cpu-prof over 1800 title + 1800 playing-still frames:
 *   platformAt() 28.0% of all samples; fish-bob loop 14.8%;
 *   waveFlag() 11.2%; fish pickup 5.9%; goalIslandOf() 4.9%.
 * - platformAt() is called 3x per step (physics ground check,
 *   landing shadow, camera occlusion) and scans all 234 platforms
 *   every call — ~700 platform checks per step, ~42,000 per second
 *   of play at 60 fps.
 * - Direct timing before the fix: 5000 platformAt() calls over
 *   random course queries: 218-369 us/call (median run ~225 us).
 *
 * The fix (see platformAt in app/index.html + src/levelLoader.js):
 * - platformAt() uses a z-band index built lazily from the platforms
 *   array (band width 16 world units; a platform is listed in every
 *   band its [z-d/2-m, z+d/2+m] interval overlaps, with m = 0.9, the
 *   widest margin; moving platforms are bucketed by their full travel
 *   interval [baseZ-range, baseZ+range]). A query reads exactly one
 *   band, so a matching platform is always in that band's list —
 *   the result is IDENTICAL to the brute-force scan by construction.
 *   The index rebuilds whenever platforms.length changes (runtime
 *   addPlatform) so it can never go stale.
 * - goalIslandOf() memoizes per level id (same pattern as the existing
 *   _levelZRanges cache) — level data is static, so the result is
 *   identical.
 *
 * Checks:
 * A. platformAt() === brute-force reference on a query grid (adventure
 *    mode, world modes 1 and 8, after moving platforms advance, and
 *    after a runtime addPlatform) — must pass before AND after the fix.
 * B. Benchmarks (printed, with budgets): direct platformAt() cost
 *    median < 60 us/call (before: 218-369 us across runs) — this is
 *    the pass/fail gate. Playing-still frame cost is printed for
 *    before/after comparison but has NO budget assert: on this shared
 *    VM it is load-dominated (before-fix min-of-5 observed 2.72-7.39
 *    ms/frame across runs), so a fixed budget would be roulette.
 *    A failure of the platformAt budget means re-measure on a quiet
 *    VM, not "tune the budget to pass".
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

/* Brute-force reference: the pre-fix platformAt logic, verbatim in
 * structure, with no index — the oracle the indexed version must match. */
function brutePlatformAt(platforms, mode, world, x, z, footY) {
  function live(e) {
    if (mode !== 'world') return true;
    const w = (e.world !== undefined) ? e.world : undefined;
    return w === undefined || w === world;
  }
  let best = null;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!live(p)) continue;
    if (p.collapse && p.collapse.state === 'fallen') continue;
    if (p.litBy && !p.lit) continue;
    const m = p.moveAxis ? 0.9 : 0.28;
    if (Math.abs(x - p.x) <= p.w / 2 + m && Math.abs(z - p.z) <= p.d / 2 + m) {
      if (p.top <= footY + 0.55 && (!best || p.top > best.top)) best = p;
    }
  }
  return best;
}

function gridQueries(platforms) {
  const qs = [];
  const zs = [];
  for (let z = 5; z >= -1410; z -= 7) zs.push(z);
  for (const z of zs) for (const x of [-12, -6, -2, 0, 2, 6, 12]) for (const y of [0, 5, 20, 44, 48]) qs.push([x, z, y]);
  return qs;
}

console.log('PP-116 perf — platformAt equivalence + benchmarks');

check('platformAt matches brute force (adventure, full grid)', () => {
  const h = loadGame();
  h.game.startGame();
  const g = h.game;
  const qs = gridQueries(g.platforms);
  let compared = 0;
  for (const [x, z, y] of qs) {
    const a = g.platformAt(x, z, y);
    const b = brutePlatformAt(g.platforms, g.G.mode, g.G.world, x, z, y);
    assert.strictEqual(a, b, `platformAt(${x},${z},${y}) mismatch`);
    compared++;
  }
  console.log('    compared ' + compared + ' queries');
});

check('platformAt matches brute force after moving platforms advance', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyW');
  h.runSeconds(10, 60); // moving platforms travel; collapsing states may change
  h.keyUp('KeyW');
  const g = h.game;
  const qs = gridQueries(g.platforms);
  for (const [x, z, y] of qs) {
    assert.strictEqual(g.platformAt(x, z, y), brutePlatformAt(g.platforms, g.G.mode, g.G.world, x, z, y),
      `platformAt(${x},${z},${y}) mismatch after movement`);
  }
  console.log('    compared ' + qs.length + ' queries after 10 s play');
});

check('platformAt matches brute force in world mode (W1 + W8)', () => {
  const h = loadGame();
  h.game.save.unlockedWorld = 8;
  for (const w of [1, 8]) {
    h.game.startGameAtWorld(w);
    const g = h.game;
    const qs = gridQueries(g.platforms);
    for (const [x, z, y] of qs) {
      assert.strictEqual(g.platformAt(x, z, y), brutePlatformAt(g.platforms, g.G.mode, g.G.world, x, z, y),
        `platformAt(${x},${z},${y}) mismatch in world ${w}`);
    }
    console.log('    compared ' + qs.length + ' queries in world ' + w);
  }
});

check('platformAt sees a runtime addPlatform (index rebuild)', () => {
  const h = loadGame();
  h.game.startGame();
  const g = h.game;
  // A new platform floating at a spot nothing else occupies.
  const p = g.addPlatform(0, -700, 10, 10, 30, {});
  assert.strictEqual(g.platformAt(0, -700, 30), p, 'new platform not found by platformAt');
  assert.strictEqual(g.platformAt(0, -700, 30), brutePlatformAt(g.platforms, g.G.mode, g.G.world, 0, -700, 30));
  assert.strictEqual(g.platformAt(0, -700, 29), brutePlatformAt(g.platforms, g.G.mode, g.G.world, 0, -700, 29),
    'footY 29 must not reach a top-30 platform (top <= footY+0.55)');
  assert.strictEqual(g.platformAt(0, -700, 20), brutePlatformAt(g.platforms, g.G.mode, g.G.world, 0, -700, 20));
});

/* ---- benchmarks (printed; budgets fail before the fix) ---- */
function benchPlatformAt() {
  const h = loadGame();
  h.game.startGame();
  const g = h.game;
  let s = 12345;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const Q = [];
  for (let i = 0; i < 5000; i++) Q.push([rnd() * 24 - 12, -rnd() * 1410, rnd() * 50]);
  const runs = [];
  for (let r = 0; r < 3; r++) {
    const t = process.hrtime.bigint();
    for (const q of Q) g.platformAt(q[0], q[1], q[2]);
    runs.push(Number(process.hrtime.bigint() - t) / 1e6 / 5000 * 1000);
  }
  runs.sort((a, b) => a - b);
  return runs[1];
}
function benchPlayingStill() {
  const mins = [];
  for (let r = 0; r < 5; r++) {
    const h = loadGame();
    h.game.startGame();
    h.runSeconds(5, 60); // warmup
    const t = process.hrtime.bigint();
    h.runSeconds(10, 60);
    mins.push(Number(process.hrtime.bigint() - t) / 1e6 / 600);
  }
  mins.sort((a, b) => a - b);
  return mins[0];
}

const usPerCall = benchPlatformAt();
console.log('  BENCH platformAt median: ' + usPerCall.toFixed(1) + ' us/call (budget < 60; before fix ~225)');
check('benchmark: platformAt median < 60 us/call', () => {
  assert.ok(usPerCall < 60, 'platformAt median ' + usPerCall.toFixed(1) + ' us/call exceeds 60 us budget');
});

const msPerFrame = benchPlayingStill();
console.log('  BENCH playing-still min-of-5: ' + msPerFrame.toFixed(3) + ' ms/frame (informational only — no budget assert: this metric is VM-load dominated, observed before-fix min 2.72-7.39 ms/frame across runs; the platformAt benchmark above is the pass/fail gate)');

console.log(failures ? ('PP-116: ' + failures + ' check(s) failing') : 'PP-116: all checks pass');
process.exitCode = failures ? 1 : 0;
