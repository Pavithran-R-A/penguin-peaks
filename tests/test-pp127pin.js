'use strict';
/* PP-127 soft spot (AUDIT-A, WS-FIX8) — fingerprint rules literals pin.
 *
 * campaignFingerprint() (app/index.html ~2754) hashes the whole
 * normalized level object plus a `rules` object. Most rules entries
 * are named constants (FIXED_DT, SPEED, COYOTE_TIME, ...) — if the
 * constant changes, the fingerprint changes with it. But four
 * entries are HAND-DUPLICATED literals:
 *   dashSpeed:25, dashTime:0.18, dashCooldown:0.9, slideSpeed:11
 * while the code holds the same values inline in step():
 *   G.dashT=0.18; G.dashCd=0.9; G.vel.x=G.dashDirX*25; (dashDirZ*25)
 *   var tSX=G.slideDirX*11, tSZ=G.slideDirZ*11;
 * If a code literal changes without updating the fingerprint object,
 * the revision does NOT change and records set on the new physics
 * stay stamped as the old revision — the exact failure PP-127 was
 * filed to prevent. The in-code comment documents this ("If a
 * literal changes, this object must change with it — that IS the
 * revision"); this test PINS it:
 *   1. the fingerprint object's four literals equal the step()
 *      code literals (a one-sided change fails here);
 *   2. the four literals equal their known values (a retune must
 *      update this test consciously, not silently);
 *   3. changing a fingerprint-object literal changes the live
 *      fingerprint (the object actually feeds the hash — a dead
 *      literal would pass check 1 while proving nothing);
 *   4. the live game really dashes at 25 u/s with a 0.18 s / 0.9 s
 *      timing and really slides toward 11 u/s (the code literals
 *      are behaviour, not dead numbers).
 * Run: node tests/test-pp127-pin.js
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

console.log('PP-127 pin — fingerprint rules literals match the step() code literals');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');

function num(s) { return parseFloat(s); }

check('fingerprint object literals equal the step() code literals', () => {
  const fp = SRC.match(/dashSpeed:(\d+(?:\.\d+)?),\s*dashTime:(\d+(?:\.\d+)?),\s*dashCooldown:(\d+(?:\.\d+)?),\s*slideSpeed:(\d+(?:\.\d+)?)/);
  assert.ok(fp, 'setup: the dashSpeed/dashTime/dashCooldown/slideSpeed object is not in campaignFingerprint() — the fingerprint no longer pins these rules at all');
  /* step() also RESETS the timers (G.dashT=0 / G.dashCd=0 in
     resetGame/clearTransientInput), so take the positive FIRE
     assignments, not the first textual match. */
  const fireValues = (re) => {
    const vals = [...SRC.matchAll(re)].map((m) => parseFloat(m[1])).filter((v) => v > 0);
    const uniq = [...new Set(vals)];
    assert.equal(uniq.length, 1, 'setup: expected exactly one positive fire value for ' + re + ', got ' + JSON.stringify(vals));
    return uniq[0];
  };
  const codeDashT = fireValues(/G\.dashT=(\d+(?:\.\d+)?)/g);
  const codeDashCd = fireValues(/G\.dashCd=(\d+(?:\.\d+)?)/g);
  const codeDashX = fireValues(/G\.dashDirX\*(\d+(?:\.\d+)?)/g);
  const codeDashZ = fireValues(/G\.dashDirZ\*(\d+(?:\.\d+)?)/g);
  /* The slide TARGET is one line: var tSX=G.slideDirX*11,
     tSZ=G.slideDirZ*11 — G.slideDirX* also appears in the
     jump-out-of-slide hop boost (×2.5), which is not the target. */
  const slideTarget = SRC.match(/var tSX=G\.slideDirX\*(\d+(?:\.\d+)?),\s*tSZ=G\.slideDirZ\*(\d+(?:\.\d+)?)/);
  assert.ok(slideTarget, 'setup: slide target line (var tSX=G.slideDirX*…) not found in step()');
  const codeSlideX = num(slideTarget[1]);
  const codeSlideZ = num(slideTarget[2]);
  assert.equal(num(fp[1]), codeDashX,
    'MISMATCH: fingerprint dashSpeed=' + fp[1] + ' but step() dashes at ' + codeDashX + ' u/s — a code retune did not update the fingerprint object, so the revision would not change');
  assert.equal(num(fp[1]), codeDashZ,
    'MISMATCH: fingerprint dashSpeed=' + fp[1] + ' but step() dashDirZ multiplier is ' + codeDashZ);
  assert.equal(num(fp[2]), codeDashT,
    'MISMATCH: fingerprint dashTime=' + fp[2] + ' but step() sets G.dashT=' + codeDashT);
  assert.equal(num(fp[3]), codeDashCd,
    'MISMATCH: fingerprint dashCooldown=' + fp[3] + ' but step() sets G.dashCd=' + codeDashCd);
  assert.equal(num(fp[4]), codeSlideX,
    'MISMATCH: fingerprint slideSpeed=' + fp[4] + ' but step() slides toward ' + codeSlideX + ' u/s');
  assert.equal(num(fp[4]), codeSlideZ,
    'MISMATCH: fingerprint slideSpeed=' + fp[4] + ' but step() slideDirZ multiplier is ' + codeSlideZ);
});

check('the pinned literals are the known values (25 / 0.18 / 0.9 / 11)', () => {
  const fp = SRC.match(/dashSpeed:(\d+(?:\.\d+)?),\s*dashTime:(\d+(?:\.\d+)?),\s*dashCooldown:(\d+(?:\.\d+)?),\s*slideSpeed:(\d+(?:\.\d+)?)/);
  assert.ok(fp, 'setup: fingerprint rules object not found');
  assert.equal(num(fp[1]), 25, 'dashSpeed is not 25 — if dash was retuned, update this pin + the fingerprint object together');
  assert.equal(num(fp[2]), 0.18, 'dashTime is not 0.18');
  assert.equal(num(fp[3]), 0.9, 'dashCooldown is not 0.9');
  assert.equal(num(fp[4]), 11, 'slideSpeed is not 11');
});

check('changing a fingerprint-object literal changes the live fingerprint', () => {
  const h = loadGame();
  const real = h.game.campaignFingerprint();
  assert.ok(/^pp1-[0-9a-f]{8}$/.test(real), 'setup: live fingerprint is not in pp1-xxxxxxxx form (' + real + ')');
  const mutatedName = '.pp127pin-mutated.html';
  const mutatedPath = path.join(__dirname, mutatedName);
  try {
    fs.writeFileSync(mutatedPath, SRC.replace('dashSpeed:25,', 'dashSpeed:26,'));
    const hm = loadGame({ file: path.join('tests', mutatedName) });
    const mutated = hm.game.campaignFingerprint();
    assert.notEqual(mutated, real,
      'the fingerprint did NOT change when dashSpeed 25 -> 26 in the rules object — the object is dead weight and the revision cannot detect a dash retune');
  } finally {
    if (fs.existsSync(mutatedPath)) fs.unlinkSync(mutatedPath);
  }
});

check('live dash really runs at 25 u/s for 0.18 s with a 0.9 s cooldown', () => {
  /* startGameAtWorld refuses a locked world on a fresh profile, so
     seed an unlocked save first (the test-pp71 pattern). */
  const h = loadGame({ save: JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  }) });
  const g = h.game, G = g.G;
  g.startGameAtWorld(3);
  assert.equal(G.hasDash, true, 'setup: World 3 start did not grant dash');
  h.keyDown('KeyW');
  h.runFrames(30, 1 / 60); // moving before the dash, so the dash has a direction
  h.keyDown('ShiftLeft');
  h.runFrames(1, 1 / 60);
  assert.ok(G.dashT > 0 && G.dashT <= 0.18, 'dash did not fire (dashT=' + G.dashT + ')');
  assert.ok(G.dashCd > 0 && G.dashCd <= 0.9, 'dash cooldown is not in (0, 0.9] (dashCd=' + G.dashCd + ')');
  const speed = Math.hypot(G.vel.x, G.vel.z);
  assert.ok(Math.abs(speed - 25) < 0.01, 'dash velocity is ' + speed.toFixed(3) + ' u/s, not 25 — the code literal and the fingerprint object disagree about dashSpeed');
});

check('live slide really accelerates toward 11 u/s', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyS');
  h.runSeconds(1, 60);
  const runSpeed = Math.hypot(h.game.G.vel.x, h.game.G.vel.z);
  assert.ok(runSpeed > 6.5, 'setup: did not reach run speed first (' + runSpeed + ')');
  h.keyDown('KeyX');
  h.runSeconds(0.3, 60);
  assert.ok(h.game.G.sliding, 'setup: slide did not engage while moving with X held');
  h.runSeconds(1, 60);
  const slideSpeed = Math.hypot(h.game.G.vel.x, h.game.G.vel.z);
  assert.ok(slideSpeed > 10 && slideSpeed < 11.1,
    'slide speed is ' + slideSpeed.toFixed(2) + ' u/s after 1 s of sliding — expected to approach 11, not ' + slideSpeed.toFixed(2));
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
