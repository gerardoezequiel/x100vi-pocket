/* PocketKept: what you kept, on the map. Photos as small prints, sounds as contours you can hear, words as a slip of paper,
 * and the walk as one drawn line. For one person or two. A layer over PocketMap, loaded when it is needed.
 *   PocketKept.read()                     Promise {entries, me, people, marks}: the Journal, read only
 *   PocketKept.open(host) -> layer        layer.load(), day(k), days(), count, listen(on), close()
 *   PocketKept.draw(host, entries, {onPin, numbers, marks, people}) -> {remove(), light(id), update(entries)}
 * It never writes: entries come from PocketJournal.read() or, before that exists, from the Journal's own database opened to
 * read only. A phone that never opened the Journal gets an empty list and no database. Walks come from PocketTrace.lines(). */
(function (root) {
  'use strict';
  if (root.PocketKept) return;
  var DB = 'pocket-journal', NEAR = 50, GAP = 30;

  // ---------------------------------------------------------------- reading
  function open() { // a browser may forbid the very question: then nothing is kept, and the map goes on
    return new Promise(function (ok) { ok(reach()); }).catch(function () { return null; });
  }
  function reach() {
    if (!root.indexedDB) return Promise.resolve(null);
    var there = indexedDB.databases ? indexedDB.databases().then(function (l) { return l.some(function (d) { return d.name === DB; }); }, function () { return true; }) : Promise.resolve(true);
    return there.then(function (yes) {
      return !yes ? null : new Promise(function (ok) {
        var r = indexedDB.open(DB), fresh = false;
        r.onupgradeneeded = function () { fresh = true; r.transaction.abort(); }; // it was not there: leave no trace
        r.onsuccess = function () { var d = r.result; d.onversionchange = function () { d.close(); }; ok(d); };
        r.onerror = function (e) { if (fresh && e.preventDefault) e.preventDefault(); ok(null); };
        r.onblocked = function () { ok(null); };
      });
    });
  }
  function get(store, key) { // one short visit each time, so the Journal's own database is never held
    return open().then(function (d) {
      return !d ? null : new Promise(function (ok) {
        if (!d.objectStoreNames.contains(store)) { d.close(); ok(null); return; }
        var t = d.transaction(store, 'readonly'), q = key == null ? t.objectStore(store).getAll() : t.objectStore(store).get(key);
        t.oncomplete = function () { d.close(); ok(q.result || null); };
        t.onerror = t.onabort = function () { d.close(); ok(null); };
      });
    }).catch(function () { return null; });
  }
  function journal() { return root.PocketJournal && root.PocketJournal.read ? root.PocketJournal : null; }
  // Who kept what, by the Journal's own rules (isMine, others, marks and person in pocket-journal.js): no author, or an earlier id
  // of this phone's owner, means this phone; whoever set a name first keeps their mark; an author nobody here knows is "Someone", never you.
  function own(me, id) { return !id || !!me && (id === me.id || (me.also || []).indexOf(id) >= 0); }
  function mineFirst(me, x) { return own(me, x.author) ? Object.assign({}, x, { author: me ? me.id : '' }) : x; }
  function whose(d) {
    var me = d.me || null, used = {}, marks = {}, given = d.marks || {}, all = d.people || {};
    var people = Object.keys(all).map(function (k) { return all[k]; }).filter(function (p) { return p && !own(me, p.id); })
      .concat([me || { id: '', name: 'This phone', pick: 1, since: 9e15 }]).sort(function (a, b) { return (a.since || 0) - (b.since || 0) || (a.id < b.id ? -1 : 1); });
    people.forEach(function (p) { var k = p.pick === 2 ? 2 : 1; if (used[k]) k = used[3 - k] ? 3 : 3 - k; used[k] = 1; marks[p.id] = given[p.id] || k; });
    return { me: me, people: people, marks: marks, entries: (d.entries || []).filter(function (e) { return e && !e.deletedAt; })
      .map(function (e) { return mineFirst(me, e); }).sort(function (a, b) { return a.at - b.at; }) };
  }
  function read() {
    var J = journal();
    return (J ? J.read() : Promise.all([get('entries'), get('meta')]).then(function (r) {
      var m = {}; (r[1] || []).forEach(function (x) { m[x.k] = x.v; });
      return { entries: r[0], me: m.me, people: m.people };
    })).then(whose).catch(function () { return { entries: [], me: null, people: [], marks: {} }; });
  }
  function media(id, which) { var J = journal(); return J && J.media ? J.media(id, which) : get('media', id + ':' + which); }

  // ---------------------------------------------------------------- drawing
  function svg(tag, at) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; }
  // A sound drawn like the sea on a chart: contours rippling from a star, pushed out where it was loud. The 72 loudness values
  // are the recording's own. Construction: fuji-x100vi-42, DESIGN-SYSTEM.md 5; the star leans 59 degrees, like Altair.
  function contour(peaks, size, n) {
    var v = peaks && peaks.length ? peaks : null, N = v ? v.length : 72, c = size / 2, r0 = size * 0.13, len = size * 0.36, t = 59 * Math.PI / 180, max = v ? Math.max.apply(null, v) || 1 : 1;
    var s = []; for (var i = 0; i < N; i++) { var z = 0; [-2, -1, 0, 1, 2].forEach(function (k, j) { z += (v ? Math.max(0.12, v[(i + k + N) % N] / max) : 0.4) * [0.1, 0.2, 0.4, 0.2, 0.1][j]; }); s.push(z); }
    var box = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, 'aria-hidden': 'true', 'class': 'pk-sea' });
    for (var k = n; k > 0; k--) { // the widest first: it carries the paper the others are drawn on
      var q = k / n, m = Math.pow(q, 0.8), P = s.map(function (z, i) {
        var a = i / N * Math.PI * 2, r = r0 + len * q * (1 - m + m * (0.3 + z * 0.75)), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.78;
        return [c + x * Math.cos(t) - y * Math.sin(t), c + x * Math.sin(t) + y * Math.cos(t)];
      });
      var f = function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }, mid = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
      var d = 'M' + f(mid(P[N - 1], P[0])); P.forEach(function (p, i) { d += 'Q' + f(p) + ' ' + f(mid(p, P[(i + 1) % N])); });
      box.appendChild(svg('path', { d: d + 'Z', 'stroke-width': (Math.max(0.9, size / 46) * (1.35 - 0.7 * q)).toFixed(2) }));
    }
    box.appendChild(svg('ellipse', { cx: c, cy: c, rx: r0 * 0.62, ry: r0 * 0.484, transform: 'rotate(59 ' + c + ' ' + c + ')' }));
    return box;
  }
  var thumbs = {};
  function thumb(id) {
    if (!thumbs[id]) thumbs[id] = media(id, 'thumb').then(function (m) { return m ? createImageBitmap(new Blob([m.buf], { type: m.mime || 'image/jpeg' })) : null; }).catch(function () { return null; });
    return thumbs[id];
  }
  function fill(cv, bmp) { var c = cv.getContext('2d'), k = Math.max(cv.width / bmp.width, cv.height / bmp.height); c.drawImage(bmp, (cv.width - bmp.width * k) / 2, (cv.height - bmp.height * k) / 2, bmp.width * k, bmp.height * k); }
  function two(n) { return ('0' + n).slice(-2); }
  function clock(ms) { var d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function dayName(k) { var d = new Date(k + 'T12:00:00'); return isNaN(d) ? k : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }); }
  var KIND = { photo: 'Photo', sound: 'Sound', words: 'Words' };

  // ---------------------------------------------------------------- pins
  function draw(host, entries, o) {
    o = o || {};
    var map = host.map, h = host.h, marks = [], lit = null, sig = '', gone = false, list = [], people = {}, first = null, many = false;
    (o.people || []).forEach(function (p) { people[p.id] = p; });
    function who(e) { return own(o.me, e.author) ? first : e.author; }
    function set(all) {
      list = (all || []).filter(function (e) { return e.place && isFinite(e.place.lat) && isFinite(e.place.lon); });
      first = o.me ? o.me.id : ''; many = list.some(function (e) { return who(e) !== first; });
      sig = ''; lay();
    }
    function tag(e) { // whose it is: a square or a round corner, then the initial
      if (!many) return null;
      var p = people[who(e)] || (who(e) === first && o.me) || { name: '?' }, k = (o.marks || {})[p.id] || 3;
      return h('span', { class: 'pk-who pk-who-' + k, 'aria-hidden': 'true', text: (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase() });
    }
    function face(e, big) {
      if (e.kind === 'photo') { var cv = h('canvas', { width: '132', height: '132', class: 'pk-photo' }); thumb(e.id).then(function (b) { if (b) fill(cv, b); }); return cv; }
      if (e.kind === 'sound') return contour(e.media && e.media.peaks, big, big > 70 ? 6 : 4);
      return h('span', { class: 'pk-note', text: String(e.text || e.title || 'Words').replace(/\s+/g, ' ').trim().slice(0, 22) });
    }
    function lay() {
      if (gone || !map.getContainer) return;
      var far = map.getZoom() < 10.5 && !o.only, W = map.getContainer().clientWidth, H = map.getContainer().clientHeight, groups = [];
      var key = list.length + '/' + (o.only || '') + '/' + map.getZoom().toFixed(2) + '/' + map.getBearing().toFixed() + '/' + map.getCenter().toArray().map(function (x) { return x.toFixed(5); }).join();
      if (key === sig) return; sig = key;
      if (!far) list.forEach(function (e) {
        if (o.only && e.kind !== o.only) return;
        var p = map.project([e.place.lon, e.place.lat]);
        if (p.x < -70 || p.y < -70 || p.x > W + 70 || p.y > H + 70) return;
        for (var i = 0; i < groups.length; i++) if (Math.abs(groups[i].x - p.x) < NEAR && Math.abs(groups[i].y - p.y) < NEAR) { groups[i].items.push(e); return; }
        groups.push({ x: p.x, y: p.y, items: [e] });
      });
      marks.forEach(function (m) { m.remove(); }); marks = [];
      groups.forEach(function (g) {
        var photo = g.items.filter(function (e) { return e.kind === 'photo'; })[0], e = photo || g.items.filter(function (x) { return x.kind === 'sound'; })[0] || g.items[0], n = g.items.length;
        var size = e.kind === 'sound' ? Math.round(Math.max(56, Math.min(o.only ? 132 : 84, (o.only ? 72 : 52) + Math.sqrt(e.media && e.media.dur || 10) * (o.only ? 7 : 4)))) : 48;
        var label = n > 1 ? n + ' things kept here' : (KIND[e.kind] || 'Kept') + ', ' + clock(e.at) + (many ? ', ' + (people[who(e)] || { name: 'Someone' }).name : '') + (e.title ? ', ' + e.title : '');
        var no = o.numbers && n === 1 ? o.numbers[e.id] : null;
        var b = h('button', { type: 'button', class: 'pk pk-' + e.kind, 'aria-label': label, onclick: function (ev) { ev.stopPropagation(); if (o.onPin && n === 1) o.onPin(e, g.items); else if (o.onGroup) o.onGroup(g.items, [e.place.lon, e.place.lat]); else if (o.onPin) o.onPin(e, g.items); } },
          [face(e, size), n > 1 ? h('span', { class: 'pk-n pk-many', text: '\u00d7' + n }) : no != null ? h('span', { class: 'pk-n', text: String(no) }) : null, n === 1 ? tag(e) : null]);
        if (e.kind === 'sound') { b.style.width = b.style.height = size + 'px'; }
        g.items.forEach(function (x) { if (x.id === lit) b.classList.add('pk-lit'); });
        b.pkIds = g.items.map(function (x) { return x.id; });
        var box = h('div', { class: 'pm-held pk-held' }, [b]), mk = new root.maplibregl.Marker({ element: box, anchor: 'center' }).setLngLat([e.place.lon, e.place.lat]).addTo(map); // held(), as in pocket-map.js
        box.removeAttribute('role'); box.removeAttribute('aria-label'); mk.pkBtn = b; marks.push(mk);
        var w = (b.offsetWidth || size) / 2 + 3, t = (b.offsetHeight || size) / 2 + 3, own1 = n === 1 && many ? 6 : 0, num = n > 1 || no != null ? 6 : 0; // as drawn: a note is wider than a photo, and its badges stand out
        b.pkBox = [g.x - w - own1, g.y - t - num, g.x + w + num, g.y + t + own1];
      });
      if (host.laid) host.laid(marks.map(function (m) { return m.pkBtn.pkBox; }));
    }
    map.on('moveend', lay);
    set(entries);
    return {
      update: set, relay: function () { sig = ''; lay(); }, options: o,
      light: function (id) { lit = id; marks.forEach(function (m) { var b = m.pkBtn; b.classList.toggle('pk-lit', !!id && b.pkIds.indexOf(id) >= 0); }); },
      element: function (id) { return marks.map(function (m) { return m.pkBtn; }).filter(function (b) { return b.pkIds.indexOf(id) >= 0; })[0] || null; },
      remove: function () { gone = true; map.off('moveend', lay); marks.forEach(function (m) { m.remove(); }); marks = []; }
    };
  }

  // ---------------------------------------------------------------- the walk: one stroke, dots where the phone slept
  // Centripetal Catmull-Rom, from the owner's Derive (src/lib/trail-smooth.ts). For drawing only: distances keep the real points.
  function smooth(p) {
    if (p.length < 3) return p;
    var out = [p[0]], d = function (a, b) { return Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])) || 1e-5; };
    for (var i = 0; i < p.length - 1; i++) {
      var p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
      for (var k = 1; k <= 4; k++) {
        var t = t1 + (t2 - t1) * k / 4;
        out.push([0, 1].map(function (j) {
          var a1 = (t1 - t) / t1 * p0[j] + t / t1 * p1[j], a2 = (t2 - t) / (t2 - t1) * p1[j] + (t - t1) / (t2 - t1) * p2[j], a3 = (t3 - t) / (t3 - t2) * p2[j] + (t - t2) / (t3 - t2) * p3[j];
          var b1 = (t2 - t) / t2 * a1 + t / t2 * a2, b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
          return (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2;
        }));
      }
    }
    return out;
  }
  function metres(a, b) { return Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110540); }
  function walkData(walks) {
    var f = [], who = walks.length ? walks[0].author : null, both = walks.some(function (w) { return w.author !== who; });
    walks.forEach(function (w) {
      var o = both ? (w.author === who ? -3 : 3) : 0, last = null;
      (w.runs || []).forEach(function (r) {
        if (last && metres(last, r[0]) < 3000 && metres(last, r[0]) > 5) f.push({ type: 'Feature', properties: { o: o, s: 1 }, geometry: { type: 'LineString', coordinates: [last, r[0]] } });
        f.push({ type: 'Feature', properties: { o: o, s: 0 }, geometry: { type: 'LineString', coordinates: r.length < 4000 ? smooth(r) : r } });
        last = r[r.length - 1];
      });
    });
    return { type: 'FeatureCollection', features: f };
  }
  function lines(host, walks) {
    var map = host.map, C = host.ink(), id = 'pm-walk', w = ['interpolate', ['linear'], ['zoom'], 11, 2, 15, 4, 18, 6], round = { 'line-cap': 'round', 'line-join': 'round' };
    if (map.getSource(id)) { map.getSource(id).setData(walkData(walks)); return; }
    var over = map.getLayer('road-labels') ? 'road-labels' : undefined;
    map.addSource(id, { type: 'geojson', data: walkData(walks) });
    map.addLayer({ id: 'pm-walk-case', type: 'line', source: id, filter: ['==', ['get', 's'], 0], layout: round, paint: { 'line-color': C.paper, 'line-offset': ['get', 'o'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 5, 15, 8.5, 18, 12] } }, over);
    map.addLayer({ id: 'pm-walk', type: 'line', source: id, filter: ['==', ['get', 's'], 0], layout: round, paint: { 'line-color': C.mark, 'line-offset': ['get', 'o'], 'line-width': w } }, over);
    map.addLayer({ id: 'pm-walk-sleep', type: 'line', source: id, filter: ['==', ['get', 's'], 1], layout: round, paint: { 'line-color': C.mark, 'line-offset': ['get', 'o'], 'line-width': 3, 'line-dasharray': [0.1, 2.4] } }, over);
  }
  function unline(map) { ['pm-walk', 'pm-walk-case', 'pm-walk-sleep'].forEach(function (l) { if (map.getLayer(l)) map.removeLayer(l); }); if (map.getSource('pm-walk')) map.removeSource('pm-walk'); }

  // ---------------------------------------------------------------- hearing
  var ear = { ctx: null, src: null, raf: 0, id: null };
  function hush() { cancelAnimationFrame(ear.raf); if (ear.src) { try { ear.src.onended = null; ear.src.stop(); } catch (e) { /* over */ } } ear.src = null; ear.id = null; }
  function hear(e, onLevel, onEnd) {
    hush(); ear.id = e.id;
    var A = root.AudioContext || root.webkitAudioContext;
    try { ear.ctx = ear.ctx && ear.ctx.state !== 'closed' ? ear.ctx : new A(); if (ear.ctx.resume) ear.ctx.resume(); } catch (x) { return Promise.reject(x); }
    return media(e.id, 'main').then(function (m) {
      if (!m) throw new Error('This sound is missing.');
      return new Promise(function (ok, no) { var p = ear.ctx.decodeAudioData(m.buf.slice(0), ok, function () { no(new Error('This phone cannot play this sound.')); }); if (p && p.catch) p.catch(function () {}); });
    }).then(function (ab) {
      if (ear.id !== e.id) return;
      var s = ear.ctx.createBufferSource(), t0 = ear.ctx.currentTime, P = e.media && e.media.peaks || [], max = Math.max.apply(null, P.concat([0.001]));
      s.buffer = ab; s.connect(ear.ctx.destination); s.onended = function () { hush(); onLevel(0, 1); onEnd(); }; s.start(0); ear.src = s;
      (function tick() { if (ear.src !== s) return; var k = Math.min(1, (ear.ctx.currentTime - t0) / ab.duration); onLevel(P.length ? P[Math.min(P.length - 1, Math.floor(k * P.length))] / max : 0, k); ear.raf = requestAnimationFrame(tick); })();
    });
  }

  // ---------------------------------------------------------------- the layer on the main map
  function layer(host) {
    var h = host.h, map = host.map, D = { entries: [], people: [], marks: {} }, walks = [], pins = null, day = null, panel = null, queue = null, shown = true;
    function mine() { return D.entries.filter(function (e) { return e.place && (!day || e.day === day); }); }
    function dayOf(ms) { var d = new Date(ms); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
    function render() {
      if (!pins) pins = draw(host, [], { me: D.me, people: D.people, marks: D.marks, onGroup: tapped, onPin: function (e, all) { tapped(all, [e.place.lon, e.place.lat]); } });
      pins.update(shown ? mine() : []);
      var w = shown ? walks.filter(function (x) { return !day || dayOf(x.start) === day; }) : [];
      if (w.length || map.getSource('pm-walk')) lines(host, w);
      if (host.changed) host.changed();
    }
    function load() {
      return Promise.all([read(), root.PocketTrace && root.PocketTrace.lines ? root.PocketTrace.lines({}).catch(function () { return []; }) : []]).then(function (r) {
        if (host.dead()) return api;
        D = r[0]; walks = (r[1] || []).map(function (w) { return mineFirst(D.me, w); }); api.count = D.entries.filter(function (e) { return e.place; }).length; api.sounds = D.entries.filter(function (e) { return e.place && e.kind === 'sound'; }).length; api.walks = walks.length;
        if (pins) { pins.remove(); pins = null; }
        render(); return api;
      });
    }
    function days() { var s = {}; D.entries.forEach(function (e) { if (e.place && e.day) s[e.day] = 1; }); walks.forEach(function (w) { s[dayOf(w.start)] = 1; }); return Object.keys(s).sort().map(function (k) { return { id: k, name: dayName(k) }; }); }
    function name(e) { var p = e.place || {}, t = clock(e.at) + (day ? '' : ', ' + dayName(e.day)), n = p.label || ''; return n ? t + ', ' + n : t; }
    function person(e) { // a name only where somebody else is on the map too
      if (D.entries.every(function (x) { return own(D.me, x.author); })) return '';
      return (D.people.filter(function (x) { return x.id === e.author; })[0] || { name: 'Someone' }).name;
    }

    // ---- one tap: a strip of what is there, one page each, or closer if it is spread out
    function tapped(items, at) {
      var b = items.reduce(function (a, e) { return [Math.min(a[0], e.place.lon), Math.min(a[1], e.place.lat), Math.max(a[2], e.place.lon), Math.max(a[3], e.place.lat)]; }, [180, 90, -180, -90]);
      if (items.length > 1 && map.getZoom() < 17.5 && metres([b[0], b[1]], [b[2], b[3]]) > 40) { map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 180, bottom: 120, left: 60, right: 90 }, maxZoom: 18, bearing: map.getBearing(), duration: host.still() ? 0 : 700 }); return; }
      if (panel) { play(items.filter(function (e) { return e.kind === 'sound'; })[0]); return; }
      hush();
      host.sheet([h('h2', { class: 'pm-vh', text: items.length > 1 ? items.length + ' things kept here' : KIND[items[0].kind] }), h('div', { class: 'pk-strip', tabindex: items.length > 1 ? '0' : null }, items.map(page))], 'What you kept here', at, hush);
    }
    function page(e) {
      var body;
      if (e.kind === 'photo') {
        body = h('canvas', { class: 'pk-big', width: '1', height: '1', role: 'img', 'aria-label': 'Photo, ' + clock(e.at) });
        var paint = function (b, final) { if (!b) return; var k = Math.min(1, 1080 / b.width); body.width = Math.round(b.width * k); body.height = Math.round(b.height * k); body.getContext('2d').drawImage(b, 0, 0, body.width, body.height); if (final && b.close) b.close(); };
        thumb(e.id).then(function (b) { paint(b); return media(e.id, 'main'); }).then(function (m) { return m ? createImageBitmap(new Blob([m.buf], { type: m.mime || 'image/jpeg' })) : null; }).then(function (b) { paint(b, true); }).catch(function () { /* the small one stays */ });
      } else if (e.kind === 'sound') {
        var ring = contour(e.media && e.media.peaks, 200, 7), word = h('span', { class: 'pk-play', text: 'Listen' });
        body = h('button', { type: 'button', class: 'pk-hear', 'aria-label': 'Listen', onclick: function () {
          if (ear.id === e.id) { hush(); word.textContent = 'Listen'; ring.style.transform = ''; return; }
          word.textContent = 'Stop';
          hear(e, function (v) { if (!host.still()) ring.style.transform = 'scale(' + (1 + v * 0.14).toFixed(3) + ')'; }, function () { word.textContent = 'Listen'; ring.style.transform = ''; }).catch(function (x) { word.textContent = 'Listen'; host.toast(x.message || 'This sound does not play here.'); });
        } }, [ring, word]);
      } else body = h('p', { class: 'pk-text', text: e.text || e.title || '' });
      var by = person(e);
      return h('div', { class: 'pk-page' }, [body, e.kind !== 'words' && (e.title || e.text) ? h('p', { class: 'pk-say', text: e.title || e.text }) : null,
        h('a', { class: 'pk-foot', href: '#/journal/e/' + e.id }, [h('span', { text: name(e) + (by ? ', ' + by : '') }), host.icon('next')])]);
    }

    // ---- the sound map: only sounds, larger, and one button that plays the walk
    function listen(on) {
      if (!on) { if (!panel) return; hush(); queue = null; panel.remove(); panel = null; host.stage.classList.remove('pm-lit', 'pm-hearing'); host.stage.style.removeProperty('--pm-low'); pins.options.only = null; pins.light(null); pins.relay(); host.done(); return; }
      if (panel) return;
      where = host.near ? host.near() : null;
      var word = h('span', { class: 'pm-lt-word' }), line = h('p', { class: 'pm-lt-line' }), all = h('button', { type: 'button', class: 'pm-btn', onclick: function () { if (queue || ear.id) { stop(); return; } queue = sounds().slice(); next(); } }, ['Play them all']);
      panel = h('section', { class: 'pm-lt pk-panel', 'aria-label': 'The sounds' }, [h('div', { class: 'pm-lt-head' }, [word]), line, all, h('button', { type: 'button', class: 'pm-close', 'aria-label': 'Close the sounds', onclick: function () { listen(false); } }, [host.icon('close')])]);
      panel.pk = { word: word, line: line, all: all };
      host.stage.appendChild(panel); host.stage.classList.add('pm-lit', 'pm-hearing');
      pins.options.only = 'sound'; pins.relay(); rest();
      host.stage.style.setProperty('--pm-low', panel.offsetHeight + 'px');
      var s = sounds();
      if (s.length) { var b = s.reduce(function (a, e) { return [Math.min(a[0], e.place.lon), Math.min(a[1], e.place.lat), Math.max(a[2], e.place.lon), Math.max(a[3], e.place.lat)]; }, [180, 90, -180, -90]); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 190, bottom: panel.offsetHeight + 60, left: 70, right: 100 }, maxZoom: 16.5, bearing: map.getBearing(), duration: host.still() ? 0 : 900 }); }
    }
    var where = null; // the sounds of the place on the screen; all of them when it has none
    function sounds() { var s = mine().filter(function (e) { return e.kind === 'sound'; }), near = where ? s.filter(where) : s; return near.length ? near : s; }
    function rest() {
      var n = sounds().length, p = panel.pk;
      p.word.textContent = n ? n + (n === 1 ? ' sound' : ' sounds') : 'No sounds on the map yet';
      p.line.textContent = n ? '' : 'Record one where you stand: the shape it makes will be drawn here.';
      p.all.textContent = n ? 'Play them all' : 'Record a sound';
      if (!n) p.all.onclick = function (ev) { ev.stopImmediatePropagation(); location.hash = '#/journal/new/sound'; };
    }
    function stop() { hush(); queue = null; pins.light(null); lift(null, 0); if (panel) rest(); }
    function lift(id, v) { var b = id && pins.element(id), g = b && b.querySelector('.pk-sea'); if (g && !host.still()) g.style.transform = v ? 'scale(' + (1 + v * 0.22).toFixed(3) + ')' : ''; }
    function next() { var e = queue && queue.shift(); if (!e) { stop(); return; } play(e, true); }
    function play(e, chain) {
      if (!e || !panel) return;
      if (!chain) { queue = null; if (ear.id === e.id) { stop(); return; } }
      panel.pk.word.textContent = clock(e.at); panel.pk.line.textContent = [(e.place && e.place.label) || '', person(e), e.title || ''].filter(Boolean).join('. ') || dayName(e.day); panel.pk.all.textContent = 'Stop';
      var p = map.project([e.place.lon, e.place.lat]), H = map.getContainer().clientHeight - panel.offsetHeight;
      var go = function () { pins.light(e.id); };
      if (p.x < 40 || p.y < 150 || p.x > map.getContainer().clientWidth - 90 || p.y > H - 40) { map.easeTo({ center: [e.place.lon, e.place.lat], zoom: Math.max(map.getZoom(), 14.5), offset: [0, -panel.offsetHeight / 2], duration: host.still() ? 0 : 900 }); map.once('moveend', go); } else go();
      hear(e, function (v) { lift(e.id, v); }, function () { lift(e.id, 0); if (queue) next(); else stop(); }).catch(function (x) { host.toast(x.message || 'This sound does not play here.'); if (queue) next(); else stop(); });
    }

    var api = {
      count: 0, sounds: 0, walks: 0, load: load, days: days, day: function (k) { if (k !== undefined) { day = k; if (panel) stop(); render(); } return day; },
      show: function (v) { shown = !!v; render(); }, listen: listen, listening: function () { return !!panel; },
      ink: function (C) { if (map.getLayer('pm-walk')) { map.setPaintProperty('pm-walk', 'line-color', C.mark); map.setPaintProperty('pm-walk-sleep', 'line-color', C.mark); map.setPaintProperty('pm-walk-case', 'line-color', C.paper); } },
      close: function () { listen(false); hush(); if (pins) pins.remove(); unline(map); }
    };
    return api;
  }
  root.PocketKept = { read: read, open: layer, draw: draw, lines: lines, contour: contour, _: { smooth: smooth, walkData: walkData } };
})(window);
