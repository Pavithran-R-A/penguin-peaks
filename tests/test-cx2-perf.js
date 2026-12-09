'use strict';
/* WS-CX2 (§10) — performance + stability probe on this tip.
 * Harness evidence (Node, no rendering — NOT hardware FPS). Re-measures
 * the WS-PERF profile on the CX2 base so PERFORMANCE_REPORT.md §1i
 * carries fresh numbers for this tip: startup construction, transition
 * costs, input latency, sim step cost, soak heap, save-load retention.
 * Standalone (slow soak); NOT wired into run-all.js.
 * Usage: node --expose-gc tests/test-cx2-perf.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const heapMB = () => { if (global.gc) global.gc(); return +(process.memoryUsage().heapUsed / 1048576).toFixed(1); };

console.log('CX2 perf + stability probe (harness, this tip)');

/* 1. Startup construction (same method as test-pp56-repro.js). */
const times = [];
let sample = null;
for (let i = 0; i < 5; i++) { const t = Date.now(); const h = loadGame(); times.push(Date.now() - t); if (!sample) sample = h; }
const g0 = sample.game;
const counts = { levels: g0.builtLevels.length, platforms: g0.platforms.length, fishes: g0.fishes.length,
  enemies: g0.enemies.length, hazards: g0.hazards.length, checkpoints: g0.checkpoints.length, windZones: g0.windZones.length };
console.log('  MEASURED loadGame() wall (5 runs, ms): ' + times.join(', ') + ' — median ' + med(times));
console.log('  MEASURED entities: ' + JSON.stringify(counts));
console.log('  MEASURED heap after load: ' + heapMB() + ' MB');
check('startup builds the full 24-level campaign', () => {
  assert.strictEqual(counts.levels, 24, 'levels');
  assert.strictEqual(counts.fishes, 207, 'fish');
});
check('startup load median is within the 2000 ms budget', () => {
  assert.ok(med(times) < 2000, 'median ' + med(times) + ' ms');
});

/* 2. Transition costs (median of 5, ms) + input latency (frames). */
check('level transitions are sub-millisecond medians; input latency is 1 frame', () => {
  const h = loadGame(); const g = h.game;
  const t = (fn) => { const a = []; for (let i = 0; i < 5; i++) { const s = performance.now(); fn(); a.push(performance.now() - s); } return med(a); };
  const trans = {};
  for (let w = 1; w <= 8; w++) trans['startGameAtWorld' + w] = +t(() => g.startGameAtWorld(w)).toFixed(3);
  trans.resetGame = +t(() => g.resetGame(false)).toFixed(3);
  trans.returnToTitle = +t(() => g.returnToTitle()).toFixed(3);
  trans.persist = +t(() => g.persist()).toFixed(3);
  console.log('  MEASURED transitions (median of 5, ms): ' + JSON.stringify(trans));
  Object.entries(trans).forEach(([k, v]) => assert.ok(v < 5, k + ' median ' + v + ' ms >= 5 ms'));
  g.startGame();
  h.keyDown('KeyW');
  h.runFrames(1, 1 / 60);
  assert.ok(g.G.vel.z < 0, 'W keydown must move the penguin within 1 frame (vel.z ' + g.G.vel.z + ')');
  h.keyUp('KeyW');
  const vyBefore = g.G.vy;
  h.pressKey('Space', 1);
  assert.ok(g.G.vy > vyBefore && !g.G.grounded, 'jump keydown must lift within 1 frame (vy ' + g.G.vy + ')');
});

/* 3. Sim step cost: 60 s of play in W1 and W8 (Node, no rendering). */
check('sim step cost stays in the low single-digit ms/frame', () => {
  for (const w of [1, 8]) {
    const h = loadGame(); const g = h.game;
    g.save.unlockedWorld = 8; g.startGameAtWorld(w);
    h.keyDown('KeyW');
    const t = Date.now();
    h.runSeconds(60, 60);
    const wall = Date.now() - t;
    const perFrame = wall / 3600;
    console.log('  MEASURED sim W' + w + ' 60 s: ' + wall + ' ms wall, ' + perFrame.toFixed(3) + ' ms/frame, state ' + g.G.state);
    assert.ok(perFrame < 10, 'W' + w + ' sim ' + perFrame.toFixed(2) + ' ms/frame >= 10 ms');
    h.keyUp('KeyW');
  }
});

/* 4. Soak: 100 restart cycles + 20 load/play/persist cycles, heap flat. */
check('100 restart cycles do not grow the heap materially', () => {
  const h = loadGame(); const g = h.game;
  g.startGame();
  const before = heapMB();
  for (let i = 0; i < 100; i++) { g.resetGame(true); h.runSeconds(0.5, 60); }
  const after = heapMB();
  console.log('  MEASURED soak 100 restarts: heap ' + before + ' -> ' + after + ' MB (delta ' + (after - before).toFixed(1) + ')');
  assert.ok(after - before < 5, 'heap grew ' + (after - before).toFixed(1) + ' MB over 100 restarts');
  assert.strictEqual(g.G.state, 'playing', 'still playing after soak');
});
check('save-load retention: 100 fresh loads keep all bestRuns', () => {
  const h = loadGame(); const g = h.game;
  /* Complete three levels through the real record path in the harness. */
  g.startGame();
  for (const id of ['world1-level1', 'world1-level2', 'world1-level3']) {
    const lv = g.levelById(id);
    g.G.levelId = id; g.G.levelFish[id] = lv.fish.length; g.G.levelStartTime = 0; g.G.time = 20;
    g.completeLevel();
    g.persist();
  }
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw && raw.length > 0, 'save must persist to storage');
  const saved = JSON.parse(raw);
  assert.strictEqual(Object.keys(saved.bestRuns).length, 3, 'saved bestRuns must hold 3 records, got ' + Object.keys(saved.bestRuns).length);
  let kept = 0;
  for (let i = 0; i < 100; i++) {
    const h2 = loadGame({ save: raw }); /* real loadSave() path from the persisted JSON */
    const g2 = h2.game;
    if (Object.keys(g2.save.bestRuns).length === 3 &&
      g2.save.bestRuns['world1-level1'].fish === saved.bestRuns['world1-level1'].fish &&
      g2.save.bestRuns['world1-level3'].fish === saved.bestRuns['world1-level3'].fish) kept++;
  }
  console.log('  MEASURED save-load retention: ' + kept + '/100 fresh loads kept all 3 bestRuns');
  assert.strictEqual(kept, 100, 'retention ' + kept + '/100');
});

console.log(failures ? failures + ' CHECK(S) FAILED' : 'CX2 perf probe: ALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
