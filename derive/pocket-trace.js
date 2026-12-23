/* PocketTrace: the walk as a line. Records while the app is open, keeps every point at once, reads and writes GPX.
 * No network, no dependencies. Nothing here draws: see pocket-line.js for the screen.
 * The rules for stale fixes, gaps and simplifying come from the owner's own Derive project
 * (useGeolocation.ts, recorded-trail.ts, exif-import.ts).
 *
 *   start(), stop(), now(), on(fn)               the recorder. start() also carries on a paused walk; on() returns a function that stops listening
 *   list(), get(id), change(id, {name, onlyMe, deletedAt})
 *   placeAt(ms)                                  where you were, or null when the phone did not know
 *   lines({day} | {from, to})                    [{id, author, start, end, metres, runs: [[[lon, lat], ...], ...]}]
 *   pack({since} | {days}, whole), unpack(list, {author, name})   for Share my day and for backups
 *   readGpx(text, {name, at}), add(walks)        Organic Maps and other apps
 *   gpx(walks), geojson(walks), cut(walk, 200)
 *
 * A point is [time, until, lat, lon, accuracy, altitude or null, 1 if the line breaks before it, 2 if a part was left out before it].
 * "until" is how long you stayed there: standing still is kept as a pause, not as a gap.
 * Storage: IndexedDB 'pocket-trace' version 1 (stores walks and fixes), localStorage 'line:on'. Nothing else. */
(function (root) {
  'use strict';
  if (root.PocketTrace) return;
  var T = 0, U = 1, LAT = 2, LON = 3, ACC = 4, ELE = 5, BRK = 6;
  var GAP = 30000;        // no word from the phone for this long: the line breaks (Derive, recorded-trail.ts)
  var STALE = 15000;      // a fix older than this is from before, not from here (Derive, useGeolocation.ts)
  var LOOSE = 50;         // metres of doubt above which a fix draws nothing
  var FAST = 7;           // metres a second: a car, or a jump of the GPS, not a walk
  var FAR = 3000, LATE = 3 * 3600e3; // this far or this long after the last point, it is another walk
  var SHORT = 20;         // a line under 20 m is a phone waking up, not a walk
  var ENDS = 200;         // metres left out at each end of anything that leaves the phone
  var KEEP_DELETED = 30 * 86400e3;

  // ---------------------------------------------------------------- pure parts
  function metres(aLat, aLon, bLat, bLon) {
    var y = (bLat - aLat) * 111320, x = (bLon - aLon) * 111320 * Math.cos((aLat + bLat) * Math.PI / 360);
    return Math.sqrt(x * x + y * y);
  }
  function apart(a, b) { return metres(a[LAT], a[LON], b[LAT], b[LON]); }
  function two(n) { return ('0' + n).slice(-2); }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // The stretches where the phone knew the way. Between two of them it did not, and nothing is claimed.
  function runs(w) {
    var out = [], run = null, gap = w.gap || GAP;
    (w.pts || []).forEach(function (p, i, all) {
      if (run && (p[BRK] || (w.timed !== false && p[T] - all[i - 1][U] > gap))) run = null;
      if (!run) { run = []; out.push(run); }
      run.push(p);
    });
    return out;
  }
  function length(w) { return runs(w).reduce(function (s, r) { for (var i = 1; i < r.length; i++) s += apart(r[i - 1], r[i]); return s; }, 0); }

  // Leave out every point within m metres of where it started or ended, wherever it comes in the walk: often where you sleep, and
  // you may pass there halfway. The next point kept is marked 2: nothing joins it to the one before, not even dots. A long step between
  // two points that passes there is broken in the same way.
  function kept(w, m) { var p = w.pts, a = p[0], b = p[p.length - 1]; return p.map(function (x) { return apart(a, x) > m && apart(b, x) > m; }); }
  function passes(c, a, b, m) { // does the straight step from a to b come within m metres of c?
    var k = Math.cos(c[LAT] * Math.PI / 180) * 111320, ax = (a[LON] - c[LON]) * k, ay = (a[LAT] - c[LAT]) * 111320, dx = (b[LON] - a[LON]) * k, dy = (b[LAT] - a[LAT]) * 111320, L = dx * dx + dy * dy;
    var u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, x = ax + u * dx, y = ay + u * dy;
    return x * x + y * y <= m * m;
  }
  function cut(w, m) {
    var p = w.pts, on = kept(w, m), out = [], hole = false, last = null;
    p.forEach(function (x, i) {
      if (!on[i]) { hole = true; return; }
      if (last && (hole || passes(p[0], last, x, m) || passes(p[p.length - 1], last, x, m))) { x = x.slice(); x[BRK] = 2; }
      hole = false; last = x; out.push(x);
    });
    return seal(Object.assign({}, w, { pts: out.length > 1 ? out : [], cut: m, name: '' })); // a name can give the hotel away too
  }
  function seal(w) { // the figures that follow from the points
    var p = w.pts;
    if (p.length && w.timed !== false) { w.start = p[0][T]; w.end = p[p.length - 1][U]; }
    w.metres = Math.round(length(w));
    return w;
  }

  // Where you were at a moment, from one walk. Between two points: on the way. In a gap: only within a minute of a point.
  function within(w, ms) {
    var p = w.pts, lo = 0, hi = p.length - 1, gap = w.gap || GAP;
    if (w.timed === false || !p.length || ms < p[0][T] || ms > p[hi][U]) return null;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (p[mid][T] <= ms) lo = mid; else hi = mid - 1; }
    var a = p[lo], b = p[lo + 1], at = function (q) { return { lat: q[LAT], lon: q[LON], acc: q[ACC], src: 'line' }; };
    if (ms <= a[U] || !b) return at(a);
    if (!b[BRK] && b[T] - a[U] <= gap) {
      var f = (ms - a[U]) / (b[T] - a[U]);
      return { lat: +(a[LAT] + (b[LAT] - a[LAT]) * f).toFixed(6), lon: +(a[LON] + (b[LON] - a[LON]) * f).toFixed(6), acc: Math.max(a[ACC], b[ACC]), src: 'line' };
    }
    if (ms - a[U] <= 60000 && ms - a[U] <= b[T] - ms) return at(a);
    return b[T] - ms <= 60000 ? at(b) : null;
  }

  // One fix from the phone against the line so far. Returns what to do with it; `s` is the recorder's memory.
  // 'point' add it, 'stay' you have not moved, 'better' it corrects the first point, 'new' another walk begins, or null.
  function judge(s, f, clock) {
    var last = s.pts[s.pts.length - 1], raw = s.raw;
    if (!isFinite(f.lat) || !isFinite(f.lon) || Math.abs(f.lat) > 90 || Math.abs(f.lon) > 180 || (!f.lat && !f.lon)) return null;
    if (raw && f.t <= raw.t) return null;           // out of order
    if (clock - f.t > STALE) return null;           // an old answer
    if (!(f.acc <= LOOSE)) return null;
    s.raw = f;
    if (raw && f.t - raw.t < GAP && metres(raw.lat, raw.lon, f.lat, f.lon) / ((f.t - raw.t) / 1000) > FAST) { s.jumped = true; return null; }
    if (!last) return 'point';
    var d = metres(last[LAT], last[LON], f.lat, f.lon), quiet = f.t - last[U];
    if (d > FAR || quiet > LATE) return 'new';
    if (s.pts.length === 1 && last[U] - last[T] < GAP && f.acc < last[ACC] * 0.6) return 'better'; // the first fix is often the worst
    if (quiet > GAP) return 'point';                // the phone slept: a new stretch, even on the same spot
    // The GPS wanders while you stand. After 20 seconds in one spot it takes a clearer step to count as leaving.
    var rests = last[U] - last[T] > 20000;
    if (d < (rests ? Math.min(25, Math.max(12, f.acc)) : Math.min(20, Math.max(5, f.acc * 0.5)))) return 'stay';
    s.brk = (d - 25) / Math.max(1, quiet / 1000) > FAST ? 1 : 0; // after a ride or a jump the line does not join up
    return 'point';
  }
  function pointOf(f, brk) { return [f.t, f.t, +f.lat.toFixed(6), +f.lon.toFixed(6), Math.round(f.acc), f.ele == null || !isFinite(f.ele) ? null : Math.round(f.ele), brk ? 1 : 0]; }

  // ---------------------------------------------------------------- GPX
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function kids(el, name) { return Array.prototype.slice.call(el.getElementsByTagNameNS('*', name)); }
  function word(el, name) { var k = Array.prototype.filter.call(el.children, function (c) { return c.localName === name; })[0]; return k ? k.textContent.trim() : ''; }
  function readGpx(text, o) {
    o = o || {};
    var doc = new root.DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length || !doc.documentElement || doc.documentElement.localName !== 'gpx') throw new Error('not-gpx');
    var tracks = kids(doc, 'trk'), out = [];
    tracks.forEach(function (trk) {
      var pts = [], timed = true;
      kids(trk, 'trkseg').forEach(function (seg) {
        var first = true;
        kids(seg, 'trkpt').forEach(function (n) {
          var lat = parseFloat(n.getAttribute('lat')), lon = parseFloat(n.getAttribute('lon')), t = Date.parse(word(n, 'time')), ele = parseFloat(word(n, 'ele'));
          if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
          if (!isFinite(t)) timed = false;
          pts.push([t, t, +lat.toFixed(6), +lon.toFixed(6), 10, isFinite(ele) ? Math.round(ele) : null, first && pts.length ? 1 : 0]);
          first = false;
        });
      });
      var w = fromPoints(pts, timed, { name: word(trk, 'name') || o.name || '', at: o.at });
      if (w) out.push(w);
    });
    if (!out.length) throw new Error(tracks.length ? 'empty' : kids(doc, 'rtept').length ? 'route' : 'empty');
    return out;
  }
  function fromPoints(pts, timed, o) {
    if (pts.length < 2) return null;
    var gap = GAP;
    if (timed) {
      pts = pts.reduce(function (keep, p) { if (!keep.length || p[T] >= keep[keep.length - 1][T]) keep.push(p); return keep; }, []);
      if (pts.length < 2) return null;
      var steps = pts.slice(1).map(function (p, i) { return p[T] - pts[i][T]; }).sort(function (a, b) { return a - b; });
      gap = Math.min(180000, Math.max(GAP, 4 * steps[steps.length >> 1])); // an app that saves battery writes a point a minute: that is not a gap
      // Those apps write nothing while you stand still. The same spot before and after is a pause.
      pts = pts.reduce(function (keep, p) {
        var a = keep[keep.length - 1];
        if (a && !p[BRK] && apart(a, p) < 3) { a[U] = p[T]; return keep; }
        if (a && !p[BRK] && p[T] - a[U] > GAP && apart(a, p) < 25) a[U] = p[T] - 1000;
        keep.push(p); return keep;
      }, []);
    } else pts.forEach(function (p) { p[T] = p[U] = 0; });
    var w = { v: 1, src: 'gpx', name: String(o.name || '').slice(0, 120), timed: timed, gap: gap, pts: pts, start: o.at || null, end: o.at || null };
    seal(w);
    if (w.metres < SHORT) return null;
    w.id = 'g' + hash(pts.map(function (p) { return p.slice(0, 4).join(); }).join(';')) + pts.length.toString(36); // the same file twice is the same walk
    w.day = w.start ? dayKey(w.start) : null;
    return w;
  }
  function xml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; }); }
  function iso(ms) { return new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z'); }
  function gpx(list) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Altair" xmlns="http://www.topografix.com/GPX/1/1">\n' + list.map(function (w) {
      return '<trk>' + (w.name ? '<name>' + xml(w.name) + '</name>' : '') + '\n' + runs(w).map(function (r) {
        return '<trkseg>\n' + r.map(function (p) {
          var one = function (t) { return '<trkpt lat="' + p[LAT] + '" lon="' + p[LON] + '">' + (p[ELE] == null ? '' : '<ele>' + p[ELE] + '</ele>') + (w.timed === false ? '' : '<time>' + iso(t) + '</time>') + '</trkpt>\n'; };
          return one(p[T]) + (p[U] - p[T] >= 1000 ? one(p[U]) : ''); // a pause is the same point twice
        }).join('') + '</trkseg>';
      }).join('\n') + '\n</trk>';
    }).join('\n') + '\n</gpx>\n';
  }
  function geojson(list) {
    return { type: 'FeatureCollection', features: list.map(function (w) {
      var rs = runs(w).filter(function (r) { return r.length > 1; });
      return { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: rs.map(function (r) { return r.map(function (p) { return [p[LON], p[LAT]]; }); }) },
        properties: { name: w.name || null, metres: w.metres, start: w.timed === false ? null : iso(w.start), end: w.timed === false ? null : iso(w.end),
          times: w.timed === false ? null : rs.map(function (r) { return r.map(function (p) { return iso(p[T]); }); }),
          pauses: w.timed === false ? null : rs.map(function (r) { return r.map(function (p) { return Math.round((p[U] - p[T]) / 1000); }); }) } };
    }) };
  }

  // ---------------------------------------------------------------- storage
  var dbp = null, cache = null, BOTH = ['walks', 'fixes'];
  function open() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      if (!root.indexedDB) { rej(new Error('no storage')); return; }
      var r = root.indexedDB.open('pocket-trace', 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('walks')) d.createObjectStore('walks', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('fixes')) d.createObjectStore('fixes', { keyPath: ['w', 'i'] });
      };
      r.onsuccess = function () { var d = r.result; d.onversionchange = d.onclose = function () { try { d.close(); } catch (e) { /* closed */ } dbp = null; }; res(d); };
      r.onerror = function () { rej(r.error); }; r.onblocked = function () { rej(new Error('blocked')); };
    }).catch(function (e) { dbp = null; throw e; });
    return dbp;
  }
  function tx(mode, fn, stores, again) {
    return open().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(stores || BOTH, mode), box = {}, out = fn.apply(null, (stores || BOTH).map(function (n) { return t.objectStore(n); }).concat(box));
        t.oncomplete = function () { if (mode === 'readwrite' && !stores) cache = null; res('value' in box ? box.value : out && 'result' in out ? out.result : undefined); };
        t.onerror = t.onabort = function () { rej(t.error || new Error('not saved')); };
      });
    }).catch(function (e) { if (again || (e && e.name === 'QuotaExceededError')) throw e; dbp = null; return tx(mode, fn, stores, true); }); // iOS drops the connection in the background
  }
  function rowsOf(id) { return root.IDBKeyRange.bound([id, 0], [id, 1e9]); }
  function flag(id) { try { if (id === undefined) return root.localStorage.getItem('line:on'); if (id) root.localStorage.setItem('line:on', id); else root.localStorage.removeItem('line:on'); } catch (e) { /* blocked */ } return null; }

  // Turn the separate points of a finished walk into one record, all in one step, so that two calls cannot undo each other.
  // A walk still open has no pts. Resolves with the walk, or null when there was too little to keep.
  function fold(id) {
    return tx('readwrite', function (ws, fx, box) {
      box.value = null;
      ws.get(id).onsuccess = function (e) {
        var w = e.target.result; if (!w) return;
        if (w.pts) { box.value = w; return; }
        fx.getAll(rowsOf(id)).onsuccess = function (e2) {
          w.pts = e2.target.result.map(function (r) { return r.p; }); w.updatedAt = Date.now(); seal(w);
          if (w.pts.length > 1 && w.metres >= SHORT) { w.day = dayKey(w.start); ws.put(w); box.value = w; } else ws.delete(id);
          fx.delete(rowsOf(id));
        };
      };
    });
  }
  function all() { // every finished walk, newest first; a walk left open by a crash is closed here
    if (cache) return cache;
    var read = function () { return tx('readonly', function (ws) { return ws.getAll(); }); };
    var p = read().then(function (l) {
      var left = l.filter(function (w) { return !w.pts && w.id !== live.id && w.id !== flag(); });
      return left.length ? Promise.all(left.map(function (w) { return fold(w.id); })).then(read) : l;
    }).then(function (l) { cache = p; return l.filter(function (w) { return w.pts; }).sort(function (a, b) { return (b.start || 0) - (a.start || 0); }); });
    return p;
  }
  function list() {
    return all().then(function (l) {
      var old = l.filter(function (w) { return w.deletedAt && Date.now() - w.deletedAt > KEEP_DELETED; });
      if (old.length) tx('readwrite', function (ws) { old.forEach(function (w) { ws.delete(w.id); }); }).catch(function () {});
      return l.filter(function (w) { return !w.deletedAt; });
    });
  }
  function get(id) { return tx('readonly', function (w) { return w.get(id); }).then(function (w) { return w && !w.deletedAt && w.pts ? w : null; }); }
  function change(id, set) {
    return tx('readonly', function (w) { return w.get(id); }).then(function (w) {
      if (!w) return null;
      ['name', 'onlyMe', 'deletedAt'].forEach(function (k) { if (k in set) w[k] = set[k]; });
      w.updatedAt = Date.now();
      return tx('readwrite', function (ws) { ws.put(w); }).then(function () { return w; });
    });
  }
  function add(walks) {
    return all().then(function (have) {
      var ids = {}, r = { added: [], same: 0 }; have.forEach(function (w) { ids[w.id] = w; });
      var fresh = walks.filter(function (w) { var old = ids[w.id]; if (old && !old.deletedAt) { r.same++; return false; } return true; });
      fresh.forEach(function (w) { w.author = null; w.onlyMe = false; w.deletedAt = null; w.createdAt = w.updatedAt = Date.now(); r.added.push(w); });
      return tx('readwrite', function (ws) { fresh.forEach(function (w) { ws.put(w); }); }).then(function () { return r; });
    });
  }

  // ---------------------------------------------------------------- the recorder
  // why: '' | 'finding' | 'loose' | 'denied' | 'none' | 'paused' | 'elsewhere' | 'full'
  var live = { on: false, id: null, start: 0, pts: [], metres: 0, why: '', acc: null, awake: null, raw: null };
  var ears = [], watch = null, heard = 0, beat = 0, lock = null, freeTab = null, saved = 0;
  function tell() { var s = now(); ears.slice().forEach(function (f) { try { f(s); } catch (e) { /* the listener's problem */ } }); }
  function on(f) { ears.push(f); return function () { ears = ears.filter(function (x) { return x !== f; }); }; }
  function now() { return { on: live.on, id: live.id, start: live.start, pts: live.pts, metres: Math.round(live.metres), why: live.why, acc: live.acc, awake: live.awake }; }

  function save(i) {
    var id = live.id, p = live.pts[i];
    tx('readwrite', function (f) { f.put({ w: id, i: i, p: p }); }, ['fixes']).then(function () { if (live.why === 'full') { live.why = ''; tell(); } }, function () { live.why = 'full'; tell(); });
  }
  function begin(f) { // a new walk, from its first good fix
    var w = { id: uid('l'), v: 1, src: 'phone', name: '', author: null, onlyMe: false, start: f.t, end: null, day: dayKey(f.t), timed: true, gap: GAP, metres: 0, pts: null, createdAt: Date.now(), updatedAt: Date.now(), deletedAt: null };
    live.id = w.id; live.start = f.t; live.pts = [pointOf(f, 0)]; live.metres = 0; live.raw = f; flag(w.id);
    tx('readwrite', function (ws, fx) { ws.put(w); fx.put({ w: w.id, i: 0, p: live.pts[0] }); }).catch(function () { live.why = 'full'; tell(); });
  }
  function fix(pos) {
    if (!live.on) return;
    var c = pos.coords, t = pos.timestamp, clock = Date.now();
    if (!(Math.abs(clock - t) < 86400e3)) t = clock; // some iPhones count time from another year
    heard = clock; live.acc = Math.round(c.accuracy);
    var f = { t: t, lat: c.latitude, lon: c.longitude, acc: c.accuracy, ele: c.altitude }, verdict = judge(live, f, clock), last = live.pts[live.pts.length - 1];
    if (live.why !== 'full') live.why = c.accuracy > LOOSE ? 'loose' : live.pts.length || verdict ? '' : 'finding';
    if (verdict === 'new') { var old = live.id; begin(f); fold(old).then(tell, tell); }
    else if (verdict === 'point' && !last) begin(f);
    else if (verdict === 'point') {
      var p = pointOf(f, live.brk), joined = !p[BRK] && p[T] - last[U] <= GAP;
      if (joined) live.metres += apart(last, p);
      live.brk = 0; live.pts.push(p); save(live.pts.length - 2); save(live.pts.length - 1);
    } else if (verdict === 'better') { live.pts[0] = [last[T]].concat(pointOf(f, 0).slice(1)); save(0); }
    else if (verdict === 'stay') { last[U] = t; if (clock - saved > 5000) { saved = clock; save(live.pts.length - 1); } }
    tell();
  }
  function lost(err) {
    if (!live.on) return;
    if (err && err.code === 1) { live.why = 'denied'; unwatch(); } else if (!live.pts.length || Date.now() - heard > GAP) live.why = 'finding';
    tell();
  }
  function unwatch() { if (watch != null) { root.navigator.geolocation.clearWatch(watch); watch = null; } }
  function listen() {
    unwatch(); heard = Date.now();
    watch = root.navigator.geolocation.watchPosition(fix, lost, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function stayAwake() {
    if (!live.on || !root.navigator.wakeLock || root.document.visibilityState !== 'visible') { if (live.on && !root.navigator.wakeLock) live.awake = false; return; }
    if (lock) return;
    root.navigator.wakeLock.request('screen').then(function (l) {
      if (!live.on) { l.release(); return; }
      lock = l; live.awake = true; l.addEventListener('release', function () { lock = null; }); tell();
    }, function () { live.awake = false; tell(); });
  }
  function back() { // the app is in front again
    if (!live.on || root.document.visibilityState !== 'visible') return;
    stayAwake();
    if (watch != null && Date.now() - heard > STALE) listen();
  }
  function pulse() { if (live.on && watch != null && root.document.visibilityState === 'visible' && Date.now() - heard > 20000) listen(); } // some phones go quiet when you stand still: ask again before it counts as a gap
  function run() { // two copies of the app must not draw the same walk
    function go() { if (live.on) { live.why = live.pts.length ? '' : 'finding'; listen(); stayAwake(); clearInterval(beat); beat = setInterval(pulse, 5000); tell(); } }
    if (freeTab || !root.navigator.locks) { go(); return; }
    root.navigator.locks.request('pocket-trace', { ifAvailable: true }, function (l) {
      if (!l) { live.on = false; live.why = 'elsewhere'; tell(); return undefined; }
      go(); return live.on ? new Promise(function (free) { freeTab = free; }) : undefined;
    }).catch(go);
  }
  function start() {
    if (live.on && watch != null) return;
    if (!root.navigator.geolocation) { live.why = 'none'; tell(); return; }
    if (!live.on) { live.on = true; live.id = null; live.pts = []; live.metres = 0; live.raw = null; live.start = Date.now(); live.brk = 0; }
    live.why = 'finding'; tell(); run();
    if (root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist().catch(function () {});
  }
  function stop() { // resolves with the walk, or null when there was too little to keep
    var id = live.id, last = live.pts.length - 1;
    live.on = false; live.why = ''; unwatch(); clearInterval(beat);
    if (lock) { lock.release().catch(function () {}); lock = null; }
    if (freeTab) { freeTab(); freeTab = null; }
    var done = id ? tx('readwrite', function (ws, f) { if (last >= 0) f.put({ w: id, i: last, p: live.pts[last] }); }).then(function () { return fold(id); }) : Promise.resolve(null);
    return done.then(function (w) { flag(null); live.id = null; live.pts = []; live.metres = 0; tell(); return w; }, function (e) { tell(); throw e; });
  }
  // The app was closed or updated in the middle of a walk. It carries on by itself only if the phone already allows it.
  function wake() {
    var id = flag(); if (!id || !root.indexedDB || live.on) return Promise.resolve(false);
    return tx('readonly', function (w, f) { return f.getAll(rowsOf(id)); }).then(function (rows) {
      var p = rows.map(function (r) { return r.p; }), last = p[p.length - 1];
      if (!last || Date.now() - last[U] > LATE) { flag(null); return fold(id).then(function () { return false; }); }
      live.on = true; live.id = id; live.pts = p; live.start = p[0][T]; live.metres = length({ pts: p }); live.why = 'paused'; live.raw = null; live.brk = 0;
      var ask = root.navigator.permissions && root.navigator.permissions.query ? root.navigator.permissions.query({ name: 'geolocation' }) : Promise.resolve({ state: 'prompt' });
      return ask.catch(function () { return { state: 'prompt' }; }).then(function (r) { if (r.state === 'granted') run(); else tell(); return true; });
    }).catch(function () { return false; });
  }

  // ---------------------------------------------------------------- for the Journal
  function quiet(p, other) { return p.catch(function () { return other; }); }
  function placeAt(ms) {
    if (live.on && live.pts.length && ms >= live.pts[0][T]) { var h = within({ pts: live.pts, timed: true }, ms); if (h) return Promise.resolve(h); }
    return quiet(list().then(function (l) {
      for (var i = 0; i < l.length; i++) { var h = l[i].author ? null : within(l[i], ms); if (h) return h; }
      return null;
    }), null);
  }
  function chosen(o) {
    return function (w) {
      if (o.day) return w.day === o.day;
      if (o.days) return o.days.indexOf(w.day) >= 0;
      if (o.from != null) return w.timed !== false && w.end >= o.from && w.start <= (o.to == null ? Infinity : o.to);
      return o.since == null || (w.updatedAt || 0) > o.since;
    };
  }
  function lines(o) {
    return quiet(list().then(function (l) {
      return l.filter(chosen(o || {})).map(function (w) {
        return { id: w.id, author: w.author || null, start: w.start, end: w.end, metres: w.metres, runs: runs(w).filter(function (r) { return r.length > 1; }).map(function (r) { return r.map(function (p) { return [p[LON], p[LAT]]; }); }) };
      }).filter(function (w) { return w.runs.length; }).reverse();
    }), []);
  }
  function pack(o) {
    o = o || {};
    return quiet((o.whole ? all() : list()).then(function (l) {
      return l.filter(function (w) { return !w.author && (o.whole || !w.onlyMe); }).filter(chosen(o)).map(function (w) { return o.whole ? w : cut(w, ENDS); }).filter(function (w) { return w.pts.length > 1; });
    }), []);
  }
  function clean(r) { // the file was made on another phone: every field is checked
    var n = function (v) { return typeof v === 'number' && isFinite(v); };
    if (!r || typeof r !== 'object' || !/^[a-z0-9]{3,40}$/i.test(String(r.id)) || !Array.isArray(r.pts) || r.pts.length < 2 || r.pts.length > 200000) return null;
    var timed = r.timed !== false, last = -Infinity, ok = true;
    var pts = r.pts.map(function (p) {
      if (!Array.isArray(p) || !n(p[LAT]) || !n(p[LON]) || Math.abs(p[LAT]) > 90 || Math.abs(p[LON]) > 180 || !n(p[T]) || !n(p[U]) || p[U] < p[T] || (timed && p[T] < last)) { ok = false; return null; }
      last = p[T];
      return [p[T], p[U], p[LAT], p[LON], n(p[ACC]) ? p[ACC] : 10, n(p[ELE]) ? p[ELE] : null, p[BRK] === 2 ? 2 : p[BRK] ? 1 : 0];
    });
    if (!ok) return null;
    var w = seal({ id: String(r.id), v: 1, src: r.src === 'gpx' ? 'gpx' : 'phone', name: typeof r.name === 'string' ? r.name.slice(0, 120) : '', timed: timed, gap: n(r.gap) ? Math.min(180000, Math.max(GAP, r.gap)) : GAP,
      pts: pts, start: n(r.start) ? r.start : null, end: n(r.end) ? r.end : null, onlyMe: r.onlyMe === true, cut: n(r.cut) ? r.cut : undefined,
      createdAt: n(r.createdAt) ? r.createdAt : Date.now(), updatedAt: n(r.updatedAt) ? Math.min(r.updatedAt, Date.now()) : Date.now(), deletedAt: n(r.deletedAt) ? r.deletedAt : null });
    w.day = /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : w.start ? dayKey(w.start) : null;
    return w;
  }
  function unpack(items, o) {
    var author = (o && o.author) || null, r = { added: 0, updated: 0, same: 0, failed: 0 };
    return all().then(function (have) {
      var ids = {}, put = []; have.forEach(function (w) { ids[w.id] = w; });
      (Array.isArray(items) ? items : []).forEach(function (raw) {
        var w = clean(raw), old = w && ids[w.id];
        if (!w || (author && (w.onlyMe || w.deletedAt))) { r.failed += w ? 0 : 1; return; }
        w.author = author; w.by = author && o.name ? String(o.name).slice(0, 24) : undefined;
        if (!old) { ids[w.id] = w; put.push(w); r.added++; return; }
        if ((old.author || null) !== author || old.deletedAt || !author || w.updatedAt <= (old.updatedAt || 0)) { r.same++; return; } // never over what this phone made, never back from the bin
        put.push(w); r.updated++;
      });
      return put.length ? tx('readwrite', function (ws) { put.forEach(function (w) { ws.put(w); }); }).then(function () { return r; }) : r;
    }).catch(function () { r.failed += r.added + r.updated; r.added = r.updated = 0; return r; });
  }

  // ---------------------------------------------------------------- on a map: the walks of this phone, and the one being drawn
  function onMap(map) {
    var off = null, gone = false, old = [], raf = 0;
    function feature(w, today) { return runs(w).filter(function (r) { return r.length > 1; }).map(function (r) { return { type: 'Feature', properties: { o: today ? 1 : 0.45 }, geometry: { type: 'LineString', coordinates: r.map(function (p) { return [p[LON], p[LAT]]; }) } }; }); }
    function data() { return { type: 'FeatureCollection', features: old.concat(live.on ? feature({ pts: live.pts }, true) : []) }; }
    function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { if (gone) return; try { map.getSource('pt-line').setData(data()); } catch (e) { /* the style is not ready yet, add() will bring it */ } }); }
    function add(tries) {
      if (gone || !map.getContainer().isConnected) return;
      try {
        map.addSource('pt-line', { type: 'geojson', data: data() });
        map.addLayer({ id: 'pt-line', type: 'line', source: 'pt-line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#F3EFE6', 'line-width': 4, 'line-opacity': ['get', 'o'] } });
      } catch (e) { if (tries < 60) setTimeout(function () { add(tries + 1); }, 200); }
    }
    function load() { return quiet(list(), []).then(function (l) { var d = dayKey(Date.now()); old = l.filter(function (w) { return !w.author; }).reduce(function (a, w) { return a.concat(feature(w, w.day === d)); }, []); }); }
    load().then(function () { add(0); });
    var was = live.id; off = on(function () { if (live.id !== was) { was = live.id; load().then(draw); } else draw(); });
    function end() { gone = true; cancelAnimationFrame(raf); if (off) off(); }
    map.on('remove', end); // the map screen is left
    return end;
  }

  root.PocketTrace = {
    start: start, stop: stop, now: now, on: on, ready: null,
    list: list, get: get, change: change, add: add, placeAt: placeAt, lines: lines, pack: pack, unpack: unpack, onMap: onMap,
    readGpx: readGpx, gpx: gpx, geojson: geojson, cut: cut, kept: kept, runs: runs, length: length, ENDS: ENDS, GAP: GAP,
    _: { judge: judge, pointOf: pointOf, within: within, fromPoints: fromPoints, clean: clean, seal: seal, metres: metres, fix: fix }
  };
  // On every other screen, one line at the top says that the walk is being drawn. Tapping it goes there.
  function strip() {
    var d = root.document, el = d.getElementById('tl-strip'), lost = false; try { lost = !!root.localStorage.getItem('lost:now'); } catch (e) { /* blocked */ }
    var to = lost ? '#/derive' : '#/line', show = live.on && root.location.hash.indexOf(to) !== 0 && !/^#\/line/.test(root.location.hash);
    if (!show) { if (el) el.parentNode.remove(); return; }
    if (!el) { el = d.createElement('a'); el.id = 'tl-strip'; el.innerHTML = '<span></span><b></b>'; var nav = d.createElement('nav'); nav.setAttribute('aria-label', 'Your walk'); nav.appendChild(el); d.body.insertBefore(nav, d.getElementById('view')); }
    el.setAttribute('href', to);
    var a = live.why === 'paused' || live.why === 'denied' ? 'Your walk is paused' : lost ? 'Getting lost' : 'Drawing your walk', b = (live.metres / 1000).toFixed(2) + ' km';
    if (el.firstChild.textContent !== a) el.firstChild.textContent = a;
    if (el.lastChild.textContent !== b) el.lastChild.textContent = b;
  }

  if (root.document) {
    on(strip); root.addEventListener('hashchange', strip);
    root.document.addEventListener('visibilitychange', back);
    root.addEventListener('pageshow', back);
    root.PocketTrace.ready = wake();
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PocketTrace;
})(typeof window !== 'undefined' ? window : globalThis);
