'use strict';
/**
 * Penguin Peaks — save storage (Phase C prototype).
 *
 * Extracted from the save handling that today lives inline in
 * app/index.html (lines ~749-834): localStorage key
 * 'penguinPeaksSaveV1', schemaVersion 2, bestZone[3], lifetimeFish,
 * wins, bestTime, ach{}, settings, unlockedWorld.
 *
 * This module owns persistence and NOTHING else: it knows no DOM, no
 * THREE, no game state. The storage backend is injected (localStorage
 * in the game, an in-memory fake in tests), so migration, corruption
 * recovery and quota failure are all unit-testable.
 *
 * Schema v3 (this prototype) extends v2 without breaking it:
 *  - v2 fields are preserved verbatim (bestZone, lifetimeFish, wins,
 *    bestTime, ach, settings, unlockedWorld, worldBest) so a v3 build can
 *    still read a v2 save and a downgrade does not destroy progress.
 *    worldBest (PP-11 per-world challenge records) was missing from the
 *    first prototype draft and is preserved since M4 Step 3.
 *  - Settings bindings are sanitized on load against the PP-25 key-code
 *    allowlist (a hostile saved binding is dropped, the action keeps its
 *    default); the default bindings include the game's pause binding.
 *  - New: per-level records keyed by level id — { bestFish, bestTime,
 *    medal: 'none'|'bronze'|'silver'|'gold', secretsFound: [ids],
 *    completed: bool } — replacing the 3-slot bestZone array as the
 *    source of truth once all 8 worlds exist (bestZone caps at 3
 *    worlds and cannot represent 24 levels).
 *  - New: cosmetics { owned: [], equipped: { scarf, hat, trail } }.
 *  - New: speedrun records carry a `valid` flag; runs interrupted by a
 *    stall, pause-abuse or practice mode are stored as practice and
 *    never overwrite a valid best (PP-11, PP-13).
 *
 * Safety rules (PP-23):
 *  - A save whose schemaVersion is NEWER than ours is NEVER overwritten
 *    or migrated down; load() reports 'future' and the game must offer
 *    "keep playing on the newer version" / "start fresh (explicit)".
 *  - A corrupt primary is recovered from the backup slot when the backup
 *    parses; only when both are corrupt do we start fresh — and we keep
 *    the corrupt bytes under the '.corrupt' key for diagnosis instead of
 *    silently deleting the player's data.
 *  - Every value is validated and clamped on load (hand-edited saves
 *    cannot report impossible progress, PP-25-adjacent hardening).
 *  - Writes are best-effort: a denied/quota-full write sets saveError
 *    and keeps the in-memory data, never throws into the game loop.
 *  - PP-108: binding tables are rebuilt from supported actions only —
 *    unknown actions dropped, non-array values replaced by defaults,
 *    reserved keys and cross-action duplicates rejected (the action
 *    falls back to its default); the repair is recorded in fixes.
 *  - PP-109: a parseable object is not a save until it carries a
 *    well-shaped core field (isPlausibleSave); an implausible primary
 *    is recovered from the backup like an unparseable one.
 *  - PP-110: a failed storage read reports 'read-error', never 'fresh',
 *    and save() refuses to write while the read has failed — a
 *    transient failure can never overwrite the real save or its backup.
 *  - PP-114: per-level records carry foundFish (fish indices ever
 *    caught — permanent discovery, updated on pickup) alongside the
 *    competitive bestFish/medal/bestTime (valid completion only, PP-50).
 */

var SCHEMA_VERSION = 3;
var SAVE_KEY = 'penguinPeaksSaveV1';
var BACKUP_KEY = SAVE_KEY + '.bak';
var CORRUPT_KEY = SAVE_KEY + '.corrupt';
var MAX_LEVELS = 8 * 4; // 8 worlds x up to 4 levels; generous upper bound
var COSMETIC_SLOTS = ['scarf', 'hat', 'trail'];

/* PP-52: the campaign index — { levelIds: [id...], worldFish: {w: total} }
 * — is how sanitize()/migrate() validate W4+ records against level
 * data instead of a hardcoded table. The game passes its live index
 * (built from ALL_LEVELS) as the second SaveStore constructor arg.
 * When no index is passed, Node builds one lazily from the level
 * files (guarded: the inlined browser copy has no require/__dirname
 * and falls back to generic validation only). A failed read returns
 * null — validation degrades to the W1-3-only rules, never throws.
 * PP-72/PP-73/PP-80: the index also carries per-level fish totals
 * (levelFish), per-level secret ids (levelSecrets), per-world level
 * counts (worldLevels) and the campaign size (levels, worlds) — the
 * data sanitize() versions records against and caps counts with. */
function loadCampaignIndex() {
  try {
    if (typeof require === 'undefined' || typeof __dirname === 'undefined') return null;
    var fs = require('fs');
    var path = require('path');
    var manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'levels', 'manifest.json'), 'utf8'));
    var levelIds = [];
    var worldFish = {};
    var levelFish = {};
    var levelSecrets = {};
    var worldLevels = {};
    manifest.worlds.forEach(function (w) {
      var total = 0;
      worldLevels[w.id] = w.levels.length;
      w.levels.forEach(function (file) {
        var lv = JSON.parse(fs.readFileSync(path.join(__dirname, 'levels', file), 'utf8'));
        levelIds.push(lv.id);
        total += (lv.fish || []).length;
        levelFish[lv.id] = (lv.fish || []).length;
        levelSecrets[lv.id] = (lv.secrets || []).map(function (s) { return s.id; });
      });
      worldFish[w.id] = total;
    });
    return { levelIds: levelIds, worldFish: worldFish, levelFish: levelFish,
      levelSecrets: levelSecrets, worldLevels: worldLevels,
      levels: levelIds.length, worlds: manifest.worlds.length };
  } catch (e) { return null; }
}
var _defaultCampaignIndex = null;
var _defaultIndexTried = false;
function defaultCampaignIndex() {
  if (!_defaultIndexTried) { _defaultIndexTried = true; _defaultCampaignIndex = loadCampaignIndex(); }
  return _defaultCampaignIndex;
}

/* PP-109: the PRIMARY-side plausibility check — the mirror of
 * isRecoverableBackup for the load path. A parseable object is not
 * necessarily a save: {"nonsense":true} and {"schemaVersion":3,
 * "nonsense":true} carry no save field at all, and a v2-shaped object
 * with garbage core fields carries none that is well-shaped. Any of
 * those used to be silently migrated/sanitized into an empty profile
 * while a valid backup sat unused. A plausible save has at least one
 * well-shaped core progress field (bestZone, lifetimeFish, wins or
 * bestTime) — that accepts a genuine v1 save (which always wrote
 * bestZone + lifetimeFish) and the partial v1 fixtures the suite
 * migrates (bestZone only), while rejecting arbitrary objects. A
 * settings table with a bindings object counts too: a bindings table
 * only exists in saves, so a settings-only fragment (PP-25's fixtures)
 * is save-shaped even without progress fields — but a bare
 * {"settings":{}} or a bindings-less settings object does not count.
 * The same "recognized save field, well-shaped" rule covers the
 * other top-level fields the game itself writes: unlockedWorld (an
 * integer 1..8), ach / worldBest / levels (non-array objects — the
 * achievement map, the world-best map, the per-level records map).
 * The suite's unlock fixtures ({"unlockedWorld": 3}) are save-shaped
 * under this rule. A schemaVersion alone never counts: a bare
 * {"schemaVersion":3} is not a save. An implausible primary is
 * routed to _recover(), exactly like an unparseable one. */
function isPlausibleSave(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  if (Array.isArray(parsed.bestZone) && parsed.bestZone.length === 3 &&
      parsed.bestZone.every(function (v) { return typeof v === 'number' && isFinite(v); })) return true;
  if (typeof parsed.lifetimeFish === 'number' && isFinite(parsed.lifetimeFish) && parsed.lifetimeFish >= 0) return true;
  if (typeof parsed.wins === 'number' && isFinite(parsed.wins) && parsed.wins >= 0) return true;
  if (typeof parsed.bestTime === 'number' && isFinite(parsed.bestTime) && parsed.bestTime >= 0) return true;
  if (typeof parsed.unlockedWorld === 'number' && isFinite(parsed.unlockedWorld) &&
      Math.floor(parsed.unlockedWorld) === parsed.unlockedWorld &&
      parsed.unlockedWorld >= 1 && parsed.unlockedWorld <= 8) return true;
  var isMap = function (v) { return v && typeof v === 'object' && !Array.isArray(v); };
  /* WS-NEW6 (PP-147): an EMPTY map is not save-shaped. {"schemaVersion":3,
     "levels":{}} used to count as plausible (isMap(levels) was true), so
     load() returned 'ok' with an empty profile while a valid backup sat
     unused. A map counts only when it holds at least one entry, and a
     levels map counts only when at least one entry is a recognisable
     per-level record (an object carrying a record field). The same rule
     covers ach (at least one true entry) and worldBest (at least one
     null-or-record entry). A genuine save always carries well-shaped
     numeric core fields anyway, so this tightens only fragments. */
  /* WS-FIX9 (PP-161, REAUDIT-A F-03): the record test is now
     PROGRESS-aware, not shape-only. An entry carrying only
     zero/false/empty values (bestFish 0, completed false,
     medal 'none', empty secretsFound/foundFish) is a fragment with no
     progress — it used to count as save-shaped and block a valid
     backup. A levels entry counts only when it shows progress
     (bestFish>0, bestTime>0, medal other than 'none',
     completed===true, non-empty secretsFound/foundFish). */
  var hasRecordEntry = function (m) {
    return Object.keys(m).some(function (k) {
      var e = m[k];
      if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
      if (typeof e.bestFish === 'number' && e.bestFish > 0) return true;
      if (typeof e.bestTime === 'number' && e.bestTime > 0) return true;
      if (typeof e.medal === 'string' && e.medal !== 'none' && e.medal !== '') return true;
      if (e.completed === true) return true;
      if (Array.isArray(e.secretsFound) && e.secretsFound.length > 0) return true;
      if (Array.isArray(e.foundFish) && e.foundFish.length > 0) return true;
      return false;
    });
  };
  if (isMap(parsed.levels) && hasRecordEntry(parsed.levels)) return true;
  if (isMap(parsed.ach) && Object.keys(parsed.ach).some(function (k) { return parsed.ach[k] === true; })) return true;
  /* WS-FIX9 (PP-161): a worldBest entry counts only when it shows
     progress (time>0 or fish>0). A null entry is the "no best yet"
     sentinel and {time:0,fish:0} is a zero record — neither is
     progress, and both used to count as save-shaped. */
  if (isMap(parsed.worldBest) && Object.keys(parsed.worldBest).some(function (k) {
    var e = parsed.worldBest[k];
    return e && typeof e === 'object' && !Array.isArray(e) &&
      ((typeof e.time === 'number' && isFinite(e.time) && e.time > 0) ||
       (typeof e.fish === 'number' && isFinite(e.fish) && e.fish > 0));
  })) return true;
  var b = isMap(parsed.settings) ? parsed.settings.bindings : undefined;
  if (b && typeof b === 'object' && !Array.isArray(b) && Object.keys(b).length > 0) return true;
  return false;
}

/* WS-NEW6 (PP-147): the minimum structural requirements, per supported
 * save schema, that isPlausibleSave() enforces. Documented here so a
 * future schema change updates the contract in one place:
 *  - v1 (no/non-numeric schemaVersion): at least one well-shaped numeric
 *    core field (bestZone[3] / lifetimeFish / wins / bestTime /
 *    unlockedWorld). v1 never wrote levels/ach/worldBest maps.
 *  - v2 (schemaVersion 2): the v1 core fields, or a non-empty worldBest
 *    / ach map, or a settings table with a non-empty bindings object.
 *  - v3 (schemaVersion 3): the v2 fields, or a non-empty levels map
 *    holding at least one recognisable per-level record.
 * A schemaVersion alone never counts, and an empty map never counts —
 * {"schemaVersion":3,"levels":{}} is not a save under any schema. */
function minSaveRequirements(version) {
  if (version === 1) return 'v1: one well-shaped numeric core field (bestZone/lifetimeFish/wins/bestTime/unlockedWorld)';
  if (version === 2) return 'v2: v1 core field, or non-empty worldBest/ach map, or settings with non-empty bindings';
  return 'v3: v2 fields, or a non-empty levels map with at least one recognisable per-level record';
}

/* PP-61/PP-93: the core-shape check shared by the save side and the
 * recovery side. A value is a plausible save only when it is a
 * non-array object with a 3-number bestZone and sane lifetimeFish /
 * wins. (bestZone values are finite numbers; sanitize() clamps them
 * to their real range on load — a negative entry is still a save,
 * just a hand-edited one.) */
function hasSaneCoreFields(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  if (!Array.isArray(parsed.bestZone) || parsed.bestZone.length !== 3 ||
      parsed.bestZone.some(function (v) { return typeof v !== 'number' || !isFinite(v); })) return false;
  if (typeof parsed.lifetimeFish !== 'number' || !isFinite(parsed.lifetimeFish) || parsed.lifetimeFish < 0) return false;
  if (typeof parsed.wins !== 'number' || !isFinite(parsed.wins) || parsed.wins < 0) return false;
  return true;
}

/* PP-61: a previous primary only qualifies as the "last known good"
 * backup when it is a v3-shaped save — a non-array object with a
 * numeric schemaVersion in [1, SCHEMA_VERSION] and sane core fields.
 * A parseable array, a malformed object ({"nonsense":true}) and a
 * future-schema primary all fail: the good backup is left untouched.
 * (A schemaVersion-less genuine v1 save therefore is not backed up —
 * acceptable: the migrated v3 save becomes the new primary.) */
function isBackupCandidate(parsed) {
  if (!hasSaneCoreFields(parsed)) return false;
  if (typeof parsed.schemaVersion !== 'number' || !isFinite(parsed.schemaVersion) ||
      parsed.schemaVersion < 1 || parsed.schemaVersion > SCHEMA_VERSION) return false;
  return true;
}

/* PP-93: the recovery side applies the SAME structural validation as
 * the save side — a backup that fails it is never a "recovered" save.
 * It accepts what isBackupCandidate() accepts, PLUS a genuine
 * schemaVersion-less v1-shaped save (v1 predates the version field, so
 * a real v1 backup has no schemaVersion at all — see test-m2g-save.js).
 * A backup WITH a version field must pass isBackupCandidate(): a
 * present-but-malformed version (non-numeric, 0, future) is refused,
 * so {"nonsense":true}, a bare {"schemaVersion":3} (no save fields)
 * and junk core fields all fall through to 'corrupt' with the bad
 * bytes preserved under .corrupt — never 'recovered' with invented
 * progress. */
function isRecoverableBackup(parsed) {
  if (isBackupCandidate(parsed)) return true;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  if (parsed.schemaVersion !== undefined) return false;
  return hasSaneCoreFields(parsed);
}

function clampInt(v, lo, hi, fallback) {
  v = Math.floor(Number(v));
  if (!isFinite(v)) return fallback;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function defaultSettings() {
  return {
    quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8, muted: false,
    reduceShake: false, reduceFlash: false,
    bindings: {
      forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      jump: ['Space'], dash: ['ShiftLeft', 'ShiftRight', 'KeyK'], slide: ['KeyX'],
      // M4 Step 3: the pause binding is part of the game's saved table
      // (the prototype omitted it — the game would have lost Pause on
      // defaults). InputState ignores it (not a gameplay action).
      pause: ['KeyP', 'Escape']
    }
  };
}

/* PP-25/SEC-01: allowlist of real KeyboardEvent.code values — the single
 * copy, owned here. A saved binding must be one of these; anything else
 * (markup, script, junk) is dropped by sanitize() on load and rejected
 * by the game's setBinding() at rebind time. Built from the UI Events
 * code tables; length capped (real codes are <= 15 chars). */
var VALID_KEY_CODE_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-9]|2[0-4])|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|MetaLeft|MetaRight|Escape|Enter|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|NumLock|ScrollLock|Pause|PrintScreen|ContextMenu|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Backquote|Backslash|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadDecimal|NumpadEnter|NumpadEqual|AudioVolumeUp|AudioVolumeDown|AudioVolumeMute|MediaPlayPause|MediaStop|MediaTrackNext|MediaTrackPrevious|BrowserBack|BrowserForward|BrowserRefresh|BrowserHome|LaunchApplication1|LaunchApplication2)$/;
function isValidKeyCode(code) {
  return typeof code === 'string' && code.length <= 15 && VALID_KEY_CODE_RE.test(code);
}
/* PP-25: keep at most 4 allowlisted codes per action; an action left
 * with nothing keeps its default binding instead of going unbound. */
function sanitizeBindings(list, fallback) {
  if (!Array.isArray(list)) return fallback.slice();
  var out = [];
  for (var i = 0; i < list.length && out.length < 4; i++) if (isValidKeyCode(list[i])) out.push(list[i]);
  return out.length ? out : fallback.slice();
}

/* PP-108: the game's UI-reserved keys — fixed functions (Collection /
   Trophies / Restart / Settings + Enter) that can never be bound to a
   gameplay action (the game's setBinding() enforces the same set, and
   InputState's RESERVED_CODES includes them too). Escape is NOT in it:
   the pause binding legitimately uses Escape. Named SAVE_* because the
   game itself declares RESERVED_BINDING_CODES (an object) in the same
   IIFE scope — sharing the name would let the game's assignment
   overwrite this array after boot and break sanitizeBindingTable(). */
var SAVE_RESERVED_BIND_CODES = ['KeyC', 'KeyT', 'KeyR', 'KeyO', 'Enter'];

/* PP-108: rebuild a binding table from supported actions only.
 * The old per-action sanitizeBindings() kept unknown actions in the
 * table (it only iterated the defaults), accepted non-array values
 * per action only by accident, and never checked duplicates or
 * reserved keys — so an unknown action with a string value threw in
 * InputState._buildCodeMap() at boot, an unknown/duplicate code
 * shadowed a real action's key, and a reserved KeyR left the player
 * with no working jump key. This rebuilds the whole table:
 *  - only the default table's actions survive (unknown actions dropped);
 *  - a non-array value for an action is replaced by that action's default;
 *  - reserved codes are rejected (the action falls back to its default
 *    when nothing usable remains);
 *  - a code claimed by two actions is kept by the FIRST action in
 *    canonical order (forward, back, left, right, jump, dash, slide,
 *    pause) — a duplicate never unbinds the earlier action;
 *  - at most 4 codes per action, as before.
 * Returns { bindings, fixes } — fixes is the clear record of what was
 * dropped or repaired, returned by load() alongside the data. */
function sanitizeBindingTable(saved, fallback) {
  var fixes = [];
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    fixes.push('bindings reset to defaults (not an object)');
    return { bindings: JSON.parse(JSON.stringify(fallback)), fixes: fixes };
  }
  var out = {};
  var claimed = {};
  Object.keys(fallback).forEach(function (action) {
    var list = saved[action];
    var kept = [];
    if (Array.isArray(list)) {
      list.forEach(function (code) {
        if (!isValidKeyCode(code)) return;
        if (SAVE_RESERVED_BIND_CODES.indexOf(code) >= 0) {
          fixes.push('bindings.' + action + ': reserved ' + code + ' rejected');
          return;
        }
        if (claimed[code]) {
          fixes.push('bindings.' + action + ': duplicate ' + code + ' rejected (kept by ' + claimed[code] + ')');
          return;
        }
        claimed[code] = action;
        if (kept.length < 4) kept.push(code);
      });
    } else if (list !== undefined) {
      fixes.push('bindings.' + action + ': non-array value replaced by the default');
    }
    if (!kept.length) {
      if (list !== undefined) fixes.push('bindings.' + action + ': fell back to the default');
      kept = fallback[action].slice();
    }
    out[action] = kept;
  });
  Object.keys(saved).forEach(function (action) {
    if (!Object.prototype.hasOwnProperty.call(fallback, action)) {
      fixes.push('bindings: unknown action ' + action + ' dropped');
    }
  });
  return { bindings: out, fixes: fixes };
}

function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    bestZone: [0, 0, 0],          // v2 compat: best fish per world 1-3
    lifetimeFish: 0, wins: 0, bestTime: 0,
    ach: {}, settings: defaultSettings(), unlockedWorld: 1,
    // M4 Step 3: per-world challenge records (PP-11) are a v2 field and
    // must survive the v3 migration — the prototype dropped them.
    worldBest: { 1: null, 2: null, 3: null },
    levels: {},                    // v3: levelId -> record (see below)
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},                  // v3: levelId -> { time, valid, fish, fingerprint } (PP-127)
    // PP-72: competitive-record versioning. bestTimeCampaign stamps
    // the campaign the current bestTime was set on ({levels, worlds});
    // a record whose version mismatches the current campaign is
    // archived below (preserved, never compared). worldBest[w] carries
    // the same idea as a `levels` field (see sanitize()).
    bestTimeCampaign: null,
    legacyBestTimes: [],           // [{ time, levels, worlds }] — retired campaign bests
    legacyWorldBests: [],          // [{ world, time, fish, levels }] — retired world bests
    // PP-127: per-level bests retired when the campaign content
    // fingerprint changes ({ levelId, time, fish, medal, fingerprint })
    // — preserved, never compared again, like the other archives.
    legacyBestRuns: [],             // [{ levelId, time, fish, medal, fingerprint }]
    // WS-NEW6 (PP-150): migration provenance for per-world bests whose
    // record carries no stamp of its own ({ world: 'historical-
    // unversioned' | 'migrated-v1v2' | 'current' }). A world best with
    // no `levels`/`fingerprint` stamp cannot be proven to belong to
    // the current campaign, so it is NOT compared by time: winWorld()
    // treats it as stale, supersedes it on the first current win and
    // archives it. The record itself keeps its exact {time, fish}
    // shape (frozen arch-save guarantee) — only this side map names
    // its provenance.
    worldBestProvenance: {}
  };
}

function defaultLevelRecord() {
  return { bestFish: 0, bestTime: 0, medal: 'none', secretsFound: [], completed: false,
    /* PP-114: permanent discovery — the fish indices ever caught in
       this level. Unlike bestFish/medal/bestTime (competitive records,
       updated only by recordLevelRun() on valid completion, PP-50),
       foundFish grows the moment a fish is caught, so an abandoned
       run keeps its collection. */
    foundFish: [] };
}

/** Validate + clamp a parsed save object in place. Returns list of fixes applied.
 * campaignIndex (optional) is { levelIds, worldFish } — see loadCampaignIndex;
 * without it, W4+ validation falls back to the generic rules. */
function sanitize(data, campaignIndex) {
  var idx = campaignIndex || defaultCampaignIndex();
  var fixes = [];
  if (!Array.isArray(data.bestZone)) { data.bestZone = [0, 0, 0]; fixes.push('bestZone reset'); }
  for (var i = 0; i < 3; i++) {
    var before = data.bestZone[i];
    /* WS-CAMP123 (PP-104): the zone best is capped at the world's own
       fish total from the campaign index, not the old hardcoded 8 —
       Worlds 1-3 now hold 26 fish each, and the old cap silently
       dropped every zone best above 8 on load. */
    data.bestZone[i] = clampInt(data.bestZone[i], 0, idx.worldFish[i + 1] || 8, 0);
    if (data.bestZone[i] !== before) fixes.push('bestZone[' + i + '] clamped');
  }
  data.lifetimeFish = clampInt(data.lifetimeFish, 0, 1e9, 0);
  data.wins = clampInt(data.wins, 0, 1e9, 0);
  data.bestTime = (typeof data.bestTime === 'number' && isFinite(data.bestTime) && data.bestTime >= 0)
    ? data.bestTime : 0;
  // PP-72: competitive-record versioning. The legacy archives are
  // validated (well-shaped entries only) and capped at 10 each.
  if (!Array.isArray(data.legacyBestTimes)) data.legacyBestTimes = [];
  data.legacyBestTimes = data.legacyBestTimes.filter(function (e) {
    return e && typeof e === 'object' && typeof e.time === 'number' && isFinite(e.time) && e.time > 0 &&
      Number.isInteger(e.levels) && e.levels >= 0 && Number.isInteger(e.worlds) && e.worlds >= 0;
  }).slice(0, 10);
  if (!Array.isArray(data.legacyWorldBests)) data.legacyWorldBests = [];
  data.legacyWorldBests = data.legacyWorldBests.filter(function (e) {
    return e && typeof e === 'object' && Number.isInteger(e.world) && e.world >= 1 && e.world <= 8 &&
      typeof e.time === 'number' && isFinite(e.time) && e.time >= 0 &&
      typeof e.fish === 'number' && isFinite(e.fish) && e.fish >= 0 &&
      Number.isInteger(e.levels) && e.levels >= 1;
  }).slice(0, 10);
  // PP-127: per-level bests retired on a content-fingerprint change
  // are validated the same way (well-shaped entries only) and capped.
  if (!Array.isArray(data.legacyBestRuns)) data.legacyBestRuns = [];
  data.legacyBestRuns = data.legacyBestRuns.filter(function (e) {
    return e && typeof e === 'object' && typeof e.levelId === 'string' && e.levelId.length > 0 &&
      typeof e.time === 'number' && isFinite(e.time) && e.time > 0 &&
      typeof e.fish === 'number' && isFinite(e.fish) && e.fish >= 0 &&
      (e.fingerprint === undefined || e.fingerprint === null || typeof e.fingerprint === 'string') &&
      (e.medal === undefined || ['none', 'bronze', 'silver', 'gold'].indexOf(e.medal) >= 0);
  }).slice(0, 50);
  // PP-72 (revised): a bestTime whose campaign version mismatches
  // the current campaign is KEPT, stamp and all — load never retires
  // it. The version-aware comparison in winGame() supersedes it the
  // first time the current campaign is won (archiving it then), so a
  // stale record can never block a new-campaign best. Load-time
  // retirement would break the frozen M2g/PP-08 guarantees that
  // migration/load preserves bestTime. An unversioned v3 record has
  // no meta because it predates versioning — v3 IS the current
  // 12-level era, so it is stamped current, not retired.
  // (A v1/v2 bestTime arrives here already stamped {levels:3,
  // worlds:3} by migrate().)
  // WS-NEW6 (PP-150): that stamp is NO LONGER a silent claim that the
  // record was set on the current campaign. An unversioned historical
  // record is stamped with provenance:'historical-unversioned' and the
  // campaign content fingerprint when the index carries one
  // (fingerprint:null when it does not — "unknown revision", never a
  // guess at the current one). winGame() treats any stamped record
  // whose provenance is present and not 'current' as stale — the first
  // win on the current campaign supersedes it however slow it is, and
  // the old record moves to legacyBestTimes with its provenance kept.
  // A record that ALREADY carries a stamp ({levels, worlds} and
  // optionally a fingerprint, written by an earlier build) is left
  // exactly as it is: PP-72 precedent — an unstamped-by-us record
  // stays comparable by time unless its fingerprint proves otherwise.
  var campLevels = idx ? idx.levels : null;
  var campWorlds = idx ? idx.worlds : null;
  if (data.bestTime > 0) {
    var meta = data.bestTimeCampaign;
    if (!meta || typeof meta !== 'object' ||
        !Number.isInteger(meta.levels) || !Number.isInteger(meta.worlds)) {
      if (campLevels !== null && campWorlds !== null) {
        data.bestTimeCampaign = { levels: campLevels, worlds: campWorlds,
          fingerprint: (idx && typeof idx.fingerprint === 'string') ? idx.fingerprint : null,
          provenance: 'historical-unversioned' };
      }
    }
    // A stamped record from another campaign shape is left exactly
    // as it is — winGame() compares versions, not raw times.
  } else {
    data.bestTimeCampaign = null;
  }
  if (!data.ach || typeof data.ach !== 'object' || Array.isArray(data.ach)) { data.ach = {}; fixes.push('ach reset'); }
  else Object.keys(data.ach).forEach(function (k) { if (data.ach[k] !== true) delete data.ach[k]; });
  data.unlockedWorld = clampInt(data.unlockedWorld, 1, 8, 1);
  // PP-11/PP-52: per-world challenge records — null or {time >= 0,
  // fish 0..(that world's fish total)}; anything else is reset to
  // null rather than trusted. The cap comes from level data (8/8/8/
  // 25/26/24 today), never a hardcoded table; a world with no levels
  // yet (7-8) cannot hold a record, so its entry is reset to null.
  if (!data.worldBest || typeof data.worldBest !== 'object' || Array.isArray(data.worldBest)) {
    data.worldBest = { 1: null, 2: null, 3: null };
  } else {
    // WS-NEW6 (PP-150): the provenance side map — validated like any
    // other field (unknown values dropped, never trusted).
    if (!data.worldBestProvenance || typeof data.worldBestProvenance !== 'object' || Array.isArray(data.worldBestProvenance)) {
      data.worldBestProvenance = {};
    } else {
      Object.keys(data.worldBestProvenance).forEach(function (k) {
        if (['historical-unversioned', 'migrated-v1v2', 'current'].indexOf(data.worldBestProvenance[k]) < 0) {
          delete data.worldBestProvenance[k];
        }
      });
    }
    for (var w = 1; w <= 8; w++) {
      var wb = data.worldBest[w];
      if (wb === null || wb === undefined) continue;
      // Without an index the world may or may not exist yet (the
      // inlined browser copy before the game passes its live index) —
      // validate the SHAPE only and keep the record; a known-absent
      // world (index present, world not in it) is reset to null.
      var cap = idx ? idx.worldFish[w] : (w <= 3 ? 8 : Infinity);
      if (cap === undefined) {
        data.worldBest[w] = null; fixes.push('worldBest[' + w + '] reset (no such world yet)');
        continue;
      }
      if (!wb || typeof wb !== 'object' || typeof wb.time !== 'number' || !isFinite(wb.time) || wb.time < 0 ||
          typeof wb.fish !== 'number' || !isFinite(wb.fish)) {
        data.worldBest[w] = null; fixes.push('worldBest[' + w + '] reset');
        continue;
      }
      var clamped = Math.max(0, Math.min(cap, Math.floor(wb.fish)));
      if (clamped !== wb.fish) fixes.push('worldBest[' + w + '] fish clamped');
      // PP-72 (revised): a per-world record stamped with a different
      // level count than the world has now was set on another campaign
      // shape — it is KEPT, stamp and all. Load never retires it; the
      // version-aware comparison in winWorld() supersedes it (archiving
      // it then) the first time the world is won at its current shape,
      // so a stale record can never block a new world best. A record
      // with no `levels` stamp predates versioning and is kept (v3 is
      // the current era; migrate() stamps v1/v2 records).
      var wbRec = { time: wb.time, fish: clamped };
      if (typeof wb.levels === 'number' && Number.isInteger(wb.levels) && wb.levels >= 1) wbRec.levels = wb.levels;
      // PP-127: a world best stamped with a content fingerprint keeps
      // it — the stamp is what tells one campaign's record from
      // another's; an unstamped record predates fingerprinting.
      if (typeof wb.fingerprint === 'string') wbRec.fingerprint = wb.fingerprint;
      // WS-NEW6 (PP-150): a record with no stamp of its own (no
      // `levels`, no fingerprint) is historical, not current — its
      // provenance is recorded in the side map, and winWorld() will
      // not compare it by time. A stamped record speaks for itself,
      // so any side-map entry for it is dropped. The record's own
      // {time, fish} shape is never altered.
      if (wbRec.levels === undefined && wbRec.fingerprint === undefined) {
        data.worldBestProvenance[w] = 'historical-unversioned';
      } else {
        delete data.worldBestProvenance[w];
      }
      data.worldBest[w] = wbRec;
    }
  }
  if (!data.settings || typeof data.settings !== 'object') {
    data.settings = defaultSettings(); fixes.push('settings reset');
  } else {
    var def = defaultSettings();
    if (['high', 'medium', 'low'].indexOf(data.settings.quality) < 0) data.settings.quality = def.quality;
    data.settings.renderScale = clampInt((data.settings.renderScale || 1) * 100, 50, 100, 100) / 100;
    data.settings.musicVol = Math.max(0, Math.min(1, Number(data.settings.musicVol) || 0));
    data.settings.sfxVol = Math.max(0, Math.min(1, Number(data.settings.sfxVol) || 0));
    if (typeof data.settings.muted !== 'boolean') data.settings.muted = false;
    if (typeof data.settings.reduceShake !== 'boolean') data.settings.reduceShake = false;
    if (typeof data.settings.reduceFlash !== 'boolean') data.settings.reduceFlash = false;
    // PP-25/PP-108: a hostile or junk saved binding is dropped on load;
    // an action left with nothing keeps its default binding. The table
    // is REBUILT from the default actions only — an unknown action, a
    // non-array value, a reserved key or a duplicate code never reaches
    // the game's InputState (see sanitizeBindingTable).
    var rebuilt = sanitizeBindingTable(data.settings.bindings, def.bindings);
    data.settings.bindings = rebuilt.bindings;
    fixes.push.apply(fixes, rebuilt.fixes);
  }
  if (!data.levels || typeof data.levels !== 'object' || Array.isArray(data.levels)) data.levels = {};
  // PP-52: per-level records are validated generically AND against the
  // campaign index — a record under a level id that does not exist is
  // an orphan (the PP-44 class) and is DELETED, not left unvalidated.
  // (The old code's .slice(0, MAX_LEVELS) also left every key past the
  // 32nd untouched; the loop below covers all keys.) Without an index
  // (browser copy with no game-passed index) only the generic checks
  // run — the game always passes its live index, so orphans are
  // dropped in practice.
  Object.keys(data.levels).forEach(function (id) {
    if (idx && idx.levelIds.indexOf(id) < 0) {
      delete data.levels[id]; fixes.push('orphan level record ' + id + ' dropped');
      return;
    }
    var r = data.levels[id] || {};
    var rec = defaultLevelRecord();
    // PP-73: the cap is the level's REAL fish total from the campaign
    // index (8 for world1-level1) — never the generic 99, which lets
    // a hand-edited save claim impossible collections.
    var fishCap = (idx && idx.levelFish && typeof idx.levelFish[id] === 'number') ? idx.levelFish[id] : 99;
    rec.bestFish = clampInt(r.bestFish, 0, fishCap, 0);
    rec.bestTime = (typeof r.bestTime === 'number' && isFinite(r.bestTime) && r.bestTime >= 0) ? r.bestTime : 0;
    rec.medal = ['none', 'bronze', 'silver', 'gold'].indexOf(r.medal) >= 0 ? r.medal : 'none';
    // PP-73: keep only secret ids the level actually has (when the
    // index knows them), deduplicated.
    var knownSecrets = (idx && idx.levelSecrets && Array.isArray(idx.levelSecrets[id])) ? idx.levelSecrets[id] : null;
    rec.secretsFound = Array.isArray(r.secretsFound) ? r.secretsFound.filter(function (s, i, arr) {
      return typeof s === 'string' && arr.indexOf(s) === i && (knownSecrets === null || knownSecrets.indexOf(s) >= 0);
    }) : [];
    rec.completed = r.completed === true;
    /* PP-114: permanent discovery — fish indices ever caught in this
       level. Validated like secretsFound: integers in range,
       deduplicated. A record without it (pre-PP-114 save) starts empty
       and accumulates from the next catch; the collection total still
       counts bestFish (see worldBestFish), so legacy totals never drop. */
    rec.foundFish = Array.isArray(r.foundFish) ? r.foundFish.filter(function (ix, i, arr) {
      return Number.isInteger(ix) && ix >= 0 && ix < fishCap && arr.indexOf(ix) === i;
    }) : [];
    data.levels[id] = rec;
  });
  if (!data.cosmetics || typeof data.cosmetics !== 'object') {
    data.cosmetics = defaultSave().cosmetics;
  } else {
    if (!Array.isArray(data.cosmetics.owned)) data.cosmetics.owned = ['scarf-red'];
    if (!data.cosmetics.equipped || typeof data.cosmetics.equipped !== 'object') {
      data.cosmetics.equipped = { scarf: 'scarf-red', hat: null, trail: null };
    }
  }
  if (!data.bestRuns || typeof data.bestRuns !== 'object' || Array.isArray(data.bestRuns)) data.bestRuns = {};
  // PP-80: a best run is a competitive record — it must name a real
  // level, be eligible (valid only; an invalid run is practice, never
  // a record), and stay within the level's real fish total. Anything
  // else is dropped, not normalized into a record.
  Object.keys(data.bestRuns).forEach(function (id) {
    var run = data.bestRuns[id];
    if (idx && idx.levelIds.indexOf(id) < 0) {
      delete data.bestRuns[id]; fixes.push('orphan bestRun ' + id + ' dropped');
      return;
    }
    if (!run || typeof run.time !== 'number' || !isFinite(run.time) || run.time <= 0) { delete data.bestRuns[id]; return; }
    if (run.valid !== true) {
      delete data.bestRuns[id]; fixes.push('ineligible bestRun ' + id + ' dropped');
      return;
    }
    if (typeof run.fish !== 'number' || !isFinite(run.fish) || Math.floor(run.fish) !== run.fish || run.fish < 0) {
      delete data.bestRuns[id]; fixes.push('bestRun ' + id + ' fish invalid, dropped');
      return;
    }
    var runCap = (idx && idx.levelFish && typeof idx.levelFish[id] === 'number') ? idx.levelFish[id] : Infinity;
    if (run.fish > runCap) {
      delete data.bestRuns[id]; fixes.push('bestRun ' + id + ' fish over cap, dropped');
      return;
    }
    // PP-127: a best run's content fingerprint is a string stamp or
    // absent (legacy, pre-fingerprinting); anything else is junk.
    if (run.fingerprint !== undefined && run.fingerprint !== null && typeof run.fingerprint !== 'string') run.fingerprint = null;
    run.valid = true;
  });
  return fixes;
}

/** Migrate a v1/v2 parsed save to v3. Returns the migrated object. */
function migrate(parsed, campaignIndex) {
  var idx = campaignIndex || defaultCampaignIndex();
  var data = defaultSave();
  if (Array.isArray(parsed.bestZone)) {
    /* WS-CAMP123 (PP-104): same index-derived cap as sanitize() — a v2
       zone best of 26 must survive migration, not clamp to 8. */
    for (var i = 0; i < 3; i++) data.bestZone[i] = clampInt(parsed.bestZone[i], 0, idx.worldFish[i + 1] || 8, 0);
  }
  data.lifetimeFish = clampInt(parsed.lifetimeFish, 0, 1e9, 0);
  data.wins = clampInt(parsed.wins, 0, 1e9, 0);
  data.bestTime = (typeof parsed.bestTime === 'number' && isFinite(parsed.bestTime) && parsed.bestTime >= 0)
    ? parsed.bestTime : 0;
  // PP-72 (revised): a v1/v2 bestTime was set on the 3-world campaign
  // (Worlds 4+ arrived with v3) — it is PRESERVED, stamped as the
  // 3-world record it is. The frozen M2g test requires migration to
  // keep bestTime, and load never retires records; the version-aware
  // comparison in winGame() supersedes it (archiving it then) the
  // first time the current campaign is won, so it can never block a
  // new-campaign best.
  // WS-NEW6 (PP-150): the stamp carries its migration provenance
  // ('migrated-v1v2') and fingerprint:null (the pre-fingerprint era
  // has no content revision to name — never guessed as current), so
  // the record is never silently read as a current-campaign best.
  if (data.bestTime > 0) {
    data.bestTimeCampaign = { levels: 3, worlds: 3, fingerprint: null, provenance: 'migrated-v1v2' };
  }
  if (parsed.ach && typeof parsed.ach === 'object') {
    Object.keys(parsed.ach).forEach(function (k) { if (parsed.ach[k] === true) data.ach[k] = true; });
  }
  // PP-11/PP-52: per-world challenge records are a v2 field — carry
  // them over for worlds 1..8 (a null or malformed entry is left null;
  // sanitize() re-checks). The fish cap is per-world from level data —
  // clamping a W4 record to 8 would corrupt a legitimate 25-fish best.
  if (parsed.worldBest && typeof parsed.worldBest === 'object') {
    for (var w = 1; w <= 8; w++) {
      var wb = parsed.worldBest[w];
      // Without an index, keep well-shaped records for worlds 4+ too
      // (the inlined copy before the game passes its live index) —
      // only a known-absent world (index present, world not in it)
      // is dropped; sanitize() re-checks the rest.
      var cap = idx ? idx.worldFish[w] : (w <= 3 ? 8 : Infinity);
      if (cap === undefined) continue;
      if (wb && typeof wb === 'object' && typeof wb.time === 'number' && isFinite(wb.time) && wb.time >= 0 &&
          typeof wb.fish === 'number' && isFinite(wb.fish)) {
        // PP-72: do NOT stamp a `levels` version here. The frozen
        // arch-save / arch-save-live tests require a migrated worldBest
        // to keep its exact {time, fish} shape, and stamping is
        // unnecessary for correctness: v2-era records exist only for
        // Worlds 1-3, whose level counts never changed (1 each), so an
        // unstamped migrated record is definitionally current-shape —
        // winWorld() treats unstamped records as comparable, and
        // stamps every NEW world best it sets. (bestTimeCampaign IS
        // stamped above: the campaign shape DID change, 3 -> 12 levels.)
        var wbRec = { time: wb.time, fish: Math.max(0, Math.min(cap, Math.floor(wb.fish))) };
        data.worldBest[w] = wbRec;
      }
    }
  }
  if (parsed.unlockedWorld) data.unlockedWorld = clampInt(parsed.unlockedWorld, 1, 8, 1);
  if (parsed.settings && typeof parsed.settings === 'object') {
    // Merge saved settings over defaults (v2 behaviour, preserved).
    var merged = defaultSettings();
    Object.keys(merged).forEach(function (k) {
      if (parsed.settings[k] !== undefined) merged[k] = parsed.settings[k];
    });
    data.settings = merged;
  }
  // Seed v3 per-level records from the v2 per-world bests, so existing
  // players keep their progress: world N's best maps to its final level.
  // WS-M4QUAL (PP-44): Worlds 1-3 ship ONE level each (worldN-level1);
  // the old map seeded records under worldN-level3, ids that do not
  // exist — orphaned records nothing ever reads. Seed the real ids.
  var worldFinalLevel = { 1: 'world1-level1', 2: 'world2-level1', 3: 'world3-level1' };
  [0, 1, 2].forEach(function (zi) {
    var best = data.bestZone[zi];
    if (best > 0) {
      var rec = defaultLevelRecord();
      // PP-89: preserve the collection progress (bestFish) but NEVER
      // invent completion — v2 had no per-level completion concept, so
      // a bestZone of 1 (one fish collected) must not become a
      // completed level, and neither must a full 8/8 count: the player
      // keeps the fish and the world unlock, and re-clears the level
      // once for the completed flag. The old `completed = best >= 1`
      // marked every level with a single collected fish complete.
      rec.bestFish = best; rec.completed = false;
      data.levels[worldFinalLevel[zi + 1]] = rec;
    }
  });
  sanitize(data, idx);
  data.schemaVersion = SCHEMA_VERSION;
  return data;
}

function SaveStore(storage, campaignIndex) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
    throw new Error('SaveStore needs a storage with getItem/setItem (localStorage-compatible)');
  }
  this.storage = storage;
  // PP-52: the campaign index the game passes (built from ALL_LEVELS);
  // when omitted, sanitize()/migrate() fall back to the Node default.
  this.campaignIndex = campaignIndex || null;
  this.saveError = false;
  /* PP-110: set when a storage READ has failed (load() or the
     previous-primary read inside save()). While it is set, save()
     refuses to write — a transient read failure must never lead to a
     fresh profile overwriting the real save (and then the good
     backup). Cleared by the next successful read. */
  this.readError = false;
}

/**
 * Load the save. Returns { status, data, fixes } where status is:
 *  'ok' | 'fresh' (no save yet) | 'migrated' (v1/v2 upgraded to v3) |
 *  'recovered' (primary corrupt, backup restored) |
 *  'future' (newer schema — data is null, caller must NOT overwrite) |
 *  'read-error' (PP-110: storage could not be read — data is a fresh
 *  default for in-memory play only, and save() refuses to write until
 *  a read succeeds, so the unread primary is never overwritten) |
 *  'corrupt' (both slots unreadable — data is a fresh default, the bad
 *  bytes were preserved under SAVE_KEY + '.corrupt' for diagnosis).
 */
SaveStore.prototype.load = function () {
  var raw = null;
  try {
    raw = this.storage.getItem(SAVE_KEY);
    /* A read that succeeds clears a previous read failure — storage
       has recovered, so saving is safe again. */
    this.readError = false;
  } catch (e) {
    /* PP-110: a failed read is NOT "no save". Reporting 'fresh' here
       used to let the next persist overwrite the real save (and the
       one after that the good backup) once storage recovered. */
    this.saveError = true;
    this.readError = true;
    return { status: 'read-error', data: defaultSave(),
      fixes: ['storage read failed — existing save left untouched'] };
  }
  if (raw === null || raw === undefined) return { status: 'fresh', data: defaultSave(), fixes: [] };
  var parsed;
  try { parsed = JSON.parse(raw); }
  catch (e) { return this._recover(raw); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return this._recover(raw);
  // M4 Step 3: a missing or NON-NUMERIC schemaVersion is a malformed v1
  // save, not a future one — the game has always normalized those (m2g
  // behaviour); only a NUMERIC version newer than ours is future.
  var version = parsed.schemaVersion;
  if (typeof version !== 'number' || !isFinite(version)) version = 1;
  if (version > SCHEMA_VERSION) {
    return { status: 'future', data: null, fixes: [], futureVersion: parsed.schemaVersion };
  }
  /* PP-109: a parseable object is not necessarily a save. An
     implausible primary (no well-shaped core field) is routed to
     _recover() like an unparseable one, so a valid backup is restored
     instead of silently migrating arbitrary bytes into an empty
     profile. Genuine v1/v2 saves pass (see isPlausibleSave). */
  if (!isPlausibleSave(parsed)) return this._recover(raw);
  if (version < SCHEMA_VERSION) {
    var migrated = migrate(parsed, this.campaignIndex);
    return { status: 'migrated', data: migrated, fixes: ['migrated v' + version + ' -> v' + SCHEMA_VERSION] };
  }
  var fixes = sanitize(parsed, this.campaignIndex);
  parsed.schemaVersion = SCHEMA_VERSION;
  return { status: 'ok', data: parsed, fixes: fixes };
};

/* WS-NEW6 (PP-148): backup recovery distinguishes four backup states,
 * reported on the result as `backupStatus`:
 *  - 'missing' — no backup slot at all (the old 'corrupt' outcome).
 *  - 'corrupt' — the backup exists but does not parse, or parses to a
 *    shape isRecoverableBackup() refuses (and is not a future schema).
 *  - 'unsupported-schema' — the backup parses but carries a numeric
 *    schemaVersion newer than ours; it is never restored and never
 *    overwritten, and its bytes are preserved like any other corrupt
 *    primary's.
 *  - 'temporarily-inaccessible' — reading the backup slot THREW (a
 *    transient I/O failure). This is NOT corruption: the backup may
 *    still be perfectly good. load() therefore returns 'read-error'
 *    (not 'corrupt'), sets readError so save() refuses every write
 *    while recovery remains possible, and writes NOTHING — a fresh
 *    profile must never overwrite the primary (and then the backup)
 *    while the real save may still be recoverable. A later load whose
 *    read succeeds recovers normally.
 * Quota failure is a WRITE-side failure, not a recovery state:
 * save() already returns false and sets saveError (never throwing)
 * when setItem throws, leaving the primary and the backup untouched. */
SaveStore.prototype._recover = function (badRaw) {
  var backup = null;
  try { backup = this.storage.getItem(BACKUP_KEY); }
  catch (e) {
    this.saveError = true;
    this.readError = true;
    return { status: 'read-error', data: defaultSave(), backupStatus: 'temporarily-inaccessible',
      fixes: ['backup read failed (transient I/O) — existing save left untouched, recovery still possible'] };
  }
  if (backup) {
    try {
      var parsed = JSON.parse(backup);
      /* PP-93: the recovery side validates the backup structurally
         (isRecoverableBackup) before believing it — the old code
         accepted any parseable non-array object with a numeric
         version <= 3 (and treated a missing version as v1), so a
         non-save object "recovered" as a fresh default save and the
         player was told their progress was restored when it was
         invented. A backup failing the check falls through to
         'corrupt' below; the bad bytes are preserved under .corrupt. */
      if (isRecoverableBackup(parsed)) {
        // Same version rule as load(): malformed normalizes to v1, only
        // a NUMERIC newer version is future — and a future backup is
        // never restored (the old game refused it too).
        var version = parsed.schemaVersion;
        if (typeof version !== 'number' || !isFinite(version)) version = 1;
        if (version <= SCHEMA_VERSION) {
          var data = version < SCHEMA_VERSION ? migrate(parsed, this.campaignIndex) : parsed;
          if (version === SCHEMA_VERSION) sanitize(data, this.campaignIndex);
          return { status: 'recovered', data: data, backupStatus: 'recovered', fixes: ['primary corrupt, restored backup'] };
        }
        return this._corruptOutcome(badRaw, 'unsupported-schema');
      }
      /* WS-NEW6 (PP-148): a parseable backup that fails recovery
         validation is 'corrupt' — unless it is a FUTURE-schema save,
         which is 'unsupported-schema' (a distinct, diagnosable state,
         not silent corruption). */
      var bVersion = parsed && typeof parsed === 'object' ? parsed.schemaVersion : undefined;
      return this._corruptOutcome(badRaw,
        (typeof bVersion === 'number' && isFinite(bVersion) && bVersion > SCHEMA_VERSION)
          ? 'unsupported-schema' : 'corrupt');
    } catch (e) { /* backup also corrupt */ return this._corruptOutcome(badRaw, 'corrupt'); }
  }
  return this._corruptOutcome(badRaw, 'missing');
};

/* The shared 'both slots unreadable' outcome: the bad primary bytes
 * are preserved under .corrupt for diagnosis (best-effort — a failing
 * store must not turn diagnosis into a second failure), and the
 * backupStatus names which backup state led here. */
SaveStore.prototype._corruptOutcome = function (badRaw, backupStatus) {
  try { this.storage.setItem(CORRUPT_KEY, String(badRaw).slice(0, 100000)); } catch (e) { /* ignore */ }
  return { status: 'corrupt', data: defaultSave(), backupStatus: backupStatus,
    fixes: ['primary + backup unreadable, started fresh'] };
};

/**
 * Persist `data` (validated first). Writes the previous good primary to
 * the backup slot before overwriting, so an interrupted write is
 * recoverable. Returns true on success; on storage failure returns
 * false, sets saveError, and never throws into the caller.
 */
SaveStore.prototype.save = function (data) {
  /* PP-110: never persist over a primary that could not be read. A
     load() that failed (transient storage error) leaves readError set,
     and this write — the first fish, a settings change — would
     otherwise overwrite the real save with the fresh profile, and the
     next one would back that fresh profile over the good backup. */
  if (this.readError) {
    this.saveError = true;
    return false;
  }
  try {
    var copy = JSON.parse(JSON.stringify(data));
    copy.schemaVersion = SCHEMA_VERSION;
    sanitize(copy, this.campaignIndex);
    var previous = null;
    try {
      previous = this.storage.getItem(SAVE_KEY);
      /* A read that succeeds clears a previous read failure. */
      this.readError = false;
    } catch (e) {
      /* PP-110: the previous primary could not be read, so it cannot
         be backed up and must not be overwritten by this write. This
         refusal is for this call only (no sticky flag): a later call
         whose read succeeds backs up and writes normally. */
      this.saveError = true;
      return false;
    }
    var text = JSON.stringify(copy);
    if (previous) {
      /* PP-61: only back up a previous primary that validates as a
         v3-shaped save (isBackupCandidate). A parseable array, a
         malformed object, or a future-schema primary must NOT replace
         the last known good backup — the recovery side refuses those
         shapes, so the save side must never install one. When the
         previous primary fails the check the good backup is left
         untouched and the new primary still writes. */
      try {
        if (isBackupCandidate(JSON.parse(previous))) {
          try { this.storage.setItem(BACKUP_KEY, previous); } catch (e) { /* backup best-effort */ }
        }
      } catch (e) { /* unparseable previous: leave the backup alone */ }
    }
    this.storage.setItem(SAVE_KEY, text);
    this.saveError = false;
    return true;
  } catch (e) {
    this.saveError = true;
    return false;
  }
};

/** Record a finished level run. Practice/invalid runs never overwrite a valid best.
 * PP-50: bestFish, medal and secretsFound are competitive records like
 * bestTime — an invalid run (stalled clock, pause abuse, practice)
 * improves none of them. `completed` stays ungated: the level WAS
 * genuinely completed, only the competitive records are protected.
 * PP-127: a run may carry a `fingerprint` (the campaign content
 * fingerprint it was set on). A best set on different content never
 * blocks a best on the current content: the first run on the new
 * content supersedes it however slow it is, and the old best moves
 * to legacyBestRuns (preserved, never compared) — the PP-72 rule,
 * extended from counts to content. A best with no fingerprint
 * predates fingerprinting and stays comparable by time, as before. */
SaveStore.prototype.recordLevelRun = function (data, levelId, run) {
  // run: { fish, time, medal, secretsFound, completed, valid, fingerprint? }
  if (!data.levels[levelId]) data.levels[levelId] = defaultLevelRecord();
  var rec = data.levels[levelId];
  // PP-73/PP-80: never record more fish than the level contains
  // (the game always passes its live index; Node callers without one
  // fall back to the index built from the level files).
  var idx = this.campaignIndex || defaultCampaignIndex();
  var fish = (typeof run.fish === 'number' && isFinite(run.fish)) ? Math.floor(run.fish) : 0;
  var cap = idx && idx.levelFish ? idx.levelFish[levelId] : null;
  fish = cap !== null && cap !== undefined ? Math.max(0, Math.min(cap, fish)) : Math.max(0, fish);
  if (run.completed) rec.completed = true;
  var oldMedal = rec.medal; /* PP-127: the medal the stored best was earned with, for the archive below */
  if (run.valid) {
    if (fish > rec.bestFish) rec.bestFish = fish;
    var rank = { none: 0, bronze: 1, silver: 2, gold: 3 };
    if ((rank[run.medal] || 0) > (rank[rec.medal] || 0)) rec.medal = run.medal;
    (run.secretsFound || []).forEach(function (s) {
      if (rec.secretsFound.indexOf(s) < 0) rec.secretsFound.push(s);
    });
  }
  if (run.valid && run.time > 0) {
    var prevRun = data.bestRuns[levelId];
    var fp = (typeof run.fingerprint === 'string') ? run.fingerprint : null;
    // PP-127: content changed since the stored best — supersede it
    // however slow this run is, archiving the old best with its
    // fingerprint (and medal: the medal belongs to the content it
    // was earned on, so the new run's medal replaces it).
    var fpChanged = !!(prevRun && prevRun.fingerprint && fp && prevRun.fingerprint !== fp);
    if (fpChanged) {
      if (!Array.isArray(data.legacyBestRuns)) data.legacyBestRuns = [];
      data.legacyBestRuns.push({ levelId: levelId, time: prevRun.time, fish: prevRun.fish,
        medal: oldMedal, fingerprint: prevRun.fingerprint });
      if (data.legacyBestRuns.length > 50) data.legacyBestRuns = data.legacyBestRuns.slice(-50);
      rec.bestTime = run.time;
      rec.medal = run.medal || 'none';
      data.bestRuns[levelId] = { time: run.time, valid: true, fish: fish, fingerprint: fp };
    } else if (rec.bestTime === 0 || run.time < rec.bestTime) {
      rec.bestTime = run.time;
      data.bestRuns[levelId] = { time: run.time, valid: true, fish: fish, fingerprint: fp };
    }
  }
  return rec;
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SaveStore: SaveStore, SCHEMA_VERSION: SCHEMA_VERSION, SAVE_KEY: SAVE_KEY,
    BACKUP_KEY: BACKUP_KEY, CORRUPT_KEY: CORRUPT_KEY,
    defaultSave: defaultSave, defaultSettings: defaultSettings,
    defaultLevelRecord: defaultLevelRecord, migrate: migrate, sanitize: sanitize,
    isBackupCandidate: isBackupCandidate, isRecoverableBackup: isRecoverableBackup,
    isPlausibleSave: isPlausibleSave, minSaveRequirements: minSaveRequirements,
    isValidKeyCode: isValidKeyCode, sanitizeBindings: sanitizeBindings,
    sanitizeBindingTable: sanitizeBindingTable,
    SAVE_RESERVED_BIND_CODES: SAVE_RESERVED_BIND_CODES
  };
}
