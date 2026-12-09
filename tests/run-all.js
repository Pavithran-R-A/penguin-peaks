'use strict';
/* Run every PP-0x regression test as its own process and summarise.
 * Usage: node tests/run-all.js [pp01 pp02 ...]   (default: all)
 * Exit code 0 only when every selected test passes.
 * A combined log is written to tests/logs/run-all-<timestamp>.log
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ALL = ['pp01', 'pp02', 'pp03', 'pp04', 'pp05', 'pp06', 'pp07', 'pp08', 'pp09', 'pp10', 'pp11', 'pp12', 'pp13', 'pp14', 'pp15', 'pp16', 'pp17', 'pp18', 'pp19', 'pp20', 'pp21', 'pp22', 'pp23', 'pp24', 'pp25', 'pp26', 'pp27', 'pp28', 'pp29', 'pp30', 'pp31', 'pp32', 'pp33', 'pp34', 'pp35', 'pp36', 'pp37', 'pp38', 'pp39', 'pp40', 'pp41', 'pp42',
  'm2a', 'm2b', 'm2c', 'm2d', 'm2e', 'm2f', 'm2g', 'world4', 'w4mech', 'w4wire',
  'world123',
  'world5', 'w5mech', 'w5wire',
  'w6mech', 'world6', 'w6wire',
  'world7', 'world8',
  'pp63', 'pp55runtime', 'pp8592',
  'pp71', 'pp72', 'pp73', 'pp74', 'pp75', 'pp76', 'pp77', 'pp78', 'pp79', 'pp80', 'pp81', 'pp84',
  'pp93', 'pp94', 'pp95', 'pp96', 'pp97', 'pp98', 'pp99', 'pp100', 'pp106',
  'pp108', 'pp109', 'pp110', 'pp111', 'pp112', 'pp113', 'pp114', 'pp115',
  'pp117', 'pp118', 'pp119', 'pp122', 'pp123', 'pp125', 'pp126', 'pp127', 'pp127pin', 'pp128', 'pp129', 'pp130', 'pp131', 'pp132', 'pp133', 'pp134', 'pp135', 'pp136', 'pp137', 'pp138', 'pp140', 'prodsaveupg',
  'pp146', 'pp147', 'pp148', 'pp149', 'pp150', 'pp151', 'pp152', 'pp153',
  'pp154', 'pp157', 'pp158', 'pp160', 'pp162',
  'cx2restart', 'cx2playagain',
  'arch1', 'arch2', 'arch3', 'arch4', 'arch5', 'arch6', 'arch7', 'arch8', 'arch9',
  'm4q1', 'm4q2', 'm4q3',
  'striporder', 'spawncheck',
  'campaign'];
/* Full-campaign prover (WS-PROVER, brief §9 layers 1–3), wired as
   'campaign' by WS-FIX3 2026-12-07 after PP-120 was fixed (W5-L3 save
   bestFish 9) and the deaths section passed 24/24. It plays the whole
   24-level / 207-fish campaign end-to-end (~20 min); see
   tests/evidence/proof-campaign.json and docs/release/PROVER_REPORT.md. */
/* M2 test files have descriptive suffixes (test-m2a-movement.js, ...). */
const FILES = {
  m2a: 'test-m2a-movement.js', m2b: 'test-m2b-slide.js', m2c: 'test-m2c-settings.js',
  m2d: 'test-m2d-gamepad.js', m2e: 'test-m2e-audio.js', m2f: 'test-m2f-ui.js',
  m2g: 'test-m2g-save.js', world4: 'test-world4-levels.js', w4mech: 'test-w4-mechanics.js', w4wire: 'test-w4-wiring.js',
  world5: 'test-world5-levels.js', w5mech: 'test-w5-mechanics.js', w5wire: 'test-w5-wiring.js',
  w6mech: 'test-w6-mechanics.js', world6: 'test-world6-levels.js', w6wire: 'test-w6-wiring.js',
  world7: 'test-world7-levels.js', world8: 'test-world8-levels.js',
  world123: 'test-world123-levels.js',
  arch1: 'test-arch-level-format.js', arch2: 'test-arch-input.js', arch3: 'test-arch-save.js',
  arch4: 'test-arch-levels-w123.js', arch5: 'test-arch-inline-sync.js', arch6: 'test-arch-input-live.js',
  arch7: 'test-arch-save-live.js', arch8: 'test-arch-level-loader.js', arch9: 'test-arch-generic.js',
  pp94: 'test-pp94-repro.js',
  prodsaveupg: 'test-prod-save-upgrade.js',
  pp122: 'test-pp122.js',
  pp123: 'test-pp123.js',
  cx2restart: 'test-cx2-restart-worlds.js',
  cx2playagain: 'test-cx2-playagain.js',
  m4q1: 'test-m4qual-lifecycle.js', m4q2: 'test-m4qual-recovery.js', m4q3: 'test-m4qual-records.js',
  pp63: 'test-pp63.js', pp55runtime: 'test-pp55-runtime.js', pp8592: 'test-pp85-92.js',
  striporder: 'test-strip-order.js', spawncheck: 'test-spawncheck.js',
  campaign: 'proof-campaign.cjs',
};
const selected = process.argv.slice(2).map((s) => s.toLowerCase()).filter(Boolean);
const tests = selected.length ? selected : ALL;

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const logPath = path.join(__dirname, 'logs', `run-all-${stamp}.log`);
let log = '';
let failed = [];

for (const t of tests) {
  const file = path.join(__dirname, FILES[t] || `test-${t}.js`);
  log += `\n===== ${t} (${file}) =====\n`;
  console.log(`\n===== ${t} =====`);
  try {
    const out = execFileSync('node', [file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    log += out;
    process.stdout.write(out);
  } catch (e) {
    failed.push(t);
    const out = (e.stdout || '') + (e.stderr || '');
    log += out;
    process.stdout.write(out);
  }
}
const summary = `\n===== SUMMARY =====\n${tests.length - failed.length}/${tests.length} test files passed` +
  (failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nALL GREEN') + '\n';
log += summary;
console.log(summary);
fs.writeFileSync(logPath, log);
console.log('Combined log: ' + logPath);
process.exitCode = failed.length ? 1 : 0;
