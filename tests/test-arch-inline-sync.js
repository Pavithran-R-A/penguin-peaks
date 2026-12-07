'use strict';
/* M4 Step 2+ — inlined-module sync check.
 *
 * The game is still a single file, so src/*.js modules adopted by the
 * migration are inlined VERBATIM into app/index.html between BEGIN/END
 * markers (no <script src> can work from both app/index.html and the
 * root web-demo copy). src/*.js is the source of truth; this test fails
 * if any inline copy drifts from its file, so a fix in the module can
 * never silently miss the game. Steps 3-4 extend MODULES as they adopt
 * saveStore.js and levelLoader.js.
 *
 * Run: node tests/test-arch-inline-sync.js (wired into run-all.js as arch5).
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const MODULES = [
  { file: 'input.js', begin: '/* ==== BEGIN src/input.js ==== */', end: '/* ==== END src/input.js ==== */' },
  { file: 'saveStore.js', begin: '/* ==== BEGIN src/saveStore.js ==== */', end: '/* ==== END src/saveStore.js ==== */' },
  { file: 'levelFormat.js', begin: '/* ==== BEGIN src/levelFormat.js ==== */', end: '/* ==== END src/levelFormat.js ==== */' },
  { file: 'levelLoader.js', begin: '/* ==== BEGIN src/levelLoader.js ==== */', end: '/* ==== END src/levelLoader.js ==== */' },
];

/* M4 Step 4: the level JSON files are inlined as data (a <script src> or
 * fetch() cannot work from both app/index.html and the root web-demo
 * copy, and the harness has no fetch). Each block is `var LEVEL_WORLDn
 * = <exact file bytes>;` — the check below compares the extracted bytes
 * with the file, so the game can never drift from src/levels/*.json. */
const LEVELS = [
  { file: 'world1-level1.json', varName: 'LEVEL_WORLD1_1' },
  { file: 'world1-level2.json', varName: 'LEVEL_WORLD1_2' },
  { file: 'world1-level3.json', varName: 'LEVEL_WORLD1_3' },
  { file: 'world2-level1.json', varName: 'LEVEL_WORLD2_1' },
  { file: 'world2-level2.json', varName: 'LEVEL_WORLD2_2' },
  { file: 'world2-level3.json', varName: 'LEVEL_WORLD2_3' },
  { file: 'world3-level1.json', varName: 'LEVEL_WORLD3_1' },
  { file: 'world3-level2.json', varName: 'LEVEL_WORLD3_2' },
  { file: 'world3-level3.json', varName: 'LEVEL_WORLD3_3' },
  { file: 'world4-level1.json', varName: 'LEVEL_WORLD4_1' },
  { file: 'world4-level2.json', varName: 'LEVEL_WORLD4_2' },
  { file: 'world4-level3.json', varName: 'LEVEL_WORLD4_3' },
  { file: 'world5-level1-first-gust.json', varName: 'LEVEL_WORLD5_1' },
  { file: 'world5-level2-shelter-run.json', varName: 'LEVEL_WORLD5_2' },
  { file: 'world5-level3-whiteout-pass.json', varName: 'LEVEL_WORLD5_3' },
  { file: 'world6-level1-first-light.json', varName: 'LEVEL_WORLD6_1' },
  { file: 'world6-level2-rune-garden.json', varName: 'LEVEL_WORLD6_2' },
  { file: 'world6-level3-the-long-night.json', varName: 'LEVEL_WORLD6_3' },
  // PP-57: the campaign manifest is inlined too — the game builds its
  // level registry from it, so the inline copy must match the file.
  { file: 'manifest.json', varName: 'CAMPAIGN_MANIFEST' },
];

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
for (const m of MODULES) {
  check('inline ' + m.file + ' matches src/' + m.file + ' byte-for-byte', () => {
    const bi = html.indexOf(m.begin);
    assert.ok(bi >= 0, 'BEGIN marker for ' + m.file + ' not found in app/index.html');
    const ei = html.indexOf(m.end, bi);
    assert.ok(ei > bi, 'END marker for ' + m.file + ' not found in app/index.html');
    let block = html.slice(bi + m.begin.length, ei);
    assert.ok(block.startsWith('\n'), 'expected a newline after the BEGIN marker');
    block = block.slice(1);
    assert.ok(block.endsWith('\n'), 'expected a newline before the END marker');
    block = block.slice(0, -1);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', m.file), 'utf8').replace(/\n$/, '');
    assert.strictEqual(block, src,
      'inline copy of ' + m.file + ' has drifted from src/' + m.file +
      ' — edit the module, then re-inline it between the markers');
  });
  check('app/index.html loads ' + m.file + ' inline, not by <script src>', () => {
    const srcRe = new RegExp('<script[^>]*src=["\'][^"\']*' + m.file.replace('.', '\\.'));
    assert.ok(!srcRe.test(html),
      'a <script src> for the module would break the root web-demo copy (different relative path)');
  });
}
for (const lv of LEVELS) {
  check('inline ' + lv.file + ' matches src/levels/' + lv.file + ' byte-for-byte', () => {
    const begin = '/* ==== BEGIN src/levels/' + lv.file + ' ==== */';
    const end = '/* ==== END src/levels/' + lv.file + ' ==== */';
    const bi = html.indexOf(begin);
    assert.ok(bi >= 0, 'BEGIN marker for ' + lv.file + ' not found in app/index.html');
    const vi = html.indexOf('var ' + lv.varName + ' = ', bi);
    assert.ok(vi > bi, lv.varName + ' assignment not found after its BEGIN marker');
    const ei = html.indexOf(end, vi);
    assert.ok(ei > vi, 'END marker for ' + lv.file + ' not found in app/index.html');
    let block = html.slice(vi + ('var ' + lv.varName + ' = ').length, ei);
    assert.ok(block.endsWith(';\n'), 'expected the level data to end with ";" before the END marker');
    block = block.slice(0, -2);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', lv.file), 'utf8').trim();
    assert.strictEqual(block, src,
      'inline copy of ' + lv.file + ' has drifted from src/levels/' + lv.file +
      ' — edit the JSON, then re-inline it between the markers');
  });
}

console.log('\n' + n + ' inline-sync checks passed.');
