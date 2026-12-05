'use strict';
/**
 * Validate level JSON files against the format spec (ARCHITECTURE.md §5,
 * src/levelFormat.js).
 *
 * Usage:
 *   node scripts/validate-levels.js [file ...] [--allow-warnings]
 *
 * With no files given, every src/levels/*.json except manifest.json is
 * checked as a level, and manifest.json is then validated against the
 * parsed levels (PP-57: filename==id, chain consistency, unlocks,
 * totals vs the 24-level target). A file fails on any validation ERROR,
 * and — per the §5 policy ("CI fails until a designer signs the warning
 * off") — also on any WARNING, unless --allow-warnings is passed
 * (warnings are still printed). Exit code 0 only when every checked
 * file passes.
 */
const fs = require('fs');
const path = require('path');
const { parseLevel, validateManifest } = require('../src/levelFormat');

const repo = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const allowWarnings = args.indexOf('--allow-warnings') >= 0;
let files = args.filter((a) => a !== '--allow-warnings');
/* The manifest is not a level — it is validated separately below
 * (validateManifest), against the levels parsed here. */
const MANIFEST_FILE = 'manifest.json';
if (!files.length) {
  files = fs.readdirSync(path.join(repo, 'src', 'levels'))
    .filter((f) => f.endsWith('.json') && f !== MANIFEST_FILE)
    .map((f) => path.join('src', 'levels', f));
}

let failed = 0;
const levelsById = {};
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
  if (r.level) levelsById[r.level.id] = r.level;
  if (r.warnings.length) {
    console.log((allowWarnings ? 'WARN ' : 'FAIL ') + f + ' (' + label + '):');
    r.warnings.forEach((w) => console.log('  warning: ' + w));
    if (!allowWarnings) failed++;
    continue;
  }
  console.log('OK   ' + f + ' (' + label + ')');
}
/* PP-57: validate the campaign manifest against the levels just parsed
 * (unless the caller passed explicit level files — then the manifest
 * check would see an incomplete campaign). The manifest is the
 * campaign's source of truth: a chain that disagrees with the level
 * files, a filename that does not match its contained id, or a total
 * over the target is a data error. */
if (!args.filter((a) => a !== '--allow-warnings').length) {
  const manifestPath = path.join(repo, 'src', 'levels', 'manifest.json');
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (e) {
    console.log('FAIL src/levels/manifest.json: cannot read/parse (' + e.message + ')');
    failed++;
  }
  if (manifest) {
    const r = validateManifest(manifest, levelsById);
    if (!r.ok) {
      console.log('FAIL src/levels/manifest.json:');
      r.errors.forEach((e) => console.log('  error: ' + e));
      failed++;
    } else if (r.warnings.length) {
      console.log((allowWarnings ? 'WARN ' : 'FAIL ') + 'src/levels/manifest.json:');
      r.warnings.forEach((w) => console.log('  warning: ' + w));
      if (!allowWarnings) failed++;
      else console.log('OK   src/levels/manifest.json (with warnings)');
    } else {
      const n = Object.keys(levelsById).length;
      console.log('OK   src/levels/manifest.json (' + manifest.worlds.length + ' worlds, ' +
        n + ' levels, target ' + (manifest.targetLevels || '?') + ')');
    }
  }
}
if (failed) {
  console.log('\n' + failed + ' file(s) failed validation.');
  process.exit(1);
}
console.log('\nAll ' + files.length + ' level file(s) valid.');
