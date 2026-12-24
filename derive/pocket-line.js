/* PocketLine: the walk as one stroke. Needs pocket-trace.js; uses pocket-place.js, pocket-sun.js and now/pocket-now.js when they are there.
 *   PocketLine.mount(el, {path, base, back, backHome}) -> {destroy}    path: '' or the id of a walk
 *   PocketLine.svg(walks, {W, H, pad, ink, ground}), PocketLine.paint(ctx, walks, {...})   the drawing, for other screens and for frames
 * Everything in the drawing is measured. North is up. Slow steps press the pen harder. Ink pools where you stood still.
 * Dots where the phone was asleep: not the way you took, and not counted. No streets, no scale. */
(function (root) {
  'use strict';
  var P = root.PocketTrace, doc = root.document;
  var T = 0, U = 1, LAT = 2, LON = 3;
  var HOUR = { dawn: ['#F0B3A6', '#121110', 'dawn'], golden: ['#F5B335', '#121110', 'golden light'], day: ['#BFE0EA', '#121110', 'daylight'], blue: ['#243B8F', '#F4F1EA', 'blue hour'], night: ['#1B1836', '#F4F1EA', 'night'], none: ['#F4F1EA', '#121110', ''] };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function calm() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function km(m) { return (m / 1000).toFixed(m < 9950 ? 1 : 0) + ' km'; }

  // ---------------------------------------------------------------- the pen
  function thin(p, tol) { // Douglas and Peucker, as in Derive's trail-simplify.ts, on the drawing instead of the ground
    if (p.length < 3) return p;
    var keep = [], todo = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = true;
    while (todo.length) {
      var r = todo.pop(), a = p[r[0]], b = p[r[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, far = 0, at = 0;
      for (var i = r[0] + 1; i < r[1]; i++) {
        var u = L ? Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dy) / L)) : 0, ex = p[i][0] - a[0] - u * dx, ey = p[i][1] - a[1] - u * dy, d = Math.sqrt(ex * ex + ey * ey);
        if (d > far) { far = d; at = i; }
      }
      if (far > tol) { keep[at] = true; todo.push([r[0], at], [at, r[1]]); }
    }
    return p.filter(function (_, i) { return keep[i]; });
  }
  function round(p) { // a hand does not turn at right angles, but it keeps to the street: each bend stays within 0.4 of the line's width of its corner
    if (p.length < 3) return p;
    var q = [p[0]];
    for (var i = 1; i < p.length - 1; i++) {
      var a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      var x = (a[0] - b[0]) / la + (c[0] - b[0]) / lc, y = (a[1] - b[1]) / la + (c[1] - b[1]) / lc, sharp = Math.hypot(x, y); // 0 straight on, 2 straight back
      if (!la || !lc || sharp > 1.92) { q.push(b); continue; } // the far end of a walk out and back stays whole
      var most = 1.6 * b[2] / (sharp || 1e-9), fa = Math.min(0.5, most / la), fc = Math.min(0.5, most / lc);
      var bow = Math.hypot((a[0] - b[0]) * fa + (c[0] - b[0]) * fc, (a[1] - b[1]) * fa + (c[1] - b[1]) * fc), n = Math.max(1, Math.ceil(Math.sqrt(bow * 8))); // no straight piece is further than 1/32 px from the bend
      for (var k = 0; k <= n; k++) {
        var t = k / n, f = (1 - t) * (1 - t) * fa, g = t * t * fc;
        q.push([0, 1, 2].map(function (j) { return b[j] + (a[j] - b[j]) * f + (c[j] - b[j]) * g; }));
      }
    }
    return q.concat([p[p.length - 1]]);
  }
  // Where everything goes: strokes [{w, p: [[x, y], ...]}], pools [{x, y, r}], sleeps [[x, y, x, y]], and the pen's width.
  function plan(walks, o) {
    var list = walks.map(function (w) { return P.runs(w).filter(function (r) { return r.length > 1 || r[0][U] - r[0][T] > 60000 || w.pts.length === 1; }); });
    var pts = [].concat.apply([], [].concat.apply([], list)); if (!pts.length) return null;
    var pad = o.pad || [0, 0, 0, 0], bw = o.W - pad[1] - pad[3], bh = o.H - pad[0] - pad[2];
    var la0 = Infinity, la1 = -Infinity, lo0 = Infinity, lo1 = -Infinity;
    pts.forEach(function (p) { la0 = Math.min(la0, p[LAT]); la1 = Math.max(la1, p[LAT]); lo0 = Math.min(lo0, p[LON]); lo1 = Math.max(lo1, p[LON]); });
    var kx = 111320 * Math.cos((la0 + la1) * Math.PI / 360), ky = 111320, mw = (lo1 - lo0) * kx, mh = (la1 - la0) * ky, least = o.least || 60;
    var k = Math.min(bw / Math.max(least, mw), bh / Math.max(least, mh)), cx = pad[3] + bw / 2, cy = pad[0] + bh / 2, mx = (lo0 + lo1) / 2, my = (la0 + la1) / 2;
    var X = function (p) { return cx + (p[LON] - mx) * kx * k; }, Y = function (p) { return cy - (p[LAT] - my) * ky * k; };
    var total = walks.reduce(function (s, w) { return s + P.length(w); }, 0) * k, side = Math.min(bw, bh);
    var pen = side * (o.pen || 1) * Math.max(0.011, Math.min(0.026, 0.034 / Math.sqrt(Math.max(1, total / side)))); // a long tangle needs a finer pen
    var out = { pen: pen, strokes: [], pools: [], sleeps: [], begin: [X(pts[0]), Y(pts[0])], end: null };
    list.forEach(function (rs, wi) {
      var w = walks[wi], keep = o.keep, before = null;
      rs.forEach(function (r) {
        if (before && r[0][6] !== 2 && P._.metres(before[LAT], before[LON], r[0][LAT], r[0][LON]) < 3000) out.sleeps.push([X(before), Y(before), X(r[0]), Y(r[0])]);
        before = r[r.length - 1]; out.end = [X(before), Y(before)];
        // metres a second, evened out over seven steps: one fix is too rough to press a pen with
        var v = r.map(function (p, i) { for (var j = Math.max(1, i - 2), d = 0, s = 0; j <= Math.min(r.length - 1, i + 3); j++) { d += P._.metres(r[j - 1][LAT], r[j - 1][LON], r[j][LAT], r[j][LON]); s += (r[j][T] - r[j - 1][U]) / 1000; } return s > 0 ? d / s : 1.2; });
        var first = w.pts.indexOf(r[0]), hand = r.map(function (p, i) { return [X(p), Y(p), pen * (w.timed === false ? 1 : 0.6 + 1.2 * Math.max(0, Math.min(1, (1.6 - v[i]) / 1.1))), !keep || keep[first + i]]; });
        var from = 0;
        for (var i = 1; i <= hand.length; i++) { // the parts that stay on this phone are drawn with a hair line
          if (i < hand.length && hand[i][3] === hand[from][3]) continue;
          var part = hand.slice(from, i + 1);
          if (part.length > 1) press(out.strokes, round(thin(part, pen * 0.3)), hand[from][3] ? 0 : pen * 0.2, pen);
          from = i;
        }
        r.forEach(function (p, i) { var min = (p[U] - p[T]) / 60000; if (min >= 1 || (r.length === 1 && w.pts.length === 1)) if (hand[i][3]) out.pools.push({ x: X(p), y: Y(p), r: pen * Math.min(2.8, 0.8 + 0.32 * Math.sqrt(min)) }); });
      });
    });
    return out;
  }
  function press(strokes, p, hair, pen) { // one path for each stretch of the same width
    var step = pen * 0.06, cur = null;
    for (var i = 1; i < p.length; i++) {
      var w = hair || Math.round((p[i - 1][2] + p[i][2]) / 2 / step) * step;
      if (!cur || Math.abs(cur.w - w) > 1e-6) { cur = { w: w, p: [p[i - 1]] }; strokes.push(cur); }
      cur.p.push(p[i]);
    }
  }
  function n1(v) { return v.toFixed(1); }
  function marks(d, ink, ends) {
    if (!d) return '';
    return '<g fill="none" stroke="' + ink + '" stroke-linecap="round" stroke-linejoin="round">' +
      d.sleeps.map(function (s) { return '<path data-s d="M' + n1(s[0]) + ' ' + n1(s[1]) + 'L' + n1(s[2]) + ' ' + n1(s[3]) + '" stroke-width="' + n1(d.pen * 0.6) + '" stroke-dasharray="0.01 ' + n1(d.pen * 1.9) + '"/>'; }).join('') +
      d.strokes.map(function (s) { return '<path d="M' + s.p.map(function (q) { return n1(q[0]) + ' ' + n1(q[1]); }).join('L') + '" stroke-width="' + s.w.toFixed(2) + '"/>'; }).join('') + '</g>' +
      '<g fill="' + ink + '">' + d.pools.map(function (c) { return '<circle cx="' + n1(c.x) + '" cy="' + n1(c.y) + '" r="' + n1(c.r) + '"/>'; }).join('') + (ends ? '<circle cx="' + n1(d.end[0]) + '" cy="' + n1(d.end[1]) + '" r="' + n1(d.pen * 1.6) + '"/>' : '') + '</g>' +
      (ends ? '<circle cx="' + n1(d.begin[0]) + '" cy="' + n1(d.begin[1]) + '" r="' + n1(d.pen * 3) + '" fill="none" stroke="' + ink + '" stroke-width="' + n1(d.pen * 0.8) + '"/>' : '');
  }
  function svg(walks, o) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + o.W + ' ' + o.H + '"' + (o.file ? ' width="' + o.W + '" height="' + o.H + '"' : '') + (o.say ? ' role="img" aria-label="' + esc(o.say) + '"' : o.file ? '' : ' aria-hidden="true"') + '>' +
      (o.ground ? '<rect width="' + o.W + '" height="' + o.H + '" fill="' + o.ground + '"/>' : '') + marks(plan(walks, o), o.ink || 'currentColor', o.ends) + '</svg>';
  }
  function paint(c, walks, o) {
    var d = plan(walks, o); if (!d) return null;
    c.save(); c.strokeStyle = c.fillStyle = o.ink; c.lineCap = c.lineJoin = 'round';
    c.lineWidth = d.pen * 0.6; c.setLineDash([0.01, d.pen * 1.9]);
    d.sleeps.forEach(function (s) { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); });
    c.setLineDash([]);
    d.strokes.forEach(function (s) { c.lineWidth = s.w; c.beginPath(); s.p.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke(); });
    d.pools.forEach(function (q) { c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill(); });
    c.restore(); return d;
  }

  // ---------------------------------------------------------------- what the walk was: hour, day, place
  function middle(w) { return w.pts[w.pts.length >> 1]; }
  function hourOf(w) { if (w.timed === false || !root.PocketNow) return 'none'; var p = middle(w); return root.PocketNow.light((w.start + w.end) / 2, p[LAT], p[LON]); }
  function dateOf(w, long) { if (!w.start || w.timed === false) return ''; var d = new Date(w.start); return (long ? DAYS[d.getDay()] : DAYS[d.getDay()].slice(0, 3)) + ' ' + d.getDate() + ' ' + (long ? MONTHS[d.getMonth()] : MONTHS[d.getMonth()].slice(0, 3)); }
  // The quarter when most of the walk was in one, else the city. Never a street: this name goes on the shared picture.
  function placeOf(w) {
    if (!root.PocketPlace || !w.pts.length) return Promise.resolve('');
    var n = Math.min(7, w.pts.length), ask = [];
    for (var i = 0; i < n; i++) { var p = w.pts[Math.round(i * (w.pts.length - 1) / Math.max(1, n - 1))]; ask.push(root.PocketPlace.near(p[LAT], p[LON], 100)); }
    return Promise.all(ask).then(function (got) {
      var most = function (key) { var c = {}, best = ''; got.forEach(function (g) { var v = g && g[key]; if (v) { c[v] = (c[v] || 0) + 1; if (!best || c[v] > c[best]) best = v; } }); return [best, c[best] || 0]; };
      var a = most('area'), c = most('city');
      return a[1] > got.length * 0.6 ? a[0] + ', ' + c[0] : c[0];
    }).catch(function () { return ''; });
  }
  function meta(w, h) { return [dateOf(w, true), HOUR[h][2]].filter(Boolean).join(', ') + (w.timed === false ? '' : '. ') + km(w.metres); }

  // ---------------------------------------------------------------- the screens
  var opts = {}, view = null, offs = [], turn = 0, note = '';
  function q(s) { return view.querySelector(s); }
  function hit(el, ev, fn) { if (!el) return; el.addEventListener(ev, fn); offs.push(function () { el.removeEventListener(ev, fn); }); }
  function clear() { offs.forEach(function (f) { f(); }); offs = []; turn++; }
  function light() { // the hour here and now, for the empty page: where you are, else the town chosen on Today
    var l = P.now(), p = l.pts[l.pts.length - 1], t = opts.at; if (!root.PocketNow) return 'day';
    return p ? root.PocketNow.light(Date.now(), p[LAT], p[LON]) : root.PocketNow.light(Date.now(), t ? t[0] : null, t ? t[1] : null);
  }

  function home() {
    clear(); var mine = turn;
    P.list().catch(function () { return []; }).then(function (l) {
      if (mine !== turn) return;
      view.innerHTML = '<section class="tl-field tl-start" data-light="' + light() + '"' + (l.length ? ' data-short' : '') + '>' + (opts.back || '') +
        '<h1>Draw a line with your feet.</h1><i class="tl-dot"></i><button type="button" class="tl-go">Go</button></section>' +
        (l.length ? '' : '<p class="tl-how">Keep this open while you walk. The screen goes black and the pen keeps going. If the phone locks, that part is only dotted.</p>') +
        '<p class="tl-note" role="status">' + note + '</p>' +
        (l.length ? '<ul class="tl-wall">' + l.map(function (w) {
          var h = hourOf(w), when = (w.by ? w.by + ', ' : '') + (dateOf(w) || w.name || 'No date');
          return '<li><a href="' + opts.base + '/' + esc(w.id) + '"><span class="tl-tile" data-light="' + h + '">' + svg([w], { W: 200, H: 200, pad: [24, 24, 24, 24], pen: 1.15 }) + '</span><span class="tl-cap"><span>' + esc(when) + '</span><span>' + km(w.metres) + '</span></span></a></li>';
        }).join('') + '</ul>' : '') +
        '<label class="btn full tl-file"><span>Add a walk from Organic Maps</span><input type="file" class="tl-vh"></label>';
      note = '';
      hit(q('.tl-go'), 'click', function () { P.start(); drawing(); });
      hit(q('.tl-undo'), 'click', function (e) { P.change(e.target.getAttribute('data-id'), { deletedAt: null }).then(home, home); });
      hit(q('.tl-file input'), 'change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) take(f); });
    });
  }
  var WHY_NOT = { 'not-gpx': 'That file is not a GPX. In Organic Maps, export the track as GPX.', route: 'This file holds a planned route, not a walk that was recorded.', empty: 'There is no recorded walk in this file.' };
  function take(file) {
    file.text().then(function (t) { return P.add(P.readGpx(t, { name: file.name.replace(/\.[^.]*$/, ''), at: file.lastModified })); }).then(function (r) {
      if (r.added.length === 1) { root.location.hash = opts.base + '/' + r.added[0].id; return; }
      note = r.added.length ? r.added.length + ' walks added.' : 'You already have this walk.'; home();
    }).catch(function (e) { note = WHY_NOT[e && e.message] || 'The walk could not be kept: the phone’s storage may be full.'; home(); });
  }

  // The black screen: after 15 seconds without a touch, only the line. One tap brings the light back.
  // o: may() whether it can go dark now, draw(el), lit() after the light is back
  function night(o) {
    var dark = null, sleep = 0, alive = true;
    function lit() { if (dark) { dark.remove(); dark = null; if (o.lit) o.lit(); } clearTimeout(sleep); sleep = setTimeout(dim, 15000); }
    function dim() {
      if (!alive) return; if (!o.may()) { lit(); return; }
      dark = doc.createElement('button'); dark.type = 'button'; dark.className = 'tl-dark'; dark.setAttribute('aria-label', 'Light the screen'); dark.innerHTML = '<span></span>';
      dark.addEventListener('click', function (e) { e.preventDefault(); lit(); }); doc.body.appendChild(dark); o.draw(dark.firstChild);
    }
    function touch() { if (!dark) lit(); }
    doc.addEventListener('pointerdown', touch); doc.addEventListener('keydown', lit); lit();
    return { lit: lit, on: function () { return !!dark; }, draw: function () { if (dark) o.draw(dark.firstChild); },
      destroy: function () { alive = false; clearTimeout(sleep); doc.removeEventListener('pointerdown', touch); doc.removeEventListener('keydown', lit); if (dark) dark.remove(); dark = null; } };
  }

  var SAY = {
    finding: 'Looking for you. Stand under open sky for a moment.', denied: 'Location is off for this app. In the iPhone’s Settings: Privacy and Security, Location Services, Safari Websites, While Using the App.',
    none: 'This device cannot tell where it is.', paused: 'The app was closed, so the line stopped.', elsewhere: 'Another copy of the app is drawing this walk.', full: 'The phone’s storage is full. New points are not being kept.'
  };
  function drawing() {
    clear(); var mine = turn, black = null, asked = false, drawn = 0, later = 0;
    view.innerHTML = '<section class="tl-field tl-live" data-light="' + light() + '"><h1 class="tl-vh">Drawing your walk</h1><div class="tl-sheet"><i class="tl-dot"></i></div>' +
      '<p class="tl-sum"><b class="tl-km"></b> km<b class="tl-min"></b> min</p><p class="tl-say" role="status"></p><div class="tl-act"></div></section>';
    function acts(s) {
      var stuck = s.why === 'paused' || s.why === 'denied', key = asked ? 'ask' : stuck ? 'stuck' : 'go', el = q('.tl-act'); if (el.getAttribute('data-k') === key) return;
      el.setAttribute('data-k', key);
      el.innerHTML = asked ? '<button type="button" class="tl-end">Stop here</button><button type="button" class="tl-go">Keep walking</button>' // the second tap of a pocket lands on Keep walking
        : stuck ? '<button type="button" class="tl-end">Stop here</button><button type="button" class="tl-go">Carry on</button>' : '<button type="button" class="tl-stop">Stop</button>';
      var go = el.querySelector('.tl-go'), end = el.querySelector('.tl-end'), stop = el.querySelector('.tl-stop');
      if (go) go.addEventListener('click', function () { if (asked) { asked = false; acts(P.now()); } else P.start(); });
      if (end) end.addEventListener('click', finish);
      if (stop) stop.addEventListener('click', function () { asked = true; acts(P.now()); el.querySelector('.tl-go').focus(); });
    }
    function finish() {
      P.stop().then(function (w) { if (w) root.location.hash = opts.base + '/' + w.id; else { note = 'Under 20 metres, so there was no line to keep.'; home(); } },
        function () { note = 'The walk could not be closed: the phone’s storage may be full. It is kept, and closes when you open the app again.'; home(); });
    }
    function show(s) {
      if (mine !== turn) return;
      if (!s.on) { if (s.why === 'elsewhere' || s.why === 'none') { q('.tl-say').textContent = SAY[s.why]; q('.tl-act').innerHTML = ''; } return; }
      q('.tl-km').textContent = (s.metres / 1000).toFixed(2); q('.tl-min').textContent = Math.max(0, Math.floor((Date.now() - s.start) / 60000));
      var say = s.why === 'loose' ? 'The phone only knows within ' + s.acc + ' metres. No line until it is surer.' : SAY[s.why] || (s.awake === false ? 'This phone may lock by itself and stop the line. Settings, Display and Brightness, Auto-Lock.' : '');
      if (q('.tl-say').textContent !== say) q('.tl-say').textContent = say;
      acts(s);
      if (say && black && black.on() && s.why !== 'loose') black.lit(); // something to read: the light comes back
      clearTimeout(later); later = setTimeout(line, Math.max(0, drawn + 2000 - root.performance.now()));
    }
    function line() { // every two seconds at most, and only the drawing that can be seen
      var pts = P.now().pts; if (mine !== turn || !pts.length) return; drawn = root.performance.now();
      if (black && black.on()) black.draw(); else q('.tl-sheet').innerHTML = svg([{ pts: pts }], { W: 390, H: 420, pad: [30, 30, 30, 30], least: 160 });
    }
    black = night({ may: function () { var n = P.now(); return n.on && !n.why && !asked && n.awake !== false; }, lit: line,
      draw: function (el) { el.innerHTML = svg([{ pts: P.now().pts }], { W: 390, H: 700, pad: [90, 40, 90, 40], least: 160, pen: 0.8 }); } });
    offs.push(P.on(show), black.destroy, function () { clearTimeout(later); });
    var tick = setInterval(function () { show(P.now()); }, 20000); offs.push(function () { clearInterval(tick); });
    show(P.now());
  }

  function one(id) {
    clear(); var mine = turn;
    P.get(id).catch(function () { return null; }).then(function (w) {
      if (mine !== turn) return;
      if (!w) { view.innerHTML = (opts.back || '') + '<h1>This walk is not on this phone</h1>'; return; }
      return placeOf(w).then(function (place) { if (mine === turn) page(w, place); });
    });
  }
  function page(w, place) {
    var h = hourOf(w), title = place || dateOf(w, true) || w.name || 'A walk', cutOn = true, left = P.cut(w, P.ENDS), pic = null, mine = turn;
    var out = function () { return cutOn ? left : w; };
    view.innerHTML = '<section class="tl-field tl-one" data-light="' + h + '">' + (opts.back || '') + '<div class="tl-sheet"></div><h1>' + esc(title) + '</h1><p>' + esc(meta(w, h)) + '</p></section>' +
      '<button type="button" class="primary full tl-share">Share the picture</button><p class="tl-note" role="status"></p>' +
      '<label class="tl-row"><span>Leave out ' + P.ENDS + ' m around each end</span><input type="checkbox" switch checked class="tl-cut"></label>' +
      (w.author ? '' : '<label class="tl-row"><span>Only for me</span><input type="checkbox" switch class="tl-me"' + (w.onlyMe ? ' checked' : '') + '></label>') +
      '<div class="tl-files"><button type="button" data-f="svg">SVG</button><button type="button" data-f="gpx">GPX</button><button type="button" data-f="geojson">GeoJSON</button></div>' +
      '<button type="button" class="tl-del">Delete this walk</button>';
    function draw(first) {
      q('.tl-sheet').innerHTML = svg([w], { W: 390, H: 400, pad: [20, 30, 24, 30], say: 'Your walk as one line, ' + km(w.metres) + ', north up.', keep: cutOn ? P.kept(w, P.ENDS) : null });
      if (first && !calm()) reveal(q('.tl-sheet svg'));
      var none = cutOn && left.pts.length < 2, b = q('.tl-share'); b.disabled = none; view.querySelectorAll('[data-f]').forEach(function (x) { x.disabled = none; });
      q('.tl-note').textContent = none ? 'This walk never went further than ' + P.ENDS + ' m from its ends.' : '';
      pic = null; if (!none) picture(out(), title === place ? place : '', h).then(function (blob) { if (mine === turn) pic = blob; }, function () {});
    }
    draw(true);
    hit(q('.tl-cut'), 'change', function (e) { cutOn = e.target.checked; draw(); });
    hit(q('.tl-me'), 'change', function (e) { P.change(w.id, { onlyMe: e.target.checked }); });
    hit(q('.tl-share'), 'click', function () { if (pic) send(pic, 'line-' + (w.day || 'walk') + '.png'); else picture(out(), place, h).then(function (b) { send(b, 'line.png'); }); });
    view.querySelectorAll('[data-f]').forEach(function (b) {
      hit(b, 'click', function () {
        var f = b.getAttribute('data-f'), l = [out()], text = f === 'svg' ? svg(l, { W: 1000, H: 1000, pad: [60, 60, 60, 60], ink: '#121110', file: true }) : f === 'gpx' ? P.gpx(l) : JSON.stringify(P.geojson(l));
        send(new Blob([text], { type: { svg: 'image/svg+xml', gpx: 'application/gpx+xml', geojson: 'application/geo+json' }[f] }), 'line-' + (w.day || 'walk') + '.' + f);
      });
    });
    hit(q('.tl-del'), 'click', function () { P.change(w.id, { deletedAt: Date.now() }).then(function () { note = 'Walk deleted. <button type="button" class="tl-undo" data-id="' + esc(w.id) + '">Undo</button>'; root.location.hash = opts.base; }); });
  }
  // The line draws itself once, in the order it was walked.
  function reveal(el) {
    var parts = Array.prototype.slice.call(el.querySelectorAll('path:not([data-s])')), rest = el.querySelectorAll('circle, [data-s]'), len = parts.map(function (p) { return p.getTotalLength(); }), sum = len.reduce(function (a, b) { return a + b; }, 0), t0 = 0, mine = turn;
    if (parts.length < 2) return;
    [].concat(parts, Array.prototype.slice.call(rest)).forEach(function (p) { p.setAttribute('opacity', 0); });
    (function step(t) {
      if (mine !== turn || !el.isConnected) return; if (!t0) t0 = t || 0.1;
      var f = Math.min(1, (t - t0) / 1200), at = sum * (1 - Math.pow(1 - f, 2)), run = 0;
      for (var i = 0; i < parts.length && run <= at; i++) { parts[i].removeAttribute('opacity'); run += len[i]; }
      if (f < 1) requestAnimationFrame(step); else el.querySelectorAll('[opacity]').forEach(function (p) { p.removeAttribute('opacity'); });
    })(root.performance.now());
  }
  // The picture that leaves the phone: 4 by 5, 2160 x 2700, the line, the place, the day and the hour.
  function picture(w, place, h) {
    var S = 2, W = 1080, H = 1350, face = '"Plex Cond", "Arial Narrow", sans-serif', f = doc.fonts && doc.fonts.load ? Promise.all([doc.fonts.load('600 72px "Plex Cond"'), doc.fonts.load('500 40px "Plex Cond"')]).catch(function () {}) : Promise.resolve();
    return f.then(function () {
      var cv = doc.createElement('canvas'); cv.width = W * S; cv.height = H * S; var c = cv.getContext('2d'); c.scale(S, S);
      c.fillStyle = HOUR[h][0]; c.fillRect(0, 0, W, H);
      var base = H - 84, size = 76; c.fillStyle = HOUR[h][1]; c.textBaseline = 'alphabetic';
      c.font = '500 40px ' + face; c.fillText(meta(w, h), 80, base);
      if (place) { do { c.font = '600 ' + size + 'px ' + face; size -= 4; } while (c.measureText(place).width > W - 160 && size > 40); c.fillText(place, 80, base - 60); }
      paint(c, [w], { W: W, H: H, pad: [90, 90, 290, 90], ink: HOUR[h][1] });
      return new Promise(function (res, rej) { cv.toBlob(function (b) { if (b) res(b); else rej(new Error('picture')); }, 'image/png'); });
    });
  }
  function send(blob, name) {
    var file = root.File ? new File([blob], name, { type: blob.type }) : null, nav = root.navigator;
    if (file && nav.canShare && nav.canShare({ files: [file] })) { nav.share({ files: [file] }).catch(function (e) { if (!e || e.name !== 'AbortError') save(blob, name); }); return; }
    save(blob, name);
  }
  function save(blob, name) { var u = URL.createObjectURL(blob), a = doc.createElement('a'); a.href = u; a.download = name; doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 60000); }

  function mount(el, o) {
    view = el; opts = { back: o.back || '', base: o.base || '#/line', at: o.at || null };
    var s = P.now(); if (o.path) one(o.path); else if (s.on) drawing(); else home();
    return { destroy: function () { clear(); view = el; } };
  }
  root.PocketLine = { mount: mount, night: night, svg: svg, paint: paint, plan: plan, hourOf: hourOf, placeOf: placeOf, picture: picture, HOUR: HOUR };
})(window);
