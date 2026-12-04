'use strict';
/* PP-36 (WS-A, Low) — stallSeconds under-reports stalls over 1 s.
 * loop() caps one frame's backlog at 1.0 s (app/index.html:1711) and
 * records only the part of that 1.0 s the 30-step cap leaves over
 * (line 1715). A 5 s stall (debugger pause, app suspend, 0.2 FPS
 * hitch) therefore records stallSeconds=0.5 while 4.5 s simply
 * vanishes from every clock: not in G.time, not in stallSeconds. The
 * PP-02 comment promises the excess is "recorded in G.stallSeconds as
 * an explicit performance interruption instead of silently losing it" —
 * that promise only holds for stalls under 1 s per frame. The speedrun
 * timer itself stays correct (it never gains the lost time); only the
 * interruption accounting is wrong. See also PP-13.
 * Run: node tests/test-pp36.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-36 — stall accounting drops time beyond the 1 s cap');

check('a 5 s frame stall is fully accounted for in stallSeconds', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.frame(5); // one frame that took 5 real seconds
  assert.ok(h.game.G.stallSeconds >= 4.5,
    '5 s stall recorded only ' + h.game.G.stallSeconds.toFixed(2) + ' s in stallSeconds; the rest is silently unaccounted');
});

check('the speedrun timer does not gain the stalled time (sanity)', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const t0 = h.game.G.time;
  h.frame(5);
  assert.ok(h.game.G.time - t0 < 1, 'timer gained stalled time: ' + (h.game.G.time - t0).toFixed(2) + ' s');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
