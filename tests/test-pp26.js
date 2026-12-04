'use strict';
/* PP-26 / SEC-06 — window.__game ships in every build.
 * The test hook (winGame(), unlockAch(), live G/save) was exposed
 * unconditionally, so any page script — and any injected markup — had
 * full cheat control in production. Tests depend on it, so it is not
 * deleted: it is gated behind window.__PP_TEST_BUILD__ (set by the
 * harness by default, and by the live Electron check via CDP).
 * Alongside: main.js denies window-opening / navigation (SEC-03) and
 * denies all permission requests (SEC-04/SEC-07), and the
 * THIRD_PARTY_NOTICES.md licence pointer is corrected (SEC-10: the
 * Three.js licence is a trailer notice, not a header).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-26 test-build gate for window.__game');

check('production load exposes no window.__game, but the game still boots', () => {
  const h = loadGame({ testBuild: false, requireGame: false });
  assert.equal(h.sandbox.__game, undefined, 'window.__game is present in a production load');
  assert.equal(h.game, undefined, 'harness game object present in a production load');
  h.runFrames(10, 1 / 60); // the game loop runs without the hook
  assert.ok(!h.document.getElementById('startScreen').classList.contains('hidden'), 'start screen did not show in a production load');
  assert.equal(h.elsById.errBox.textContent, '', 'production load reported an error: "' + h.elsById.errBox.textContent + '"');
});

check('test build still exposes the full hook (control)', () => {
  const h = loadGame(); // harness sets __PP_TEST_BUILD__ by default
  assert.ok(h.game && h.game.G, 'test build lost window.__game');
  assert.equal(typeof h.game.winGame, 'function', 'winGame missing from the hook');
  assert.equal(typeof h.game.startGame, 'function', 'startGame missing from the hook');
  h.game.startGame();
  assert.equal(h.game.G.state, 'playing', 'game did not start in the test build');
});

check('explicit testBuild:true exposes the hook; testBuild:false hides it', () => {
  const on = loadGame({ testBuild: true });
  assert.ok(on.game && on.game.G, 'explicit testBuild:true did not expose the hook');
  const off = loadGame({ testBuild: false, requireGame: false });
  assert.equal(off.sandbox.__game, undefined, 'explicit testBuild:false still exposed the hook');
});

check('main.js denies window-opening, navigation and permissions (SEC-03/04/07)', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.ok(/setWindowOpenHandler/.test(main) && /deny/.test(main), 'no setWindowOpenHandler deny in main.js');
  assert.ok(/will-navigate/.test(main) && /preventDefault/.test(main), 'no will-navigate guard in main.js');
  assert.ok(/setPermissionRequestHandler/.test(main), 'no permission-request handler in main.js');
  assert.ok(/callback\(false\)/.test(main), 'permission handler does not deny');
});

check('THIRD_PARTY_NOTICES.md points at the real licence location (SEC-10)', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert.ok(!/license header inside/.test(doc), 'doc still claims a license header');
  assert.ok(/end of/.test(doc) && /three\.min\.js/.test(doc), 'doc does not point at the trailer notice');
});

if (failures) { console.log(`PP-26: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-26: ALL PASS');
