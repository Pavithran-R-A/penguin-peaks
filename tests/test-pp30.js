'use strict';
/* PP-30 (WS-A, Low) — HUD timer text rewritten every physics step.
 * step() writes elTimer.textContent = fmtTime(G.time) on every 1/60 s
 * step while playing (app/index.html:1602), even though the displayed
 * whole-second value only changes once a second — 60 DOM writes per
 * second for 1 visible change. (updateHUD's own write at line 735 is
 * event-driven and fine; the per-step write is the waste.)
 * Run: node tests/test-pp30.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-30 — HUD timer rewritten every physics step');

check('the timer DOM node is written at most twice per second of play', () => {
  const h = loadGame();
  const el = h.elsById.timer;
  let writes = 0;
  let v = el.textContent;
  Object.defineProperty(el, 'textContent', {
    configurable: true,
    get() { return v; },
    set(nv) { writes++; v = nv; },
  });
  h.game.startGame();
  h.runSeconds(1, 60);
  assert.ok(writes <= 2, 'timer textContent written ' + writes + ' times in 1 s of play (displayed value changes once)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
