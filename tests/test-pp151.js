'use strict';
/* PP-151 (High) — Application lifecycle recovery (WS-NEW6).
 *
 * main.js had no handling for startup rejection, renderer-process
 * termination, unresponsive windows or GPU initialization failure:
 * app.whenReady().then(createWindow) had no rejection handler and
 * no webContents lifecycle listener existed (reproduced 2026-12-08
 * on base c73396a: grep finds no render-process-gone / unresponsive
 * / whenReady catch in main.js — only the GPU-diagnostics .catch).
 *
 * FIX (main.js): whenReady rejection + window-creation failure are
 * caught, logged and shown the customer-facing recovery
 * instructions, then quit; 'render-process-gone' reloads the
 * renderer at most MAX_RENDERER_RELOADS (2) times per session and
 * then shows the recovery instructions instead of looping forever
 * (a clean exit never counts); 'unresponsive' offers an async
 * reload-or-wait choice; every event is logged to the console and
 * to <userData>/lifecycle.log (capped, best-effort). Recovery NEVER
 * resets or deletes player saves — nothing in main.js touches the
 * save at all.
 *
 * HONEST LIMIT: real-OS failure injection (killing the GPU process,
 * forcing a renderer OOM/crash) cannot be exercised headlessly in
 * this VM — that verification is owner/CI-gated (owner action 19).
 * These checks pin the handlers, the crash-loop cap, the recovery
 * wording and the no-save-deletion rule; the live boot itself is
 * covered by tests/live-electron-check.cjs.
 * Run: node tests/test-pp151.js
 */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const mainJs = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

console.log('PP-151 — application lifecycle recovery');

check('main.js parses (node --check)', () => {
  execFileSync('node', ['--check', path.join(__dirname, '..', 'main.js')], { stdio: 'pipe' });
});

check('startup rejection is caught (whenReady catch + window-creation try/catch)', () => {
  assert.ok(/app\.whenReady\(\)\.then\([\s\S]*?\)\.catch\(/.test(mainJs), 'no .catch on the whenReady chain');
  assert.ok(/window-create-failed/.test(mainJs), 'window-creation failure is not logged/handled');
  assert.ok(/startup-failed/.test(mainJs), 'startup failure is not logged/handled');
});

check('renderer-process termination is handled with a reload cap (crash-loop protection)', () => {
  assert.ok(mainJs.includes("webContents.on('render-process-gone'"), 'no render-process-gone handler');
  assert.ok(/MAX_RENDERER_RELOADS\s*=\s*2/.test(mainJs), 'no reload cap (MAX_RENDERER_RELOADS = 2)');
  assert.ok(/clean-exit/.test(mainJs), 'a clean exit must never count as a crash');
  assert.ok(/rendererCrashCount\s*\+=\s*1/.test(mainJs), 'crash count is not tracked');
  assert.ok(/kept stopping/.test(mainJs), 'no crash-loop exhaustion message');
});

check('unresponsive windows offer reload-or-wait (async, never a blocking dialog)', () => {
  assert.ok(mainJs.includes("webContents.on('unresponsive'"), 'no unresponsive handler');
  assert.ok(/showMessageBox/.test(mainJs), 'unresponsive path shows no choice dialog');
  assert.ok(/Reload window/.test(mainJs), 'no Reload option');
  assert.ok(/Wait a little longer/.test(mainJs), 'no Wait option');
});

check('recovery instructions are customer-facing and name concrete next steps', () => {
  assert.ok(/recoveryMessage/.test(mainJs), 'no recovery-message helper');
  assert.ok(/PP_SOFTWARE_RENDERING=1/.test(mainJs), 'recovery does not name the software-rendering compat mode');
  assert.ok(/saved progress is safe/i.test(mainJs), 'recovery does not reassure about the save');
  assert.ok(/lifecycle\.log/.test(mainJs), 'recovery does not name the diagnostics log');
});

check('diagnostic logging is controlled (console + capped lifecycle.log, best-effort)', () => {
  assert.ok(/logLifecycle/.test(mainJs), 'no lifecycle logger');
  assert.ok(/lifecycle\.log/.test(mainJs), 'no lifecycle log file');
  assert.ok(/256 \* 1024/.test(mainJs), 'the diagnostics log is not capped');
});

check('recovery NEVER resets or deletes player saves', () => {
  assert.ok(!/removeItem|unlinkSync|rmSync|rmdirSync/.test(mainJs), 'main.js contains a save-deleting call');
  assert.ok(/never deletes or resets saves/i.test(mainJs), 'the no-save-deletion rule is not stated in main.js');
  assert.ok(!/localStorage/.test(mainJs), 'main.js must not touch localStorage at all');
});

check('GPU diagnostics failure is still logged (startup path)', () => {
  assert.ok(/GPU diagnostics failed/.test(mainJs), 'GPU diagnostics failure logging lost');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-151 CHECKS PASSED');
