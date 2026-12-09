'use strict';
/* PP-132 (WS-REPRO125; fix wave owns the fix) — Remaining World 4 proof failures.
 *
 * The final prover report (docs/release/PROVER_REPORT.md, "Known
 * owed items", proof-w4) documents three remaining failures on the
 * fixed tip, all dispositioned but none a campaign blocker (the
 * 3-seed campaign prover collects 207/207 on other phases):
 *   (a) `mp` 3/4 — the "mid southbound" waited phase fails at the
 *       BOARDING jump: the wait drifts ~1.2 s (the bridge jump
 *       from safe entry pad #0; staging platform #2 is collapsing
 *       ice, 0.8 s crack, so the penguin cannot wait on it), the
 *       boarding lands at the exact south extreme (mpZ -537.02)
 *       where the platform is about to recede north; the double
 *       jump's ballistic apex (rise +3.83) + the 0.6 snap window
 *       gives max rise 4.43 against the 4.3 boarding rise (margin
 *       0.13), and jumpToMP steering overshoots the moving land
 *       point (apex 0.93 u south of the platform's south edge,
 *       y 5.73 vs top 6.2).
 *   (b) `zero` FAIL — seed-12345 run finishes hearts=2: the heart
 *       is lost in L1 at the `crab-cond-wait[world4-level1#0]` leg
 *       (the wait position sits in the crab's patrol).
 *   (c) `death` L3 FAIL — the third deliberate fall with 1 heart
 *       is fatal (game over, no respawn): the same L1 crab-wait
 *       heart loss depletes hearts before L3, so the L3 death
 *       block (which plays L1+L2 first, unlike the fresh L1/L2
 *       blocks) starts L3 with 1 heart. Same root cause as (b).
 *
 * CLASSIFICATION (this repro's determination):
 *   (a) LEVEL-DESIGN MARGINALITY (game-side, not a harness bug):
 *       a 0.13 u boarding margin at one patrol phase, reachable
 *       only via a collapsing-ice staging platform the penguin
 *       cannot wait on. A human waits for an approaching phase
 *       and boards reliably, and the campaign prover succeeds on
 *       its phases — so this is marginal-by-design at this phase,
 *       not broken; but it must NOT be dismissed solely because
 *       a scripted campaign succeeded under another phase. The
 *       fix wave should widen the margin or the wait (e.g. a
 *       non-collapsing staging point or a slower/further platform
 *       phase) and re-prove all four phases.
 *   (b)/(c) HARNESS LIMITATION (prover-route issue, not a game
 *       defect): the `crab-cond-wait` position sits inside the
 *       crab's patrol path. Moving the wait out of the patrol
 *       removes both failures; no game change is implicated.
 *       (c) is a consequence of (b) — the L3 death block inherits
 *       the depleted hearts — not an independent game defect.
 *
 * REPRODUCTION: this test re-runs the real prover sections live
 * (`node tests/proof-w4.cjs mp zero death`, ~1 min) against the
 * current tip and asserts all three pass. On the base tip the
 * prover exits 1 with mp 3/4, zero hearts=2, death L3 FAIL —
 * reproduced 2026-12-07 on ef33348 (log /tmp/proof-w4-repro125.log
 * in the workstream notes; the prover's own evidence file is
 * backed up and restored by this test so the committed evidence
 * is not degraded by a partial-section run).
 * Run: node tests/test-pp132.js
 */
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-132 — remaining World 4 proof failures (mp boarding phase, zero-damage, death L3)');

const evidencePath = path.join(__dirname, 'evidence', 'proof-w4.json');
const backup = fs.existsSync(evidencePath) ? fs.readFileSync(evidencePath) : null;
let out = '';
let exitCode = null;
try {
  out = execFileSync('node', [path.join(__dirname, 'proof-w4.cjs'), 'mp', 'zero', 'death'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });
  exitCode = 0;
} catch (e) {
  exitCode = (e.status !== null && e.status !== undefined) ? e.status : 1;
  out = (e.stdout || '') + (e.stderr || '');
} finally {
  // The prover rewrites its evidence file even for a partial-section
  // run; restore the committed full evidence.
  if (backup !== null) fs.writeFileSync(evidencePath, backup);
  else if (fs.existsSync(evidencePath)) fs.unlinkSync(evidencePath);
}
console.log(out.split('\n').filter((l) => /mp:|zero:|death:|PROOF-W4/.test(l)).join('\n'));

check('mp: all four moving-platform boarding phases pass (incl. mid southbound)', () => {
  assert.equal(exitCode, 0, 'prover exited ' + exitCode + ' (mp/zero/death); output:\n' + out.slice(-2000));
  assert.ok(!/mp mid southbound[\s\S]{0,200}"pass":false/.test(out) && !/mp: FAIL/.test(out),
    'BUG REPRODUCED: mp mid-southbound boarding phase still fails (see prover output above)');
});

check('zero: a full W4 run finishes with zero damage (hearts=3)', () => {
  assert.ok(/zero-damage run: WON hearts=3/.test(out),
    'BUG REPRODUCED: zero-damage run still loses a heart (crab-cond-wait position sits in the crab patrol): ' +
    (out.match(/zero-damage run:.*/) || ['(no zero line in output)'])[0]);
});

check('death: the L3 death block survives its deliberate falls (no inherited heart depletion)', () => {
  assert.ok(!/death L3: \{[^}]*"pass":false/.test(out),
    'BUG REPRODUCED: death L3 still fails — the L3 block starts with 1 heart after the L1 crab-wait loss: ' +
    (out.match(/death L3:.*/) || ['(no death-L3 line in output)'])[0]);
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
