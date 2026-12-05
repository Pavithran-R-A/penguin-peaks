'use strict';
/* WS-PPREPRO — PP-56 (brief PP-52): profile the cost of constructing
 * all levels at startup.
 * REPRO ONLY (measurement). Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp56-repro.js   (expect FAIL on d310b59)
 *
 * Evidence: app/index.html:1460-1474 builds ALL 9 levels at load —
 *   BUILT_LEVELS / BUILT_LEVELS_W4 / BUILT_LEVELS_W5 = LEVELS*.map(
 *     lv => buildLevel(normalizeLevel(lv), LEVEL_BUILDERS))
 * — before any world is entered; no lazy/streamed loading, no unload
 * path, and no prior profiling exists (docs/release/PERFORMANCE_REPORT.md
 * contains no startup-construction measurement; grep "startup" there
 * finds only the section stub). Measurement below (this Linux VM,
 * Node harness — NOT device/browser timing): median loadGame() over 5
 * runs, entity counts, heap. Verdict logic: streaming/unloading is
 * recommended ONLY if the measurement justifies it — at 9 levels it
 * does not (see numbers in the output); the risk is at the 24-level
 * target, where the same pattern builds 24 levels + ~200 fish up front.
 * Fix acceptance: a recorded startup profile (time + memory + counts)
 * in PERFORMANCE_REPORT.md, and streaming/unloading IF the 24-level
 * projection exceeds budget.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-56 (brief PP-52) repro — startup level-construction cost');

const times = [];
let sample = null;
for (let i = 0; i < 5; i++) {
  const t = Date.now();
  const h = loadGame();
  times.push(Date.now() - t);
  if (!sample) sample = h;
}
times.sort((a, b) => a - b);
const median = times[Math.floor(times.length / 2)];
const g = sample.game;
const counts = {
  levels: g.builtLevels.length + g.builtLevelsW4.length + g.builtLevelsW5.length,
  platforms: g.platforms.length,
  fishes: g.fishes.length,
  enemies: g.enemies.length,
  hazards: g.hazards.length,
  checkpoints: g.checkpoints.length,
  windZones: g.windZones.length,
};
console.log('  MEASURED loadGame() wall time (5 runs, ms): ' + times.join(', ') + ' — median ' + median + ' ms');
console.log('  MEASURED entities built at startup: ' + JSON.stringify(counts));
console.log('  MEASURED heap after load: ' + Math.round(process.memoryUsage().heapUsed / 1048576) + ' MB');
console.log('  NOTE: loadGame() includes Node vm parse of the 3921-line inline script + THREE stub; the buildLevel share is a subset of the median. Even so, the total is sub-second on this VM.');
const perf = fs.readFileSync(path.join(__dirname, '..', 'docs', 'release', 'PERFORMANCE_REPORT.md'), 'utf8');
console.log('  PERFORMANCE_REPORT.md mentions startup construction cost: ' + /startup/i.test(perf));

check('levels are built lazily (only the starting world at load)', () => {
  assert.strictEqual(counts.levels, 1,
    counts.levels + ' levels are built at startup (all 9: W1-3 + W4x3 + W5x3) before any world is entered');
});

check('a startup-construction profile exists in PERFORMANCE_REPORT.md', () => {
  assert.ok(/startup.*(ms|milliseconds|profile)|loadGame.*median/i.test(perf),
    'PERFORMANCE_REPORT.md has no measured startup-construction profile (time/memory/counts)');
});

console.log(failures ? ('PP-56 REPRODUCED: ' + failures + ' check(s) failing — all levels built at startup, no profile on record') : 'PP-56 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
