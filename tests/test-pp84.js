'use strict';
/* PP-84 — strict commercial release validation requiring the complete
 * approved campaign.
 *
 * validate-levels.js deliberately passes an incomplete campaign
 * ("shipping fewer levels than targetLevels is the normal in-progress
 * state"), so no gate exists that requires the complete approved
 * campaign. scripts/validate-release.js is that gate: it FAILED
 * at 18/24 levels, 6/8 worlds and PASSES now that the campaign
 * completes (24/24 levels, 8/8 worlds) — never faked.
 * Usage: node tests/test-pp84.js (wired into run-all.js as pp84).
 */
const assert = require('node:assert/strict');
const { validateRelease } = require('../scripts/validate-release');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-84 — strict release validation must pass on the complete campaign');

check('the gate PASSES on the complete campaign (24/24 levels, 8/8 worlds)', () => {
  const r = validateRelease();
  assert.equal(r.ok, true, 'the gate must PASS on the complete campaign: ' + JSON.stringify(r.checks.map((c) => c.id + '=' + (c.ok ? 'ok' : 'FAIL: ' + c.detail))));
  const levels = r.checks.find((c) => c.id === 'campaign-complete');
  assert.ok(levels, 'setup: campaign-complete check missing');
  assert.equal(levels.ok, true, 'campaign-complete must pass at 24/24');
  assert.ok(/24\/24/.test(levels.detail), 'detail must name 24/24 levels (got "' + levels.detail + '")');
  assert.ok(/8\/8/.test(levels.detail), 'detail must name 8/8 worlds (got "' + levels.detail + '")');
});

check('the gate still runs manifest validation (contiguity + adjacency)', () => {
  const r = validateRelease();
  const manifest = r.checks.find((c) => c.id === 'manifest');
  assert.ok(manifest, 'setup: manifest check missing');
  assert.equal(manifest.ok, true, 'the real manifest must pass its own validation: ' + manifest.detail);
});

check('the gate validates every shipped level file', () => {
  const r = validateRelease();
  const levels = r.checks.find((c) => c.id === 'levels-valid');
  assert.ok(levels, 'setup: levels-valid check missing');
  assert.equal(levels.ok, true, 'all shipped levels must validate: ' + levels.detail);
  assert.ok(/24/.test(levels.detail), 'detail must name the 24 shipped levels (got "' + levels.detail + '")');
});

check('the gate reports no orphan level files', () => {
  const r = validateRelease();
  const orphans = r.checks.find((c) => c.id === 'no-orphans');
  assert.ok(orphans, 'setup: no-orphans check missing');
  assert.equal(orphans.ok, true, 'orphan check must pass on the current tree: ' + orphans.detail);
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-84 CHECKS PASSED');
