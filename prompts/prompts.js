/* PocketPrompts: one short question, made on the phone from the light, the place, the picture, a feeling the person chose, or the
 * lesson of the day. No network after its own file, no AI, nothing stored. It asks; the words stay the person's.
 *
 *   load()                         reads prompts.json once -> Promise of the data
 *   context(o)                     -> Promise of what is known. o: { ms, place: {lat, lon, acc}, town: [lat, lon], photo: look, feeling, lesson, day: [entry] }
 *   pick(data, ctx, moment, step)  -> { id, type, text, media, refs } or null. moment: 'before' | 'photo' | 'sound' | 'evening' | 'make'. "Another" = step + 1
 *   look(bitmap), measure(pixels)  the light and colours of a photo: numbers and names, no guesses about what or who is in it
 *   say(look)                      one plain line about that light, to keep, change or remove
 *   coarse(name, place, day)       the only place name that may leave the phone: quarter and city, or just the city near where a day began or ended
 *
 * Uses PocketSun, PocketNow.light and PocketPlace when they are there; without one of them, that kind of prompt is left out.
 * Do not keep a prompt's text with an entry: it may name a landmark. Keep its id. */
(function (root) {
  'use strict';
  var HERE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  var LONGEST = 90, SIDE = 64, HIGH = 75 * 60000, ENDS = 200;
  var ORDER = { before: ['light', 'place'], sound: ['place', 'light'], make: ['day'], photo: ['feeling', 'picture', 'lesson', 'light', 'place'], evening: ['day', 'feeling', 'lesson'] };
  var ONLY = { sound: 'sound', make: 'words' }; // the recorder asks for a sound, a line on a piece for words
  var PRAYER = /mosque|m[ae]?sjid|msid|msalla|zaou|zaw[iy]|sidi|tomb|mausol|cemet|cimet|synag|church|[eé]glise|shrine|koubba|\bjama|\bal jema\b|marab|moulay brahim/i; // places of prayer and graves are not material for a prompt
  var loaded = null;

  function load() {
    if (!loaded) loaded = fetch(HERE + 'prompts.json').then(function (r) { if (!r.ok) throw new Error('prompts.json: HTTP ' + r.status); return r.json(); }).catch(function (e) { loaded = null; throw e; });
    return loaded;
  }

  // ---------------------------------------------------------------- the light of the hour
  function light(ms, at) {
    if (!root.PocketNow || !root.PocketNow.light) return null;
    var name = root.PocketNow.light(ms, at ? at[0] : null, at ? at[1] : null);
    if (!at || !root.PocketSun) return { name: name, dir: null };
    if (name === 'day' && Math.abs(ms - root.PocketSun.day(ms, at[0], at[1]).noon) < HIGH) name = 'noon';
    return { name: name, dir: root.PocketSun.dir(root.PocketSun.pos(ms, at[0], at[1]).az) };
  }

  // ---------------------------------------------------------------- the place, by a name anyone may know
  function named(p) { // for the screen of this phone only; a district in brackets is left out
    var n = nameOf(p); return n && (n.replace(/\s*\([^)]*\)/g, '').trim() || null);
  }
  function nameOf(p) {
    if (!p) return null;
    var clean = function (n) { return n && !PRAYER.test(n) ? n : null; };
    if (/^Between /.test(p.line) && clean(p.line)) return p.line;
    if (clean(p.mark)) return p.line.indexOf(p.mark) === 0 ? p.mark : 'Near ' + p.mark;
    if (/^\d+ km /.test(p.line)) return null; // the nearest village is not where you are
    if (clean(p.area)) return p.area === 'Medina' ? 'The medina' : p.area;
    return clean(!p.mark && p.line === 'Near ' + p.city ? p.line : p.city);
  }
  function metres(a, b) { return root.PocketPlace.metres(a.lat, a.lon, b.lat, b.lon); }
  function coarse(p, at, day) {
    if (!p) return null;
    var placed = (day || []).filter(function (e) { return e.place && e.place.lat != null; }).sort(function (a, b) { return a.ms - b.ms; });
    var ends = placed.length ? [placed[0].place, placed[placed.length - 1].place] : [];
    var home = !at || !placed.length || ends.some(function (e) { return metres(e, at) <= ENDS; }); // where a day starts and ends is often where you sleep
    return p.area && !home ? p.area + ', ' + p.city : p.city;
  }

  // ---------------------------------------------------------------- the picture: OKLab, after Björn Ottosson (public domain)
  var LIN = []; for (var i = 0; i < 256; i++) LIN[i] = i <= 10 ? i / 255 / 12.92 : Math.pow((i / 255 + 0.055) / 1.055, 2.4);
  function lab(r, g, b) {
    r = LIN[r]; g = LIN[g]; b = LIN[b];
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function hueName(h, L) {
    if (h < 12 || h >= 345) return 'pink';
    if (h < 40) return L > 0.72 ? 'pink' : 'red';
    if (h < 78) return L < 0.5 ? 'brown' : 'orange';
    if (h < 112) return L < 0.5 ? 'brown' : 'yellow';
    if (h < 170) return 'green';
    if (h < 215) return 'turquoise';
    if (h < 290) return 'blue';
    return 'purple';
  }
  function measure(img) { // img: { data: RGBA bytes, width, height }
    var n = img.width * img.height, Ls = new Float32Array(n), names = {}, vivid = {}, dark = 0, bright = 0, sum = 0, cols = [0, 0, 0], rows = [0, 0, 0], cn = [0, 0, 0], rn = [0, 0, 0], a = 0, b = 0;
    for (var k = 0; k < n; k++) {
      var c = lab(img.data[k * 4], img.data[k * 4 + 1], img.data[k * 4 + 2]), L = c[0], C = Math.sqrt(c[1] * c[1] + c[2] * c[2]);
      var x = Math.floor(k % img.width * 3 / img.width), y = Math.floor(Math.floor(k / img.width) * 3 / img.height);
      Ls[k] = L; sum += L; a += c[1]; b += c[2]; cols[x] += L; cn[x]++; rows[y] += L; rn[y]++;
      if (L < 0.4) dark++; else if (L > 0.85) bright++;
      if (C > 0.03 && L > 0.18) { var h = hueName((Math.atan2(c[2], c[1]) * 180 / Math.PI + 360) % 360, L); names[h] = (names[h] || 0) + 1; if (C > 0.09) vivid[h] = (vivid[h] || 0) + 1; }
    }
    Ls.sort();
    var top = families(names, n), small = ranked(vivid, n, 0.015)[0], lead = top.length && top[0][1] >= 0.15;
    cols = cols.map(function (v, j) { return v / Math.max(1, cn[j]); }); rows = rows.map(function (v, j) { return v / Math.max(1, rn[j]); });
    return { mean: sum / n, dark: dark / n, bright: bright / n, spread: Ls[Math.floor(n * 0.95)] - Ls[Math.floor(n * 0.05)], a: a / n, b: b / n, side: sideOf(cols, rows), colours: lead ? top.slice(0, 2) : [], accent: !lead && small ? small[0] : null };
  }
  function ranked(o, n, least) { return Object.keys(o).map(function (q) { return [q, o[q] / n]; }).filter(function (q) { return q[1] >= least; }).sort(function (p, q) { return q[1] - p[1]; }); }
  // One wall in sun and in shade is one colour: near names are counted together, and called by the biggest of them that is not brown.
  var FAMILY = [['orange', 'red', 'brown'], ['blue', 'turquoise'], ['yellow'], ['green'], ['pink', 'purple']];
  function families(names, n) {
    return FAMILY.map(function (f) {
      var all = f.reduce(function (t, k) { return t + (names[k] || 0); }, 0) / n, r = ranked(names, n, 0), own = r.filter(function (q) { return f.indexOf(q[0]) >= 0 && q[0] !== 'brown'; })[0];
      return [own && own[1] >= all / 4 ? own[0] : f.indexOf('brown') >= 0 ? 'brown' : f[0], all];
    }).filter(function (q) { return q[1] >= 0.05; }).sort(function (p, q) { return q[1] - p[1]; });
  }
  function sideOf(cols, rows) {
    var best = null, by = 0.09; // the brightest third must beat the opposite third clearly
    [[cols[0] - cols[2], 'on the left'], [cols[2] - cols[0], 'on the right'], [rows[0] - rows[2], 'at the top'], [rows[2] - rows[0], 'at the bottom']].forEach(function (q) { if (q[0] > by) { by = q[0]; best = q[1]; } });
    return best;
  }
  function look(bmp) { // any ImageBitmap; the picture itself goes nowhere and is not kept
    var k = SIDE / Math.max(bmp.width, bmp.height), cv = document.createElement('canvas');
    cv.width = Math.max(3, Math.round(bmp.width * k)); cv.height = Math.max(3, Math.round(bmp.height * k));
    var c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0, cv.width, cv.height);
    return measure(c.getImageData(0, 0, cv.width, cv.height));
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function tone(m) { return m.dark >= 0.6 ? 'dark' : m.bright >= 0.5 ? 'light' : m.spread >= 0.62 ? 'contrast' : m.spread <= 0.35 ? 'soft' : null; }
  function say(m) {
    var t = { dark: 'Mostly dark', light: 'Nearly all light', contrast: 'Bright against dark', soft: 'Soft light' }[tone(m)], c = m.colours;
    var first = t ? t + (m.side ? ', brightest ' + m.side : '') : m.side ? 'Brightest ' + m.side : 'Even light';
    return first + '. ' + (c[1] ? cap(c[0][0]) + ', with some ' + c[1][0] : c[0] ? cap(c[0][0]) : m.accent ? 'Little colour, except some ' + m.accent : 'Almost no colour') + '.';
  }

  // ---------------------------------------------------------------- what may be asked: [id, text, media, refs]
  function fill(s, v) { return s.replace(/\{(\w+)\}/g, function (all, k) { return v[k] == null ? all : v[k]; }); }
  function make(key, lines, v, refs) {
    return lines.map(function (l, n) { return { id: key + '-' + n, type: key.split('-')[0], text: fill(typeof l === 'string' ? l : l[0], v || {}), media: typeof l === 'string' ? 'words' : l[1], refs: refs || [] }; });
  }
  var MAKE = {
    light: function (d, c) { return c.light && d.light[c.light.name] ? make('light-' + c.light.name, d.light[c.light.name], { dir: c.light.dir }) : []; },
    place: function (d, c) { var n = named(c.name); return n ? make('place', d.place, { place: n }) : []; },
    picture: function (d, c) {
      var m = c.photo; if (!m) return [];
      var t = tone(m), k = m.colours, out = [];
      if (k[1]) out = out.concat(make('picture-two', d.picture.two, { colour: cap(k[0][0]), second: k[1][0] }));
      else if (k[0]) out = out.concat(k[0][1] >= 0.4 ? make('picture-one', d.picture.one, { colour: cap(k[0][0]), lower: k[0][0] }) : []);
      else out = out.concat(m.accent ? make('picture-accent', d.picture.accent, { colour: cap(m.accent) }) : make('picture-none', d.picture.none));
      if (t) out = out.concat(make('picture-' + t, d.picture[t]));
      if (m.side) out = out.concat(make('picture-side', d.picture.side, { side: m.side }));
      return out.concat(make('picture-any', d.picture.any));
    },
    feeling: function (d, c) {
      var f = String(c.feeling || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (!f) return [];
      var known = d.feelings.filter(function (x) { return x[0] === f.toLowerCase(); })[0], kind = known ? known[1] : 'own';
      return make('feeling-' + kind, d.feeling[kind], { feeling: cap(f) });
    },
    lesson: function (d, c) {
      var t = Object.keys(d.lessons).filter(function (k) { return d.lessons[k].indexOf(c.lesson) >= 0; })[0];
      return t ? make('lesson-' + t, d.topics[t]) : [];
    },
    day: function (d, c) { return ofDay(d.day, c.day || []); }
  };
  function apart(p, q) { return Math.sqrt(Math.pow(p.mean - q.mean, 2) + Math.pow(p.a - q.a, 2) + Math.pow(p.b - q.b, 2)); }
  function ofDay(d, list) { // list: [{ id, ms, kind: 'photo' | 'sound' | 'words', look }]
    var ph = list.filter(function (e) { return e.kind === 'photo' && e.look; }), of = list.filter(function (e) { return e.kind === 'photo'; }).length, out = [], best = null;
    if (!list.length) return out;
    ph.forEach(function (p, i) { ph.slice(i + 1).forEach(function (q) { var s = apart(p.look, q.look); if (Math.abs(p.ms - q.ms) >= 2 * 3600e3 && s < 0.06 && (p.look.colours.length || q.look.colours.length) && (!best || s < best.s)) best = { s: s, ids: [p.id, q.id] }; }); });
    if (best) out = out.concat(make('day-pair', d.pair, {}, best.ids));
    var known = of > 2 && ph.length === of; // counts and extremes are said only when every photo was measured
    var by = ph.slice().sort(function (p, q) { return p.look.mean - q.look.mean; });
    if (known && by[of - 1].look.mean - by[0].look.mean > 0.25) out = out.concat(make('day-ends', d.ends, {}, [by[of - 1].id, by[0].id]));
    var dark = ph.filter(function (e) { return tone(e.look) === 'dark'; });
    if (known && dark.length * 2 > of) out = out.concat(make('day-dark', d.dark, { n: dark.length, of: of }, dark.map(function (e) { return e.id; })));
    var tally = {}; ph.forEach(function (e) { var k = e.look.colours[0]; if (k) (tally[k[0]] = tally[k[0]] || []).push(e.id); });
    var led = Object.keys(tally).sort(function (p, q) { return tally[q].length - tally[p].length; })[0];
    if (known && led && tally[led].length * 2 > of) out = out.concat(make('day-colour', d.colour, { colour: cap(led), n: tally[led].length, of: of }, tally[led]));
    var has = function (k) { return list.some(function (e) { return e.kind === k; }); };
    if (of && !has('sound')) out = out.concat(make('day-silent', d.silent).map(function (p) { return Object.assign(p, { media: 'sound' }); }));
    if (of > 1 && !has('words')) out = out.concat(make('day-wordless', d.wordless, { of: of }));
    return out.concat(make('day-any', d.any));
  }

  function turn(list, by) { var k = list.length ? by % list.length : 0; return list.slice(k).concat(list.slice(0, k)); }
  function all(d, c, moment) { // one of each kind, then the next of each; the same context gives the same order on every phone
    var seed = Math.floor((c.ms || 0) / 86400000), kinds = ORDER[moment].map(function (k) {
      var l = MAKE[k](d, c).filter(function (p) { return p.text.length <= LONGEST && !/[{}]/.test(p.text) && (!ONLY[moment] || p.media === ONLY[moment]); });
      return k === 'day' || k === 'picture' ? l : turn(l, seed); // these two are already in order: what this picture or day shows comes first
    }), out = [], n = Math.max.apply(null, kinds.map(function (l) { return l.length; }));
    for (var j = 0; j < n; j++) kinds.forEach(function (l) { if (l[j]) out.push(l[j]); });
    return out;
  }
  function pick(d, c, moment, step) { var l = all(d, c, moment); return l.length ? l[(step || 0) % l.length] : null; }

  function context(o) {
    var p = o.place && o.place.lat != null ? o.place : null, at = p ? [p.lat, p.lon] : o.town || null, ms = o.ms || Date.now();
    var name = p && root.PocketPlace ? root.PocketPlace.near(p.lat, p.lon, p.acc) : Promise.resolve(null);
    return name.then(function (n) { return { ms: ms, light: light(ms, at), name: n, photo: o.photo || null, feeling: o.feeling || '', lesson: o.lesson || null, day: o.day || [] }; });
  }

  var api = { load: load, context: context, pick: pick, look: look, measure: measure, say: say, coarse: coarse, _all: all, _light: light, _named: named, _longest: LONGEST };
  root.PocketPrompts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
