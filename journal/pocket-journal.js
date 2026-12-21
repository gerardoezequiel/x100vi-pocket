/* X100VI Pocket: Journal. A field kit for a photo, sound and writing project on the trip.
 * window.PocketJournal.mount(element, { path, base, missions, looks }) ; PocketJournal.unmount()
 * Everything stays on the phone (IndexedDB 'pocket-journal'); nothing is uploaded.
 * CSP-safe: no inline styles or handlers, photos drawn on <canvas>, sound played through Web Audio (no blob: URLs).
 * Motion: transform and opacity only, nothing loops, prefers-reduced-motion turns it off. */
(function () {
  'use strict';
  if (window.PocketJournal) return;
  var VERSION = '1.0.0';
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
        t.onerror = function () { rej(t.error); };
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
        else if ((w.entry.updatedAt || 0) > (e.updatedAt || 0)) { Object.assign(e, w.entry); rec = e; }
        var settle = function () { var w2 = readWip(); if (w2[id] && (!rec || (w2[id].entry.updatedAt || 0) <= (rec.updatedAt || 0))) { delete w2[id]; writeWip(w2); } };
        if (!rec) { settle(); return; }
        // If the phone refuses the write (storage full), the journal still opens and the copy stays in localStorage.
        fixes.push(idbPut('entries', JSON.parse(JSON.stringify(rec))).then(settle, function () { S.saveTrouble = true; }));
      });
      return Promise.all(fixes);
    }).then(function () { return recoverRecordings(); }).catch(function (e) { S.err = e; S.ready = null; throw e; });
    return S.ready;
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
      project: null, mission: null, place: null, look: null, life: null, media: null, src: null, deletedAt: null }, o || {});
    e.day = dayKey(e.at);
    return e;
  }
  // Save an entry: memory first, then a synchronous localStorage copy for words, then IndexedDB.
  // Only the fields this screen changed are written over what is stored, so two open copies of the app do not undo each other.
  var pending = {}, timers = {}, dirty = {}, runners = {};
  function saveEntry(e, now, fields) {
    e.updatedAt = Date.now(); e.day = dayKey(e.at);
    if (!byId(e.id)) S.entries.push(e);
    // Every edit is mirrored synchronously, so a killed app keeps it even before IndexedDB answers.
    var w = readWip(); w[e.id] = { entry: e }; writeWip(w);
    var d = dirty[e.id] = dirty[e.id] || {};
    (fields || ['*']).forEach(function (f) { d[f] = 1; });
    d.updatedAt = 1; d.day = 1;
    pending[e.id] = e;
    clearTimeout(timers[e.id]);
    var run = runners[e.id] = function (attempt) {
      delete timers[e.id];
      var fieldsNow = dirty[e.id] || { '*': 1 }; delete dirty[e.id];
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
          Object.keys(cur).forEach(function (f) { if (!fieldsNow[f] && !(dirty[e.id] && dirty[e.id][f])) e[f] = cur[f]; });
        };
      }).then(function () {
        if (pending[e.id] === e && !timers[e.id] && !dirty[e.id]) { delete pending[e.id]; delete runners[e.id]; }
        var w2 = readWip(); if (w2[e.id] && (w2[e.id].entry.updatedAt || 0) <= snap.updatedAt) { delete w2[e.id]; writeWip(w2); }
        if (S.saveFail) { S.saveFail = 0; toast('Saved now.'); }
        status('Saved');
      }, function (err) {
        var d2 = dirty[e.id] = dirty[e.id] || {};
        Object.keys(fieldsNow).forEach(function (f) { d2[f] = 1; });
        var msg = (err && err.message) || String(err);
        status('Not saved yet', true);
        if (!S.saveFail) toast('Not saved to the journal yet (' + msg + '). A copy is kept on this phone and it tries again.', null, null, 8000);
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
    if (!bad && text === 'Saved') statusT = setTimeout(function () { if (statusEl) statusEl.textContent = 'Kept on this phone'; }, 1800);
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
    var c = cityOf(p);
    var src = { photo: 'from the photo', phone: 'from the phone', map: 'placed on the map' }[p.src] || '';
    return (c ? c.name + ' · ' : '') + p.lat.toFixed(5) + ', ' + p.lon.toFixed(5) + (src ? ' · ' + src : '');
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
          camera: [meta.Make, meta.Model].filter(Boolean).join(' ').trim() || null };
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
    var res = { added: [], skipped: 0, failed: 0, located: 0 };
    var have = {};
    S.entries.forEach(function (e) { if (e.src && !e.deletedAt) have[e.src] = true; });
    var i = 0;
    function next() {
      if (i >= list.length) return Promise.resolve(res);
      var f = list[i++];
      if (onProgress) onProgress(i, list.length);
      var sig = [f.name, f.size, f.lastModified].join(':');
      if (have[sig]) { res.skipped++; return next(); }
      return readPhoto(f).then(function (p) {
        var e = newEntry('photo', { at: p.at, place: p.place, src: sig, project: extra && extra.project || null, mission: extra && extra.mission || null,
          media: { mime: 'image/jpeg', w: p.main.w, h: p.main.h, size: p.main.buf.byteLength, name: f.name, camera: p.camera } });
        return tx(['media', 'entries'], 'readwrite', function (t) {
          t.objectStore('media').put({ id: e.id + ':main', buf: p.main.buf, mime: 'image/jpeg' });
          t.objectStore('media').put({ id: e.id + ':thumb', buf: p.thumb.buf, mime: 'image/jpeg' });
          t.objectStore('entries').put(JSON.parse(JSON.stringify(e)));
        }).then(function () {
          S.entries.push(e); have[sig] = true; res.added.push(e); if (e.place) res.located++;
          thumbCache.delete(e.id);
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
  function extOf(mime) { return /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /webm/.test(mime) ? 'webm' : /jpe?g/.test(mime) ? 'jpg' : 'bin'; }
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
        startedAt: Date.now(), place: null, project: extra && extra.project || null, mission: extra && extra.mission || null, writes: [] };
      if (ctx) {
        try { var srcN = ctx.createMediaStreamSource(stream); R.an = ctx.createAnalyser(); R.an.fftSize = 2048; srcN.connect(R.an); } catch (e) { R.an = null; }
      }
      idbPut('meta', { k: 'rec:' + R.id, v: { id: R.id, startedAt: R.startedAt, mime: R.mime, project: R.project, mission: R.mission } }).catch(function () {});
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
      here(12000).then(function (p) {
        R.place = p;
        idbPut('meta', { k: 'rec:' + R.id, v: { id: R.id, startedAt: R.startedAt, mime: R.mime, project: R.project, mission: R.mission, place: p } }).catch(function () {});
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
          return saveSound(R.id, blob, R.mime, { at: R.startedAt, place: R.place, project: R.project, mission: R.mission })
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
        var e = newEntry('sound', { id: id, at: o.at, place: o.place || null, project: o.project || null, mission: o.mission || null, title: o.title || '',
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
            return saveSound(id, new Blob(parts, { type: mime }), mime, { at: m.startedAt || Date.now(), place: m.place || null, project: m.project, mission: m.mission, title: 'Recovered recording', recovered: true });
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

  function head(title, meta, back) {
    return (back ? '<a class="back pj-back" href="' + back[0] + '">' + esc(back[1]) + '</a>' : '') +
      '<div class="pj-head"><h1>' + esc(title) + '</h1><span class="pj-status" id="pj-status">Kept on this phone</span></div>' +
      (meta ? '<p class="pj-meta">' + meta + '</p>' : '');
  }
  function captureBar(project) {
    var p = project ? '/p-' + project : '';
    return '<div class="pj-bar" role="group" aria-label="Add to the journal">' +
      '<label class="pj-cap"><input type="file" accept="image/*" multiple class="pj-file"' + (project ? ' data-project="' + esc(project) + '"' : '') + '><span class="pj-mark pj-mark-photo" aria-hidden="true"></span>Photo</label>' +
      '<a class="pj-cap" href="' + href('new/sound' + p) + '"><span class="pj-mark pj-mark-sound" aria-hidden="true"></span>Sound</a>' +
      '<a class="pj-cap" href="' + href('new/words' + p) + '"><span class="pj-mark pj-mark-words" aria-hidden="true"></span>Words</a></div>';
  }
  function bindCapture() {
    qa('.pj-file').forEach(function (inp) {
      on(inp, 'change', function () {
        var files = inp.files; if (!files || !files.length) return;
        var project = inp.getAttribute('data-project') || null;
        var list = Array.prototype.slice.call(files); inp.value = '';
        var fromPath = M.path;
        toast('Keeping ' + plural(list.length, 'photo') + ' on this phone...', null, null, 60000);
        importPhotos(list, { project: project }, function (i, n) { if (n > 1) toast('Keeping photo ' + i + ' of ' + n + '...', null, null, 60000); }).then(function (r) {
          var bits = [];
          if (r.added.length) bits.push(plural(r.added.length, 'photo') + ' kept');
          if (r.added.length && r.located < r.added.length) bits.push((r.added.length - r.located) + ' without a place: add one from the photo');
          if (r.skipped) bits.push(r.skipped + ' already in the journal');
          if (r.failed) bits.push(r.failed + ' could not be read' + (r.lastError ? ' (' + r.lastError + ')' : ''));
          toast(bits.join('. ') + '.');
          // Only move on if the user is still where they started the import.
          if (!M.root || !M.root.isConnected || M.path !== fromPath) return;
          if (r.added.length === 1) go('e/' + r.added[0].id); else render();
        }, function (err) { toast('Could not keep the photos: ' + (err && err.message || err)); });
      });
    });
  }

  function sheet(list, opts) {
    opts = opts || {};
    if (!list.length && !opts.slots) return '';
    var cells = list.map(function (e, i) {
      var n = pad(i + 1);
      var label = KIND[e.kind] + ' ' + n + ', ' + hm(e.at) + (e.title ? ', ' + e.title : '');
      var inner;
      if (e.kind === 'photo') inner = '<canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>';
      else if (e.kind === 'sound') inner = waveSvg(e.media && e.media.peaks) + '<span class="pj-dur">' + mmss(e.media && e.media.dur) + '</span>';
      else inner = '<span class="pj-w">' + esc(((e.title ? e.title + '. ' : '') + (e.text || '')).slice(0, 140)) + '</span>';
      return '<a class="pj-cell pj-k-' + e.kind + '" href="' + href('e/' + e.id) + '" aria-label="' + esc(label) + '">' + inner +
        '<span class="pj-n">' + n + '</span><span class="pj-t">' + hm(e.at) + '</span></a>';
    });
    var roles = opts.roles || [];
    if (opts.slots && opts.slots > list.length) for (var k = list.length; k < opts.slots; k++) {
      var ro = roles[k];
      cells.push('<span class="pj-cell pj-empty"' + (ro ? '' : ' aria-hidden="true"') + '>' + (ro ? '<span class="pj-role"><b>' + esc(ro.role) + '</b> ' + esc(ro.text) + '</span>' : '') + '<span class="pj-n">' + pad(k + 1) + '</span></span>');
    }
    return '<div class="pj-sheet">' + cells.join('') + '</div>';
  }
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
    return out.join(' · ') || 'Nothing yet';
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
  function unexported() { var t = S.meta.lastExport || 0; return live().filter(function (e) { return (e.updatedAt || 0) > t; }); }

  function sparkFor(media) {
    var sp = (S.prompts && S.prompts.sparks) || [];
    var list = media ? sp.filter(function (s) { return s.media === media; }) : sp;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  // ------------------------------------------------------------------ Home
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
      remind = '<section class="pj-remind' + (evening || un.length >= 12 ? ' pj-strong' : '') + '"><h2 class="pj-h3">' + (evening ? 'Export tonight' : 'Not exported yet') + '</h2>' +
        '<p>' + plural(un.length, 'entry', 'entries') + ' only on this phone. Export each evening, so a lost phone does not lose the trip.</p>' +
        '<a class="pj-btn pj-primary" href="' + href('export/new') + '">Export ' + (un.length === todayList.length && todayList.length ? 'today' : 'what is new') + '</a></section>';
    } else if (L.length) {
      remind = '<p class="pj-quiet pj-okline">Everything is exported. Last export ' + (S.meta.lastExport ? dayShort(dayKey(S.meta.lastExport)) + ', ' + hm(S.meta.lastExport) : '') + '.</p>';
    }
    var recBanner = Rec ? '<a class="pj-recnow" href="' + href('new/sound') + '">Recording now. Open the recorder</a>' : '';
    var spark = sparkFor();
    var sparkHtml = spark ? '<section class="pj-spark"><span class="pj-lbl">Try this · ' + esc(KIND[spark.media] || 'Any') + '</span><p class="pj-statement" id="pj-spark-text">' + esc(spark.text) + '</p><button type="button" class="pj-btn pj-ghost" id="pj-spark-new">Another</button></section>' : '';
    var projRows = S.projects.filter(function (p) { return !p.deletedAt; }).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); }).slice(0, 4).map(projRow).join('');
    M.root.innerHTML = head('Journal', esc(dayLong(today)) + ' · ' + (todayList.length ? counts(todayList) + ' today' : 'nothing yet today')) +
      recBanner + remind +
      (todayList.length ? '<h2>Today</h2>' + sheet(todayList) +
        '<div class="pj-row2"><a class="pj-btn" href="' + href('map/' + today) + '">Map of today</a><a class="pj-btn" href="' + href('play/' + today) + '">Play today</a></div>'
        : '<section class="pj-empty-plate"><h2 class="pj-h3">Your trip, as you go</h2><p>Photos from the X100VI (through XApp), sounds you record, and words. Each one gets its time and place, then the day becomes a walk on the map that you can play back.</p></section>') +
      sparkHtml +
      '<h2>Projects</h2>' + (projRows ? '<div class="pj-rows">' + projRows + '</div>' : '<p class="pj-quiet">A project gathers entries around one idea: a dérive, a soundwalk, a series of nine.</p>') +
      '<a class="pj-btn pj-full" href="' + href('projects') + '">' + (projRows ? 'All projects and ideas' : 'Start a project') + '</a>' +
      (dayKeys.length ? '<h2>Days</h2><div class="pj-rows">' + dayKeys.map(function (k) {
        var l = days[k], pl = placeOfList(l);
        return '<a class="pj-rowlink" href="' + href('day/' + k) + '"><span class="pj-rt">' + esc(dayLong(k)) + '</span><span class="pj-rs">' + (pl ? esc(pl) + ' · ' : '') + counts(l) + '</span></a>';
      }).join('') + '</div>' : '') +
      footer() + captureBar(null);
    paintAll(M.root); bindCapture(); bindFooter();
    on(q('#pj-spark-new'), 'click', function () { var s = sparkFor(); if (s) { var t = q('#pj-spark-text'); t.textContent = s.text; q('.pj-spark .pj-lbl').textContent = 'Try this · ' + (KIND[s.media] || 'Any'); pulse(t); } });
  }
  function projRow(p) {
    var l = live().filter(function (e) { return e.project === p.id; });
    return '<a class="pj-rowlink" href="' + href('p/' + p.id) + '"><span class="pj-rt">' + esc(p.title) + '</span><span class="pj-rs">' + counts(l) + '</span>' +
      (p.count ? segs(Math.min(l.length, p.count), p.count) : '') + '</a>';
  }
  function footer() {
    var del = S.entries.filter(function (e) { return e.deletedAt; }).length;
    return '<section class="pj-foot"><p class="pj-quiet" id="pj-store">Everything stays on this phone. Nothing is uploaded.</p>' +
      '<div class="pj-rows">' +
      '<a class="pj-rowlink" href="' + href('export/all') + '"><span class="pj-rt">Back up everything</span><span class="pj-rs">One file with every photo, sound and note</span></a>' +
      '<label class="pj-rowlink pj-restore"><input type="file" accept=".zip,application/zip,.json" class="pj-restore-file"><span class="pj-rt">Restore a backup</span><span class="pj-rs">Adds what is missing, keeps what is here</span></label>' +
      (del ? '<a class="pj-rowlink" href="' + href('trash') + '"><span class="pj-rt">Recently deleted</span><span class="pj-rs">' + plural(del, 'entry', 'entries') + ' you can bring back</span></a>' : '') +
      '</div></section>';
  }
  function bindFooter() {
    var st = q('#pj-store');
    if (st && navigator.storage && navigator.storage.estimate) {
      Promise.all([navigator.storage.estimate(), askPersist()]).then(function (r) {
        if (!st.isConnected) return;
        st.textContent = 'Everything stays on this phone (' + mb(r[0].usage || 0) + ' used' + (r[1] ? ', protected from clean-up' : '') + '). Nothing is uploaded.';
      }).catch(function () {});
    }
    var rf = q('.pj-restore-file');
    on(rf, 'change', function () { var f = rf.files && rf.files[0]; rf.value = ''; if (f) restoreBackup(f); });
  }
  function pulse(el) { if (calm() || !el || !el.animate) return; el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2,0,0,1)' }); }

  // ------------------------------------------------------------------ Day
  function renderDay(key) {
    var list = live().filter(function (e) { return e.day === key; });
    var d = walked(list), pl = placeOfList(list);
    M.root.innerHTML = head(dayLong(key), [pl, counts(list), d >= 0.05 ? d.toFixed(1) + ' km between entries' : ''].filter(Boolean).map(esc).join(' · '), [href(''), 'Journal']) +
      (list.length ? sheet(list) : '<p class="pj-quiet">Nothing on this day.</p>') +
      '<div class="pj-row3"><a class="pj-btn pj-primary" href="' + href('play/' + key) + '">Play the day</a><a class="pj-btn" href="' + href('map/' + key) + '">Map</a><a class="pj-btn" href="' + href('export/' + key) + '">Export</a></div>' +
      (list.some(function (e) { return e.kind === 'words' || e.text; }) ? '<h2>Words of the day</h2><div class="pj-read">' + list.filter(function (e) { return e.title || e.text; }).map(function (e) {
        return '<p><span class="pj-num pj-at">' + hm(e.at) + '</span> ' + (e.title ? '<b>' + esc(e.title) + '.</b> ' : '') + esc(e.text) + '</p>';
      }).join('') + '</div>' : '');
    paintAll(M.root);
  }

  // ------------------------------------------------------------------ Entry editor
  var TAGS = ['light', 'shadow', 'people', 'doors', 'blue', 'colour', 'wind', 'water', 'market', 'night', 'mountain', 'hands', 'sound', 'texture'];
  function renderEntry(id) {
    var e = byId(id);
    if (!e || e.deletedAt) { M.root.innerHTML = head('Not found', 'This entry is not in the journal (it may be in Recently deleted).', [href(''), 'Journal']); return; }
    var L = live(), sameDay = L.filter(function (x) { return x.day === e.day; }), n = sameDay.indexOf(e) + 1;
    var proj = e.project ? projById(e.project) : null;
    var back = proj ? [href('p/' + proj.id), proj.title] : [href('day/' + e.day), dayLong(e.day)];
    var media = '';
    if (e.kind === 'photo') media = '<div class="pj-photo"><canvas data-thumb="' + esc(e.id) + '" data-which="main"></canvas></div>' +
      (e.media && e.media.name ? '<p class="pj-quiet pj-fine">' + esc(e.media.name) + (e.media.camera ? ' · ' + esc(e.media.camera) : '') + '</p>' : '');
    if (e.kind === 'sound') media = '<div class="pj-player instrument"><div class="pj-wavebox">' + waveSvg(e.media && e.media.peaks, 'pj-wave pj-wave-big') + '<span class="pj-playhead" aria-hidden="true"></span></div>' +
      '<div class="pj-playrow"><button type="button" class="pj-btn pj-primary" id="pj-play">Play</button><span class="pj-num" id="pj-ptime">00:00 / ' + mmss(e.media && e.media.dur) + '</span></div>' +
      '<p class="pj-quiet pj-fine">No sound? Check the silent switch and the volume.</p></div>';
    var looks = (S.looks || []);
    var lookChips = '<div class="pj-chips" role="group" aria-label="Look">' + ['', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map(function (c) {
      var l = looks.filter(function (x) { return x.slot === c; })[0];
      return '<button type="button" class="pj-chip" data-look="' + c + '" aria-pressed="' + ((e.look || '') === c) + '"' + (l ? ' title="' + esc(l.name) + '"' : '') + '>' + (c || 'None') + '</button>';
    }).join('') + '</div><p class="pj-quiet pj-fine" id="pj-lookname">' + esc(lookName(e.look)) + '</p>';
    var life = e.life || {};
    var plate = '<div class="pj-life">' + ['A', 'I', 'F', 'E'].map(function (k) {
      return '<label class="pj-lifecell"><span class="pj-badge pj-b-' + k + '">' + k + '</span><input class="pj-lifein" data-k="' + k + '" value="' + esc(life[k] || '') + '" placeholder="' + esc(LIFE_HINT[k]) + '" aria-label="' + LIFE_NAME[k] + '" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>';
    }).join('') + '</div>';
    var mission = e.mission || (proj && proj.missions && proj.missions[0]);
    var mis = mission && S.missions ? S.missions.filter(function (m) { return m.n === mission; })[0] : null;
    var projOpts = '<option value="">No project</option>' + S.projects.filter(function (p) { return !p.deletedAt; }).map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === e.project ? ' selected' : '') + '>' + esc(p.title) + '</option>'; }).join('');
    var ph = { photo: 'What did you see? Why this frame?', sound: 'Where were you? What is in the sound?', words: 'Write what is in front of you: one sentence is enough.' }[e.kind];
    M.root.innerHTML = '<a class="back pj-back" href="' + back[0] + '">' + esc(back[1]) + '</a>' +
      '<div class="pj-head pj-head-entry"><h1 class="pj-kind">' + KIND[e.kind] + ' ' + pad(n) + '</h1><span class="pj-status" id="pj-status">Kept on this phone</span></div>' +
      media +
      '<input class="pj-title" id="pj-title" value="' + esc(e.title) + '" placeholder="Title" aria-label="Title" autocomplete="off">' +
      '<p class="pj-meta" id="pj-when">' + esc(dayShort(e.day) + ', ' + hm(e.at)) + (cityOf(e.place) ? ' · ' + esc(cityOf(e.place).name) : '') + '</p>' +
      '<textarea class="pj-text" id="pj-text" rows="' + (e.kind === 'words' ? 7 : 3) + '" placeholder="' + esc(ph) + '" aria-label="Note">' + esc(e.text) + '</textarea>' +
      '<label class="pj-lbl" for="pj-tags">Tags</label><input class="pj-input" id="pj-tags" value="' + esc((e.tags || []).join(', ')) + '" placeholder="light, doors, wind" autocomplete="off" autocapitalize="none">' +
      '<div class="pj-chips pj-tagchips">' + TAGS.map(function (t) { return '<button type="button" class="pj-chip pj-small" data-tag="' + t + '" aria-pressed="' + ((e.tags || []).indexOf(t) >= 0) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<span class="pj-lbl">Place</span><p class="pj-place" id="pj-place">' + esc(placeLine(e.place)) + '</p>' +
      '<div class="pj-row3"><button type="button" class="pj-btn" id="pj-here">Where I am</button><a class="pj-btn" href="' + href('place/' + e.id) + '">On the map</a><button type="button" class="pj-btn pj-ghost" id="pj-noplace"' + (e.place ? '' : ' disabled') + '>Clear</button></div>' +
      '<span class="pj-lbl">Look</span>' + lookChips +
      '<span class="pj-lbl">Settings used</span>' + plate +
      (mis ? '<button type="button" class="pj-btn pj-ghost pj-full" id="pj-usemission">Use mission ' + mis.n + ' settings</button>' : '') +
      (!mis && proj && proj.life ? '<button type="button" class="pj-btn pj-ghost pj-full" id="pj-useproj">Use the series settings (' + esc([proj.life.L, proj.life.A].filter(Boolean).join(', ')) + ')</button>' : '') +
      '<label class="pj-lbl" for="pj-proj">Project</label><select class="pj-input" id="pj-proj">' + projOpts + '</select>' +
      '<label class="pj-lbl" for="pj-time">Time</label><input class="pj-input pj-num" id="pj-time" type="datetime-local" value="' + localIso(e.at) + '">' +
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
        q('#pj-lookname').textContent = lookName(c); press(b);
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
    on(q('#pj-proj'), 'change', function (ev) { edit(function (x) { x.project = ev.target.value || null; }, ['project']); });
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
    on(q('#pj-del'), 'click', function () { deleteEntry(e); });
    if (e.kind === 'sound') bindPlayer(e);
    // Leave: empty words are not worth keeping; everything else is already saved.
    // Only when really leaving this note (not on a redraw of it), and only if nothing at all was added.
    later(function () { flush(); if (M.path === 'e/' + e.id) return; if (e.kind === 'words' && isBlank(e) && !e.deletedAt) dropEntry(e); });
  }
  function isBlank(e) { var lf = e.life || {}; return !e.title && !e.text && !(e.tags || []).length && !e.look && !Object.keys(lf).some(function (k) { return lf[k]; }); }
  function lookName(c) { if (!c) return 'No look picked'; var l = (S.looks || []).filter(function (x) { return x.slot === c; })[0]; return l ? c + ' ' + l.name + (l.best_for ? ' · ' + l.best_for : '') : c; }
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
      toast(KIND[e.kind] + ' moved to Recently deleted.', 'Undo', function () { e.deletedAt = null; saveEntry(e, true).then(function () { go('e/' + e.id); }); });
      go(e.project ? 'p/' + e.project : 'day/' + e.day);
    });
  }
  function dropEntry(e) {
    S.entries = S.entries.filter(function (x) { return x !== e; });
    var w = readWip(); delete w[e.id]; writeWip(w);
    clearTimeout(timers[e.id]); delete timers[e.id]; delete pending[e.id];
    return tx(['entries', 'media'], 'readwrite', function (t) { t.objectStore('entries').delete(e.id); t.objectStore('media').delete(e.id + ':main'); t.objectStore('media').delete(e.id + ':thumb'); }).catch(function () {});
  }

  // ------------------------------------------------------------------ New words, new sound
  function newWords(projectScope) {
    var project = projectScope && /^p-/.test(projectScope) ? projectScope.slice(2) : null;
    var e = newEntry('words', { project: project });
    S.entries.push(e);
    saveEntry(e, true).catch(function () {});
    go('e/' + e.id, true);
    here(15000).then(function (p) { if (!e.place && !e.deletedAt && byId(e.id)) { e.place = p; saveEntry(e); var pl = document.getElementById('pj-place'); if (pl) pl.textContent = placeLine(p); } }, function () {});
    setTimeout(function () { var t = document.getElementById('pj-text'); if (t) t.focus(); }, 60);
  }
  function renderRecorder(projectScope) {
    var project = projectScope && /^p-/.test(projectScope) ? projectScope.slice(2) : null;
    var spark = sparkFor('sound');
    var bars = ''; for (var i = 0; i < 48; i++) bars += '<i></i>';
    M.root.innerHTML = head('Record a sound', spark ? esc(spark.text) : 'Stand still, hold the phone away from the wind, and listen first.', [project ? href('p/' + project) : href(''), project && projById(project) ? projById(project).title : 'Journal']) +
      '<section class="pj-rec instrument" id="pj-rec"><div class="pj-meter" id="pj-meter" aria-hidden="true">' + bars + '</div>' +
      '<div class="pj-readouts"><div class="pj-readout"><span class="pj-lbl">Time</span><span class="pj-num pj-big" id="pj-rtime">00:00</span></div>' +
      '<div class="pj-readout"><span class="pj-lbl">Level</span><span class="pj-num pj-big" id="pj-rdb">--</span></div>' +
      '<div class="pj-readout"><span class="pj-lbl">State</span><span class="pj-state" id="pj-rstate">Ready</span></div></div>' +
      '<p class="pj-quiet pj-fine" id="pj-rhint">Level in dBFS: aim between -30 and -12. If it says Too loud, step back.</p></section>' +
      '<p class="pj-quiet">Saved every second while you record. Leaving the app stops the recording and keeps it.</p>' +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary pj-recbtn" id="pj-recbtn">' + (Rec ? 'Stop and keep' : 'Record') + '</button></div>';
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
        startRecording({ project: project }).then(function () { btn.disabled = false; started(); }, function (err) {
          btn.disabled = false; stEl.textContent = 'Not recording'; q('#pj-rhint').textContent = err.message; toast(err.message);
        });
      } else {
        btn.disabled = true; btn.textContent = 'Saving...';
        var fromPath = M.path;
        cancelAnimationFrame(raf);
        stopRecording().then(function (e) {
          box.classList.remove('pj-live');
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
    M.root.innerHTML = head('Projects', 'A project gathers photos, sounds and words around one idea.', [href(''), 'Journal']) +
      (mine.length ? '<div class="pj-rows">' + mine.map(projRow).join('') + '</div>' : '') +
      '<h2>Start from an idea</h2><div class="pj-chips" role="group" aria-label="Place">' + cityChip('any', 'All') + cityChip('essaouira', 'Essaouira') + cityChip('marrakesh', 'Marrakesh') + cityChip('toubkal', 'Toubkal') + '</div>' +
      '<div class="pj-rows">' + ideas.map(function (p) {
        return '<a class="pj-rowlink" href="' + href('idea/' + p.id) + '"><span class="pj-rt">' + esc(p.title) + '</span><span class="pj-rs">' + esc(p.line) + '</span><span class="pj-media">' + (p.media || []).map(function (m) { return esc(KIND[m] || m); }).join(' · ') + (p.count ? ' · ' + p.count + ' frames' : '') + '</span></a>';
      }).join('') + '</div>' +
      ((S.series || []).length ? '<h2>Start from a series of nine</h2><p class="pj-quiet">One look, one aperture, nine frames that tell one story: opener, wide, middle, detail, closer.</p><div class="pj-rows">' + S.series.map(function (t) {
        return '<button type="button" class="pj-rowlink" data-series="' + t.n + '"><span class="pj-rt">' + esc(t.name) + '</span><span class="pj-rs">' + esc(t.intro) + '</span><span class="pj-media">' + esc([t.life && t.life.L, t.life && t.life.A, t.row].filter(Boolean).join(' · ')) + '</span></button>';
      }).join('') + '</div>' : '') +
      (mis.length ? '<h2>Start from a mission</h2><div class="pj-rows">' + mis.map(function (m) {
        return '<button type="button" class="pj-rowlink" data-mission="' + m.n + '"><span class="pj-rt"><span class="pj-num">' + pad(m.n) + '</span> ' + esc(m.title) + '</span><span class="pj-rs">' + esc(m.city) + ' · ' + esc(m.goal) + '</span></button>';
      }).join('') + '</div>' : '') +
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
    M.root.innerHTML = head(p.title, esc((p.city && p.city !== 'any' ? p.city.charAt(0).toUpperCase() + p.city.slice(1) + ' · ' : '') + (p.media || []).map(function (m) { return KIND[m] || m; }).join(', ') + (p.count ? ' · ' + p.count + ' frames' : '')), [href('projects'), 'Projects']) +
      '<p class="pj-statement">' + esc(p.line) + '</p>' +
      '<ol class="pj-how">' + (p.how || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>' +
      (mis.length ? '<span class="pj-lbl">Goes with</span><div class="pj-rows">' + mis.map(function (m) { return '<div class="pj-rowlink pj-static"><span class="pj-rt"><span class="pj-num">' + pad(m.n) + '</span> ' + esc(m.title) + '</span><span class="pj-rs">' + esc(m.goal) + '</span></div>'; }).join('') + '</div>' : '') +
      '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-start">Start this project</button></div>';
    on(q('#pj-start'), 'click', function () { startProject({ title: p.title, line: p.line, how: p.how || [], media: p.media || [], count: p.count || null, missions: p.missions || [], city: p.city, kind: p.kind, idea: p.id }); });
  }
  function renderProject(id) {
    var p = projById(id);
    if (!p || p.deletedAt) { go('projects', true); return; }
    var list = live().filter(function (e) { return e.project === id; });
    M.root.innerHTML = head(p.title, esc([p.city && p.city !== 'any' ? p.city.charAt(0).toUpperCase() + p.city.slice(1) : '', 'started ' + dayShort(dayKey(p.createdAt)), counts(list)].filter(Boolean).join(' · ')), [href('projects'), 'Projects']) +
      (p.count ? segs(Math.min(list.length, p.count), p.count) : '') +
      (p.line ? '<p class="pj-statement">' + esc(p.line) + '</p>' : '') +
      (p.how && p.how.length ? '<details class="pj-details"' + (list.length ? '' : ' open') + '><summary class="pj-lbl">How</summary><ol class="pj-how">' + p.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol></details>' : '') +
      (list.length || p.count ? sheet(list, { slots: p.count, roles: p.slots }) : '<p class="pj-quiet">Add the first photo, sound or words with the buttons below.</p>') +
      (list.length ? '<div class="pj-row3"><a class="pj-btn" href="' + href('play/p-' + id) + '">Play</a><a class="pj-btn" href="' + href('map/p-' + id) + '">Map</a><a class="pj-btn" href="' + href('export/p-' + id) + '">Export</a></div>' : '') +
      '<details class="pj-details"><summary class="pj-lbl">Rename or remove</summary><div class="pj-own"><input class="pj-input" id="pj-rename" value="' + esc(p.title) + '" aria-label="Project name"><button type="button" class="pj-btn" id="pj-rename-ok">Rename</button></div>' +
      '<button type="button" class="pj-btn pj-danger pj-full" id="pj-projdel">Remove the project (its entries stay in the journal)</button></details>' +
      captureBar(id);
    paintAll(M.root); bindCapture();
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
        return '<div class="pj-rowlink pj-static"><span class="pj-rt">' + KIND[e.kind] + ' · ' + esc(dayShort(e.day)) + ', ' + hm(e.at) + '</span><span class="pj-rs">' + esc(e.title || (e.text || '').slice(0, 80) || 'No title') + '</span>' +
          '<span class="pj-row2"><button type="button" class="pj-btn" data-restore="' + e.id + '">Bring back</button><button type="button" class="pj-btn pj-danger" data-purge="' + e.id + '">Delete for good</button></span></div>';
      }).join('') + '</div>' : '<p class="pj-quiet">Nothing here.</p>');
    qa('[data-restore]').forEach(function (b) { on(b, 'click', function () { var e = byId(b.getAttribute('data-restore')); e.deletedAt = null; saveEntry(e, true).then(function () { toast('Back in the journal.'); render(); }); }); });
    qa('[data-purge]').forEach(function (b) {
      on(b, 'click', function () {
        // A second, separate tap: a fast double tap does not count.
        var t0 = +(b.getAttribute('data-sure-at') || 0), dt = Date.now() - t0;
        if (!t0 || dt > 8000) { b.setAttribute('data-sure-at', String(Date.now())); b.textContent = 'Tap again to delete for good'; return; }
        if (dt < 700) return;
        dropEntry(byId(b.getAttribute('data-purge'))).then(render);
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
    if (scope === 'new') { var t = S.meta.lastExport || 0; return L.filter(function (e) { return (e.updatedAt || 0) > t; }); }
    if (/^p-/.test(scope)) { var id = scope.slice(2); return L.filter(function (e) { return e.project === id; }); }
    return L.filter(function (e) { return e.day === scope; });
  }
  function scopeTitle(scope) {
    if (!scope || scope === 'all') return 'The whole journal';
    if (scope === 'new') return 'New since the last export';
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
  function addWalk(map, coords) {
    var data = { type: 'Feature', geometry: { type: 'LineString', coordinates: coords.length > 1 ? coords : [] }, properties: {} };
    if (map.getSource('pj-walk')) { map.getSource('pj-walk').setData(data); return; }
    map.addSource('pj-walk', { type: 'geojson', data: data });
    map.addSource('pj-done', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} } });
    // Footsteps: round dots along the walk; the played part turns into a solid line.
    map.addLayer({ id: 'pj-walk-dots', type: 'line', source: 'pj-walk', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#F3EFE6', 'line-width': 3.5, 'line-opacity': 0.85, 'line-dasharray': [0.1, 2.2] } });
    map.addLayer({ id: 'pj-done-line', type: 'line', source: 'pj-done', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#F3EFE6', 'line-width': 3, 'line-opacity': 0.95 } });
  }
  function pinEl(e, n) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pj-pin pj-pin-' + e.kind;
    b.setAttribute('aria-label', KIND[e.kind] + ' ' + pad(n) + ', ' + hm(e.at) + (e.title ? ', ' + e.title : ''));
    if (e.kind === 'photo') {
      var cv = document.createElement('canvas'); cv.width = 88; cv.height = 88; b.appendChild(cv);
      thumbBitmap(e.id).then(function (bmp) { if (bmp) { var c = cv.getContext('2d'); var k = Math.max(88 / bmp.width, 88 / bmp.height); c.drawImage(bmp, (88 - bmp.width * k) / 2, (88 - bmp.height * k) / 2, bmp.width * k, bmp.height * k); } });
    } else {
      var mk = document.createElement('span'); mk.className = 'pj-mark pj-mark-' + e.kind; b.appendChild(mk);
    }
    var num = document.createElement('span'); num.className = 'pj-pin-n'; num.textContent = pad(n); b.appendChild(num);
    return b;
  }
  function fitTo(map, coords, instant) {
    if (!coords.length) return;
    if (coords.length === 1) { map.jumpTo({ center: coords[0], zoom: 16 }); return; }
    var b = new maplibregl.LngLatBounds(coords[0], coords[0]);
    coords.forEach(function (c) { b.extend(c); });
    map.fitBounds(b, { padding: { top: 70, bottom: 70, left: 50, right: 50 }, maxZoom: 17, duration: instant || calm() ? 0 : 900 });
  }
  function mountJournalMap(host, list, o) {
    o = o || {};
    host.classList.add('pj-maphost', 'maphost', 'instrument');
    if (!o.missions) host.classList.add('pj-quietmap');
    return loadMap().then(function () {
      if (!host.isConnected) return null;
      return window.PocketMap.mount(host, { place: o.place || placeFor(list), height: o.height || '56vh', missions: S.missions || undefined });
    }).then(function (h) {
      if (!h || !host.isConnected) return null;
      var map = h.map, markers = [];
      later(function () { markers.forEach(function (m) { m.remove(); }); try { window.PocketMap.unmount(); } catch (e) { /* gone */ } });
      whenStyle(map, function () {
        if (!map.isStyleLoaded() && !map.getStyle()) throw new Error('not yet');
        addWalk(map, o.noLine ? [] : lineOf(list));
        // Entries made at the same spot fan out side by side instead of hiding each other.
        var spot = function (e) { return e.place.lat.toFixed(4) + ',' + e.place.lon.toFixed(4); };
        var size = {}, seen = {};
        list.forEach(function (e) { if (e.place) size[spot(e)] = (size[spot(e)] || 0) + 1; });
        list.forEach(function (e, i) {
          if (!e.place) return;
          var key = spot(e), k = seen[key] = (seen[key] || 0) + 1, n = size[key];
          var dx = (k - 1 - (n - 1) / 2) * 48, row = Math.floor((k - 1) / 6);
          if (n > 6) dx = ((k - 1) % 6 - Math.min(5, n - 1 - row * 6) / 2) * 48;
          var el = pinEl(e, i + 1);
          el.addEventListener('click', function (ev) { ev.stopPropagation(); if (o.onPin) o.onPin(e, i); });
          markers.push(new maplibregl.Marker({ element: el, anchor: 'center', offset: [dx, row * 52] }).setLngLat([e.place.lon, e.place.lat]).addTo(map));
        });
        if (!o.keepView) fitTo(map, lineOf(list), true);
        if (o.ready) o.ready(map, markers);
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
    var list = scopeList(scope), located = list.filter(function (e) { return e.place; }), d = walked(list);
    var chips = dayKeys.map(function (k) { return '<a class="pj-chip" href="' + href('map/' + k) + '" aria-current="' + (k === scope) + '">' + esc(dayShort(k)) + '</a>'; }).join('');
    M.root.innerHTML = head('Walk map', esc(scopeTitle(scope)) + ' · ' + plural(located.length, 'entry', 'entries') + ' on the map' + (d >= 0.05 ? ' · ' + d.toFixed(1) + ' km' : ''), [/^p-/.test(scope) ? href('p/' + scope.slice(2)) : href('day/' + scope), /^p-/.test(scope) ? 'Project' : 'Day']) +
      (chips ? '<div class="pj-chips pj-scroll" role="group" aria-label="Day">' + chips + '</div>' : '') +
      '<div id="pj-map"></div><div class="pj-pinsheet" id="pj-pinsheet" hidden></div>' +
      (list.length > located.length ? '<p class="pj-quiet">' + plural(list.length - located.length, 'entry', 'entries') + ' without a place. Open one and tap On the map.</p>' : '') +
      '<label class="pj-toggle"><input type="checkbox" id="pj-showmis"> Show mission pins</label>' +
      '<div class="pj-bar pj-bar1"><a class="pj-btn pj-primary" href="' + href('play/' + scope) + '">Play the walk</a></div>';
    var sheetEl = q('#pj-pinsheet');
    mountJournalMap(q('#pj-map'), list, {
      onPin: function (e, i) {
        sheetEl.hidden = false;
        sheetEl.innerHTML = '<a class="pj-pinrow" href="' + href('e/' + e.id) + '">' + (e.kind === 'photo' ? '<canvas data-thumb="' + esc(e.id) + '" data-cover></canvas>' : e.kind === 'sound' ? waveSvg(e.media && e.media.peaks) : '') +
          '<span><span class="pj-rt">' + KIND[e.kind] + ' ' + pad(i + 1) + ' · ' + hm(e.at) + '</span><span class="pj-rs">' + esc(e.title || (e.text || '').slice(0, 90) || 'Open') + '</span></span></a>';
        paintAll(sheetEl); pulse(sheetEl);
      }
    });
    var mis = q('#pj-showmis');
    on(mis, 'change', function () { var h = q('#pj-map'); if (h) h.classList.toggle('pj-quietmap', !mis.checked); });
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
    mountJournalMap(q('#pj-map'), near, { noLine: true, place: near.length ? placeFor(near) : undefined, ready: function (map) { mapRef = map; var b = q('#pj-put'); if (b) b.disabled = false; } });
    on(q('#pj-put'), 'click', function () {
      if (!mapRef) return;
      var c = mapRef.getCenter();
      e.place = { lat: +c.lat.toFixed(6), lon: +c.lng.toFixed(6), src: 'map' };
      saveEntry(e, true).then(function () { toast('Placed.'); go('e/' + id); });
    });
  }

  // ------------------------------------------------------------------ Playback: walk through a day
  function renderPlay(scope) {
    var list = scopeList(scope);
    if (!list.length) { M.root.innerHTML = head('Nothing to play', 'Add a photo, a sound or a few words first.', [href(''), 'Journal']); return; }
    var title = scopeTitle(scope), d = walked(list), pl = placeOfList(list);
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
    var at = -1, paused = false, timer = 0, stepStart = 0, stepDur = 0, remaining = 0, map = null, coords = [], doneCoords = [], lineRaf = 0, closed = false;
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
      mountJournalMap(ov.querySelector('#pj-th-map'), list, { height: '100%', noLine: false, ready: function (m) {
        map = m; coords = lineOf(list);
        try { m.setPaintProperty('pj-walk-dots', 'line-opacity', 0.45); } catch (e) { /* no layer */ }
        if (at >= 0) moveTo(at, true);
      } });
    }
    function seg(i, f) { for (var k = 0; k < segEls.length; k++) segEls[k].style.transform = 'scaleX(' + (k < i ? 1 : k === i ? f : 0) + ')'; }
    function growLine(toIdx) {
      if (!map) return;
      var target = [];
      for (var k = 0; k <= toIdx; k++) if (list[k].place) target.push([list[k].place.lon, list[k].place.lat]);
      var src = map.getSource('pj-done'); if (!src) return;
      cancelAnimationFrame(lineRaf);
      if (calm() || target.length < 2 || target.length <= doneCoords.length) { doneCoords = target; src.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: target.length > 1 ? target : [] }, properties: {} }); return; }
      var from = target[target.length - 2], to = target[target.length - 1], base = target.slice(0, -1), t0 = performance.now(), D = 1400;
      var tick = function (now) {
        var f = Math.min(1, (now - t0) / D), ef = 1 - Math.pow(1 - f, 3);
        var pt = [from[0] + (to[0] - from[0]) * ef, from[1] + (to[1] - from[1]) * ef];
        src.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: base.concat([pt]) }, properties: {} });
        if (f < 1) lineRaf = requestAnimationFrame(tick); else doneCoords = target;
      };
      lineRaf = requestAnimationFrame(tick);
    }
    function moveTo(i, instant) {
      if (!map) return;
      var e = list[i];
      if (e.place) {
        var opts = { center: [e.place.lon, e.place.lat], zoom: Math.max(15.5, Math.min(17, map.getZoom())), offset: [0, -Math.round(window.innerHeight * 0.18)] };
        if (instant || calm()) map.jumpTo(opts); else map.easeTo(Object.assign({ duration: 1600, easing: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; } }, opts));
      }
      growLine(i);
    }
    function card(e, i) {
      var meta = KIND[e.kind] + ' ' + pad(i + 1) + ' of ' + pad(list.length) + ' · ' + hm(e.at) + (cityOf(e.place) ? ' · ' + cityOf(e.place).name : '');
      var body = '';
      if (e.kind === 'photo') body = '<div class="pj-th-photo"><canvas data-thumb="' + esc(e.id) + '" data-which="main"></canvas></div>';
      if (e.kind === 'sound') body = '<div class="pj-th-sound">' + waveSvg(e.media && e.media.peaks, 'pj-wave pj-wave-big') + '<span class="pj-playhead" aria-hidden="true"></span></div>';
      var words = e.kind === 'words' ? '<p class="pj-th-words">' + esc(e.text || e.title) + '</p>' : (e.text ? '<p class="pj-th-text">' + esc(e.text) + '</p>' : '');
      var lf = e.life || {}, cells = [];
      ['A', 'L', 'I', 'F', 'E'].forEach(function (k) { var v = k === 'L' ? e.look : lf[k]; if (v) cells.push('<span class="pj-th-lv"><span class="pj-badge pj-b-' + k + '">' + k + '</span><span class="pj-num">' + esc(v) + '</span></span>'); });
      var lifeRow = cells.length ? '<div class="pj-th-life" aria-label="Look and settings">' + cells.join('') + '</div>' : '';
      return '<article class="pj-th-card pj-k-' + e.kind + '">' + body + '<div class="pj-th-cap"><p class="pj-th-meta pj-num">' + esc(meta) + '</p>' + lifeRow + (e.title && e.kind !== 'words' ? '<h2 class="pj-th-title">' + esc(e.title) + '</h2>' : (e.title && e.text ? '<h2 class="pj-th-title">' + esc(e.title) + '</h2>' : '')) + words + '</div></article>';
    }
    function endCard() {
      return '<article class="pj-th-card pj-th-end"><div class="pj-th-cap"><p class="pj-th-meta pj-num">' + esc(title) + '</p><h2 class="pj-th-title">' + plural(list.length, 'moment') + (pl ? ' in ' + esc(pl) : '') + '</h2>' +
        '<p class="pj-th-text">' + (d >= 0.05 ? d.toFixed(1) + ' km walked between ' + hm(list[0].at) + ' and ' + hm(list[list.length - 1].at) + '. ' : '') + counts(list) + '.</p>' +
        '<div class="pj-row2"><button type="button" class="pj-btn" id="pj-th-again">Play again</button><button type="button" class="pj-btn pj-primary" id="pj-th-done">Done</button></div></div></article>';
    }
    function durFor(e) {
      if (e.kind === 'photo') return 5200 + (e.text ? Math.min(5000, e.text.length * 35) : 0);
      if (e.kind === 'words') return Math.max(4000, Math.min(12000, 2500 + (e.text || '').length * 45));
      return Math.max(3000, Math.min(30000, ((e.media && e.media.dur) || 6) * 1000 + 600));
    }
    function show(html) {
      var old = stage.firstChild;
      var wrap = document.createElement('div'); wrap.className = 'pj-th-slot'; wrap.innerHTML = html;
      stage.appendChild(wrap);
      if (old) { if (calm()) old.remove(); else { old.classList.add('pj-out'); setTimeout(function () { old.remove(); }, 340); } }
      if (!calm()) requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.classList.add('pj-in'); }); }); else wrap.classList.add('pj-in');
      return wrap;
    }
    function step(i) {
      clearTimeout(timer); stopSound();
      if (i < 0) i = 0;
      if (i >= list.length) {
        at = list.length; seg(list.length, 1);
        var w0 = show(endCard());
        w0.querySelector('#pj-th-again').addEventListener('click', function () { doneCoords = []; if (map && map.getSource('pj-done')) map.getSource('pj-done').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} }); step(0); });
        w0.querySelector('#pj-th-done').addEventListener('click', exit);
        if (map) fitTo(map, coords, false);
        return;
      }
      at = i;
      var e = list[i];
      var w = show(card(e, i));
      paintAll(w);
      moveTo(i, false);
      stepDur = durFor(e); stepStart = performance.now(); remaining = stepDur;
      var photo = w.querySelector('.pj-th-photo canvas');
      if (photo && !calm()) { photo.style.transitionDuration = stepDur + 'ms'; requestAnimationFrame(function () { requestAnimationFrame(function () { photo.classList.add('pj-drift'); }); }); }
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
      if (at >= list.length) { step(0); return; }
      paused = !paused;
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      if (paused) { remaining = Math.max(0, remaining - (performance.now() - stepStart)); clearTimeout(timer); if (list[at].kind === 'sound') stopSound(); }
      else { stepStart = performance.now(); if (list[at].kind === 'sound') step(at); else { schedule(); progress(); } }
    });
    ov.querySelector('#pj-th-next').addEventListener('click', function () { paused = false; pauseBtn.textContent = 'Pause'; step(at + 1); });
    ov.querySelector('#pj-th-prev').addEventListener('click', function () { paused = false; pauseBtn.textContent = 'Pause'; step(at - 1); });
    // A title card first, then the walk.
    var start = show('<article class="pj-th-card pj-th-end"><div class="pj-th-cap"><p class="pj-th-meta pj-num">' + esc(counts(list)) + '</p><h2 class="pj-th-title pj-th-big">' + esc(title) + '</h2>' + (pl ? '<p class="pj-th-text">' + esc(pl) + '</p>' : '') + '</div></article>');
    timer = setTimeout(function () { if (!closed && at < 0) step(0); }, calm() ? 1200 : 2200);
    start.addEventListener('click', function () { if (at < 0) step(0); });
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
  function fileBase(e, n) { var d = new Date(e.at); return e.day + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '-' + pad(n) + '-' + e.kind + (e.title ? '-' + slug(e.title) : ''); }
  function lifeLine(e) {
    var bits = [];
    if (e.look) bits.push(lookName(e.look).split(' · ')[0]);
    if (e.life) ['A', 'I', 'F', 'E'].forEach(function (k) { if (e.life[k]) bits.push(k + ' ' + e.life[k]); });
    return bits.join(' · ');
  }
  function buildExport(scope) {
    var list = scopeList(scope), title = scopeTitle(scope);
    var files = [], md = [], feats = [], enc = new TextEncoder(), fileOf = {};
    md.push('# ' + title, '', 'Exported from X100VI Pocket on ' + dayLong(dayKey(Date.now())) + ' at ' + hm(Date.now()) + '. ' + counts(list) + '.', '');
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
          md.push('### ' + hm(e.at) + ' · ' + KIND[e.kind] + ' ' + pad(n) + (e.title ? ' · ' + e.title : ''));
          if (e.text) md.push('', e.text);
          var meta = [];
          if (e.place) meta.push('Place: ' + placeLine(e.place));
          if (lifeLine(e)) meta.push('Look and settings: ' + lifeLine(e));
          if (e.tags && e.tags.length) meta.push('Tags: ' + e.tags.join(', '));
          if (e.project && projById(e.project)) meta.push('Project: ' + projById(e.project).title);
          if (e.kind === 'sound' && e.media && e.media.dur) meta.push('Length: ' + mmss(e.media.dur));
          if (file) meta.push('File: media/' + file);
          if (meta.length) md.push('', meta.join('  \n'));
          md.push('');
          if (e.place) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.place.lon, e.place.lat] },
            properties: { n: n, kind: e.kind, time: new Date(e.at).toISOString(), title: e.title || null, text: e.text || null, look: e.look || null, file: file ? 'media/' + file : null } });
        });
      });
    }, Promise.resolve()).then(function () {
      var line = lineOf(list);
      if (line.length > 1) feats.unshift({ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: { name: 'walk', km: Math.round(walked(list) * 100) / 100 } });
      var stamp = dayKey(Date.now());
      var tag = /^\d{4}-/.test(scope) ? scope : /^p-/.test(scope) ? slug(title) : scope === 'new' ? 'new-' + stamp : 'backup-' + stamp;
      var projIds = {}; list.forEach(function (e) { if (e.project) projIds[e.project] = 1; });
      var json = { app: 'x100vi-pocket-journal', version: 1, exportedAt: new Date().toISOString(), scope: scope,
        entries: list.concat(gone).map(function (e) { return Object.assign({}, e); }), projects: S.projects.filter(function (p) { return scope === 'all' || projIds[p.id]; }),
        files: files.map(function (f) { return f.name; }) };
      json.entries.forEach(function (e) { e.file = fileOf[e.id] || null; });
      files.push({ name: 'notes.md', buf: enc.encode(md.join('\n')).buffer, mime: 'text/markdown', time: Date.now() });
      files.push({ name: 'walk.geojson', buf: enc.encode(JSON.stringify({ type: 'FeatureCollection', features: feats }, null, 1)).buffer, mime: 'application/geo+json', time: Date.now() });
      files.push({ name: 'journal.json', buf: enc.encode(JSON.stringify(json)).buffer, mime: 'application/json', time: Date.now() });
      var notesTxt = { name: 'x100vi-journal-' + tag + '-notes.txt', buf: enc.encode(md.join('\n')).buffer, mime: 'text/plain' };
      return { tag: tag, list: list, files: files, notesTxt: notesTxt, size: files.reduce(function (s, f) { return s + f.buf.byteLength; }, 0) };
    });
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 60000);
  }
  // The mark is the moment Prepare was tapped: anything edited after that stays "not exported".
  function markExported(list, at) {
    var t = S.meta.lastExport || 0, covered = {};
    list.forEach(function (e) { covered[e.id] = 1; });
    var missed = live().some(function (e) { var u = e.updatedAt || 0; return u > t && u <= at && !covered[e.id]; });
    if (missed) return setMeta('lastPartialExport', Date.now());
    return setMeta('lastExport', Math.max(t, at));
  }
  function renderExport(scope) {
    scope = scope || 'new';
    var list = scopeList(scope);
    var title = scopeTitle(scope);
    var shareFiles = !!(navigator.canShare && window.File);
    M.root.innerHTML = head('Export', esc(title) + ' · ' + counts(list), [href(''), 'Journal']) +
      (list.length ? '<section class="pj-plate"><p>Makes copies you keep outside the app: every photo and sound, your words as notes, the walk as a GeoJSON line, and a journal file this app can restore from.</p>' +
        '<ol class="pj-how"><li>Tap Prepare. Nothing leaves the phone yet.</li><li>Tap Share, then Save to Files (or AirDrop it to a laptop).</li><li>Do it each evening. The journal itself stays here as well.</li></ol></section>' +
        '<p class="pj-quiet" id="pj-xstate">Not prepared yet.</p>' +
        '<div class="pj-bar pj-bar1"><button type="button" class="pj-btn pj-primary" id="pj-prep">Prepare ' + plural(list.length, 'entry', 'entries') + '</button></div>' +
        '<div id="pj-xready" hidden><div class="pj-rows">' +
        '<button type="button" class="pj-rowlink" id="pj-zip"><span class="pj-rt">One ZIP file (best)</span><span class="pj-rs" id="pj-zipsize">Everything in one file for Files or a laptop</span></button>' +
        (shareFiles ? '<button type="button" class="pj-rowlink" id="pj-files"><span class="pj-rt">Photos, sounds and notes as separate files</span><span class="pj-rs">For Photos, Notes or AirDrop</span></button>' : '') +
        '</div></div>'
        : '<p class="pj-quiet">Nothing to export here' + (scope === 'new' ? ': everything is exported already.' : '.') + '</p><a class="pj-btn pj-full" href="' + href('export/all') + '">Back up everything anyway</a>');
    var ready = null;
    on(q('#pj-prep'), 'click', function () {
      var b = q('#pj-prep'); b.disabled = true; b.textContent = 'Preparing...';
      var prepAt = Date.now();
      flush().then(function () { return buildExport(scope); }).then(function (r) {
        ready = r; ready.at = prepAt; ready.zip = makeZip(r.files);
        if (!b.isConnected) return;
        q('#pj-xstate').textContent = 'Ready: ' + r.files.length + ' files, ' + mb(ready.zip.size) + '. Now choose how to save it.';
        q('#pj-zipsize').textContent = 'x100vi-journal-' + r.tag + '.zip · ' + mb(ready.zip.size);
        q('#pj-xready').hidden = false; b.closest('.pj-bar').hidden = true; pulse(q('#pj-xready'));
      }, function (err) { b.disabled = false; b.textContent = 'Prepare again'; toast('Could not prepare: ' + (err && err.message || err)); });
    });
    var done = function (how) { markExported(ready.list, ready.at).then(function () { q('#pj-xstate') && (q('#pj-xstate').textContent = 'Exported (' + how + ').'); toast('Exported. Keep the file somewhere safe.'); }); };
    var share = function (files, fallback) {
      // Called straight from the tap, so iOS allows the share sheet.
      if (navigator.canShare && navigator.canShare({ files: files })) {
        return navigator.share({ files: files, title: 'X100VI journal: ' + title }).then(function () { done('shared'); }, function (err) {
          if (err && err.name === 'AbortError') toast('Not shared. Nothing was lost; try again when ready.'); else if (fallback) fallback(); else toast('Could not share: ' + (err && err.message || err));
        });
      }
      if (fallback) fallback(); else toast('This browser cannot share files. Use the ZIP.');
      return Promise.resolve();
    };
    on(q('#pj-zip'), 'click', function () {
      if (!ready) return;
      var name = 'x100vi-journal-' + ready.tag + '.zip';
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

  // ------------------------------------------------------------------ Restore: add what is missing from a backup
  function restoreBackup(file) {
    toast('Reading the backup...', null, null, 60000);
    file.arrayBuffer().then(function (buf) {
      var raw = /\.json$/i.test(file.name) ? { 'journal.json': buf } : readZip(buf);
      var names = Object.keys(raw);
      var jn = names.filter(function (n) { return /(^|\/)journal\.json$/.test(n); }).sort(function (a, b) { return a.length - b.length; })[0];
      if (!jn) throw new Error('No journal.json inside. Pick a file made by Export.');
      var prefix = jn.slice(0, -'journal.json'.length);
      return Promise.all(names.map(function (n) {
        if (!raw[n] || !raw[n].deflated) return null;
        return inflateRaw(raw[n].deflated).then(function (b) { raw[n] = b; });
      })).then(function () {
      var files = {};
      names.forEach(function (n) { if (n.indexOf(prefix) === 0) files[n.slice(prefix.length)] = raw[n]; });
      var j = JSON.parse(new TextDecoder().decode(files['journal.json']));
      if (!j || j.app !== 'x100vi-pocket-journal') throw new Error('This is not a journal backup.');
      var added = 0, missing = 0;
      var projs = (j.projects || []).filter(function (p) { return !projById(p.id); });
      return Promise.all(projs.map(function (p) { return saveProject(p); })).then(function () {
        return (j.entries || []).reduce(function (pr, e) {
          return pr.then(function () {
            if (byId(e.id)) return null;
            var m = e.file && files[e.file];
            if (e.kind !== 'words' && !m) missing++;
            var rec = Object.assign({}, e); delete rec.file;
            var thumbP = m && e.kind === 'photo' ? createImageBitmap(new Blob([m], { type: 'image/jpeg' })).then(function (b) { return toJpeg(b, 360, 0.8, 1).then(function (t) { if (b.close) b.close(); return t.buf; }); }).catch(function () { return null; }) : Promise.resolve(null);
            return thumbP.then(function (tb) {
              return tx(['entries', 'media'], 'readwrite', function (t) {
                t.objectStore('entries').put(rec);
                if (m) t.objectStore('media').put({ id: e.id + ':main', buf: m, mime: (e.media && e.media.mime) || 'application/octet-stream' });
                if (tb) t.objectStore('media').put({ id: e.id + ':thumb', buf: tb, mime: 'image/jpeg' });
              }).then(function () { S.entries.push(rec); added++; });
            });
          });
        }, Promise.resolve());
      }).then(function () {
        toast('Restored ' + plural(added, 'entry', 'entries') + (missing ? ' (' + missing + ' without their file)' : '') + '. Nothing here was changed.');
        render();
      });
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
      else if (v === 'new' && parts[1] === 'words') newWords(parts[2]);
      else if (v === 'new' && parts[1] === 'sound') renderRecorder(parts[2]);
      else if (v === 'e') renderEntry(parts[1]);
      else if (v === 'day') renderDay(parts[1]);
      else if (v === 'projects') renderProjects();
      else if (v === 'idea') renderIdea(parts[1]);
      else if (v === 'p') renderProject(parts[1]);
      else if (v === 'map') renderMapScreen(parts[1]);
      else if (v === 'place') renderPlace(parts[1]);
      else if (v === 'play') renderPlay(parts[1]);
      else if (v === 'export') renderExport(parts[1]);
      else if (v === 'trash') renderTrash();
      else renderHome();
    } catch (err) {
      M.root.innerHTML = head('Journal', 'Something went wrong on this screen. Your entries are safe.') + '<p class="pj-quiet">' + esc(err && err.message || err) + '</p><a class="pj-btn" href="' + href('') + '">Back to the journal</a>';
      if (window.console) console.error(err);
    }
    // A recording keeps going while you look at other journal screens: always say so, with the way back.
    if (Rec && !(v === 'new' && parts[1] === 'sound') && v !== '' && !M.root.querySelector('.pj-recnow')) M.root.insertAdjacentHTML('afterbegin', '<a class="pj-recnow" href="' + href('new/sound') + '">Recording now. Open the recorder</a>');
    statusEl = document.getElementById('pj-status');
    var h = M.root.querySelector('h1');
    if (h) document.title = h.textContent + ' | X100VI Pocket';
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
    return Promise.all([load(), loadData()]).then(function () { render(); return api; }, function (err) {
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
  var api = {
    version: VERSION,
    mount: mount,
    unmount: unmount,
    recording: function () { return !!Rec; },
    flush: flush,
    files: ['pocket-journal.js', 'pocket-journal.css', 'prompts.json'].map(abs),
    // For tests and the owner: counts without opening a screen.
    stats: function () { return load().then(function () { var l = live(); return { entries: l.length, photos: l.filter(function (e) { return e.kind === 'photo'; }).length, sounds: l.filter(function (e) { return e.kind === 'sound'; }).length, words: l.filter(function (e) { return e.kind === 'words'; }).length, projects: S.projects.filter(function (p) { return !p.deletedAt; }).length, unexported: unexported().length }; }); }
  };
  window.PocketJournal = api;
})();
