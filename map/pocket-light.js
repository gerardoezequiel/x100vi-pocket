/* PocketLight: where the light is, at any time of a day. A panel over PocketMap, loaded when the sun is tapped.
 *   In the towns: every street that lies in line with the sun, in the golden ink. The sun shines straight down those.
 *   In the mountains: from when to when the ridges leave each place in the sun (light-toubkal.json: the skyline seen from it).
 * Everything is worked out on the phone from the map's own streets and PocketSun. Nothing is guessed: no wall heights, no weather.
 * The idea comes from the Essaouira lesson of the places lane: a town drawn with a ruler points at the sun twice a day.
 *   PocketLight.open(host) -> { ink(C), close() }    host: { map, stage, place(), spots(), skyline, still(), done() } */
(function (root) {
  'use strict';
  if (root.PocketLight) return;
  var Sun = root.PocketSun, SRC = 'pm-light', NEAR = 7, RUN = 30, GOLD = '#F5B335';
  var KINDS = ['minor_road', 'major_road', 'path', 'other'];
  var NAME = ['name:en', 'name:fr', 'name'];

  function el(tag, cls, kids) { var e = document.createElement(tag); if (cls) e.className = cls; (kids || []).forEach(function (k) { e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); }); return e; }
  function latin(s) { return s && !/[\u0590-\u08FF\u2D30-\u2D7F]/.test(s) ? s : ''; }
  function nameOf(p) { for (var i = 0; i < NAME.length; i++) { var n = latin(p[NAME[i]]); if (n) return n; } return ''; }
  function merc(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI; }
  function apart(a, b) { var d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); }

  // Straight runs of a line: [bearing 0 to 180, metres, [[lon, lat], ...]]. Bends under 6 degrees belong to the run.
  function runs(line, out, name, weight) {
    var kx = 111320 * Math.cos(line[0][1] * Math.PI / 180), run = null, i;
    for (i = 1; i < line.length; i++) {
      var a = line[i - 1], b = line[i], dx = b[0] - a[0], dy = merc(b[1]) - merc(a[1]), m = Math.hypot(dx * kx, (b[1] - a[1]) * 110540);
      if (m < 0.5) continue;
      var az = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 180;
      if (run && apart(az, run[0]) < 6) { run[1] += m; run[2].push(b); if (m > run[4]) { run[0] = az; run[4] = m; } }
      else { run = [az, m, [a, b], name, m, weight || 1]; out.push(run); }
    }
  }

  function open(host) {
    var map = host.map, C = host.ink, all = [], area = null, T = null, at = Date.now(), live = true, drawn = '', raf = 0, dead = false;
    var time = el('span', 'pm-lt-time'), word = el('span', 'pm-lt-word'), line = el('p', 'pm-lt-line'), now = el('button', 'pm-lt-now', ['Now']), rows = el('ul', 'pm-lt-rows'), peaks = [], where = '';
    var range = el('input', 'pm-lt-range'); range.type = 'range'; range.step = 5; range.setAttribute('aria-label', 'Time of day');
    var x = el('button', 'pm-close', []); x.type = 'button'; x.setAttribute('aria-label', 'Close the light'); x.appendChild(host.icon('close'));
    now.type = 'button';
    var panel = el('section', 'pm-lt', [el('div', 'pm-lt-head', [time, word, now]), range, line, rows, x]);
    panel.setAttribute('aria-label', 'Light');
    var disc = el('div', 'pm-lt-sun'); disc.setAttribute('aria-hidden', 'true');
    host.stage.appendChild(disc); host.stage.appendChild(panel);
    host.stage.classList.add('pm-lit');

    map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    var w = function (a, b, c) { return ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 15, b, 18, c]; }, round = { 'line-cap': 'butt', 'line-join': 'round' };
    var over = map.getLayer('pm-trail-case') ? 'pm-trail-case' : 'road-labels';
    map.addLayer({ id: 'pm-light-case', type: 'line', source: SRC, layout: round, paint: { 'line-color': C.day ? C.ink : C.paper, 'line-width': w(3.4, 8, 19) } }, over);
    map.addLayer({ id: 'pm-light', type: 'line', source: SRC, layout: round, paint: { 'line-color': GOLD, 'line-width': w(2, 5.4, 15) } }, over);

    // ---- the day: the one we are in, or tomorrow once the light is gone
    function begin() {
      var c = map.getCenter(), s = Date.now();
      area = [c.lat, c.lng];
      T = Sun.day(s, c.lat, c.lng);
      if (s > T.blueEnd) { T = Sun.day(s + 864e5, c.lat, c.lng); T.next = true; }
      range.min = Math.floor((T.blueStart + 6e5) / 3e5) * 5; range.max = Math.ceil((T.blueEnd - 6e5) / 3e5) * 5;
      var L = range.max - range.min, p = function (ms) { return ((ms / 6e4 - range.min) / L * 100).toFixed(1) + '%'; };
      [['--a', T.sunrise], ['--b', T.goldenEnd], ['--c', T.goldenStart], ['--d', T.sunset]].forEach(function (k) { range.style.setProperty(k[0], p(k[1])); });
      if (live) at = s < T.sunrise || T.next ? T.sunrise + 12e5 : Math.min(s, T.blueEnd);
      range.value = Math.round(at / 6e4);
    }
    function phase(ms) {
      if (ms < T.sunrise) return 'Dawn'; if (ms < T.goldenEnd) return 'Golden light'; if (ms < T.goldenStart) return 'Day'; if (ms < T.sunset) return 'Golden light'; return 'Blue hour';
    }

    // ---- the streets on the screen
    function read() {
      all = [];
      if (map.getZoom() < 13.2) return;
      map.querySourceFeatures('pocket', { sourceLayer: 'roads', filter: ['match', ['get', 'kind'], KINDS, true, false] }).forEach(function (f) {
        var g = f.geometry, n = nameOf(f.properties), k = f.properties.kind === 'major_road' ? 0.4 : 1;
        (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []).forEach(function (l) { runs(l, all, n, k); });
      });
    }
    function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    function say(s, hit) {
      if (host.place() === 'toubkal') return ridge();
      if (s.alt < -0.833) return at > T.noon ? 'The sun set at ' + Sun.clock(T.sunset) + '.' : 'Sunrise at ' + Sun.clock(T.sunrise) + '.';
      if (map.getZoom() < 13.2) return 'Move in closer to see the streets.';
      var by = {}, cx = host.stage.clientWidth / 2, cy = (host.stage.clientHeight - panel.offsetHeight) / 2 + 40;
      hit.forEach(function (r) {
        if (!r[3]) return;
        var p = map.project(r[2][r[2].length >> 1]), d = Math.hypot(p.x - cx, p.y - cy);
        if (p.x < 0 || p.y < 0 || p.x > cx * 2 || d > 420) return;
        by[r[3]] = (by[r[3]] || 0) + r[1] * r[5] / (1 + d / 90);
      });
      var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 2);
      return top.length ? 'The sun shines straight down ' + list(top) + '.' : hit.length ? 'The sun shines straight down the golden streets.' : 'No street here lies in line with the sun now.';
    }
    // The mountains: a place is in the sun when the sun stands above its skyline in that direction.
    function clears(h, step, p) {
      var i = p.az / step, a = Math.floor(i) % h.length, b = (a + 1) % h.length, k = i - Math.floor(i);
      return p.alt > -0.833 && p.alt > h[a] * (1 - k) + h[b] * k;
    }
    function hours() { // for each place, from when to when; once a day is enough
      rows.textContent = ''; peaks = [];
      var sky = host.skyline; if (!sky || host.place() !== 'toubkal') return;
      host.spots().forEach(function (p) {
        var h = sky.places[p.id]; if (!h) return;
        var on = null, off = null, t;
        for (t = T.blueStart; t < T.blueEnd; t += 3e5) if (clears(h, sky.step, Sun.pos(t, p.lat, p.lon))) { on = on || t; off = t; }
        var row = el('li', '', [el('span', '', [(sky.names[p.id] || p.name).replace(/^the /, 'The ')]), el('span', 'pm-lt-h', [on ? Sun.clock(Math.round(on / 3e5) * 3e5) + ' to ' + Sun.clock(Math.round(off / 3e5) * 3e5) : 'no sun'])]);
        rows.appendChild(row); peaks.push([row, h, sky.step, p]);
      });
    }
    function ridge() {
      if (!peaks.length) return 'Behind a ridge the sun comes later and goes earlier.';
      peaks.forEach(function (k) { k[0].classList.toggle('pm-lt-off', !clears(k[1], k[2], Sun.pos(at, k[3].lat, k[3].lon))); });
      return 'Hours of sun, once it clears the ridges';
    }
    function draw() {
      raf = 0; if (dead) return;
      var c = map.getCenter(), s = Sun.pos(at, c.lat, c.lng), up = s.alt > -0.833;
      var hit = up ? all.filter(function (r) { return r[1] > RUN && apart(r[0], s.az) < NEAR; }) : [];
      var key = Math.round(s.az * 2) + '/' + up + '/' + all.length + '/' + (all[0] ? all[0][2][0] : '');
      if (key !== drawn) { drawn = key; map.getSource(SRC).setData({ type: 'FeatureCollection', features: hit.length ? [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: hit.map(function (r) { return r[2]; }) } }] : [] }); }
      time.textContent = Sun.clock(at); word.textContent = phase(at) + (T.next ? ', tomorrow' : '');
      range.setAttribute('aria-valuetext', Sun.clock(at) + ', ' + phase(at));
      var t = say(s, hit); if (line.textContent !== t) line.textContent = t;
      host.stage.style.setProperty('--pm-low', panel.offsetHeight + 'px');
      now.hidden = live || !!T.next || Date.now() < T.blueStart;
      // the sun itself, on the edge of the map, where it stands
      var box = host.stage.getBoundingClientRect(), low = panel.offsetHeight, a = (s.az - map.getBearing()) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
      var cx = box.width / 2, cy = (box.height - low) / 2 + 40, rx = dx > 0 && dy > -0.2 ? cx - 90 : cx - 26, ry = (box.height - low) / 2 - 66, k = Math.min(Math.abs(dx) > 1e-6 ? rx / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-6 ? ry / Math.abs(dy) : 1e9);
      disc.style.transform = 'translate(' + (cx + dx * k).toFixed(1) + 'px,' + (cy + dy * k).toFixed(1) + 'px)';
      disc.classList.toggle('pm-lt-down', !up);
    }
    function soon() { if (!raf) raf = requestAnimationFrame(draw); }
    function moved(settled) { if (settled !== true) fresh = false; read(); var c = map.getCenter(); if (!area || Math.abs(c.lat - area[0]) + Math.abs(c.lng - area[1]) > 0.2) begin(); if (where !== host.place()) { where = host.place(); hours(); } soon(); }

    range.addEventListener('input', function () { live = false; at = +range.value * 6e4; soon(); });
    now.addEventListener('click', function () { live = true; begin(); soon(); });
    x.addEventListener('click', function () { api.close(); });
    var tick = setInterval(function () { if (live) { begin(); soon(); } }, 60000);
    map.on('moveend', moved); map.on('idle', idle); map.on('rotate', soon);
    var fresh = false; function idle() { if (!fresh) { fresh = true; moved(true); } } // the tiles of a new view arrive after the move

    var api = {
      ink: function (c) { C = c; if (map.getLayer('pm-light-case')) map.setPaintProperty('pm-light-case', 'line-color', C.day ? C.ink : C.paper); },
      close: function () {
        if (dead) return; dead = true; clearInterval(tick);
        map.off('moveend', moved); map.off('idle', idle); map.off('rotate', soon);
        ['pm-light', 'pm-light-case'].forEach(function (l) { if (map.getLayer(l)) map.removeLayer(l); });
        if (map.getSource(SRC)) map.removeSource(SRC);
        panel.remove(); disc.remove(); host.stage.classList.remove('pm-lit'); host.stage.style.removeProperty('--pm-low');
        host.done();
      },
      set: function (ms) { live = false; at = ms; range.value = Math.round(ms / 6e4); soon(); }, day: function () { return T; }, line: function () { return line.textContent; }
    };
    begin(); moved();
    return api;
  }
  root.PocketLight = { open: open, _: { runs: runs, apart: apart } };
})(window);
