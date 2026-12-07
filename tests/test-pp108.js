'use strict';
/* PP-108 (WS-AUDIT2, High) — Malformed binding tables reach the input
 * mapping functions without full validation.
 * sanitizeBindings() (src/saveStore.js, inlined in app/index.html) only
 * checks that each code is a real KeyboardEvent.code. It does NOT:
 *  - drop unknown actions (an extra key survives load untouched);
 *  - reject a non-array value for an action;
 *  - reject a code bound to two actions (last writer wins in the
 *    code->action map, the other action silently loses the key);
 *  - reject reserved keys (KeyR/KeyC/KeyT/KeyO/Enter) that setBinding()
 *    refuses interactively (PP-16/PP-96).
 * Consequences, all reproduced below: an unknown action with a
 * non-array value throws inside InputState._buildCodeMap() at boot, so
 * the game fails to load at all; an unknown action (or a duplicate
 * code) shadows a real action's key in the map, so Space stops jumping
 * with no error; a jump bound to KeyR leaves the player with no
 * working jump key (Space unbound, KeyR restarts instead).
 * Run: node tests/test-pp108.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { SaveStore, SAVE_KEY } = require('../src/saveStore');
const { InputState, defaultBindings } = require('../src/input');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const s = Object.assign({}, seed || {});
  return { getItem(k) { return k in s ? s[k] : null; },
    setItem(k, v) { s[k] = String(v); }, removeItem(k) { delete s[k]; } };
}
function validSave(mut) {
  const s = { schemaVersion: 3, bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0,
    ach: {}, settings: { quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8,
    muted: false, reduceShake: false, reduceFlash: false, bindings: defaultBindings() },
    unlockedWorld: 1, worldBest: { 1: null, 2: null, 3: null }, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {}, bestTimeCampaign: null, legacyBestTimes: [], legacyWorldBests: [] };
  if (mut) mut(s);
  return JSON.stringify(s);
}

console.log('PP-108 — malformed binding tables');

/* TEST CORRECTION (WS-FIX2, PP-108 fix): the first check originally
 * asserted that `new InputState()` THROWS on an unknown action with a
 * string value — the pre-fix behaviour that failed the boot. The fix
 * makes _buildCodeMap() defensive (unknown actions / non-array values
 * are skipped, so a raw table can never fail the boot either), so the
 * check now asserts the fixed behaviour: no throw, and the unknown
 * action never reaches the code map. The load-path checks below are
 * unchanged (sanitize() strips the action before InputState sees it).
 */
check('unknown action with a non-array value is ignored by the code map (no boot failure)', () => {
  const b = defaultBindings(); b.evilAction = 'Space';
  const st = new InputState(b);
  st.keyDown('Space');
  assert.ok(st.hasQueuedJump(), 'unknown action with a string value shadowed the real jump mapping');
});

check('load() strips unknown actions / non-array binding values before the game builds its input state', () => {
  const raw = validSave((s) => { s.settings.bindings.evilAction = 'Space'; });
  const res = new SaveStore(memStore({ [SAVE_KEY]: raw })).load();
  assert.equal(res.status, 'ok', 'setup: save did not load, status=' + res.status);
  assert.equal(res.data.settings.bindings.evilAction, undefined,
    'unknown action survived sanitize() into the loaded bindings');
  assert.doesNotThrow(() => new InputState(res.data.settings.bindings),
    'InputState threw on the loaded bindings');
});

check('the game boots with an unknown-action binding table in the save', () => {
  assert.doesNotThrow(() => loadGame({ save: validSave((s) => { s.settings.bindings.evilAction = 'Space'; }) }),
    'game failed to boot on a save with an unknown binding action');
});

check('a code bound to two actions must not silently unbind one of them (duplicate Space)', () => {
  const b = defaultBindings(); b.dash = ['Space']; // jump already has Space
  const st = new InputState(b);
  st.keyDown('Space');
  assert.ok(st.hasQueuedJump(), 'Space queued a dash, not a jump — jump is silently unbound by the duplicate');
});

check('in the real game, a duplicate Space binding leaves Space unable to jump', () => {
  const h = loadGame({ save: validSave((s) => { s.settings.bindings.dash = ['Space']; }) });
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(3, 1 / 60);
  assert.ok(h.game.G.vy > 1, 'Space did nothing: vy=' + h.game.G.vy + ' while grounded (jump is dead)');
  h.keyUp('Space');
});

check('a reserved key (KeyR) in a saved binding must be rejected on load, like setBinding() rejects it', () => {
  const b = defaultBindings(); b.jump = ['KeyR'];
  const st = new InputState(b);
  st.keyDown('KeyR');
  assert.ok(!st.hasQueuedJump(), 'reserved KeyR reached the jump mapping (setBinding would refuse it)');
});

check('in the real game, jump rebound to KeyR leaves no working jump key', () => {
  const h = loadGame({ save: validSave((s) => { s.settings.bindings.jump = ['KeyR']; }) });
  h.game.startGame();
  h.keyDown('Space'); // Space is no longer bound to anything
  h.runFrames(3, 1 / 60);
  const vyAfterSpace = h.game.G.vy;
  h.keyUp('Space');
  assert.ok(vyAfterSpace > 1, 'Space does not jump (vy=' + vyAfterSpace + ') and KeyR restarts instead — no key jumps');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
