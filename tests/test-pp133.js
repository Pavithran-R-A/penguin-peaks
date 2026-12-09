'use strict';
/* PP-133 (WS-REPRO125; fix wave owns the fix) — Strict release validation.
 *
 * scripts/validate-release.js derives its required counts from the
 * manifest it is validating:
 *   const targetLevels = manifest.targetLevels;
 *   const targetWorlds = manifest.targetWorlds;
 *   const complete = targetLevels === haveLevels && targetWorlds === haveWorlds;
 * The manifest is mutable content: lowering targetLevels /
 * targetWorlds together with the content makes the gate pass. The
 * only fixed anchors are structural (validateManifest: contiguous
 * worlds, adjacency, exactly one goalFlag level) — none of them is
 * the approved commercial scope.
 *
 * REPRODUCTION (base ef33348): copy src/ + scripts/ to a temp
 * dir, trim the manifest to 1 world / 3 levels (targetLevels=3,
 * targetWorlds=1), delete the other 21 level files, keep the
 * manifest structurally valid (one goalFlag level) — and the real
 * `node scripts/validate-release.js` prints:
 *   PASS manifest / PASS levels-valid / PASS campaign-complete:
 *   3/3 levels, 1/1 worlds / PASS no-orphans
 *   RELEASE GATE: PASS — the approved campaign is complete.
 * A 3-level campaign passes the gate for the approved 8-world /
 * 24-level commercial release.
 *
 * WHAT A SEPARATELY CONTROLLED RELEASE SPECIFICATION MUST
 * ENFORCE (fix-wave requirement): a spec file owned outside the
 * manifest (e.g. scripts/release-spec.json, or constants in the
 * validator itself) pinning: exactly 8 worlds; exactly 24 levels;
 * the exact level IDs in exact manifest order; per-level content
 * completeness (fishRequired, pars, goal, spawn, platforms);
 * generated-runtime consistency (the inlined registry in
 * app/index.html matches the manifest — the PP-94 guard — and
 * the generated levels match src/levels); and the manifest's own
 * targets must equal the spec (a manifest that lowers its targets
 * fails even if it is internally consistent).
 *
 * EXPECTED (after the fix wave): the trimmed 3-level campaign
 * FAILS the release gate, and a validator run against the real
 * 8-world / 24-level campaign still PASSES.
 * Run: node tests/test-pp133.js
 */
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-133 — strict release validation (targets derived from the mutable manifest)');

const repo = path.join(__dirname, '..');

function runValidator(dir) {
  try {
    const out = execFileSync('node', [path.join(dir, 'scripts', 'validate-release.js')],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) {
    return { code: (e.status !== null && e.status !== undefined) ? e.status : 1, out: (e.stdout || '') + (e.stderr || '') };
  }
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

check('a lowered target + lowered content passes the release gate', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pp133-'));
  try {
    copyTree(path.join(repo, 'src'), path.join(tmp, 'src'));
    copyTree(path.join(repo, 'scripts'), path.join(tmp, 'scripts'));
    const manifestPath = path.join(tmp, 'src', 'levels', 'manifest.json');
    const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    m.targetLevels = 3; m.targetWorlds = 1; m.worlds = m.worlds.slice(0, 1);
    fs.writeFileSync(manifestPath, JSON.stringify(m));
    // Delete the other 21 level files (the "content" is lowered with the target).
    for (const f of fs.readdirSync(path.join(tmp, 'src', 'levels'))) {
      if (f.endsWith('.json') && f !== 'manifest.json' && !m.worlds[0].levels.includes(f)) {
        fs.unlinkSync(path.join(tmp, 'src', 'levels', f));
      }
    }
    // Keep the trimmed manifest structurally valid (exactly one goalFlag level).
    const l1Path = path.join(tmp, 'src', 'levels', 'world1-level1.json');
    const l1 = JSON.parse(fs.readFileSync(l1Path, 'utf8'));
    l1.goalFlag = true;
    fs.writeFileSync(l1Path, JSON.stringify(l1));
    const r = runValidator(tmp);
    console.log('  trimmed-campaign validator output:\n' + r.out.split('\n').map((l) => '    ' + l).join('\n'));
    assert.notEqual(r.code, 0, 'BUG REPRODUCED: a 3-level / 1-world campaign PASSED the release gate (exit 0, "the approved campaign is complete") — lowering target + content defeats the gate');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

check('the validator reads its required counts from the manifest, not from a separate release spec', () => {
  const src = fs.readFileSync(path.join(repo, 'scripts', 'validate-release.js'), 'utf8');
  assert.ok(/manifest\.targetLevels/.test(src) && /manifest\.targetWorlds/.test(src),
    'setup: validator does not read targets from the manifest where expected');
  assert.ok(fs.existsSync(path.join(repo, 'scripts', 'release-spec.json')) ||
    /RELEASE_SPEC|releaseSpec|APPROVED_(LEVELS|WORLDS)|requiredLevels\s*=\s*24/.test(src),
    'BUG REPRODUCED: no separately controlled release specification exists (no scripts/release-spec.json; no 8-world / 24-level constant in the validator) — the manifest grades its own homework');
});

check('CONTROL: the real 8-world / 24-level campaign still passes the gate', () => {
  const r = runValidator(repo);
  assert.equal(r.code, 0, 'control failed: the real campaign does not pass validate-release.js:\n' + r.out);
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
