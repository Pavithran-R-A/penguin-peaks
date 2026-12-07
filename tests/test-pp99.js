'use strict';
/* PP-99 (WS-REVAL, Low) — Slider adjustments do repeated synchronous
 * persistence writes.
 *
 * The three settings sliders wire 'input' straight to persist()
 * (app/index.html:3132-3134):
 *   wire('setMusic','input',function(e){ saveData.settings.musicVol=...;
 *     persist(); ... applyLiveSettings(); });
 * Every tick of a drag is a synchronous localStorage write
 * (JSON.stringify of the whole save + setItem, twice per persist once
 * a backup exists) on the input-event path — a drag across the slider
 * fires dozens of blocking writes, and a slow/quota-full storage can
 * stall the drag itself. The value must still apply live on every
 * tick (applyLiveSettings); only the PERSISTENCE needs debouncing
 * (write once when the drag settles / on change, flush on panel close).
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp99-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-99 — slider adjustments do repeated synchronous persistence writes');

/* Dispatch `ticks` synthetic slider input events (a drag) and count
 * synchronous primary-save writes. */
function dragSlider(h, id, ticks) {
  const el = h.document.getElementById(id);
  let primaryWrites = 0;
  let totalWrites = 0;
  const origSet = h.ls.setItem.bind(h.ls);
  h.ls.setItem = function (k, v) {
    totalWrites++;
    if (k === 'penguinPeaksSaveV1') primaryWrites++;
    return origSet(k, v);
  };
  try {
    for (let i = 0; i < ticks; i++) {
      el.value = String(50 + i); // 50..59: a 10-tick drag
      el.dispatch('input', { target: el });
    }
  } finally {
    h.ls.setItem = origSet;
  }
  return { primaryWrites, totalWrites };
}

/* NOTE: do NOT open Settings in this test. renderSettingsPanel() runs
 * once at boot (app/index.html:4757) and again on open (:3047); in a
 * real browser the re-render replaces the slider elements, but the
 * harness DOM stub keeps the same element objects, so opening the
 * panel would attach a SECOND 'input' listener and double the counted
 * writes. The boot render alone wires each slider exactly once, which
 * matches the real browser: 1 persist per tick. */
check('a 10-tick Music slider drag performs at most 1 primary save write', () => {
  const h = loadGame();
  const r = dragSlider(h, 'setMusic', 10);
  console.log('  (10-tick drag: ' + r.primaryWrites + ' primary writes, ' + r.totalWrites + ' total setItem calls)');
  assert.ok(r.primaryWrites <= 1,
    '10 slider ticks wrote the primary save ' + r.primaryWrites + ' times (synchronous persist per tick)');
});

check('a 10-tick SFX slider drag performs at most 1 primary save write', () => {
  const h = loadGame();
  const r = dragSlider(h, 'setSfx', 10);
  console.log('  (10-tick drag: ' + r.primaryWrites + ' primary writes, ' + r.totalWrites + ' total setItem calls)');
  assert.ok(r.primaryWrites <= 1,
    '10 slider ticks wrote the primary save ' + r.primaryWrites + ' times (synchronous persist per tick)');
});

check('CONTROL: the dragged value still applies live on every tick', () => {
  const h = loadGame();
  const el = h.document.getElementById('setMusic');
  el.value = '91';
  el.dispatch('input', { target: el });
  assert.ok(Math.abs(h.game.settings.musicVol - 0.91) < 1e-9,
    'slider input did not apply live (musicVol=' + h.game.settings.musicVol + ')');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
