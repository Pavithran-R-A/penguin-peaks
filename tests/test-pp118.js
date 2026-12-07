'use strict';
/* PP-118 (WS-CX, Medium) — The first level has no in-level teach.
 *
 * World 1 Level 1 — the very first thing a paying customer plays —
 * shipped with NO teach copy at all (every other L1/L2/L3 in Worlds
 * 1-3 that introduces something has one, and the move-intro levels
 * W2-L1/W3-L1 get theirs from the end-checkpoint grant). The only
 * jump instruction was the static title-screen keys line and the
 * bottom help bar. Yet the first gap (1.5 u, at z≈-5.5, ~2 s of
 * walking from spawn) already needs a jump: a new player who just
 * walks forward falls off, loses a heart ("Splash! Back to the
 * checkpoint"), and can repeat that three times into a GAME OVER
 * before ever learning Space jumps — reproduced in the harness.
 *
 * Fix (data + one hook): world1-level1.json gains a welcome teach
 * ("Welcome to Penguin Peaks!" — move, jump the gaps, collect all 8
 * fish, reach the checkpoint flag), and resetGame(true) shows the
 * run's first level's teach when a run actually starts playing, so
 * the adventure start shows it (startGameAtWorld already had its own
 * call; the title return uses resetGame(false) and stays teach-free).
 *
 * Control: W2-L1 and W3-L1 must STILL have no level teach — their
 * double-jump / dash grant teaches are shown by completeLevel and a
 * level teach there would overwrite the move banner on entry.
 * Run: node tests/test-pp117.js — EXPECTED: PASS on fixed source.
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

console.log('PP-118 — first level teaches the player');
const repo = path.join(__dirname, '..');

check('world1-level1.json carries a welcome teach (title + body)', () => {
  const lv = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', 'world1-level1.json'), 'utf8'));
  assert.ok(lv.teach, 'no teach on world1-level1.json');
  assert.ok(typeof lv.teach.title === 'string' && lv.teach.title.trim(), 'teach.title empty');
  assert.ok(typeof lv.teach.body === 'string' && lv.teach.body.trim(), 'teach.body empty');
  assert.match(lv.teach.body, /jump/i, 'teach body never says jump');
  assert.match(lv.teach.body, /8 fish/, 'teach body never says 8 fish');
});

check('adventure start shows the welcome teach', () => {
  const h = loadGame();
  h.game.startGame();
  assert.equal(h.document.getElementById('teach').style.opacity, 1, 'teach not visible at adventure start');
  assert.match(h.document.getElementById('teachTitle').textContent, /Welcome/, 'teach title is not the welcome: ' + h.document.getElementById('teachTitle').textContent);
});

check('world-mode start of World 1 shows the welcome teach', () => {
  const h = loadGame();
  h.game.startGameAtWorld(1);
  assert.equal(h.document.getElementById('teach').style.opacity, 1, 'teach not visible at world-mode start');
});

check('R restart re-shows the welcome teach (fresh run, fresh teach)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.showTeach('x', 'y', 0); // overwrite it, then hide it
  h.document.getElementById('teach').style.opacity = 0;
  h.pressKey('KeyR');
  assert.equal(h.document.getElementById('teach').style.opacity, 1, 'teach not re-shown after R restart');
  assert.match(h.document.getElementById('teachTitle').textContent, /Welcome/);
});

check('return to title shows NO teach (title screen stays clean)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.returnToTitle();
  assert.equal(h.document.getElementById('teach').style.opacity, 0, 'teach visible on the title screen');
});

check('move-intro levels still have no level teach (grant banner wins)', () => {
  const h = loadGame();
  assert.equal(h.game.levelById('world2-level1').teach, undefined, 'W2-L1 gained a level teach — it would overwrite the double-jump grant');
  assert.equal(h.game.levelById('world3-level1').teach, undefined, 'W3-L1 gained a level teach — it would overwrite the dash grant');
});

console.log(failures === 0 ? 'PP-118 PASS' : 'PP-118 FAIL (' + failures + ' failures)');
process.exitCode = failures ? 1 : 0;
