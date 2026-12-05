'use strict';
/**
 * Penguin Peaks — data-driven level format (Phase C prototype).
 *
 * Pure logic, no THREE / DOM / Electron dependency, so it runs unchanged in
 * Node (tests, tooling, level validation in CI) and in the browser (level
 * loading in the game). This file is the canonical definition of the level
 * format; ARCHITECTURE.md §5 is the human-readable spec and must stay in
 * sync with the constants and checks here.
 *
 * A level is a plain JSON object:
 *
 *   {
 *     "formatVersion": 1.1,
 *     "id": "world4-level1",          // kebab-case, unique per level
 *     "world": 4,                     // 1..8
 *     "name": "Crystal Entry",
 *     "theme": { "sky": 167370... }, // optional, defaults in normalizeLevel
 *     "spawn": { "x": 0, "y": 0, "z": 2 },
 *     "fishRequired": 6,              // <= fish.length, default fish.length
 *     "par": { "goldTime": 90, "silverTime": 150 },
 *     "mechanics": ["doubleJump"],    // mechanics this level teaches/uses
 *     "platforms": [ { "x":0, "z":2, "w":16, "d":15, "top":0,
 *                      "move": { "axis":"x", "range":3.4, "speed":1.1 } } ],
 *     "fish":      [ { "x":0, "y":1.0, "z":-9.5 } ],
 *     "enemies":   [ { "type":"crab", "x":0, "z":-32, "top":1.2,
 *                      "range":3.2, "axis":"x", "speed":1.5 } ],
 *     "hazards":   [ { "type":"spikes", "x":1.2, "z":-24, "top":1.1 } ],
 *     "checkpoints": [ { "x":3.8, "z":-29, "top":1.2 } ],
 *     "goal":      { "x":0, "z":-120, "top":5.2 },
 *     "decor":     [ { "type":"pine", "x":6.8, "z":7.6, "top":0, "scale":1.1 } ],
 *     "secrets":   [ { "id":"w4l1-hidden-ledge", "fishIndex": 7,
 *                      "hint":"Behind the tall crystal, west of the flag island." } ],
 *     "puzzles":   [ { "type":"rune", "id":"rune-1", "x":0, "z":-40, "top":1.0,
 *                      "lights":["seg-a"], "order":1 } ]
 *   }
 *
 * Format v1.1 (WS-W6, LEVEL_FORMAT.md §6): `puzzles` is OPTIONAL — v1
 * files (formatVersion 1, no `puzzles` key) still parse unchanged.
 * A rune lights the lit-path segments named in its `lights` list: a
 * platform carries `seg` (its segment id) + `litBy` (the rune id that
 * lights it); it is hidden / non-solid until that rune is stepped on.
 * `order` (optional int) is the sequence position for ordered chains;
 * absent = any order. The only puzzle type is "rune" (World 6); other
 * types need a new coordinator decision, not a silent extension.
 * Enemy type "wisp" (World 6) is a slow drifting light that patrols
 * like a crab and hurts on touch; decor gains "lantern-arch" and
 * "nightpine" (World 6 art, all original procedural geometry).
 *
 * Coordinate convention (matches app/index.html today): +x east, +z south
 * (the course runs toward -z), y up, `top` is the platform surface height.
 * All distances are in world units; the penguin runs at SPEED 7.2 u/s and
 * jumps with JUMP 10.5 u/s against GRAV 26 u/s^2 (see ARCHITECTURE.md §2).
 *
 * Validation policy: structural problems are ERRORS (level must not load);
 * suspicious-but-loadable content is a WARNING (level loads, CI fails on
 * warnings until a designer signs them off). Reachability (can the penguin
 * actually jump between two platforms) is NOT decided here — that belongs
 * to the deterministic simulation verifier (Phase D), which runs the real
 * physics. This loader only guarantees the data is well-formed.
 */

var FORMAT_VERSION = 1.1;
/* WS-W6 (LEVEL_FORMAT.md §6): v1.1 is the current version; v1 files
 * (formatVersion 1, no `puzzles` key) still parse unchanged — the
 * validator accepts both. A breaking change is still a coordinator
 * decision, not a silent edit. */
var SUPPORTED_VERSIONS = [1, 1.1];
var MAX_WORLD = 8;
var ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var ENEMY_TYPES = ['crab', 'wisp'];
var HAZARD_TYPES = ['spikes', 'wind', 'updraft', 'collapsing-ice'];
var DECOR_TYPES = ['pine', 'mound', 'snowman', 'crystal', 'lantern', 'arch', 'pillar',
  'windmill', 'shelter', 'windsock', 'flag', 'lantern-arch', 'nightpine'];
var PUZZLE_TYPES = ['rune'];
var MECHANICS = ['walk', 'jump', 'doubleJump', 'dash', 'slide', 'movingPlatform',
  'wind', 'collapsingIce', 'slippery', 'vertical', 'puzzle', 'rune'];

function isNum(v) { return typeof v === 'number' && isFinite(v); }
function isVec3(o) { return !!o && isNum(o.x) && isNum(o.y) && isNum(o.z); }

function defaultTheme() {
  return {
    fog: 0xf2824f, skyTop: 0xff9e64, skyBottom: 0x51386e,
    sunColor: 0xffb066, hemiSky: 0xffd9a0, hemiGround: 0x3a5a8c,
    music: 'sunset', ambience: 'wind'
  };
}

/**
 * Validate a parsed level object.
 * Returns { ok, errors: string[], warnings: string[] }.
 * Never throws on malformed input — every defect is reported as an error.
 */
function validateLevel(data) {
  var errors = [];
  var warnings = [];
  function err(msg) { errors.push(msg); }
  function warn(msg) { warnings.push(msg); }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errors: ['level must be a JSON object'], warnings: warnings };
  }
  if (SUPPORTED_VERSIONS.indexOf(data.formatVersion) < 0) {
    err('formatVersion must be 1 or 1.1 (got ' +
      JSON.stringify(data.formatVersion) + ')');
  }
  if (typeof data.id !== 'string' || !ID_RE.test(data.id)) {
    err('id must be kebab-case (e.g. "world4-level1"), got ' + JSON.stringify(data.id));
  }
  if (!isNum(data.world) || Math.floor(data.world) !== data.world ||
      data.world < 1 || data.world > MAX_WORLD) {
    err('world must be an integer 1..' + MAX_WORLD + ', got ' + JSON.stringify(data.world));
  }
  if (typeof data.name !== 'string' || !data.name.trim()) {
    err('name must be a non-empty string');
  }
  if (!isVec3(data.spawn)) {
    err('spawn must be {x,y,z} finite numbers');
  }
  if (data.fishRequired !== undefined &&
      (!isNum(data.fishRequired) || Math.floor(data.fishRequired) !== data.fishRequired ||
       data.fishRequired < 1)) {
    err('fishRequired must be a positive integer, got ' + JSON.stringify(data.fishRequired));
  }
  if (data.par !== undefined) {
    if (!isNum(data.par.goldTime) || data.par.goldTime <= 0) err('par.goldTime must be > 0');
    if (!isNum(data.par.silverTime) || data.par.silverTime <= 0) err('par.silverTime must be > 0');
    if (isNum(data.par.goldTime) && isNum(data.par.silverTime) &&
        data.par.silverTime <= data.par.goldTime) {
      err('par.silverTime must be greater than par.goldTime');
    }
  }
  if (data.mechanics !== undefined) {
    if (!Array.isArray(data.mechanics)) err('mechanics must be an array');
    else data.mechanics.forEach(function (m) {
      if (MECHANICS.indexOf(m) < 0) err('unknown mechanic "' + m + '" (see MECHANICS)');
    });
  }

  // Platforms: the ground truth every other entity is checked against.
  if (!Array.isArray(data.platforms) || data.platforms.length === 0) {
    err('platforms must be a non-empty array');
  }
  var platforms = Array.isArray(data.platforms) ? data.platforms : [];
  platforms.forEach(function (p, i) {
    var at = 'platforms[' + i + ']';
    if (!isNum(p.x) || !isNum(p.z) || !isNum(p.top)) err(at + ': x, z, top must be finite numbers');
    if (!isNum(p.w) || p.w <= 0 || !isNum(p.d) || p.d <= 0) err(at + ': w and d must be > 0');
    if (p.w > 40 || p.d > 40) warn(at + ': unusually large platform (' + p.w + 'x' + p.d + ')');
    if (p.move !== undefined) {
      if (p.move.axis !== 'x' && p.move.axis !== 'z') err(at + '.move.axis must be "x" or "z"');
      if (!isNum(p.move.range) || p.move.range <= 0 || p.move.range > 12) {
        err(at + '.move.range must be in (0, 12]');
      }
      if (!isNum(p.move.speed) || p.move.speed <= 0 || p.move.speed > 4) {
        err(at + '.move.speed must be in (0, 4]');
      }
    }
    if (p.slippery !== undefined && typeof p.slippery !== 'boolean') {
      err(at + '.slippery must be a boolean');
    }
    /* WS-W5: a shelter platform is wind-free (Blizzard Ridge shelter
       alcoves) — the sim skips wind force while the player is grounded
       on one; the W5 validator requires every checkpoint platform to
       be shelter or outside every wind zone. */
    if (p.shelter !== undefined && typeof p.shelter !== 'boolean') {
      err(at + '.shelter must be a boolean');
    }
    /* WS-W6 (format v1.1): a lit-path segment carries `seg` (its
       segment id) and `litBy` (the rune id that lights it). The
       cross-checks (litBy names a real rune; lights names a real
       segment lit by that rune) run with the puzzles block below —
       a segment naming a rune that does not exist would never light
       and is a data error, not a warning. */
    if (p.seg !== undefined && (typeof p.seg !== 'string' || !p.seg)) {
      err(at + '.seg must be a non-empty string');
    }
    if (p.litBy !== undefined && (typeof p.litBy !== 'string' || !p.litBy)) {
      err(at + '.litBy must be a non-empty string');
    }
  });

  function checkOnPlatform(list, label, yField) {
    (Array.isArray(list) ? list : []).forEach(function (e, i) {
      var at = label + '[' + i + ']';
      if (!isNum(e.x) || !isNum(e.z)) { err(at + ': x, z must be finite numbers'); return; }
      if (yField && !isNum(e[yField])) { err(at + ': ' + yField + ' must be a finite number'); return; }
      // Warn (don't fail) when an entity floats far from any platform top:
      // the level may legitimately place a fish mid-jump arc, but a fish
      // 10 units above the nearest surface is almost certainly a typo.
      var nearest = null;
      platforms.forEach(function (p) {
        if (Math.abs(e.x - p.x) <= p.w / 2 + 1 && Math.abs(e.z - p.z) <= p.d / 2 + 1) {
          if (nearest === null || p.top > nearest) nearest = p.top;
        }
      });
      if (nearest === null) {
        warn(at + ': no platform within 1 unit — check it is reachable');
      } else if (yField && e[yField] - nearest > 6) {
        warn(at + ': ' + e[yField] + ' is ' + (e[yField] - nearest).toFixed(1) +
          ' above the nearest platform top (' + nearest + ') — likely unreachable');
      }
    });
  }

  if (!Array.isArray(data.fish)) err('fish must be an array');
  else {
    if (data.fish.length === 0) warn('fish is empty — a level with nothing to collect');
    checkOnPlatform(data.fish, 'fish', 'y');
    data.fish.forEach(function (f, i) {
      if (!isNum(f.y) || f.y < -5) err('fish[' + i + '].y must be a finite number >= -5');
    });
  }
  if (data.fishRequired !== undefined && Array.isArray(data.fish) &&
      data.fishRequired > data.fish.length) {
    err('fishRequired (' + data.fishRequired + ') exceeds fish placed (' + data.fish.length + ')');
  }

  if (data.enemies !== undefined) {
    if (!Array.isArray(data.enemies)) err('enemies must be an array');
    else data.enemies.forEach(function (e, i) {
      var at = 'enemies[' + i + ']';
      if (ENEMY_TYPES.indexOf(e.type) < 0) err(at + ': unknown enemy type ' + JSON.stringify(e.type));
      if (!isNum(e.x) || !isNum(e.z) || !isNum(e.top)) err(at + ': x, z, top must be finite numbers');
      if (!isNum(e.range) || e.range <= 0) err(at + ': range must be > 0');
      if (e.axis !== 'x' && e.axis !== 'z') err(at + ': axis must be "x" or "z"');
      if (!isNum(e.speed) || e.speed <= 0 || e.speed > 4) err(at + ': speed must be in (0, 4]');
    });
  }
  if (data.hazards !== undefined) {
    if (!Array.isArray(data.hazards)) err('hazards must be an array');
    else data.hazards.forEach(function (h, i) {
      var at = 'hazards[' + i + ']';
      if (HAZARD_TYPES.indexOf(h.type) < 0) err(at + ': unknown hazard type ' + JSON.stringify(h.type));
      if (!isNum(h.x) || !isNum(h.z)) err(at + ': x, z must be finite numbers');
      /* WS-W5: wind / updraft zones (Blizzard Ridge). A zone is a rect
         (x, z, w, d) with a vertical band [top - 1.5, top + 6]; the gust
         cycle is period seconds long with the gust on for duration
         (lull = period - duration, >= 2.5 s by the W5 validator).
         direction is degrees in the horizontal plane (0 = +x east,
         90 = -z north, 180 = -x, 270 = +z south); an updraft has no
         direction — its strength is vertical lift. strength is an
         acceleration in u/s^2 (horizontal push or vertical lift). */
      if (h.type === 'wind' || h.type === 'updraft') {
        if (!isNum(h.w) || h.w <= 0 || !isNum(h.d) || h.d <= 0) {
          err(at + ': wind/updraft hazards need w and d (zone size, > 0)');
        }
        if (!isNum(h.top)) err(at + ': wind/updraft hazards need top (finite number)');
        if (!isNum(h.strength) || h.strength <= 0 || h.strength > 40) {
          err(at + ': strength must be in (0, 40]');
        }
        if (!isNum(h.period) || h.period <= 0 || h.period > 30) {
          err(at + ': period must be in (0, 30]');
        }
        if (!isNum(h.duration) || h.duration <= 0 ||
            (isNum(h.period) && h.duration >= h.period)) {
          err(at + ': duration must be in (0, period)');
        }
        if (h.phase !== undefined &&
            (!isNum(h.phase) || h.phase < 0 || (isNum(h.period) && h.phase >= h.period))) {
          err(at + ': phase must be in [0, period)');
        }
        if (h.type === 'wind' && !isNum(h.direction)) {
          err(at + ': wind hazards need direction (degrees, 0=+x, 90=-z)');
        }
      }
    });
  }
  if (!Array.isArray(data.checkpoints)) err('checkpoints must be an array');
  else checkOnPlatform(data.checkpoints, 'checkpoints', 'top');
  if (!data.goal || !isNum(data.goal.x) || !isNum(data.goal.z) || !isNum(data.goal.top)) {
    err('goal must be {x,z,top} finite numbers');
  } else {
    // The goal must sit on (or just above) a platform, like a checkpoint.
    var onPlat = platforms.some(function (p) {
      return Math.abs(data.goal.x - p.x) <= p.w / 2 &&
        Math.abs(data.goal.z - p.z) <= p.d / 2 &&
        Math.abs(data.goal.top - p.top) < 0.01;
    });
    if (!onPlat) err('goal does not sit on any platform top — the flag would float in the void');
  }
  if (data.decor !== undefined) {
    if (!Array.isArray(data.decor)) err('decor must be an array');
    else data.decor.forEach(function (d, i) {
      var at = 'decor[' + i + ']';
      if (DECOR_TYPES.indexOf(d.type) < 0) err(at + ': unknown decor type ' + JSON.stringify(d.type));
      if (!isNum(d.x) || !isNum(d.z) || !isNum(d.top)) err(at + ': x, z, top must be finite numbers');
      if (d.scale !== undefined && (!isNum(d.scale) || d.scale <= 0)) err(at + ': scale must be > 0');
    });
  }
  if (data.secrets !== undefined) {
    if (!Array.isArray(data.secrets)) err('secrets must be an array');
    else data.secrets.forEach(function (s, i) {
      if (typeof s.id !== 'string' || !s.id) err('secrets[' + i + '].id must be a non-empty string');
      if (s.fishIndex !== undefined &&
          (!isNum(s.fishIndex) || s.fishIndex < 0 ||
           (Array.isArray(data.fish) && s.fishIndex >= data.fish.length))) {
        err('secrets[' + i + '].fishIndex is out of range');
      }
    });
  }
  /* WS-W6 (format v1.1): the `puzzles` array. Optional — a v1 file
     has no `puzzles` key and is unaffected. Each entry is a rune:
     `id` unique in the level, `x`/`z`/`top` the tile position (same
     conventions as fish/checkpoints), `lights` (optional) the segment
     ids this rune lights, `order` (optional int) the sequence
     position for ordered chains (absent = any order). Cross-checks:
     a platform's `litBy` must name a rune in this level; a rune's
     `lights` entries must name platform segments (`seg`) whose
     `litBy` is that rune; segment ids are unique within the level. */
  if (data.puzzles !== undefined) {
    if (!Array.isArray(data.puzzles)) err('puzzles must be an array');
    else {
      var runeIds = {};
      var runeOrders = {};
      var segToLitBy = {};
      var segSeen = {};
      platforms.forEach(function (p) {
        if (p.seg !== undefined) {
          if (segSeen[p.seg]) err('duplicate platform seg "' + p.seg + '"');
          segSeen[p.seg] = true;
          segToLitBy[p.seg] = p.litBy;
        }
      });
      data.puzzles.forEach(function (pz, i) {
        var at = 'puzzles[' + i + ']';
        if (PUZZLE_TYPES.indexOf(pz.type) < 0) {
          err(at + ': unknown puzzle type ' + JSON.stringify(pz.type));
          return;
        }
        if (typeof pz.id !== 'string' || !pz.id) { err(at + '.id must be a non-empty string'); return; }
        if (runeIds[pz.id]) err(at + '.id "' + pz.id + '" is duplicated');
        runeIds[pz.id] = true;
        if (!isNum(pz.x) || !isNum(pz.z) || !isNum(pz.top)) {
          err(at + ': x, z, top must be finite numbers');
        }
        if (pz.lights !== undefined) {
          if (!Array.isArray(pz.lights)) err(at + '.lights must be an array');
          else pz.lights.forEach(function (seg) {
            if (typeof seg !== 'string' || !seg) { err(at + '.lights entries must be non-empty strings'); return; }
            if (!segSeen[seg]) err(at + '.lights names unknown segment "' + seg + '"');
            else if (segToLitBy[seg] !== pz.id) err(at + '.lights names segment "' + seg + '" which is lit by "' + segToLitBy[seg] + '", not "' + pz.id + '"');
          });
        }
        if (pz.order !== undefined) {
          if (!isNum(pz.order) || Math.floor(pz.order) !== pz.order || pz.order < 1) {
            err(at + '.order must be a positive integer');
          } else if (runeOrders[pz.order]) {
            err(at + '.order ' + pz.order + ' is duplicated');
          } else runeOrders[pz.order] = true;
        }
      });
      platforms.forEach(function (p, i) {
        if (p.litBy !== undefined && !runeIds[p.litBy]) {
          err('platforms[' + i + '].litBy names unknown rune "' + p.litBy + '"');
        }
      });
      /* Completeness, the other direction: a lit-path segment that no
         rune's `lights` names can never light, however the player
         steps — it is dead geometry, not a puzzle. Every platform
         with `litBy` must carry a `seg` and that seg must appear in
         its rune's `lights` list. */
      var litSegs = {};
      data.puzzles.forEach(function (pz) {
        (pz.lights || []).forEach(function (seg) { litSegs[seg] = pz.id; });
      });
      platforms.forEach(function (p, i) {
        if (p.litBy !== undefined) {
          if (p.seg === undefined) err('platforms[' + i + '] has litBy "' + p.litBy + '" but no seg — the rune cannot name it');
          else if (litSegs[p.seg] !== p.litBy) err('platforms[' + i + '].seg "' + p.seg + '" is lit by "' + p.litBy + '" but is not in that rune\'s lights — the segment can never light');
        }
      });
    }
  }
  return { ok: errors.length === 0, errors: errors, warnings: warnings };
}

/**
 * Fill defaults and freeze the shape a level consumer can rely on.
 * Throws on invalid input (use validateLevel first for user-facing errors).
 */
function normalizeLevel(data) {
  var v = validateLevel(data);
  if (!v.ok) throw new Error('invalid level "' + (data && data.id) + '": ' + v.errors.join('; '));
  var level = JSON.parse(JSON.stringify(data)); // deep copy: caller's object is never mutated
  level.theme = Object.assign(defaultTheme(), level.theme || {});
  level.fishRequired = level.fishRequired !== undefined ? level.fishRequired : level.fish.length;
  level.par = level.par || { goldTime: 120, silverTime: 180 };
  level.mechanics = level.mechanics || [];
  level.enemies = level.enemies || [];
  level.hazards = level.hazards || [];
  level.decor = level.decor || [];
  level.secrets = level.secrets || [];
  level.puzzles = level.puzzles || [];
  level.warnings = v.warnings;
  return level;
}

/**
 * Parse level JSON text (or accept an already-parsed object).
 * Returns { ok, level|null, errors: string[], warnings: string[] }.
 */
function parseLevel(input) {
  var data = input;
  if (typeof input === 'string') {
    try { data = JSON.parse(input); }
    catch (e) { return { ok: false, level: null, errors: ['invalid JSON: ' + e.message], warnings: [] }; }
  }
  var v = validateLevel(data);
  if (!v.ok) return { ok: false, level: null, errors: v.errors, warnings: v.warnings };
  return { ok: true, level: normalizeLevel(data), errors: [], warnings: v.warnings };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FORMAT_VERSION: FORMAT_VERSION, SUPPORTED_VERSIONS: SUPPORTED_VERSIONS,
    MAX_WORLD: MAX_WORLD,
    ENEMY_TYPES: ENEMY_TYPES, HAZARD_TYPES: HAZARD_TYPES,
    DECOR_TYPES: DECOR_TYPES, MECHANICS: MECHANICS, PUZZLE_TYPES: PUZZLE_TYPES,
    validateLevel: validateLevel, normalizeLevel: normalizeLevel,
    parseLevel: parseLevel, defaultTheme: defaultTheme
  };
}
