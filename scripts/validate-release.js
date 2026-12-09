'use strict';
/**
 * PP-84 — strict commercial release validation.
 * PP-133 (WS-FIX6) — the gate must NOT grade its own homework.
 *
 * The one gate that requires the COMPLETE approved campaign.
 * scripts/validate-levels.js deliberately passes an incomplete
 * campaign ("shipping fewer levels than targetLevels is the normal
 * in-progress state"), so it cannot serve as a release gate. This
 * script is the gate: it FAILS while the campaign is incomplete
 * (12/24 levels, 6/8 worlds today) and passes only when the approved
 * campaign is whole — never faked, never weakened to pass.
 *
 * PP-133 root cause (fixed here): the required counts used to come
 * from the manifest being validated (`manifest.targetLevels` /
 * `manifest.targetWorlds`), so lowering the targets together with the
 * content passed the gate (a 3-level / 1-world campaign printed
 * "RELEASE GATE: PASS"). The required scope now comes from the
 * separately controlled release specification
 * `scripts/release-spec.json` — 8 worlds, 24 levels, the exact level
 * ids in exact manifest order, 207 fish. The manifest's own targets
 * are still read, but only to be COMPARED against the spec: a
 * manifest that lowers its targets fails even if it is internally
 * consistent.
 *
 * Checks:
 *   manifest            — the campaign manifest validates (PP-77:
 *                         contiguous world ids + exact adjacency)
 *   release-spec        — the spec exists and the manifest matches it
 *                         exactly: targets, world ids/names, level ids
 *                         in exact order (PP-133)
 *   levels-valid        — every shipped level file parses and validates
 *                         with no errors and no warnings
 *   campaign-complete   — 24/24 levels and 8/8 worlds vs the SPEC
 *                         (the approved commercial campaign)
 *   content-complete    — every spec level is complete (fishRequired,
 *                         goal, spawn, platforms, fish) and the fish
 *                         total is 207 (PP-133)
 *   runtime-consistency — the generated runtime matches the source:
 *                         `node scripts/inline-levels.cjs --check`
 *                         (the PP-94 guard: inlined registry + level
 *                         blocks in app/index.html match src/levels)
 *   no-orphans          — every level file on disk is listed in the
 *                         manifest (nothing ships unlisted)
 *
 * Usage: node scripts/validate-release.js
 * Exit code 0 only when every check passes.
 * Also requireable: const { validateRelease } = require('./validate-release')
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseLevel, validateManifest } = require('../src/levelFormat');

const repo = path.resolve(__dirname, '..');
const LEVELS_DIR = path.join(repo, 'src', 'levels');
const MANIFEST_FILE = 'manifest.json';
const SPEC_FILE = path.join(__dirname, 'release-spec.json');

function loadSpec(checks) {
  try {
    const spec = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8'));
    if (!Number.isInteger(spec.requiredWorlds) || !Number.isInteger(spec.requiredLevels) ||
        !Array.isArray(spec.levels) || !Array.isArray(spec.worlds)) {
      throw new Error('release-spec.json is missing requiredWorlds/requiredLevels/levels/worlds');
    }
    return spec;
  } catch (e) {
    checks.push({ id: 'release-spec', ok: false, detail: 'cannot read/parse scripts/release-spec.json (' + e.message + ')' });
    return null;
  }
}

function validateRelease() {
  const checks = [];
  const spec = loadSpec(checks);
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
  /* PP-133: the manifest must match the separately controlled release
     spec exactly. The manifest's targets are read here only to be
     compared against the spec — they are never the requirement. */
  if (spec) {
    const problems = [];
    if (manifest.targetLevels !== spec.requiredLevels) {
      problems.push('manifest targetLevels=' + manifest.targetLevels +
        ' does not equal the release spec (' + spec.requiredLevels + ')');
    }
    if (manifest.targetWorlds !== spec.requiredWorlds) {
      problems.push('manifest targetWorlds=' + manifest.targetWorlds +
        ' does not equal the release spec (' + spec.requiredWorlds + ')');
    }
    const manifestIds = [];
    (manifest.worlds || []).forEach((w) => (w.levels || []).forEach((f) => manifestIds.push(f.replace(/\.json$/, ''))));
    if (JSON.stringify(manifestIds) !== JSON.stringify(spec.levels)) {
      problems.push('manifest level ids/order differ from the release spec (manifest: ' +
        manifestIds.length + ' ids; spec: ' + spec.levels.length + ' ids)');
    }
    const manifestWorlds = (manifest.worlds || []).map((w) => w.id + ':' + w.name);
    const specWorlds = (spec.worlds || []).map((w) => w.id + ':' + w.name);
    if (JSON.stringify(manifestWorlds) !== JSON.stringify(specWorlds)) {
      problems.push('manifest worlds differ from the release spec');
    }
    checks.push({
      id: 'release-spec', ok: problems.length === 0,
      detail: problems.length === 0
        ? 'manifest matches release-spec.json (' + spec.requiredWorlds + ' worlds, ' +
          spec.requiredLevels + ' levels, exact ids in exact order)'
        : problems.join('; '),
    });
  }
  const levelsOk = levelErrors.length === 0 && levelWarnings.length === 0;
  checks.push({
    id: 'levels-valid', ok: levelsOk,
    detail: levelsOk
      ? files.length + ' level file(s) valid'
      : levelErrors.concat(levelWarnings).join('; '),
  });
  /* PP-133: required counts come from the spec, never the manifest. */
  const targetLevels = spec ? spec.requiredLevels : manifest.targetLevels;
  const targetWorlds = spec ? spec.requiredWorlds : manifest.targetWorlds;
  const haveLevels = Object.keys(levelsById).length;
  const haveWorlds = manifest.worlds.length;
  const complete = targetLevels === haveLevels && targetWorlds === haveWorlds;
  checks.push({
    id: 'campaign-complete', ok: complete,
    detail: haveLevels + '/' + targetLevels + ' levels, ' + haveWorlds + '/' + targetWorlds + ' worlds' +
      (complete ? '' : ' — the approved campaign is incomplete'),
  });
  /* PP-133: per-level content completeness against the spec. */
  if (spec) {
    const problems = [];
    let totalFish = 0;
    for (const id of spec.levels) {
      const lv = levelsById[id];
      if (!lv) { problems.push('spec level ' + id + ' is missing'); continue; }
      if (!Number.isFinite(lv.fishRequired) || lv.fishRequired < 1) {
        problems.push(id + ': fishRequired missing/invalid');
      }
      if (!lv.goal || !Number.isFinite(lv.goal.x) || !Number.isFinite(lv.goal.z)) {
        problems.push(id + ': goal missing/invalid');
      }
      if (!lv.spawn || !Number.isFinite(lv.spawn.x) || !Number.isFinite(lv.spawn.z)) {
        problems.push(id + ': spawn missing/invalid');
      }
      if (!Array.isArray(lv.platforms) || lv.platforms.length === 0) {
        problems.push(id + ': no platforms');
      }
      if (!Array.isArray(lv.fish) || lv.fish.length === 0) {
        problems.push(id + ': no fish');
      } else {
        totalFish += lv.fish.length;
      }
      if (lv.par && (!Number.isFinite(lv.par.goldTime) || !Number.isFinite(lv.par.silverTime) ||
          !(lv.par.silverTime > lv.par.goldTime))) {
        problems.push(id + ': par present but invalid (silverTime must exceed goldTime)');
      }
    }
    if (totalFish !== spec.totalFish) {
      problems.push('total fish ' + totalFish + ' does not equal the release spec (' + spec.totalFish + ')');
    }
    checks.push({
      id: 'content-complete', ok: problems.length === 0,
      detail: problems.length === 0
        ? spec.levels.length + ' spec levels complete, ' + totalFish + ' fish total'
        : problems.join('; '),
    });
  }
  /* PP-133: generated-runtime consistency (the PP-94 guard). The
     inlined registry + level blocks in app/index.html must match
     src/levels exactly, or the shipped game plays stale data. */
  try {
    execFileSync('node', [path.join(repo, 'scripts', 'inline-levels.cjs'), '--check'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    checks.push({ id: 'runtime-consistency', ok: true, detail: 'app/index.html matches src/levels (inline-levels --check)' });
  } catch (e) {
    /* Prefer the inliner's own diagnostic (its DRIFT lines on
       stdout); otherwise the error line from stderr — not the
       stack tail, which says nothing ("Node.js v24.22.1"). */
    const outLines = ((e.stdout || '').trim().split('\n').filter(Boolean));
    const errLines = ((e.stderr || '').trim().split('\n').filter(Boolean));
    const out = outLines.slice(-2).join(' ') ||
      (errLines.find((l) => /Error:/.test(l)) || errLines[0] || '');
    checks.push({ id: 'runtime-consistency', ok: false, detail: 'inline-levels --check failed' + (out ? ': ' + out : '') });
  }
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
