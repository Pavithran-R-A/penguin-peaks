'use strict';
/* Run the M4 architecture tests (src/ modules + live-game adoption).
 * Originally the 3 prototype files only; WS-M4QUAL extended it to all 8
 * arch files, matching the arch1..8 entries wired into tests/run-all.js.
 * (run-all.js remains the canonical runner — this one is the focused
 * arch subset for fast iteration.) Usage: node tests/run-arch.js
 */
const { execFileSync } = require('child_process');
const path = require('path');

const FILES = ['test-arch-level-format.js', 'test-arch-input.js', 'test-arch-save.js',
  'test-arch-levels-w123.js', 'test-arch-inline-sync.js', 'test-arch-input-live.js',
  'test-arch-save-live.js', 'test-arch-level-loader.js', 'test-arch-generic.js'];
let failed = [];
for (const f of FILES) {
  console.log('\n===== ' + f + ' =====');
  try {
    process.stdout.write(execFileSync('node', [path.join(__dirname, f)], { encoding: 'utf8' }));
  } catch (e) {
    failed.push(f);
    process.stdout.write((e.stdout || '') + (e.stderr || ''));
  }
}
console.log('\n===== SUMMARY =====');
console.log(failed.length ? 'FAILED: ' + failed.join(', ') : 'ALL ARCH PROTOTYPE TESTS GREEN (' + FILES.length + ' files)');
process.exitCode = failed.length ? 1 : 0;
