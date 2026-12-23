/* Altair, make studio: what goes into a piece. No screen, no storage, no network, and it changes nothing it is given.
 *   PocketPick.measure(rgba, w, h) -> { mean, a, b, sharp, spoilt, hash }   one small copy of a photo as numbers
 *   PocketPick.choose(photos, n)   -> at most n, in the order of the day    PocketPick.one(photos) -> the photo for a post
 *   PocketPick.sound(sounds, photos), PocketPick.lines(entries, photos), PocketPick.opens(day, pieces)
 * photo: { id, at, ratio, look: measure(), circled, said, heard, asked }. The last four are what the person did, and they come first.
 * It is a guess about variety, never a judgement: no screen shows a score. */
(function (root) {
  'use strict';
  var BURST = 3 * 60e3, SAME = 10;                      // same view: within three minutes, and at most 10 of 64 differences
  var BLACK = 8, WHITE = 247, SPOILT = 0.9;             // spoilt: nine tenths of the frame hold no detail at all
  var LINE = 90;                                        // as long as the field on the piece
  var SENTENCE = /[^.!?\u2026]+(?:[.!?\u2026]+(?!\s|$)[^.!?\u2026]*)*[.!?\u2026]*["'\u2019\u201d)]*/g;
  var PRIVATE = /https?:|www\.|\S@\S|(?:\+|\b0)\d[\d\s()-]{6,}|\d(?:[\s().\/-]{0,2}\d){8,}|\b[\w-]+\.(?:com|ma|net|org|fr|info|co\.uk)\b/i;

  function byTime(a, b) { return a.at - b.at; }

  // ------------------------------------------------------------------ one photo as numbers
  function measure(d, w, h) {
    var n = w * h, grey = new Float32Array(n), sum = 0, r = 0, b = 0, empty = 0, sharp = 0, i, x, y;
    for (i = 0; i < n; i++) {
      var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], v = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      grey[i] = v; sum += v; r += R - G; b += B - G; if (v <= BLACK || v >= WHITE) empty++;
    }
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { i = y * w + x; sharp += Math.abs(4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - w] - grey[i + w]); }
    return { mean: sum / n / 255, a: r / n / 255, b: b / n / 255, sharp: sharp / n, spoilt: empty / n >= SPOILT, hash: hashOf(grey, w, h) };
  }
  // 64 questions, "is it brighter to the right?", as two whole numbers.
  function hashOf(grey, w, h) {
    var cell = function (cx, cy) { var s = 0, c = 0; for (var y = Math.floor(cy * h / 8); y < Math.floor((cy + 1) * h / 8); y++) for (var x = Math.floor(cx * w / 9); x < Math.floor((cx + 1) * w / 9); x++) { s += grey[y * w + x]; c++; } return c ? s / c : 0; };
    var out = [0, 0]; for (var i = 0; i < 64; i++) { var cx = i % 8, cy = i >> 3; if (cell(cx + 1, cy) > cell(cx, cy)) out[i >> 5] |= 1 << (i & 31); } return out;
  }
  function bits(v) { var c = 0; v >>>= 0; while (v) { v &= v - 1; c++; } return c; }
  function apart(p, q) { return bits(p.hash[0] ^ q.hash[0]) + bits(p.hash[1] ^ q.hash[1]); }

  // ------------------------------------------------------------------ choosing
  function marked(p) { return (p.circled ? 8 : 0) + (p.said ? 2 : 0) + (p.heard ? 2 : 0) + (p.asked ? 1 : 0); }
  function alike(p, q) { return !!(p.look && q.look) && Math.abs(p.at - q.at) <= BURST && apart(p.look, q.look) <= SAME; }
  function better(p, q) { var d = marked(p) - marked(q); return d ? d > 0 : p.look.sharp > q.look.sharp; }
  // Of several frames of one view, one. Frames the person circled all stay.
  function singles(photos) {
    return photos.slice().sort(byTime).reduce(function (kept, p) {
      var last = kept[kept.length - 1];
      if (!last || !alike(last, p) || (last.circled && p.circled)) return kept.concat([p]);
      return better(p, last) ? kept.slice(0, -1).concat([p]) : kept;
    }, []);
  }
  function usable(photos) { var l = singles(photos), good = l.filter(function (p) { return !(p.look && p.look.spoilt) || marked(p); }); return good.length ? good : l; }
  // How different two photos feel next to each other: light, colour, shape, and the time between them.
  function contrast(p, q, day) {
    var t = Math.sqrt(Math.abs(p.at - q.at) / day), s = p.ratio && q.ratio && (p.ratio < 1) !== (q.ratio < 1) ? 0.15 : 0;
    if (!p.look || !q.look) return t + s; var a = p.look, b = q.look;
    return t + s + 0.6 * Math.abs(a.mean - b.mean) + Math.hypot(a.a - b.a, a.b - b.b) + 0.3 * apart(a, b) / 64;
  }
  function choose(photos, n) {
    var pool = usable(photos); if (pool.length <= n) return pool;
    var first = pool[0], last = pool[pool.length - 1], day = Math.max(1, last.at - first.at);
    var must = pool.filter(marked).sort(function (a, b) { return marked(b) - marked(a) || a.at - b.at; });
    var ends = n > 1 ? [first, last] : [];
    var got = must.concat(ends).filter(function (p, i, l) { return l.indexOf(p) === i; }).slice(0, n);
    while (got.length < n) {
      var best = null, most = -1;
      pool.forEach(function (p) { if (got.indexOf(p) >= 0) return; var d = got.length ? Math.min.apply(null, got.map(function (q) { return contrast(p, q, day); })) : 0; if (d > most) { most = d; best = p; } });
      got = got.concat([best]);
    }
    return got.sort(byTime);
  }
  function one(photos) {
    var l = usable(photos); if (!l.length) return null;
    return l.reduce(function (a, b) { return marked(b) >= marked(a) ? b : a; });
  }

  // ------------------------------------------------------------------ sound and words
  function sound(sounds, photos) {
    if (!sounds.length) return null;
    var linked = sounds.filter(function (s) { return s.about != null && photos.some(function (p) { return p.id === s.about; }); })[0]; if (linked) return linked;
    var far = function (s) { return photos.length ? Math.min.apply(null, photos.map(function (p) { return Math.abs(p.at - s.at); })) : -s.at; };
    return sounds.reduce(function (a, b) { return far(b) < far(a) ? b : a; });
  }
  // Sentences as they were written: whole or not at all.
  function lines(entries, photos) {
    var shown = function (e) { return photos.some(function (p) { return p.id === e.id || p.id === e.about; }) ? 0 : 1; };
    var all = entries.slice().sort(function (a, b) { return shown(a) - shown(b) || a.at - b.at; }).reduce(function (out, e) {
      return [e.title, e.text].reduce(function (o, t) { return o.concat(String(t || '').split(/\n+/).reduce(function (l, p) { return l.concat(p.match(SENTENCE) || []); }, [])); }, out);
    }, []).map(function (s) { return s.trim(); });
    return all.filter(function (s, i) { return s && s.length <= LINE && /[^\s.!?\u2026"'\u2019\u201d)]/.test(s) && !PRIVATE.test(s) && all.indexOf(s) === i; });
  }

  // The same words without the sentences that hold a telephone number, an email address or a link: for paper that is given away.
  function clean(t) {
    return String(t || '').split(/\n/).map(function (l) {
      if (!PRIVATE.test(l)) return l;
      var kept = (l.match(SENTENCE) || []).filter(function (s) { return !PRIVATE.test(s); }).join('').trim(); return PRIVATE.test(kept) ? '' : kept;
    }).join('\n').trim();
  }

  // ------------------------------------------------------------------ which piece a day opens on
  function opens(day, pieces) {
    var has = function (p) { return pieces.indexOf(p) >= 0; };
    if (day.walked && has('walk')) return 'walk';
    if (day.photos >= 3 && has('poster')) return 'poster';
    return has('photo') ? 'photo' : pieces[0] || null;
  }

  var api = { measure: measure, apart: apart, singles: singles, choose: choose, one: one, sound: sound, lines: lines, clean: clean, opens: opens };
  root.PocketPick = api; if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
