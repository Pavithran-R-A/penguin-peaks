'use strict';
/* Run the Phase C prototype tests (src/ modules). Standalone runner so the
 * prototype can be verified without touching tests/run-all.js yet — the
 * coordinator wires these three files into run-all.js at integration time
 * (ARCHITECTURE.md §4, Step 0). Usage: node tests/run-arch.js
 */
const { execFileSync } = require('child_process');
const path = require('path');

const FILES = ['test-arch-level-format.js', 'test-arch-input.js', 'test-arch-save.js'];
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
