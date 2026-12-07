'use strict';
/* PP-117 (WS-CX, Medium) — Level teach banners never dismiss.
 *
 * maybeShowTeach() showed every level teach with ms=0, and showTeach()
 * only arms its auto-hide timer when ms is truthy — so a level intro
 * banner (W1-L2 "Sunset Stroll", W1-L3, W4-L1, ...) stayed at
 * opacity 1 for the WHOLE level: it was only replaced by the next
 * level's teach or hidden by a reset / a double-jump / dash use.
 * Reproduced in the harness: W1-L3's teach was still opacity 1 after
 * 10 s of play in the level. A 560 px banner across the top-centre of
 * the view for an entire level is clutter, not teaching.
 *
 * Fix: maybeShowTeach() passes TEACH_AUTO_HIDE_MS (10 s) — long
 * enough to read a ~30-word banner, short enough to clear the view.
 * The NEW MOVE grant teaches (completeLevel / end checkpoint) keep
 * ms=0 on purpose: they persist until the player actually uses the
 * move, which is what dismisses them (hideTeach on double-jump/dash).
 *
 * This test is async: the auto-hide is a real setTimeout, so the test
 * waits ~13 s of wall time for the 10 s timer (slack for a loaded VM).
 * Run: node tests/test-pp117.js — EXPECTED: PASS on fixed source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

const FPS = 60;
let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Minimal walkTo-style driver (tests/proof-w123.cjs pattern): clamp
 * steering to the current platform's edge and auto-jump across gaps. */
function makeDriver(h) {
  const G = h.game.G;
  const held = new Set();
  let frames = 0, lastJumpFrame = -1000;
  function hold(c) { if (!held.has(c)) { h.keyDown(c); held.add(c); } }
  function release(c) { if (held.has(c)) { h.keyUp(c); held.delete(c); } }
  function releaseAll() { [...held].forEach(release); }
  function frame(n) {
    for (let i = 0; i < n; i++) { h.runFrames(1, 1 / FPS); frames++; if (G.state === 'over' || G.state === 'won') return false; }
    return true;
  }
  function pressSpace() { hold('Space'); frame(24); release('Space'); }
  function steer(tx, tz, jumpY) {
    const dx = tx - G.pos.x, dz = tz - G.pos.z;
    if (dz < -0.3) hold('KeyW'); else release('KeyW');
    if (dz > 0.3) hold('KeyS'); else release('KeyS');
    if (dx < -0.3) hold('KeyA'); else release('KeyA');
    if (dx > 0.3) hold('KeyD'); else release('KeyD');
    if (jumpY !== undefined && jumpY > G.pos.y + 0.4 && G.grounded) h.pressKey('Space');
    return Math.hypot(dx, dz);
  }
  function goto(tx, ty, tz, maxFrames) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    let n = 0;
    const limit = maxFrames || 60 * 30;
    while (n < limit) {
      if (!frame(1)) return false;
      n++;
      const cur = h.game.platformAt(G.pos.x, G.pos.z, G.pos.y);
      const targetPlat = h.game.platformAt(tx, tz, G.pos.y + 3);
      let sx = tx, sz = tz;
      if (cur && targetPlat && cur !== targetPlat) {
        sx = clamp(tx, cur.x - cur.w / 2 + 0.4, cur.x + cur.w / 2 - 0.4);
        sz = clamp(tz, cur.z - cur.d / 2 + 0.4, cur.z + cur.d / 2 - 0.4);
        if (G.grounded && Math.hypot(sx - G.pos.x, sz - G.pos.z) < 0.6 && frames - lastJumpFrame > 20) {
          steer(tx, tz); frame(4); pressSpace(); lastJumpFrame = frames;
        }
      }
      // Arrival radius (0.45) must stay SMALLER than the auto-jump
      // radius (0.6): otherwise the driver "arrives" at the current
      // platform's edge without ever jumping the gap (proof-w123
      // uses 0.45 for exactly this reason).
      if (steer(sx, sz, ty) < 0.45 && G.grounded) { releaseAll(); frame(10); return true; }
      if (G.pos.y < -9) { releaseAll(); return false; }
    }
    releaseAll(); return false;
  }
  return { frame, goto };
}

(async () => {
  console.log('PP-117 — level teach banners auto-hide');
  const h = loadGame();
  const G = h.game.G;
  const d = makeDriver(h);
  const opacity = () => h.document.getElementById('teach').style.opacity;

  h.game.startGame();
  // Complete W1-L1 (all 8 fish, then the goal checkpoint) to enter L2,
  // whose level teach is the banner under test.
  const fish = [[-5, 1, 4], [5, 1, 0], [0, 1, -4], [0, 1, -9.5], [-3.5, 1.6, -17], [3.5, 2.1, -24], [-2, 2.2, -31], [2.5, 2.2, -34]];
  for (const f of fish) assert.ok(d.goto(f[0], f[1], f[2]), 'could not reach L1 fish ' + f);
  assert.ok(d.goto(3.8, 1.2, -29), 'could not reach L1 goal');
  d.frame(30);
  assert.ok(G.levelsDone['world1-level1'], 'L1 did not complete');
  assert.equal(G.levelId, 'world1-level2', 'did not chain to L2, levelId=' + G.levelId);

  await check('L2 level teach shows on entry', () => {
    assert.equal(opacity(), 1, 'teach opacity is ' + opacity() + ', expected 1');
    assert.equal(h.document.getElementById('teachTitle').textContent, '🌅 Sunset Stroll');
  });
  await check('L2 level teach auto-hides within ~13 s of wall time', async () => {
    await sleep(13000);
    assert.equal(opacity(), 0, 'teach opacity is ' + opacity() + ' after 13 s, expected 0');
  });
  // Control: a showTeach(..., 0) banner (the new-move grant path) must
  // NOT auto-hide — persistence-until-used is deliberate there.
  await check('ms=0 teach stays visible (new-move grant behaviour unchanged)', async () => {
    h.game.showTeach('🦘 NEW MOVE — Double Jump!', 'test control banner', 0);
    assert.equal(opacity(), 1);
    await sleep(1500);
    assert.equal(opacity(), 1, 'ms=0 teach hid on its own');
  });

  console.log(failures === 0 ? 'PP-117 PASS' : 'PP-117 FAIL (' + failures + ' failures)');
  process.exitCode = failures ? 1 : 0;
})().catch((e) => { console.log('  FAIL harness error: ' + (e && e.message)); process.exitCode = 1; });
