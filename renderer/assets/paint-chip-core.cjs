/*
 * Paint Chip core · GameNightRoom (Nov 15, 2026)
 *
 * The rules, color math, scoring, item picking, the daily book, paint names, reveal
 * timing and copy for Paint Chip: every round names something everyone knows the color
 * of, everyone mixes that color on a shade pad and a hue strip at the same time, and the
 * closer your color looks to the real one, the more points.
 *
 * Pure JavaScript: no DOM, no network, no clock. Every random choice takes a seed, so the
 * authority and every phone agree. The daily book is picked from the date alone, so every
 * phone on the same calendar day gets the same five colors.
 *
 * Use it as-is. Wrap it in TypeScript types if you like, but don't change the rules or
 * numbers here without a prompt that says so.
 *
 *   node src/paint-chip-core.test.js   ->   "all passed"
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PaintChip = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ------------------------------------------------------------------ config
  var CONFIG = {
    minPlayers: 1,                 // 1 = solo (Today's five or Practice)
    maxPlayers: 8,
    roundsOptions: [3, 5, 8],
    roundsDefault: 3,              // Aman, Nov 15: "Defaults is 3 rounds"
    // Time to pick, per round, in seconds. 0 = no timer.
    pickSecondsOptions: [0, 15, 20, 30],
    pickSecondsDefault: 20,
    addTimeSeconds: 30,            // the host's +30s
    graceMs: 1500,                 // wait this long after a timer for auto-locks to arrive
    maxPoints: 1000,
    // Match % = 100 × (1 − ΔE2000 / matchScale), rounded, never below 0. Points = match × 10.
    matchScale: 40,
    // Two items in one game, or on one day, are never closer than this (ΔE2000), so a game
    // isn't three yellows in a row. Relaxed only if a deck runs out.
    minApartGame: 12,
    minApartDaily: 15,
    // The daily book
    dailyColors: 5,
    dailyEpoch: '2026-12-01',      // book #1. Set this to the day Paint Chip goes Live.
    crowdMinForPercent: 20,        // below this many players, don't show a percentage
    crowdStripMax: 72,             // slivers in the solo reveal's crowd strip
    crowdSampleMax: 200,           // the most crowd picks the stats call returns
    // The picker's starting point each round: a seeded hue at this saturation and value.
    // Lock in stays off until the player touches the pad or the strip.
    pickerStart: { s: 0.6, v: 0.85 },
    // Paint names change as you drag: the name is picked from the color's bucket by a hash
    // of the color rounded to these steps.
    nameSteps: { hueDeg: 6, s: 0.1, v: 0.1 }
  };

  // ------------------------------------------------------------------ timing (ms)
  var TIMING = {
    // The opening (screen 01): the closed swatch book flies in, fans open over the whole
    // screen with the title at the lobby title's spot, a card flick, then it snaps shut.
    openingFull: { flyIn: 0, flyDur: 400, fanOpen: 350, fanDur: 500, titleIn: 800, flick: 900, snapShut: 1750, shutDur: 450, total: 2400 },
    openingShort: { fanOpen: 0, fanDur: 300, flick: 300, snapShut: 550, shutDur: 400, total: 1000 },
    // The ending: the book snaps shut with "That's a wrap", then fans open on the palettes.
    ending: { snapShut: 0, shutDur: 400, lineIn: 400, fanOpen: 1150, fanDur: 500, total: 1700 },
    // Between rounds: one swatch card flicks across the mat, then the next thing is called.
    nextRound: { flickIn: 0, flickDur: 450, swap: 450, callIn: 600, total: 1000 },
    // Lock in: the LOCKED IN stamp lands on your card and the picker dims.
    lockStamp: { stamp: 0, stampDur: 220, dim: 120, dimDur: 200 },
    // The reveal (screen 06): the fan opens from the left, one player card at a time,
    // farthest first; the % counts up on each card; the real color lands on top last.
    reveal: { fanIn: 0, fanDur: 350, firstCard: 450, step: 480, cardDur: 380, countDur: 500, realAfter: 300, realDur: 450, settle: 500 },
    autoAdvanceMs: 4000,           // after the reveal settles, the next round starts by itself (host can go sooner)
    reducedFade: 150
  };

  // ------------------------------------------------------------------ seeded random
  function hashSeed(seed) {
    var s = String(seed == null ? '' : seed);
    var h = 1779033703 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return (h >>> 0) || 1;
  }
  function rng(seed) {
    var a = hashSeed(seed);
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rand) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // ------------------------------------------------------------------ players
  function canStart(n) { return n >= CONFIG.minPlayers && n <= CONFIG.maxPlayers; }
  /** One player in the lobby means solo: Today's five or Practice. */
  function isSolo(n) { return n === 1; }

  // ------------------------------------------------------------------ color math
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  /** "#RRGGBB" (or "RRGGBB", any case) -> { r, g, b } in 0..1. Throws on anything else. */
  function hexToRgb(hex) {
    var m = String(hex).trim().match(/^#?([0-9a-f]{6})$/i);
    if (!m) throw new Error('Not a #RRGGBB color: ' + hex);
    var n = parseInt(m[1], 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }
  function to255(x) { return Math.round(clamp01(x) * 255); }
  function rgbToHex(c) {
    return '#' + [c.r, c.g, c.b].map(function (x) { var s = to255(x).toString(16).toUpperCase(); return s.length < 2 ? '0' + s : s; }).join('');
  }
  function isHex(hex) { return /^#[0-9A-F]{6}$/.test(String(hex)); }
  /** { r, g, b } 0..1 -> { h (0..1), s, v } */
  function rgbToHsv(c) {
    var mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b), d = mx - mn, h = 0;
    if (d) {
      if (mx === c.r) h = ((c.g - c.b) / d) % 6;
      else if (mx === c.g) h = (c.b - c.r) / d + 2;
      else h = (c.r - c.g) / d + 4;
      h /= 6; if (h < 0) h += 1;
    }
    return { h: h, s: mx ? d / mx : 0, v: mx };
  }
  /** { h (0..1), s, v } -> { r, g, b } 0..1 */
  function hsvToRgb(x) {
    var h = ((x.h % 1) + 1) % 1, s = clamp01(x.s), v = clamp01(x.v);
    var i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    var k = i % 6;
    var rgb = k === 0 ? [v, t, p] : k === 1 ? [q, v, p] : k === 2 ? [p, v, t] : k === 3 ? [p, q, v] : k === 4 ? [t, p, v] : [v, p, q];
    return { r: rgb[0], g: rgb[1], b: rgb[2] };
  }
  /** The picker's position as a color: hue 0..1 from the strip, s and v 0..1 from the pad. */
  function pickerToHex(h, s, v) { return rgbToHex(hsvToRgb({ h: h, s: s, v: v })); }
  /** A color as the picker's position (where the ring and the strip thumb sit). */
  function hexToPicker(hex) { return rgbToHsv(hexToRgb(hex)); }
  /** The pad's base color for a hue (its top-right corner). */
  function hueHex(h) { return pickerToHex(h, 1, 1); }
  /** The picker's starting point for a player in a round: a seeded hue, never a hint. */
  function pickerStart(seed, playerId, round) {
    var h = rng('start:' + seed + ':' + playerId + ':' + round)();
    return { h: h, s: CONFIG.pickerStart.s, v: CONFIG.pickerStart.v };
  }

  /** sRGB hex -> CIE L*a*b* (D65). */
  function hexToLab(hex) {
    var c = hexToRgb(hex);
    function lin(u) { return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }
    var r = lin(c.r), g = lin(c.g), b = lin(c.b);
    var X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
    var Y = (0.2126 * r + 0.7152 * g + 0.0722 * b);
    var Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    var fx = f(X), fy = f(Y), fz = f(Z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }
  function deg(r) { return (r * 180) / Math.PI; }
  function rad(d) { return (d * Math.PI) / 180; }
  /** CIEDE2000 color difference between two L*a*b* colors (kL = kC = kH = 1). */
  function deltaE2000(l1, l2) {
    var L1 = l1.L, a1 = l1.a, b1 = l1.b, L2 = l2.L, a2 = l2.a, b2 = l2.b;
    var C1 = Math.sqrt(a1 * a1 + b1 * b1), C2 = Math.sqrt(a2 * a2 + b2 * b2), Cb = (C1 + C2) / 2;
    var Cb7 = Math.pow(Cb, 7);
    var G = 0.5 * (1 - Math.sqrt(Cb7 / (Cb7 + Math.pow(25, 7))));
    var a1p = (1 + G) * a1, a2p = (1 + G) * a2;
    var C1p = Math.sqrt(a1p * a1p + b1 * b1), C2p = Math.sqrt(a2p * a2p + b2 * b2);
    var h1p = (deg(Math.atan2(b1, a1p)) + 360) % 360, h2p = (deg(Math.atan2(b2, a2p)) + 360) % 360;
    var dLp = L2 - L1, dCp = C2p - C1p, dh;
    if (C1p * C2p === 0) dh = 0;
    else { dh = h2p - h1p; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
    var dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dh / 2));
    var Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2, hbp;
    if (C1p * C2p === 0) hbp = h1p + h2p;
    else if (Math.abs(h1p - h2p) <= 180) hbp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbp = (h1p + h2p + 360) / 2;
    else hbp = (h1p + h2p - 360) / 2;
    var T = 1 - 0.17 * Math.cos(rad(hbp - 30)) + 0.24 * Math.cos(rad(2 * hbp)) + 0.32 * Math.cos(rad(3 * hbp + 6)) - 0.20 * Math.cos(rad(4 * hbp - 63));
    var dth = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
    var Cbp7 = Math.pow(Cbp, 7);
    var Rc = 2 * Math.sqrt(Cbp7 / (Cbp7 + Math.pow(25, 7)));
    var Sl = 1 + (0.015 * Math.pow(Lbp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
    var Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T;
    var Rt = -Math.sin(rad(2 * dth)) * Rc;
    return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
  }
  /** ΔE2000 between two hex colors. */
  function colorDistance(hexA, hexB) { return deltaE2000(hexToLab(hexA), hexToLab(hexB)); }

  // ------------------------------------------------------------------ scoring
  /** Match % for a pick against the real color. No pick (null) is 0. */
  function matchPercent(pickHex, realHex) {
    if (!pickHex) return 0;
    var m = Math.round(100 * (1 - colorDistance(pickHex, realHex) / CONFIG.matchScale));
    return m < 0 ? 0 : m > 100 ? 100 : m;
  }
  /** Points for one pick: { match, points }. */
  function scorePick(pickHex, realHex) {
    var m = matchPercent(pickHex, realHex);
    return { match: m, points: pickHex ? m * 10 : 0 };
  }

  // ------------------------------------------------------------------ one round
  /**
   * Judge one round. `item` is a deck item ({ hex, ... }). `picks` is
   * { playerId: "#RRGGBB" | null }; a player missing from `picks` or with null never
   * picked (timer ran out with an untouched picker). `seatOrder` is every player.
   * Returns { rows: [{ id, hex, match, points, closest }], closestIds, revealOrder }.
   * Closest: the highest whole match % among players who picked; ties share it.
   * revealOrder: players with no pick first, then lowest match to highest (ties in seat order).
   */
  function judgeRound(item, picks, seatOrder) {
    var rows = seatOrder.map(function (id, seat) {
      var hex = picks && picks[id] ? String(picks[id]).toUpperCase() : null;
      var sc = scorePick(hex, item.hex);
      return { id: id, seat: seat, hex: hex, match: hex ? sc.match : null, points: sc.points, closest: false };
    });
    var picked = rows.filter(function (r) { return r.hex; });
    var best = picked.length ? Math.max.apply(null, picked.map(function (r) { return r.match; })) : null;
    rows.forEach(function (r) { r.closest = best != null && r.hex != null && r.match === best; });
    var order = rows.slice().sort(function (x, y) {
      if (!x.hex && !y.hex) return x.seat - y.seat;
      if (!x.hex) return -1;
      if (!y.hex) return 1;
      return (x.match - y.match) || (x.seat - y.seat);
    });
    return {
      rows: rows.map(function (r) { return { id: r.id, hex: r.hex, match: r.match, points: r.points, closest: r.closest }; }),
      closestIds: rows.filter(function (r) { return r.closest; }).map(function (r) { return r.id; }),
      revealOrder: order.map(function (r) { return r.id; })
    };
  }
  function rowFor(result, id) {
    for (var i = 0; i < result.rows.length; i++) if (result.rows[i].id === id) return result.rows[i];
    return null;
  }
  /** Has everyone present locked a color? `locked` is { playerId: true }. */
  function pickingDone(locked, presentIds) {
    return presentIds.every(function (id) { return !!locked[id]; });
  }
  /**
   * What a phone sends when the timer runs out: its current color if the player touched
   * the picker this round, otherwise null (no pick).
   */
  function autoLock(currentHex, touched) { return touched ? currentHex : null; }

  // ------------------------------------------------------------------ reveal plan
  /**
   * When each part of the reveal happens, in ms from the moment picking closes:
   * fanDur (the fan swings out from the left), cards [{ id, at, countEndAt }] in revealOrder
   * (players with no pick are skipped: their tag reads "No pick" at once), realAt (the real
   * color lands on top), doneAt, nextAt (the next round starts by itself).
   */
  function revealPlan(result) {
    var R = TIMING.reveal;
    var cards = [];
    var at = R.firstCard;
    result.revealOrder.forEach(function (id) {
      var row = rowFor(result, id);
      if (!row || !row.hex) return;
      cards.push({ id: id, at: at, countEndAt: at + R.cardDur + R.countDur });
      at += R.step;
    });
    var last = cards.length ? cards[cards.length - 1].countEndAt : R.firstCard;
    var realAt = last + R.realAfter;
    var doneAt = realAt + R.realDur + R.settle;
    return { fanDur: R.fanDur, cards: cards, realAt: realAt, doneAt: doneAt, nextAt: doneAt + TIMING.autoAdvanceMs };
  }

  // ------------------------------------------------------------------ scores and results
  /**
   * Standings after any number of rounds. Rows best first: { id, points, closestCount,
   * bestMatch, rank }. Ties share a rank (1, 1, 3); equal points stay in seat order.
   */
  function standings(results, seatOrder) {
    var t = {};
    seatOrder.forEach(function (id, seat) { t[id] = { id: id, seat: seat, points: 0, closestCount: 0, bestMatch: null }; });
    results.forEach(function (res) {
      res.rows.forEach(function (r) {
        var x = t[r.id];
        if (!x) return;
        x.points += r.points;
        if (r.closest) x.closestCount += 1;
        if (r.hex && (x.bestMatch == null || r.match > x.bestMatch)) x.bestMatch = r.match;
      });
    });
    var rows = seatOrder.map(function (id) { return t[id]; });
    rows.sort(function (x, y) { return (y.points - x.points) || (x.seat - y.seat); });
    rows.forEach(function (r, i) { r.rank = (i > 0 && r.points === rows[i - 1].points) ? rows[i - 1].rank : i + 1; });
    return rows.map(function (r) { return { id: r.id, points: r.points, closestCount: r.closestCount, bestMatch: r.bestMatch, rank: r.rank }; });
  }
  function winners(rows) { return rows.filter(function (r) { return r.rank === 1; }).map(function (r) { return r.id; }); }
  /**
   * The best match of the game: the highest match %. Ties: the earlier round, then seat.
   * Returns { id, roundIndex, match } or null if nobody picked.
   */
  function bestMatch(results, seatOrder) {
    var best = null;
    results.forEach(function (res, k) {
      seatOrder.forEach(function (id) {
        var r = rowFor(res, id);
        if (!r || !r.hex) return;
        if (!best || r.match > best.match) best = { id: id, roundIndex: k, match: r.match };
      });
    });
    return best;
  }
  /** Each player's picks across the game, for the ending's palette cards: { id: [hex|null] }. */
  function palettes(results, seatOrder) {
    var out = {};
    seatOrder.forEach(function (id) { out[id] = results.map(function (res) { var r = rowFor(res, id); return r ? r.hex : null; }); });
    return out;
  }

  // ------------------------------------------------------------------ picking items
  /** Tier pattern for a game: easy (1), known (2), harder (3). The last round is an easy one. */
  function tierPattern(n) {
    if (n === 3) return [2, 3, 1];
    if (n === 5) return [2, 1, 3, 2, 1];
    if (n === 8) return [2, 1, 3, 2, 3, 1, 2, 1];
    var p = [];
    for (var i = 0; i < n - 1; i++) p.push([2, 1, 3][i % 3]);
    p.push(1);
    return p;
  }
  function tooSimilar(item, chosen, minApart) {
    return chosen.some(function (c) { return c.id === item.id || colorDistance(c.hex, item.hex) < minApart; });
  }
  /**
   * Pick the items for a game from one deck (an entry of content/paint-chip-decks.json).
   * `recentIds` is oldest-first (the shared content history keyed by this game's slug);
   * items not played recently come first. No item repeats within a game, and no two items
   * are within CONFIG.minApartGame of each other unless the deck runs out. Pass `library`
   * (the whole content file) so a deck shorter than the game borrows from the other decks;
   * borrowed items carry `extra: true`.
   * Returns copies of the items with `round` (1-based) and `deckId` added.
   */
  function pickItems(deck, n, seed, recentIds, library) {
    var rand = rng('items:' + deck.id + ':' + seed);
    var again = rng('again:' + deck.id + ':' + seed);
    var recent = recentIds || [];
    var seen = {};
    recent.forEach(function (id, i) { seen[id] = i; });
    // A fresh shuffle every time (content v4, Nov 30, 2026). Items this group hasn't played come first, in a seeded
    // shuffle. When they run out, the played ones are reshuffled (never dealt in the order they were played), and the
    // game the group just played goes to the back of the line.
    var justFrom = recent.length - n;                // the history is oldest first, so the last game sits at its end
    function pools(items) {
      var out = { fresh: {}, rested: {}, just: {} };
      [1, 2, 3].forEach(function (tier) {
        var all = items.filter(function (p) { return p.tier === tier; });
        var used = shuffle(all.filter(function (p) { return p.id in seen; }), again);
        out.fresh[tier] = shuffle(all.filter(function (p) { return !(p.id in seen); }), rand);
        out.rested[tier] = used.filter(function (p) { return seen[p.id] < justFrom; });
        out.just[tier] = used.filter(function (p) { return seen[p.id] >= justFrom; });
      });
      return out;
    }
    function tag(p, extra) { var c = {}; for (var key in p) c[key] = p[key]; c.deckId = deck.id; if (extra) c.extra = true; return c; }
    var own = pools(deck.items.map(function (p) { return tag(p, false); }));
    // Content v4's decks hold 7 to 17 items. A deck shorter than the game borrows the rest from the other decks (when
    // the library is passed), the way the other Closest wins games do.
    var others = [];
    if (library && deck.items.length < n) library.decks.forEach(function (d) { if (d.id !== deck.id) d.items.forEach(function (p) { others.push(tag(p, true)); }); });
    var spare = pools(others);
    var out = [];
    tierPattern(n).forEach(function (tier) {
      var order = [tier].concat(tier === 1 ? [2, 3] : tier === 2 ? [1, 3] : [2, 1]);
      // Unseen, then rested, then just played (the tier and the spacing bend first); the deck's own before any extras.
      var sources = [own.fresh, own.rested, own.just, spare.fresh, spare.rested, spare.just], s, pass, k, list, i;
      for (s = 0; s < sources.length; s++) {
        for (pass = 0; pass < 2; pass++) {             // pass 0 keeps colors apart; pass 1 allows close ones
          for (k = 0; k < order.length; k++) {
            list = sources[s][order[k]];
            for (i = 0; i < list.length; i++) {
              if (out.some(function (o) { return o.id === list[i].id; })) continue;
              if (pass === 0 && tooSimilar(list[i], out, CONFIG.minApartGame)) continue;
              out.push(list.splice(i, 1)[0]);
              return;
            }
          }
        }
      }
      throw new Error('Not enough items in deck ' + deck.id);
    });
    // Never the same game twice: if every round was played before and they came out in the order they were last played,
    // the first two trade places.
    if (out.length > 1 && out.every(function (p, i) { return p.id in seen && (!i || seen[p.id] > seen[out[i - 1].id]); })) out.splice(0, 2, out[1], out[0]);
    return out.map(function (p, i) { p.round = i + 1; return p; });
  }
  /** Surprise me: a random deck other than the current one. */
  function surpriseDeck(library, currentId, seed) {
    var others = library.decks.filter(function (d) { return d.id !== currentId; });
    return others[Math.floor(rng('surprise:' + seed)() * others.length)];
  }

  // ------------------------------------------------------------------ the daily book
  function dayIndex(dateStr) {
    var m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new Error('Use a YYYY-MM-DD date');
    var e = String(CONFIG.dailyEpoch).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var d = Date.UTC(+m[1], +m[2] - 1, +m[3]), e0 = Date.UTC(+e[1], +e[2] - 1, +e[3]);
    return Math.round((d - e0) / 86400000);
  }
  /** Book number for a local calendar date ("2026-12-01" is #1). */
  function bookNumber(dateStr) { return dayIndex(dateStr) + 1; }
  /** The daily pool: every item in every deck unless it says daily: false. */
  function dailyPool(library) {
    var out = [];
    library.decks.forEach(function (d) {
      d.items.forEach(function (p) { if (p.daily !== false) { var c = {}; for (var k in p) c[k] = p[k]; c.deckId = d.id; out.push(c); } });
    });
    return out;
  }
  /**
   * Today's book: five items, the same on every phone for the same book number.
   * Pattern: known, easy, harder, known, easy. Each tier is a queue that's reshuffled once
   * it's used up, and the items that ended one round of the queue are kept out of the start
   * of the next, so an item doesn't come back for weeks. The five always come from five
   * different decks and are never within CONFIG.minApartDaily of each other; an item that
   * doesn't fit waits for a later day. Worked out day by day from book #1, so every phone
   * gets the same answer. Returns copies with `round` and `deckId` added.
   */
  function dailyBook(number, library) {
    var pattern = [2, 1, 3, 2, 1];
    var pool = dailyPool(library);
    var byTier = { 1: [], 2: [], 3: [] };
    pool.forEach(function (p) { byTier[p.tier].push(p); });
    Object.keys(byTier).forEach(function (t) { byTier[t].sort(function (a, b) { return a.id < b.id ? -1 : 1; }); });
    var memo = {};
    function tierOrder(tier, cycle) {
      var key = tier + ':' + cycle;
      if (memo[key]) return memo[key];
      var list = byTier[tier];
      var s = shuffle(list, rng('daily:' + tier + ':' + cycle));
      if (cycle > 0) {
        var W = Math.floor(list.length / 2);
        var prev = tierOrder(tier, cycle - 1);
        var tail = {};
        prev.slice(prev.length - W).forEach(function (p) { tail[p.id] = true; });
        var head = [], inHead = {};
        for (var i = 0; i < s.length && head.length < W; i++) if (!tail[s[i].id]) { head.push(s[i]); inHead[s[i].id] = true; }
        s = head.concat(s.filter(function (p) { return !inHead[p.id]; }));
      }
      memo[key] = s;
      return s;
    }
    var ptr = { 1: 0, 2: 0, 3: 0 };
    var waiting = { 1: [], 2: [], 3: [] };
    function nextFrom(tier) {
      var list = byTier[tier];
      var k = ptr[tier]++;
      return tierOrder(tier, Math.floor(k / list.length))[k % list.length];
    }
    function clash(p, picks) {
      return picks.some(function (q) { return q.id === p.id || q.deckId === p.deckId || colorDistance(p.hex, q.hex) < CONFIG.minApartDaily; });
    }
    var picks = [];
    for (var day = 0; day < number; day++) {
      picks = [];
      pattern.forEach(function (tier) {
        var chosen = null;
        for (var w = 0; w < waiting[tier].length; w++) {
          if (!clash(waiting[tier][w], picks)) { chosen = waiting[tier].splice(w, 1)[0]; break; }
        }
        var guard = 0;
        while (!chosen && guard++ < byTier[tier].length * 2) {
          var cand = nextFrom(tier);
          if (clash(cand, picks)) { if (!waiting[tier].some(function (x) { return x.id === cand.id; })) waiting[tier].push(cand); }
          else chosen = cand;
        }
        picks.push(chosen);
      });
    }
    return picks.map(function (p, i) { var c = {}; for (var key in p) c[key] = p[key]; c.round = i + 1; return c; });
  }
  /**
   * The percentage of today's players you beat. `crowd` is a list of the others' match %
   * (one color) or points (the whole book). Higher is better. Null below crowdMinForPercent.
   */
  function percentBeaten(mine, crowd) {
    if (!crowd || crowd.length < CONFIG.crowdMinForPercent) return null;
    var beaten = crowd.filter(function (x) { return x < mine; }).length;
    return Math.floor((100 * beaten) / crowd.length);
  }
  /** "Top 23%" from the percentage beaten (never "Top 0%"). */
  function topPercent(beaten) { return beaten == null ? null : Math.max(1, 100 - beaten); }
  /**
   * The solo reveal's crowd strip (screen 10). `crowd` is [{ hex, match }] from the stats
   * call. Returns { slivers: [hex] (closest first, at most crowdStripMax), you: 0..1 } where
   * `you` is where the YOU marker sits (the share of the crowd that matched better).
   */
  function crowdStrip(crowd, myMatch) {
    if (!crowd || !crowd.length) return { slivers: [], you: null };
    var s = crowd.slice().sort(function (a, b) { return b.match - a.match; });
    var n = Math.min(CONFIG.crowdStripMax, s.length);
    var slivers = [];
    for (var i = 0; i < n; i++) slivers.push(s[Math.round((i * (s.length - 1)) / Math.max(1, n - 1))].hex);
    var above = s.filter(function (x) { return x.match > myMatch; }).length;
    return { slivers: slivers, you: above / s.length };
  }
  /** Consecutive days played up to today. `days` is a list of "YYYY-MM-DD" (any order). */
  function streak(days, todayStr) {
    var set = {};
    (days || []).forEach(function (d) { set[dayIndex(d)] = true; });
    var t = dayIndex(todayStr), n = 0;
    if (!set[t]) t -= 1;               // a streak still stands until today's book is missed
    while (set[t]) { n++; t--; }
    return n;
  }

  // ------------------------------------------------------------------ paint names
  var HUE_FAMILIES = [
    { key: 'red', from: 345, to: 15 }, { key: 'orange', from: 15, to: 40 }, { key: 'yellow', from: 40, to: 65 },
    { key: 'lime', from: 65, to: 95 }, { key: 'green', from: 95, to: 150 }, { key: 'teal', from: 150, to: 185 },
    { key: 'aqua', from: 185, to: 205 }, { key: 'blue', from: 205, to: 245 }, { key: 'violet', from: 245, to: 275 },
    { key: 'purple', from: 275, to: 310 }, { key: 'pink', from: 310, to: 345 }
  ];
  var TONES = ['pale', 'bright', 'muted', 'deep'];
  var NEUTRALS = ['white', 'lightgray', 'gray', 'darkgray', 'black'];
  /** Every bucket key the names file must fill. */
  function nameBuckets() {
    var out = [];
    HUE_FAMILIES.forEach(function (f) { TONES.forEach(function (t) { out.push(f.key + '_' + t); }); });
    return out.concat(NEUTRALS);
  }
  /** The bucket a color falls in: a hue family and a tone, or a neutral. */
  function nameBucket(hex) {
    var x = hexToPicker(hex), H = x.h * 360;
    if (x.v < 0.15) return 'black';
    if (x.s < 0.12) return x.v >= 0.92 ? 'white' : x.v >= 0.7 ? 'lightgray' : x.v >= 0.4 ? 'gray' : 'darkgray';
    var fam = 'red';
    for (var i = 0; i < HUE_FAMILIES.length; i++) {
      var f = HUE_FAMILIES[i];
      if (f.from > f.to ? (H >= f.from || H < f.to) : (H >= f.from && H < f.to)) { fam = f.key; break; }
    }
    var tone = x.v >= 0.75 ? (x.s < 0.45 ? 'pale' : 'bright') : x.v < 0.5 ? 'deep' : 'muted';
    return fam + '_' + tone;
  }
  /**
   * The made-up paint name for a color ("Pool Party"). `names` is the content file
   * (content/paint-chip-names.json). The same color always gets the same name; dragging
   * changes it about every 6° of hue or 10% of shade.
   */
  function paintName(hex, names) {
    var b = nameBucket(hex);
    var list = names.buckets[b];
    var x = hexToPicker(hex), st = CONFIG.nameSteps;
    var key = b + ':' + Math.round((x.h * 360) / st.hueDeg) + ':' + Math.round(x.s / st.s) + ':' + Math.round(x.v / st.v);
    return list[hashSeed(key) % list.length];
  }

  // ------------------------------------------------------------------ copy
  function formatNumber(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plural(n, one, many) { return formatNumber(n) + ' ' + (n === 1 ? one : many); }
  function listNames(names) {
    if (names.length <= 1) return names.join('');
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function formatClock(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    return Math.floor(s / 60) + ':' + pad2(s % 60);
  }
  /** The round bar: "Round 02 / 03" (games), "Color 03 / 05" (solo). Shown uppercase. */
  function roundLabel(i, n, solo) { return (solo ? 'Color ' : 'Round ') + pad2(i) + ' / ' + pad2(n); }
  /** The lobby's rules line: "3 rounds · 20s to pick" / "5 colors · 20s to pick" (solo) / "· no timer". */
  function settingsLine(rounds, pickSeconds, solo) {
    return plural(rounds, solo ? 'color' : 'round', solo ? 'colors' : 'rounds') + ' · ' + (!pickSeconds ? 'no timer' : pickSeconds + 's to pick');
  }
  /** "Waiting on Leo · 6 seconds left" / "Waiting on Kim and Leo" / "Waiting on 3 players". */
  function waitLine(waitingNames, secondsLeft) {
    if (waitingNames.length === 1) return 'Waiting on ' + waitingNames[0] + (secondsLeft != null ? ' · ' + plural(Math.max(0, Math.ceil(secondsLeft)), 'second left', 'seconds left') : '');
    if (waitingNames.length === 2) return 'Waiting on ' + waitingNames[0] + ' and ' + waitingNames[1];
    return 'Waiting on ' + waitingNames.length + ' players';
  }
  /** The focus point while picking: { eyebrow: "What color is the", name: "Golden Gate Bridge" }. */
  function askCopy(item) { return { eyebrow: item.ask, name: item.thing }; }
  /** The focus point at the reveal: { eyebrow: "The Golden Gate Bridge is", name: "International Orange" }. */
  function realCopy(item) { return { eyebrow: item.lead, name: item.color }; }
  /** The item as a plain label for lists (solo results, the Palette drawer): "The Grinch", "A school bus". */
  function itemLabel(item) { return String(item.lead).replace(/ (is|are)$/, ''); }
  /** A player's tag after a round: "93%", "★ 93%" for the closest, "No pick". */
  function matchTag(row) {
    if (!row || !row.hex) return 'No pick';
    return (row.closest ? '★ ' : '') + row.match + '%';
  }
  /**
   * The turn line after a round (screen 06). `names` maps id -> name ("You" for this phone),
   * `meId` is this phone's player. Returns { title, detail }:
   * "Kim was closest · 93%" / "You · 52% · +520", or "You were closest · 94%" / "+940 · Kim next at 83%".
   */
  function revealCopy(result, names, meId) {
    var picked = result.rows.filter(function (r) { return r.hex; }).sort(function (a, b) { return b.match - a.match; });
    if (!picked.length) return { title: 'Nobody picked', detail: 'No points this round' };
    var close = result.closestIds, top = picked[0].match;
    var title = close.length === 1 ? (names[close[0]] === 'You' ? 'You were' : names[close[0]] + ' was') + ' closest · ' + top + '%' : 'A tie for closest · ' + top + '%';
    var me = rowFor(result, meId);
    var detail;
    if (me && close.indexOf(meId) !== -1) {
      var next = picked.filter(function (r) { return close.indexOf(r.id) === -1; })[0];
      detail = '+' + formatNumber(me.points) + (next ? ' · ' + names[next.id] + ' next at ' + next.match + '%' : '');
    } else if (me && me.hex) {
      detail = 'You · ' + me.match + '% · +' + formatNumber(me.points);
    } else {
      detail = 'You · no pick this round';
    }
    return { title: title, detail: detail };
  }
  /** The ending (screen 08). */
  function finalCopy(rows, names) {
    var top = winners(rows);
    var pts = rows[0] ? rows[0].points : 0;
    var others = rows.filter(function (r) { return r.rank !== 1; }).map(function (r) { return names[r.id] + ' ' + formatNumber(r.points); }).join(' · ');
    if (top.length === 1) {
      var w = names[top[0]];
      var wins = w === 'You' ? 'You win' : w + ' wins';
      return { eyebrow: 'That’s a wrap', stage: wins, title: wins + ' with ' + formatNumber(pts), detail: others };
    }
    var tied = listNames(top.map(function (id) { return names[id]; }));
    return { eyebrow: 'That’s a wrap', stage: 'A tie', title: tied + ' tie with ' + formatNumber(pts), detail: others };
  }
  /** "Best match · You · 94% on School Bus Yellow" (screen 08). */
  function bestMatchLine(best, names, items) {
    if (!best) return '';
    return 'Best match · ' + names[best.id] + ' · ' + best.match + '% on ' + items[best.roundIndex].color;
  }
  /** Solo reveal (screen 10). `beaten` from percentBeaten, `avgMatch` the crowd's average. */
  function soloRevealCopy(row, beaten, avgMatch) {
    var m = row && row.hex ? row.match + '%' : 'No pick';
    return {
      title: m + (beaten == null ? ' · one of today’s first players' : ' · better than ' + beaten + '% today'),
      detail: '+' + formatNumber(row ? row.points : 0) + (avgMatch != null ? ' · the average player was ' + Math.round(avgMatch) + '%' : ''),
      tag: beaten == null ? null : 'Top ' + topPercent(beaten) + '%'
    };
  }
  /** Solo results (screen 11). */
  /** Audit C-05 (Nov 18): before the first daily set (the epoch), say "Today’s sign", never "Sign #0". Labels only: epochs, seeds and set keys are unchanged. */
  function dailyNamed(word, number) { return number >= 1 ? word + ' #' + number : 'Today’s ' + word.replace(/^Daily /, '').toLowerCase(); }
  function soloResultsCopy(total, beaten, streakDays, number) {
    return {
      eyebrow: dailyNamed('Daily book', number) + ' · complete',
      big: formatNumber(total) + ' points',
      line: beaten == null ? 'One of today’s first players' : 'Better than ' + beaten + '% of players',
      detail: (number >= 1 ? 'Same five for everyone · come back for #' + (number + 1) : 'Same five for everyone · come back tomorrow'),
      streak: streakDays >= 2 ? streakDays + '-day streak' : null
    };
  }
  /** "Next book in 7h 42m" from seconds until local midnight. */
  function nextBookIn(seconds) {
    var s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return 'Next book in ' + (h ? h + 'h ' : '') + m + 'm';
  }
  /**
   * The share text for Today's five. Names your paint names and %, never the items or the
   * real colors. `picks` is [{ name, match }] (name null for no pick).
   */
  function shareTextDaily(number, picks, total, beaten) {
    var legs = picks.map(function (p) { return p && p.name ? p.name + ' ' + p.match + '%' : 'no pick'; }).join(' · ');
    return 'Paint Chip · ' + dailyNamed('Daily book', number) + ' · ' + formatNumber(total) + ' points' + (beaten == null ? '' : ' (top ' + topPercent(beaten) + '%)') + '\n' + legs + '\nCan you match closer? gamenightroom.com';
  }
  /** The share text after a game with friends. */
  function shareTextGame(rows, names, best, items) {
    var w = winners(rows).map(function (id) { return names[id]; });
    var head = w.length === 1 ? w[0] + ' won Paint Chip with ' + formatNumber(rows[0].points) : listNames(w) + ' tied on Paint Chip';
    var line = best ? ' ' + bestMatchLine(best, names, items) + '.' : '';
    return head + '.' + line + ' Play at gamenightroom.com';
  }

  // ------------------------------------------------------------------ fit test strings
  var TEST_STRINGS = {
    longName: 'Alexandria W.',
    maxThingChars: 22,             // checked against the content file by the test
    maxColorChars: 22,
    maxAskChars: 28,
    maxLeadChars: 40,
    maxPaintNameChars: 16
  };

  return {
    CONFIG: CONFIG, TIMING: TIMING, TEST_STRINGS: TEST_STRINGS,
    rng: rng, shuffle: shuffle, hashSeed: hashSeed,
    canStart: canStart, isSolo: isSolo,
    hexToRgb: hexToRgb, rgbToHex: rgbToHex, isHex: isHex, rgbToHsv: rgbToHsv, hsvToRgb: hsvToRgb,
    pickerToHex: pickerToHex, hexToPicker: hexToPicker, hueHex: hueHex, pickerStart: pickerStart,
    hexToLab: hexToLab, deltaE2000: deltaE2000, colorDistance: colorDistance,
    matchPercent: matchPercent, scorePick: scorePick,
    judgeRound: judgeRound, rowFor: rowFor, pickingDone: pickingDone, autoLock: autoLock, revealPlan: revealPlan,
    standings: standings, winners: winners, bestMatch: bestMatch, palettes: palettes,
    tierPattern: tierPattern, pickItems: pickItems, surpriseDeck: surpriseDeck,
    dayIndex: dayIndex, bookNumber: bookNumber, dailyPool: dailyPool, dailyBook: dailyBook,
    percentBeaten: percentBeaten, topPercent: topPercent, crowdStrip: crowdStrip, streak: streak,
    nameBuckets: nameBuckets, nameBucket: nameBucket, paintName: paintName,
    formatNumber: formatNumber, listNames: listNames, formatClock: formatClock,
    roundLabel: roundLabel, settingsLine: settingsLine, waitLine: waitLine,
    askCopy: askCopy, realCopy: realCopy, itemLabel: itemLabel, matchTag: matchTag, revealCopy: revealCopy,
    finalCopy: finalCopy, bestMatchLine: bestMatchLine,
    soloRevealCopy: soloRevealCopy, soloResultsCopy: soloResultsCopy, nextBookIn: nextBookIn,
    shareTextDaily: shareTextDaily, shareTextGame: shareTextGame
  };
});
