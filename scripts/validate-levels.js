'use strict';
/**
 * Validate level JSON files against the format spec (ARCHITECTURE.md §5,
 * src/levelFormat.js).
 *
 * Usage:
 *   node scripts/validate-levels.js [file ...] [--allow-warnings]
 *
 * With no files given, every src/levels/*.json except manifest.json is
 * checked. A file fails on any validation ERROR, and — per the §5 policy
 * ("CI fails until a designer signs the warning off") — also on any
 * WARNING, unless --allow-warnings is passed (warnings are still printed).
 * Exit code 0 only when every checked file passes.
 */
const fs = require('fs');
const path = require('path');
const { parseLevel } = require('../src/levelFormat');

const repo = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const allowWarnings = args.indexOf('--allow-warnings') >= 0;
let files = args.filter((a) => a !== '--allow-warnings');
if (!files.length) {
  files = fs.readdirSync(path.join(repo, 'src', 'levels'))
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json')
    .map((f) => path.join('src', 'levels', f));
}

let failed = 0;
for (const f of files) {
  const full = path.isAbsolute(f) ? f : path.join(repo, f);
  let text;
  try {
    text = fs.readFileSync(full, 'utf8');
  } catch (e) {
    console.log('FAIL ' + f + ': cannot read (' + e.message + ')');
    failed++;
    continue;
  }
  const r = parseLevel(text);
  const label = (r.level && r.level.id) || path.basename(f);
  if (!r.ok) {
    console.log('FAIL ' + f + ' (' + label + '):');
    r.errors.forEach((e) => console.log('  error: ' + e));
    failed++;
    continue;
  }
  if (r.warnings.length) {
    console.log((allowWarnings ? 'WARN ' : 'FAIL ') + f + ' (' + label + '):');
    r.warnings.forEach((w) => console.log('  warning: ' + w));
    if (!allowWarnings) failed++;
    continue;
  }
  console.log('OK   ' + f + ' (' + label + ')');
}
if (failed) {
  console.log('\n' + failed + ' file(s) failed validation.');
  process.exit(1);
}
console.log('\nAll ' + files.length + ' level file(s) valid.');
