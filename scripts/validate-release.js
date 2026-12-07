'use strict';
/**
 * PP-84 — strict commercial release validation.
 *
 * The one gate that requires the COMPLETE approved campaign.
 * scripts/validate-levels.js deliberately passes an incomplete
 * campaign ("shipping fewer levels than targetLevels is the normal
 * in-progress state"), so it cannot serve as a release gate. This
 * script is the gate: it FAILS while the campaign is incomplete
 * (12/24 levels, 6/8 worlds today) and passes only when the approved
 * campaign is whole — never faked, never weakened to pass.
 *
 * Checks:
 *   manifest          — the campaign manifest validates (PP-77:
 *                       contiguous world ids + exact adjacency)
 *   levels-valid      — every shipped level file parses and validates
 *                       with no errors and no warnings
 *   campaign-complete — 24/24 levels and 8/8 worlds vs the manifest
 *                       targets (the approved commercial campaign)
 *   no-orphans        — every level file on disk is listed in the
 *                       manifest (nothing ships unlisted)
 *
 * Usage: node scripts/validate-release.js
 * Exit code 0 only when every check passes.
 * Also requireable: const { validateRelease } = require('./validate-release')
 */
const fs = require('fs');
const path = require('path');
const { parseLevel, validateManifest } = require('../src/levelFormat');

const repo = path.resolve(__dirname, '..');
const LEVELS_DIR = path.join(repo, 'src', 'levels');
const MANIFEST_FILE = 'manifest.json';

function validateRelease() {
  const checks = [];
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, MANIFEST_FILE), 'utf8'));
  } catch (e) {
    checks.push({ id: 'manifest', ok: false, detail: 'cannot read/parse manifest.json (' + e.message + ')' });
    return { ok: false, checks: checks };
  }
  const files = fs.readdirSync(LEVELS_DIR)
    .filter((f) => f.endsWith('.json') && f !== MANIFEST_FILE)
    .sort();
  const levelsById = {};
  const levelErrors = [];
  const levelWarnings = [];
  files.forEach((f) => {
    let r;
    try {
      r = parseLevel(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8'));
    } catch (e) {
      levelErrors.push(f + ': cannot read/parse (' + e.message + ')');
      return;
    }
    if (!r.ok) levelErrors.push(f + ': ' + r.errors.join('; '));
    else if (r.warnings.length) levelWarnings.push(f + ': ' + r.warnings.join('; '));
    if (r.level) levelsById[r.level.id] = r.level;
  });
  const manifestResult = validateManifest(manifest, levelsById);
  checks.push({
    id: 'manifest', ok: manifestResult.ok,
    detail: manifestResult.ok
      ? manifest.worlds.length + ' worlds, ' + Object.keys(levelsById).length + ' levels'
      : manifestResult.errors.join('; '),
  });
  const levelsOk = levelErrors.length === 0 && levelWarnings.length === 0;
  checks.push({
    id: 'levels-valid', ok: levelsOk,
    detail: levelsOk
      ? files.length + ' level file(s) valid'
      : levelErrors.concat(levelWarnings).join('; '),
  });
  const targetLevels = manifest.targetLevels;
  const targetWorlds = manifest.targetWorlds;
  const haveLevels = Object.keys(levelsById).length;
  const haveWorlds = manifest.worlds.length;
  const complete = targetLevels === haveLevels && targetWorlds === haveWorlds;
  checks.push({
    id: 'campaign-complete', ok: complete,
    detail: haveLevels + '/' + targetLevels + ' levels, ' + haveWorlds + '/' + targetWorlds + ' worlds' +
      (complete ? '' : ' — the approved campaign is incomplete'),
  });
  const listed = {};
  manifest.worlds.forEach((w) => (w.levels || []).forEach((f) => { listed[f] = true; }));
  const orphans = files.filter((f) => !listed[f]);
  checks.push({
    id: 'no-orphans', ok: orphans.length === 0,
    detail: orphans.length === 0 ? 'every level file is listed in the manifest' : 'unlisted level files: ' + orphans.join(', '),
  });
  return { ok: checks.every((c) => c.ok), checks: checks };
}

if (require.main === module) {
  const r = validateRelease();
  r.checks.forEach((c) => console.log((c.ok ? 'PASS ' : 'FAIL ') + c.id + ': ' + c.detail));
  console.log(r.ok ? '\nRELEASE GATE: PASS — the approved campaign is complete.' : '\nRELEASE GATE: FAIL — the approved campaign is incomplete.');
  process.exit(r.ok ? 0 : 1);
}

module.exports = { validateRelease };
