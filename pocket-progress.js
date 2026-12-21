/* X100VI Pocket: progress is kept twice.
   localStorage is the instant copy that every part of the app reads and writes. IndexedDB 'pocket-progress' is the lasting record:
   store 'state' holds each saved value, store 'journey' one dated line for each lesson, mission, drill, bingo square, walk or story done.
   At start-up, anything missing from localStorage is put back from IndexedDB. This file never deletes anything from localStorage.
   The Journal keeps its own database ('pocket-journal'); its unfinished words (pj-...) are left to it. */
(function () {
  'use strict';
  var NAME = 'pocket-progress', TICKS = 'xp:ticks', STORIES = 'pocket-stories-seen', SKIP = /^pj-/;
  var ls = null, db = null, opening = null, synced = false, queue = {}, timer = null, info = { restored: 0, first: false, ok: false };
  try { ls = window.localStorage; ls.getItem('x'); } catch (e) { ls = null; }
  var rawSet = ls && Storage.prototype.setItem, rawRemove = ls && Storage.prototype.removeItem;
  var atLoad = {};
  if (ls) for (var i = 0; i < ls.length; i++) atLoad[ls.key(i)] = true;

  function parse(s) { try { return JSON.parse(s); } catch (e) { return undefined; } }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  // Both copies have something: keep all of it, the newer value where they disagree.
  function merge(older, newer) {
    if (!plain(older) || !plain(newer)) return newer === undefined ? older : newer;
    var out = {}, k;
    for (k in older) out[k] = older[k];
    for (k in newer) out[k] = k in older ? merge(older[k], newer[k]) : newer[k];
    return out;
  }
  function open() {
    if (db) return Promise.resolve(db);
    if (opening) return opening;
    opening = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no IndexedDB')); return; }
      var r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains('state')) r.result.createObjectStore('state', { keyPath: 'k' });
        if (!r.result.objectStoreNames.contains('journey')) r.result.createObjectStore('journey', { keyPath: 'id' });
      };
      r.onsuccess = function () {
        db = r.result; opening = null;
        db.onversionchange = function () { db.close(); db = null; };
        db.onclose = function () { db = null; };
        res(db);
      };
      r.onerror = function () { opening = null; rej(r.error); };
    });
    return opening;
  }
  // One transaction; if the phone closed the connection in the background, open it again once.
  function tx(mode, work, again) {
    return open().then(function (d) {
      return new Promise(function (res, rej) {
        var t;
        try { t = d.transaction(['state', 'journey'], mode); } catch (e) { db = null; if (again) rej(e); else tx(mode, work, true).then(res, rej); return; }
        var out = {};
        t.oncomplete = function () { res(out); };
        t.onerror = t.onabort = function () { rej(t.error); };
        work(t.objectStore('state'), t.objectStore('journey'), out);
      });
    });
  }
  // What was done, from a saved value: { 'ls:lf-zone': true, 'ch:4': true, 'story:zone': true }
  function deeds(key, value) {
    var v = parse(value), out = {}, a, b;
    if (!plain(v)) return out;
    if (key === TICKS) { for (a in v) if (plain(v[a])) for (b in v[a]) if (v[a][b]) out[a + ':' + b] = true; }
    if (key === STORIES) { for (a in v) if (v[a]) out['story:' + a] = true; }
    return out;
  }
  function write(rows) {
    var keys = Object.keys(rows);
    if (!keys.length) return Promise.resolve();
    return tx('readwrite', function (state, journey) {
      keys.forEach(function (k) {
        var r = rows[k];
        if (r.v === null) { state.delete(k); return; }
        state.put({ k: k, v: r.v, at: r.at });
        if (k !== TICKS && k !== STORIES) return;
        var before = deeds(k, r.old), now = deeds(k, r.v), id;
        for (id in now) if (!before[id]) journey.put({ id: id, at: r.at });
        for (id in before) if (!now[id]) journey.delete(id); // undone: it did not happen
      });
    });
  }
  function flush() {
    clearTimeout(timer); timer = null;
    if (!synced) return ready;
    var rows = queue; queue = {};
    return write(rows).catch(function () { for (var k in rows) { if (queue[k]) queue[k].old = rows[k].old; else queue[k] = rows[k]; } }); // kept for the next save; localStorage has it too
  }
  function note(k, v, old) {
    if (SKIP.test(k)) return;
    queue[k] = { v: v, old: queue[k] ? queue[k].old : old, at: Date.now() };
    if (synced && !timer) timer = setTimeout(flush, 60);
  }
  if (ls) {
    Storage.prototype.setItem = function (k, v) {
      var mine = this === ls, old = mine ? this.getItem(k) : null;
      rawSet.apply(this, arguments);
      if (mine && old !== String(v)) note(String(k), String(v), old);
    };
    Storage.prototype.removeItem = function (k) {
      var old = this === ls ? this.getItem(k) : null;
      rawRemove.apply(this, arguments);
      if (this === ls && old !== null) note(String(k), null, old);
    };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    window.addEventListener('pagehide', flush);
  }

  // Start-up: bring the two copies together, then the app starts.
  function sync() {
    return tx('readonly', function (state, journey, out) {
      state.getAll().onsuccess = function (e) { out.rows = e.target.result; };
      journey.count().onsuccess = function (e) { out.deeds = e.target.result; };
    }).then(function (got) {
      var have = {}, rows = {}, i, k, v;
      info.first = !got.rows.length;
      got.rows.forEach(function (r) {
        have[r.k] = r.v;
        if (atLoad[r.k]) return;                       // localStorage kept it: that copy is the newest
        v = ls.getItem(r.k);
        if (v === null) { rawSet.call(ls, r.k, r.v); info.restored++; }
        else if (v !== r.v) {                            // written before this check was over: join the two
          var a = parse(r.v), b = parse(v);
          if (plain(a) && plain(b)) { rawSet.call(ls, r.k, JSON.stringify(merge(a, b))); info.restored++; }
        }
      });
      for (i = 0; i < ls.length; i++) {
        k = ls.key(i); v = ls.getItem(k);
        if (!SKIP.test(k) && have[k] !== v) rows[k] = { v: v, old: k in have ? have[k] : null, at: info.first ? 0 : Date.now() }; // at 0: done before dates were kept
      }
      queue = {}; synced = true; info.ok = true;
      return write(rows);
    });
  }
  var ready = ls ? sync().catch(function () { synced = !!db; }) : Promise.resolve();
  var started = Promise.race([ready, new Promise(function (res) { setTimeout(res, 1500); })]); // never keep the reader waiting

  window.PocketProgress = {
    ready: started,
    synced: ready,
    flush: flush,
    info: info,
    journey: function () {
      return flush().then(function () { return tx('readonly', function (state, journey, out) { journey.getAll().onsuccess = function (e) { out.all = e.target.result; }; }); })
        .then(function (o) { return o.all.sort(function (a, b) { return b.at - a.at; }); });
    }
  };
})();
