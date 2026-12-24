/* Altair, make studio: the drawing engine. Plain canvas, any size, no screen, no storage, no network.
 * Seven pieces made only from what was kept: poster, photo, sheet, colours, sound, walk, film.
 *   PocketDraw.paint(ctx, W, H, piece, data, look, opt)
 * data: { items: [{ id, kind, at, no, im, a, text, snd, lat, hour }], snd, line, when, circles: { id: 1 }, seed, broke, paper }
 *   im is anything drawImage takes; snd is what listen() or fromPeaks() returns; lat is used for up and down only, never written.
 * A look is one plain object (LOOKS.now). Another design direction is another object: no piece names a colour or a face itself.
 * Nothing here draws a map, a street or a coordinate. */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ looks
  var LOOKS = {
    now: {
      id: 'now',
      hours: { dawn: ['#F0B3A6', '#121110'], golden: ['#F5B335', '#121110'], day: ['#BFE0EA', '#121110'], blue: ['#243B8F', '#F4F1EA'], night: ['#1B1836', '#F4F1EA'] },
      white: ['#F4F1EA', '#121110'], black: ['#100F0E', '#F3EFE6'],
      mark: '#D3321A', markDark: '#FF5F3F',                    // red: only for what a person did (the walk, the circle)
      big: ['700', '"Plex Cond", "Arial Narrow", sans-serif'], text: ['500', '"Plex Cond", "Arial Narrow", sans-serif'], num: ['600', '"Plex Cond", "Arial Narrow", sans-serif'],
      lead: 0.98, caps: false
    },
    // Design system v2, from design/altair-v2/tokens.css (fuji-x100vi-68). Quiet, archive, in order, ink on pale paper.
    v2: {
      id: 'v2',
      hours: { dawn: ['#F8E8EA', '#0B2A8A'], golden: ['#F8EDC2', '#0B2A8A'], day: ['#F2F5F7', '#0B2A8A'], blue: ['#DBE4F5', '#0B2A8A'], night: ['#0A1740', '#DCE6FF'] },
      white: ['#F2F5F7', '#0B2A8A'], black: ['#0A1740', '#DCE6FF'],
      mark: '#B81D0B', markDark: '#FF7A5C',
      big: ['500', '"Altair Text", "Iowan Old Style", Georgia, serif'], text: ['500', '"Altair Text", "Iowan Old Style", Georgia, serif'], num: ['475', '"Altair Narrow", "Avenir Next Condensed", "Arial Narrow", sans-serif'],
      lead: 1.08, caps: false
    }
  };
  var current = 'now';                                     // the switch: PocketDraw.use('v2') when the app itself wears v2

  // ------------------------------------------------------------------ small tools
  function rng(seed) { var a = (seed | 0) + 0x6D2B79F5; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function sizeOf(im) { return { w: im.naturalWidth || im.videoWidth || im.width || 1, h: im.naturalHeight || im.videoHeight || im.height || 1 }; }
  function canvas(w, h) { var k = document.createElement('canvas'); k.width = w; k.height = h; return k; }

  // ---- colour: OKLab, so that measured colours are grouped the way eyes group them
  function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function gam(v) { v = clamp(v, 0, 1); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
  function lab(r, g, b) {
    r = lin(r); g = lin(g); b = lin(b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function hexOf(c) {
    var l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3), m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3), s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2], 3);
    return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(function (v) { return ('0' + gam(v).toString(16)).slice(-2); }).join('');
  }
  function labHex(h) { return lab(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)); }
  function mix(a, b, t) { var x = labHex(a), y = labHex(b); return hexOf([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]); }
  function lum(h) { return 0.2126 * lin(parseInt(h.slice(1, 3), 16)) + 0.7152 * lin(parseInt(h.slice(3, 5), 16)) + 0.0722 * lin(parseInt(h.slice(5, 7), 16)); }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function inkOn(h, look) { var k = contrast(h, look.white[1]) >= contrast(h, look.white[0]) ? look.white[1] : look.white[0]; return contrast(h, k) >= 4.5 ? k : contrast(h, '#000000') > contrast(h, '#ffffff') ? '#000000' : '#ffffff'; }   // on a middle tone only pure black or white still reads
  function markOn(h, look) { return contrast(h, look.mark) >= contrast(h, look.markDark) ? look.mark : look.markDark; }

  // The colours of one photograph: k groups, how much of the picture each takes, and where it sits (y from the top, x from the left).
  var seen = typeof WeakMap === 'function' ? new WeakMap() : null;
  function palette(im, k) {
    var had = seen && seen.get(im); if (had && had[k]) return had[k];
    var N = 48, cv = canvas(N, N), c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, N, N);
    var d = c.getImageData(0, 0, N, N).data, P = [], i, j, it; for (i = 0; i < N * N; i++) P.push(lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
    var dist = function (a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x * 0.7 + y * y * 2 + z * z * 2; };
    var C = [P[(N * N) >> 1]]; while (C.length < k) { var far = 0, at = 0; for (i = 0; i < P.length; i += 3) { var m = 9; for (j = 0; j < C.length; j++) m = Math.min(m, dist(P[i], C[j])); if (m > far) { far = m; at = i; } } if (far < 0.0004) break; C.push(P[at]); }
    var own = new Uint8Array(P.length), S;
    for (it = 0; it < 9; it++) {
      S = C.map(function () { return [0, 0, 0, 0, 0, 0]; });
      for (i = 0; i < P.length; i++) { var b = 0, bd = 9; for (j = 0; j < C.length; j++) { var e = dist(P[i], C[j]); if (e < bd) { bd = e; b = j; } } own[i] = b; var s = S[b]; s[0] += P[i][0]; s[1] += P[i][1]; s[2] += P[i][2]; s[3]++; s[4] += (i / N) | 0; s[5] += i % N; }
      C = C.map(function (o, q) { return S[q][3] ? [S[q][0] / S[q][3], S[q][1] / S[q][3], S[q][2] / S[q][3]] : o; });
    }
    var out = C.map(function (o, q) { return { lab: o, hex: hexOf(o), w: S[q][3] / P.length, y: S[q][3] ? S[q][4] / S[q][3] / N : 0, x: S[q][3] ? S[q][5] / S[q][3] / N : 0 }; }).filter(function (o) { return o.w > 0.02; });
    if (seen) { had = had || {}; had[k] = out; seen.set(im, had); }
    return out;
  }
  // The colour this picture would keep: strong, and enough of it.
  function keeps(im) { var best = null, bs = -1; palette(im, 6).forEach(function (p) { var ch = Math.hypot(p.lab[1], p.lab[2]), s = (ch + 0.02) * Math.pow(p.w, 0.4) * (p.lab[0] > 0.25 ? 1 : 0.4); if (s > bs) { bs = s; best = p; } }); return best ? best.hex : '#BFBAB0'; }

  // ---- letters. Sizes are measured from the top of the capitals (0.7 of the size) to the last baseline.
  function face(c, f, s) { c.font = f[0] + ' ' + s + 'px ' + f[1]; }
  function wrap(c, text, W) {
    var out = [];
    String(text || '').split(/\n+/).forEach(function (para) { var line = ''; para.trim().split(/\s+/).forEach(function (w) { var t = line ? line + ' ' + w : w; if (!line || c.measureText(t).width <= W) line = t; else { out.push(line); line = w; } }); if (line) out.push(line); });
    return out;
  }
  function fit(c, text, f, W, H, max, min, lh) {
    var s = max, ls, ok = false; text = String(text || '').trim(); if (!text) return null; lh = lh || 1.04;
    for (; s >= min; s *= 0.95) { face(c, f, s); ls = wrap(c, text, W); if (0.7 * s + (ls.length - 1) * s * lh <= H && ls.every(function (l) { return c.measureText(l).width <= W; })) { ok = true; break; } }
    if (!ok) { s = min; face(c, f, s); ls = wrap(c, text, W); var n = Math.max(1, Math.floor((H - 0.7 * s) / (s * lh)) + 1); if (ls.length > n) { ls = ls.slice(0, n); ls[n - 1] = ls[n - 1].replace(/[\s,.;:]+$/, '') + '\u2026'; } ls = ls.map(function (l) { while (l.length > 2 && c.measureText(l).width > W) l = l.slice(0, -2) + '\u2026'; return l; }); }
    else if (ls.length > 1) { var lo = W * 0.4, hi = W; for (var k = 0; k < 7; k++) { var mid = (lo + hi) / 2, t = wrap(c, text, mid); if (t.length <= ls.length && t.every(function (l) { return c.measureText(l).width <= mid; })) hi = mid; else lo = mid; } var best = ls, low = Infinity;   // even lines: of all breaks with as many lines, the one with the least air; the last line may be shorter
      for (k = 0; k <= 12; k++) { var b = wrap(c, text, hi + (W - hi) * k / 12); if (b.length !== ls.length) continue; var ws = b.map(function (l) { return c.measureText(l).width; }), top = Math.max.apply(null, ws), air = ws.reduce(function (a, v, n) { return a + (top - v) * (top - v) * (n === ws.length - 1 ? 0.25 : 1); }, 0); if (air < low && top <= W) { low = air; best = b; } }
      ls = best; }
    return { f: f, s: s, lh: lh, lines: ls, h: 0.7 * s + (ls.length - 1) * s * lh, w: Math.max.apply(null, ls.map(function (l) { return c.measureText(l).width; })) };
  }
  function put(c, t, x, y, col, align) { if (!t) return; face(c, t.f, t.s); c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; t.lines.forEach(function (l, i) { c.fillText(l, x, y + 0.7 * t.s + i * t.s * t.lh); }); c.textAlign = 'left'; }
  function one(c, s, x, y, size, f, col, align) { face(c, f, size); c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y + 0.7 * size); var w = c.measureText(s).width; c.textAlign = 'left'; return w; }

  // ---- pictures
  function cover(c, im, x, y, w, h, fx, fy) { var z = sizeOf(im), k = Math.max(w / z.w, h / z.h), sw = Math.min(z.w, w / k), sh = Math.min(z.h, h / k); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(im, (z.w - sw) * (fx == null ? 0.5 : fx), (z.h - sh) * (fy == null ? 0.5 : fy), sw, sh, x, y, w, h); }
  // One colour from edge to edge: nothing has been drawn on it.
  function flat(im) { var N = 64, k = canvas(N, N), c = k.getContext('2d', { willReadFrequently: true }), d, i; c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, N, N); d = c.getImageData(0, 0, N, N).data; for (i = 4; i < d.length; i++) if (Math.abs(d[i] - d[i % 4]) > 2) return false; return true; }
  function inside(a, w, h) { return a > w / h ? { w: w, h: w / a } : { w: h * a, h: h }; }
  function photos(D) { return D.items.filter(function (i) { return i.kind === 'photo' && i.im; }); }
  function ratio(i) { if (i.a) return i.a; var z = sizeOf(i.im); return z.w / z.h; }

  // ---- the paper under a piece: the hour it was taken, the colour the photo keeps, white or black
  function paperOf(D, L, i) {
    var p = D.paper || 'hour', hx;
    if (p === 'white') return L.white; if (p === 'black') return L.black;
    if (p === 'photo' && i && i.im) { hx = keeps(i.im); return [hx, inkOn(hx, L)]; }
    var h = (i && i.hour) || D.hour; return (h && L.hours[h]) || L.white;
  }

  // ------------------------------------------------------------------ listening: a recording as numbers
  function fft(re, im) {
    var n = re.length, i, j = 0, k, m, len;
    for (i = 1; i < n; i++) { for (m = n >> 1; j & m; m >>= 1) j ^= m; j ^= m; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (len = 2; len <= n; len <<= 1) { var an = -2 * Math.PI / len, wr = Math.cos(an), wi = Math.sin(an), h = len >> 1;
      for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (k = 0; k < h; k++) { var a = i + k, b = a + h, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; var q = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = q; } } }
  }
  var RINGS = 22, STEPS = 240;
  // chan: the samples of one channel. Returns the loudness every 10 ms, the moments that start something, and the energy of 22 pitches at 240 moments.
  function listen(chan, sr) {
    var hop = Math.round(sr / 100), n = Math.floor(chan.length / hop), env = new Float32Array(n), i, j, k, max = 1e-6, peak = 1e-6;
    for (i = 0; i < n; i++) { var s = 0; for (j = 0; j < hop; j++) { var v = chan[i * hop + j]; s += v * v; if (v < 0) v = -v; if (v > peak) peak = v; } env[i] = Math.sqrt(s / hop); if (env[i] > max) max = env[i]; }
    for (i = 0; i < n; i++) env[i] /= max;
    // onsets: louder in the next 40 ms than in the 80 ms before, in decibels
    var db = function (v) { return 20 * Math.log10(v + 0.003); }, on = [], rise = new Float32Array(n);
    for (i = 8; i < n - 4; i++) { var a = 0, b = 0; for (k = 1; k <= 8; k++) a += env[i - k]; for (k = 0; k < 4; k++) b = Math.max(b, env[i + k]); rise[i] = Math.max(0, db(b) - db(a / 8)) * Math.sqrt(b); }
    for (i = 8; i < n - 4; i++) { if (rise[i] < 1.6) continue; var top = true; for (k = -12; k <= 12; k++) if (rise[i + k] > rise[i] || (k < 0 && rise[i + k] === rise[i])) { top = false; break; } if (top) on.push({ t: (i + 1) / 100, s: rise[i] }); }
    var F = 1024, re = new Float32Array(F), im = new Float32Array(F), E = [], edges = []; for (k = 0; k <= RINGS; k++) edges.push(Math.max(1, Math.round(90 * Math.pow(Math.min(9000, sr * 0.45) / 90, k / RINGS) / sr * F)));
    for (k = 1; k <= RINGS; k++) if (edges[k] <= edges[k - 1]) edges[k] = edges[k - 1] + 1;
    for (k = 0; k < RINGS; k++) E.push(new Float32Array(STEPS));
    for (i = 0; i < STEPS; i++) {
      for (var z = 0; z < 3; z++) {
        var at = Math.floor((i + (z + 0.5) / 3) / STEPS * Math.max(1, chan.length - F)); if (at < 0) at = 0;
        for (j = 0; j < F; j++) { re[j] = (chan[at + j] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / F)); im[j] = 0; } fft(re, im);
        for (k = 0; k < RINGS; k++) { var e = 0; for (j = edges[k]; j < edges[k + 1] && j < F / 2; j++) e += re[j] * re[j] + im[j] * im[j]; E[k][i] += Math.sqrt(e / (edges[k + 1] - edges[k])) / 3; }
      }
    }
    return { dur: chan.length / sr, peak: peak, env: env, on: on, bands: level(E) };
  }
  // Each pitch against itself: its quiet is 0, its loud is 1. The seam at the top is joined over a few steps.
  function level(E) {
    return E.map(function (b) {
      var s = Array.prototype.slice.call(b).sort(function (x, y) { return x - y; }), lo = s[Math.floor(s.length * 0.12)], hi = s[Math.floor(s.length * 0.97)] || 1, n = b.length, o = new Float32Array(n), i, r = new Float32Array(n);
      for (i = 0; i < n; i++) o[i] = Math.pow(clamp((b[i] - lo) / Math.max(1e-9, hi - lo), 0, 1.25), 0.75);
      for (i = 0; i < n; i++) r[i] = (o[(i + n - 2) % n] + 2 * o[(i + n - 1) % n] + 3 * o[i] + 2 * o[(i + 1) % n] + o[(i + 2) % n]) / 9;
      return r;
    });
  }
  // When only the 72 kept loudness values exist (the sound cannot be read again): the same drawing with less detail.
  function fromPeaks(p, dur) {
    p = (p || []).map(function (v) { return clamp(+v || 0, 0, 1); }); if (!p.length) return null;
    var n = 100 * Math.max(1, Math.round(dur || 10)), env = new Float32Array(n), E = [], i, k, val = function (x) { var a = Math.floor(x), f = x - a; return lerp(p[(a + p.length) % p.length], p[(a + 1) % p.length], f); };
    for (i = 0; i < n; i++) env[i] = Math.pow(val(i / n * (p.length - 1)), 2);
    for (k = 0; k < RINGS; k++) { var b = new Float32Array(STEPS), w = 1 + (RINGS - k) * 0.35; for (i = 0; i < STEPS; i++) { var s = 0, c = 0; for (var q = -3; q <= 3; q++) { s += val(((i / STEPS * p.length + q * w / 3) % p.length + p.length) % p.length); c++; } b[i] = s / c; } E.push(b); }
    return { dur: dur || 0, peak: 1, env: env, on: [], bands: level(E), rough: true };
  }

  // ---- a sound as an island: time goes round like a clock, low sounds in the middle, high ones at the shore. Lines far apart: loud there.
  function island(snd) {
    if (snd._i) return snd._i;
    var K = snd.bands.length, N = snd.bands[0].length, r = [], i, k, max = 0, acc = new Float32Array(N).fill(1.6);
    for (k = 0; k < K; k++) { var o = new Float32Array(N), b = soft(snd.bands[k], 5.5 - 2.5 * k / K); for (i = 0; i < N; i++) { acc[i] += 0.34 + 1.05 * b[i]; o[i] = acc[i]; if (o[i] > max) max = o[i]; } r.push(o); }
    // a far rock is not worth a tiny island: the widest 2 per cent are drawn in
    var s = Array.prototype.slice.call(acc).sort(function (a, b) { return a - b; }), cap = s[Math.floor(N * 0.98)]; if (max > cap * 1.18) max = cap * 1.18;
    r.forEach(function (o) { for (i = 0; i < N; i++) o[i] = Math.min(1, o[i] / max); });
    return (snd._i = r);
  }
  // A round of values made soft: g is how many steps a moment reaches to each side.
  function soft(b, g) { var n = b.length, o = new Float32Array(n), R = Math.ceil(g * 2.5), i, q, w = [], t = 0; for (q = -R; q <= R; q++) { w.push(Math.exp(-q * q / (2 * g * g))); t += w[q + R]; } for (i = 0; i < n; i++) { var s = 0; for (q = -R; q <= R; q++) s += w[q + R] * b[(i + q + n) % n]; o[i] = s / t; } return o; }
  function shore(c, ring, cx, cy, R, grow) {
    var n = ring.length, P = [], i; for (i = 0; i < n; i++) { var a = i / n * 2 * Math.PI - Math.PI / 2, q = R * (ring[i] + (grow || 0)); P.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
    c.beginPath(); c.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); for (i = 0; i < n; i++) { var b = P[(i + 1) % n]; c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + b[0]) / 2, (P[i][1] + b[1]) / 2); } c.closePath();
  }
  // style 0: height in flat tones, 1: lines only, 2: a photo cut to the shore, with the sea outside it
  function drawIsland(c, snd, cx, cy, R, paper, ink, lw, style, im) {
    var r = island(snd), K = r.length, k; c.lineJoin = 'round';
    if (style === 2 && im) {
      for (k = 7; k >= 1; k--) { shore(c, r[K - 1], cx, cy, R, 0.012 * k * (k + 3) / 2); c.strokeStyle = mix(paper, ink, 0.62 - k * 0.07); c.lineWidth = lw; c.stroke(); }
      c.save(); shore(c, r[K - 1], cx, cy, R); c.clip(); var a = ratio({ im: im }), z = inside(a, 1, 1), s = 2.02 * R / Math.min(z.w, z.h); cover(c, im, cx - z.w * s / 2, cy - z.h * s / 2, z.w * s, z.h * s); c.restore(); return;
    }
    for (k = K - 1; k >= 0; k -= style ? 1 : 3) {
      shore(c, r[k], cx, cy, R);
      if (style === 0) { c.fillStyle = mix(paper, ink, 0.14 + 0.86 * (1 - k / (K - 1))); c.fill(); }
      else { c.strokeStyle = ink; c.lineWidth = lw * (k % 5 === 1 ? 2.4 : 1); c.stroke(); }
    }
  }

  // ------------------------------------------------------------------ the pieces
  var P = {};

  // One photo. Whole on paper, to the edge, or filled. Rule: a photo hangs the right way up.
  P.photo = function (c, W, H, D, L, o) {
    var i = photos(D)[0]; if (!i) return blank(c, W, H, L); var a = ratio(i), u = Math.min(W, H) / 1080, pp = paperOf(D, L, i), style = o.style != null ? o.style : (D.seed || 0) % 3, tall = H / W > 1.55;
    var draw = function (x, y, w, h, fx, fy) { c.save(); if (D.broke) { c.translate(x + w / 2, y + h / 2); c.rotate(Math.PI); c.translate(-x - w / 2, -y - h / 2); } cover(c, i.im, x, y, w, h, fx, fy); c.restore(); };
    c.fillStyle = pp[0]; c.fillRect(0, 0, W, H);
    if (style === 2 && !D.line) { draw(0, 0, W, H, D.fx, D.fy); return; }
    var m = style === 1 ? 0 : 72 * u, z = inside(a, W - 2 * m, H - 2 * m), room = D.line ? Math.min(H * 0.34, 420 * u) : 0;
    if (style === 2) { draw(0, 0, W, H - room, D.fx, D.fy); z = { w: W, h: H - room }; m = 0; }
    else {
      if (D.line) z = inside(a, W - 2 * m, H - room - m);
      var y = D.line ? (tall ? clamp((H - room - z.h) * 0.6, m, H) : m) : (H - z.h) * 0.46, x = D.line ? m : (W - z.w) / 2; if (style === 1 && !D.line) y = (H - z.h) * 0.5; if (style === 1) x = z.w < W - 1 ? 0 : 0;
      draw(x, y, z.w, z.h); z.y = y;
    }
    if (D.line) { var ty = (z.y || 0) + z.h + 52 * u, tm = m || 56 * u, bot = H - (tall ? 260 * u : 60 * u); put(c, fit(c, D.line, L.big, W - 2 * tm, Math.max(60 * u, bot - ty), (tall ? 176 : 150) * u, 34 * u, L.lead), tm, ty, pp[1]); }
  };

  // The poster. Half a photograph, whole; half the plan of the town. Where there is no plan: the path the sun took that day, a mark for every moment kept.
  // Then their words, the town and the date. Again puts the plan on top. Rule: a photo stays whole.
  // D.plate: one town of plates.json. It shows the whole town and nothing of where anybody was; its credit is always drawn with it.
  // D.sky: { alt: the sun's height in degrees through the day, at: [where in the day each thing was kept, 0 to 1], me: the photo's own }
  P.poster = function (c, W, H, D, L, o) {
    var i = photos(D)[0]; if (!i) return blank(c, W, H, L);
    var u = Math.min(W, H) / 1080, tall = H / W > 1.55, wide = W > H, square = !wide && H / W < 1.1, pair = wide && D.plate && !D.broke, m = 64 * u, gap = 48 * u, pp = paperOf(D, L, i), ink = pp[1], a = ratio(i), beside = a < 0.9 && !wide;   // an upright photo has its words beside it, not under it
    c.fillStyle = pp[0]; c.fillRect(0, 0, W, H);
    var top = tall ? 190 * u : m, bot = H - (tall ? 250 * u : m), side = pair ? { x: W * 0.56 + m, w: W * 0.44 - 2 * m } : wide ? { x: W * 0.56, w: W * 0.44 - m } : { x: m, w: W - 2 * m };
    var say = D.line && !beside ? fit(c, D.line, L.big, side.w, (wide ? 0.36 : tall ? 0.13 : square && D.plate ? 0.13 : 0.17) * (bot - top), 104 * u, 38 * u, L.lead) : null, nz = (pair ? 66 : 44) * u, both = pair && D.town && D.when, names = D.town || D.when ? nz * (both ? 2.1 : 1) : 0;
    var small = D.plate ? (D.plate.credit.length > 60 ? 22 : 26) * W / 1080 : 0;   // a credit is never smaller than this: it must still read on a phone, on as many lines as it takes
    var lay = function (plate, sky, share) {
      var cr = plate ? fit(c, plate.credit, L.num, side.w, Infinity, small, small, 1.25) : null, foot = names + (cr ? cr.h + 22 * u : 0), half = share * (bot - top);
      var low = (foot ? foot + 40 * u : 0) + (say ? say.h + gap : 0) + (half ? half + gap : 0), box = wide ? { w: W * 0.56 - 2 * m, h: pair ? 0.7 * H : H - 2 * m } : { w: beside && D.line ? 0.56 * W : W - 2 * m, h: bot - top - low };
      return { plate: plate, sky: sky, cr: cr, foot: foot, half: half, box: box, z: inside(a, box.w, square && plate ? Math.min(box.h, Math.sqrt(0.212 * W * H / a)) : box.h) };
    };
    // The photo comes first: it keeps a fifth of the sheet. The other half gives way, and is left out before it is a sliver.
    var share = D.plate ? (wide ? 0.4 : 0.32) : D.sky ? (wide ? 0.3 : 0.17) : 0, G = lay(D.plate, D.plate ? null : D.sky, share);
    while (!wide && share && G.z.w * G.z.h < 0.21 * W * H) { share -= 0.02; if (share < 0.12) share = 0; G = share ? lay(G.plate, G.sky, share) : lay(null, null, 0); }
    var plate = G.plate, sky = G.sky, cr = G.cr, foot = G.foot, half = G.half, box = G.box, z = G.z, up = ((D.seed || 0) % 2 === 1) !== !!plate;
    // A plan takes all the room the photo leaves, to the edges of the sheet, and the photo lies on it. Words beside a photo need plain paper.
    var under = plate && (!wide || pair) && !D.broke && !(beside && D.line);
    if (plate && !wide) half += box.h - z.h;
    var py = pair && plate ? (up ? H - m - z.h : m) : wide ? (H - z.h) / 2 : up ? (plate ? top + half + gap : top + box.h - z.h) : top, y = bot;
    if (D.broke) cover(c, i.im, 0, up && !wide ? py : 0, wide ? W * 0.56 - m : W, wide ? H : up ? z.h : py + z.h);
    if (cr) { y -= cr.h; put(c, cr, side.x, y, ink); y -= 22 * u; }
    if (both) { y -= names; one(c, D.town, side.x, y + 6 * u, nz, L.num, ink); one(c, D.when, side.x, y + 6 * u + 1.1 * nz, nz, L.num, ink); }
    else if (D.town || D.when) { face(c, L.num, nz); var ns = nz * Math.min(1, (side.w - 56 * u) / (c.measureText(D.town || '').width + c.measureText(D.when || '').width)); y -= nz; if (D.town) one(c, D.town, side.x, y + 6 * u, ns, L.num, ink); if (D.when) one(c, D.when, side.x + side.w, y + 6 * u, ns, L.num, ink, 'right'); }
    if (foot) y -= 40 * u;
    if (beside && D.line) { var sx = m + z.w + 44 * u, t = fit(c, D.line, L.big, W - m - sx, z.h, 104 * u, 38 * u, L.lead); put(c, t, sx, py + z.h - t.h, ink); }
    if (say) { y -= say.h; put(c, say, side.x, y, ink); y -= gap; }
    if (under) {
      // On a wide sheet the drawing runs the full width above the words, and beside them it ends where the photo ends.
      c.save(); if (wide) { c.beginPath(); c.rect(0, 0, W, y); c.rect(0, 0, m + z.w, H); c.clip(); }
      plan2d(c, plate, 0, 0, W, wide ? H : y, pp); c.restore(); c.fillStyle = pp[0]; c.fillRect(m - 14 * u, py - 14 * u, z.w + 28 * u, z.h + 28 * u);
    }
    else if (plate && wide) plan2d(c, plate, side.x, 0, W - side.x, y, pp);
    else if (plate) { var y0 = up ? 0 : py + z.h + gap; plan2d(c, plate, 0, y0, W, (up ? py - gap : y) - y0, pp); }
    else if (sky) skyline(c, sky, side.x, y - half, side.w, half, wide ? side.x + side.w : W, pp, u, wide ? side.x : 0);
    if (!D.broke) cover(c, i.im, m, py, z.w, z.h);
  };
  // A town in ink, from its top edge: what is built is hatched, what is open is paper.
  function plan2d(c, T, x, y, w, h, pp) {
    var k = Math.max(w / T.w, h / T.h), bottom = (T.y || 0) + T.h, run = bottom / Math.tan(59 * Math.PI / 180), q;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + (w - T.w * k) / 2, y - (T.y || 0) * k); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = pp[1];
    T.paths.forEach(function (p) {
      var d = new Path2D(p.d);
      if (p.f === 'paper') { c.fillStyle = pp[0]; c.fill(d, p.r); }
      if (p.f === 'hatch') { c.save(); c.clip(d, p.r); c.lineWidth = 1.35; c.beginPath(); for (q = -run; q < T.w; q += 3.4 / Math.sin(59 * Math.PI / 180)) { c.moveTo(q, 0); c.lineTo(q + run, bottom); } c.stroke(); c.restore(); }
      if (p.w) { c.lineWidth = p.w; c.stroke(d); }
    });
    c.restore();
  }
  // The sun over one day, midnight to midnight. Above the horizon a full line, below it a thinner one, hatched like earth.
  function skyline(c, S, x, y, w, h, x1, pp, u, x0) {
    var hi = Math.max.apply(null, S.alt.concat(1)), lo = -Math.min(hi * 0.3, 14), n = S.alt.length - 1, Y = function (v) { return y + h * (1 - (Math.max(lo, v) - lo) / (hi - lo)); }, X = function (t) { return x + w * t; }, g = Y(0);
    var high = function (t) { var f = clamp(t, 0, 1) * n, k = Math.min(n - 1, Math.floor(f)); return lerp(S.alt[k], S.alt[k + 1], f - k); }, k;
    c.save(); c.beginPath(); c.rect(x0, g, x1 - x0, y + h - g); c.clip(); c.strokeStyle = mix(pp[0], pp[1], 0.45); c.lineWidth = 1.5 * u; c.beginPath();
    var d = y + h - g, run = d / Math.tan(59 * Math.PI / 180); for (k = x0 - run; k < x1; k += 13 * u) { c.moveTo(k, y + h); c.lineTo(k + run, g); } c.stroke(); c.restore();
    c.strokeStyle = pp[1]; c.lineJoin = 'round'; c.lineWidth = 3 * u; c.beginPath(); for (k = 0; k <= n; k++) { if (S.alt[k] < 0) continue; if (!k || S.alt[k - 1] < 0) c.moveTo(X(k / n), Y(S.alt[k])); else c.lineTo(X(k / n), Y(S.alt[k])); } c.stroke();
    c.lineWidth = 4 * u; c.beginPath(); c.moveTo(x0, g); c.lineTo(x1, g); c.stroke();
    c.fillStyle = pp[1]; c.lineWidth = 3 * u; c.beginPath(); S.at.forEach(function (t) { var v = high(t), q = v > 4 ? Y(v) : g - 0.1 * h; c.moveTo(X(t), g); c.lineTo(X(t), q); }); c.stroke();
    if (S.me != null) { var v = high(S.me); c.beginPath(); c.arc(X(S.me), v > 4 ? Y(v) : g - 0.1 * h, 11 * u, 0, 7); c.fill(); }
  }

  // The contact sheet: everything kept, in order, whole; tall frames lie on their side, as they do on film. A red circle for the ones you keep. Rule: show the best.
  function gridOf(n, W, H, gap, cap) {
    var best = null; for (var cols = 1; cols <= 8; cols++) { var rows = Math.ceil(n / cols), w = (W - gap * (cols - 1)) / cols, h = w / 1.5, all = rows * (h + cap) + gap * (rows - 1); if (all > H) { w *= (H - rows * cap - gap * (rows - 1)) / (rows * h); h = w / 1.5; } if (!best || w > best.w) best = { cols: cols, rows: rows, w: w, h: h }; } return best;
  }
  // How much of a sheet of this shape n frames cover, 0 to 1.
  function covers(n, W, H) { if (!n) return 0; var u = Math.min(W, H) / 1080, m = 56 * u, per = Math.ceil(n / sheetPages(n, W, H)), g = gridOf(per, W - 2 * m, H - 2 * m, 10 * u, clamp(W / 1080 * 34, 16 * u, 40 * u)); return per * g.w * g.h / (W * H); }
  function sheetPages(n, W, H) { var r = H / W, per = r > 1.55 ? 21 : r > 1.3 ? 20 : r < 0.8 ? 18 : 16; return Math.max(1, Math.ceil(n / per)); }
  P.sheet = function (c, W, H, D, L, o) {
    var bg = D.day ? L.white : L.black, u = Math.min(W, H) / 1080, tall = H / W > 1.55, m = 56 * u, top = tall ? 210 * u : m, bot = H - (tall ? 250 * u : m), all = D.items.filter(function (i) { return i.kind !== 'photo' || i.im; });
    var pages = sheetPages(all.length, W, H), pg = o.page || 0, per = Math.ceil(all.length / pages), list = all.slice(pg * per, pg * per + per);
    c.fillStyle = bg[0]; c.fillRect(0, 0, W, H); if (!list.length) return;
    var cap = clamp(W / 1080 * 34, 16 * u, 40 * u), gap = 10 * u, say = D.line && !pg, g = gridOf(list.length, W - 2 * m, bot - top - (say ? 150 * u : 0), gap, cap), gw = g.cols * g.w + (g.cols - 1) * gap, gh = g.rows * (g.h + cap + gap) - gap, late = [];
    // On a wide sheet the frames keep their full size and the words stand beside them, when there is room.
    var f = say && W > H && gridOf(list.length, W - 2 * m, bot - top, gap, cap), fw = f ? f.cols * f.w + (f.cols - 1) * gap : 0, room = W - 2 * m - fw - 44 * u, beside = f && room >= 0.22 * W;
    if (beside) { g = f; gw = fw; gh = g.rows * (g.h + cap + gap) - gap; }
    var x0 = say ? m : (W - gw) / 2, y0 = say && !beside ? top : top + Math.max(0, (bot - top - gh) / 2);
    if (beside) { var t = fit(c, D.line, L.big, room, gh - cap, 104 * u, 38 * u, L.lead); put(c, t, x0 + gw + 44 * u, y0 + gh - cap - t.h, bg[1]); }
    else if (say) put(c, fit(c, D.line, L.big, W - 2 * m, bot - y0 - gh - 34 * u, 240 * u, 40 * u, L.lead), m, y0 + gh + 34 * u, bg[1]);
    list.forEach(function (i, n) {
      var x = x0 + (n % g.cols) * (g.w + gap), y = y0 + Math.floor(n / g.cols) * (g.h + cap + gap), kept = D.circles && D.circles[i.id], hide = D.broke && kept;
      c.save(); c.beginPath(); c.rect(x, y, g.w, g.h); c.clip(); c.fillStyle = hide ? bg[0] : mix(bg[0], bg[1], 0.09); c.fillRect(x, y, g.w, g.h);
      if (hide) { c.strokeStyle = markOn(bg[0], L); c.lineWidth = g.w * 0.022; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + g.w * 0.2, y + g.h * 0.22); c.lineTo(x + g.w * 0.8, y + g.h * 0.79); c.moveTo(x + g.w * 0.79, y + g.h * 0.2); c.lineTo(x + g.w * 0.2, y + g.h * 0.8); c.stroke(); }
      else if (i.kind === 'photo') { var a = ratio(i), z; if (a < 0.98) { z = inside(1 / a, g.w, g.h); c.translate(x + g.w / 2, y + g.h / 2); c.rotate(-Math.PI / 2); cover(c, i.im, -z.h / 2, -z.w / 2, z.h, z.w); } else { z = inside(a, g.w, g.h); cover(c, i.im, x + (g.w - z.w) / 2, y + (g.h - z.h) / 2, z.w, z.h); } }
      else if (i.snd) drawIsland(c, i.snd, x + g.w / 2, y + g.h / 2, g.h * 0.46, bg[0], bg[1], Math.max(0.7, g.w / 420), 1);
      else if (i.text) { var tt = fit(c, i.text, L.text, g.w * 0.86, g.h * 0.82, g.w * 0.13, Math.max(g.w * 0.058, 9 * u), 1.14); put(c, tt, x + g.w * 0.07, y + g.h * 0.09, bg[1]); }
      c.restore();
      one(c, pad(i.no || n + 1), x, y + g.h + cap * 0.24, cap * 0.62, L.num, kept && !D.broke ? markOn(bg[0], L) : mix(bg[0], bg[1], 0.72)); if (kept && !D.broke) late.push([x, y, g.w, g.h, hash(i.id)]);
    });
    late.forEach(function (q) { circle(c, q[0], q[1], q[2], q[3], q[4], markOn(bg[0], L)); });
  };
  // Grease pencil: one quick loop that does not meet itself, thick wax with a dry edge.
  function circle(c, x, y, w, h, seed, col) {
    var r = rng(seed), a0 = -2.2 + r() * 0.8, turn = 2 * Math.PI * (1.06 + r() * 0.1), rx = w * (0.5 + r() * 0.035), ry = h * (0.53 + r() * 0.04), tilt = (r() - 0.5) * 0.12, dx = (r() - 0.5) * w * 0.03, dy = (r() - 0.5) * h * 0.04, wob = r() * 6, n = 90, lw = Math.max(2, w * 0.021);
    c.save(); c.translate(x + w / 2 + dx, y + h / 2 + dy); c.rotate(tilt); c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
    var pt = function (k) { var s = k / n, a = a0 + turn * s, e = 1 - 0.09 * s + 0.018 * Math.sin(a * 2 + wob); return [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.86) * rx * e, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.86) * ry * e]; };
    for (var p = 0; p < 7; p++) { var ox = (r() - 0.5) * lw * 0.75, oy = (r() - 0.5) * lw * 0.75; c.globalAlpha = p ? 0.42 : 0.9; c.lineWidth = p ? lw * (0.25 + r() * 0.3) : lw * 0.8; c.beginPath(); for (var k = 0; k <= n; k++) { var q = pt(k); if (k) c.lineTo(q[0] + ox, q[1] + oy); else c.moveTo(q[0] + ox, q[1] + oy); } c.stroke(); }
    c.restore();
  }

  // Colours: each photo becomes a column of its own colours, in the order they stand in the picture, as much of each as there is. Rule: no picture.
  P.colours = function (c, W, H, D, L, o) {
    var ph = photos(D).slice(0, 8); if (!ph.length) return blank(c, W, H, L); var u = Math.min(W, H) / 1080, tall = H / W > 1.55, print = o.print, seed = D.seed || 0, rows = seed % 2 === 1, pp = paperOf(D, L, ph[0]), m = print ? 62 * u : 0, k = 4 + (seed >> 1) % 3;
    c.fillStyle = pp[0]; c.fillRect(0, 0, W, H);
    var tm = m || 56 * u, t = D.line ? fit(c, D.line, L.big, W - 2 * tm, H * 0.2, (tall ? 190 : 150) * u, 44 * u, L.lead) : null, foot = t ? t.h + (tall ? 330 : m ? 118 : 112) * u : 0;
    var x0 = m, y0 = m, w = W - 2 * m, h = H - 2 * m - foot + (m && t ? m : 0), let1 = D.broke ? (seed * 3 + (ph.length >> 1)) % ph.length : -1, wide = D.broke ? 2.4 : 1, sum = ph.length + (D.broke ? wide - 1 : 0), at = 0, len = rows ? h : w;
    ph.forEach(function (i, n) {
      var a = Math.round(len * at / sum), b; at += n === let1 ? wide : 1; b = Math.round(len * at / sum);
      if (n === let1) { if (rows) cover(c, i.im, x0, y0 + a, w, b - a); else cover(c, i.im, x0 + a, y0, b - a, h); return; }
      var pal = palette(i.im, k).slice().sort(function (p, q) { return rows ? p.x - q.x : p.y - q.y; }), tot = pal.reduce(function (s, p) { return s + p.w; }, 0), q = 0, run = rows ? w : h;
      pal.forEach(function (p) { var s = Math.round(run * q / tot); q += p.w; var e = Math.round(run * q / tot); c.fillStyle = p.hex; if (rows) c.fillRect(x0 + s, y0 + a, e - s, b - a); else c.fillRect(x0 + a, y0 + s, b - a, e - s); });
    });
    if (t) put(c, t, tm, y0 + h + (m ? 56 : 54) * u, pp[1]);
    if (t && print && D.when) one(c, D.when, W - tm, H - m - 30 * u * 0.7, 30 * u, L.num, pp[1], 'right');
  };

  // Sound: one recording as an island. Rule: a sound cannot be seen, so a photo is cut to its shore.
  P.sound = function (c, W, H, D, L, o) {
    var s = D.snd, ph = photos(D)[0], u = Math.min(W, H) / 1080, tall = H / W > 1.55, print = o.print, pp = paperOf(D, L, D.broke && ph ? ph : (D.sndItem || ph)), wide = W > H * 1.2, m = 64 * u;
    c.fillStyle = pp[0]; c.fillRect(0, 0, W, H); if (!s) return;
    var t = D.line ? fit(c, D.line, L.big, wide ? W * 0.36 : W - 2 * m, H * (wide ? 0.6 : 0.2), (tall ? 176 : print ? 170 : 128) * u, 40 * u, L.lead) : null, foot = t && !wide ? t.h + (tall ? 300 : 90) * u : 0;
    var hh = H - foot, over = (D.seed || 0) % 3 === 2 && !t, R = (over ? 0.66 : 0.455) * Math.min(W, hh * 1.05), cx = wide && t ? W - R - m * 0.8 : W / 2, cy = tall && t ? hh * 0.52 : hh / 2;
    drawIsland(c, s, cx, cy, R, pp[0], pp[1], 2.1 * u, D.broke && ph ? 2 : ((D.seed || 0) + (over ? 1 : 0)) % 2, ph && ph.im);
    if (t) put(c, t, m, wide ? H - m - t.h : H - (tall ? 250 : 62) * u - t.h, pp[1]);
    if (t && s.dur && !tall) one(c, Math.floor(s.dur / 60) + ':' + pad(Math.round(s.dur % 60)), W - m, m * 0.9, 34 * u, L.num, pp[1], 'right');
  };

  // The walk: one line through every slide. Along: the order. Up and down: how far north. The paper changes when the light did. Rule: start at the beginning.
  function layWalk(c, D, L, W, H) {
    var u = Math.min(W, H) / 1080, r = rng((D.seed || 0) * 97 + 11), list = D.items.filter(function (i) { return (i.kind === 'photo' && i.im) || i.snd || i.text; }), m = 72 * u, x = m, out = [], hs = [0.56, 0.36, 0.64, 0.44, 0.52, 0.32, 0.6], q = Math.floor(r() * hs.length);
    if (D.broke) list = list.slice().reverse();
    var lat = list.map(function (i) { return typeof i.lat === 'number' ? i.lat : null; }), have = lat.filter(function (v) { return v != null; }), lo = Math.min.apply(null, have.concat(90)), hi = Math.max.apply(null, have.concat(-90)), flat = have.length < 2 || hi - lo < 0.00015;
    lat = lat.map(function (v, n) { if (v != null) return v; var a = n, b = n; while (a >= 0 && lat[a] == null) a--; while (b < lat.length && lat[b] == null) b++; return a < 0 && b >= lat.length ? null : a < 0 ? lat[b] : b >= lat.length ? lat[a] : (lat[a] + lat[b]) / 2; });
    var t = D.line ? fit(c, D.line, L.big, W - 2 * m - 60 * u, H * 0.36, 250 * u, 70 * u, 0.94) : null; if (t) { out.push({ t: t, x: m, y: m, w: t.w, h: t.h, head: true }); x = Math.max(m + t.w * 0.62, W * 0.56); }
    list.forEach(function (i, n) {
      var h, w, tx = null, v = flat || lat[n] == null ? 0.5 : (hi - lat[n]) / (hi - lo);
      if (i.kind === 'photo') { h = H * hs[(q + n) % hs.length]; w = h * ratio(i); if (w > W * 1.12) { w = W * 1.12; h = w / ratio(i); } }
      else if (i.snd) { h = w = H * 0.34; } else { tx = fit(c, i.text, L.text, W * 0.62, H * 0.42, 74 * u, 40 * u, 1.12); w = tx.w; h = tx.h; }
      var top = m, bot = H - m - h; if (t && x < m + t.w + 50 * u) top = Math.min(bot, m + t.h + 70 * u);
      out.push({ i: i, t: tx, x: x, y: lerp(top, bot, v), w: w, h: h }); x += w + W * (0.05 + r() * 0.12);
    });
    var N = clamp(Math.ceil((x - W * 0.05) / W), 2, 20), last = out[out.length - 1], free = N * W - m - (last.x + last.w), body = out.filter(function (b) { return !b.head; }), k = body.length;
    body.forEach(function (b, n) { b.x += free * (k > 1 ? n / (k - 1) : 0.5); });
    // a photo may cross from one slide to the next, words may not: they move on, and push what follows
    body.forEach(function (b, n) { var pg = Math.floor(b.x / W); if (!b.t || b.x + b.w <= (pg + 1) * W - m * 0.6) return; var d = (pg + 1) * W + m - b.x; for (var j = n; j < k; j++) body[j].x += d; });
    if (k) N = clamp(Math.ceil((body[k - 1].x + body[k - 1].w + m * 0.5) / W), 2, 20);
    return { n: N, list: body, head: out[0].head ? out[0] : null, W: W, H: H, u: u };
  }
  P.walk = function (c, W, H, D, L, o) {
    var G = o.lay || layWalk(c, D, L, W, H), u = G.u, off = (o.page || 0) * W, all = G.n * W, b = G.list; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.translate(-off, 0);
    if (!b.length) { c.restore(); return blank(c, W, H, L); }
    var bands = [], prev = 0; b.forEach(function (q, n) { var p = paperOf(D, L, q.i), nx = b[n + 1], e = nx ? Math.round((q.x + q.w + nx.x) / 2) : all; if (bands.length && bands[bands.length - 1].p[0] === p[0]) bands[bands.length - 1].e = e; else bands.push({ s: prev, e: e, p: p }); prev = e; });
    bands.forEach(function (q) { c.fillStyle = q.p[0]; c.fillRect(q.s, 0, q.e - q.s + 1, H); });
    var on = function (x) { return (bands.filter(function (q) { return x >= q.s && x < q.e; })[0] || bands[bands.length - 1]).p; };
    var pts = [[-40 * u, b[0].y + b[0].h * 0.6]]; b.forEach(function (q) { pts.push([q.x + q.w / 2, q.y + q.h / 2]); }); var z = b[b.length - 1]; pts.push([Math.min(all - 60 * u, z.x + z.w + 26 * u), z.y + z.h * 0.62]);
    c.lineWidth = 13 * u; c.lineJoin = 'round'; c.lineCap = 'round';
    bands.forEach(function (q) { c.save(); c.beginPath(); c.rect(q.s, 0, q.e - q.s + 1, H); c.clip(); c.strokeStyle = c.fillStyle = markOn(q.p[0], L); c.beginPath(); pts.forEach(function (p, n) { if (n) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); c.restore(); });
    b.forEach(function (q) {
      if (q.x > off + W || q.x + q.w < off) return; var p = on(q.x + q.w / 2);
      if (q.i.kind === 'photo') cover(c, q.i.im, q.x, q.y, q.w, q.h);
      else if (q.i.snd) { shore(c, island(q.i.snd)[RINGS - 1] || island(q.i.snd).slice(-1)[0], q.x + q.w / 2, q.y + q.h / 2, q.h / 2, 0.03); c.fillStyle = p[0]; c.fill(); drawIsland(c, q.i.snd, q.x + q.w / 2, q.y + q.h / 2, q.h / 2, p[0], p[1], 1.6 * u, 0); }
      else { c.fillStyle = p[0]; c.fillRect(q.x - 26 * u, q.y - 30 * u, q.w + 52 * u, q.h + 64 * u); put(c, q.t, q.x, q.y, p[1]); }
    });
    var fin = pts[pts.length - 1]; if (fin[0] < z.x + z.w + 20 * u) fin[0] = z.x + z.w; fin[0] = Math.min(fin[0], all - 52 * u); c.fillStyle = markOn(on(fin[0])[0], L); c.beginPath(); c.arc(fin[0], fin[1], 25 * u, 0, 7); c.fill();   // where it stopped, on top of the last picture when it is there
    if (G.head) put(c, G.head.t, G.head.x, G.head.y, on(G.head.x)[1]);
    c.restore();
  };

  // The film: the sound decides where the pictures change. plan() is also the frame-by-frame fallback.
  function plan(D, o) {
    o = o || {}; var ph = photos(D).slice(0, 14), s = D.snd, n = ph.length, END = 1.9, T, s0 = 0, cuts = [], i;
    if (D.broke) { T = s ? clamp(s.dur, 4, 20) : 8; return { dur: T + 1.2, s0: 0, shots: [], end: T, broke: true, snd: s }; }
    if (!n) return null;
    if (!s) { for (i = 0; i <= n; i++) cuts.push(i * 1.5); T = n * 1.5; }
    else {
      T = Math.min(clamp(n * 1.8, 5, 27), Math.max(3, s.dur - (s.dur > 8 ? END : 0)));
      var best = -1; [0].concat(s.on.map(function (q) { return Math.max(0, q.t - 0.7); })).forEach(function (a) { if (a + T > s.dur + 0.01 && a > 0) return; var v = s.on.reduce(function (x, q) { return x + (q.t > a && q.t < a + T ? q.s : 0); }, 0); if (v > best + 0.01) { best = v; s0 = a; } });
      // No photo flashes by, and the first one is seen before anything moves.
      var least = clamp(0.5 * T / n, 0.7, 1.1), open = Math.max(least, Math.min(1.4, 0.8 * T / n));
      var loud = s.on.filter(function (q) { return q.t >= s0 + open && q.t <= s0 + T - least; }).sort(function (a, b) { return b.s - a.s; }), at = [];
      loud.forEach(function (q) { if (at.length < n - 1 && at.every(function (v) { return Math.abs(v - (q.t - s0)) >= least; })) at.push(q.t - s0); });
      cuts = [0].concat(at.sort(function (a, b) { return a - b; }), T);
      while (cuts.length < n + 1) {                                                   // too few sounds: the longest stretch is halved, the first one only when both parts are long enough
        var g = -1, w = 0; for (i = 0; i < cuts.length - 1; i++) { var len = cuts[i + 1] - cuts[i]; if (len > w && len >= (i ? 2 * least : open + least)) { w = len; g = i; } }
        if (g < 0) break; cuts.splice(g + 1, 0, cuts[g] + (g ? w / 2 : Math.max(w / 2, open)));
      }
    }
    var shots = []; for (i = 0; i < cuts.length - 1; i++) shots.push({ i: ph[i], a: cuts[i], b: cuts[i + 1], dir: i % 2 ? -1 : 1 });
    return { dur: T + END, s0: s0, end: T, shots: shots, snd: s };
  }
  P.film = function (c, W, H, D, L, o) {
    var F = o.plan || plan(D), t = o.t || 0, u = W / 1080; if (!F) return blank(c, W, H, L);
    var s = F.snd, pp = paperOf(D, L, D.sndItem || photos(D)[0]), m = 72 * u, title = function (y, max) { put(c, fit(c, D.line, L.big, W - 2 * m, max, 190 * u, 60 * u, L.lead), m, y, pp[1]); };
    if (F.broke || t >= F.end) {                                                     // the sound itself: all of it at the end, or being drawn with eyes closed
      c.fillStyle = pp[0]; c.fillRect(0, 0, W, H); var cx = W / 2, cy = H * 0.4, R = W * 0.44;
      if (s) { c.save(); if (F.broke && t < F.end) { var e = clamp(t / F.end, 0.004, 1) * 2 * Math.PI; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, W * 1.3, -Math.PI / 2, -Math.PI / 2 + e); c.closePath(); c.clip(); } drawIsland(c, s, cx, cy, R, pp[0], pp[1], 2 * u, 0); c.restore(); }
      if (D.line) title(s ? H * 0.68 : H * 0.4, H * 0.16); return;
    }
    var k = F.shots.length - 1; while (k > 0 && F.shots[k].a > t) k--; var q = F.shots[k], a = ratio(q.i), len = q.b - q.a, p = (t - q.a) / len;
    if (a > 0.7 && len < 1.05 && k) { var bg = keeps(q.i.im), z = inside(a, W, H); c.fillStyle = bg; c.fillRect(0, 0, W, H); cover(c, q.i.im, 0, (H - z.h) * (k % 3 === 0 ? 0.3 : k % 3 === 1 ? 0.52 : 0.4), W, z.h); }      // short: the whole picture on its own colour
    else { var over = Math.max(0, a * H / W - 1), room = over ? Math.min(0.5, 0.17 * len / over) : 0; cover(c, q.i.im, 0, 0, W, H, clamp(0.5 + q.dir * (p - 0.5) * 2 * room, 0, 1), 0.5); }                                    // long: the eye travels across it
    if (s) {                                                                          // the line of the sound so far: where it jumps, the picture changed
      var y = H * 0.79, x0 = m, w = W - 2 * m, n = Math.max(2, Math.ceil(t / F.end * 260)), j; c.lineJoin = c.lineCap = 'round';
      var trace = function () { c.beginPath(); for (j = 0; j <= n; j++) { var tt = Math.min(t, j / 260 * F.end), f = Math.floor((F.s0 + tt) * 100), v = 0; for (var g = 0; g < 9; g++) v = Math.max(v, s.env[f + g] || 0); var X = x0 + w * tt / F.end, Y = y - 150 * u * v; if (j) c.lineTo(X, Y); else c.moveTo(X, Y); } c.stroke(); };
      c.strokeStyle = L.black[0]; c.lineWidth = 17 * u; trace(); c.strokeStyle = L.white[0]; c.lineWidth = 8 * u; trace();   // light on dark: it must be read on snow and on a red wall
    }
  };

  function blank(c, W, H, L) { c.fillStyle = L.black[0]; c.fillRect(0, 0, W, H); }
  function paint(c, W, H, piece, D, look, o) { c.save(); try { P[piece](c, W, H, D, look || LOOKS[current], o || {}); } finally { c.restore(); } }
  // How many pictures a piece makes at this size.
  function pages(c, W, H, piece, D, look) { if (piece === 'walk') return layWalk(c, D, look || LOOKS[current], W, H).n; if (piece === 'sheet') return sheetPages(D.items.length, W, H); return 1; }

  root.PocketDraw = { LOOKS: LOOKS, use: function (id) { if (!LOOKS[id]) throw new Error('no look ' + id); current = id; }, look: function () { return LOOKS[current]; }, paint: paint, pages: pages, covers: covers, flat: flat, layWalk: layWalk, plan: plan, plan2d: plan2d, listen: listen, fromPeaks: fromPeaks, island: island, palette: palette, keeps: keeps, inkOn: inkOn, contrast: contrast, mix: mix, paperOf: function (D, L, i) { return paperOf(D, L || LOOKS[current], i); } };
})(typeof window !== 'undefined' ? window : globalThis);
