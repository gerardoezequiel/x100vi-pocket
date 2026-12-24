/* X100VI Pocket: Journal. A field kit for a photo, sound and writing project on the trip.
 * window.PocketJournal.mount(element, { path, base, missions, looks }) ; PocketJournal.unmount()
 * Everything stays on the phone (IndexedDB 'pocket-journal'); nothing is uploaded.
 * CSP-safe: no inline styles or handlers, photos drawn on <canvas>, sound played through Web Audio (no blob: URLs).
 * Motion: transform and opacity only, nothing loops, prefers-reduced-motion turns it off. */
(function () {
  'use strict';
  if (window.PocketJournal) return;
  var VERSION = '1.2.0';
  var SCRIPT = (document.currentScript && document.currentScript.src) || '';
  var HERE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : new URL('journal/', location.href).href;
  var SITE = new URL('../', HERE).href;
  var abs = function (p) { return new URL(p, HERE).href; };
  var site = function (p) { return new URL(p, SITE).href; };

  // ------------------------------------------------------------------ helpers
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var calmMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var calm = function () { return !!calmMq.matches; };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad = function (n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; };
  var uid = function (p) { return (p || 'e') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var dayKey = function (ms) { var d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var dayDate = function (key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); };
  var dayLong = function (key) { var d = dayDate(key); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
  var dayShort = function (key) { var d = dayDate(key); return DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); };
  var hm = function (ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var mmss = function (s) { s = Math.max(0, Math.round(s || 0)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
  var mb = function (b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB'; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var KIND = { photo: 'Photo', sound: 'Sound', words: 'Words' };
  var kindName = function (e) { return e.role === 'drawing' ? 'Drawing' : KIND[e.kind]; };
  var LETTERS = ['A', 'L', 'I', 'F', 'E'];
  var LIFE_HINT = { A: 'f/8', L: 'C1', I: 'AUTO1', F: 'M, 3 m', E: '+2/3' };
  var LIFE_NAME = { A: 'Aperture', L: 'Look', I: 'ISO', F: 'Focus', E: 'Exposure' };

  // Three places of the trip, for labels and for the first map view.
  var CITIES = [
    { id: 'essaouira', name: 'Essaouira', lat: 31.512, lon: -9.766 },
    { id: 'marrakesh', name: 'Marrakesh', lat: 31.629, lon: -7.99 },
    { id: 'toubkal', name: 'Toubkal', lat: 31.1, lon: -7.92 }
  ];
  function km(a, b) {
    var R = 6371, r = Math.PI / 180;
    var dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function cityOf(place) {
    if (!place) return null;
    var best = null, bd = 1e9;
    CITIES.forEach(function (c) { var d = km(place, c); if (d < bd) { bd = d; best = c; } });
    return bd < 40 ? best : null;
  }

  function loadScript(url) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = url; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { rej(new Error('Could not load ' + url)); };
      document.head.appendChild(s);
    });
  }
  var cssLoaded = false;
  function loadCss() {
    if (cssLoaded || document.querySelector('link[data-pj]')) { cssLoaded = true; return; }
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = abs('pocket-journal.css'); l.setAttribute('data-pj', '1');
    document.head.appendChild(l); cssLoaded = true;
  }
  function getJson(url) { return fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  // ------------------------------------------------------------------ storage (IndexedDB)
  // Media is kept as ArrayBuffer, the most robust form across Safari versions.
  var DB_NAME = 'pocket-journal';
  var dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error('This browser cannot keep a journal.')); return; }
        var r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = function () {
          var d = r.result;
          ['entries', 'projects'].forEach(function (n) { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); });
          if (!d.objectStoreNames.contains('media')) d.createObjectStore('media', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('chunks')) d.createObjectStore('chunks', { keyPath: 'k' });
          if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'k' });
        };
        r.onsuccess = function () {
          var d = r.result;
          d.onversionchange = function () { try { d.close(); } catch (e) { /* closed */ } dbp = null; };
          d.onclose = function () { dbp = null; };
          res(d);
        };
        r.onerror = function () { rej(r.error); };
      }).catch(function (e) { dbp = null; throw e; });
    }
    return dbp;
  }
  function tx(stores, mode, fn, retried) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t, out;
        try { t = d.transaction(stores, mode); } catch (e) { rej(e); return; }
        try { out = fn(t); } catch (e) { try { t.abort(); } catch (x) { /* gone */ } rej(e); return; }
        t.oncomplete = function () { res(out && out.req ? out.req.result : undefined); };
        t.onerror = function (ev) { rej(t.error || ev.target.error); };   // when one request fails the transaction has no error of its own yet
        t.onabort = function () { rej(t.error || new Error('The phone refused to save (is it full?)')); };
      });
    }).catch(function (e) {
      // iOS closes IndexedDB connections while the app is in the background: reopen once.
      if (!retried && e && ['QuotaExceededError', 'DataError', 'ConstraintError', 'DataCloneError'].indexOf(e.name) < 0) { dbp = null; return tx(stores, mode, fn, true); }
      throw e;
    });
  }
  var idbGet = function (s, k) { return tx(s, 'readonly', function (t) { return { req: t.objectStore(s).get(k) }; }); };
  var idbAll = function (s) { return tx(s, 'readonly', function (t) { return { req: t.objectStore(s).getAll() }; }).then(function (r) { return r || []; }); };
  var idbPut = function (s, v) { return tx(s, 'readwrite', function (t) { t.objectStore(s).put(v); }); };
  var idbDel = function (s, k) { return tx(s, 'readwrite', function (t) { t.objectStore(s).delete(k); }); };
  var idbKeys = function (s) { return tx(s, 'readonly', function (t) { return { req: t.objectStore(s).getAllKeys() }; }).then(function (r) { return r || []; }); };

  // ------------------------------------------------------------------ state
  var S = { ready: null, entries: [], projects: [], meta: {}, missions: null, looks: null, prompts: null, persisted: null, err: null };
  var WIP_KEY = 'pj-wip';
  function readWip() { try { return JSON.parse(localStorage.getItem(WIP_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function writeWip(w) { try { localStorage.setItem(WIP_KEY, JSON.stringify(w)); } catch (e) { /* full: IndexedDB still has it */ } }

  function load() {
    if (S.ready) return S.ready;
    S.ready = Promise.all([idbAll('entries'), idbAll('projects'), idbAll('meta')]).then(function (r) {
      S.entries = r[0]; S.projects = r[1];
      r[2].forEach(function (m) { S.meta[m.k] = m.v; });
      // Words typed just before the app closed: localStorage got them first.
      var wip = readWip(), fixes = [];
      Object.keys(wip).forEach(function (id) {
        var w = wip[id], e = byId(id);
        if (!w || !w.entry) return;
        var rec = null;
        if (!e) { S.entries.push(w.entry); rec = w.entry; }
        else if ((w.entry.updatedAt || 0) > (e.updatedAt || 0) || (Array.isArray(w.f) && w.entry.updatedAt === e.updatedAt)) { // the same time: a later save was stored, these fields were not
          (Array.isArray(w.f) && w.f.indexOf('*') < 0 ? w.f : Object.keys(w.entry)).forEach(function (f) { if (f in w.entry) e[f] = w.entry[f]; }); rec = e; }
        var settle = function () { var w2 = readWip(); if (w2[id] && (!rec || (w2[id].entry.updatedAt || 0) <= (rec.updatedAt || 0))) { delete w2[id]; writeWip(w2); } };
        if (!rec) { settle(); return; }
        // If the phone refuses the write (storage full), the journal still opens and the copy stays in localStorage.
        fixes.push(idbPut('entries', JSON.parse(JSON.stringify(rec))).then(settle, function () { S.saveTrouble = true; var d = dirty[id] = dirty[id] || {}; (Array.isArray(w.f) ? w.f : ['*']).forEach(function (f) { d[f] = 1; }); }));
      });
      return Promise.all(fixes);
    }).then(function () { return noteTold(); }).then(function () { return recoverRecordings(); }).catch(function (e) { S.err = e; S.ready = null; throw e; });
    return S.ready;
  }
  // First start after the release that kept no list of what was sent. Its shares already named every entry that was put away or
  // "only for me", so whatever was so at the last one, and has not changed since, is not to be taken back again.
  function noteTold() {
    var t = S.meta.lastShare || 0;
    if (!t || S.meta.goneSent) return null;
    var told = S.entries.filter(function (e) { return (e.deletedAt || e.onlyMe) && Math.max(e.updatedAt || 0, e.deletedAt || 0) <= t; }).map(function (e) { return e.id; })
      .concat((S.meta.purged || []).filter(function (id) { return parseInt(String(id).slice(1, 9), 36) > t; })); // an id begins with the time it was made
    return setMeta('goneSent', told).catch(function () { /* tried again at the next start */ });
  }
  function byId(id) { for (var i = 0; i < S.entries.length; i++) if (S.entries[i].id === id) return S.entries[i]; return null; }
  function projById(id) { for (var i = 0; i < S.projects.length; i++) if (S.projects[i].id === id) return S.projects[i]; return null; }
  function live() { return S.entries.filter(function (e) { return !e.deletedAt; }).sort(function (a, b) { return a.at - b.at || a.createdAt - b.createdAt; }); }
  function setMeta(k, v) { S.meta[k] = v; return idbPut('meta', { k: k, v: v }); }

  function askPersist() {
    if (S.persisted || !navigator.storage || !navigator.storage.persist) return Promise.resolve(S.persisted);
    return navigator.storage.persisted().then(function (p) { return p || navigator.storage.persist(); })
      .then(function (p) { S.persisted = !!p; return S.persisted; }, function () { return S.persisted; });
  }

  function newEntry(kind, o) {
    var now = Date.now();
    var e = Object.assign({ id: uid('e'), kind: kind, createdAt: now, updatedAt: now, at: now, title: '', text: '', tags: [],
      project: null, mission: null, place: null, look: null, life: null, media: null, src: null, deletedAt: null, part: null, author: S.meta.me ? S.meta.me.id : null }, o || {});
    e.day = dayKey(e.at);
    return e;
  }
  // Save an entry: memory first, then a synchronous localStorage copy for words, then IndexedDB.
  // Only the fields this screen changed are written over what is stored, so two open copies of the app do not undo each other.
  // `dirty`: changed, no save has taken them yet. `flying`: taken by a save that has not finished, counted, because two can overlap.
  var pending = {}, timers = {}, dirty = {}, flying = {}, runners = {};
  function unsaved(id) { return Object.assign({}, dirty[id], flying[id]); }
  function fly(id, fields, by) {
    var o = flying[id] = flying[id] || {};
    Object.keys(fields).forEach(function (f) { o[f] = (o[f] || 0) + by; if (o[f] <= 0) delete o[f]; });
    if (!Object.keys(o).length) delete flying[id];
  }
  function saveEntry(e, now, fields) {
    e.updatedAt = Date.now(); e.day = dayKey(e.at);
    if (!byId(e.id)) S.entries.push(e);
    // Every edit is mirrored synchronously, so a killed app keeps it even before IndexedDB answers.
    var d = dirty[e.id] = dirty[e.id] || {};
    (fields || ['*']).forEach(function (f) { d[f] = 1; });
    d.updatedAt = 1; d.day = 1;
    // `f` names the fields that are not in IndexedDB yet: the next start takes only those from this copy.
    var w = readWip(); w[e.id] = { entry: e, f: Object.keys(unsaved(e.id)) }; writeWip(w);
    pending[e.id] = e;
    clearTimeout(timers[e.id]);
    var run = runners[e.id] = function (attempt) {
      delete timers[e.id];
      var fieldsNow = dirty[e.id] || { '*': 1 }; delete dirty[e.id]; fly(e.id, fieldsNow, 1);
      var snap = JSON.parse(JSON.stringify(e));
      return tx(['entries'], 'readwrite', function (t) {
        var st = t.objectStore('entries');
        if (fieldsNow['*']) { st.put(snap); return; }
        var r = st.get(e.id);
        r.onsuccess = function () {
          var cur = r.result;
          if (!cur) { st.put(snap); return; }
          Object.keys(fieldsNow).forEach(function (f) { cur[f] = snap[f]; });
          st.put(cur);
          var own = unsaved(e.id); if (own['*']) return; // memory is newer than what is stored
          Object.keys(cur).forEach(function (f) { if (!fieldsNow[f] && !own[f]) e[f] = cur[f]; });
        };
      }).then(function () {
        fly(e.id, fieldsNow, -1);
        if (pending[e.id] === e && !timers[e.id] && !dirty[e.id] && !flying[e.id]) { delete pending[e.id]; delete runners[e.id]; }
        // An earlier save may have failed meanwhile: then the copy stays, for the fields that are still not stored.
        var w2 = readWip(), left = Object.keys(unsaved(e.id));
        if (w2[e.id] && (w2[e.id].entry.updatedAt || 0) <= snap.updatedAt) { if (left.length) w2[e.id] = { entry: e, f: left }; else delete w2[e.id]; writeWip(w2); }
        if (S.saveFail) { S.saveFail = 0; toast('Saved now.'); }
        status('Saved');
      }, function (err) {
        fly(e.id, fieldsNow, -1);
        var d2 = dirty[e.id] = dirty[e.id] || {};
        Object.keys(fieldsNow).forEach(function (f) { d2[f] = 1; });
        var msg = (err && err.message) || String(err);
        status('Not saved yet', true);
        if (!S.saveFail) toast((err && err.name) === 'QuotaExceededError' ? 'Not saved yet: this phone is full. A copy is kept, and it tries again when there is room.' : 'Not saved to the journal yet. A copy is kept on this phone and it tries again.', null, null, 8000);
        if (window.console) console.warn('Journal save:', msg);
        S.saveFail = (S.saveFail || 0) + 1;
        attempt = attempt || 0;
        if (attempt < 20 && !timers[e.id]) timers[e.id] = setTimeout(function () { run(attempt + 1).catch(function () {}); }, Math.min(30000, 2000 * (attempt + 1)));
        throw err;
      });
    };
    if (now) return run(0);
    timers[e.id] = setTimeout(function () { run(0).catch(function () {}); }, 350);
    status('Saving');
    return Promise.resolve();
  }
  function flush() {
    return Promise.all(Object.keys(timers).map(function (id) { clearTimeout(timers[id]); delete timers[id]; return runners[id] ? runners[id](0).catch(function () {}) : null; }));
  }
  function saveProject(p) { p.updatedAt = Date.now(); if (!projById(p.id)) S.projects.push(p); return idbPut('projects', JSON.parse(JSON.stringify(p))); }

  var statusEl = null, statusT = 0;
  function status(text, bad) {
    if (!statusEl || !statusEl.isConnected) return;
    statusEl.textContent = text; statusEl.classList.toggle('pj-bad', !!bad);
    clearTimeout(statusT);
    if (!bad && text === 'Saved') statusT = setTimeout(function () { if (statusEl) statusEl.textContent = M.path ? '' : 'Kept on this phone'; }, 1800);
  }

  // ------------------------------------------------------------------ location
  function here(timeout) {
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) { rej(new Error('No location on this device')); return; }
      navigator.geolocation.getCurrentPosition(function (p) {
        res({ lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0), src: 'phone' });
      }, function (err) {
        rej(new Error(err && err.code === 1 ? 'Location is off for this app. Allow it in Settings, or place the entry on the map.' : 'Could not find where you are. Try again outside, or place it on the map.'));
      }, { enableHighAccuracy: true, timeout: timeout || 15000, maximumAge: 60000 });
    });
  }
  function placeLine(p) {
    if (!p) return 'No place yet';
    if (p.label) return p.label;
    var c = cityOf(p);
    var src = { photo: 'from the photo', phone: 'from the phone', map: 'placed on the map', line: 'from the walk' }[p.src] || '';
    return (c ? c.name + ' · ' : '') + p.lat.toFixed(5) + ', ' + p.lon.toFixed(5) + (src ? ' · ' + src : '');
  }

  // The name that may leave the phone: a landmark, a quarter or the town. Never a street, never coordinates.
  function placeShare(p) { if (!p) return ''; var c = cityOf(p); return p.share || (c ? c.name : ''); }
  // Names from derive/pocket-place.js, when the app has it. Naming is not an edit: the entry's own time of change stays.
  var naming = false, unnamed = {};
  function nameSoon() {
    if (naming || !window.PocketPlace) return;
    var todo = S.entries.filter(function (e) { return e.place && !e.place.label && !e.deletedAt && !unnamed[e.id + e.place.lat + e.place.lon]; });
    if (!todo.length) return;
    naming = true;
    todo.reduce(function (pr, e) {
      return pr.then(function () {
        var p = e.place; if (!p) return null;
        return window.PocketPlace.near(p.lat, p.lon, p.acc).then(function (r) {
          if (!r || !r.line) { unnamed[e.id + p.lat + p.lon] = 1; return null; }
          if (e.place !== p) return null;
          p.label = String(r.line).slice(0, 120); p.share = String(r.share || '').slice(0, 120);
          var el = document.getElementById('pj-place'); if (el && M.path === 'e/' + e.id) el.textContent = placeLine(p); keepFrom(e);
          return tx(['entries'], 'readwrite', function (t) { var st = t.objectStore('entries'), g = st.get(e.id); g.onsuccess = function () { var c = g.result; if (c && c.place && c.place.lat === p.lat && c.place.lon === p.lon) { c.place.label = p.label; c.place.share = p.share; st.put(c); } }; });
        }).catch(function () { unnamed[e.id + p.lat + p.lon] = 1; });
      });
    }, Promise.resolve()).then(function () { naming = false; });
  }

  // ------------------------------------------------------------------ photos: EXIF, downscale, canvas
  var exifrP = null;
  function loadExifr() {
    if (window.exifr) return Promise.resolve();
    if (!exifrP) exifrP = loadScript(site('map/vendor/exifr-lite.umd.js')).catch(function (e) { exifrP = null; throw e; });
    return exifrP;
  }
  function orientationOf(meta) {
    var o = meta && meta.Orientation;
    if (typeof o === 'number') return o;
    if (typeof o === 'string') { if (/90 CW/i.test(o)) return 6; if (/270 CW|90 CCW/i.test(o)) return 8; if (/180/.test(o)) return 3; }
    return 1;
  }
  function decodeImage(file) {
    var big = file.size > 9e6;
    var p = big ? createImageBitmap(file, { resizeWidth: 2400, resizeQuality: 'high' }) : createImageBitmap(file);
    return p.catch(function () { return createImageBitmap(file); }).catch(function () {
      return loadExifr().then(function () { return window.exifr.thumbnail(file); }).then(function (u8) {
        if (!u8) throw new Error('This photo could not be read');
        return createImageBitmap(new Blob([u8], { type: 'image/jpeg' }));
      });
    });
  }
  // Draw to a JPEG of at most `max` px on the long edge; rotate when the browser did not apply EXIF orientation.
  function toJpeg(bmp, max, q, rot) {
    var w = bmp.width, h = bmp.height;
    var k = Math.min(1, max / Math.max(w, h));
    var dw = Math.round(w * k), dh = Math.round(h * k);
    var turn = rot === 6 || rot === 8;
    var cv = document.createElement('canvas');
    cv.width = turn ? dh : dw; cv.height = turn ? dw : dh;
    var c = cv.getContext('2d');
    if (rot === 6) { c.translate(dh, 0); c.rotate(Math.PI / 2); }
    else if (rot === 8) { c.translate(0, dw); c.rotate(-Math.PI / 2); }
    else if (rot === 3) { c.translate(dw, dh); c.rotate(Math.PI); }
    c.drawImage(bmp, 0, 0, dw, dh);
    return new Promise(function (res, rej) {
      cv.toBlob(function (b) {
        if (!b) { rej(new Error('Could not save the photo')); return; }
        b.arrayBuffer().then(function (buf) { res({ buf: buf, w: cv.width, h: cv.height }); }, rej);
      }, 'image/jpeg', q);
    });
  }
  // f-number, seconds and ISO as the camera wrote them: the kept copy no longer carries them. undefined when there are none.
  function cleanExp(x) {
    var o = {}, ok = false;
    ['f', 's', 'iso'].forEach(function (k) { var v = x && Number(x[k]); if (isFinite(v) && v > 0 && v < 1e7) { o[k] = v; ok = true; } });
    return ok ? o : undefined;
  }
  function readPhoto(file) {
    return loadExifr().catch(function () { /* no EXIF reader: still keep the photo */ }).then(function () {
      var metaP = window.exifr ? window.exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false }).catch(function () { return null; }) : Promise.resolve(null);
      return Promise.all([metaP, decodeImage(file)]);
    }).then(function (r) {
      var meta = r[0] || {}, bmp = r[1];
      var o = orientationOf(meta);
      // Browsers that honour EXIF orientation hand back an upright bitmap; only turn a landscape bitmap tagged as portrait.
      var rot = (o === 6 || o === 8) && bmp.width > bmp.height ? o : (o === 3 && bmp.__noOrient ? 3 : 1);
      var lat = Number(meta.latitude), lon = Number(meta.longitude);
      var has = isFinite(lat) && isFinite(lon) && !(lat === 0 && lon === 0) && meta.latitude != null;
      var when = meta.DateTimeOriginal || meta.CreateDate;
      var at = when instanceof Date && !isNaN(when) ? when.getTime() : (file.lastModified || Date.now());
      return Promise.all([toJpeg(bmp, 2048, 0.86, rot), toJpeg(bmp, 360, 0.8, rot)]).then(function (j) {
        if (bmp.close) bmp.close();
        return { at: at, place: has ? { lat: +lat.toFixed(6), lon: +lon.toFixed(6), src: 'photo' } : null, main: j[0], thumb: j[1],
          camera: [meta.Make, meta.Model].filter(Boolean).join(' ').trim() || null,
          exp: cleanExp({ f: meta.FNumber, s: meta.ExposureTime, iso: Array.isArray(meta.ISO) ? meta.ISO[0] : meta.ISO }) };
      }, function (e) { if (bmp.close) bmp.close(); throw e; });
    });
  }
  var importQ = Promise.resolve();
  function importPhotos(files, extra, onProgress) {
    var job = importQ.then(function () { return importPhotosNow(files, extra, onProgress); });
    importQ = job.catch(function () {});
    return job;
  }
  function importPhotosNow(files, extra, onProgress) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) { return f && (/^image\//.test(f.type) || /\.(jpe?g|heic|heif|png)$/i.test(f.name || '')); });
    var res = { added: [], skipped: 0, failed: 0, located: 0, moved: 0 };
    var have = {};
    S.entries.forEach(function (e) { if (e.src && !e.deletedAt) have[e.src] = e; });
    var i = 0;
    function next() {
      if (i >= list.length) return Promise.resolve(res);
      var f = list[i++];
      if (onProgress) onProgress(i, list.length);
      var sig = [f.name, f.size, f.lastModified].join(':');
      var old = have[sig];
      // Already in the journal, but picked for a project it is not in yet: put it there.
      if (old && extra && extra.project && old.id && !old.project && isMine(old)) {
        old.project = extra.project; old.part = extra.part || null; old.lead = Date.now();
        return saveEntry(old, true, ['project', 'part', 'lead']).then(function () { res.moved++; }, function () { res.failed++; }).then(next);
      }
      if (old) { res.skipped++; return next(); }
      return readPhoto(f).then(function (p) {
        var e = newEntry('photo', { at: p.at, place: p.place, src: sig, project: extra && extra.project || null, part: extra && extra.part || null, mission: extra && extra.mission || null,
          media: { mime: 'image/jpeg', w: p.main.w, h: p.main.h, size: p.main.buf.byteLength, name: f.name, camera: p.camera } });
        if (p.exp) e.exp = p.exp;
        if (extra && extra.invitation) e.invitation = extra.invitation;
        return tx(['media', 'entries'], 'readwrite', function (t) {
          t.objectStore('media').put({ id: e.id + ':main', buf: p.main.buf, mime: 'image/jpeg' });
          t.objectStore('media').put({ id: e.id + ':thumb', buf: p.thumb.buf, mime: 'image/jpeg' });
          t.objectStore('entries').put(JSON.parse(JSON.stringify(e)));
        }).then(function () {
          S.entries.push(e); have[sig] = e; res.added.push(e); if (e.place) res.located++;
          thumbCache.delete(e.id);
          if (extra && extra.camera) return keepFull(e, f);
        });
      }).catch(function (err) { res.failed++; res.lastError = err && err.name === 'QuotaExceededError' ? 'the phone\'s storage is full' : err && err.message; }).then(next);
    }
    return next().then(function (r) { if (r.added.length) askPersist(); return r; });
  }

  // Bitmaps for thumbnails, a small cache (iPhone memory).
  var thumbCache = new Map();
  function thumbBitmap(id, which) {
    var key = id + ':' + (which || 'thumb');
    if (thumbCache.has(key)) { var v = thumbCache.get(key); thumbCache.delete(key); thumbCache.set(key, v); return v; }
    var p = idbGet('media', key).then(function (m) { return m ? createImageBitmap(new Blob([m.buf], { type: m.mime || 'image/jpeg' })) : null; }).catch(function () { return null; });
    if (which !== 'main') {
      thumbCache.set(key, p);
      if (thumbCache.size > 80) { var first = thumbCache.keys().next().value; var old = thumbCache.get(first); thumbCache.delete(first); old.then(function (b) { if (b && b.close) b.close(); }); }
    }
    return p;
  }
  // Paint a bitmap into a canvas sized by CSS; `cover` crops to fill.
  function paint(cv, bmp, cover) {
    if (!cv || !bmp || !cv.isConnected) return;
    var r = cv.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (!r.width || !r.height) { W = bmp.width; H = bmp.height; }
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    var k = cover ? Math.max(W / bmp.width, H / bmp.height) : Math.min(W / bmp.width, H / bmp.height);
    var w = bmp.width * k, h = bmp.height * k;
    c.clearRect(0, 0, W, H);
    c.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
    cv.classList.add('pj-painted');
  }
  function paintAll(rootEl) {
    var cvs = rootEl.querySelectorAll('canvas[data-thumb]');
    Array.prototype.forEach.call(cvs, function (cv) {
      thumbBitmap(cv.getAttribute('data-thumb'), cv.getAttribute('data-which') || 'thumb').then(function (b) {
        paint(cv, b, cv.hasAttribute('data-cover'));
        if (cv.getAttribute('data-which') === 'main' && b && b.close) b.close();
      });
    });
  }

  // ------------------------------------------------------------------ sound: record
  // Chunks reach IndexedDB every second while recording, so a closed app keeps all but the last second.
  var Rec = null;            // { id, stream, rec, ctx, an, mime, seq, mem, startedAt, place, project, stopping }
  var MAX_REC_S = 15 * 60;
  function pickMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    var ua = navigator.userAgent;
    var apple = /iPad|iPhone|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua));
    var order = apple ? ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm']
      : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < order.length; i++) { try { if (MediaRecorder.isTypeSupported(order[i])) return order[i]; } catch (e) { /* unknown */ } }
    return '';
  }
  function extOf(mime) { return /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /webm/.test(mime) ? 'webm' : /jpe?g/.test(mime) ? 'jpg' : /png/.test(mime) ? 'png' : 'bin'; }
  function setSession(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* older iOS */ } }
  function audioCtx() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) throw new Error('No audio on this browser');
    return new C();
  }
  function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined'); }

  function startRecording(extra) {
    if (Rec) return Promise.resolve(Rec);
    if (!canRecord()) return Promise.reject(new Error('This browser cannot record sound. Update iOS, or write what you hear instead.'));
    setSession('play-and-record');
    // A context made inside the tap: iOS only lets audio start from a gesture.
    var ctx = null; try { ctx = audioCtx(); ctx.resume(); } catch (e) { ctx = null; }
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      var mime = pickMime(), rec;
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined); }
      catch (e) { rec = new MediaRecorder(stream); }
      var R = Rec = { id: uid('e'), stream: stream, rec: rec, ctx: ctx, an: null, mime: rec.mimeType || mime || 'audio/mp4', seq: 0, mem: [],
        startedAt: Date.now(), place: null, project: extra && extra.project || null, part: extra && extra.part || null, mission: extra && extra.mission || null, about: extra && extra.about || undefined, writes: [] };
      if (ctx) {
        try { var srcN = ctx.createMediaStreamSource(stream); R.an = ctx.createAnalyser(); R.an.fftSize = 2048; srcN.connect(R.an); } catch (e) { R.an = null; }
      }
      idbPut('meta', { k: 'rec:' + R.id, v: { id: R.id, startedAt: R.startedAt, mime: R.mime, about: R.about, project: R.project, part: R.part, mission: R.mission } }).catch(function () {});
      rec.ondataavailable = function (ev) {
        if (!ev.data || !ev.data.size) return;
        var seq = R.seq++;
        R.mem.push(ev.data);
        R.writes.push(ev.data.arrayBuffer().then(function (buf) { return idbPut('chunks', { k: R.id + ':' + pad(seq, 6), rec: R.id, buf: buf }); }).catch(function () {}));
      };
      stream.getAudioTracks().forEach(function (t) { t.addEventListener('ended', function () { if (Rec === R) stopRecording(); }); });
      rec.start(1000);
      // Keep the screen awake: iOS suspends a locked page, which would end the recording early (it is still kept).
      try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { R.lock = l; }, function () {}); } catch (e) { /* not supported */ }
      R.timer = setTimeout(function () { if (Rec === R) stopRecording(); }, MAX_REC_S * 1000);
      if (!(extra && extra.noPlace)) here(12000).then(function (p) {
        R.place = p;
        idbPut('meta', { k: 'rec:' + R.id, v: { id: R.id, startedAt: R.startedAt, mime: R.mime, about: R.about, project: R.project, part: R.part, mission: R.mission, place: p } }).catch(function () {});
      }, function () {});
      askPersist();
      return R;
    }, function (e) {
      if (ctx) try { ctx.close(); } catch (x) { /* closed */ }
      setSession('auto');
      var msg = e && e.name === 'NotAllowedError' ? 'The microphone is off for this app. On the iPhone: Settings, Safari (or the app), Microphone, Allow. Then try again.'
        : e && e.name === 'NotFoundError' ? 'No microphone found.' : (e && e.message) || 'The microphone could not start.';
      throw new Error(msg);
    });
  }
  function level() {
    if (!Rec || !Rec.an) return null;
    var a = Rec.an, buf = Rec.lvBuf || (Rec.lvBuf = new Float32Array(a.fftSize));
    if (a.getFloatTimeDomainData) a.getFloatTimeDomainData(buf);
    else { var b8 = new Uint8Array(a.fftSize); a.getByteTimeDomainData(b8); for (var j = 0; j < b8.length; j++) buf[j] = (b8[j] - 128) / 128; }
    var sum = 0, peak = 0;
    for (var i = 0; i < buf.length; i++) { var v = buf[i]; sum += v * v; if (v < 0) v = -v; if (v > peak) peak = v; }
    var rms = Math.sqrt(sum / buf.length);
    return { rms: rms, peak: peak, db: rms > 0 ? 20 * Math.log10(rms) : -100 };
  }
  // Stop, assemble, save as an entry. Resolves with the entry (never rejects once audio exists).
  function stopRecording() {
    var R = Rec;
    if (!R) return Promise.resolve(null);
    if (R.stopping) return R.stopping;
    clearTimeout(R.timer);
    R.stopping = new Promise(function (res) {
      var done = false;
      var finish = function () {
        if (done) return; done = true;
        try { R.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* stopped */ }
        if (R.ctx) try { R.ctx.close(); } catch (e) { /* closed */ }
        if (R.lock) try { R.lock.release(); } catch (e) { /* released */ }
        setSession('auto');
        Promise.all(R.writes).then(function () {
          var blob = new Blob(R.mem, { type: R.mime });
          if (!blob.size) { Rec = null; return idbDel('meta', 'rec:' + R.id).then(function () { res(null); }); }
          return saveSound(R.id, blob, R.mime, { at: R.startedAt, place: R.place, project: R.project, part: R.part, mission: R.mission, about: R.about })
            .then(function (e) { Rec = null; S.recErr = null; res(e); }, function (err) { Rec = null; S.recErr = err || new Error('save failed'); res(null); });
        });
      };
      R.rec.onstop = function () { setTimeout(finish, 30); };
      try { if (R.rec.state !== 'inactive') { try { R.rec.requestData(); } catch (e) { /* not recording */ } R.rec.stop(); } else finish(); } catch (e) { finish(); }
      setTimeout(finish, 4000);   // iOS sometimes never fires onstop when the app is being suspended
    });
    return R.stopping;
  }
  function analyse(buf) {
    // Duration and 72 peaks for the drawn waveform. Decoding can fail on some browsers: the sound is still kept.
    var ctx;
    try { ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100, 44100); } catch (e) { ctx = null; }
    if (!ctx) return Promise.resolve(null);
    return new Promise(function (res) {
      var ok = function (ab) {
        var ch = ab.getChannelData(0), n = 72, step = Math.max(1, Math.floor(ch.length / n)), peaks = [], max = 0.0001;
        for (var i = 0; i < n; i++) { var m = 0; for (var j = i * step, end = Math.min(ch.length, j + step); j < end; j += 4) { var v = Math.abs(ch[j]); if (v > m) m = v; } peaks.push(m); if (m > max) max = m; }
        res({ dur: ab.duration, peaks: peaks.map(function (p) { return Math.round(Math.sqrt(p / max) * 100) / 100; }) });
      };
      try { var pr = ctx.decodeAudioData(buf.slice(0), ok, function () { res(null); }); if (pr && pr.catch) pr.catch(function () { res(null); }); } catch (e) { res(null); }
    });
  }
  function saveSound(id, blob, mime, o) {
    return blob.arrayBuffer().then(function (buf) {
      return analyse(buf).then(function (an) {
        var e = newEntry('sound', { id: id, at: o.at, place: o.place || null, project: o.project || null, part: o.part || null, mission: o.mission || null, about: o.about || undefined, title: o.title || '',
          media: { mime: mime, size: buf.byteLength, dur: an ? Math.round(an.dur * 10) / 10 : null, peaks: an ? an.peaks : null } });
        if (o.recovered) e.tags = ['recovered'];
        return tx(['media', 'entries', 'chunks', 'meta'], 'readwrite', function (t) {
          t.objectStore('media').put({ id: id + ':main', buf: buf, mime: mime });
          t.objectStore('entries').put(JSON.parse(JSON.stringify(e)));
          t.objectStore('chunks').delete(IDBKeyRange.bound(id + ':', id + ':\uffff'));
          t.objectStore('meta').delete('rec:' + id);
        }).then(function () { if (!byId(id)) S.entries.push(e); return e; });
      });
    });
  }
  // After a crash, a reload or an update in the middle of a recording: rebuild it from the saved chunks.
  function recoverRecordings() {
    return idbKeys('chunks').then(function (keys) {
      var ids = {};
      keys.forEach(function (k) { var id = String(k).split(':')[0]; if (!Rec || Rec.id !== id) ids[id] = true; });
      return Object.keys(ids).reduce(function (p, id) {
        return p.then(function () {
          if (byId(id)) return tx(['chunks'], 'readwrite', function (t) { t.objectStore('chunks').delete(IDBKeyRange.bound(id + ':', id + ':\uffff')); });
          return Promise.all([tx(['chunks'], 'readonly', function (t) { return { req: t.objectStore('chunks').getAll(IDBKeyRange.bound(id + ':', id + ':\uffff')) }; }), idbGet('meta', 'rec:' + id)]).then(function (r) {
            var parts = (r[0] || []).sort(function (a, b) { return a.k < b.k ? -1 : 1; }).map(function (c) { return c.buf; });
            var m = (r[1] && r[1].v) || {};
            if (!parts.length) return null;
            var mime = m.mime || 'audio/mp4';
            return saveSound(id, new Blob(parts, { type: mime }), mime, { at: m.startedAt || Date.now(), place: m.place || null, project: m.project, part: m.part, mission: m.mission, about: m.about, title: 'Recovered recording', recovered: true });
          });
        }).catch(function () { /* try again next time */ });
      }, Promise.resolve());
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ sound: play (Web Audio; the CSP blocks blob: media)
  var Play = { ctx: null, src: null, id: null, t0: 0, dur: 0, raf: 0, onEnd: null, buffers: new Map() };
  function playSound(id, onTick, onEnd) {
    stopSound();
    setSession('playback');
    if (!Play.ctx || Play.ctx.state === 'closed') Play.ctx = audioCtx();
    var ctx = Play.ctx;
    var resumed = ctx.resume ? ctx.resume() : Promise.resolve();
    var bufP = Play.buffers.get(id) || idbGet('media', id + ':main').then(function (m) {
      if (!m) throw new Error('This sound is missing');
      return new Promise(function (res, rej) {
        var pr = ctx.decodeAudioData(m.buf.slice(0), res, function () { rej(new Error('This phone cannot play this sound file. It is kept, and Export gives you the file.')); });
        if (pr && pr.catch) pr.catch(function () {});
      });
    });
    Play.buffers.set(id, bufP);
    if (Play.buffers.size > 6) Play.buffers.delete(Play.buffers.keys().next().value);
    Play.id = id; Play.onEnd = onEnd;
    return Promise.all([bufP, resumed]).then(function (r) {
      if (Play.id !== id) return null;
      var ab = r[0], s = ctx.createBufferSource();
      s.buffer = ab; s.connect(ctx.destination);
      s.onended = function () { if (Play.src === s) { var cb = Play.onEnd; stopSound(); if (cb) cb(); } };
      s.start(0);
      Play.src = s; Play.t0 = ctx.currentTime; Play.dur = ab.duration;
      var tick = function () { if (Play.src !== s) return; if (onTick) onTick(Math.min(1, (ctx.currentTime - Play.t0) / Play.dur), ctx.currentTime - Play.t0); Play.raf = requestAnimationFrame(tick); };
      tick();
      return ab.duration;
    }, function (e) { Play.buffers.delete(id); if (Play.id === id) Play.id = null; throw e; });
  }
  function stopSound() {
    cancelAnimationFrame(Play.raf);
    if (Play.src) { var s = Play.src; Play.src = null; try { s.onended = null; s.stop(); } catch (e) { /* ended */ } }
    Play.id = null; Play.onEnd = null;
  }
  function waveSvg(peaks, cls) {
    if (!peaks || !peaks.length) peaks = [0.2, 0.4, 0.3, 0.5, 0.35, 0.25, 0.45, 0.3];
    var n = peaks.length, w = 4, gap = 2, W = n * (w + gap), H = 60, d = '';
    peaks.forEach(function (p, i) { var h = Math.max(2, p * H); d += 'M' + (i * (w + gap) + w / 2) + ' ' + ((H - h) / 2) + 'v' + h; });
    return '<svg class="' + (cls || 'pj-wave') + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" fill="none"/></svg>';
  }

  // ------------------------------------------------------------------ mount, routing
  var M = { el: null, opts: {}, path: '', off: [], root: null };
  function href(sub) { return (M.opts.base || '#/journal') + (sub ? '/' + sub : ''); }
  function go(sub, replace) {
    var h = href(sub);
    if (location.hash === h) { render(); return; }
    if (replace && history.replaceState) { history.replaceState(null, '', h); M.path = sub || ''; render(); }
    else location.hash = h;
  }
  function on(el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); M.off.push(function () { el.removeEventListener(ev, fn, opt); }); }
  function later(fn) { M.off.push(fn); }
  function teardown() {
    var fns = M.off; M.off = [];
    fns.forEach(function (f) { try { f(); } catch (e) { /* gone */ } });
    stopSound();
  }
  var q = function (s) { return M.root ? M.root.querySelector(s) : null; };
  var qa = function (s) { return M.root ? Array.prototype.slice.call(M.root.querySelectorAll(s)) : []; };

  var toastEl = null, toastT = 0;
  function toast(text, action, fn, ms) {
    if (!toastEl || !toastEl.isConnected) { toastEl = document.createElement('div'); toastEl.className = 'pj-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button type="button" class="pj-toast-btn">' + esc(action) + '</button>' : '');
    toastEl.classList.add('pj-in');
    if (action) toastEl.querySelector('button').addEventListener('click', function () { toastEl.classList.remove('pj-in'); fn(); });
    clearTimeout(toastT);
    toastT = setTimeout(function () { if (toastEl) toastEl.classList.remove('pj-in'); }, ms || (action ? 6000 : 3200));
  }

  function backLink(b) { return '<a class="back pj-back" href="' + esc(b[0]) + '"' + (b[2] ? ' data-go="' + b[2] + '"' : '') + '>' + esc(b[1]) + '</a>'; }
  function fromStop(project) { var f = M.opts.from; return f && f.href && f.name && !project ? [f.href, f.name, Number(f.go) || -1] : null; }
  function head(title, meta, back) {
    return (back ? backLink(back) : '') +
      '<div class="pj-head"><h1>' + esc(title) + '</h1><span class="pj-status" id="pj-status">' + (back ? '' : 'Kept on this phone') + '</span></div>' +
      (meta ? '<p class="pj-meta' + (v2() && /[.?]$/.test(meta) ? ' pj-sentence' : '') + '">' + meta + '</p>' : '');
  }
  function captureBar(project, part) {
    var p = project ? '/p-' + project + (part ? '/' + part : '') : '';
    return '<div class="pj-bar pj-bar4" role="group" aria-label="Add to the journal"' + (project ? ' data-project="' + esc(project) + '"' + (part ? ' data-part="' + part + '"' : '') : '') + '>' +
      '<button type="button" class="pj-cap" data-cap="cam">Photo</button>' +
      '<button type="button" class="pj-cap" data-cap="lib">From Photos</button>' +
      '<a class="pj-cap" href="' + href('new/sound' + p) + '">Sound</a>' +
      '<a class="pj-cap" href="' + href('new/words' + p) + '">Words</a></div>';
  }

  // The camera and the picker are two file inputs made once, outside every screen. The home is drawn again when the app comes back to
  // the front; an input inside it would be gone by then, and the photo with it.
  var Cap = { cam: null, lib: null, to: null, out: false, full: null };
  var SHOT_KEY = 'pj-shot', SHOT_MS = 10 * 60000;
  function capInput(which) {
    if (Cap[which] && Cap[which].isConnected) return Cap[which];
    var inp = Cap[which] = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
    if (which === 'cam') { inp.className = 'pj-cam'; inp.setAttribute('capture', 'environment'); } else { inp.className = 'pj-file'; inp.multiple = true; }
    inp.addEventListener('change', function () { var list = Array.prototype.slice.call(inp.files || []); inp.value = ''; shotBack(); if (list.length) keepPhotos(list, which); });
    inp.addEventListener('cancel', shotBack);
    document.body.appendChild(inp);
    return inp;
  }
  function barScope() { var b = q('.pj-bar4'); return { project: b && b.getAttribute('data-project') || null, part: b && +b.getAttribute('data-part') || null }; }
  // Straight from a tap, here or on another screen of the app: shoot({ invitation, project, part }).
  function openCamera(to) {
    Cap.to = to || {}; Cap.out = true;
    try { localStorage.setItem(SHOT_KEY, JSON.stringify({ at: Date.now(), to: Cap.to })); } catch (e) { /* full: only the message after a reload is lost */ }
    document.addEventListener('pointerdown', shotBack, { capture: true, once: true }); // an older iPhone does not say that the camera was closed
    capInput('cam').click();
  }
  function shotBack() { Cap.out = false; try { localStorage.removeItem(SHOT_KEY); } catch (e) { /* no storage */ } }
  // The app was loaded again behind the camera, and the photo with it is gone: say so, once.
  function lostShot() {
    var s = null;
    if (Cap.out) return;
    try { s = JSON.parse(localStorage.getItem(SHOT_KEY)); } catch (e) { s = null; }
    if (!s) return;
    shotBack();
    if (Date.now() - s.at < SHOT_MS) toast('The photo did not come back. Take it again?', 'Photo', function () { openCamera(s.to); }, 12000);
  }
  function keepPhotos(list, which) {
    var cam = which === 'cam', to = Cap.to || barScope(), from = location.hash; Cap.to = null;
    loadCss();
    toast(cam ? 'Keeping the photo...' : 'Keeping ' + plural(list.length, 'photo') + ' on this phone...', null, null, 60000);
    load().then(function () {
      return importPhotos(list, { project: to.project || null, part: to.part || null, invitation: to.invitation || null, camera: cam }, function (i, n) { if (n > 1) toast('Keeping photo ' + i + ' of ' + n + '...', null, null, 60000); });
    }).then(function (r) {
      var one = cam || !to.part && r.added.length === 1 ? r.added[0] : null, bits = [];
      if (cam && r.failed) { shotFailed(list[0], r.lastError); return; }
      if (cam && r.added[0] && !r.added[0].place) findPlace(r.added[0]);
      if (r.added.length) bits.push(plural(r.added.length, 'photo') + ' kept');
      if (!cam && r.added.length && r.located < r.added.length) bits.push((r.added.length - r.located) + ' without a place: add one from the photo');
      if (r.moved) bits.push(plural(r.moved, 'photo') + ' from the journal added here');
      if (r.skipped) bits.push(r.skipped + ' already in the journal');
      if (r.failed) bits.push(r.failed + ' could not be read' + (r.lastError ? ' (' + r.lastError + ')' : ''));
      // Only move on if the user is still where they started. Keep says by itself that the photo is kept; a message would lie over its field.
      if (cam && one && location.hash === from) { if (toastEl) toastEl.classList.remove('pj-in'); location.hash = href('keep/' + one.id); return; }
      toast(bits.join('. ') + '.');
      if (location.hash !== from) return;
      if (one) location.hash = href('e/' + one.id); else if (M.root && M.root.isConnected) render();
    }).catch(function (err) { if (cam) shotFailed(list[0], err && err.message); else toast('Could not keep the photos: ' + (err && err.message || err)); });
  }
  // The full-size file comes after the photo is safe, in a save of its own: on a full phone only this part is missing.
  // Until the app is closed Keep can still send the file to Photos (Cap.full).
  function keepFull(e, f) {
    return f.arrayBuffer().then(function (buf) {
      var rec = JSON.parse(JSON.stringify(e)); rec.media.orig = buf.byteLength;
      return tx(['media', 'entries'], 'readwrite', function (t) {
        t.objectStore('media').put({ id: e.id + ':orig', buf: buf, mime: f.type || 'image/jpeg' });
        t.objectStore('entries').put(rec);
      }).then(function () { e.media.orig = buf.byteLength; });
    }).catch(function (err) { Cap.full = { id: e.id, file: f }; if (window.console) console.warn('Journal, full-size file:', err && err.message); });
  }
  // The photo is still in memory: it can go to Photos instead of being lost.
  function shotFailed(file, why) {
    var can = canSend(file);
    toast('The photo was not kept' + (why ? ' (' + why + ')' : '') + '.' + (can ? ' Save it to Photos now.' : ''), can ? 'Save to Photos' : null, function () { navigator.share({ files: [file] }).catch(function () { shotFailed(file, why); }); }, 60000);
  }
  function canSend(file) { try { return !!(file && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; } }
  function bindCapture() {
    capInput('cam'); capInput('lib');
    qa('[data-cap]').forEach(function (b) {
      on(b, 'click', function () { if (b.getAttribute('data-cap') === 'cam') openCamera(barScope()); else { Cap.to = barScope(); capInput('lib').click(); } });
    });
  }

  function sheet(list, opts) {
    opts = opts || {};
    if (!list.length && !opts.slots) return '';
    var nums = opts.nums, two = opts.two != null ? opts.two : multi(list);
    var cells = list.map(function (e, i) {
      var n = pad(nums ? nums[e.id] : i + 1);
      var label = kindName(e) + ' ' + n + ', ' + hm(e.at) + (two ? ', by ' + person(authorId(e)).name : '') + (e.title ? ', ' + e.title : '');
      var inner;
      var big = opts.lead === e.id;
      if (e.kind === 'photo') inner = '<canvas data-thumb="' + esc(e.id) + '"' + (big ? ' data-which="main"' : '') + ' data-cover></canvas>';
      else if (e.kind === 'sound') inner = waveSvg(e.media && e.media.peaks) + '<span class="pj-dur">' + mmss(e.media && e.media.dur) + '</span>';
      else inner = '<span class="pj-w">' + esc(((e.title ? e.title + '. ' : '') + (e.text || '')).slice(0, 140)) + '</span>';
      return '<a class="pj-cell pj-k-' + e.kind + (two ? ' pj-by' : '') + (big ? ' pj-lead' : '') + '" href="' + href('e/' + e.id) + '" aria-label="' + esc(label) + '">' + inner +
        (two ? auTag(authorId(e)) : '') + '<span class="pj-n">' + n + '</span><span class="pj-t">' + hm(e.at) + '</span></a>';
    });
    // The lead picture stands first and large; the others follow in their order.
    if (opts.lead) list.forEach(function (e, i) { if (e.id === opts.lead) cells.unshift(cells.splice(i, 1)[0]); });
    var roles = opts.roles || [];
    if (opts.slots && opts.slots > list.length) for (var k = list.length; k < opts.slots; k++) {
      var ro = roles[k];
      cells.push('<span class="pj-cell pj-empty"' + (ro ? '' : ' aria-hidden="true"') + '>' + (ro ? '<span class="pj-role"><b>' + esc(ro.role) + '</b> ' + esc(ro.text) + '</span>' : '') + '<span class="pj-n">' + pad(k + 1) + '</span></span>');
    }
    return '<div class="pj-sheet' + (opts.lead ? ' pj-led' : '') + '">' + cells.join('') + '</div>';
  }
  function leadOf(list) { var p = list.filter(function (e) { return e.kind === 'photo'; }).pop(); return p ? p.id : null; }
  function segs(done, total) {
    var s = '';
    for (var i = 0; i < total; i++) s += '<i' + (i < done ? ' class="pj-on"' : '') + '></i>';
    return '<div class="pj-segs" aria-label="' + done + ' of ' + total + '"><span class="pj-segbar">' + s + '</span><span class="pj-num">' + pad(Math.min(done, 99)) + '/' + pad(total) + '</span></div>';
  }
  function counts(list) {
    var c = { photo: 0, sound: 0, words: 0 };
    list.forEach(function (e) { c[e.kind]++; });
    var out = [];
    if (c.photo) out.push(plural(c.photo, 'photo'));
    if (c.sound) out.push(plural(c.sound, 'sound'));
    if (c.words) out.push(plural(c.words, 'note'));
    return out.join(dot()) || 'Nothing yet';
  }
  function walked(list) {
    var pts = list.filter(function (e) { return e.place; }), d = 0;
    for (var i = 1; i < pts.length; i++) { var s = km(pts[i - 1].place, pts[i].place); if (s < 30) d += s; }
    return d;
  }
  function placeOfList(list) {
    var tally = {};
    list.forEach(function (e) { var c = cityOf(e.place); if (c) tally[c.name] = (tally[c.name] || 0) + 1; });
    return Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }).join(' and ');
  }
  // Entries written on this phone and not in a file yet (the other person's are on their own phone).
  function unexported() { var t = S.meta.lastExport || 0; return live().filter(function (e) { return isMine(e) && (e.updatedAt || 0) > t; }); }

  function sparkFor(media) {
    var sp = (S.prompts && S.prompts.sparks) || [];
    var list = media ? sp.filter(function (s) { return s.media === media; }) : sp;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  // ------------------------------------------------------------------ Prompts: one question at a time, made on this phone. Without the engine the sparks stand in.
  var asked = {}, nextAsk = null, looks = {};
  function hasEngine() { return !!(window.PocketPrompts || M.opts.prompts); }
  // The question that was tapped goes with the person to the screen that answers it. Only its id is kept: the text may name a place.
  // Today can hand one over too: window.PocketAsk = { id, text }, used once.
  function takeAsk(media) {
    var a = nextAsk, w = window.PocketAsk; nextAsk = null; window.PocketAsk = null;
    if (w && typeof w.text === 'string' && w.text) return { id: /^[a-z0-9-]{1,40}$/i.test(w.id) ? w.id : null, text: w.text.slice(0, 120) };
    return a && a.media === media ? a : null;
  }
  function lookOf(e, P) {
    if (!looks[e.id]) looks[e.id] = thumbBitmap(e.id).then(function (b) { return b ? P.look(b) : null; }).catch(function () { delete looks[e.id]; return null; });
    return looks[e.id];
  }
  function dayFor(P) {
    var today = dayKey(Date.now()), l = live().filter(function (e) { return e.day === today; });
    return l.reduce(function (p, e) {
      return p.then(function (out) { return (e.kind === 'photo' ? lookOf(e, P) : Promise.resolve(null)).then(function (k) { return out.concat({ id: e.id, ms: e.at, kind: e.kind, look: k, place: e.place }); }); });
    }, Promise.resolve([]));
  }
  // -> Promise of a function: step -> prompt or null. null as a whole when there is no engine or it cannot answer.
  function asker(moment) {
    return engine().then(function (r) {
      if (!r) return null;
      return (moment === 'evening' ? dayFor(r.P) : Promise.resolve([])).then(function (day) { return r.P.context(Object.assign({ ms: Date.now(), day: day }, whereNow())); })
        .then(function (c) { return function (step) { return r.P.pick(r.d, c, moment, step); }; });
    }).catch(function (err) { if (window.console) console.warn('Journal prompts:', err && err.message); return null; });
  }
  function bindSpark(spark) {
    var t = q('#pj-spark-text'), now = spark, step = 0, ask = null;
    if (!t) return;
    var show = function (p) { now = p; t.textContent = p.text; };
    nextAsk = null;
    on(q('#pj-spark-new'), 'click', function () { step++; var p = (ask && ask(step)) || sparkFor(); if (p) { show(p); pulse(t); } });
    on(t, 'click', function () {
      if (now.media === 'photo') { openCamera({}); return; }
      nextAsk = now; go(now.media === 'sound' ? 'new/sound' : 'new/words');
    });
    if (!hasEngine()) return;
    asker(new Date().getHours() >= 18 && live().some(function (e) { return e.day === dayKey(Date.now()); }) ? 'evening' : 'before').then(function (f) {
      if (!t.isConnected) return;
      ask = f; var p = f && f(step); if (p) show(p);
      t.classList.remove('pj-waiting');
    });
  }

  // ------------------------------------------------------------------ Home
  // ------------------------------------------------------------------ The new look (html data-look="v2"): what stands in another order
  function v2() { return document.documentElement.getAttribute('data-look') === 'v2'; }
  function dot() { return v2() ? ', ' : ' · '; }   // what stands between two facts on a line
  var AU2 = { 0: '#DCE6FF', 1: '#DCE6FF', 2: '#8FA6E8', 3: '#A9B9E4' };
  // A walk is something a person did, so its line is red; a second person's is the same red mixed with the paper. Playing a day has its own dark ground.
  function lineInk(k) {
    var cs = getComputedStyle(document.querySelector('.pj-theatre') || M.root || document.documentElement);
    var rgb = function (n, d) { var v = cs.getPropertyValue(n).trim(); return (/^#[0-9a-f]{6}$/i.test(v) ? v : d).match(/[0-9a-f]{2}/gi).map(function (h) { return parseInt(h, 16); }); };
    var red = rgb('--pj-red', '#C4230F'), bg = rgb('--pj-bg', '#F2F5F7'), f = k > 1 ? 0.7 : 1;
    return '#' + red.map(function (v, i) { return ('0' + Math.round(v * f + bg[i] * (1 - f)).toString(16)).slice(-2); }).join('');
  }
  function addToday(scope) {
    if (!v2() || scope !== dayKey(Date.now()) || live().some(function (e) { return e.day === scope; })) return;
    M.root.insertAdjacentHTML('beforeend', captureBar(null).replace('pj-bar4', 'pj-bar4 pj-inplace')); bindCapture();
  }
  // The Journal: the last photograph of today edge to edge, its hour and Make, the question, today's frames, then the days.
  function homeNew(o) {
    var lead = byId(leadOf(pick(o.today))), n = o.today.length;
    var shot = lead ? '<a class="pj-photo pj-homeshot" href="' + href('e/' + lead.id) + '" aria-label="' + esc('Photo, ' + hm(lead.at)) + '"><canvas data-thumb="' + esc(lead.id) + '" data-which="main" data-cover></canvas></a>' : '';
    var line = n ? '<p class="pj-from pj-acts2"><a href="' + href('day/' + o.day) + '">' + (lead ? hm(lead.at) + ', ' : '') + counts(o.today) + '</a>' + (canMake(o.today) ? '<a href="#/make/' + o.day + '">Make</a>' : '') + '</p>' : '';
    var early = !!(n && (o.first || multi(o.today)) && window.innerHeight < 700);
    return '<h1 class="pj-date"><span class="pj-sr">Journal, </span>' + esc(dayLong(o.day)) + '</h1><span class="pj-sr" id="pj-status"></span>' + o.rec + o.first + (early ? o.spark : '') + shot + line + whoChips(o.today) +
      (early ? '' : n ? o.spark : '<div class="pj-frame0">' + o.spark + '</div>' + captureBar(null).replace('pj-bar4', 'pj-bar4 pj-inplace')) +
      (n > 1 || n && !lead ? '<div class="pj-roll">' + sheet(pick(o.today), { nums: numbersOf(o.today), two: multi(o.today) }) + '</div>' : '') +
      o.days + o.rest + (n ? captureBar(null) : '');
  }
  function renderHome() {
    var L = live(), today = dayKey(Date.now());
    var todayList = L.filter(function (e) { return e.day === today; });
    var days = {};
    L.forEach(function (e) { (days[e.day] = days[e.day] || []).push(e); });
    var dayKeys = Object.keys(days).sort().reverse();
    var un = unexported();
    var evening = new Date().getHours() >= 18;
    var remind = '';
    if (un.length) {
      remind = '<section class="pj-remind' + (evening || un.length >= 12 ? ' pj-strong' : '') + '"><h2 class="pj-h3">' + plural(un.length, 'entry', 'entries') + ' not exported' + (v2() ? '' : ' yet') + '</h2>' +
        '<a class="pj-btn pj-primary" href="' + href('export/new') + '">Export' + (v2() ? '' : un.length === todayList.filter(isMine).length ? ' today' : ' what is new') + '</a></section>';
    } else if (L.length) {
      remind = '<p class="pj-quiet pj-okline">Exported' + (S.meta.lastExport ? ' ' + dayShort(dayKey(S.meta.lastExport)) + ', ' + hm(S.meta.lastExport) : '') + '</p>';
    }
    var recBanner = Rec ? '<a class="pj-recnow" href="' + href('new/sound') + '">Recording now. Open the recorder</a>' : '';
    var spark = sparkFor();
    var sparkHtml = spark ? '<section class="pj-spark' + (L.length ? '' : ' pj-fresh') + '"><button type="button" class="pj-statement' + (hasEngine() ? ' pj-waiting' : '') + '" id="pj-spark-text">' + esc(spark.text) + '</button><button type="button" class="pj-btn pj-ghost" id="pj-spark-new">Another</button></section>' : '';
    var projRows = S.projects.filter(function (p) { return !p.deletedAt && p.kind !== 'duet'; }).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); }).slice(0, 4).map(projRow).join('');
    var daysHtml = (dayKeys.length ? '<h2>Days</h2><div class="pj-rows">' + dayKeys.map(function (k) {
        var l = days[k], pl = placeOfList(l);
        return '<a class="pj-rowlink" href="' + href('day/' + k) + '"><span class="pj-rt">' + esc(dayLong(k)) + '</span><span class="pj-rs">' + (pl ? esc(pl) : counts(l)) + '</span>' + stripOf(l) + '</a>';
      }).join('') + '</div>' : ''),
      restHtml = '<h2>Projects</h2>' + (projRows ? '<div class="pj-rows">' + projRows + '</div>' : '') +
      '<a class="pj-btn pj-full" href="' + href('projects') + '">' + (projRows ? 'All projects and ideas' : 'Start a project') + '</a>' +
      footer();
    if (v2()) M.root.innerHTML = homeNew({ day: today, today: todayList, rec: recBanner, first: un.length && (evening || un.length >= 12) ? remind : '', spark: sparkHtml, days: daysHtml,
      rest: '<h2><a class="pj-hlink" href="' + href('week') + '">This week</a></h2>' + weekStrip() + restHtml.replace('<section class="pj-foot">', '<div class="pj-rows pj-two">' + togetherRow() + duetRow() + '</div>' + (un.length && (evening || un.length >= 12) ? '' : remind) + '<section class="pj-foot">') });
    else M.root.innerHTML = head('Journal', esc(dayLong(today)) + dot() + (todayList.length ? counts(todayList) : 'nothing yet')) +
      recBanner + (un.length && (evening || un.length >= 12) ? remind : '') +
      (todayList.length ? whoChips(todayList) + sheet(pick(todayList), { nums: numbersOf(todayList), two: multi(todayList), lead: leadOf(pick(todayList)) }) +
        '<div class="' + (canMake(todayList) ? 'pj-row3 pj-acts"><a class="pj-btn" href="#/make/' + today + '">Make</a>' : 'pj-row2 pj-acts">') + '<a class="pj-btn" href="' + href('day/' + today) + '">Read</a><a class="pj-btn" href="' + href('play/' + today) + '">Play</a></div>'
        : '') +
      sparkHtml + '<div class="pj-rows pj-two">' + togetherRow() + duetRow() + '</div>' + (un.length && (evening || un.length >= 12) ? '' : remind) +
      '<h2><a class="pj-hlink" href="' + href('week') + '">This week</a></h2>' + weekStrip() +
      daysHtml +
      restHtml + captureBar(null);
    paintAll(M.root); bindCapture(); bindFooter(); bindWho();
    bindSpark(spark); if (v2()) clearHeading();
  }
  function clearHeading() {
    var bar = q('.pj-bar4:not(.pj-inplace)'), shot = q('.pj-homeshot'), roll = q('.pj-roll'); if (!bar || !window.ResizeObserver) return;
    var ro = new ResizeObserver(function () { requestAnimationFrame(fit); }), fit = function () {
      if (!bar.isConnected) { ro.disconnect(); return; }
      if (window.scrollY > 0) return;
      var hs = qa('h2'); hs.forEach(function (h) { h.style.marginTop = ''; });
      var top = bar.getBoundingClientRect().top, half = hs.filter(function (h) { var b = h.getBoundingClientRect(); return b.top < top && b.bottom > top; })[0];
      if (half) half.style.marginTop = Math.ceil(parseFloat(getComputedStyle(half).marginTop) + top - half.getBoundingClientRect().top + 8) + 'px';
    };
    [shot, roll, q('.pj-spark')].filter(Boolean).forEach(function (x) { ro.observe(x); }); later(function () { ro.disconnect(); });
  }
  function stripOf(l) {
    var p = l.filter(function (e) { return e.kind === 'photo'; }); if (!p.length) return '';
    return '<span class="pj-strip">' + p.slice(-5).map(function (e) { return '<canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>'; }).join('') + '</span>';
  }
  function projRow(p) {
    var l = live().filter(function (e) { return e.project === p.id; });
    return '<a class="pj-rowlink" href="' + href('p/' + p.id) + '"><span class="pj-rt">' + esc(p.title) + '</span><span class="pj-rs">' + counts(l) + '</span>' +
      (p.count ? segs(Math.min(l.length, p.count), p.count) : '') + '</a>';
  }
  function footer() {
    var del = S.entries.filter(function (e) { return e.deletedAt; }).length;
    return '<section class="pj-foot"><p class="pj-quiet" id="pj-store"></p>' +
      '<div class="pj-rows">' +
      (live().length ? '<a class="pj-rowlink" href="' + href('export/all') + '"><span class="pj-rt">Back up everything</span></a>' : '') + origsRow() +
      '<label class="pj-rowlink pj-restore"><input type="file" accept=".zip,application/zip,.json" class="pj-restore-file"><span class="pj-rt">Restore a backup</span></label>' +
      (del ? '<a class="pj-rowlink" href="' + href('trash') + '"><span class="pj-rt">Recently deleted</span><span class="pj-rs">' + plural(del, 'entry', 'entries') + ' you can bring back</span></a>' : '') +
      '</div></section>';
  }
  // How many walks are kept, mine and the other person's.
  function walkCount() { return withTrace(function (T) { return T.list().then(function (l) { return l.length; }); }, 0); }
  function bindFooter() {
    var keep = q('.pj-foot .pj-rows');
    if (keep && !live().length) walkCount().then(function (n) { if (n && keep.isConnected) keep.insertAdjacentHTML('afterbegin', '<a class="pj-rowlink" href="' + href('export/all') + '"><span class="pj-rt">Back up everything</span></a>'); });
    var st = q('#pj-store');
    if (st && live().length && navigator.storage && navigator.storage.estimate) {
      Promise.all([navigator.storage.estimate(), askPersist()]).then(function (r) {
        if (!st.isConnected) return;
        st.textContent = mb(r[0].usage || 0) + ' used' + (r[1] ? ', protected from clean-up' : '');
      }).catch(function () {});
    }
    var rf = q('.pj-restore-file');
    on(rf, 'change', function () { var f = rf.files && rf.files[0]; rf.value = ''; if (f) restoreBackup(f); });
  }
  function pulse(el) { if (calm() || !el || !el.animate) return; el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2,0,0,1)' }); }

  // ------------------------------------------------------------------ Day: read from top to bottom, nothing to open
  // Photographs in full with their words and sounds under them, in the order of the day. A sound that belongs to a photo stands with it.
  // Make opens on something: a photo or a sound that is mine and not "Only for me", the studio's own rule.
  function canMake(list) { return list.some(function (e) { return shareable(e) && (e.kind === 'photo' || e.kind === 'sound'); }); }
  function inMake(list) { return v2() && canMake(list) && list.some(function (e) { return isMine(e) && !e.deletedAt && !e.onlyMe && (e.kind === 'photo' || (e.kind === 'words' || e.kind === 'note') && (e.text || e.title)); }); }   // Make then shows Arrange in its own row (studio.js, the same test)
  function arrange() { return v2() ? 'Arrange' : 'Frame'; }
  function renderDay(key) {
    var full = live().filter(function (e) { return e.day === key; }), list = pick(full), two = multi(full), nums = numbersOf(full), ids = {};
    list.forEach(function (e) { if (e.kind === 'photo') ids[e.id] = []; });
    list.forEach(function (e) { if (e.kind === 'sound' && ids[e.about]) ids[e.about].push(e); });
    var own = list.filter(function (e) { return !(e.kind === 'sound' && ids[e.about]); });
    M.root.innerHTML = head(dayLong(key), esc(placeOfList(list)), [href(''), 'Journal']) + whoChips(full) +
      (list.length ? '<a class="pj-dayline" id="pj-dayline" href="' + href('map/' + key) + '" aria-label="The walk of the day, on the map"' + (lineOf(list).length > 1 ? '' : ' hidden') + '></a>' +
        '<div class="pj-dayread">' + own.map(function (e) { return dayItem(e, ids[e.id] || [], nums, two); }).join('') + '</div>' +
        (canMake(full) ? '<a class="pj-btn pj-primary pj-full" href="#/make/' + key + '">Make</a>' : '') +
        '<div class="' + (inMake(full) ? 'pj-row2' : 'pj-row3') + ' pj-acts"><a class="pj-btn" href="' + href('play/' + key) + '">Play</a>' + (inMake(full) ? '' : '<a class="pj-btn" href="' + href('frame/' + key) + '">' + arrange() + '</a>') + '<a class="pj-btn" href="' + href('export/' + key) + '">Export</a></div>' +
        '<p class="pj-meta" id="pj-sum">' + esc([counts(list), kmText(list)].filter(Boolean).join(dot())) + '</p>'
        : '<p class="pj-quiet">Nothing on this day.</p>');
    bindWho(); bindDaySounds(); paintNear(M.root);
    realFor(list).then(function (real) {
      var box = q('#pj-dayline'); if (!box || !box.isConnected || M.path !== 'day/' + key) return;
      var svg = daySvg(list, real); box.innerHTML = svg; box.hidden = !svg;
      if (hasReal(real)) q('#pj-sum').textContent = [counts(list), kmText(list, real)].filter(Boolean).join(dot());
    });
  }
  function dayItem(e, sounds, nums, two) {
    var n = pad(nums[e.id]), words = (e.title ? '<h2 class="pj-itemtitle">' + esc(e.title) + '</h2>' : '') + (e.text ? '<p class="pj-itemtext">' + esc(e.text) + '</p>' : '') + (isMine(e) && e.feelings && e.feelings.length ? '<p class="pj-quiet pj-itemfeel">' + esc(e.feelings.join(', ')) + '</p>' : ''), to = href('e/' + e.id);
    var line = '<a class="pj-itemline" href="' + to + '" aria-label="' + esc(kindName(e) + ' ' + n + ', ' + hm(e.at) + (two ? ', by ' + person(authorId(e)).name : '')) + '"><span class="pj-num">' + n + '</span>' + (two ? auTag(authorId(e)) : '') + '<span class="pj-num pj-itemtime">' + hm(e.at) + '</span></a>';
    var shot = e.kind === 'photo' ? '<a class="pj-photo pj-k-photo" href="' + to + '" tabindex="-1" aria-hidden="true"><canvas data-near="' + esc(e.id) + '"' + (e.media && e.media.w ? ' width="' + (+e.media.w) + '" height="' + (+e.media.h) + '"' : '') + '></canvas></a>' : '';
    return '<article class="pj-item pj-item-' + e.kind + '">' + shot + line + (e.kind === 'sound' ? daySound(e) : '') + words + sounds.map(daySound).join('') + '</article>';
  }
  function daySound(e) {
    var d = mmss(e.media && e.media.dur);
    return '<button type="button" class="pj-daysound" data-play="' + esc(e.id) + '" data-dur="' + d + '" aria-label="Play the sound, ' + d + '"><span class="pj-daywave">' + waveSvg(e.media && e.media.peaks) + '<span class="pj-playhead" aria-hidden="true"></span></span><span class="pj-num">' + d + '</span></button>';
  }
  function bindDaySounds() {
    var idle = function (b) { b.querySelector('.pj-playhead').style.transform = 'scaleX(0)'; b.lastChild.textContent = b.getAttribute('data-dur'); b.setAttribute('aria-label', 'Play the sound, ' + b.getAttribute('data-dur')); };
    qa('[data-play]').forEach(function (b) {
      on(b, 'click', function () {
        var again = Play.id === b.getAttribute('data-play');
        stopSound(); qa('[data-play]').forEach(idle);
        if (again) return;
        b.setAttribute('aria-label', 'Stop the sound');
        playSound(b.getAttribute('data-play'), function (f, s) { b.querySelector('.pj-playhead').style.transform = 'scaleX(' + f + ')'; b.lastChild.textContent = mmss(s); }, function () { idle(b); }).catch(function (err) { idle(b); toast(err.message); });
      });
    });
  }
  // A day of 40 photographs is too much for the phone's memory at once: each is drawn when it comes near the screen, one at a time,
  // and let go again when it is far away.
  function paintNear(rootEl) {
    var row = Promise.resolve(), near = new Set();
    var io = new IntersectionObserver(function (seen) {
      seen.forEach(function (s) {
        var cv = s.target;
        if (!s.isIntersecting) { if (near.delete(cv) && cv.classList.contains('pj-painted')) { cv.classList.remove('pj-painted'); cv.width = 1; cv.height = 1; } return; }
        near.add(cv);
        row = row.then(function () { return near.has(cv) && cv.isConnected ? thumbBitmap(cv.getAttribute('data-near'), 'main') : null; }).then(function (b) { if (!b) return; if (near.has(cv)) paint(cv, b, false); if (b.close) b.close(); }).catch(function () { /* the frame stays empty, the entry still opens */ });
      });
    }, { rootMargin: '900px 0px' });
    Array.prototype.forEach.call(rootEl.querySelectorAll('canvas[data-near]'), function (cv) {
      var w = +cv.getAttribute('width'), h = +cv.getAttribute('height'); if (w && h) cv.parentNode.style.aspectRatio = w + ' / ' + h;
      cv.width = 1; cv.height = 1; io.observe(cv);
    });
    later(function () { io.disconnect(); near.clear(); });
  }
  // The walk as one line: solid where it was recorded, dashed where it only joins one entry to the next.
  function daySvg(list, real) {
    var W = 360, H = 150, P = 10, ws = walksOf(list, real), dots = list.filter(function (e) { return e.place; }).map(function (e) { return [e.place.lon, e.place.lat]; });
    Object.keys(real).forEach(function (a) { if (!ws.some(function (w) { return w.a === a; })) ws.push({ a: a, c: auColor(0), runs: real[a].reduce(function (c, w) { return c.concat(w.runs); }, []) }); });
    var lines = []; ws.forEach(function (w) { (w.runs || [w.coords]).forEach(function (r) { if (r.length > 1) lines.push({ r: r, c: w.c, solid: !!w.runs }); }); });
    if (!lines.length) return '';
    var all = lines.reduce(function (c, l) { return c.concat(l.r); }, dots), k = Math.cos(all[0][1] * Math.PI / 180), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    all.forEach(function (p) { x0 = Math.min(x0, p[0] * k); x1 = Math.max(x1, p[0] * k); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    if (Math.max(x1 - x0, y1 - y0) < 0.0003) return ''; // under about 30 m there is no walk to draw
    var s = Math.min((W - 2 * P) / (x1 - x0 || 1e-9), (H - 2 * P) / (y1 - y0 || 1e-9)), ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
    var at = function (p) { return (ox + (p[0] * k - x0) * s).toFixed(1) + ' ' + (oy + (y1 - p[1]) * s).toFixed(1); };
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + lines.map(function (l) { return '<path d="M' + l.r.map(at).join('L') + '" fill="none" stroke="' + esc(multi(list) && l.c || 'currentColor') + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"' + (l.solid ? '' : ' stroke-dasharray="1 6"') + '/>'; }).join('') +
      dots.map(function (p) { var c = at(p).split(' '); return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="4" fill="currentColor"/>'; }).join('') + '</svg>';
  }

  // ------------------------------------------------------------------ Entry editor
  var TAGS = ['light', 'shadow', 'people', 'doors', 'blue', 'colour', 'wind', 'water', 'market', 'night', 'mountain', 'hands', 'sound', 'texture'];
  function renderEntry(id) {
    var e = byId(id);
    if (!e || e.deletedAt) { M.root.innerHTML = head('Not found', 'This entry is not in the journal (it may be in Recently deleted).', [href(''), 'Journal']); return; }
    var L = live(), sameDay = L.filter(function (x) { return x.day === e.day; }), n = sameDay.indexOf(e) + 1;
    var proj = e.project ? projById(e.project) : null;
    var back = proj && proj.kind === 'duet' ? [href('duet' + (e.part ? '/' + e.part : '')), proj.title] : proj ? [href('p/' + proj.id), proj.title] : [href('day/' + e.day), dayLong(e.day)];
    if (!isMine(e)) { renderTheirs(e, n, back); return; }
    if (/^new\//.test(M.opts.path || '')) back = fromStop(e.project) || back; // still the opening that made it: go(..., true) does not mount again
    var media = mediaHtml(e);
    var looks = (S.looks || []);
    var lookChips = '<div class="pj-chips pj-looks8" role="group" aria-label="Look">' + ['', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map(function (c) {
      var l = looks.filter(function (x) { return x.slot === c; })[0];
      return '<button type="button" class="pj-chip" data-look="' + c + '" aria-pressed="' + ((e.look || '') === c) + '"' + (l ? ' title="' + esc(l.name) + '"' : '') + '>' + (c || 'None') + '</button>';
    }).join('') + '</div><p class="pj-quiet pj-fine" id="pj-lookname">' + esc(e.look || !v2() ? lookName(e.look) : '') + '</p>';
    var life = e.life || {};
    var plate = '<div class="pj-life">' + ['A', 'I', 'F', 'E'].map(function (k) {
      return '<label class="pj-lifecell"><span class="pj-badge pj-b-' + k + '">' + k + '</span><input class="pj-lifein" data-k="' + k + '" value="' + esc(life[k] || '') + '" placeholder="' + esc(LIFE_HINT[k]) + '" aria-label="' + LIFE_NAME[k] + '" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>';
    }).join('') + '</div>';
    var mission = e.mission || (proj && proj.missions && proj.missions[0]);
    var mis = mission && S.missions ? S.missions.filter(function (m) { return m.n === mission; })[0] : null;
    var projOpts = '<option value="">No project</option>' + S.projects.filter(function (p) { return !p.deletedAt; }).map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === e.project ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('');
    var ph = { photo: 'What did you see? Why this frame?', sound: 'Where were you? What is in the sound?', words: 'Write what is in front of you: one sentence is enough.' }[e.kind];
    M.root.innerHTML = backLink(back) +
      '<div class="pj-head pj-head-entry"><h1 class="pj-kind">' + kindName(e) + ' ' + pad(n) + '</h1><span class="pj-status" id="pj-status"></span></div>' +
      media +
      '<input class="pj-title" id="pj-title" value="' + esc(e.title) + '" placeholder="Title" aria-label="Title" autocomplete="off">' +
      '<p class="pj-meta" id="pj-when">' + esc(dayShort(e.day) + ', ' + hm(e.at)) + (cityOf(e.place) ? dot() + esc(cityOf(e.place).name) : '') + '</p>' +
      '<textarea class="pj-text" id="pj-text" rows="' + (e.kind === 'words' ? 7 : 3) + '" placeholder="' + esc(asked[e.id] || ph) + '" aria-label="Note">' + esc(e.text) + '</textarea>' +
      '<label class="pj-lbl" for="pj-tags">Tags</label><input class="pj-input" id="pj-tags" value="' + esc((e.tags || []).join(', ')) + '" placeholder="light, doors, wind" autocomplete="off" autocapitalize="none">' +
      '<div class="pj-chips pj-tagchips">' + TAGS.map(function (t) { return '<button type="button" class="pj-chip pj-small" data-tag="' + t + '" aria-pressed="' + ((e.tags || []).indexOf(t) >= 0) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<span class="pj-lbl">Place</span><p class="pj-place" id="pj-place">' + esc(placeLine(e.place)) + '</p>' +
      '<div class="pj-row3"><button type="button" class="pj-btn" id="pj-here">Where I am</button><a class="pj-btn" href="' + href('place/' + e.id) + '">On the map</a><button type="button" class="pj-btn pj-ghost" id="pj-noplace"' + (e.place ? '' : ' disabled') + '>Clear</button></div>' +
      '<div id="pj-onwalk"></div>' +
      '<span class="pj-lbl">Look</span>' + lookChips +
      '<span class="pj-lbl">Settings used</span>' + plate +
      (mis ? '<button type="button" class="pj-btn pj-ghost pj-full" id="pj-usemission">Use mission ' + mis.n + ' settings</button>' : '') +
      (!mis && proj && proj.life ? '<button type="button" class="pj-btn pj-ghost pj-full" id="pj-useproj">Use the series settings (' + esc([proj.life.L, proj.life.A].filter(Boolean).join(', ')) + ')</button>' : '') +
      '<label class="pj-lbl" for="pj-proj">Project</label><span class="pj-pick"><select class="pj-input" id="pj-proj">' + projOpts + '</select></span>' +
      (proj && proj.kind === 'duet' && duetDef() ? '<label class="pj-lbl" for="pj-part">Instruction</label><span class="pj-pick"><select class="pj-input" id="pj-part"><option value="">None yet</option>' + duetDef().days.map(function (d) { return '<option value="' + d.n + '"' + (d.n === e.part ? ' selected' : '') + '>' + d.n + '. ' + esc(d.title) + '</option>'; }).join('') + '</select></span>' : '') +
      '<label class="pj-lbl" for="pj-time">Time</label><input class="pj-input pj-num" id="pj-time" type="datetime-local" value="' + localIso(e.at) + '">' +
      (me() ? '<label class="pj-toggle pj-onlyme"><input type="checkbox" id="pj-onlyme"' + (e.onlyMe ? ' checked' : '') + '> Only for me</label>' : '') +
      '<div class="pj-row2 pj-endrow"><a class="pj-btn" href="' + href('map/' + e.day) + '">See the day on the map</a><button type="button" class="pj-btn pj-danger" id="pj-del">Delete</button></div>';
    statusEl = q('#pj-status');
    if (e.kind === 'photo') {
      var box = q('.pj-photo');
      if (e.media && e.media.w && e.media.h) box.style.aspectRatio = e.media.w + ' / ' + e.media.h;
      paintAll(M.root);
    }
    var edit = function (fn, fields) { fn(e); saveEntry(e, false, fields); };
    on(q('#pj-title'), 'input', function (ev) { edit(function (x) { x.title = ev.target.value; }, ['title']); });
    on(q('#pj-text'), 'input', function (ev) { edit(function (x) { x.text = ev.target.value; }, ['text']); });
    on(q('#pj-tags'), 'input', function (ev) { edit(function (x) { x.tags = splitTags(ev.target.value); }, ['tags']); syncTagChips(e); });
    qa('[data-tag]').forEach(function (b) {
      on(b, 'click', function () {
        var t = b.getAttribute('data-tag'), tags = (e.tags || []).slice(), i = tags.indexOf(t);
        if (i >= 0) tags.splice(i, 1); else tags.push(t);
        edit(function (x) { x.tags = tags; }, ['tags']); q('#pj-tags').value = tags.join(', '); syncTagChips(e);
      });
    });
    qa('[data-look]').forEach(function (b) {
      on(b, 'click', function () {
        var c = b.getAttribute('data-look') || null;
        edit(function (x) { x.look = c; }, ['look']);
        qa('[data-look]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        q('#pj-lookname').textContent = c || !v2() ? lookName(c) : ''; press(b);
      });
    });
    qa('.pj-lifein').forEach(function (inp) {
      on(inp, 'input', function () { edit(function (x) { x.life = x.life || {}; x.life[inp.getAttribute('data-k')] = inp.value.trim(); }, ['life']); });
    });
    on(q('#pj-usemission'), 'click', function () {
      edit(function (x) { x.life = { A: mis.life.A, I: mis.life.I, F: mis.life.F, E: mis.life.E }; x.look = mis.life.L || x.look; x.mission = mis.n; }, ['life', 'look', 'mission']);
      render();
    });
    on(q('#pj-useproj'), 'click', function () {
      var L = proj.life;
      edit(function (x) { x.life = { A: L.A || '', I: L.I || '', F: L.F || '', E: L.E || '' }; x.look = L.L || x.look; }, ['life', 'look']);
      render();
    });
    on(q('#pj-proj'), 'change', function (ev) { var was = e.project; edit(function (x) { x.project = ev.target.value || null; if (x.project !== was) x.part = null; }, ['project', 'part']); if (e.project === DUET || was === DUET) render(); });
    on(q('#pj-part'), 'change', function (ev) { edit(function (x) { x.part = +ev.target.value || null; }, ['part']); });
    on(q('#pj-time'), 'change', function (ev) {
      var t = new Date(ev.target.value).getTime(); if (!isFinite(t)) return;
      edit(function (x) { x.at = t; }, ['at']); q('#pj-when').textContent = dayShort(dayKey(t)) + ', ' + hm(t);
    });
    on(q('#pj-here'), 'click', function () {
      var b = q('#pj-here'); b.disabled = true; b.textContent = 'Finding you...';
      here().then(function (p) { edit(function (x) { x.place = p; }, ['place']); toast('Place added (within ' + p.acc + ' m).'); render(); },
        function (err) { toast(err.message); if (b.isConnected) { b.disabled = false; b.textContent = 'Where I am'; } });
    });
    on(q('#pj-noplace'), 'click', function () { var old = e.place; edit(function (x) { x.place = null; }, ['place']); render(); toast('Place cleared.', 'Undo', function () { e.place = old; saveEntry(e, true).then(render); }); });
    // The walk that was recorded may know where this was: one button, never done by itself.
    if (!e.place) offerWalk(e, function (p) { edit(function (x) { x.place = p; }, ['place']); toast('Place added from your walk.'); render(); });
    on(q('#pj-onlyme'), 'change', function (ev) { edit(function (x) { x.onlyMe = ev.target.checked; }, ['onlyMe']); });
    on(q('#pj-del'), 'click', function () { deleteEntry(e); });
    if (e.kind === 'sound') bindPlayer(e);
    // Leave: empty words are not worth keeping; everything else is already saved.
    // Only when really leaving this note (not on a redraw of it), and only if nothing at all was added.
    later(function () { flush(); if (M.path === 'e/' + e.id) return; if (e.kind === 'words' && isBlank(e) && !e.deletedAt) dropEntry(e); });
  }
  function mediaHtml(e) {
    var media = '';
    if (e.kind === 'photo') media = '<div class="pj-photo"><canvas data-thumb="' + esc(e.id) + '" data-which="main"></canvas></div>' +
      (e.media && e.media.name && isMine(e) ? '<p class="pj-quiet pj-fine">' + esc(e.media.name) + (e.media.camera ? dot() + esc(e.media.camera) : '') + '</p>' : '');
    if (e.kind === 'sound') media = '<div class="pj-player' + (v2() ? '' : ' instrument') + '"><div class="pj-wavebox">' + waveSvg(e.media && e.media.peaks, 'pj-wave pj-wave-big') + '<span class="pj-playhead" aria-hidden="true"></span></div>' +
      '<div class="pj-playrow"><button type="button" class="pj-btn pj-primary" id="pj-play">Play</button><span class="pj-num" id="pj-ptime">00:00 / ' + mmss(e.media && e.media.dur) + '</span></div>' +
      '<p class="pj-quiet pj-fine">No sound? Check the silent switch and the volume.</p></div>';
    return media;
  }
  function isBlank(e) { var lf = e.life || {}; return !e.title && !e.text && !(e.tags || []).length && !e.look && !Object.keys(lf).some(function (k) { return lf[k]; }); }
  function lookName(c) { if (!c) return 'No look picked'; var l = (S.looks || []).filter(function (x) { return x.slot === c; })[0]; return l ? c + ' ' + l.name + (l.best_for ? dot() + l.best_for : '') : c; }
  function splitTags(v) { return String(v || '').split(/[,;]+/).map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean).slice(0, 12); }
  function syncTagChips(e) { qa('[data-tag]').forEach(function (b) { b.setAttribute('aria-pressed', String((e.tags || []).indexOf(b.getAttribute('data-tag')) >= 0)); }); }
  function localIso(ms) { var d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function press(el) { if (calm() || !el.animate) return; el.animate([{ transform: 'scale(0.94)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'cubic-bezier(0.2,0,0,1)' }); }
  function bindPlayer(e) {
    var btn = q('#pj-play'), head = q('.pj-playhead'), t = q('#pj-ptime'), dur = e.media && e.media.dur || 0;
    var reset = function () { btn.textContent = 'Play'; head.style.transform = 'scaleX(0)'; t.textContent = '00:00 / ' + mmss(dur); };
    on(btn, 'click', function () {
      if (Play.id === e.id) { stopSound(); reset(); return; }
      btn.textContent = 'Stop';
      playSound(e.id, function (f, s) { head.style.transform = 'scaleX(' + f + ')'; t.textContent = mmss(s) + ' / ' + mmss(dur || Play.dur); }, reset)
        .catch(function (err) { reset(); toast(err.message); });
    });
  }
  function deleteEntry(e) {
    e.deletedAt = Date.now();
    saveEntry(e, true).then(function () {
      toast(kindName(e) + ' moved to Recently deleted.', 'Undo', function () { e.deletedAt = null; saveEntry(e, true).then(function () { go('e/' + e.id); }); });
      go(e.project === DUET && e.part ? 'duet/' + e.part : e.project ? 'p/' + e.project : 'day/' + e.day);
    });
  }
  function dropEntry(e) {
    S.entries = S.entries.filter(function (x) { return x !== e; });
    var w = readWip(); delete w[e.id]; writeWip(w);
    clearTimeout(timers[e.id]); delete timers[e.id]; delete pending[e.id];
    return tx(['entries', 'media'], 'readwrite', function (t) { t.objectStore('entries').delete(e.id); t.objectStore('media').delete(e.id + ':main'); t.objectStore('media').delete(e.id + ':thumb'); t.objectStore('media').delete(e.id + ':orig'); }).catch(function () {});
  }

  // ------------------------------------------------------------------ Keep: one photo, just kept, and what goes with it
  // iOS takes the position out of a photo taken from a web page, so the phone is asked instead.
  var finding = {};
  function findPlace(e) {
    finding[e.id] = 1;
    var done = function () { delete finding[e.id]; var row = document.getElementById('pj-addplace'); if (row && M.path === 'keep/' + e.id) row.hidden = !!e.place; keepFrom(e); };
    here(15000).then(function (p) { if (!e.place && !e.deletedAt && byId(e.id)) { e.place = p; saveEntry(e, false, ['place']); nameSoon(); } done(); }, done);
  }
  // The prompts engine, when the app has one: { P, d }. null without it, and the field asks its own question.
  function engine() {
    if (!window.PocketPrompts && !M.opts.prompts) return Promise.resolve(null);
    return (window.PocketPrompts ? Promise.resolve() : loadScript(site(M.opts.prompts))).then(function () { return window.PocketPrompts.load(); })
      .then(function (d) { return { P: window.PocketPrompts, d: d }; }).catch(function () { return null; });
  }
  // What the prompts may know without asking the phone: the place of something kept in the last half hour, else the town of the last day and a half.
  function whereNow() {
    var now = Date.now(), last = live().filter(function (e) { return isMine(e) && e.place && e.at <= now + 60000 && now - e.at < 36 * 3600000; }).sort(function (a, b) { return b.at - a.at; })[0], c = last && cityOf(last.place);
    return { place: last && now - last.at < 30 * 60000 ? last.place : null, town: c ? [c.lat, c.lon] : null };
  }
  function soundOf(e) { return live().filter(function (x) { return x.kind === 'sound' && x.about === e.id; }).pop() || null; }

  // Under the photograph: the place and the light, as the phone knows them. What it does not know is not there.
  var LIGHTS = { dawn: 'dawn', golden: 'golden light', blue: 'blue hour', night: 'night' };
  function keepFrom(e) {
    var row = q('#pj-from'); if (!row || M.path !== 'keep/' + e.id) return;
    var p = e.place, c = cityOf(p), l = p && window.PocketNow && window.PocketNow.light ? LIGHTS[window.PocketNow.light(e.at, p.lat, p.lon)] : '';
    row.firstChild.textContent = p ? p.label || (c ? c.name : '') : '';
    row.lastChild.textContent = hm(e.at) + (l ? ', ' + l : '');
  }
  function renderKeep(id) {
    var e = byId(id);
    if (!e || e.deletedAt || !isMine(e) || e.kind !== 'photo') { go(e ? 'e/' + id : '', true); return; }
    var asks = 'What did you see? Why this frame?';
    var keepMore = '<div class="pj-keepmore">' + (v2() ? '' : '<button type="button" class="pj-btn pj-full" id="pj-addsound"></button>') +
      '<div class="pj-feel" id="pj-feel" role="group" aria-label="How it felt" hidden></div>' +
      '<a class="pj-rowlink" id="pj-addplace" href="' + href('place/' + id) + '"' + (e.place || finding[id] ? ' hidden' : '') + '>No place. Add it?</a></div>',
      keepDone = '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-done">Done</button></div>';
    M.root.innerHTML = '<section class="pj-keep"><h1 class="pj-sr">Photo kept</h1>' +
      '<div class="pj-photo"><canvas data-thumb="' + esc(id) + '" data-which="main"></canvas></div><p class="pj-from pj-keepmore" id="pj-from"><span></span><span></span></p>' +
      '<textarea class="pj-text" id="pj-text" rows="3" placeholder="' + esc(asks) + '" aria-label="Your words">' + esc(e.text) + '</textarea>' +
      '<div class="pj-keepline"><span class="pj-status" id="pj-status" role="status"></span><button type="button" class="pj-btn pj-ghost" id="pj-useline" hidden>Use this line</button><button type="button" class="pj-btn pj-ghost" id="pj-another" hidden>Another</button></div>' +
      (v2() ? keepDone + keepMore : keepMore + keepDone) +
      '<div class="pj-row3 pj-acts pj-keepmore">' + (v2() ? '<button type="button" class="pj-btn" id="pj-addsound"></button>' : '') + '<button type="button" class="pj-btn" id="pj-tophotos" hidden>Save to Photos</button><a class="pj-btn" href="' + href('e/' + id) + '">More</a></div>' +
      '<p class="pj-quiet pj-keepmore" id="pj-lives" hidden>This photo lives in the Journal. Save it to Photos if you want it there too.</p></section>';
    statusEl = q('#pj-status');
    var box = q('.pj-photo'), text = q('#pj-text');
    if (e.media && e.media.w && e.media.h) box.style.aspectRatio = e.media.w + ' / ' + e.media.h;
    // A short phone: a wide photograph fills the width; an upright one stays whole.
    if (v2() && e.media && e.media.w > e.media.h && window.matchMedia('(max-height: 620px) and (orientation: portrait)').matches) box.firstChild.setAttribute('data-cover', '');
    paintAll(M.root);
    keepFrom(e); nameSoon();
    bindKeepWords(e, text, asks);
    if (v2()) fitKeep(box, text);
    var finishSound = bindKeepSound(e);
    bindToPhotos(e);
    var leave = function () { var f = fromStop(e.project); if (f) history.go(f[2]); else go(e.project === DUET && e.part ? 'duet/' + e.part : e.project ? 'p/' + e.project : '', true); };
    on(q('#pj-done'), 'mousedown', function (ev) { ev.preventDefault(); }); // the field keeps the focus, so the button does not move away under the finger
    on(q('#pj-done'), 'click', function () { flush(); finishSound().then(leave); });
    later(function () { flush(); });
  }

  // A short phone: the photograph gives way to long words, down to 72 px, so that all the feelings stand over the tab bar.
  // Where even that is not enough, a row of feelings stands whole or wholly under the bar.
  function fitKeep(box, text) {
    var feel = q('#pj-feel'), tabs = document.querySelector('.tabs'), low = window.matchMedia('(max-height: 620px) and (orientation: portrait)');
    if (!tabs || !window.ResizeObserver) return;
    var fit = function () {
      var more = [].slice.call(q('.pj-keep').querySelectorAll('#pj-addplace, .pj-acts, #pj-lives'));
      box.style.maxHeight = ''; [feel].concat(more).forEach(function (x) { x.style.marginTop = ''; });
      if (!low.matches || feel.hidden || !feel.firstChild || !text.isConnected || q('.pj-keep').classList.contains('pj-typing')) return;
      var room = tabs.getBoundingClientRect().top - window.scrollY, foot = function () { return feel.getBoundingClientRect().bottom; }, over = foot() - room;
      var push = function (x, by) { x.style.marginTop = (parseFloat(getComputedStyle(x).marginTop) || 0) + by + 'px'; };
      if (over > 0) box.style.maxHeight = Math.max(72, Math.floor(box.offsetHeight - over)) + 'px';
      if (foot() > room) { var left = room - feel.getBoundingClientRect().top; if (left > 0) push(feel, left % feel.firstChild.offsetHeight); return; }
      more.some(function (x) { var b = x.getBoundingClientRect(); if (!b.height || b.top >= room || b.bottom <= room) return false; push(x, room - b.top); return true; });
    };
    var ro = new ResizeObserver(fit); [text, feel, q('.pj-keepline'), q('#pj-from')].forEach(function (x) { ro.observe(x); });
    window.addEventListener('resize', fit); later(function () { ro.disconnect(); window.removeEventListener('resize', fit); });
  }

  // The field, the question inside it and the feelings. An empty field asks; a full one is only the person's words.
  // A feeling has a field of its own and is never sent: tags go out with Share my day.
  function bindKeepWords(e, text, asks) {
    var keep = q('.pj-keep'), feel = q('#pj-feel'), use = q('#pj-useline'), step = 0, now = null, feeling = (e.feelings || []).slice(-1)[0] || '', ctx = null, en = null;
    on(text, 'focus', function () { keep.classList.add('pj-typing'); });
    on(text, 'blur', function () { setTimeout(function () { if (document.activeElement !== text) keep.classList.remove('pj-typing'); }, 250); });
    on(text, 'input', function () {
      var f = ['text'];
      if (now && !e.text) { e.prompt = now.id; f.push('prompt'); } // the prompt's id, never its text: it may name a place
      e.text = text.value; use.hidden = true;
      saveEntry(e, false, f);
    });
    // The second Another offers what was measured in the picture as a first line, to use and change, or not.
    var ask = function () {
      if (!en || !ctx) return;
      var line = step === 2 && ctx.photo;
      now = line ? null : en.P.pick(en.d, Object.assign({}, ctx, { feeling: feeling }), 'photo', step > 2 && ctx.photo ? step - 1 : step);
      text.placeholder = line ? en.P.say(ctx.photo) : now ? now.text : asks;
      use.hidden = !line || !!text.value;
    };
    on(q('#pj-another'), 'click', function () { step++; ask(); });
    on(use, 'click', function () { text.value = text.placeholder; text.dispatchEvent(new Event('input')); text.focus(); });
    var feels = function (list, f) { e.feelings = list.slice(-12); saveEntry(e, false, ['feelings']); feeling = f; step = 0; if (!text.value) ask(); };
    var chip = function (f) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pj-chip'; b.setAttribute('data-feel', f); b.textContent = f;
      b.setAttribute('aria-pressed', String((e.feelings || []).indexOf(f) >= 0));
      on(b, 'click', function () {
        var had = e.feelings || [], add = had.indexOf(f) < 0;
        b.setAttribute('aria-pressed', String(add)); feels(add ? had.concat(f) : had.filter(function (x) { return x !== f; }), add ? f : '');
      });
      return b;
    };
    engine().then(function (r) {
      if (!r || !text.isConnected) return null;
      en = r;
      var known = r.d.feelings.map(function (f) { return f[0]; }), own = document.createElement('input');
      known.concat((e.feelings || []).filter(function (f) { return known.indexOf(f) < 0; })).forEach(function (f) { feel.appendChild(chip(f)); });
      Object.assign(own, { className: 'pj-input', id: 'pj-ownfeel', placeholder: 'your own', autocomplete: 'off', maxLength: 24 }); own.setAttribute('aria-label', 'Your own word for it'); own.setAttribute('autocapitalize', 'none');
      feel.appendChild(own); feel.hidden = false; q('#pj-another').hidden = false;
      on(own, 'change', function () {
        var f = own.value.replace(/\s+/g, ' ').trim().slice(0, 24), had = e.feelings || []; own.value = '';
        if (!f || had.indexOf(f) >= 0) return;
        feels(had.concat(f), f); // first, so that the new word stands there chosen
        var old = qa('[data-feel]').filter(function (b) { return b.getAttribute('data-feel') === f; })[0];
        if (old) old.setAttribute('aria-pressed', 'true'); else feel.insertBefore(chip(f), own);
      });
      return thumbBitmap(e.id).then(function (b) { return r.P.context({ ms: e.at, place: e.place, town: whereNow().town, photo: b ? r.P.look(b) : null }); }).then(function (c) { ctx = c; ask(); });
    }).catch(function (err) { if (window.console) console.warn('Journal prompts:', err && err.message); });
  }

  // One button: record the sound of the place, stop, open it. Returns what Done must wait for.
  function bindKeepSound(e) {
    var b = q('#pj-addsound'), mine = function () { return Rec && Rec.about === e.id; };
    var say = function () {
      var s = soundOf(e), t;
      if (mine()) t = Rec.stopping ? 'Saving' : 'Stop, ' + mmss((Date.now() - Rec.startedAt) / 1000);
      else t = s ? 'Sound, ' + mmss(s.media && s.media.dur) : 'Add the sound';
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle('pj-live', !!mine());
    };
    var stop = function () {
      if (!mine()) return Promise.resolve();
      var p = stopRecording().then(function (s) { if (!s) toast(S.recErr ? 'The sound could not be saved yet. It is kept on this phone and comes back when you open the journal again.' : 'Nothing was recorded. Try again.', null, null, 8000); say(); });
      say();
      return p;
    };
    on(b, 'click', function () {
      if (mine()) { stop(); return; }
      if (Rec) { go('new/sound'); return; }            // another recording is running: show it
      if (soundOf(e)) { go('e/' + soundOf(e).id); return; }
      b.disabled = true;
      startRecording({ about: e.id, project: e.project, part: e.part }).then(function () { b.disabled = false; say(); }, function (err) { b.disabled = false; toast(err.message, null, null, 8000); });
    });
    var t = setInterval(say, 500); later(function () { clearInterval(t); });
    say();
    return stop;
  }

  // Which full-size files the person has saved: kept beside the entries, so saving one does not make the entry look edited to Export and Share.
  function markOut(ids) {
    var o = Object.assign({}, S.meta.origOut || {}); ids.forEach(function (id) { o[id] = Date.now(); });
    return setMeta('origOut', o);
  }
  // The full-size file goes to Photos through the share sheet. Read before the tap: iOS opens the sheet only straight from it.
  function bindToPhotos(e) {
    var b = q('#pj-tophotos'), file = null;
    var full = !(e.media && e.media.orig) && Cap.full && Cap.full.id === e.id ? Cap.full.file : null; // it did not fit in the Journal
    if (!(e.media && e.media.orig || full) || !window.File) return;
    if (full) { q('#pj-lives').textContent = 'Only a smaller copy could be kept here. Save the full size to Photos now.'; q('#pj-lives').hidden = false; }
    (full ? Promise.resolve({ buf: full, mime: full.type || 'image/jpeg' }) : idbGet('media', e.id + ':orig')).then(function (m) {
      if (!m || !b.isConnected) return;
      file = new File([m.buf], photoName(e, 1) + '.' + extOf(m.mime), { type: m.mime });
      if (!canSend(file)) return;
      b.hidden = false;
      if (full) return;
      if (!S.meta.livesTold) { q('#pj-lives').hidden = false; setMeta('livesTold', true).catch(function () {}); }
    }).catch(function () { /* the copy in the Journal is there; only this button is missing */ });
    on(b, 'click', function () {
      navigator.share({ files: [file] }).then(function () { markOut([e.id]).catch(function () { /* saved all the same; it is only offered again */ }); }, function (err) { if (!err || err.name !== 'AbortError') toast('Could not open the share sheet. Try again.'); });
    });
  }

  // ------------------------------------------------------------------ New words, new sound
  function newWords(projectScope, part) {
    var project = projectScope && /^p-/.test(projectScope) ? projectScope.slice(2) : null;
    var e = newEntry('words', { project: project, part: project && +part || null }), a = takeAsk('words');
    if (a) { asked[e.id] = a.text; if (a.id) e.prompt = a.id; }
    S.entries.push(e);
    saveEntry(e, true).catch(function () {});
    go('e/' + e.id, true);
    // `new/words/no-place` and `new/sound/no-place`: kept without asking the phone where it is (a stop made where they sleep).
    if (projectScope !== 'no-place') here(15000).then(function (p) { if (!e.place && !e.deletedAt && byId(e.id)) { e.place = p; saveEntry(e); var pl = document.getElementById('pj-place'); if (pl) pl.textContent = placeLine(p); } }, function () {});
    setTimeout(function () { var t = document.getElementById('pj-text'); if (t) t.focus(); }, 60);
  }
  function renderRecorder(projectScope, part) {
    var project = projectScope && /^p-/.test(projectScope) ? projectScope.slice(2) : null;
    var given = takeAsk('sound'), spark = given || sparkFor('sound'), wait = !given && !Rec && hasEngine();
    var bars = ''; for (var i = 0; i < 48; i++) bars += '<i></i>';
    M.root.innerHTML = head(v2() ? 'Stand still and listen' : 'Record a sound', spark ? esc(spark.text) : v2() ? ' ' : 'Stand still, hold the phone away from the wind, and listen first.', fromStop(project) || [project ? href(project === DUET ? 'duet' + (part ? '/' + part : '') : 'p/' + project) : href(''), project && projById(project) ? projById(project).title : 'Journal']) +
      '<section class="pj-rec' + (v2() ? '' : ' instrument') + '" id="pj-rec"><div class="pj-meter" id="pj-meter" aria-hidden="true">' + bars + '</div>' +
      '<div class="pj-readouts"><div class="pj-readout"><span class="pj-lbl">Time</span><span class="pj-num pj-big" id="pj-rtime">00:00</span></div>' +
      '<div class="pj-readout"><span class="pj-lbl">Level</span><span class="pj-num pj-big" id="pj-rdb">--</span></div>' +
      '<div class="pj-readout"><span class="pj-lbl">State</span><span class="pj-state" id="pj-rstate">Ready</span></div></div>' +
      '<p class="pj-quiet pj-fine" id="pj-rhint">' + (v2() ? 'If it says Too loud, step back.' : 'Level in dBFS: aim between -30 and -12. If it says Too loud, step back.') + '</p></section>' +
      '<p class="pj-quiet">Saved every second while you record. Leaving the app stops the recording and keeps it.</p>' +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary pj-recbtn" id="pj-recbtn">' + (Rec ? 'Stop and keep' : 'Record') + '</button></div>';
    var line = q('.pj-meta');
    if (wait) { line.classList.add('pj-waiting'); asker('sound').then(function (f) { if (!line.isConnected) return; var p = f && f(0); if (p) { spark = p; line.textContent = p.text; } line.classList.remove('pj-waiting'); }); }
    var btn = q('#pj-recbtn'), meterBars = qa('#pj-meter i'), hist = [], raf = 0, last = 0;
    var tEl = q('#pj-rtime'), dbEl = q('#pj-rdb'), stEl = q('#pj-rstate'), box = q('#pj-rec');
    var loop = function (now) {
      if (!Rec || Rec.stopping) {
        // Stopped by itself (time limit, the app hidden, the microphone gone): say so, and the button records again.
        box.classList.remove('pj-live');
        stEl.textContent = Rec ? 'Saving' : 'Stopped, kept';
        if (Rec) { raf = requestAnimationFrame(loop); return; }
        if (!btn.disabled) btn.textContent = 'Record';
        return;
      }
      raf = requestAnimationFrame(loop);
      if (now - last < 50) return; last = now;
      var lv = level();
      tEl.textContent = mmss((Date.now() - Rec.startedAt) / 1000);
      if (!lv) { stEl.textContent = 'Recording'; return; }
      var v = Math.max(0.03, Math.min(1, (lv.db + 60) / 60));
      hist.push(v); if (hist.length > meterBars.length) hist.shift();
      for (var j = 0; j < meterBars.length; j++) { var h = hist[hist.length - meterBars.length + j]; meterBars[j].style.transform = 'scaleY(' + (h == null ? 0.03 : h) + ')'; }
      dbEl.textContent = lv.db <= -99 ? '--' : String(Math.round(lv.db)).replace('-', '\u2212');
      var hot = lv.peak > 0.98;
      stEl.textContent = hot ? 'Too loud' : 'Recording';
      box.classList.toggle('pj-hot', hot);
    };
    var started = function () { btn.textContent = 'Stop and keep'; box.classList.add('pj-live'); stEl.textContent = 'Recording'; raf = requestAnimationFrame(loop); };
    if (Rec) started();
    on(btn, 'click', function () {
      if (!Rec) {
        btn.disabled = true;
        startRecording({ project: project, part: project && +part || null, noPlace: projectScope === 'no-place' }).then(function () { btn.disabled = false; started(); }, function (err) {
          btn.disabled = false; stEl.textContent = 'Not recording'; q('#pj-rhint').textContent = err.message; toast(err.message);
        });
      } else {
        btn.disabled = true; btn.textContent = 'Saving...';
        var fromPath = M.path;
        cancelAnimationFrame(raf);
        stopRecording().then(function (e) {
          box.classList.remove('pj-live');
          if (e && spark && spark.id) { e.prompt = spark.id; saveEntry(e, false, ['prompt']); }
          if (e) { press(btn); toast('Sound kept' + (e.media.dur ? ': ' + mmss(e.media.dur) : '') + '.'); if (M.root && M.root.isConnected && M.path === fromPath) go('e/' + e.id, true); }
          else { btn.disabled = false; btn.textContent = 'Record'; toast(S.recErr ? 'The sound could not be saved yet. It is kept on this phone and comes back when you open the journal again.' : 'Nothing was recorded. Try again.', null, null, 8000); }
        });
      }
    });
    later(function () { cancelAnimationFrame(raf); });
  }

  // ------------------------------------------------------------------ Projects and ideas
  function renderProjects() {
    var mine = S.projects.filter(function (p) { return !p.deletedAt; }).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var city = M.filter || 'any';
    var ideas = ((S.prompts && S.prompts.projects) || []).filter(function (p) { return city === 'any' || p.city === city || p.city === 'any'; });
    var cityChip = function (id, label) { return '<button type="button" class="pj-chip" data-city="' + id + '" aria-pressed="' + (city === id) + '">' + label + '</button>'; };
    var mis = (S.missions || []);
    M.root.innerHTML = head('Projects', v2() ? '' : 'A project gathers photos, sounds and words around one idea.', [href(''), 'Journal']) +
      (mine.length ? '<div class="pj-rows">' + mine.map(projRow).join('') + '</div>' : '') +
      (duet() ? '' : duetRow() ? (v2() ? '' : '<h2>For two</h2>') + '<div class="pj-rows">' + duetRow() + '</div>' : '') +
      '<h2>Start from an idea</h2><div class="pj-chips" role="group" aria-label="Place">' + cityChip('any', 'All') + cityChip('essaouira', 'Essaouira') + cityChip('marrakesh', 'Marrakesh') + cityChip('toubkal', 'Toubkal') + '</div>' +
      '<div class="pj-rows">' + ideas.map(function (p) {
        return '<a class="pj-rowlink" href="' + href('idea/' + p.id) + '"><span class="pj-rt">' + esc(p.title) + '</span><span class="pj-rs pj-sentence">' + esc(p.line) + '</span>' + (v2() ? '' : '<span class="pj-media">' + (p.media || []).map(function (m) { return esc(KIND[m] || m); }).join(dot()) + (p.count ? dot() + p.count + ' frames' : '') + '</span>') + '</a>';
      }).join('') + '</div>' +
      ((S.series || []).length ? (v2() ? '<details class="pj-fold"><summary>A series of nine</summary><div class="pj-rows">' : '<h2>Start from a series of nine</h2><p class="pj-quiet">One look, one aperture, nine frames that tell one story: opener, wide, middle, detail, closer.</p><div class="pj-rows">') + S.series.map(function (t) {
        return '<button type="button" class="pj-rowlink" data-series="' + t.n + '"><span class="pj-rt">' + esc(t.name) + '</span><span class="pj-rs' + (v2() ? ' pj-sentence' : '') + '">' + esc(t.intro) + '</span>' + (v2() ? '' : '<span class="pj-media">' + esc([t.life && t.life.L, t.life && t.life.A, t.row].filter(Boolean).join(dot())) + '</span>') + '</button>';
      }).join('') + (v2() ? '</div></details>' : '</div>') : '') +
      (mis.length ? (v2() ? '<details class="pj-fold"><summary>A mission</summary><div class="pj-rows">' : '<h2>Start from a mission</h2><div class="pj-rows">') + mis.map(function (m) {
        return '<button type="button" class="pj-rowlink" data-mission="' + m.n + '"><span class="pj-rt"><span class="pj-num">' + pad(m.n) + '</span> ' + esc(m.title) + '</span><span class="pj-rs' + (v2() ? ' pj-sentence' : '') + '">' + (v2() ? '' : esc(m.city) + dot()) + esc(m.goal) + '</span></button>';
      }).join('') + (v2() ? '</div></details>' : '</div>') : '') +
      '<h2>Your own</h2><div class="pj-own"><input class="pj-input" id="pj-newname" placeholder="Name it: Blue hours, Hands at work" autocomplete="off"><button type="button" class="pj-btn pj-primary" id="pj-newproj">Start</button></div>';
    qa('[data-city]').forEach(function (b) { on(b, 'click', function () { M.filter = b.getAttribute('data-city'); render(); }); });
    qa('[data-mission]').forEach(function (b) {
      on(b, 'click', function () {
        var m = mis.filter(function (x) { return x.n === +b.getAttribute('data-mission'); })[0];
        startProject({ title: 'Mission ' + m.n + ': ' + m.title, line: m.goal, how: [m.rules, 'You nailed it when: ' + m.pass].filter(Boolean), missions: [m.n], city: (m.city || '').toLowerCase(), kind: 'mission' });
      });
    });
    qa('[data-series]').forEach(function (b) {
      on(b, 'click', function () {
        var t = S.series.filter(function (x) { return x.n === +b.getAttribute('data-series'); })[0];
        startProject({ title: 'Series: ' + t.name, line: t.intro, how: (S.seriesRules || []).concat(t.rules ? [].concat(t.rules) : []), count: (t.shots || []).length || 9,
          slots: t.shots || [], life: t.life || null, media: ['photo'], kind: 'series', series: t.n });
      });
    });
    on(q('#pj-newproj'), 'click', function () {
      var name = q('#pj-newname').value.trim();
      if (!name) { q('#pj-newname').focus(); return; }
      startProject({ title: name, line: '', how: [], kind: 'own' });
    });
  }
  function startProject(o) {
    if (S.starting) return;      // a double tap makes one project, not two
    S.starting = true; setTimeout(function () { S.starting = false; }, 1500);
    var p = Object.assign({ id: uid('p'), createdAt: Date.now(), title: 'Project', line: '', how: [], media: ['photo', 'sound', 'words'], count: null, missions: [], idea: null, deletedAt: null }, o);
    saveProject(p).then(function () { askPersist(); go('p/' + p.id); }, function (err) { toast('Could not save the project: ' + err.message); });
  }
  function renderIdea(id) {
    var p = ((S.prompts && S.prompts.projects) || []).filter(function (x) { return x.id === id; })[0];
    if (!p) { go('projects', true); return; }
    var mis = (p.missions || []).map(function (n) { return (S.missions || []).filter(function (m) { return m.n === n; })[0]; }).filter(Boolean);
    M.root.innerHTML = head(p.title, esc((p.city && p.city !== 'any' ? p.city.charAt(0).toUpperCase() + p.city.slice(1) + dot() : '') + (p.media || []).map(function (m) { return KIND[m] || m; }).join(', ') + (p.count ? dot() + p.count + ' frames' : '')), [href('projects'), 'Projects']) +
      '<p class="pj-statement">' + esc(p.line) + '</p>' +
      '<ol class="pj-how">' + (p.how || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>' +
      (mis.length ? '<span class="pj-lbl">Goes with</span><div class="pj-rows">' + mis.map(function (m) { return '<div class="pj-rowlink pj-static"><span class="pj-rt"><span class="pj-num">' + pad(m.n) + '</span> ' + esc(m.title) + '</span><span class="pj-rs">' + esc(m.goal) + '</span></div>'; }).join('') + '</div>' : '') +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-start">Start this project</button></div>';
    on(q('#pj-start'), 'click', function () { startProject({ title: p.title, line: p.line, how: p.how || [], media: p.media || [], count: p.count || null, missions: p.missions || [], city: p.city, kind: p.kind, idea: p.id }); });
  }
  function renderProject(id) {
    var p = projById(id);
    if (!p || p.deletedAt) { go('projects', true); return; }
    if (p.kind === 'duet') { go('duet', true); return; }
    var full = live().filter(function (e) { return e.project === id; }), list = pick(full);
    M.root.innerHTML = head(p.title, esc([p.city && p.city !== 'any' ? p.city.charAt(0).toUpperCase() + p.city.slice(1) : '', 'started ' + dayShort(dayKey(p.createdAt)), counts(list)].filter(Boolean).join(dot())), [href('projects'), 'Projects']) +
      (p.count ? segs(Math.min(list.length, p.count), p.count) : '') + whoChips(full) +
      (p.line ? '<p class="pj-statement">' + esc(p.line) + '</p>' : '') +
      (p.how && p.how.length ? '<details class="pj-details"' + (list.length ? '' : ' open') + '><summary class="pj-lbl">How</summary><ol class="pj-how">' + p.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol></details>' : '') +
      (list.length || p.count ? sheet(list, { slots: p.count, roles: p.slots, nums: list === full ? null : numbersOf(full), two: multi(full) }) : '<p class="pj-quiet">Add the first photo, sound or words with the buttons below.</p>') +
      (list.length ? '<div class="pj-row3"><a class="pj-btn" href="' + href('play/p-' + id) + '">Play</a><a class="pj-btn" href="' + href('map/p-' + id) + '">Map</a><a class="pj-btn" href="' + href('export/p-' + id) + '">Export</a></div>' : '') +
      '<details class="pj-details"><summary class="pj-lbl">Rename or remove</summary><div class="pj-own"><input class="pj-input" id="pj-rename" value="' + esc(p.title) + '" aria-label="Project name"><button type="button" class="pj-btn" id="pj-rename-ok">Rename</button></div>' +
      '<button type="button" class="pj-btn pj-danger pj-full" id="pj-projdel">Remove the project (its entries stay in the journal)</button></details>' +
      captureBar(id);
    paintAll(M.root); bindCapture(); bindWho();
    on(q('#pj-rename-ok'), 'click', function () { var v = q('#pj-rename').value.trim(); if (v) { p.title = v; saveProject(p).then(render); } });
    on(q('#pj-projdel'), 'click', function () {
      p.deletedAt = Date.now();
      saveProject(p).then(function () { toast('Project removed. Its entries are still in the journal.', 'Undo', function () { p.deletedAt = null; saveProject(p).then(function () { go('p/' + p.id); }); }); go('projects'); });
    });
  }

  // ------------------------------------------------------------------ Recently deleted
  function renderTrash() {
    var del = S.entries.filter(function (e) { return e.deletedAt; }).sort(function (a, b) { return b.deletedAt - a.deletedAt; });
    M.root.innerHTML = head('Recently deleted', 'Bring entries back, or remove them for good.', [href(''), 'Journal']) +
      (del.length ? '<div class="pj-rows">' + del.map(function (e) {
        return '<div class="pj-rowlink pj-static"><span class="pj-rt">' + kindName(e) + dot() + esc(dayShort(e.day)) + ', ' + hm(e.at) + '</span><span class="pj-rs">' + esc(e.title || (e.text || '').slice(0, 80) || 'No title') + '</span>' +
          '<span class="pj-row2"><button type="button" class="pj-btn" data-restore="' + e.id + '">Bring back</button><button type="button" class="pj-btn pj-danger" data-purge="' + e.id + '">Delete for good</button></span></div>';
      }).join('') + '</div>' : '<p class="pj-quiet">Nothing here.</p>');
    qa('[data-restore]').forEach(function (b) { on(b, 'click', function () { var e = byId(b.getAttribute('data-restore')); e.deletedAt = null; saveEntry(e, true).then(function () { toast('Back in the journal.'); render(); }); }); });
    qa('[data-purge]').forEach(function (b) {
      on(b, 'click', function () {
        // A second, separate tap: a fast double tap does not count.
        var t0 = +(b.getAttribute('data-sure-at') || 0), dt = Date.now() - t0;
        if (!t0 || dt > 8000) { b.setAttribute('data-sure-at', String(Date.now())); b.textContent = 'Tap again to delete for good'; return; }
        if (dt < 700) return;
        var gone = byId(b.getAttribute('data-purge'));
        if (isMine(gone) && wasShared(gone)) setMeta('purged', (S.meta.purged || []).concat(gone.id).slice(-500)).catch(function () {});
        dropEntry(gone).then(render);
      });
    });
  }

  // ------------------------------------------------------------------ Map: pins, walk line, placing
  var mapP = null;
  function loadMap() {
    if (window.PocketMap) return Promise.resolve();
    if (!mapP) mapP = loadScript(site('map/pocket-map.js')).catch(function (e) { mapP = null; throw e; });
    return mapP;
  }
  function scopeList(scope) {
    var L = live();
    if (!scope || scope === 'all') return L;
    if (scope === 'new') return unexported();
    if (/^mine-/.test(scope)) return mineScope(scope);
    if (/^w-/.test(scope)) return weekList(scope.slice(2));
    if (/^p-/.test(scope)) { var id = scope.slice(2); return L.filter(function (e) { return e.project === id; }); }
    return L.filter(function (e) { return e.day === scope; });
  }
  function scopeTitle(scope) {
    if (!scope || scope === 'all') return 'The whole journal';
    if (scope === 'new') return 'New since the last export';
    if (/^mine-/.test(scope)) { var ml = mineScope(scope); return (daysText(ml) || 'My day') + (me() ? ', by ' + me().name : ''); }
    if (/^w-/.test(scope)) return weekTitle(scope.slice(2));
    if (/^p-/.test(scope)) { var p = projById(scope.slice(2)); return p ? p.title : 'Project'; }
    return dayLong(scope);
  }
  function placeFor(list) {
    var c = {}; list.forEach(function (e) { var x = cityOf(e.place); if (x) c[x.id] = (c[x.id] || 0) + 1; });
    var best = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0];
    return best || 'all';
  }
  // Wait until the style can take our layers (PocketMap adds its own on 'load').
  function whenStyle(map, fn) {
    var tries = 0;
    (function attempt() {
      if (!map || !map.getContainer().isConnected) return;
      try { fn(); } catch (e) { if (++tries < 60) setTimeout(attempt, 200); }
    })();
  }
  function lineOf(list) { return list.filter(function (e) { return e.place; }).map(function (e) { return [e.place.lon, e.place.lat]; }); }

  // ---- real walks (PocketTrace of Lane C). Everything here is optional: no module, no file, no walks, and the screens stay as they were.
  // The module is loaded the way the map is, once; a missing file is "no walks" and is not asked for again.
  var traceP = null;
  function loadTrace() {
    if (window.PocketTrace) return Promise.resolve(window.PocketTrace);
    if (!traceP) traceP = loadScript(site('derive/pocket-trace.js')).then(function () { return window.PocketTrace || null; }, function () { return null; });
    return traceP;
  }
  function withTrace(fn, other) { return loadTrace().then(function (T) { return T ? fn(T) : other; }).then(function (v) { return v; }, function () { return other; }); }
  function daysOf(list) { var d = []; list.forEach(function (e) { if (d.indexOf(e.day) < 0) d.push(e.day); }); return d.sort(); }
  // The walks of the days in `list`, by author: { authorId: [{ id, start, end, metres, runs: [[[lon, lat], ...]] }] }.
  // `out` is true when the picture leaves the phone (a frame): a walk marked "Only for me" is left out then.
  function realFor(list, out) {
    var days = daysOf(list);
    if (!days.length) return Promise.resolve({});
    return withTrace(function (T) {
      // What leaves the phone is cut like a shared walk: nothing marked "Only for me", and the first and last 200 m left out.
      return (out ? T.list().then(function (l) { return l.filter(function (w) { return !w.onlyMe && days.indexOf(w.day) >= 0; }).map(function (w) { return lineOfWalk(T, w.cut ? w : T.cut(w, T.ENDS)); }); }) : T.lines({ days: days })).then(function (l) {
        var by = {};
        (l || []).forEach(function (w) {
          if (!w.runs || !w.runs.length) return;
          var a = authorId({ author: w.author });      // a walk made on this phone has no author: it is mine
          (by[a] = by[a] || []).push(w);
        });
        return by;
      });
    }, {});
  }
  function hasReal(real) { return !!real && Object.keys(real).length > 0; }
  function realMetres(ws) { return ws.reduce(function (s, w) { return s + (w.metres || 0); }, 0); }
  function realCoords(real) { var c = []; Object.keys(real || {}).forEach(function (a) { real[a].forEach(function (w) { w.runs.forEach(function (r) { c = c.concat(r); }); }); }); return c; }
  // How far a walk has come at a moment. A point carries no time, so this is the simplest honest rule:
  // the walk grows by its share of the time between its start and its end, spread along its length. Gaps have no length, so they take no room.
  function runLen(r) { var d = 0, k = Math.cos(r[0][1] * Math.PI / 180); for (var i = 1; i < r.length; i++) d += Math.hypot((r[i][0] - r[i - 1][0]) * k, r[i][1] - r[i - 1][1]); return d; }
  function grown(ws, t) {
    var out = [];
    ws.forEach(function (w) {
      var f = w.end > w.start ? Math.max(0, Math.min(1, (t - w.start) / (w.end - w.start))) : (t >= w.start ? 1 : 0);
      if (f >= 1) { w.runs.forEach(function (r) { out.push(r); }); return; }
      if (f <= 0) return;
      var lens = w.runs.map(runLen), left = f * lens.reduce(function (a, b) { return a + b; }, 0);
      for (var i = 0; i < w.runs.length && left > 0; i++) {
        var r = w.runs[i];
        if (left >= lens[i]) { out.push(r); left -= lens[i]; continue; }
        var part = [r[0]], k = Math.cos(r[0][1] * Math.PI / 180);
        for (var j = 1; j < r.length; j++) {
          var d = Math.hypot((r[j][0] - r[j - 1][0]) * k, r[j][1] - r[j - 1][1]);
          if (left >= d) { part.push(r[j]); left -= d; continue; }
          var u = d ? left / d : 0; part.push([r[j - 1][0] + (r[j][0] - r[j - 1][0]) * u, r[j - 1][1] + (r[j][1] - r[j - 1][1]) * u]); break;
        }
        if (part.length > 1) out.push(part);
        left = 0;
      }
    });
    return out;
  }
  // Once the walks are known, the figure under a heading comes from the walk.
  function kmLater(list, build) {
    var el = q('.pj-meta'); if (!el) return;
    realFor(list).then(function (real) { if (el.isConnected && hasReal(real)) el.textContent = build(kmText(list, real)); });
  }
  // An entry without a place: if the walk was being recorded at that time, offer its place. The button is the only way it is used.
  function offerWalk(e, apply) {
    withTrace(function (T) { return T.placeAt(e.at); }, null).then(function (h) {
      if (!h || !isFinite(h.lat) || !isFinite(h.lon) || e.place || e.deletedAt || !q('#pj-onwalk')) return null;
      var named = window.PocketPlace && window.PocketPlace.near ? Promise.resolve(window.PocketPlace.near(h.lat, h.lon, h.acc)).then(function (r) { return r && r.line ? String(r.line).slice(0, 120) : ''; }, function () { return ''; }) : Promise.resolve('');
      return named.then(function (name) {
        var box = q('#pj-onwalk'); if (!box || e.place || !byId(e.id)) return;
        var city = cityOf({ lat: h.lat, lon: h.lon }), label = name || (city ? city.name : '');
        box.innerHTML = '<button type="button" class="pj-btn pj-full" id="pj-onwalkbtn">On your walk' + (label ? ': ' + esc(label) : '') + '</button>';
        on(q('#pj-onwalkbtn'), 'click', function () {
          if (e.place) return;
          var p = { lat: +h.lat, lon: +h.lon, src: 'line' }; if (isFinite(h.acc) && h.acc != null) p.acc = Math.round(h.acc);
          apply(p);
        });
      });
    }).then(null, function () { /* no suggestion */ });
  }
  // One walk per person, in time order: ink when one person walked, each author's own colour when both did (drawn side by side).
  // A person who has a real walk for these days gets its runs (`runs`); anyone else keeps the straight line between entries.
  function walksOf(list, real) {
    var by = {}, order = [], two = multi(list);
    list.forEach(function (e) { var a = authorId(e); if (!by[a]) { by[a] = []; order.push(a); } if (e.place) by[a].push([e.place.lon, e.place.lat]); });
    return order.map(function (a) {
      var k = two ? person(a).k : 0, ws = real && real[a], w = { a: a, c: auColor(k), o: two ? (k === 1 ? -2.5 : k === 2 ? 2.5 : 0) : 0, coords: by[a] };
      if (ws) { w.runs = []; ws.forEach(function (x) { x.runs.forEach(function (r) { w.runs.push(r); }); }); w.metres = realMetres(ws); }
      return w;
    });
  }
  function walkData(walks) {
    var f = [];
    walks.forEach(function (w) {
      var props = { c: w.c, o: w.o };
      if (w.runs) w.runs.forEach(function (r) { if (r.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r }, properties: props }); });
      else if (w.coords.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: w.coords }, properties: props });
    });
    return { type: 'FeatureCollection', features: f };
  }
  function addWalk(map, walks) {
    var data = walkData(walks);
    if (map.getSource('pj-walk')) { map.getSource('pj-walk').setData(data); return; }
    map.addSource('pj-walk', { type: 'geojson', data: data });
    map.addSource('pj-done', { type: 'geojson', data: walkData([]) });
    // Footsteps: round dots along the walk; the played part turns into a solid line.
    map.addLayer({ id: 'pj-walk-dots', type: 'line', source: 'pj-walk', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'c'], 'line-offset': ['get', 'o'], 'line-width': 3.5, 'line-opacity': 0.85, 'line-dasharray': [0.1, 2.2] } });
    map.addLayer({ id: 'pj-done-line', type: 'line', source: 'pj-done', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'c'], 'line-offset': ['get', 'o'], 'line-width': 3, 'line-opacity': 0.95 } });
  }
  function pinEl(e, n, two) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pj-pin pj-pin-' + e.kind;
    b.setAttribute('aria-label', kindName(e) + ' ' + pad(n) + ', ' + hm(e.at) + (two ? ', by ' + person(authorId(e)).name : '') + (e.title ? ', ' + e.title : ''));
    if (e.kind === 'photo') {
      var cv = document.createElement('canvas'); cv.width = 88; cv.height = 88; b.appendChild(cv);
      thumbBitmap(e.id).then(function (bmp) { if (bmp) { var c = cv.getContext('2d'); var k = Math.max(88 / bmp.width, 88 / bmp.height); c.drawImage(bmp, (88 - bmp.width * k) / 2, (88 - bmp.height * k) / 2, bmp.width * k, bmp.height * k); } });
    } else {
      var mk = document.createElement('span'); mk.className = 'pj-mark pj-mark-' + e.kind; b.appendChild(mk);
    }
    var num = document.createElement('span'); num.className = 'pj-pin-n'; num.textContent = pad(n); b.appendChild(num);
    if (two) b.insertAdjacentHTML('beforeend', auTag(authorId(e)));
    return b;
  }
  // A stop on the line, small, in a touch area of 44 px. Entries of one spot share it; the second person's is hollow, as in the filter.
  function spotEl(es, nums, two) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pj-spot' + (two && es.every(function (e) { return person(authorId(e)).k === 2; }) ? ' pj-spot-2' : ''); b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', es.map(function (e) { return kindName(e) + ' ' + pad(nums[e.id]) + ', ' + hm(e.at) + (two ? ', by ' + person(authorId(e)).name : '') + (e.title ? ', ' + e.title : ''); }).join('; '));
    return b;
  }
  function addSpots(map, list, o, spot, markers) {
    // Two quick taps on stops near each other are two stops, not a double tap: that zoomed the map in and lost the second tap. Two fingers still zoom.
    map.doubleClickZoom.disable();
    var drag = map.touchZoomRotate._tapDragZoom; if (drag) drag.disable(); // the same for a second tap that slides; the library has no public switch for this one alone
    var by = {}, els = [], taps = [], located = list.filter(function (e) { return e.place; });
    // Names of places stay on top of the line.
    var name = (map.getStyle().layers || []).filter(function (l) { return l.type === 'symbol'; })[0];
    if (name) ['pj-walk-dots', 'pj-done-line'].forEach(function (id) { if (map.getLayer(id)) map.moveLayer(id, name.id); });
    located.forEach(function (e) { (by[spot(e)] = by[spot(e)] || []).push(e); });
    // An empty picture under each stop, above the names: a name finds room beside the stops or is not written.
    if (!map.getSource('pj-stops')) {
      if (!map.hasImage('pj-stop')) map.addImage('pj-stop', { width: 20, height: 20, data: new Uint8ClampedArray(1600) });
      map.addSource('pj-stops', { type: 'geojson', data: { type: 'FeatureCollection', features: Object.keys(by).map(function (k) { var p = by[k][0].place; return { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }; }) } });
      map.addLayer({ id: 'pj-stops', type: 'symbol', source: 'pj-stops', layout: { 'icon-image': 'pj-stop', 'icon-allow-overlap': true } });
      // The mission pins hold room for themselves on the map: only while they are shown.
      var mis = q('#pj-showmis'), hold = function () { if (map.getLayer('pm-pinbox')) map.setLayoutProperty('pm-pinbox', 'visibility', mis && mis.checked ? 'visible' : 'none'); };
      hold(); if (mis) on(mis, 'change', hold);
      // Where the stops leave no side free, a name may also stand off a corner of its mark. These come last, so a name that fits stays where it is.
      var sides = map.getLayer('pm-spots-label') && map.getLayoutProperty('pm-spots-label', 'text-variable-anchor-offset');
      if (sides) map.setLayoutProperty('pm-spots-label', 'text-variable-anchor-offset', sides.concat(['bottom-right', [0.5, -0.7], 'bottom-left', [-0.5, -0.7], 'top-right', [0.5, 0.7], 'top-left', [-0.5, 0.7]]));
    }
    var choose = function (p) {
      var far = els.map(function (x) { var b = x.getBoundingClientRect(); return Math.pow(b.left + b.width / 2 - p.clientX, 2) + Math.pow(b.top + b.height / 2 - p.clientY, 2); });
      taps[far.indexOf(Math.min.apply(null, far))](false);
    };
    Object.keys(by).forEach(function (k) {
      var es = by[k], at = [es[0].place.lon, es[0].place.lat], el = spotEl(es, o.nums, o.two);
      // Stops nearer to each other than a finger is wide are shown together, so that none is out of reach.
      var tap = function (quiet) {
        var p = map.project(at), near = located.filter(function (e) { var x = map.project([e.place.lon, e.place.lat]); return es.indexOf(e) >= 0 || Math.max(Math.abs(x.x - p.x), Math.abs(x.y - p.y)) < 22; });
        els.forEach(function (x) { x.setAttribute('aria-pressed', x === el); }); o.onPin(near, quiet);
      };
      // Touch areas overlap where stops stand close: the stop nearest to the finger takes the tap. A key press stays on its own stop.
      el.addEventListener('click', function (ev) {
        ev.stopPropagation(); if (!ev.detail) tap(false); else choose(ev);
      });
      // A finger slides a little before it lifts. The map takes any slide as its own and the click can be lost, so a short one is answered here.
      var from = null, drop = function () { from = null; }; // the numbers, not the touch itself: Safari changes that one while the finger moves
      el.addEventListener('touchstart', function (ev) { var t = ev.touches[0]; from = ev.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; });
      el.addEventListener('touchmove', function (ev) { if (ev.touches.length > 1) drop(); }, { passive: true }); // two fingers, one of them on a stop
      el.addEventListener('touchcancel', drop);
      el.addEventListener('touchend', function (ev) {
        var t = ev.changedTouches[0], d = from && !ev.touches.length ? Math.hypot(t.clientX - from.x, t.clientY - from.y) : 0; drop();
        if (d > 0 && d < 10) { ev.preventDefault(); choose(t); }
      });
      taps.push(tap); els.push(el); markers.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(at).addTo(map));
      if (els.length === 1) o.first = function () { tap(true); };
    });
  }
  function fitTo(map, coords, instant, pad) {
    if (!coords.length) return;
    if (coords.length === 1) { map.jumpTo({ center: coords[0], zoom: 16 }); return; }
    var b = new maplibregl.LngLatBounds(coords[0], coords[0]);
    coords.forEach(function (c) { b.extend(c); });
    map.fitBounds(b, { padding: pad || { top: 70, bottom: 70, left: 50, right: 50 }, maxZoom: 17, duration: instant || calm() ? 0 : 900 });
  }
  function mountJournalMap(host, list, o) {
    o = o || {};
    host.classList.add('pj-maphost', 'maphost', 'instrument');
    if (!o.missions) host.classList.add('pj-quietmap');
    var real = {};
    return Promise.all([loadMap(), o.noLine ? {} : realFor(list)]).then(function (r) {
      real = r[1] || {};
      if (!host.isConnected) return null;
      return window.PocketMap.mount(host, { place: o.place || placeFor(list), height: o.height || '56vh', missions: S.missions || undefined, ground: v2() && host.closest('.pj-theatre') ? 'night' : undefined });
    }).then(function (h) {
      if (!h || !host.isConnected) return null;
      var map = h.map, markers = [];
      later(function () { markers.forEach(function (m) { m.remove(); }); try { window.PocketMap.unmount(); } catch (e) { /* gone */ } });
      whenStyle(map, function () {
        if (!map.isStyleLoaded() && !map.getStyle()) throw new Error('not yet');
        addWalk(map, o.noLine ? [] : walksOf(list, real));
        // Entries made at the same spot fan out side by side instead of hiding each other.
        var spot = function (e) { return e.place.lat.toFixed(4) + ',' + e.place.lon.toFixed(4); };
        var size = {}, seen = {};
        list.forEach(function (e) { if (e.place) size[spot(e)] = (size[spot(e)] || 0) + 1; });
        if (o.spots) addSpots(map, list, o, spot, markers);
        else list.forEach(function (e, i) {
          if (!e.place) return;
          var key = spot(e), k = seen[key] = (seen[key] || 0) + 1, n = size[key];
          var dx = (k - 1 - (n - 1) / 2) * 48, row = Math.floor((k - 1) / 6);
          if (n > 6) dx = ((k - 1) % 6 - Math.min(5, n - 1 - row * 6) / 2) * 48;
          var el = pinEl(e, o.nums ? o.nums[e.id] : i + 1, o.two);
          el.addEventListener('click', function (ev) { ev.stopPropagation(); if (o.onPin) o.onPin(e, i); });
          markers.push(new maplibregl.Marker({ element: el, anchor: 'center', offset: [dx, row * 52] }).setLngLat([e.place.lon, e.place.lat]).addTo(map));
        });
        if (!o.keepView) fitTo(map, lineOf(list).concat(realCoords(real)), true, o.spots ? { top: 28, bottom: 28, left: 28, right: 72 } : null);
        if (o.first) o.first();
        if (o.ready) o.ready(map, markers, real);
      });
      return { map: map, markers: markers };
    }).catch(function (err) {
      if (host.isConnected) host.innerHTML = '<p class="pj-quiet pj-pad">The map could not start here (' + esc(err && err.message || err) + '). Your entries are safe; open the Map screen once with a connection so it is saved for offline.</p>';
      return null;
    });
  }

  function renderMapScreen(scope) {
    var L = live();
    var dayKeys = Object.keys(L.reduce(function (a, e) { a[e.day] = 1; return a; }, {})).sort();
    if (!scope) scope = dayKeys.length ? dayKeys[dayKeys.length - 1] : dayKey(Date.now());
    var full = scopeList(scope), list = pick(full), nums = numbersOf(full), two = multi(full), located = list.filter(function (e) { return e.place; }), km = kmText(list);
    var metaOf = function (k) { return v2() ? esc(k || '') : esc(scopeTitle(scope)) + dot() + plural(located.length, 'entry', 'entries') + ' on the map' + (k ? dot() + esc(k) : ''); };
    // New look: a walk has two places or more, or a line that was walked. Without one there is no walk to play; the day page still plays the day.
    var playBar = '<div class="pj-bar pj-bar1"><a class="pj-btn pj-primary" href="' + href('play/' + scope) + '">Play the walk</a></div>', walked = !v2() || Object.keys(located.reduce(function (a, e) { a[e.place.lat.toFixed(4) + ',' + e.place.lon.toFixed(4)] = 1; return a; }, {})).length > 1;
    var chips = dayKeys.map(function (k) { return '<a class="pj-chip" href="' + href('map/' + k) + '" aria-current="' + (k === scope) + '">' + esc(dayShort(k)) + '</a>'; }).join('');
    M.root.innerHTML = head(v2() ? scopeTitle(scope) : 'Walk map', metaOf(km), /^p-/.test(scope) ? [href('p/' + scope.slice(2)), 'Project'] : /^w-/.test(scope) ? [href('week/' + scope.slice(2)), 'The week'] : [href('day/' + scope), 'Day']) +
      (chips ? '<div class="pj-chips pj-scroll" role="group" aria-label="Day">' + chips + '</div>' : '') + whoChips(full) +
      '<div id="pj-map"></div><div class="pj-pinsheet" id="pj-pinsheet" hidden></div>' +
      (list.length > located.length ? '<p class="pj-quiet">' + plural(list.length - located.length, 'entry', 'entries') + ' without a place. Open one and tap On the map.</p>' : '') +
      '<label class="pj-toggle"><input type="checkbox" id="pj-showmis"> Show mission pins</label>' + (walked ? playBar : '');
    var sheetEl = q('#pj-pinsheet');
    // The figure comes from the walk when there is one.
    var metaEl = q('.pj-meta');
    realFor(list).then(function (real) { if (!hasReal(real) || !(metaEl || sheetEl).isConnected) return;
      if (!metaEl && v2()) { q('.pj-head').insertAdjacentHTML('afterend', '<p class="pj-meta"></p>'); metaEl = q('.pj-meta'); }
      if (metaEl) metaEl.innerHTML = metaOf(kmText(list, real));
      if (!walked) { walked = true; M.root.insertAdjacentHTML('beforeend', playBar); } });
    mountJournalMap(q('#pj-map'), list, {
      nums: nums, two: two, spots: v2(), height: v2() ? (window.innerHeight < 620 ? '34vh' : '46vh') : undefined,
      onPin: function (es, quiet) {
        sheetEl.hidden = false;
        sheetEl.innerHTML = [].concat(es).map(function (e) { return '<a class="pj-pinrow" href="' + href('e/' + e.id) + '">' + (e.kind === 'photo' ? '<canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>' : e.kind === 'sound' ? waveSvg(e.media && e.media.peaks) : '') +
          '<span><span class="pj-rt">' + kindName(e) + ' ' + pad(nums[e.id]) + dot() + hm(e.at) + (two ? dot() + esc(person(authorId(e)).name) : '') + '</span><span class="pj-rs">' + esc(e.title || (e.text || '').slice(0, 90) || 'Open') + '</span></span></a>'; }).join('');
        paintAll(sheetEl); if (v2() && quiet === true) return; pulse(sheetEl);
        // The photograph must not open behind Play: the page moves up by what is hidden, and the map stays in view.
        var bar = v2() && q('.pj-bar1'), under = bar ? sheetEl.getBoundingClientRect().top + Math.min(sheetEl.offsetHeight, 96) + 8 - bar.getBoundingClientRect().top : 0;
        if (under > 0) window.scrollBy({ top: under, behavior: calm() ? 'auto' : 'smooth' });
      }
    });
    var mis = q('#pj-showmis');
    on(mis, 'change', function () { var h = q('#pj-map'); if (h) h.classList.toggle('pj-quietmap', !mis.checked); });
    bindWho();
  }

  // Place an entry: pan the map under a fixed cross, then "Put it here".
  function renderPlace(id) {
    var e = byId(id);
    if (!e) { go('', true); return; }
    M.root.innerHTML = head('Place it', 'Move the map until the cross sits where it happened.', [href('e/' + id), 'Back to the entry']) +
      '<div class="pj-placewrap"><div id="pj-map"></div><span class="pj-cross" aria-hidden="true"></span></div>' +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-put" disabled>Put it here</button></div>';
    var near = e.place ? [e] : live().filter(function (x) { return x.place && Math.abs(x.at - e.at) < 6 * 3600e3; }).slice(-3);
    var mapRef = null;
    mountJournalMap(q('#pj-map'), near, { height: v2() && window.innerHeight < 620 ? '36vh' : undefined, noLine: true, place: near.length ? placeFor(near) : undefined, ready: function (map) { mapRef = map; var b = q('#pj-put'); if (b) b.disabled = false; } });
    on(q('#pj-put'), 'click', function () {
      if (!mapRef) return;
      var c = mapRef.getCenter();
      e.place = { lat: +c.lat.toFixed(6), lon: +c.lng.toFixed(6), src: 'map' };
      saveEntry(e, true).then(function () { toast('Placed.'); go('e/' + id); });
    });
  }

  // ------------------------------------------------------------------ Playback: walk through a day
  function renderPlay(scope) {
    var full = scopeList(scope), list = pick(full), nums = numbersOf(full), two = multi(list);
    if (!list.length) { M.root.innerHTML = head('Nothing to play', 'Add a photo, a sound or a few words first.', [href(''), 'Journal']); addToday(scope); return; }
    var title = scopeTitle(scope), km = kmText(list), pl = placeOfList(list);
    var ov = document.createElement('div');
    ov.className = 'pj-theatre'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Playback: ' + title);
    var located = list.some(function (e) { return e.place; });
    ov.innerHTML = '<div class="pj-th-map" id="pj-th-map"' + (located ? '' : ' hidden') + '></div>' +
      '<div class="pj-th-top">' + '<div class="pj-th-segs">' + list.map(function () { return '<i><b></b></i>'; }).join('') + '</div>' +
      '<button type="button" class="pj-btn pj-th-close" id="pj-th-close">Close</button></div>' +
      '<div class="pj-th-stage" id="pj-th-stage"></div>' +
      '<div class="pj-th-controls"><button type="button" class="pj-btn" id="pj-th-prev">Back</button><button type="button" class="pj-btn pj-primary" id="pj-th-pause">Pause</button><button type="button" class="pj-btn" id="pj-th-next">Next</button></div>';
    document.body.appendChild(ov);
    document.documentElement.classList.add('pj-theatre-on');
    M.root.innerHTML = head('Playing', esc(title), [href(''), 'Journal']);
    var stage = ov.querySelector('#pj-th-stage'), segEls = ov.querySelectorAll('.pj-th-segs i b');
    var at = -1, paused = false, timer = 0, stepStart = 0, stepDur = 0, remaining = 0, map = null, pins = [], real = {}, coords = [], doneIdx = -1, lineRaf = 0, closed = false;
    var close = function () {
      if (closed) return; closed = true;
      clearTimeout(timer); cancelAnimationFrame(lineRaf); stopSound();
      document.documentElement.classList.remove('pj-theatre-on');
      ov.remove();
    };
    later(close);
    var exit = function () { close(); history.length > 1 ? history.back() : go(''); };
    ov.querySelector('#pj-th-close').addEventListener('click', exit);
    var keyH = function (ev) { if (ev.key === 'Escape') exit(); else if (ev.key === 'ArrowRight') step(at + 1); else if (ev.key === 'ArrowLeft') step(at - 1); };
    document.addEventListener('keydown', keyH); later(function () { document.removeEventListener('keydown', keyH); });

    if (located) {
      realFor(list).then(function (r) { if (hasReal(r)) km = kmText(list, r); });
      mountJournalMap(ov.querySelector('#pj-th-map'), list, { height: '100%', noLine: false, nums: nums, two: two, ready: function (m, mk, r) {
        map = m; pins = mk; real = r || {}; coords = lineOf(list).concat(realCoords(real));
        try { m.setPaintProperty('pj-walk-dots', 'line-opacity', 0.45); } catch (e) { /* no layer */ }
        if (m.getLayer('place-labels')) m.setFilter('place-labels', ['all', m.getFilter('place-labels'), ['!=', ['get', 'kind'], 'locality']]);   // the title says the town
        if (at >= list.length) lastView(); else if (at >= 0) moveTo(at, true);
      } });
    }
    function seg(i, f) { for (var k = 0; k < segEls.length; k++) segEls[k].style.transform = 'scaleX(' + (k < i ? 1 : k === i ? f : 0) + ')'; }
    // The played part of the walk: each person's line grows with their own entries. Someone with a real walk gets its runs,
    // grown by the time of the entry being shown (see grown()); anyone else gets the straight line from entry to entry.
    function recolour(w) { if (two) { var k = person(w.a).k; w.c = auColor(k); w.o = k === 1 ? -2.5 : k === 2 ? 2.5 : 0; } return w; }
    function growLine(toIdx) {
      if (!map) return;
      var src = map.getSource('pj-done'); if (!src) return;
      var e = list[toIdx], tNow = e ? e.at : 0, first = Infinity;
      Object.keys(real).forEach(function (a) { real[a].forEach(function (x) { first = Math.min(first, x.start); }); });
      var tPrev = doneIdx >= 0 && list[doneIdx] ? list[doneIdx].at : Math.min(tNow, first);
      var walks = walksOf(list.slice(0, toIdx + 1), real).map(recolour);
      var played = function (t) { return walks.map(function (x) { return x.runs ? Object.assign({}, x, { runs: grown(real[x.a], t) }) : x; }); };
      var w = e && e.place ? walks.filter(function (x) { return !x.runs && x.a === authorId(e); })[0] : null;
      var forward = toIdx > doneIdx; doneIdx = toIdx;
      cancelAnimationFrame(lineRaf);
      var straight = w && w.coords.length >= 2;
      if (calm() || !forward || !(straight || walks.some(function (x) { return x.runs; }))) { src.setData(walkData(played(tNow))); return; }
      var all = straight ? w.coords : [], from = all[all.length - 2], to = all[all.length - 1], base = all.slice(0, -1), t0 = performance.now(), D = 1400;
      var tick = function (now) {
        var f = Math.min(1, Math.max(0, (now - t0) / D)), ef = 1 - Math.pow(1 - f, 3);
        if (straight) w.coords = base.concat([[from[0] + (to[0] - from[0]) * ef, from[1] + (to[1] - from[1]) * ef]]);
        src.setData(walkData(played(tPrev + (tNow - tPrev) * ef)));
        if (f < 1) lineRaf = requestAnimationFrame(tick);
      };
      lineRaf = requestAnimationFrame(tick);
    }
    function wholeLine() { // the end: every walk, to its last point
      var src = map && map.getSource('pj-done'); if (!src) return;
      cancelAnimationFrame(lineRaf); src.setData(walkData(walksOf(list, real).map(recolour)));
    }
    function seen() { if (stage.offsetLeft > ov.clientWidth / 3) return { top: 0, bottom: map.getContainer().clientHeight }; var t = ov.querySelector('.pj-th-top'); var off = map.getContainer().getBoundingClientRect().top - ov.getBoundingClientRect().top; return { top: Math.max(0, t.offsetTop + t.offsetHeight - off), bottom: stage.offsetTop + stage.lastChild.offsetTop - off }; }
    function moveTo(i, instant) {
      if (!map) return;
      var e = list[i];
      if (e.place) {
        var opts = { center: [e.place.lon, e.place.lat], zoom: Math.max(15.5, Math.min(17, map.getZoom())), offset: [0, Math.round((seen().top + seen().bottom - map.getContainer().clientHeight) / 2)] };
        if (instant || calm()) map.easeTo(Object.assign({ animate: false }, opts)); /* jumpTo takes no offset */ else map.easeTo(Object.assign({ duration: 1600, easing: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; } }, opts));
      }
      growLine(i);
    }
    // The end: the whole walk between the strip and the panel, every stop wholly in view. The room a stop needs is measured, not guessed.
    // Where photographs would touch, or hide the line between two stops, each stop is a point with its number instead.
    function asPoints(yes) {
      if (ov.classList.contains('pj-points') === yes) return;
      ov.classList.toggle('pj-points', yes);
      pins.forEach(function (m) {
        m.getElement().classList.remove('pj-nonum');
        if (yes) { m.pjOff = m.getOffset(); m.setOffset([0, 0]); } else if (m.pjOff) m.setOffset(m.pjOff);
      });
    }
    function lastView() {
      if (!map) return;
      map.resize(); map.stop(); asPoints(false);   // a map that has just arrived may still hold another height
      var b = new maplibregl.LngLatBounds(coords[0], coords[0]), s = seen(), AIR = 8;
      coords.forEach(function (c) { b.extend(c); });
      var fit = function () {
        var r = { top: 0, right: 0, bottom: 0, left: 0 };
        pins.forEach(function (m) {
          var el = m.getElement(), z = el.getBoundingClientRect(), f = m.getOffset(), p = { x: (z.left + z.right) / 2 - f.x, y: (z.top + z.bottom) / 2 - f.y };   // its place, from the stop itself: right also while the map settles
          [el].concat(Array.prototype.slice.call(el.children)).forEach(function (x) {
            var q = x.getBoundingClientRect(); if (!q.width) return;
            r.top = Math.max(r.top, p.y - q.top); r.bottom = Math.max(r.bottom, q.bottom - p.y);
            r.left = Math.max(r.left, p.x - q.left); r.right = Math.max(r.right, q.right - p.x);
          });
        });
        return { padding: { top: s.top + r.top + AIR, bottom: map.getContainer().clientHeight - s.bottom + r.bottom + AIR, left: r.left + AIR, right: r.right + AIR }, maxZoom: 17 };
      };
      var places = function (cam) { var k = Math.pow(2, cam.zoom - map.getZoom()); return pins.map(function (m) { var p = map.project(m.getLngLat()), o = m.getOffset(); return { x: p.x * k + o.x, y: p.y * k + o.y, off: o, el: m.getElement() }; }); };
      var o = fit(), cam = map.cameraForBounds(b, o), at1 = cam ? places(cam) : [];
      var boxes = at1.map(function (p) { var w = p.el.offsetWidth / 2, h = p.el.offsetHeight / 2; return { l: p.x - w, r: p.x + w, t: p.y - h, b: p.y + h, x: p.x - p.off.x, y: p.y - p.off.y }; }), who = list.filter(function (e) { return e.place; }).map(authorId);
      var touch = boxes.some(function (p, i) { return boxes.some(function (q, j) { return j > i && p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b; }); });
      var hidden = boxes.some(function (p, i) { // the line from here to this person's next stop: at least 12 px of it must be seen
        var j = who.indexOf(who[i], i + 1), q = boxes[j], d = q ? Math.hypot(q.x - p.x, q.y - p.y) : 0, n = Math.ceil(d / 2), free = 0;
        for (var k = 0; k < n; k++) { var x = p.x + (q.x - p.x) * k / n, y = p.y + (q.y - p.y) * k / n; if (!boxes.some(function (o) { return x > o.l && x < o.r && y > o.t && y < o.b; })) free += d / n; }
        return d > 1 && free < 12;
      });
      var heap = !cam || touch || hidden;
      if (heap) {
        asPoints(true); o = fit(); cam = map.cameraForBounds(b, o);
        // Numbers never lie on each other: the first and the last stop keep theirs, then the others in order.
        var l = cam ? places(cam) : [], kept = [];
        l.slice(0, 1).concat(l.length > 1 ? l.slice(-1) : [], l.slice(1, -1)).forEach(function (p) {
          var free = kept.every(function (q) { return Math.abs(p.x - q.x) >= 40 || Math.abs(p.y - q.y) >= 22; });
          if (free) kept.push(p); p.el.classList.toggle('pj-nonum', !free);
        });
      }
      map.fitBounds(b, Object.assign({ duration: calm() ? 0 : 900 }, o));
      wholeLine();
    }
    function card(e, i) {
      var meta = kindName(e) + ' ' + pad(i + 1) + ' of ' + pad(list.length) + dot() + hm(e.at) + (cityOf(e.place) ? dot() + cityOf(e.place).name : '');
      var by = two ? '<p class="pj-byline pj-th-by">' + auTag(authorId(e)) + '<span>' + esc(person(authorId(e)).name) + '</span></p>' : '';
      var body = '';
      if (e.kind === 'photo') body = '<div class="pj-th-photo"><canvas data-thumb="' + esc(e.id) + '" data-which="main"></canvas></div>';
      if (e.kind === 'sound') body = '<div class="pj-th-sound">' + waveSvg(e.media && e.media.peaks, 'pj-wave pj-wave-big') + '<span class="pj-playhead" aria-hidden="true"></span></div>';
      var words = e.kind === 'words' ? '<p class="pj-th-words">' + esc(e.text || e.title) + '</p>' : (e.text ? '<p class="pj-th-text">' + esc(e.text) + '</p>' : '');
      var lf = e.life || {}, cells = [];
      ['A', 'L', 'I', 'F', 'E'].forEach(function (k) { var v = k === 'L' ? e.look : lf[k]; if (v) cells.push('<span class="pj-th-lv"><span class="pj-badge pj-b-' + k + '">' + k + '</span><span class="pj-num">' + esc(v) + '</span></span>'); });
      var lifeRow = cells.length ? '<div class="pj-th-life" aria-label="Look and settings">' + cells.join('') + '</div>' : '';
      return '<article class="pj-th-card pj-k-' + e.kind + '">' + body + '<div class="pj-th-cap">' + by + '<p class="pj-th-meta pj-num">' + esc(meta) + '</p>' + lifeRow + (e.title && e.kind !== 'words' ? '<h2 class="pj-th-title">' + esc(e.title) + '</h2>' : (e.title && e.text ? '<h2 class="pj-th-title">' + esc(e.title) + '</h2>' : '')) + words + '</div></article>';
    }
    function endCard() {
      return '<article class="pj-th-card pj-th-end"><div class="pj-th-cap"><p class="pj-th-meta pj-num">' + esc(title) + '</p><h2 class="pj-th-title">' + plural(list.length, 'moment') + (pl ? ' in ' + esc(pl) : '') + '</h2>' +
        '<p class="pj-th-text">' + (km ? esc(km) + '. ' : '') + counts(list).replace(/(\d) /g, '$1\u00a0') + (km ? ', from ' + hm(list[0].at) + ' to ' + hm(list[list.length - 1].at) : '') + '.</p>' +
        '<div class="pj-row2"><button type="button" class="pj-btn" id="pj-th-again">Play again</button><button type="button" class="pj-btn pj-primary" id="pj-th-done">Done</button></div></div></article>';
    }
    function durFor(e) {
      if (e.kind === 'photo') return 5200 + (e.text ? Math.min(5000, e.text.length * 35) : 0);
      if (e.kind === 'words') return Math.max(4000, Math.min(12000, 2500 + (e.text || '').length * 45));
      return Math.max(3000, Math.min(30000, ((e.media && e.media.dur) || 6) * 1000 + 600));
    }
    function show(html) {
      var olds = Array.prototype.slice.call(stage.children);   // all of them: quick taps on Next can leave more than one
      var wrap = document.createElement('div'); wrap.className = 'pj-th-slot'; wrap.innerHTML = html;
      stage.appendChild(wrap);
      olds.forEach(function (old) { if (calm()) old.remove(); else { old.classList.add('pj-out'); setTimeout(function () { old.remove(); }, 340); } });
      if (!calm()) requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.classList.add('pj-in'); }); }); else wrap.classList.add('pj-in');
      return wrap;
    }
    function step(i) {
      clearTimeout(timer); stopSound();
      if (i < 0) i = 0;
      if (i >= list.length) {
        at = list.length; seg(list.length, 1);
        var w0 = show(endCard());
        w0.querySelector('#pj-th-again').addEventListener('click', function () { doneIdx = -1; if (map && map.getSource('pj-done')) map.getSource('pj-done').setData(walkData([])); var held = document.activeElement === this; step(0); if (held) pauseBtn.focus({ preventScroll: true }); });
        w0.querySelector('#pj-th-done').addEventListener('click', exit);
        var c0 = ov.querySelector('.pj-th-controls'), held = c0.contains(document.activeElement);
        ov.classList.add('pj-at-end'); if (held) w0.querySelector('#pj-th-done').focus({ preventScroll: true });
        lastView();
        return;
      }
      at = i; ov.classList.remove('pj-at-end'); asPoints(false);
      var e = list[i];
      var w = show(card(e, i));
      paintAll(w);
      moveTo(i, false);
      stepDur = durFor(e); stepStart = performance.now(); remaining = stepDur;
      var photo = w.querySelector('.pj-th-photo canvas');
      if (photo && !calm()) { photo.style.transitionDuration = stepDur + 'ms, 320ms'; requestAnimationFrame(function () { requestAnimationFrame(function () { photo.classList.add('pj-drift'); }); }); }
      if (e.kind === 'sound') {
        var ph = w.querySelector('.pj-playhead');
        playSound(e.id, function (f) { if (ph) ph.style.transform = 'scaleX(' + f + ')'; }, function () { if (at === i && !paused) step(i + 1); })
          .then(function (dur) { if (dur && at === i) { clearTimeout(timer); stepDur = dur * 1000 + 600; } }, function () { /* cannot play: timer moves on */ });
      }
      schedule();
      progress();
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(function () { if (!paused && list[at] && (list[at].kind !== 'sound' || Play.id !== list[at].id)) step(at + 1); else if (!paused && list[at]) schedule(); }, Math.max(200, remaining)); }
    function progress() {
      if (closed || at >= list.length) return;
      var f = paused ? (stepDur - remaining) / stepDur : Math.min(1, (performance.now() - stepStart + (stepDur - remaining)) / stepDur);
      seg(at, Math.max(0, Math.min(1, f)));
      if (!paused) requestAnimationFrame(progress);
    }
    var pauseBtn = ov.querySelector('#pj-th-pause');
    pauseBtn.addEventListener('click', function () {
      paused = !paused;
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      if (paused) { remaining = Math.max(0, remaining - (performance.now() - stepStart)); clearTimeout(timer); if (at >= 0 && list[at].kind === 'sound') stopSound(); }
      else if (at < 0) step(0);
      else { stepStart = performance.now(); if (list[at].kind === 'sound') step(at); else { schedule(); progress(); } }
    });
    ov.querySelector('#pj-th-next').addEventListener('click', function () { paused = false; pauseBtn.textContent = 'Pause'; step(at + 1); });
    ov.querySelector('#pj-th-prev').addEventListener('click', function () { paused = false; pauseBtn.textContent = 'Pause'; step(at - 1); });
    // A title card first, then the walk.
    var start = show('<article class="pj-th-card pj-th-end"><div class="pj-th-cap"><p class="pj-th-meta pj-num">' + esc(counts(list)) + '</p><h2 class="pj-th-title pj-th-big">' + esc(title) + '</h2>' + (pl || two ? '<p class="pj-th-text">' + esc([two ? namesOf(list) : '', pl].filter(Boolean).join(dot())) + '</p>' : '') + '</div></article>');
    timer = setTimeout(function () { if (!closed && at < 0) step(0); }, calm() ? 1200 : 2200);
    start.addEventListener('click', function () { if (at < 0) { paused = false; pauseBtn.textContent = 'Pause'; step(0); } });
  }
  // ------------------------------------------------------------------ Together: two journals, one trip
  // Each phone keeps its own journal. "Share my day" makes one file with the entries written here; the other phone
  // adds it. Nothing is sent by the app itself: the phone's share sheet does it, to whom the user picks.
  // A person is { id, name, pick (1 or 2), since }. Names are typed on the phone and never leave it except inside a shared file.
  var AU = { 0: '#F3EFE6', 1: '#8FC7DC', 2: '#E8B08A', 3: '#D8D0C2' };
  function auColor(k) {
    if (v2()) return lineInk(k);
    var v = '';
    try { v = M.root ? getComputedStyle(M.root).getPropertyValue('--pj-au' + k).trim() : ''; } catch (e) { /* default below */ }
    return /^#[0-9a-f]{6}$/i.test(v) ? v : AU[k] || AU[0];
  }
  function me() { return S.meta.me || null; }
  // Entries written before the name was set have no author: they belong to this phone.
  function isMine(e) { var m = me(); return !e.author || !!(m && (e.author === m.id || (m.also || []).indexOf(e.author) >= 0)); }
  function authorId(e) { var m = me(); return isMine(e) ? (m ? m.id : '') : e.author; }
  function others() { var p = S.meta.people || {}, m = me(); return Object.keys(p).map(function (k) { return p[k]; }).filter(function (x) { return !m || (x.id !== m.id && (m.also || []).indexOf(x.id) < 0); }); }
  function people() { return others().concat([me() || { id: '', name: 'This phone', pick: 1, since: 9e15 }]).sort(function (a, b) { return (a.since || 0) - (b.since || 0) || (a.id < b.id ? -1 : 1); }); }
  // Both phones work out the same marks: whoever set a name first keeps the pick, the other takes the free one.
  function marks() {
    var used = {}, out = {};
    people().forEach(function (p) { var k = p.pick === 2 ? 2 : 1; if (used[k]) k = used[3 - k] ? 3 : 3 - k; used[k] = 1; out[p.id] = k; });
    return out;
  }
  function person(id) {
    var p = people().filter(function (x) { return x.id === id; })[0] || { id: id, name: 'Someone' };
    return { id: p.id, name: p.name, k: marks()[p.id] || 3, mine: p.id === (me() ? me().id : '') };
  }
  function initial(name) { return (Array.from(String(name || '').trim())[0] || '?').toUpperCase(); }
  function auTag(id) { var p = person(id); return '<span class="pj-au pj-au-' + p.k + '" aria-hidden="true">' + esc(initial(p.name)) + '</span>'; }
  function multi(list) { var a = null, two = false; list.forEach(function (e) { var x = authorId(e); if (a === null) a = x; else if (x !== a) two = true; }); return two; }
  // The author filter (Both, or one person), kept while the app is open. It only acts where two people have entries.
  function pick(list) { if (M.who == null || !multi(list)) return list; var f = list.filter(function (e) { return authorId(e) === M.who; }); return f.length ? f : list; }
  function whoChips(list) {
    if (!multi(list)) return '';
    var ids = {}; list.forEach(function (e) { ids[authorId(e)] = 1; });
    var who = M.who != null && ids[M.who] ? M.who : null;
    var ps = Object.keys(ids).map(person).sort(function (a, b) { return (b.mine ? 1 : 0) - (a.mine ? 1 : 0); });
    return '<div class="pj-chips" role="group" aria-label="Whose entries"><button type="button" class="pj-chip" data-who="*" aria-pressed="' + (who === null) + '">' + (ps.length > 2 ? 'All' : 'Both') + '</button>' +
      ps.map(function (p) { return '<button type="button" class="pj-chip pj-whochip" data-who="' + esc(p.id) + '" aria-pressed="' + (who === p.id) + '">' + auTag(p.id) + '<span>' + esc(p.name) + '</span></button>'; }).join('') + '</div>';
  }
  function bindWho() { qa('[data-who]').forEach(function (b) { on(b, 'click', function () { var w = b.getAttribute('data-who'); M.who = w === '*' ? null : w; render(); }); }); }
  // Frame numbers always come from the whole list, so a filtered view keeps them.
  function numbersOf(list) { var n = {}; list.forEach(function (e, i) { n[e.id] = i + 1; }); return n; }
  // Kilometres between entries, each person's own walk; from the walk itself (its metres, gaps left out) when this person has one.
  function kmText(list, real) {
    var by = {}, order = [], walk = false;
    list.forEach(function (e) { var a = authorId(e); if (!by[a]) { by[a] = []; order.push(a); } by[a].push(e); });
    var one = order.map(function (a) { var r = real && real[a]; if (r) walk = true; return { a: a, d: r ? realMetres(r) / 1000 : walked(by[a]) }; }).filter(function (x) { return x.d >= 0.05; });
    if (!one.length) return '';
    if (order.length < 2) return one[0].d.toFixed(1) + (walk ? ' km walked' : ' km between entries');
    return one.map(function (x) { return person(x.a).name + ' ' + x.d.toFixed(1) + ' km'; }).join(', ');
  }
  function namesOf(list) { var ids = {}; list.forEach(function (e) { ids[authorId(e)] = 1; }); return Object.keys(ids).map(function (i) { return person(i).name; }).join(' and '); }

  // ---- what goes in the file
  function blankWords(e) { return e.kind === 'words' && isBlank(e); }
  function shareable(e) { return isMine(e) && !e.deletedAt && !e.onlyMe && !blankWords(e); }
  function mineScope(scope) {
    var day = scope.slice(5);
    if (day === 'new') { var t = S.meta.lastShare || 0; return live().filter(function (e) { return shareable(e) && (e.updatedAt || 0) > t; }); }
    return live().filter(function (e) { return shareable(e) && e.day === day; });
  }
  // Entries the other phone should put away: deleted here, or marked "only for me" after they were shared.
  function goneIds() {
    return S.entries.filter(function (e) { return isMine(e) && (e.deletedAt || e.onlyMe); }).map(function (e) { return e.id; }).concat(S.meta.purged || []);
  }
  // What was really sent: sharedIds, and goneSent (take-backs the other phone was told about). A phone that shared before these
  // were kept (22 December) goes by dates: written before that last share counts as sent.
  function wasShared(e) { return (S.meta.sharedIds || []).indexOf(e.id) >= 0 || (e.createdAt || 0) <= ((S.meta.sharedIds ? S.meta.sharedFrom : S.meta.lastShare) || 0); }
  function toTakeBack() {
    var told = S.meta.goneSent || null;
    return goneIds().filter(function (id) {
      if (told) { if (told.indexOf(id) >= 0) return false; }
      var e = byId(id); if (!e) return true;                                 // deleted for good: only kept in the list if it was shared
      return wasShared(e) && (told || (e.updatedAt || 0) > (S.meta.lastShare || 0) || (e.deletedAt || 0) > (S.meta.lastShare || 0));
    });
  }
  // The same for walks. Only walks that really went out are named in a file: sharedWalks (ids sent), goneWalks (take-backs already told).
  function goneWalks(T) {
    var sent = S.meta.sharedWalks || [], told = S.meta.goneWalks || [];
    if (!sent.length) return Promise.resolve([]);
    return T.pack({ whole: true }).then(function (l) {
      var have = {}; l.forEach(function (w) { have[w.id] = w; });
      return sent.map(function (id) {
        var w = have[id]; if (w) return w.deletedAt || w.onlyMe ? { id: id, at: w.updatedAt || 0 } : null;
        return told.filter(function (g) { return g.id === id; })[0] || null;   // deleted for good since: goes on being named
      }).filter(Boolean);
    });
  }
  function untold(gone) { var told = (S.meta.goneWalks || []).map(function (g) { return g.id; }); return gone.filter(function (g) { return told.indexOf(g.id) < 0; }); }
  // My walks that can go: never sent, changed since the last share, or taken back before and free again. Not by date alone: a walk that
  // could not be read at one share is still offered at the next.
  function newWalks(T) {
    var sent = S.meta.sharedWalks || [], told = (S.meta.goneWalks || []).map(function (g) { return g.id; }), t = S.meta.lastShare || 0;
    return T.pack({ whole: false }).then(function (l) { return l.filter(function (w) { return sent.indexOf(w.id) < 0 || told.indexOf(w.id) >= 0 || (w.updatedAt || 0) > t; }); });
  }
  // Their walks: first the ones they took back, then the new ones. walksAway keeps, for each walk they took back: `at` when (their clock),
  // `put` true when it was put away here for that, `back` while it is being brought back. So an older file cannot bring it back and a newer
  // one can, and a walk put away by the reader stays away. The note is written before the change, so a phone closed in between can go on.
  function mergeWalks(T, j, from, r) {
    var away = Object.assign({}, S.meta.walksAway || {}), num = function (v) { return typeof v === 'number' && isFinite(v) ? v : 0; }, theirs = {};
    var known = function (id) { return Object.prototype.hasOwnProperty.call(away, id) ? away[id] : null; };
    var note = function (id, o) { away[id] = Object.assign({ by: from.id }, o); return setMeta('walksAway', Object.assign({}, away)); };
    return T.list().then(function (l) {
      l.forEach(function (w) { if (w.author === from.id) theirs[w.id] = 1; });
      return (Array.isArray(j.goneWalks) ? j.goneWalks : []).slice(0, 5000).reduce(function (pr, g) {
        return pr.then(function () {
          var id = g && typeof g.id === 'string' && /^[a-z0-9]{3,40}$/i.test(g.id) ? g.id : null, k = id && known(id), at = g && num(g.at);
          if (!id || (k && k.by !== from.id)) return null;
          if (k && (k.at > at || (k.at === at && !(k.put && !k.back && theirs[id])))) return null;
          return note(id, { at: at, put: !!theirs[id] || !!(k && k.put) }).then(function () {
            return theirs[id] ? T.change(id, { deletedAt: Date.now() }).then(function () { delete theirs[id]; r.walksAway++; }) : null;
          });
        });
      }, Promise.resolve());
    }).then(function () {
      var fit = (Array.isArray(j.walks) ? j.walks : []).filter(function (w) { var k = w && known(String(w.id)); return !k || k.by !== from.id || num(w.updatedAt) > k.at; });
      return fit.reduce(function (pr, w) {
        var id = w && String(w.id), k = w && known(id); if (!k || k.by !== from.id || !k.put) return pr;
        return pr.then(function () { return note(id, { at: k.at, put: true, back: true }); }).then(function () { return T.change(id, { deletedAt: null }); })
          .then(function (x) { if (x && !theirs[id]) r.walks++; return note(id, { at: k.at, put: false }); });
      }, Promise.resolve()).then(function () { return fit.length ? T.unpack(fit, { author: from.id, name: from.name }) : null; });
    }).then(function (u) { r.walks += u && u.added || 0; r.walksFailed += u && u.failed || 0; return true; });
  }
  function walksLeft(n) { return plural(n, 'walk') + ' could not be added. Keep the file and try again.'; }
  function shareTag(list) { var m = me(); return 'day-' + (slug(m && m.name) || 'my') + '-' + (list.length ? list[list.length - 1].day : dayKey(Date.now())); }
  function daysText(list) {
    var d = Object.keys(list.reduce(function (a, e) { a[e.day] = 1; return a; }, {})).sort();
    if (!d.length) return '';
    if (d.length === 1) return dayLong(d[0]);
    if (d.length === 2) return dayShort(d[0]) + ' and ' + dayShort(d[1]);
    return dayShort(d[0]) + ' to ' + dayShort(d[d.length - 1]);
  }

  // ---- what comes in: the file was made on another phone, so every field is checked before it is kept or drawn
  function cleanEntry(r) {
    if (!r || typeof r !== 'object' || !/^[a-z0-9]{3,40}$/i.test(String(r.id)) || !Object.prototype.hasOwnProperty.call(KIND, r.kind)) return null;
    var at = Number(r.at); if (!isFinite(at) || r.at == null) return null;
    var str = function (v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; };
    var num = function (v) { v = Number(v); return isFinite(v) ? v : null; };
    var id = function (v) { return typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v) ? v : null; };
    var o = Object.assign({}, r), p = r.place, m = r.media, now = Date.now();
    o.id = String(r.id); o.at = at; o.day = /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : dayKey(at);
    o.createdAt = num(r.createdAt) || at; o.updatedAt = Math.min(num(r.updatedAt) || at, now); o.deletedAt = r.deletedAt ? num(r.deletedAt) || now : null;
    o.title = str(r.title, 300); o.text = str(r.text, 60000);
    o.tags = (Array.isArray(r.tags) ? r.tags : []).filter(function (t) { return typeof t === 'string'; }).slice(0, 12).map(function (t) { return t.slice(0, 40); });
    o.project = id(r.project); o.part = r.part > 0 && r.part < 100 ? Math.round(r.part) : null; o.lead = num(r.lead) || 0; o.mission = num(r.mission); if (r.mission == null) o.mission = null;
    o.look = /^C[1-7]$/.test(r.look) ? r.look : null;
    o.life = r.life && typeof r.life === 'object' ? ['A', 'I', 'F', 'E'].reduce(function (a, k) { if (r.life[k]) a[k] = str(String(r.life[k]), 24); return a; }, {}) : null;
    var lat = p && num(p.lat), lon = p && num(p.lon);
    o.place = p && p.lat != null && p.lon != null && lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat: lat, lon: lon, src: ['photo', 'phone', 'map', 'line'].indexOf(p.src) >= 0 ? p.src : 'phone' } : null;
    if (o.place && num(p.acc)) o.place.acc = num(p.acc);
    if (o.place && str(p.label, 120)) o.place.label = str(p.label, 120);
    if (o.place && str(p.share, 120)) o.place.share = str(p.share, 120);
    o.role = ['drawing', 'steal', 'card'].indexOf(r.role) >= 0 ? r.role : undefined; o.about = id(r.about) || undefined; o.invitation = id(r.invitation) || undefined; o.ink = cleanInk(r.ink);
    o.src = typeof r.src === 'string' ? r.src.slice(0, 300) : null;
    o.media = m && typeof m === 'object' ? { mime: /^(image|audio)\/[a-z0-9.+-]+(;\s*codecs=[a-z0-9.,"]+)?$/i.test(m.mime) ? m.mime : (r.kind === 'photo' ? 'image/jpeg' : 'audio/mp4'), w: num(m.w), h: num(m.h), size: num(m.size), dur: num(m.dur),
      name: str(m.name, 200) || null, camera: str(m.camera, 80) || null, peaks: Array.isArray(m.peaks) ? m.peaks.slice(0, 200).map(function (x) { return Math.max(0, Math.min(1, Number(x) || 0)); }) : null } : null;
    if (r.exp !== undefined) { o.exp = cleanExp(r.exp); if (!o.exp) delete o.exp; }
    o.author = id(r.author); o.onlyMe = !!r.onlyMe;
    o.feelings = Array.isArray(r.feelings) ? r.feelings.filter(function (f) { return typeof f === 'string' && f; }).slice(0, 12).map(function (f) { return f.slice(0, 24); }) : undefined; o.prompt = id(r.prompt) || undefined;
    delete o.file; delete o.withdrawn;
    return o;
  }
  // A finger drawing as strokes: { w, h, s: [[x, y, x, y, ...], ...] }, whole numbers, 60 000 at most.
  function cleanInk(k) {
    if (!k || typeof k !== 'object' || !Array.isArray(k.s)) return undefined;
    var n = 0, int = function (v) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(-32768, Math.min(32767, v)) : 0; }, s = [];
    for (var i = 0; i < k.s.length; i++) { if (!Array.isArray(k.s[i])) continue; n += k.s[i].length; if (n > 60000) break; s.push(k.s[i].map(int)); }
    return { w: Math.max(1, int(k.w)), h: Math.max(1, int(k.h)), s: s };
  }
  function cleanPerson(p) {
    if (!p || typeof p !== 'object' || !/^[a-z0-9]{3,40}$/i.test(String(p.id)) || typeof p.name !== 'string' || !p.name.trim()) return null;
    return { id: String(p.id), name: p.name.trim().slice(0, 24), pick: p.pick === 2 ? 2 : 1, since: Number(p.since) || 0 };
  }
  function cleanProject(p) {
    if (!p || typeof p !== 'object' || !/^[a-z0-9-]{3,40}$/i.test(String(p.id))) return null;
    var s = function (v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; };
    return Object.assign({}, p, { id: String(p.id), title: s(p.title, 200) || 'Project', line: s(p.line, 2000), how: (Array.isArray(p.how) ? p.how : []).map(function (h) { return s(h, 1000); }).filter(Boolean).slice(0, 30),
      startDay: /^\d{4}-\d{2}-\d{2}$/.test(p.startDay || '') ? p.startDay : undefined, kind: s(p.kind, 20),
      count: p.count > 0 && p.count < 100 ? Math.round(p.count) : null, createdAt: Number(p.createdAt) || Date.now(), city: s(p.city, 40),
      slots: Array.isArray(p.slots) ? p.slots.slice(0, 40).filter(function (x) { return x && typeof x === 'object'; }) : p.slots ? null : p.slots });
  }
  function putEntry(rec, m, tb) {
    return tx(['entries', 'media'], 'readwrite', function (t) {
      t.objectStore('entries').put(JSON.parse(JSON.stringify(rec)));
      if (m) t.objectStore('media').put({ id: rec.id + ':main', buf: m, mime: (rec.media && rec.media.mime) || 'application/octet-stream' });
      if (tb) t.objectStore('media').put({ id: rec.id + ':thumb', buf: tb, mime: 'image/jpeg' });
    });
  }
  function thumbOf(m, kind) {
    if (!m || kind !== 'photo') return Promise.resolve(null);
    return createImageBitmap(new Blob([m], { type: 'image/jpeg' })).then(function (b) { return toJpeg(b, 360, 0.8, 1).then(function (t) { if (b.close) b.close(); return t.buf; }); }).catch(function () { return null; });
  }

  // Add the other person's day. Their entries stay theirs: nothing written on this phone is changed, and adding twice adds nothing.
  var SHARED_FIELDS = ['at', 'day', 'title', 'text', 'tags', 'place', 'look', 'life', 'mission', 'project', 'part', 'lead', 'role', 'about', 'ink', 'invitation', 'updatedAt'];
  function mergeDay(j, files) {
    var from = cleanPerson(j.from), m = me();
    if (!from) return Promise.reject(new Error('This file does not say who wrote it. On the other phone, open Journal, then Together, type the name, and share again.'));
    if (m && (from.id === m.id || (m.also || []).indexOf(from.id) >= 0)) return Promise.reject(new Error('This is your own day, made on this phone. Pick the file that came from the other phone.'));
    var r = { from: from, added: [], walks: 0, walksAway: 0, walksFailed: 0, updated: 0, same: 0, put: 0, away: 0, failed: 0, missing: 0 };
    var ppl = Object.assign({}, S.meta.people || {}); ppl[from.id] = from;
    var haveP = {}; (j.projects || []).forEach(function (p) { haveP[p && p.id] = 1; });
    return idbKeys('media').then(function (keys) {
      var has = {}; keys.forEach(function (k) { has[k] = 1; });
      return setMeta('people', ppl).then(function () {
        return (j.projects || []).map(cleanProject).filter(function (p) { return p && !projById(p.id); }).reduce(function (pr, p) { return pr.then(function () { return saveProject(p); }); }, Promise.resolve());
      }).then(function () {
        // The project for two starts on the earlier of the two phones' days, on both phones.
        var a = projById(DUET), b = (Array.isArray(j.projects) ? j.projects : []).filter(function (p) { return p && p.id === DUET; })[0];
        if (a && b && /^\d{4}-\d{2}-\d{2}$/.test(b.startDay || '') && b.startDay < (a.startDay || '9')) { a.startDay = b.startDay; return saveProject(a); }
        return null;
      }).then(function () {
        return (Array.isArray(j.entries) ? j.entries : []).reduce(function (pr, raw) {
          return pr.then(function () {
            var e = cleanEntry(raw);
            if (!e) { r.failed++; return null; }
            // Only their own entries: anything marked private, deleted, or written by someone else is left out.
            if (e.author && e.author !== from.id) return null;
            if (e.onlyMe || e.deletedAt) return null;
            e.author = from.id; e.srcAt = e.updatedAt;
            var file = raw.file && files[raw.file] instanceof ArrayBuffer ? files[raw.file] : null, old = byId(e.id);
            if (!old) {
              if (e.kind !== 'words' && !file) r.missing++;
              return thumbOf(file, e.kind).then(function (tb) { return putEntry(e, file, tb); }).then(function () { S.entries.push(e); r.added.push(e); });
            }
            if (isMine(old) || old.author !== from.id) return null;
            var fill = file && !has[e.id + ':main'] ? file : null;          // the photo or sound was missing the first time
            var newer = e.srcAt > (old.srcAt || 0);
            if (old.deletedAt && !(old.withdrawn && newer)) return null;    // put away on this phone: stays away
            if (!fill && !newer) { r.same++; return null; }
            return thumbOf(fill, e.kind).then(function (tb) {
              var next = Object.assign({}, old);
              if (newer) { SHARED_FIELDS.forEach(function (f) { next[f] = e[f]; }); next.srcAt = e.srcAt; next.deletedAt = null; next.withdrawn = false; }
              return putEntry(next, fill, tb).then(function () { Object.assign(old, next); thumbCache.delete(e.id + ':thumb'); if (newer) r.updated++; else r.put++; });
            });
          }).catch(function (err) { r.failed++; r.lastError = err && err.name === 'QuotaExceededError' ? 'the phone\'s storage is full' : err && err.message; });
        }, Promise.resolve());
      }).then(function () {
        var gone = {}; (Array.isArray(j.gone) ? j.gone : []).forEach(function (g) { gone[String(g)] = 1; });
        return S.entries.filter(function (e) { return gone[e.id] && !isMine(e) && e.author === from.id && !e.deletedAt; }).reduce(function (pr, e) {
          return pr.then(function () { var next = Object.assign({}, e, { deletedAt: Date.now(), withdrawn: true }); return putEntry(next).then(function () { Object.assign(e, next); r.away++; }); }).catch(function () { r.failed++; });
        }, Promise.resolve());
      }).then(function () {
        // Their walks arrive as theirs. unpack checks every field and never touches what this phone made.
        if (!(Array.isArray(j.walks) && j.walks.length) && !(Array.isArray(j.goneWalks) && j.goneWalks.length)) return null;
        return withTrace(function (T) { return mergeWalks(T, j, from, r); }, false).then(function (ok) { // no module, or the storage refused: say so, the file may be the only copy
          if (!ok) r.walksFailed = Math.max(1, (Array.isArray(j.walks) ? j.walks.length : 0) + (Array.isArray(j.goneWalks) ? j.goneWalks.length : 0) - r.walks - r.walksAway);
        });
      });
    }).then(function () { askPersist(); return r; });
  }
  function sayMerge(r) {
    if (r.walksFailed) toast(walksLeft(r.walksFailed), null, null, 9000);
    else if (r.added.length || r.walks) toast([r.added.length ? plural(r.added.length, 'entry', 'entries') : '', r.walks ? plural(r.walks, 'walk') : ''].filter(Boolean).join(' and ') + ' from ' + r.from.name + '.');
    else if (r.updated || r.put || r.away || r.walksAway) toast('Brought up to date.');
    else toast(r.failed ? 'Could not add this day' + (r.lastError ? ': ' + r.lastError : '') + '.' : 'You already have everything in this file.');
  }
  function mergeFile(file) {
    toast('Reading the file...', null, null, 60000);
    return openJournalFile(file).then(function (o) { return mergeDay(o.json, o.files); }).then(function (r) {
      M.lastMerge = r;
      sayMerge(r);
      return r;
    }, function (err) { toast('Could not add it: ' + (err && err.message || err), null, null, 9000); throw err; });
  }

  // ---- the screen
  function halfInner(e) {
    return e.kind === 'photo' ? '<canvas data-thumb="' + esc(e.id) + '" data-which="main" data-cover></canvas>' : e.kind === 'sound' ? waveSvg(e.media && e.media.peaks) : '<span class="pj-w">' + esc((e.text || e.title).slice(0, 120)) + '</span>';
  }
  function markButton(k, sel, label) { return '<button type="button" class="pj-chip pj-markpick" data-markpick="' + k + '" aria-pressed="' + (sel === k) + '"><span class="pj-au pj-au-' + k + '" aria-hidden="true"></span><span>' + label + '</span></button>'; }
  function whoForm(m) {
    return '<input class="pj-input" aria-label="Your name, or an initial" id="pj-myname" maxlength="24" autocomplete="off" autocapitalize="words" value="' + esc(m ? m.name : '') + '" placeholder="Your name, or an initial">' +
      '<div class="pj-chips" role="group" aria-label="Your mark">' + markButton(1, m && m.pick === 2 ? 2 : 1, 'Square') + markButton(2, m && m.pick === 2 ? 2 : 1, 'Round') + '</div>' +
      '<button type="button" class="pj-btn pj-primary pj-full" id="pj-saveme">' + (m ? 'Save' : 'This is me') + '</button>';
  }
  function bindWhoForm(m) {
    var sel = m && m.pick === 2 ? 2 : 1;
    qa('[data-markpick]').forEach(function (b) { on(b, 'click', function () { sel = +b.getAttribute('data-markpick'); qa('[data-markpick]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); press(b); }); });
    on(q('#pj-saveme'), 'click', function () {
      var name = q('#pj-myname').value.trim().slice(0, 24);
      if (!name) { toast('Type a name or an initial first.'); q('#pj-myname').focus(); return; }
      setMeta('me', m ? Object.assign({}, m, { name: name, pick: sel }) : { id: uid('a'), name: name, pick: sel, since: Date.now(), also: [] })
        .then(function () { askPersist(); toast(m ? 'Saved.' : 'Your entries now carry your name.'); render(); }, function (err) { toast('Could not save the name: ' + (err && err.message || err)); });
    });
  }
  function mergeInput() {
    return '<label class="pj-btn pj-filebtn"><input type="file" accept=".zip,application/zip,application/x-zip-compressed,.json" class="pj-mergefile">Add their day</label>';
  }
  function mergeResult(r) {
    var bits = [], n = r.added.length;
    if (r.updated) bits.push(plural(r.updated, 'entry', 'entries') + ' brought up to date');
    if (r.put) bits.push(plural(r.put, 'missing photo or sound', 'missing photos and sounds') + ' filled in');
    if (r.away) bits.push(r.away + ' taken back by ' + r.from.name + ' (in Recently deleted)');
    if (r.walksAway) bits.push(plural(r.walksAway, 'walk') + ' taken back by ' + r.from.name);
    if (r.walksFailed) bits.push(walksLeft(r.walksFailed).slice(0, -1));
    if (r.missing) bits.push(r.missing + ' came without the photo or sound: use the ZIP as it was sent');
    if (r.failed) bits.push(r.failed + ' could not be read' + (r.lastError ? ' (' + r.lastError + ')' : ''));
    var days = r.added.map(function (e) { return e.day; }).sort(), day = days[days.length - 1];
    var what = [n ? plural(n, 'new entry', 'new entries') : '', r.walks ? plural(r.walks, 'walk') : ''].filter(Boolean).join(', ') || (r.failed || r.walksFailed ? '' : 'nothing new');
    return '<section class="pj-merged" id="pj-merged"><h2 class="pj-h3 pj-byline">' + auTag(r.from.id) + '<span>' + esc('From ' + r.from.name + (what ? ': ' + what : '')) + '</span></h2>' +
      (bits.length ? '<p class="pj-quiet">' + esc(bits.join('. ')) + '.</p>' : '') +
      (day ? '<div class="pj-row3 pj-acts"><a class="pj-btn" href="' + href('play/' + day) + '">Play it</a><a class="pj-btn" href="' + href('day/' + day) + '">See the day</a></div>' : '') + '</section>';
  }
  function renderTogether() {
    var m = me(), L = live(), oth = others();
    if (!m) {
      M.root.innerHTML = head('Who writes on this phone?', '', [href(''), 'Journal']) + '<div class="pj-who">' + whoForm(null) + '</div>';
      bindWhoForm(null); return;
    }
    var fresh = mineScope('mine-new'), back = toTakeBack(), kept = L.filter(function (e) { return isMine(e) && e.onlyMe && back.indexOf(e.id) < 0 && (e.updatedAt || 0) > (S.meta.lastShare || 0); }).length;
    var o1 = oth[0] || null, mineL = L.filter(isMine), theirL = o1 ? L.filter(function (e) { return e.author === o1.id; }) : [];
    var days = {}; L.filter(shareable).forEach(function (e) { (days[e.day] = days[e.day] || []).push(e); });
    var lastShare = S.meta.lastShare ? dayShort(dayKey(S.meta.lastShare)) + ', ' + hm(S.meta.lastShare) : '';
    // What is ready to share: entries, and the walks PocketTrace would pack (a day with only a walk can be shared).
    var shareHtml = function (nw, nb) {
      var nback = back.length + (nb || 0);
      var line = [fresh.length ? counts(fresh) : '', nw ? plural(nw, 'walk') : '', nback ? nback + ' to take back' : ''].filter(Boolean).join(dot());
      return fresh.length || nw || nback ? '<button type="button" class="pj-btn pj-primary" id="pj-share" disabled>' + (fresh.length || nw ? 'Share my day' : nback > 1 ? 'Take them back' : 'Take it back') + '</button><p class="pj-quiet" id="pj-sharestate">' + esc(line) + (kept ? '<br>' + kept + ' kept for you' : '') + '</p>'
        : '<p class="pj-quiet">' + (lastShare ? 'Shared ' + esc(lastShare) : 'Nothing kept yet') + '</p>';
    };
    // Two columns, two people: the last picture each one kept, and under it what each can do.
    var face1 = function (l, id, empty) { var e = l.filter(function (x) { return x.kind === 'photo'; }).pop() || l[l.length - 1]; return e ? '<a class="pj-face" href="' + href('e/' + e.id) + '" aria-label="' + esc('Last kept by ' + person(id).name) + '">' + halfInner(e) + auTag(id) + '</a>' : '<span class="pj-face pj-faceempty">' + (id ? auTag(id) : '') + (empty || '') + '</span>'; };
    M.root.innerHTML = head('Together', '', [href(''), 'Journal']) + (M.lastMerge ? mergeResult(M.lastMerge) : '') +
      '<div class="pj-sides"><section id="pj-mine">' + face1(mineL, m.id) + '<h2 class="pj-h3">' + esc(m.name) + '</h2>' + '<div id="pj-sharebox">' + shareHtml(0) + '</div></section>' +
      '<section>' + face1(theirL, o1 && o1.id) + '<h2 class="pj-h3">' + esc(o1 ? o1.name : 'The other phone') + '</h2>' + mergeInput() + (theirL.length ? '<p class="pj-quiet">' + esc(counts(theirL)) + '</p>' : '') + '</section></div>' +
      '<details class="pj-details"><summary class="pj-lbl">How to swap</summary><ol class="pj-how"><li>Tap Share my day, then AirDrop or a message to the other phone.</li><li>On that phone, save it to Files. Leave it as a ZIP.</li><li>Open Together there, tap Add their day and pick it.</li></ol></details>' +
      (Object.keys(days).length ? '<details class="pj-details"><summary class="pj-lbl">Send one day again</summary><div class="pj-rows">' + Object.keys(days).sort().reverse().map(function (k) {
        return '<button type="button" class="pj-rowlink" data-again="' + k + '"><span class="pj-rt">' + esc(dayLong(k)) + '</span><span class="pj-rs">' + esc(counts(days[k])) + '</span></button>';
      }).join('') + '</div></details>' : '') +
      '<details class="pj-details"><summary class="pj-lbl">My name and mark</summary>' + whoForm(m) + '</details>';
    paintAll(M.root);
    bindWhoForm(m);
    var ready = null;
    var make = function (scope) {
      var at = Date.now();
      return flush().then(function () { return buildExport(scope); }).then(function (x) { return { at: at, scope: scope, n: x.list.length, ids: x.list.map(function (e) { return e.id; }), gone: goneIds(), back: toTakeBack().length + untold(x.goneWalks).length, walks: x.walks.length, walkIds: x.walks, goneWalks: x.goneWalks, name: 'altair-' + x.tag + '.zip', zip: makeZip(x.files) }; });
    };
    var sent = function (r) {
      M.lastMerge = null;
      var ids = (S.meta.sharedIds || []).concat(r.ids.filter(function (i) { return (S.meta.sharedIds || []).indexOf(i) < 0; })), what = [r.n ? plural(r.n, 'entry', 'entries') : '', r.walks ? plural(r.walks, 'walk') : ''].filter(Boolean).join(' and ');
      return (S.meta.sharedIds ? Promise.resolve() : setMeta('sharedFrom', S.meta.lastShare || 0)).then(function () { return setMeta('sharedIds', ids); }).then(function () { return setMeta('goneSent', r.gone); }).then(function () {
        if (!r.walkIds.length && !r.goneWalks.length) return null;
        var had = S.meta.sharedWalks || [];
        return setMeta('sharedWalks', had.concat(r.walkIds.filter(function (i) { return had.indexOf(i) < 0; }))).then(function () { return setMeta('goneWalks', r.goneWalks); });
      }).then(function () {
        return r.scope === 'mine-new' ? setMeta('lastShare', Math.max(S.meta.lastShare || 0, r.at)) : null;
      }).then(function () { toast(what ? what + ' shared.' : r.back + ' taken back.'); if (M.path === 'together') render(); });
    };
    var send = function (r) {
      var f = window.File ? new File([r.zip], r.name, { type: 'application/zip' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
        return navigator.share({ files: [f] }).then(function () { return sent(r); }, function (err) {
          if (err && err.name === 'AbortError') toast('Not shared. It is still ready here.');
          else { download(r.zip, r.name); return sent(r); }
        });
      }
      download(r.zip, r.name); return sent(r);
    };
    var bindShare = function () {
      var btn = q('#pj-share'); if (!btn) return;
      make('mine-new').then(function (r) {
        ready = r; if (!btn.isConnected) return;
        btn.disabled = false;
      }, function (err) { if (btn.isConnected) { q('#pj-sharestate').textContent = 'Could not get it ready: ' + (err && err.message || err) + '. Leave this screen and come back to try again.'; } });
      on(btn, 'click', function () { if (ready) send(ready); });
    };
    bindShare();
    withTrace(function (T) { return Promise.all([newWalks(T), goneWalks(T)]).then(function (x) { return [x[0].length, untold(x[1]).length]; }); }, [0, 0]).then(function (n) {
      var sec = q('#pj-sharebox'); if (!(n[0] || n[1]) || !sec || !sec.isConnected || M.path !== 'together') return;
      var box = document.createElement('div'); box.innerHTML = shareHtml(n[0], n[1]);
      if (fresh.length) { var st = q('#pj-sharestate'); if (st && /^\d/.test(st.textContent)) st.innerHTML = box.querySelector('#pj-sharestate').innerHTML; return; }
      sec.innerHTML = box.innerHTML;
      bindShare();
    });
    // One day again: the first tap makes the file, the second opens the share sheet (iOS wants a fresh tap for that).
    qa('[data-again]').forEach(function (b) {
      var r = null;
      on(b, 'click', function () {
        if (r) { send(r); return; }
        var s = b.querySelector('.pj-rs'); b.disabled = true; s.textContent = 'Getting it ready...';
        make('mine-' + b.getAttribute('data-again')).then(function (x) { r = x; b.disabled = false; s.textContent = 'Ready (' + mb(x.zip.size) + '). Tap again to share.'; }, function (err) { b.disabled = false; s.textContent = 'Could not get it ready: ' + (err && err.message || err); });
      });
    });
    var inp = q('.pj-mergefile');
    on(inp, 'change', function () { var f = inp.files && inp.files[0]; inp.value = ''; if (f) mergeFile(f).then(function () { if (M.path === 'together') { render(); var el = q('#pj-merged'); if (el) el.scrollIntoView({ block: 'center' }); } }, function () {}); });
  }
  // The row on the home screen.
  function togetherRow() {
    var m = me(), n = m ? mineScope('mine-new').length : 0, k = m ? toTakeBack().length : 0, oth = others();
    var line = n ? plural(n, 'entry', 'entries') + ' to share' + (oth.length === 1 ? ' with ' + oth[0].name : '') : k ? k + ' to take back' : '';
    return '<a class="pj-rowlink" href="' + href('together') + '"><span class="pj-rt">Together</span>' + (line ? '<span class="pj-rs">' + esc(line) + '</span>' : '') + '</a>';
  }

  // An entry written by the other person: read it, hear it, find it on the map. It is changed only on their phone.
  function renderTheirs(e, n, back) {
    var p = person(e.author), lf = e.life || {}, cells = [];
    ['A', 'L', 'I', 'F', 'E'].forEach(function (k) { var v = k === 'L' ? e.look : lf[k]; if (v) cells.push('<span class="pj-th-lv"><span class="pj-badge pj-b-' + k + '">' + k + '</span><span class="pj-num">' + esc(v) + '</span></span>'); });
    M.root.innerHTML = '<a class="back pj-back" href="' + back[0] + '">' + esc(back[1]) + '</a>' +
      '<div class="pj-head pj-head-entry"><h1 class="pj-kind">' + kindName(e) + ' ' + pad(n) + '</h1><span class="pj-byline">' + auTag(p.id) + '<span>' + esc(p.name) + '</span></span></div>' +
      mediaHtml(e) + (e.title ? '<h2 class="pj-theirtitle">' + esc(e.title) + '</h2>' : '') +
      '<p class="pj-meta">' + esc(dayShort(e.day) + ', ' + hm(e.at)) + (cityOf(e.place) ? dot() + esc(cityOf(e.place).name) : '') + '</p>' +
      (e.text ? '<p class="pj-theirtext">' + esc(e.text) + '</p>' : '') + ((e.tags || []).length ? '<p class="pj-quiet">' + esc(e.tags.join(', ')) + '</p>' : '') +
      (cells.length ? '<div class="pj-th-life" aria-label="Look and settings">' + cells.join('') + '</div>' : '') +
      '<div class="pj-row2 pj-endrow">' + (e.place ? '<a class="pj-btn" href="' + href('map/' + e.day) + '">See the day on the map</a>' : '<a class="pj-btn" href="' + href('day/' + e.day) + '">See the day</a>') + '<button type="button" class="pj-btn pj-danger" id="pj-del">Remove here</button></div>';
    if (e.kind === 'photo') { var box = q('.pj-photo'); if (e.media && e.media.w && e.media.h) box.style.aspectRatio = e.media.w + ' / ' + e.media.h; paintAll(M.root); }
    if (e.kind === 'sound') bindPlayer(e);
    on(q('#pj-del'), 'click', function () { deleteEntry(e); });
  }

  // ------------------------------------------------------------------ The week: seven days, whose they were, one picture each
  function addDays(key, n) { var p = key.split('-'); return dayKey(new Date(+p[0], +p[1] - 1, +p[2] + n, 12).getTime()); }
  function mondayOf(key) { return addDays(key, -((dayDate(key).getDay() + 6) % 7)); }
  function weekDays(mon) { return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(mon, i); }); }
  function weekTitle(mon) {
    var a = dayDate(mon), b = dayDate(addDays(mon, 6));
    return a.getDate() + (a.getMonth() === b.getMonth() ? '' : ' ' + MONTHS[a.getMonth()]) + ' to ' + b.getDate() + ' ' + MONTHS[b.getMonth()];
  }
  function weekList(mon) { var end = addDays(mon, 6); return live().filter(function (e) { return e.day >= mon && e.day <= end; }); }
  function byAuthor(list) { var by = {}; list.forEach(function (e) { var a = authorId(e); (by[a] = by[a] || []).push(e); }); return by; }
  // The same order on both phones: the square mark first, then the round one.
  function inMarkOrder(ids) { return ids.slice().sort(function (a, b) { return person(a).k - person(b).k; }); }
  function firstPhoto(list) { return list.filter(function (e) { return e.kind === 'photo'; })[0]; }
  function renderWeek(anchor) {
    var today = dayKey(Date.now()), mon = mondayOf(/^\d{4}-\d{2}-\d{2}$/.test(anchor || '') ? anchor : today);
    var all = weekList(mon), two = multi(all), duo = typeof duetDays === 'function' ? duetDays() : {};
    var rows = weekDays(mon).map(function (k) {
      var l = all.filter(function (e) { return e.day === k; }), by = byAuthor(l), ids = inMarkOrder(Object.keys(by)), d = dayDate(k), future = k > today;
      var ph = l.filter(function (e) { return e.kind === 'photo'; }), pics = ids.map(function (a) { return firstPhoto(by[a]); }).filter(Boolean).slice(0, 2);
      if (ids.length === 1) pics = ph.length > 2 ? [ph[0], ph[Math.floor(ph.length / 2)], ph[ph.length - 1]] : ph;
      var place = placeOfList(l), task = duo[k] ? duo[k].title : '';
      if (v2() && !l.length && !task) return '';   // its place is in the line of seven
      var said = dayLong(k) + (place ? ', ' + place : '') + ': ' + counts(l) + (two && l.length ? ' (' + ids.map(function (a) { return person(a).name + ' ' + by[a].length; }).join(', ') + ')' : '') + (task ? '. Together: ' + task : '');
      return '<a class="pj-wday' + (k === today ? ' pj-today' : '') + (l.length ? '' : ' pj-none') + (future ? ' pj-future' : '') + '" href="' + href('day/' + k) + '" aria-label="' + esc(said) + '"' + (k === today ? ' aria-current="date"' : '') + '>' +
        '<span class="pj-wnum"><b class="pj-num">' + d.getDate() + '</b><span>' + DAYS[d.getDay()].slice(0, 3) + '</span></span><span class="pj-winfo">' +
        (pics.length ? '<span class="pj-wpics">' + pics.map(function (e) { return '<span class="pj-wpic"><canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>' + (two ? auTag(authorId(e)) : '') + '</span>'; }).join('') + '</span>' : '') +
        (l.length || task ? '<span class="pj-wline"><span class="pj-wplace">' + esc(l.length ? (task || place) : task) + '</span>' + (l.length && !two ? '<span class="pj-rs">' + esc(counts(l)) + '</span>' : '') + '</span>' : '') + '</span></a>';
    }).join('');
    var km = kmText(all);
    M.root.innerHTML = head(weekTitle(mon), '', [href(''), 'Journal']) +
      (v2() ? weekStrip(mon) : '') + '<div class="pj-week">' + rows + '</div>' +
      (km ? '<p class="pj-quiet" id="pj-wkm">' + esc(km.replace(' between entries', '')) + '</p>' : '') +
      (all.length ? '<div class="pj-row3"><a class="pj-btn pj-primary" href="' + href('play/w-' + mon) + '">Play</a><a class="pj-btn" href="' + href('map/w-' + mon) + '">Map</a><a class="pj-btn" href="' + href('frame/w-' + mon) + '">' + arrange() + '</a></div>' : '') +
      '<div class="pj-row2"><a class="pj-btn pj-ghost" href="' + href('week/' + addDays(mon, -7)) + '">Week before</a>' + (addDays(mon, 7) <= today ? '<a class="pj-btn pj-ghost" href="' + href('week/' + addDays(mon, 7)) + '">Week after</a>' : '') + '</div>';
    paintAll(M.root);
    realFor(all).then(function (real) {
      var p = q('#pj-wkm'), row = q('.pj-row3');
      if (!hasReal(real) || !M.root.isConnected) return;
      var t = kmText(all, real).replace(' between entries', '').replace(' walked', '');
      if (!p && row && t) { p = document.createElement('p'); p.className = 'pj-quiet'; p.id = 'pj-wkm'; row.parentNode.insertBefore(p, row); }
      if (p) p.textContent = t;
    });
  }
  // Home: the week at a glance, seven small cells with a mark for each person who added something.
  function weekStrip(of) {
    var today = dayKey(Date.now()), mon = of || mondayOf(today), all = weekList(mon);
    return '<div class="pj-strip7">' + weekDays(mon).map(function (k) {
      var l = all.filter(function (e) { return e.day === k; }), ids = inMarkOrder(Object.keys(byAuthor(l))), d = dayDate(k);
      return '<a class="pj-s7' + (k === today ? ' pj-today' : '') + (l.length ? '' : ' pj-none') + '" href="' + href('day/' + k) + '" aria-label="' + esc(dayLong(k) + ': ' + counts(l)) + '"' + (k === today ? ' aria-current="date"' : '') + '><span>' + DAYS[d.getDay()].slice(0, 2) + '</span><b class="pj-num">' + d.getDate() + '</b>' +
        '<span class="pj-s7m">' + ids.map(function (a) { return '<i class="pj-dot pj-dot-' + person(a).k + '"></i>'; }).join('') + '</span></a>';
    }).join('') + '</div>';
  }

  // ------------------------------------------------------------------ A project for two: one instruction a day, two answers, seven pairs
  // The project has a fixed id, so both phones hold the same one and a merge brings the two halves together.
  var DUET = 'pduet1';
  function duetDef() { return ((S.prompts && S.prompts.duets) || [])[0] || null; }
  function duet() { var p = projById(DUET); return p && !p.deletedAt ? p : null; }
  function duetPart(n) { var d = duetDef(); return d ? d.days.filter(function (x) { return x.n === n; })[0] : null; }
  function duetToday(p) { var a = dayDate(p.startDay || dayKey(p.createdAt)), b = dayDate(dayKey(Date.now())); return Math.round((b - a) / 86400000) + 1; }
  function duetDays() {
    var p = duet(), d = duetDef(), out = {}; if (!p || !d) return out;
    d.days.forEach(function (x) { out[addDays(p.startDay || dayKey(p.createdAt), x.n - 1)] = x; }); return out;
  }
  function duetList(n) { return live().filter(function (e) { return e.project === DUET && e.part === n; }); }
  // One picture stands for each person: the one they chose, or the last one they made. A sound or words when there is no photo.
  function half(list) {
    var pickOf = function (kind) { return list.filter(function (e) { return e.kind === kind; }).sort(function (a, b) { return (b.lead || 0) - (a.lead || 0) || b.at - a.at; })[0]; };
    return pickOf('photo') || pickOf('sound') || pickOf('words') || null;
  }
  function duetPeople() {
    var ids = [me() ? me().id : ''].concat(others().map(function (o) { return o.id; })).slice(0, 2);
    return inMarkOrder(ids);
  }
  function halfHtml(e, id, n) {      // n: the large pair of one instruction; in the sheet an empty half says nothing
    var p = id == null ? null : person(id);
    var inner = !e ? '<span class="pj-halfempty">' + (!n ? '' : !p ? 'Comes with their day' : p.mine ? 'Yours' : 'Not here yet') + '</span>'
      : e.kind === 'photo' ? '<canvas data-thumb="' + esc(e.id) + '"' + (n ? ' data-which="main"' : '') + ' data-cover></canvas>'
        : e.kind === 'sound' ? waveSvg(e.media && e.media.peaks) : '<span class="pj-w">' + esc((e.text || e.title).slice(0, 160)) + '</span>';
    return '<span class="pj-half pj-half-' + (e ? e.kind : 'none') + '">' + inner + (p ? auTag(id) : '') + '</span>';
  }
  function pairHtml(n, big) {
    var ids = duetPeople(), l = duetList(n);
    if (ids.length < 2) ids.push(null);
    return '<span class="pj-pair' + (big ? ' pj-pairbig' : l.length ? '' : ' pj-pairnone') + '">' + ids.map(function (id) { return halfHtml(id == null ? null : half(l.filter(function (e) { return authorId(e) === id; })), id, big); }).join('') + '</span>';
  }
  function duetDone() { var d = duetDef(), ids = duetPeople(), n = 0; if (d && ids.length > 1) d.days.forEach(function (x) { var l = duetList(x.n); if (ids.every(function (id) { return l.some(function (e) { return authorId(e) === id; }); })) n++; }); return n; }
  function startDuet() {
    var d = duetDef(), old = projById(DUET);
    var p = Object.assign({ createdAt: Date.now(), missions: [], idea: null, media: ['photo', 'sound', 'words'], count: null }, old || {}, { id: DUET, kind: 'duet', title: d.title, line: d.line, how: d.how, deletedAt: null });
    if (!p.startDay) p.startDay = dayKey(Date.now());
    return saveProject(p);
  }
  function renderDuet(part) {
    var d = duetDef(), p = duet();
    if (!d) { go('', true); return; }
    if (part) { renderDuetPart(+part); return; }
    var how = '<ol class="pj-how">' + d.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>';
    if (!p) {
      M.root.innerHTML = head(d.title, '', [href(''), 'Journal']) + '<p class="pj-statement">' + esc(d.line) + '</p>' +
        '<div class="pj-pairs">' + d.days.map(function (x) { return '<span class="pj-pairrow"><span class="pj-paircap"><span class="pj-num">' + x.n + '</span> ' + esc(x.title) + '</span></span>'; }).join('') + '</div>' +
        '<details class="pj-details"><summary class="pj-lbl">How it works</summary>' + how + '</details>' +
        '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-duetstart">Start today</button></div>';
      on(q('#pj-duetstart'), 'click', function () { startDuet().then(function () { askPersist(); render(); }, function (err) { toast('Could not save the project: ' + (err && err.message || err)); }); });
      return;
    }
    var t = duetToday(p), cur = duetPart(Math.max(1, Math.min(d.days.length, t))), done = duetDone();
    M.root.innerHTML = head(d.title, '', [href(''), 'Journal']) +
      (t <= d.days.length ? '<a class="pj-today-task" href="' + href('duet/' + cur.n) + '"><span class="pj-statement">' + esc(cur.photo) + '</span><span class="pj-num">Day ' + Math.max(1, t) + ', ' + esc(cur.title) + '</span></a>' : '') +
      (me() ? '' : '<a class="pj-btn pj-full" href="' + href('together') + '">Say who writes on this phone</a>') +
      segs(done, d.days.length) + '<div class="pj-pairs">' + d.days.map(function (x) {
        return '<a class="pj-pairrow" href="' + href('duet/' + x.n) + '"><span class="pj-paircap"><span class="pj-num">' + x.n + '</span> ' + esc(x.title) + '</span>' + pairHtml(x.n) + '</a>';
      }).join('') + '</div>' +
      (done ? '<a class="pj-btn pj-primary pj-full" href="' + href('frame/duet') + '">' + (v2() ? 'Arrange them on one sheet' : 'Make one sheet of it') + '</a>' : '') +
      '<details class="pj-details"><summary class="pj-lbl">How it works</summary>' + how + '<button type="button" class="pj-btn pj-danger pj-full" id="pj-duetdel">Remove the project (its entries stay in the journal)</button></details>';
    paintAll(M.root);
    on(q('#pj-duetdel'), 'click', function () { p.deletedAt = Date.now(); saveProject(p).then(function () { toast('Project removed. Its entries are still in the journal.', 'Undo', function () { p.deletedAt = null; saveProject(p).then(function () { go('duet'); }); }); go('projects'); }); });
  }
  function renderDuetPart(n) {
    var x = duetPart(n), p = duet();
    if (!x || !p) { go('duet', true); return; }
    var l = duetList(n), mine = l.filter(isMine), theirs = l.filter(function (e) { return !isMine(e); });
    // Photos already in the journal: the usual evening, when the camera's photos came in first.
    var loose = live().filter(function (e) { return isMine(e) && e.kind === 'photo' && !e.project; }).slice(-12).reverse();
    var chosen = half(mine.filter(function (e) { return e.kind === 'photo'; }));
    M.root.innerHTML = head(x.n + '. ' + x.title, '', [href('duet'), p.title]) +
      '<p class="pj-statement">' + esc(x.photo) + '</p>' + pairHtml(n, true) +
      '<ul class="pj-asks">' + (x.sound ? '<li><span class="pj-mark pj-mark-sound" aria-hidden="true"></span><span>' + esc(x.sound) + '</span></li>' : '') + (x.words ? '<li><span class="pj-mark pj-mark-words" aria-hidden="true"></span><span>' + esc(x.words) + '</span></li>' : '') + '</ul>' +
      (mine.length && theirs.length ? '<section class="pj-evening"><p class="pj-statement">' + esc(x.evening) + '</p><div class="pj-row3 pj-acts"><a class="pj-btn" href="' + href('frame/d-' + n) + '">' + arrange() + ' this pair</a></div></section>' : '') +
      (l.length > (half(mine) ? 1 : 0) + (half(theirs) ? 1 : 0) ? sheet(l) : '') +
      (mine.filter(function (e) { return e.kind === 'photo'; }).length > 1 ? '<div class="pj-picks" role="group" aria-label="Which photo stands for you">' + mine.filter(function (e) { return e.kind === 'photo'; }).map(function (e) { return pickBtn(e, 'lead', chosen === e, 'Use this photo in the pair'); }).join('') + '</div>' : '') +
      (loose.length ? '<span class="pj-lbl">From the journal</span><div class="pj-picks">' + loose.map(function (e) { return pickBtn(e, 'take', false, 'Use the photo from ' + dayShort(e.day) + ', ' + hm(e.at)); }).join('') + '</div>' : '') +
      captureBar(DUET, n);
    paintAll(M.root); bindCapture();
    qa('[data-take]').forEach(function (b) { on(b, 'click', function () { var e = byId(b.getAttribute('data-take')); e.project = DUET; e.part = n; e.lead = Date.now(); saveEntry(e, true, ['project', 'part', 'lead']).then(function () { toast('In the pair.'); render(); }, function () {}); }); });
    qa('[data-lead]').forEach(function (b) { on(b, 'click', function () { var e = byId(b.getAttribute('data-lead')); e.lead = Date.now(); saveEntry(e, true, ['lead']).then(render, function () {}); }); });
    // The first time both halves are here, they come together once.
    var seen = S.meta.pairsSeen || {};
    if (half(mine) && half(theirs) && !seen[n]) {
      seen = Object.assign({}, seen); seen[n] = 1; setMeta('pairsSeen', seen).catch(function () {});
      var hs = qa('.pj-pairbig .pj-half');
      if (!calm()) hs.forEach(function (h, i) { if (h.animate) h.animate([{ transform: 'translateX(' + (i ? 40 : -40) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(0.2,0,0,1)' }); });
    }
  }
  function pickBtn(e, what, on, label) { return '<button type="button" class="pj-pickb" data-' + what + '="' + esc(e.id) + '" aria-pressed="' + !!on + '" aria-label="' + esc(label) + '"><canvas data-thumb="' + esc(e.id) + '" data-cover></canvas></button>'; }
  function duetRow() {
    var d = duetDef(), p = duet(); if (!d) return '';
    var t = p ? duetToday(p) : 0, cur = p ? duetPart(Math.max(1, Math.min(d.days.length, t))) : null;
    return '<a class="pj-rowlink" href="' + href('duet') + '"><span class="pj-rt">' + esc(d.title) + '</span><span class="pj-rs">' + esc(!p ? 'A project for two' : t > d.days.length ? 'Seven pairs' : cur.title) + '</span>' + (p ? segs(duetDone(), d.days.length) : '') + '</a>';
  }

  // ------------------------------------------------------------------ Frames: the day as one picture to send
  // Drawn on a canvas on the phone, from the photos, words and walk the user picks. Shared only through the share sheet.
  // The frame can name the town; it never shows coordinates or a map. Photos stay whole where the design allows it.
  var FACE = '"Plex Cond", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  var BODY = { bg: '#100F0E', ink: '#F3EFE6', mute: '#B5AEA2', line: '#746D62', s: '#1A1917' };
  var PAPER = { bg: '#F4F1EA', ink: '#121110', mute: '#4C473F', line: '#8E877B', s: '#EAE6DD', au: { 1: '#2E7D9A', 2: '#A85F2C', 3: '#6A6358' } };
  var FRAMES = [
    { id: 'proof', name: 'Proof', max: 4, about: 'a contact sheet on black' },
    { id: 'note', name: 'Note', max: 2, about: 'your words large, on paper' },
    { id: 'walk', name: 'Walk', max: 4, about: 'the line you walked, with the photos numbered on it' },
    { id: 'plate', name: 'Plate', max: 1, about: 'one photo and the date' },
    { id: 'pair', name: 'Two eyes', max: 2, about: 'one photo from each of you, side by side' },
    { id: 'seven', name: 'The seven pairs', max: 14, about: 'the whole project in one sheet' }
  ];
  // Everything a frame shows comes from here. A frame is made to be sent, so what is marked "Only for me" is never in it.
  function frameList(scope) {
    var l = scope === 'duet' ? live().filter(function (e) { return e.project === DUET && e.part; }) : /^d-/.test(scope) ? duetList(+scope.slice(2)) : scopeList(scope);
    return l.filter(function (e) { return !e.onlyMe; });
  }
  function frameHead(scope, list) {
    var place = placeOfList(list), d;
    if (scope === 'duet') { d = duetDef(); return { title: d ? d.title : 'Two pairs of eyes', place: place, num: '7', small: 'pairs' }; }
    if (/^d-/.test(scope)) { d = duetPart(+scope.slice(2)); return { title: d ? d.title : '', place: place, num: scope.slice(2), small: 'of 7' }; }
    if (/^w-/.test(scope)) return { title: weekTitle(scope.slice(2)), place: place, num: String(dayDate(scope.slice(2)).getDate()), small: 'to ' + weekTitle(scope.slice(2)).split(' to ')[1] };
    var x = dayDate(scope); return { title: DAYS[x.getDay()] + ' ' + x.getDate() + ' ' + MONTHS[x.getMonth()], place: place, num: String(x.getDate()), small: DAYS[x.getDay()] + ', ' + MONTHS[x.getMonth()] };
  }

  // ---- drawing helpers
  function face(c, w, s) { c.font = w + ' ' + s + 'px ' + FACE; }
  function wrapText(c, text, W) {
    var out = [];
    String(text || '').split(/\n+/).forEach(function (para) {
      var line = '';
      para.trim().split(/\s+/).forEach(function (w) { var t = line ? line + ' ' + w : w; if (!line || c.measureText(t).width <= W) line = t; else { out.push(line); line = w; } });
      if (line) out.push(line);
    });
    return out;
  }
  // The largest size that fits, with even lines. h is measured from the top of the capitals to the last baseline.
  function fitText(c, text, W, H, sizes, weight, lh) {
    var pickd = null, wide = function (ls) { return Math.max.apply(null, ls.map(function (l) { return c.measureText(l).width; }).concat(0)); };
    for (var i = 0; i < sizes.length && !pickd; i++) {
      face(c, weight, sizes[i]); var ls = wrapText(c, text, W), h = 0.7 * sizes[i] + (ls.length - 1) * sizes[i] * lh;
      if (h <= H && wide(ls) <= W) pickd = { s: sizes[i], lines: ls };
    }
    if (!pickd) {
      var s = sizes[sizes.length - 1]; face(c, weight, s);
      var all = wrapText(c, text, W), n = Math.max(1, Math.floor((H - 0.7 * s) / (s * lh)) + 1), cut = all.slice(0, n);
      cut = cut.map(function (l) { while (l.length > 1 && c.measureText(l).width > W) l = l.slice(0, -1); return l; });
      if (all.length > n) { var last = cut[n - 1]; while (last && c.measureText(last + '\u2026').width > W) last = last.slice(0, -1); cut[n - 1] = last.replace(/[\s,.;:]+$/, '') + '\u2026'; }
      return { s: s, w: weight, lh: lh, lines: cut, h: 0.7 * s + (cut.length - 1) * s * lh };
    }
    face(c, weight, pickd.s);
    if (pickd.lines.length > 1 && String(text).indexOf('\n') < 0) { var lo = W * 0.5, hi = W; for (var k = 0; k < 8; k++) { var mid = (lo + hi) / 2, t = wrapText(c, text, mid); if (t.length <= pickd.lines.length && wide(t) <= W) hi = mid; else lo = mid; } var b = wrapText(c, text, hi); if (b.length === pickd.lines.length) pickd.lines = b; }
    return { s: pickd.s, w: weight, lh: lh, lines: pickd.lines, h: 0.7 * pickd.s + (pickd.lines.length - 1) * pickd.s * lh };
  }
  function drawText(c, t, x, y, col, align) { if (!t) return; face(c, t.w, t.s); c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; t.lines.forEach(function (l, i) { c.fillText(l, x, y + 0.7 * t.s + i * t.s * t.lh); }); c.textAlign = 'left'; }
  function lineText(c, s, x, y, size, weight, col, align) { face(c, weight, size); c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y + 0.7 * size); var w = c.measureText(s).width; c.textAlign = 'left'; return w; }
  function drawPhoto(c, im, x, y, w, h) {
    if (!im) { c.fillStyle = '#2F2C28'; c.fillRect(x, y, w, h); return; }
    var k = Math.max(w / im.width, h / im.height), sw = Math.min(im.width, w / k), sh = Math.min(im.height, h / k);   // never a hair more than the photograph: from a bitmap Safari would draw nothing
    c.imageSmoothingQuality = 'high'; c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function drawTile(c, id, x, y, s) {
    var p = person(id); c.fillStyle = v2() ? AU2[p.k] || AU2[0] : auColor(p.k); c.beginPath();
    if (p.k === 2) c.arc(x + s / 2, y + s / 2, s / 2, 0, 7); else if (c.roundRect) c.roundRect(x, y, s, s, s * 0.18); else c.rect(x, y, s, s);
    c.fill(); face(c, 700, s * 0.62); c.fillStyle = '#100F0E'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(initial(p.name), x + s / 2, y + s * 0.72); c.textAlign = 'left';
  }
  // Whole photos in rows of equal height: try every way to break the row, keep the one that shows the most picture.
  function rowsOf(as, W, H, gap, cap) {
    var best = null, n = as.length; if (!n) return { rects: [], w: 0, h: 0 };   // a day of words or of walking only
    for (var m = 0; m < Math.pow(2, Math.max(0, n - 1)); m++) {
      var rows = [[0]]; for (var i = 1; i < n; i++) { if (m & (1 << (i - 1))) rows.push([i]); else rows[rows.length - 1].push(i); }
      var A = rows.map(function (r) { return r.reduce(function (s, j) { return s + as[j]; }, 0); });
      var fixed = gap * (rows.length - 1) + cap * rows.length, inv = 0, off = 0;
      rows.forEach(function (r, q1) { inv += 1 / A[q1]; off += gap * (r.length - 1) / A[q1]; });
      var w = Math.min(W, (H - fixed + off) / inv); if (w <= 0) continue;
      var y = 0, rects = [], area = 0, small = 1e9;
      rows.forEach(function (r, q1) { var h = (w - gap * (r.length - 1)) / A[q1], x = 0; r.forEach(function (j) { var ww = h * as[j]; rects[j] = { x: x, y: y, w: ww, h: h }; area += ww * h; small = Math.min(small, ww * h); x += ww + gap; }); y += h + cap + gap; });
      var score = area + small * 0.8;
      if (!best || score > best.score) best = { score: score, rects: rects, w: w, h: y - gap };
    }
    return best || { rects: [], w: 0, h: 0 };
  }
  // The walk as a line drawing. Returns where each entry sits, so photos can carry a number on it.
  // A person with a real walk (D.real, from PocketTrace) gets its runs, separate, with nothing drawn in the gaps; the entries stay as dots on it
  // so photos can carry their numbers. Anyone else keeps the line from entry to entry.
  function drawTrace(c, D, bx, by, bw, bh, pal, thick, dots) {
    var real = D.real || {}, ends = D.ends || [], ll = function (e) { return [e.place.lon, e.place.lat]; }, all = D.list.filter(function (e) { return e.place && isFinite(e.place.lat); }), pts = all.filter(function (e) { return clearOf(ends, ll(e)); }), P = pts.map(function (e) { return [e.place.lon, e.place.lat]; }).concat(realCoords(real));
    if (!D.walk || P.length < 2 || (pts.length < 2 && !hasReal(real))) return null;
    var c0 = Math.cos(P[0][1] * Math.PI / 180), X = function (p) { return p[0] * c0; }, Y = function (p) { return -p[1]; };
    var xs = P.map(X), ys = P.map(Y), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if ((x1 - x0) + (y1 - y0) < 0.0006) return null;                       // all in one spot: no line to draw
    var k = Math.min(bw / Math.max(1e-9, x1 - x0), bh / Math.max(1e-9, y1 - y0)), ox = bx + (bw - (x1 - x0) * k) / 2, oy = by + (bh - (y1 - y0) * k) / 2;
    var to = function (p) { return { x: ox + (X(p) - x0) * k, y: oy + (Y(p) - y0) * k }; };
    var at = {}, by2 = {}, order = [];
    pts.forEach(function (e) { at[e.id] = to([e.place.lon, e.place.lat]); var a = authorId(e); if (!by2[a]) { by2[a] = []; order.push(a); } by2[a].push(at[e.id]); });
    var ids = order.concat(Object.keys(real).filter(function (a) { return order.indexOf(a) < 0; }));
    c.lineWidth = thick; c.lineCap = 'round'; c.lineJoin = 'round';
    ids.forEach(function (a) {
      var col = ids.length > 1 ? (pal.au ? pal.au[person(a).k] : v2() ? AU2[person(a).k] || AU2[0] : auColor(person(a).k)) : pal.ink, l = by2[a] || [];
      c.strokeStyle = col; c.fillStyle = col;
      if (real[a]) real[a].forEach(function (w) { w.runs.forEach(function (r) { c.beginPath(); r.forEach(function (p, i) { var t = to(p); if (i) c.lineTo(t.x, t.y); else c.moveTo(t.x, t.y); }); c.stroke(); }); });
      else openLine(all.filter(function (e) { return authorId(e) === a; }).map(ll), ends).forEach(function (r) { c.beginPath(); r.forEach(function (p, i) { var t = to(p); if (i) c.lineTo(t.x, t.y); else c.moveTo(t.x, t.y); }); c.stroke(); });
      l.forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, thick * (dots || 1.5), 0, 7); c.fill(); });
    });
    return at;
  }
  function numTag(c, n, x, y, s, pal) { face(c, 700, s * 0.66); var t = pad(n), w = Math.max(s, c.measureText(t).width + s * 0.5); c.fillStyle = pal.ink; c.fillRect(x, y, w, s); c.fillStyle = pal.bg; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(t, x + w / 2, y + s * 0.74); c.textAlign = 'left'; return w; }

  // ---- the designs. Square is 1080 x 1080. Story is 1080 x 1920, with nothing important in the first 200 and last 220 px.
  var DRAW = {
    // The photos first and as wide as they go; the day and the words under them, like the edge of a contact sheet.
    proof: function (c, W, H, D) {
      var st = H > W, m = st ? 64 : 56, top = st ? 210 : 56, bot = st ? H - 230 : H - 60, pal = BODY, iw = W - 2 * m, cap = st ? 62 : 44, gap = st ? 56 : 20;
      var as = D.photos.map(function (p) { return p.a; }), ts = st ? 96 : 46, ps = st ? 46 : 34, y = top;
      if (st) { var t = fitText(c, D.head.title, iw, 190, [104, 92, 80], 600, 1.02); drawText(c, t, m, y, pal.ink); y += t.h + 30; if (D.place) { lineText(c, D.place, m, y, ps, 500, pal.mute); y += ps * 0.7; } y += 56; }
      var under = D.walk && D.photos.length ? (st ? 250 : 128) : 0, sizes = st ? [64, 56, 50, 44] : [38, 34, 31, 28], tw = iw - (under ? under + 60 : 0);
      var words = D.words ? fitText(c, D.words, tw, st ? 330 : 92, sizes, 500, 1.2) : null, line = st ? 0 : ts * 0.7 + (words ? 24 : 0), foot = Math.max(line + (words ? words.h : 0), under);
      var R = rowsOf(as, iw, bot - y - foot - (foot ? gap : 0), 12, cap), x0 = m;
      if (st) y += Math.max(0, bot - y - R.h - foot - gap) * 0.35; 
      R.rects.forEach(function (r, i) {
        var p = D.photos[i], fs = st ? 34 : 26; drawPhoto(c, p.im, x0 + r.x, y + r.y, r.w, r.h);
        var ty = y + r.y + r.h + (st ? 16 : 11), x = x0 + r.x;
        if (D.marks) { drawTile(c, authorId(p.e), x, ty - 4, fs * 1.05); x += fs * 1.05 + 12; }
        x += lineText(c, pad(p.n), x, ty + (D.marks ? 2 : 0), fs, 700, pal.ink) + 12; lineText(c, hm(p.e.at), x, ty + (D.marks ? 2 : 0), fs, 500, pal.mute);
      });
      var by = bot - foot;
      if (under) drawTrace(c, D, W - m - under + 8, bot - under + 8, under - 16, under - 16, pal, st ? 6 : 4);
      if (!st) { var w0 = lineText(c, D.head.title, m, by, ts, 600, pal.ink); if (D.place) lineText(c, D.place, m + w0 + 18, by + (ts - ps) * 0.7, ps, 500, pal.mute); by += line; }
      drawText(c, words, m, st ? bot - (words ? words.h : 0) : by, pal.ink);
    },
    note: function (c, W, H, D) {
      var st = H > W, m = st ? 84 : 72, top = st ? 230 : 76, bot = st ? H - 240 : H - 72, pal = PAPER, iw = W - 2 * m, fs = st ? 40 : 32;
      var text = D.words || D.head.title, room = bot - top, cap = fs + (st ? 40 : 28);
      var words = fitText(c, text, iw, D.photos.length ? room * (st ? 0.6 : 0.52) : room * 0.8, st ? [150, 138, 126, 114, 104, 92, 82, 72, 62, 54, 46] : [118, 108, 98, 88, 78, 68, 60, 52, 46, 40, 34], 600, 1.08);
      var R = rowsOf(D.photos.map(function (p) { return p.a; }), iw, room - words.h - cap - (st ? 90 : 56), 12, 0);
      var free = room - words.h - cap - R.h, y = top + (st ? free * 0.12 : 0);
      drawText(c, words, m, y, pal.ink);
      var py = bot - cap - R.h; if (st) py = Math.min(py, y + words.h + Math.max(80, free * 0.55));
      R.rects.forEach(function (r, i) { drawPhoto(c, D.photos[i].im, m + r.x, py + r.y, r.w, r.h); });
      var sign = D.marks && D.words && D.by != null, cx = m + (sign ? fs * 1.15 + 16 : 0), cy = R.rects.length ? py + R.h + (st ? 30 : 24) : bot - fs * 0.7;
      if (sign) drawTile(c, D.by, m, cy - fs * 0.22, fs * 1.15);
      if (!D.words) lineText(c, D.place || D.head.small, cx, cy, fs, 500, pal.mute); else lineText(c, [D.head.title, D.place].filter(Boolean).join(', '), cx, cy, fs, 500, pal.mute);
      if (D.walk && R.rects.length && R.w < iw - 200) drawTrace(c, D, m + R.w + 60, py + 20, iw - R.w - 80, R.h - 40, pal, st ? 6 : 5);
    },
    walk: function (c, W, H, D) {
      var st = H > W, m = 64, top = st ? 220 : 60, bot = st ? H - 230 : H - 60, pal = BODY, iw = W - 2 * m, fs = st ? 34 : 27;
      var t = fitText(c, D.head.title, iw * 0.72, st ? 170 : 56, st ? [92, 80, 70] : [58, 52, 46], 600, 1.02); drawText(c, t, m, top, pal.ink);
      var y = top + t.h; if (D.place) { y += st ? 28 : 18; lineText(c, D.place, m, y, st ? 44 : 34, 500, pal.mute); y += (st ? 44 : 34) * 0.7; }
      if (D.km) { var kw = lineText(c, 'km', W - m, top + (st ? 40 : 20), st ? 44 : 34, 500, pal.mute, 'right'); lineText(c, D.km, W - m - kw - 14, top, st ? 104 : 70, 700, pal.ink, 'right'); }
      var words = D.words ? fitText(c, D.words, iw, st ? 250 : 110, st ? [58, 52, 46, 40] : [40, 36, 32, 28], 500, 1.2) : null, foot = words ? words.h + (st ? 60 : 36) : 0;
      var cap = 0;
      var R = rowsOf(D.photos.map(function (p) { return p.a; }), iw, st ? 470 : 330, 12, cap);
      if (R.w < iw - 2) { var sum = D.photos.reduce(function (a, p) { return a + p.a; }, 0), h1 = (iw - 12 * (D.photos.length - 1)) / sum, xx = 0; if (h1 <= 480) R = { w: iw, h: h1, rects: D.photos.map(function (p) { var q1 = { x: xx, y: 0, w: h1 * p.a, h: h1 }; xx += h1 * p.a + 12; return q1; }) }; }   // one row, the full width
      var py = bot - foot - R.h;
      var ty = y + (st ? 80 : 54), th = py - ty - (st ? 80 : 50);
      var at = drawTrace(c, D, m + 60, ty, iw - 120, Math.max(60, th), pal, st ? 8 : 6, 1.7), used = [];
      if (!at) lineText(c, 'No walk to draw yet', m, ty, fs, 500, pal.mute);
      D.photos.forEach(function (p, i) {
        var r = R.rects[i]; drawPhoto(c, p.im, m + r.x, py + r.y, r.w, r.h); numTag(c, p.n, m + r.x, py + r.y, st ? 46 : 36, pal);
        if (D.marks) drawTile(c, authorId(p.e), m + r.x + r.w - (st ? 52 : 40), py + r.y + (st ? 6 : 5), st ? 46 : 35);
        var a = at && at[p.e.id]; if (!a) return;
        var s = st ? 46 : 36, x = a.x + 16, yy = a.y - s - 8; while (used.some(function (u) { return Math.abs(u.x - x) < s * 1.3 && Math.abs(u.y - yy) < s; })) yy -= s + 4; used.push({ x: x, y: yy }); numTag(c, p.n, Math.min(x, W - m - s), yy, s, pal);
      });
      drawText(c, words, m, bot - (words ? words.h : 0), pal.ink);
    },
    plate: function (c, W, H, D) {
      var st = H > W, m = 64, pal = BODY, p = D.photos[0], a = p ? p.a : 1.5, tall = a < 0.95;
      var info = function (x, y, w, room, ns, sizes, below) {      // the date, large, with the day and the place next to it (or under it)
        face(c, 700, ns); var nw = c.measureText(D.head.num).width, ls = Math.round(ns * (below ? 0.24 : 0.23));
        lineText(c, D.head.num, x - ns * 0.03, y, ns, 700, pal.ink);
        var tx = below ? x : x + nw + ns * 0.16, ty = below ? y + ns * 0.7 + 34 : y, tw = below ? w : w - (tx - x);
        var s1 = fitText(c, /^\d+$/.test(D.head.num) && D.head.small.indexOf(',') > 0 ? D.head.small.replace(', ', '\n') : D.head.title, tw, ns, [ls * 1.15, ls, ls * 0.85, ls * 0.7], 600, 1.1); drawText(c, s1, tx, ty, pal.ink);
        if (D.place) lineText(c, D.place, tx, ty + s1.h + ls * 0.45, ls * 0.9, 500, pal.mute);
        var used = Math.max(below ? 0 : ns * 0.7, (ty - y) + s1.h + (D.place ? ls * 1.1 : 0)) + (st ? 60 : 40);
        if (D.words) drawText(c, fitText(c, D.words, w, room - used, sizes, 500, 1.2), x, y + used, pal.ink);
      };
      if (!p) { info(m, st ? 260 : 80, W - 2 * m, H - (st ? 560 : 160), 300, [72, 60, 50, 42]); return; }
      if (st && tall) { drawPhoto(c, p.im, 0, 0, W, 1290); info(m, 1350, W - 2 * m, 350, 170, [46, 42, 38, 34]); }
      else if (st) { var h = Math.min(1080, W / a); var top = 610; drawPhoto(c, p.im, 0, top, W, h);
        var save = D.words; D.words = ''; info(m, 260, W - 2 * m, 320, 360, [60]); D.words = save; if (save) drawText(c, fitText(c, save, W - 2 * m, 1690 - top - h - 80, [72, 64, 56, 50, 44, 38], 500, 1.2), m, top + h + 80, pal.ink); }
      else if (tall) { var pw = Math.min(700, H * a); drawPhoto(c, p.im, 0, 0, pw, H); info(pw + 40, 60, W - pw - 80, H - 120, 220, [44, 40, 36, 32, 28], true); }
      else { var hh = D.words ? Math.min(720, W / a) : Math.min(810, W / a); drawPhoto(c, p.im, 0, 0, W, hh); info(m, hh + 52, W - 2 * m, H - hh - 100, D.words ? 150 : 200, [40, 36, 32, 28]); }
      if (D.marks) drawTile(c, authorId(p.e), W - 64 - (st ? 64 : 50), st ? (tall ? 1350 : 260) : (tall ? H - 114 : hh + 52), st ? 64 : 50);
    },
    pair: function (c, W, H, D) {
      var st = H > W, m = 56, pal = BODY, two = D.pair, g = 4, side = !st || two.every(function (p) { return p && p.a < 1; });
      var top = st ? 200 : 0, y, quiet = !D.words && !D.own[0] && !D.own[1], ph = st ? (quiet ? 1000 : 800) : (quiet ? 940 : 716), pw = quiet ? 640 : 520;
      if (st) { var t = fitText(c, D.head.title, W - 2 * m, 100, [92, 80, 70, 60], 600, 1.02); drawText(c, t, m, top, pal.ink); top += t.h + 26; if (D.place) { lineText(c, D.place, m, top, 42, 500, pal.mute); top += 34; } top += 40; }
      var box = side ? [{ x: 0, y: top, w: (W - g) / 2, h: ph }, { x: (W + g) / 2, y: top, w: (W - g) / 2, h: ph }] : [{ x: 0, y: top, w: W, h: pw }, { x: 0, y: top + pw + g, w: W, h: pw }];
      two.forEach(function (p, i) { var b = box[i]; if (p) drawPhoto(c, p.im, b.x, b.y, b.w, b.h); else { c.fillStyle = pal.s; c.fillRect(b.x, b.y, b.w, b.h); lineText(c, 'Not here yet', b.x + b.w / 2, b.y + b.h / 2, 36, 500, pal.mute, 'center'); } });
      y = box[1].y + box[1].h + (st ? 44 : 36);
      if (quiet) {                                                          // no words: the photos take the room, one line under them
        var qx = m; if (D.marks) D.ids.forEach(function (id) { drawTile(c, id, qx, y + 2, 48); qx += 60; });
        if (!st) lineText(c, [D.head.title, D.place].filter(Boolean).join(', '), qx + (D.marks ? 8 : 0), y + 10, 44, 500, pal.ink); return;
      }
      var bot = st ? H - 230 : H - 52, own = two.map(function (p, i) { return D.own[i]; }), cw = (W - 2 * m - 40) / 2, sizes = st ? [50, 46, 42, 38, 34] : [40, 37, 34, 31, 28];
      var titleH = st ? 0 : 58;
      if (own[0] || own[1]) own.forEach(function (tx, i) {
        var x = m + i * (cw + 40), yy = y; if (D.marks) { drawTile(c, D.ids[i], x, yy, 44); yy += 62; }
        if (tx) drawText(c, fitText(c, tx, cw, bot - titleH - yy, sizes, 500, 1.2), x, yy, pal.ink);
      });
      else { var x2 = m; if (D.marks) { D.ids.forEach(function (id) { drawTile(c, id, x2, y, 44); x2 += 56; }); y += 66; } if (D.words) drawText(c, fitText(c, D.words, W - 2 * m, bot - titleH - y, sizes, 500, 1.2), m, y, pal.ink); }
      if (!st) lineText(c, [D.head.title, D.place].filter(Boolean).join(', '), m, bot - 18, 30, 500, pal.mute);
    },
    seven: function (c, W, H, D) {
      var st = H > W, m = 56, pal = BODY, g = 6, title = D.words || D.head.title, i;
      var t = fitText(c, title, W - 2 * m, st ? 190 : 84, st ? [116, 100, 86, 74] : [84, 72, 62, 52], 600, 1.02), top = st ? 200 : 56; drawText(c, t, m, top, pal.ink);
      var y = top + t.h + (st ? 50 : 40), half = function (p, x, yy, w, h, n) { if (p) drawPhoto(c, p.im, x, yy, w, h); else { c.strokeStyle = pal.line; c.lineWidth = 2; c.strokeRect(x + 1, yy + 1, w - 2, h - 2); lineText(c, String(n), x + w / 2, yy + h / 2 - 14, 34, 500, pal.mute, 'center'); } };
      if (st) { var rh = (H - 330 - y - 6 * g) / 7, w2 = (W - 2 * m - g) / 2; for (i = 0; i < 7; i++) { half(D.seven[i][0], m, y + i * (rh + g), w2, rh, i + 1); half(D.seven[i][1], m + w2 + g, y + i * (rh + g), w2, rh, i + 1); } y += 7 * (rh + g); }
      else { var cw = (W - 2 * m - 6 * g) / 7, ch = (H - 130 - y - g) / 2; for (i = 0; i < 7; i++) { half(D.seven[i][0], m + i * (cw + g), y, cw, ch, i + 1); half(D.seven[i][1], m + i * (cw + g), y + ch + g, cw, ch, i + 1); } y += 2 * (ch + g); }
      var x = m, fy = y + (st ? 26 : 20), fs = st ? 38 : 32;
      if (D.marks) D.ids.forEach(function (id) { drawTile(c, id, x, fy, fs * 1.2); x += fs * 1.2 + 14; });
      lineText(c, [D.when, D.place].filter(Boolean).join(', '), x + (D.marks ? 6 : 0), fy + fs * 0.2, fs, 500, pal.mute);
    }
  };

  // ---- pictures and data for one drawing
  var FR = { shots: {} };
  // `max` is the long edge to keep: smaller when many photos share one sheet (iPhone memory).
  function shot(id, max) {
    var k0 = id + ':' + max;
    if (!FR.shots[k0]) FR.shots[k0] = thumbBitmap(id, 'main').then(function (b) {
      if (!b) return null;
      var k = Math.min(1, max / Math.max(b.width, b.height)), cv = document.createElement('canvas'); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k);
      var x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, cv.width, cv.height); if (b.close) b.close(); return cv;
    });
    return FR.shots[k0];
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([Promise.all(['500', '600', '700'].map(function (w) { return document.fonts.load(w + ' 40px "Plex Cond"', 'Aa1'); })), sleep(2500)]).catch(function () {});
  }
  // Words the app puts on a shared picture by itself leave out sentences with a telephone number, an email address or a link.
  // Copied from studio/pick.js (PRIVATE, SENTENCE, clean), which is only loaded with Make: change both together.
  var SENTENCE = /[^.!?\u2026]+(?:[.!?\u2026]+(?!\s|$)[^.!?\u2026]*)*[.!?\u2026]*["'\u2019\u201d)]*/g;
  var PRIVATE = /https?:|www\.|\S@\S|(?:\+|\b0)\d[\d\s()-]{6,}|\d(?:[\s().\/-]{0,2}\d){8,}|\b[\w-]+\.(?:com|ma|net|org|fr|info|co\.uk)\b/i;
  function publicText(t) {
    return String(t || '').split(/\n/).map(function (l) {
      if (!PRIVATE.test(l)) return l;
      var kept = (l.match(SENTENCE) || []).filter(function (s) { return !PRIVATE.test(s); }).join('').trim(); return PRIVATE.test(kept) ? '' : kept;
    }).join('\n').trim();
  }
  // The walk on a shared picture. Off until it is turned on for that picture; choosing the design made of the walk turns it on.
  function walkOn(o) { return o.walk == null ? o.f === 'walk' : !!o.walk; }
  var ENDS_KM = 0.2;
  // Where each person's days began and ended: the first and last entry with a place, private ones too, and the ends of the walks recorded here.
  function dayEnds(list) {
    var days = daysOf(list), by = {};
    live().filter(function (e) { return e.place && isFinite(e.place.lat) && days.indexOf(e.day) >= 0; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (e) { var k = e.day + ' ' + authorId(e); (by[k] = by[k] || []).push(e.place); });
    var ends = Object.keys(by).reduce(function (c, k) { return c.concat(by[k][0], by[k][by[k].length - 1]); }, []);
    return withTrace(function (T) { return T.list().then(function (l) {
      return l.filter(function (w) { return !w.cut && days.indexOf(w.day) >= 0; }).reduce(function (c, w) { var r = lineOfWalk(T, w).runs; return r.length ? c.concat([r[0][0], r[r.length - 1].slice(-1)[0]].map(function (p) { return { lon: p[0], lat: p[1] }; })) : c; }, ends);
    }); }, ends);
  }
  // How near the line from a to b ([lon, lat]) comes to a place, in km.
  function nearKm(a, b, p) {
    var k = Math.cos(p.lat * Math.PI / 180), ax = (a[0] - p.lon) * k, ay = a[1] - p.lat, dx = (b[0] - a[0]) * k, dy = b[1] - a[1], n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0;
    return km(p, { lat: p.lat + ay + t * dy, lon: p.lon + (ax + t * dx) / k });
  }
  function clearOf(ends, a, b) { return ends.every(function (p) { return nearKm(a, b || a, p) > ENDS_KM; }); }
  // A line in pieces: nothing of it within 200 m of an end, also where the walk passes there again.
  function openLine(run, ends) {
    var out = [], cur = [];
    run.forEach(function (p, i) { if (!clearOf(ends, p)) { cur = []; return; } if (!cur.length || !clearOf(ends, run[i - 1], p)) out.push(cur = [p]); else cur.push(p); });
    return out.filter(function (r) { return r.length > 1; });
  }
  // What may be drawn of the walks of these entries, and whether any line is left: a day spent in one square has none.
  function walkParts(list) {
    return Promise.all([realFor(list, true), dayEnds(list)]).then(function (r) {
      var open = {}, pts = {}, all = [];
      Object.keys(r[0]).forEach(function (a) { open[a] = r[0][a].map(function (w) { return Object.assign({}, w, { runs: w.runs.reduce(function (l, run) { return l.concat(openLine(run, r[1])); }, []) }); }); });
      list.forEach(function (e) { var a = authorId(e); if (e.place && isFinite(e.place.lat) && !open[a]) (pts[a] = pts[a] || []).push([e.place.lon, e.place.lat]); });
      all = Object.keys(pts).reduce(function (c, a) { return c.concat.apply(c, openLine(pts[a], r[1])); }, realCoords(open));
      return { whole: r[0], real: open, ends: r[1], left: all.length > 1 };
    });
  }
  function frameDefaults(scope, list) {
    var photos = list.filter(function (e) { return e.kind === 'photo'; }), n = Math.min(4, photos.length), ids = [];
    for (var i = 0; i < n; i++) ids.push(photos[n < 2 ? 0 : Math.round(i * (photos.length - 1) / (n - 1))].id);
    var said = list.filter(function (e) { return publicText(e.text); }).sort(function (a, b) { return (isMine(b) ? 1 : 0) - (isMine(a) ? 1 : 0) || (b.kind === 'words' ? 1 : 0) - (a.kind === 'words' ? 1 : 0) || b.at - a.at; })[0];
    return { by: said ? authorId(said) : null, from: said && scope !== 'duet' ? said.id : null, f: scope === 'duet' ? 'seven' : /^d-/.test(scope) ? 'pair' : 'proof', size: 'square', photos: ids, words: scope === 'duet' ? '' : said ? publicText(said.text).slice(0, 280) : '', walk: null, place: true, marks: multi(list) };
  }
  function drawFrame(cv, scope, o) {
    var list = frameList(scope), nums = numbersOf(list), head2 = frameHead(scope, list), ids = duetPeople(), fr = FRAMES.filter(function (x) { return x.id === o.f; })[0] || FRAMES[0];
    if (ids.length < 2) ids = inMarkOrder(Object.keys(byAuthor(list))).slice(0, 2);
    var W = 1080, H = o.size === 'story' ? 1920 : 1080;
    var chosen = o.photos.map(byId).filter(function (e) { return e && !e.deletedAt && list.indexOf(e) >= 0; }).slice(0, fr.max);
    var load1 = function (e) { return e ? shot(e.id, o.f === 'seven' ? 900 : 1700).then(function (im) { return { e: e, im: im, n: nums[e.id], a: im ? im.width / im.height : 1.5 }; }) : Promise.resolve(null); };
    var D = { list: list, head: head2, place: o.place ? head2.place : '', words: String(o.words || '').trim(), walk: walkOn(o), marks: o.marks && multi(list), ids: ids };
    var mineOf = function (id) { return function (e) { return authorId(e) === id; }; };
    var pairE = ids.map(function (id) { return chosen.filter(mineOf(id))[0] || (/^d-/.test(scope) ? half(list.filter(mineOf(id)).filter(function (e) { return e.kind === 'photo'; })) : firstPhoto(list.filter(mineOf(id)))) || null; });
    while (pairE.length < 2) pairE.push(null);
    D.own = ids.map(function (id, i) { var e = pairE[i]; if (e && publicText(e.text)) return publicText(e.text); var w = list.filter(mineOf(id)).filter(function (x) { return x.kind === 'words' && publicText(x.text); }); return w.length ? publicText(w[w.length - 1].text) : ''; });
    // The words on the screen belong to whoever wrote them: in the pair they stand under that person's photo.
    if (o.by != null && ids.indexOf(o.by) >= 0) D.own[ids.indexOf(o.by)] = D.words;
    D.by = o.by;
    var days = list.map(function (e) { return e.day; }).sort(); D.when = days.length ? (days[0] === days[days.length - 1] ? dayDate(days[0]).getDate() : dayDate(days[0]).getDate() + ' to ' + dayDate(days[days.length - 1]).getDate()) + ' ' + MONTHS[dayDate(days[days.length - 1]).getMonth()] + ' ' + dayDate(days[days.length - 1]).getFullYear() : '';
    var sevenE = o.f === 'seven' ? [1, 2, 3, 4, 5, 6, 7].map(function (n) { var l = list.filter(function (e) { return e.part === n && e.kind === 'photo'; }); return [ids[0], ids[1]].map(function (id) { return id == null ? null : half(l.filter(mineOf(id))); }); }) : [];
    return Promise.all([fontsReady(), Promise.all(o.f === 'pair' ? pairE.map(load1) : o.f === 'seven' ? [] : chosen.map(load1)), sevenE.reduce(function (pr, two) { return pr.then(function (acc) { return Promise.all(two.map(load1)).then(function (r) { acc.push(r); return acc; }); }); }, Promise.resolve([])), D.walk ? walkParts(list) : { whole: {}, real: {}, ends: [] }]).then(function (r) {
      D.walk = D.walk && r[3].left; D.real = r[3].whole;   // a walk marked "Only for me" is not here: the picture leaves the phone
      var kms = Object.keys(byAuthor(list)).map(function (a) { return D.real[a] ? realMetres(D.real[a]) / 1000 : walked(byAuthor(list)[a]); }), top = Math.max.apply(null, kms.concat(0)); D.km = D.walk && top >= 0.05 ? top.toFixed(1) : '';
      D.ends = r[3].ends; D.real = r[3].real;
      D.photos = r[1].filter(Boolean); D.pair = r[1]; D.seven = r[2];
      var buf = document.createElement('canvas'); buf.width = W; buf.height = H;
      var c = buf.getContext('2d'); c.fillStyle = (o.f === 'note' ? PAPER : BODY).bg; c.fillRect(0, 0, W, H);
      DRAW[fr.id](c, W, H, D);
      return buf;
    });
  }

  // ---- the screen
  function renderFrame(scope) {
    scope = scope || dayKey(Date.now());
    var list = frameList(scope), h2 = frameHead(scope, list), photos = list.filter(function (e) { return e.kind === 'photo'; }), said = list.filter(function (e) { return e.text; });
    var back = scope === 'duet' ? [href('duet'), h2.title] : /^d-/.test(scope) ? [href('duet/' + scope.slice(2)), h2.title] : /^w-/.test(scope) ? [href('week/' + scope.slice(2)), 'The week'] : fromStop() || [href('day/' + scope), h2.title];
    if (!photos.length && !said.length) { M.root.innerHTML = head(v2() ? 'Arrange' : 'Make a frame', live().some(function (e) { return e.onlyMe && (scope === 'duet' || /^d-/.test(scope) ? e.project === DUET : /^w-/.test(scope) ? weekList(scope.slice(2)).indexOf(e) >= 0 : e.day === scope); }) ? (v2() ? 'What is marked Only for me stays out of it.' : 'What is marked Only for me stays out of a frame.') : 'Add a photo or a few words first.', back); addToday(scope); return; }
    // Only what the user changed is kept, so a frame opened at noon still follows the day. Words taken from an entry go when that entry goes or becomes private.
    var key = 'frame:' + scope, mine = Object.assign({}, S.meta[key] || {}), two = multi(list);
    var keep = function (ks) { ks.forEach(function (k) { mine[k] = o[k]; }); setMeta(key, Object.assign({}, mine)).catch(function () {}); };
    if (mine.from && !list.some(function (e) { return e.id === mine.from; })) { delete mine.words; delete mine.by; delete mine.from; setMeta(key, Object.assign({}, mine)).catch(function () {}); }
    var o = Object.assign(frameDefaults(scope, list), mine);
    o.photos = o.photos.filter(function (id) { return photos.some(function (e) { return e.id === id; }); });
    if (!o.photos.length) o.photos = frameDefaults(scope, list).photos;
    var frames = FRAMES.filter(function (x) { return scope === 'duet' ? x.id === 'seven' : x.id !== 'seven' && (x.id !== 'pair' || two || /^d-/.test(scope)) && (x.id !== 'walk' || lineOf(list).length > 1); });
    if (!frames.some(function (x) { return x.id === o.f; })) o.f = frames[0].id;
    var chip = function (attr, v, on, label) { return '<button type="button" class="pj-chip" data-' + attr + '="' + v + '" aria-pressed="' + !!on + '">' + esc(label) + '</button>'; };
    var sizes = '<div class="pj-chips pj-sizes" role="group" aria-label="Size">' + chip('size', 'square', o.size !== 'story', 'Square') + chip('size', 'story', o.size === 'story', 'Story') + '</div>';
    M.root.innerHTML = head(arrange(), '', back) +
      (v2() ? sizes + '<div class="pj-arr">' : '') +
      '<div class="pj-fprev"><canvas id="pj-fcv" width="1080" height="1080" role="img" aria-label="Preview of the frame"></canvas></div>' +
      (v2() ? '' : sizes) +
      (frames.length > 1 ? '<div class="pj-minis" role="group" aria-label="Design">' + frames.map(function (x) { return '<button type="button" class="pj-mini" data-frame="' + x.id + '" aria-label="' + esc(x.name + ': ' + x.about) + '"><canvas width="144" height="144" data-mini="' + x.id + '"></canvas><span>' + esc(x.name) + '</span></button>'; }).join('') + '</div>' : '') + (v2() ? '</div>' : '') +
      (scope !== 'duet' && photos.length ? '<div class="pj-picks" id="pj-fph" role="group" aria-label="Photos">' + photos.map(function (e) { return pickBtn(e, 'fph', false, 'Photo from ' + hm(e.at)); }).join('') + '</div>' : '') +
      (said.length > 1 && scope !== 'duet' ? '<div class="pj-chips" role="group" aria-label="Take the words from">' + said.slice(-6).map(function (e) { return '<button type="button" class="pj-chip pj-small pj-said" data-said="' + esc(e.id) + '">' + (two ? auTag(authorId(e)) : '') + '<span>' + esc((e.title || e.text).slice(0, 22)) + '</span></button>'; }).join('') + '</div>' : '') +
      '<textarea class="pj-text" id="pj-fw" aria-label="' + (scope === 'duet' ? 'Title of the piece' : 'Words') + '" rows="3" maxlength="600" placeholder="' + (scope === 'duet' ? esc(h2.title) : 'One line. Shorter reads larger.') + '">' + esc(o.words) + '</textarea><div class="pj-chips" role="group" aria-label="Show">' + (scope !== 'duet' && lineOf(list).length > 1 ? chip('tog', 'walk', walkOn(o), 'The walk') : '') + (h2.place ? chip('tog', 'place', o.place, 'The town') : '') + (two ? chip('tog', 'marks', o.marks, 'Our marks') : '') + '</div>' +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-fshare" disabled>Drawing...</button></div>';
    paintAll(M.root);
    var cv = q('#pj-fcv'), btn = q('#pj-fshare'), turn = 0, ready = null, t = 0;
    var sync = function () {
      var fr = FRAMES.filter(function (x) { return x.id === o.f; })[0];
      qa('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-size') === o.size)); });
      if (q('.pj-arr')) { q('.pj-arr').classList.toggle('pj-tall', o.size === 'story'); q('.pj-arr').style.setProperty('--n', frames.length); }
      qa('[data-frame]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-frame') === o.f)); });
      qa('[data-tog]').forEach(function (b) { var k = b.getAttribute('data-tog'); b.setAttribute('aria-pressed', String(k === 'walk' ? walkOn(o) : !!o[k])); });
      qa('[data-fph]').forEach(function (b) { var i = o.photos.indexOf(b.getAttribute('data-fph')); b.setAttribute('aria-pressed', String(i >= 0)); b.setAttribute('data-n', i >= 0 && i < fr.max ? i + 1 : ''); b.setAttribute('aria-pressed', String(i >= 0 && i < fr.max)); });
      if (scope !== 'duet') q('#pj-fw').setAttribute('aria-label', o.f === 'pair' && o.by != null && two ? 'Words under the photo by ' + person(o.by).name : 'Words');
      if (q('#pj-fph')) q('#pj-fph').setAttribute('aria-label', o.f === 'pair' ? 'Photos: the first from each of you' : fr.max === 1 ? 'Photo: the first one picked' : 'Photos: up to ' + fr.max);
    };
    // Small live pictures of every design, drawn one after the other once the large one is ready.
    var minis = function () {
      var my = turn, cvs = qa('[data-mini]');
      cvs.reduce(function (pr, mv) {
        return pr.then(function () {
          if (my !== turn || !mv.isConnected) return null;
          return drawFrame(null, scope, Object.assign({}, o, { f: mv.getAttribute('data-mini') })).then(function (buf) { if (my !== turn) return; mv.width = 144; mv.height = Math.round(144 * buf.height / buf.width); var x = mv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(buf, 0, 0, mv.width, mv.height); mv.classList.add('pj-painted'); return sleep(30); });
        });
      }, sleep(120)).catch(function () { /* the names are still there */ });
    };
    var draw = function (now) {
      clearTimeout(t); ready = null; btn.disabled = true; btn.textContent = 'Drawing...';
      t = setTimeout(function () {
        var my = ++turn;
        drawFrame(cv, scope, o).then(function (buf) {
          if (my !== turn || !cv.isConnected) return null;
          cv.width = buf.width; cv.height = buf.height; cv.getContext('2d').drawImage(buf, 0, 0); cv.classList.toggle('pj-story', o.size === 'story');
          cv.setAttribute('aria-label', 'Preview: ' + FRAMES.filter(function (x) { return x.id === o.f; })[0].about + '. ' + h2.title + (o.words ? '. ' + o.words : ''));
          return new Promise(function (res) { buf.toBlob(res, 'image/jpeg', 0.93); }).then(function (blob) {
            if (my !== turn || !btn.isConnected) return;
            if (!blob) throw new Error('no picture');
            ready = { blob: blob, name: 'altair-' + (scope === 'duet' ? 'two-pairs-of-eyes' : /^\d/.test(scope) ? scope : slug(h2.title)) + '-' + o.f + '-' + o.size + '.jpg' };
            btn.disabled = false; btn.textContent = 'Share'; minis();
          });
        }).catch(function (err) { if (btn.isConnected) { btn.textContent = 'Could not draw it'; toast('Could not draw the frame: ' + (err && err.message || err)); } });
      }, now ? 0 : 350);
    };
    // The walk is offered once there is something of it to draw.
    var offer = qa('[data-tog="walk"], [data-frame="walk"]'); offer.forEach(function (b) { b.style.display = 'none'; });
    if (offer.length) walkParts(list).then(function (w) {
      if (!btn.isConnected) return;
      if (w.left) { offer.forEach(function (b) { b.style.display = ''; }); return; }
      if (o.f === 'walk') { o.f = frames[0].id; sync(); draw(true); }
    }).catch(function () { /* not offered */ });
    sync(); draw(true);
    qa('[data-size]').forEach(function (b) { on(b, 'click', function () { o.size = b.getAttribute('data-size'); keep(['size']); sync(); draw(true); }); });
    qa('[data-frame]').forEach(function (b) { on(b, 'click', function () { o.f = b.getAttribute('data-frame'); keep(['f']); sync(); draw(true); }); });
    qa('[data-tog]').forEach(function (b) { on(b, 'click', function () { var k = b.getAttribute('data-tog'); o[k] = !(k === 'walk' ? walkOn(o) : o[k]); keep([k]); sync(); draw(true); }); });
    qa('[data-fph]').forEach(function (b) { on(b, 'click', function () {
      var id = b.getAttribute('data-fph'), i = o.photos.indexOf(id), max = FRAMES.filter(function (x) { return x.id === o.f; })[0].max;
      if (i >= 0) { if (o.photos.length > 1) o.photos.splice(i, 1); }
      else if (max === 1) o.photos.unshift(id);
      else if (o.f === 'pair') { var a = authorId(byId(id)); o.photos = [id].concat(o.photos.filter(function (x) { return x !== id && authorId(byId(x)) !== a; })).concat(o.photos.filter(function (x) { return authorId(byId(x)) === a; })); }
      else { o.photos = o.photos.slice(0, max - 1).concat(id); }
      o.photos = o.photos.slice(0, 4); keep(['photos']); sync(); draw(true);
    }); });
    qa('[data-said]').forEach(function (b) { on(b, 'click', function () { var e = byId(b.getAttribute('data-said')); o.words = e.text.slice(0, 600); o.by = authorId(e); o.from = e.id; keep(['words', 'by', 'from']); q('#pj-fw').value = o.words; sync(); draw(true); }); });
    on(q('#pj-fw'), 'input', function (ev) { o.words = ev.target.value; if (!o.words.trim()) o.from = null; keep(['words', 'by', 'from']); draw(false); });
    on(btn, 'click', function () {
      if (!ready) return;
      var r = ready, f = window.File ? new File([r.blob], r.name, { type: 'image/jpeg' }) : null, dl = function () { download(r.blob, r.name); toast('The frame is in your downloads.'); };
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).then(function () { toast('Shared.'); }, function (err) { if (err && err.name === 'AbortError') toast('Not shared. The frame is still here.'); else dl(); });
      else dl();
    });
    later(function () { clearTimeout(t); turn++; FR.shots = {}; });
  }


  // ------------------------------------------------------------------ Full-size photos: to Photos, a few at a time (one file with all of them could be too much for the phone's memory)
  var BATCH = 10, BATCH_BYTES = 40 * 1048576;
  function origsLeft() {
    var out = S.meta.origOut || {};
    return live().filter(function (e) { return isMine(e) && e.media && e.media.orig && !out[e.id]; }).sort(function (a, b) { return a.at - b.at; });
  }
  function origsSize(l) { return mb(l.reduce(function (s, e) { return s + e.media.orig; }, 0)); }
  function origsRow() {
    var l = origsLeft();
    return l.length ? '<a class="pj-rowlink" id="pj-origs" href="' + href('originals') + '"><span class="pj-rt">Save full-size photos</span><span class="pj-rs">' + l.length + ' only in this app, ' + origsSize(l) + '</span></a>' : '';
  }
  function renderOriginals() {
    var left = origsLeft(), size = 0, batch = left.filter(function (e, i) { size += e.media.orig; return i < BATCH && (i === 0 || size <= BATCH_BYTES); });
    M.root.innerHTML = head('Full-size photos', left.length ? left.length + ' to save, ' + origsSize(left) : 'All saved.', [href(''), 'Journal']) +
      (batch.length ? '<div class="pj-origgrid">' + batch.map(function (e) { return '<canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>'; }).join('') + '</div>' +
        '<p class="pj-quiet" id="pj-origstate" role="status"></p><div class="pj-bar pj-bar1 pj-origbar"><button type="button" class="pj-btn pj-primary" id="pj-origsave" disabled>Getting them ready</button></div>' : '');
    paintAll(M.root);
    if (!batch.length) return;
    // Read before the tap: iOS opens the sheet only straight from it.
    var b = q('#pj-origsave'), got = [], lost = [];
    batch.reduce(function (p, e, i) {
      return p.then(function () { return idbGet('media', e.id + ':orig'); }).then(function (m) {
        if (m) got.push({ id: e.id, name: photoName(e, i + 1) + '.' + extOf(m.mime), buf: m.buf, mime: m.mime, time: e.at }); else lost.push(e.id);
      });
    }, Promise.resolve()).then(function () {
      if (!b.isConnected) return;
      if (lost.length) q('#pj-origstate').textContent = plural(lost.length, 'full-size file') + ' could not be found. The smaller copy is still in the Journal.';
      var ids = got.map(function (f) { return f.id; }).concat(lost), n = got.length;
      var next = function () { markOut(ids).then(function () { if (b.isConnected) render(); }, function () { toast('Saved, but the Journal could not note it. It will offer them again.'); }); };
      b.disabled = false;
      if (!n) { b.textContent = 'Go on'; on(b, 'click', next); return; }
      var files = window.File ? got.map(function (f) { return new File([f.buf], f.name, { type: f.mime }); }) : [];
      var can = false; try { can = !!(files.length && navigator.canShare && navigator.canShare({ files: files })); } catch (e) { /* no share sheet here: a ZIP instead */ }
      b.textContent = can ? 'Save ' + n + ' to Photos' : 'Save ' + n + ' as a ZIP';
      on(b, 'click', function () {
        if (!can) { download(makeZip(got), 'altair-photos-' + batch[0].day + '.zip'); next(); return; }
        navigator.share({ files: files }).then(next, function (err) { if (!err || err.name !== 'AbortError') toast('Could not open the share sheet. Try again.'); });
      });
    }).catch(function (err) { if (b.isConnected) { b.textContent = 'Try again'; b.disabled = false; on(b, 'click', render); } toast('Could not read the photos: ' + (err && err.message || err)); });
  }

  // ------------------------------------------------------------------ Export: files or one ZIP, then share or download
  var CRC = null;
  function crc32(u8) {
    if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) crc = CRC[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  // Stored (uncompressed) ZIP: photos and sounds are compressed already.
  function makeZip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = new Uint8Array(f.buf), crc = crc32(data), d = new Date(f.time || Date.now());
      var dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
      var dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dt, true); lh.setUint16(12, dd, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dt, true); ch.setUint16(14, dd, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (s, p) { return s + (p.byteLength != null ? p.byteLength : p.length); }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }
  function readZip(buf) {
    var dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), out = {};
    var e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Not a ZIP file');
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true);
    for (var i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Damaged ZIP file');
      var method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      var name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      var lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true), start = off + 30 + lnl + lxl;
      if (/^__MACOSX\//.test(name) || /\/$/.test(name)) { p += 46 + nl + xl + cl; continue; }
      if (method === 0) out[name] = buf.slice(start, start + size);
      else if (method === 8) out[name] = { deflated: buf.slice(start, start + size) };
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  function inflateRaw(buf) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('This phone cannot open compressed ZIP files. Use the ZIP exactly as Export made it.'));
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  }
  function slug(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32); }
  function photoName(e, n) { return fileBase({ at: e.at, day: e.day, kind: e.kind }, n); }
  function fileBase(e, n) { var d = new Date(e.at); return e.day + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '-' + pad(n) + '-' + e.kind + (e.title ? '-' + slug(e.title) : ''); }
  function lifeLine(e) {
    var bits = [];
    if (e.look) bits.push(lookName(e.look).split(dot())[0]);
    if (e.life) ['A', 'I', 'F', 'E'].forEach(function (k) { if (e.life[k]) bits.push(k + ' ' + e.life[k]); });
    return bits.join(' · ');
  }
  // The walks that go into an export. Share my day: mine, the first and last 200 m left out, nothing marked "Only for me" (PocketTrace.pack, whole: false).
  // Back up everything: all of mine, and the other person's kept as theirs. Any other export: no walks in journal.json,
  // only their lines in walk.geojson, cut the same way as a share. Without the module: nothing.
  function lineOfWalk(T, w) {
    return { id: w.id, author: w.author || null, start: w.start, end: w.end, metres: w.metres, runs: T.runs(w).filter(function (r) { return r.length > 1; }).map(function (r) { return r.map(function (p) { return [p[3], p[2]]; }); }) };
  }
  function walksFor(scope, list) {
    var none = { json: undefined, real: {}, gone: [] };
    return withTrace(function (T) {
      var share = /^mine-/.test(scope), all = scope === 'all', days = daysOf(list), got;
      if (share) got = scope === 'mine-new' ? newWalks(T) : T.pack({ days: [scope.slice(5)], whole: false });
      else if (all) got = Promise.all([T.pack({ whole: true }), T.list()]).then(function (r) { return r[0].concat(r[1].filter(function (w) { return w.author; })); });
      else got = T.list().then(function (l) { return l.filter(function (w) { return !w.onlyMe && days.indexOf(w.day) >= 0; }).map(function (w) { return w.cut ? w : T.cut(w, T.ENDS); }).filter(function (w) { return w.pts.length > 1; }); });
      return Promise.all([got, share ? goneWalks(T) : []]).then(function (x) {
        var ws = x[0], real = {};
        ws.forEach(function (w) { if (w.deletedAt) return; var l = lineOfWalk(T, w); if (l.runs.length) (real[authorId({ author: w.author })] = real[authorId({ author: w.author })] || []).push(l); });
        return { json: (share || all) && ws.length ? ws : undefined, real: real, gone: x[1] };
      });
    }, none);
  }
  function runMetres(r) { var d = 0; for (var i = 1; i < r.length; i++) { var y = (r[i][1] - r[i - 1][1]) * 111320, x = (r[i][0] - r[i - 1][0]) * 111320 * Math.cos((r[i][1] + r[i - 1][1]) * Math.PI / 360); d += Math.sqrt(x * x + y * y); } return Math.round(d); }
  function buildExport(scope) {
    var list = scopeList(scope), title = scopeTitle(scope);
    var files = [], md = [], feats = [], enc = new TextEncoder(), fileOf = {}, two = multi(list);
    md.push('# ' + title, '', 'Exported from Altair on ' + dayLong(dayKey(Date.now())) + ' at ' + hm(Date.now()) + '. ' + (list.length ? counts(list) + '.' : 'Walks only.'), '');
    var lastDay = '';
    var gone = scope === 'all' ? S.entries.filter(function (e) { return e.deletedAt; }) : [];
    return list.concat(gone).reduce(function (p, e, i) {
      return p.then(function () {
        var n = i + 1, base = fileBase(e, n), file = null;
        var mediaP = e.kind === 'words' ? Promise.resolve(null) : idbGet('media', e.id + ':main');
        return mediaP.then(function (m) {
          var dir = e.deletedAt ? 'deleted/' : 'media/';
          if (m) { file = base + '.' + extOf(m.mime); fileOf[e.id] = dir + file; files.push({ name: dir + file, buf: m.buf, mime: m.mime, time: e.at, share: !e.deletedAt }); }
          if (e.deletedAt) return;
          if (e.day !== lastDay && !/^\d{4}-/.test(scope)) { md.push('## ' + dayLong(e.day), ''); lastDay = e.day; }
          md.push('### ' + hm(e.at) + ' · ' + kindName(e) + ' ' + pad(n) + (e.title ? ' · ' + e.title : ''));
          if (e.text) md.push('', e.text);
          var meta = [];
          if (two) meta.push('By: ' + person(authorId(e)).name);
          if (placeShare(e.place)) meta.push('Place: ' + placeShare(e.place));
          if (lifeLine(e)) meta.push('Look and settings: ' + lifeLine(e));
          if (e.tags && e.tags.length) meta.push('Tags: ' + e.tags.join(', '));
          if (e.project && projById(e.project)) meta.push('Project: ' + projById(e.project).title);
          if (e.kind === 'sound' && e.media && e.media.dur) meta.push('Length: ' + mmss(e.media.dur));
          if (file) meta.push('File: media/' + file);
          if (meta.length) md.push('', meta.join('  \n'));
          md.push('');
          if (e.place) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.place.lon, e.place.lat] },
            properties: { n: n, kind: e.kind, time: new Date(e.at).toISOString(), title: e.title || null, text: e.text || null, look: e.look || null, by: me() || two ? person(authorId(e)).name : undefined, file: file ? 'media/' + file : null } });
        });
      });
    }, Promise.resolve()).then(function () { return walksFor(scope, list); }).then(function (W) {
      var ws = walksOf(list, W.real); // a person with a walk and no entry in this list still gets their lines
      Object.keys(W.real).forEach(function (a) { if (!ws.some(function (w) { return w.a === a; })) ws.push({ a: a, coords: [], runs: W.real[a].reduce(function (c, l) { return c.concat(l.runs); }, []) }); });
      ws.forEach(function (w) {
        if (w.runs) { w.runs.forEach(function (r) { if (r.length > 1) feats.unshift({ type: 'Feature', geometry: { type: 'LineString', coordinates: r }, properties: { name: 'walk', by: me() || two ? person(w.a).name : undefined, author: w.a || undefined, metres: runMetres(r) } }); }); return; }
        if (w.coords.length > 1) feats.unshift({ type: 'Feature', geometry: { type: 'LineString', coordinates: w.coords }, properties: { name: 'walk', by: me() || two ? person(w.a).name : undefined, km: Math.round(walked(list.filter(function (e) { return authorId(e) === w.a; })) * 100) / 100 } }); });
      var stamp = dayKey(Date.now());
      var tag = /^mine-/.test(scope) ? shareTag(list) : /^\d{4}-/.test(scope) ? scope : /^[pw]-/.test(scope) ? slug(title) : scope === 'new' ? 'new-' + stamp : 'backup-' + stamp;
      var projIds = {}; list.forEach(function (e) { if (e.project) projIds[e.project] = 1; });
      var json = { app: 'x100vi-pocket-journal', version: 1, exportedAt: new Date().toISOString(), scope: scope,
        from: me() ? { id: me().id, name: me().name, pick: me().pick, since: me().since } : null, people: scope === 'all' ? others() : undefined,
        share: /^mine-/.test(scope) || undefined, walks: W.json, goneWalks: W.gone.length ? W.gone : undefined, gone: /^mine-/.test(scope) ? goneIds() : undefined,
        entries: list.concat(gone).map(function (e) {
          var o = Object.assign({}, e, { author: authorId(e) || null });
          if (scope !== 'all' && scope !== 'new') { delete o.feelings; delete o.prompt; }
          if (/^mine-/.test(scope) && o.place) { o.place = Object.assign({}, o.place); delete o.place.label; }   // the other phone names it itself
          return o;
        }), projects: S.projects.filter(function (p) { return scope === 'all' || projIds[p.id] || (p.kind === 'duet' && !p.deletedAt && /^mine-/.test(scope)); }),
        files: files.map(function (f) { return f.name; }) };
      json.entries.forEach(function (e) { e.file = fileOf[e.id] || null; });
      files.push({ name: 'notes.md', buf: enc.encode(md.join('\n')).buffer, mime: 'text/markdown', time: Date.now() });
      files.push({ name: 'walk.geojson', buf: enc.encode(JSON.stringify({ type: 'FeatureCollection', features: feats }, null, 1)).buffer, mime: 'application/geo+json', time: Date.now() });
      files.push({ name: 'journal.json', buf: enc.encode(JSON.stringify(json)).buffer, mime: 'application/json', time: Date.now() });
      var notesTxt = { name: 'altair-journal-' + tag + '-notes.txt', buf: enc.encode(md.join('\n')).buffer, mime: 'text/plain' };
      return { tag: tag, list: list, walks: (W.json || []).map(function (w) { return w.id; }), goneWalks: W.gone, files: files, notesTxt: notesTxt, size: files.reduce(function (s, f) { return s + f.buf.byteLength; }, 0) };
    });
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; a.hidden = true; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 60000);
  }
  // The mark is the moment Prepare was tapped: anything edited after that stays "not exported".
  function markExported(list, at) {
    var t = S.meta.lastExport || 0, covered = {};
    list.forEach(function (e) { covered[e.id] = 1; });
    var missed = live().some(function (e) { if (!isMine(e)) return false; var u = e.updatedAt || 0; return u > t && u <= at && !covered[e.id]; });
    if (missed) return setMeta('lastPartialExport', Date.now());
    return setMeta('lastExport', Math.max(t, at));
  }
  function insideOf(scope, list) {
    if (/^mine-/.test(scope)) return '';
    var notes = ' Your notes and exact places are inside.';
    if (scope === 'all') return notes;
    return notes + (list.some(function (e) { return e.onlyMe; }) ? ' Entries marked Only for me are inside.' : '') +
      ' Left out: the first and last 200 m of each walk, and walks marked Only for me' + (scope === 'new' ? '.' : '. Feelings are left out too.');
  }
  function renderExport(scope, walks) {
    scope = scope || 'new';
    var list = scopeList(scope);
    // No entry, but walks: they are a backup of their own.
    if (scope === 'all' && !list.length && !walks) walkCount().then(function (n) { if (n && q('#pj-xnone') && M.path === 'export/all') renderExport(scope, n); });
    var title = scopeTitle(scope);
    var shareFiles = !!(navigator.canShare && window.File);
    M.root.innerHTML = head('Export', v2() && !list.length && !walks ? '' : esc(title) + dot() + (walks ? plural(walks, 'walk') : counts(list)), [href(''), 'Journal']) +
      (list.length || walks ? (v2() ? '<p class="pj-xwhat">Copies to keep outside the app: photos at 2,048 pixels, sounds, words and walks, in a file this app can restore from.' + insideOf(scope, list) + '</p>' : '<section class="pj-plate"><p>Makes copies you keep outside the app: every photo (2,048 pixels) and sound, your words as notes, the walk as a GeoJSON line, and a journal file this app can restore from.' + insideOf(scope, list) + '</p>' +
        '<ol class="pj-how"><li>Tap Prepare. Nothing leaves the phone yet.</li><li>Tap Share, then Save to Files (or AirDrop it to a laptop).</li><li>Do it each evening. The journal itself stays here as well.</li></ol></section>') +
        (v2() ? '' : origsRow()) + '<p class="pj-quiet" id="pj-xstate">' + (v2() ? 'Nothing leaves the phone until you share it.' : 'Not prepared yet.') + '</p>' +
        '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-prep">Prepare ' + (walks ? plural(walks, 'walk') : plural(list.length, 'entry', 'entries')) + '</button></div>' + (v2() ? origsRow() : '') +
        '<div id="pj-xready" hidden><div class="pj-rows">' +
        '<button type="button" class="pj-rowlink" id="pj-zip"><span class="pj-rt">One ZIP file (best)</span><span class="pj-rs" id="pj-zipsize">Everything in one file for Files or a laptop</span></button>' +
        (shareFiles && !walks ? '<button type="button" class="pj-rowlink" id="pj-files"><span class="pj-rt">Photos, sounds and notes as separate files</span><span class="pj-rs">For Photos, Notes or AirDrop</span></button>' : '') +
        '</div></div>'
        : v2() && !live().length ? '<p class="pj-quiet" id="pj-xnone">Nothing to export yet.</p>'
        : '<p class="pj-quiet" id="pj-xnone">Nothing to export here' + (scope === 'new' ? ': everything is exported already.' : '.') + '</p><a class="pj-btn pj-full" href="' + href('export/all') + '">Back up everything anyway</a>');
    // Walks travel only with Back up everything: say so here while there are some that no backup holds.
    if (scope === 'new') withTrace(function (T) { return T.pack({ since: S.meta.walksBacked || 0, whole: true }).then(function (l) { return l.filter(function (w) { return !w.deletedAt; }).length; }); }, 0).then(function (n) {
      if (!n || M.path.indexOf('export') !== 0 || q('#pj-xwalks')) return;
      var line = plural(n, 'walk') + ' not backed up yet', p = q('#pj-xnone');
      if (p) { p.textContent = line + '.'; p.id = 'pj-xwalks'; var a = p.nextElementSibling; if (a) a.textContent = 'Back up everything'; else p.insertAdjacentHTML('afterend', '<a class="pj-btn pj-full" href="' + href('export/all') + '">Back up everything</a>'); }
      else M.root.insertAdjacentHTML('beforeend', '<a class="pj-rowlink" id="pj-xwalks" href="' + href('export/all') + '"><span class="pj-rt">Back up everything</span><span class="pj-rs">' + line + '</span></a>');
    });
    var ready = null;
    on(q('#pj-prep'), 'click', function () {
      var b = q('#pj-prep'); b.disabled = true; b.textContent = 'Preparing...';
      var prepAt = Date.now();
      flush().then(function () { return buildExport(scope); }).then(function (r) {
        ready = r; ready.at = prepAt; ready.zip = makeZip(r.files);
        if (!b.isConnected) return;
        q('#pj-xstate').textContent = 'Ready: ' + r.files.length + ' files, ' + mb(ready.zip.size) + '. Now choose how to save it.';
        q('#pj-zipsize').textContent = 'altair-journal-' + r.tag + '.zip' + dot() + mb(ready.zip.size);
        q('#pj-xready').hidden = false; b.closest('.pj-bar').hidden = true; pulse(q('#pj-xready'));
      }, function (err) { b.disabled = false; b.textContent = 'Prepare again'; toast('Could not prepare: ' + (err && err.message || err)); });
    });
    var done = function (how) { markExported(ready.list, ready.at).then(function () { return scope === 'all' ? setMeta('walksBacked', ready.at) : null; }).then(function () { q('#pj-xstate') && (q('#pj-xstate').textContent = 'Exported (' + how + ').'); toast('Exported. Keep the file somewhere safe.'); }); };
    var share = function (files, fallback) {
      // Called straight from the tap, so iOS allows the share sheet.
      if (navigator.canShare && navigator.canShare({ files: files })) {
        return navigator.share({ files: files, title: 'Altair journal: ' + title }).then(function () { done('shared'); }, function (err) {
          if (err && err.name === 'AbortError') toast('Not shared. Nothing was lost; try again when ready.'); else if (fallback) fallback(); else toast('Could not share: ' + (err && err.message || err));
        });
      }
      if (fallback) fallback(); else toast('This browser cannot share files. Use the ZIP.');
      return Promise.resolve();
    };
    on(q('#pj-zip'), 'click', function () {
      if (!ready) return;
      var name = 'altair-journal-' + ready.tag + '.zip';
      var dl = function () { download(ready.zip, name); done('downloaded'); };
      if (!window.File) { dl(); return; }
      share([new File([ready.zip], name, { type: 'application/zip' })], dl);
    });
    on(q('#pj-files'), 'click', function () {
      if (!ready) return;
      var files = ready.files.filter(function (f) { return f.share; }).map(function (f) { return new File([f.buf], f.name.replace(/^media\//, ''), { type: f.mime }); });
      files.push(new File([ready.notesTxt.buf], ready.notesTxt.name, { type: 'text/plain' }));
      share(files, null);
    });
  }

  // ------------------------------------------------------------------ Read a journal file (a ZIP from Export or Share, or its journal.json)
  function openJournalFile(file) {
    return file.arrayBuffer().then(function (buf) {
      var raw = /\.json$/i.test(file.name) ? { 'journal.json': buf } : readZip(buf);
      var names = Object.keys(raw);
      var jn = names.filter(function (n) { return /(^|\/)journal\.json$/.test(n); }).sort(function (a, b) { return a.length - b.length; })[0];
      if (!jn) throw new Error('No journal.json inside. Pick the ZIP made by Share my day or Export.');
      var prefix = jn.slice(0, -'journal.json'.length);
      return Promise.all(names.map(function (n) {
        if (!raw[n] || !raw[n].deflated) return null;
        return inflateRaw(raw[n].deflated).then(function (b) { raw[n] = b; });
      })).then(function () {
        var files = {};
        names.forEach(function (n) { if (n.indexOf(prefix) === 0) files[n.slice(prefix.length)] = raw[n]; });
        var j = JSON.parse(new TextDecoder().decode(files['journal.json']));
        if (!j || j.app !== 'x100vi-pocket-journal') throw new Error('This is not a journal file from this app.');
        return { json: j, files: files };
      });
    });
  }

  // ------------------------------------------------------------------ Restore: add what is missing from a backup
  // Walks in a backup of this phone: mine come back as mine (author null); a walk that belongs to the other person stays theirs.
  // PocketTrace.unpack takes the author from its options, not from the record, so the two are sent in separate calls.
  function restoreWalks(items) {
    if (!Array.isArray(items) || !items.length) return Promise.resolve({ n: 0, failed: 0 });
    var mine = [], theirs = {};
    items.forEach(function (w) {
      var a = w && typeof w === 'object' && typeof w.author === 'string' && /^[a-z0-9-]{1,40}$/i.test(w.author) ? w.author : null;
      if (a && !isMine({ author: a })) (theirs[a] = theirs[a] || []).push(w); else mine.push(w);
    });
    return withTrace(function (T) {
      var jobs = [T.unpack(mine, { author: null })].concat(Object.keys(theirs).map(function (a) { var p = (S.meta.people || {})[a]; return T.unpack(theirs[a], { author: a, name: p && p.name }); }));
      return Promise.all(jobs).then(function (rs) { return rs.reduce(function (o, r) { return { n: o.n + (r && r.added || 0), failed: o.failed + (r && r.failed || 0) }; }, { n: 0, failed: 0 }); });
    }, { n: 0, failed: items.length });
  }
  function restoreBackup(file) {
    toast('Reading the backup...', null, null, 60000);
    openJournalFile(file).then(function (o) {
      var j = o.json, files = o.files, f = cleanPerson(j.from), m = me();
      var same = function (a, b) { return a.name.trim().toLowerCase() === b.name.trim().toLowerCase(); };
      var theirs = f && m && f.id !== m.id && (m.also || []).indexOf(f.id) < 0 && !same(f, m);
      // A day shared by the other person belongs in Together, whichever button it came through.
      if (j.share && f && (theirs || (!m && S.entries.length))) return mergeDay(j, files).then(function (r) { M.lastMerge = r; sayMerge(r); go('together'); });
      var who = Promise.resolve();
      if (f && !m && !S.entries.length) who = setMeta('me', Object.assign({ also: [] }, f));                       // a new phone: take the name back
      else if (f && m && f.id !== m.id && !theirs) who = setMeta('me', Object.assign({}, m, { also: (m.also || []).concat(f.id) }));  // the same person, set up twice
      else if (theirs || (f && !m)) { var one = Object.assign({}, S.meta.people || {}); one[f.id] = f; who = setMeta('people', one); }
      var added = 0, missing = 0, unread = 0, walks = 0, walksFailed = 0;
      return who.then(function () {
        var ppl = Object.assign({}, S.meta.people || {}), n = 0;
        (Array.isArray(j.people) ? j.people : []).map(cleanPerson).forEach(function (p) { if (p && !ppl[p.id] && (!me() || p.id !== me().id)) { ppl[p.id] = p; n++; } });
        return n ? setMeta('people', ppl) : null;
      }).then(function () {
        return Promise.all((Array.isArray(j.projects) ? j.projects : []).map(cleanProject).filter(function (p) { return p && !projById(p.id); }).map(function (p) { return saveProject(p); }));
      }).then(function () {
        return (Array.isArray(j.entries) ? j.entries : []).reduce(function (pr, raw) {
          return pr.then(function () {
            var e = cleanEntry(raw);
            if (!e) { unread++; return null; }
            if (byId(e.id)) return null;
            var mf = raw.file && files[raw.file];
            if (e.kind !== 'words' && !mf) missing++;
            delete e.file;
            return thumbOf(mf, e.kind).then(function (tb) { return putEntry(e, mf, tb); }).then(function () { S.entries.push(e); added++; });
          });
        }, Promise.resolve());
      }).then(function () { return restoreWalks(j.walks).then(function (w) { walks = w.n; walksFailed = w.failed; }); }).then(function () {
        toast('Restored ' + plural(added, 'entry', 'entries') + (walks ? ' and ' + plural(walks, 'walk') : '') + (missing ? ' (' + missing + ' without their file)' : '') + (unread ? ' (' + unread + ' could not be read)' : '') + '. ' + (walksFailed ? walksLeft(walksFailed) : 'Nothing here was changed.'), null, null, walksFailed ? 9000 : undefined);
        render();
      });
    }).catch(function (err) { toast('Could not restore: ' + (err && err.message || err)); });
  }

  // ------------------------------------------------------------------ data the screens need
  function loadData() {
    var jobs = [];
    if (!S.prompts) jobs.push(getJson(abs('prompts.json')).then(function (p) { S.prompts = p; }, function () { S.prompts = { projects: [], sparks: [] }; }));
    if (!S.missions || !S.series) jobs.push(getJson(site('data/missions.json')).then(function (d) { S.series = (d.series && d.series.themes) || []; S.seriesRules = (d.series && d.series.rules) || []; return M.opts.missions || d.missions; }, function () { S.series = []; return M.opts.missions || []; }).then(function (m) { S.missions = m || []; }));
    if (!S.looks) jobs.push((M.opts.looks ? Promise.resolve(M.opts.looks) : getJson(site('data/looks.json')).then(function (d) { return d.looks; })).then(function (l) { S.looks = l || []; }, function () { S.looks = []; }));
    return Promise.all(jobs);
  }

  function render() {
    if (!M.root || !M.root.isConnected) return;
    teardown();
    var parts = String(M.path || '').split('/').filter(Boolean).map(decodeURIComponent);
    var v = parts[0] || '';
    try {
      if (v === '') renderHome();
      else if (v === 'new' && parts[1] === 'words') newWords(parts[2], parts[3]);
      else if (v === 'new' && parts[1] === 'sound') renderRecorder(parts[2], parts[3]);
      else if (v === 'e') renderEntry(parts[1]);
      else if (v === 'keep') renderKeep(parts[1]);
      else if (v === 'day') renderDay(parts[1]);
      else if (v === 'projects') renderProjects();
      else if (v === 'idea') renderIdea(parts[1]);
      else if (v === 'p') renderProject(parts[1]);
      else if (v === 'map') renderMapScreen(parts[1]);
      else if (v === 'place') renderPlace(parts[1]);
      else if (v === 'play') renderPlay(parts[1]);
      else if (v === 'export') renderExport(parts[1]);
      else if (v === 'trash') renderTrash();
      else if (v === 'originals') renderOriginals();
      else if (v === 'together') renderTogether();
      else if (v === 'week') renderWeek(parts[1]);
      else if (v === 'duet') renderDuet(parts[1]);
      else if (v === 'frame') renderFrame(parts[1]);
      else renderHome();
    } catch (err) {
      M.root.innerHTML = head('Journal', 'Something went wrong on this screen. Your entries are safe.') + '<p class="pj-quiet">' + esc(err && err.message || err) + '</p><a class="pj-btn" href="' + href('') + '">Back to the journal</a>';
      if (window.console) console.error(err);
    }
    // A recording keeps going while you look at other journal screens: always say so, with the way back.
    if (Rec && !(v === 'new' && parts[1] === 'sound') && !(v === 'keep' && Rec.about === parts[1]) && v !== '' && !M.root.querySelector('.pj-recnow')) M.root.insertAdjacentHTML('afterbegin', '<a class="pj-recnow" href="' + href('new/sound') + '">Recording now. Open the recorder</a>');
    statusEl = document.getElementById('pj-status'); nameSoon();
    var h = M.root.querySelector('h1');
    if (h) document.title = h.textContent + ' | Altair';
    if (!calm() && M.root.animate) M.root.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2,0,0,1)' });
  }

  // ------------------------------------------------------------------ lifecycle: save on every way out
  var lifeBound = false;
  function bindLife() {
    if (lifeBound) return; lifeBound = true;
    var away = function () { flush(); if (Rec) stopRecording(); };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') away();
      else if (S.ready) recoverRecordings().then(function () { if (M.root && M.root.isConnected && !Rec && /^(|day\/.*)$/.test(M.path)) render(); });
    });
    window.addEventListener('pagehide', away);
    window.addEventListener('beforeunload', function () { flush(); if (Rec) { try { Rec.rec.requestData(); } catch (e) { /* inactive */ } } });
  }

  function mount(el, opts) {
    if (!el) throw new Error('PocketJournal.mount needs an element');
    opts = opts || {};
    M.path = opts.path || '';   // before teardown, so the old screen knows it is being left
    loadCss(); bindLife();
    var same = M.el === el && M.root && M.root.isConnected;
    if (!same) { teardown(); el.innerHTML = ''; M.root = document.createElement('div'); M.root.className = 'pj'; el.appendChild(M.root); }
    else teardown();
    M.el = el; M.opts = opts; M.path = opts.path || '';
    if (!S.entries.length && !S.ready) M.root.innerHTML = '<p class="pj-quiet pj-pad">Opening the journal...</p>';
    return Promise.all([load(), loadData()]).then(function () { render(); lostShot(); return api; }, function (err) {
      M.root.innerHTML = '<div class="pj-head"><h1>Journal</h1></div><p>The journal could not open its storage on this phone: ' + esc(err && err.message || err) + '.</p><p class="pj-quiet">If this is a private window, open the app from the Home Screen instead. Nothing has been deleted.</p>';
      throw err;
    });
  }
  function unmount() {
    M.path = '';      // leaving for real: an untouched empty note is dropped by its screen's teardown
    flush();
    if (Rec) stopRecording();
    teardown();
    if (M.root && M.root.parentNode) M.root.parentNode.removeChild(M.root);
    M.root = null; M.el = null;
  }
  // ---- for the app's other modules: copies only, nothing here draws or needs the Journal to be open
  var copy = function (v) { return JSON.parse(JSON.stringify(v)); };
  function apiAdd(kind, f, media) {
    return load().then(function () {
      f = f || {};
      var c = cleanEntry({ id: uid('e'), kind: kind, at: f.at || Date.now(), title: f.title, text: f.text, tags: f.tags, project: f.project, part: f.part, place: f.place, role: f.role, about: f.about, ink: f.ink, invitation: f.invitation });
      if (!c) throw new Error('kind must be photo, sound or words');
      if (kind !== 'words' && !(media && (media.buf || media instanceof Blob))) throw new Error('a ' + kind + ' needs its media: { buf, mime } or a Blob');
      var o = {}; ['title', 'text', 'tags', 'project', 'part', 'place', 'role', 'about', 'ink', 'invitation'].forEach(function (k) { if (c[k] !== undefined) o[k] = c[k]; });
      var e = newEntry(kind, Object.assign({ id: c.id, at: c.at }, o)), mime = media ? media.mime || media.type || (kind === 'photo' ? 'image/jpeg' : 'audio/mp4') : null;
      var bufP = !media ? Promise.resolve(null) : media instanceof Blob ? media.arrayBuffer() : Promise.resolve(media.buf);
      return bufP.then(function (buf) {
        if (!buf) return putEntry(e);
        if (kind === 'sound') return analyse(buf).then(function (an) { e.media = { mime: mime, size: buf.byteLength, dur: an ? Math.round(an.dur * 10) / 10 : null, peaks: an ? an.peaks : null }; return putEntry(e, buf); });
        return createImageBitmap(new Blob([buf], { type: mime })).then(function (b) { var w = b.width, h = b.height; return toJpeg(b, 360, 0.85, 1).then(function (t) { if (b.close) b.close(); e.media = { mime: mime, w: w, h: h, size: buf.byteLength, name: null, camera: null }; return putEntry(e, buf, t.buf); }); });
      }).then(function () { S.entries.push(e); askPersist(); return copy(e); });
    });
  }
  // ---- for the app's other modules (the map, the roll): copies only, nothing here draws or changes what is kept.
  // Has this phone ever opened the Journal? If not, answer empty and create nothing.
  // Is there a Journal to read? A phone that never opened it, or a browser that refuses storage (SecurityError), has none: empty, without
  // an error. Any other failure is a real one and is passed on; the Journal's own screen shows both.
  function kept() { return S.ready ? S.ready.then(function () { return true; }, findDb) : findDb(); }
  function findDb() {
    var tryOpen = function () { return db().then(function () { return true; }, function (e) { return !(e && e.name === 'SecurityError'); }); };
    return Promise.resolve().then(function () { var d = window.indexedDB; return !d ? [] : d.databases ? d.databases() : null; })
      .then(function (l) { return l ? l.some(function (x) { return x.name === DB_NAME; }) : tryOpen(); }, tryOpen);
  }
  // Everything not put away, with this phone's own entries under its current id, also those written under an earlier one (me.also).
  function apiRead() {
    return kept().then(function (yes) {
      if (!yes) return { me: null, people: [], marks: {}, entries: [], projects: [] };
      return load().then(function () { return JSON.parse(JSON.stringify({ me: me(), people: people(), marks: marks(), entries: live().map(function (e) { return Object.assign({}, e, { author: authorId(e) }); }), projects: S.projects.filter(function (p) { return !p.deletedAt; }) })); });
    });
  }
  // The stored record { buf, mime } of a photo or sound; which is 'main' or 'thumb'. null when there is none.
  function apiMedia(id, which) { return kept().then(function (yes) { return yes ? idbGet('media', id + ':' + (which === 'thumb' || which === 'orig' ? which : 'main')) : null; }).then(function (m) { return m || null; }); }
  // The roll of film: what this phone's person kept, not the days added from the other phone. Reads only; [] and nothing created if the Journal was never opened.
  function apiFrames() {
    return kept().then(function (yes) {
      if (!yes) return [];
      return load().then(function () {
        var l = live().filter(isMine).sort(function (a, b) { return a.at - b.at || a.createdAt - b.createdAt; });
        return Promise.all(l.map(function (e) { return (e.kind === 'photo' ? idbGet('media', e.id + ':thumb') : Promise.resolve(null)).then(function (m) { return { id: e.id, at: e.at, kind: e.kind, author: authorId(e), thumb: m ? m.buf : null, peaks: (e.media && e.media.peaks) || null, text: String(e.text || e.title || '').slice(0, 60) }; }); }));
      });
    });
  }
  var api = {
    shoot: openCamera, read: apiRead, media: apiMedia, add: apiAdd, frames: apiFrames,
    version: VERSION,
    mount: mount,
    unmount: unmount,
    recording: function () { return !!Rec; },
    flush: flush,
    files: ['pocket-journal.js', 'pocket-journal.css', 'prompts.json'].map(abs),
    // For tests and the owner: counts without opening a screen.
    stats: function () { return load().then(function () { var l = live(); return { entries: l.length, photos: l.filter(function (e) { return e.kind === 'photo'; }).length, sounds: l.filter(function (e) { return e.kind === 'sound'; }).length, words: l.filter(function (e) { return e.kind === 'words'; }).length, projects: S.projects.filter(function (p) { return !p.deletedAt; }).length, unexported: unexported().length,
      named: !!me(), toShare: me() ? mineScope('mine-new').length : 0, toTakeBack: me() ? toTakeBack().length : 0, authors: Object.keys(l.reduce(function (a, e) { a[authorId(e)] = 1; return a; }, {})).length }; }); }
  };
  window.PocketJournal = api;
})();
