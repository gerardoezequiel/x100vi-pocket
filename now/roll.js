/* The roll: what you did and what you kept, as a contact sheet of 36 frames. A view of three logs that exist already; it copies nothing.
   PocketRoll.frames()          Promise: every frame, oldest first: {id, at, kind, ...}
   PocketRoll.strip(el)         Today: the last frames of the roll in the camera. Returns {destroy}
   PocketRoll.mount(el, opts)   the contact sheet. opts {roll, back, deed(id) -> {title, href}, days}. Returns {destroy}
   PocketRoll.place(n)          pure: n frames -> {roll, on, rolls}
   One frame is one thing done: a photo, sound or line in the Journal (PocketJournal.frames, when it exists); an invitation; a mission, drill, bingo
   square, walk, lesson or story (PocketProgress.journey, or xp:ticks when that is empty).
   Storage: localStorage now:keep ({roll: frame id}, the one you circled) now:developed (the last roll shown for the first
   time when full) and now:count (so the strip takes its place at once). Reads now:done, xp:ticks.
   Direction: EXPERIENCE.md 5. Styles: now/roll.css. */
(function (root) {
  'use strict';
  var N = 36, HOUR = { dawn: 1, day: 1, golden: 1, blue: 1, night: 1 }, WORD = { look: 'Look', listen: 'Listen', lose: 'Lost', make: 'Make' };
  var DEED = { ch: '', st: '', ls: 'Learn', dr: 'Eye', bingo: 'Bingo', dv: 'Walk', story: 'Story', qs: 'Quest' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function read(k) { try { return JSON.parse(root.localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } }
  function place(n) { var rolls = Math.max(1, Math.ceil(n / N)); return { rolls: rolls, roll: rolls, on: n ? n - (rolls - 1) * N : 0 }; }

  // ---------------------------------------------------------------- the frames
  function deeds() {
    var P = root.PocketProgress, fromTicks = function () { // an older phone, or IndexedDB off: the ticks have no dates
      var t = read('xp:ticks') || {}, out = [];
      Object.keys(DEED).forEach(function (k) { Object.keys(t[k] || {}).forEach(function (id) { if (t[k][id]) out.push({ id: k + ':' + id, at: 0 }); }); });
      return out;
    };
    return (P && P.journey ? P.journey().catch(function () { return []; }) : Promise.resolve([])).then(function (all) { return all.length ? all : fromTicks(); })
      .then(function (all) { return all.filter(function (d) { return DEED[d.id.split(':')[0]] != null; }).map(function (d) { return { id: d.id, at: d.at || 0, kind: d.id.split(':')[0] }; }); });
  }
  function answered() {
    var now = root.PocketNow, d = read('now:done') || {}, by = {};
    ((now && now.data && now.data.invitations) || []).forEach(function (x) { by[x.id] = x; });
    return Object.keys(d).map(function (k) {
      var id = k.slice(11), x = by[id], lt = x && HOUR[x.light[0]] && x.light.length === 1 ? x.light[0] : now ? now.light(d[k]) : 'day';
      return { id: 'iv:' + k, at: d[k], kind: 'iv', hour: lt, word: x ? WORD[x.sense] : 'Walk', title: x ? x.line : 'An invitation', href: '#/invite/' + id };
    });
  }
  function kept() {
    var J = root.PocketJournal; if (!J || !J.frames) return Promise.resolve([]);
    return J.frames().then(function (all) { return all.map(function (e) { return { id: 'pj:' + e.id, at: e.at, kind: e.kind, thumb: e.thumb, peaks: e.peaks, text: e.text, title: { photo: 'Photo', sound: 'Sound', words: 'Words' }[e.kind] + (e.text ? ': ' + e.text : ''), href: '#/journal/e/' + e.id }; }); }, function () { return []; });
  }
  function frames() {
    return Promise.all([deeds(), kept()]).then(function (r) {
      var all = r[0].concat(answered(), r[1]).sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : 1); });
      write('now:count', all.length); return all;
    });
  }

  // ---------------------------------------------------------------- one frame
  function ring(peaks) { // the sound, drawn round: its real loudness, 72 values
    var d = '', n = peaks.length, i;
    for (i = 0; i < n; i++) { var a = i / n * 2 * Math.PI, r1 = 9 + peaks[i] * 9; d += 'M' + (30 + 9 * Math.sin(a)).toFixed(1) + ' ' + (20 - 9 * Math.cos(a)).toFixed(1) + 'L' + (30 + r1 * Math.sin(a)).toFixed(1) + ' ' + (20 - r1 * Math.cos(a)).toFixed(1); }
    return '<svg viewBox="0 0 60 40" aria-hidden="true"><circle cx="30" cy="20" r="8"/><path d="' + d + '"/></svg>';
  }
  function picture(f) {
    if (f.kind === 'photo') return f.thumb ? '<canvas width="165" height="111" aria-hidden="true"></canvas>' : '<i>Photo</i>';
    if (f.kind === 'sound') return f.peaks && f.peaks.length ? ring(f.peaks) : '<i>Sound</i>';
    if (f.kind === 'words') return '<i class="w-roll-say">' + esc(f.text || 'Words') + '</i>';
    if (f.kind === 'ch' || f.kind === 'st') return '<i class="w-roll-num">' + esc(f.id.split(':')[1]) + (f.kind === 'st' ? '+' : '') + '</i>';
    return '<i>' + esc(f.word || DEED[f.kind]) + '</i>';
  }
  function tone(f) { return f.kind === 'iv' ? f.hour : f.kind === 'ch' || f.kind === 'st' ? 'ink' : f.kind === 'words' ? 'paper' : f.kind === 'photo' || f.kind === 'sound' ? 'dark' : 'grey'; }
  var MARK = '<svg viewBox="0 0 60 40" aria-hidden="true"><path stroke-width="2" d="M18 13H42M18 20H42M18 27H33"/></svg>'; // a sentence with no word short enough for the frame
  function whole(el, list) { // new look: only the words that fit, never a part of one; the frame's label says it all
    if (root.document.documentElement.getAttribute('data-look') !== 'v2') return;
    list.forEach(function (f) {
      var b = f.kind === 'words' && el.querySelector('[data-f="' + f.id.replace(/"/g, '') + '"] b'); if (!b) return;
      b.innerHTML = picture(f); var i = b.firstChild, w = (f.text || 'Words').trim().split(/\s+/), k = Math.min(w.length, 12);
      for (; k > 0; k--) { i.textContent = w.slice(0, k).join(' '); if (i.scrollWidth <= i.clientWidth && i.offsetHeight <= b.clientHeight) { if (k > 1 || w.length === 1 || w[0].replace(/[^\p{L}\p{N}]/gu, '').length > 3) return; break; } } // The or A alone tells nothing
      b.innerHTML = MARK;
    });
  }
  function paint(el, list) {
    whole(el, list); if (root.document.fonts) root.document.fonts.ready.then(function () { whole(el, list); }); // again when the letters have arrived
    list.forEach(function (f) {
      var c = f.thumb && el.querySelector('[data-f="' + f.id.replace(/"/g, '') + '"] canvas'); if (!c || !root.createImageBitmap) return;
      root.createImageBitmap(f.thumb instanceof root.Blob ? f.thumb : new root.Blob([f.thumb])).then(function (b) {
        var s = Math.max(c.width / b.width, c.height / b.height), w = b.width * s, h = b.height * s;
        c.getContext('2d').drawImage(b, (c.width - w) / 2, (c.height - h) / 2, w, h); if (b.close) b.close();
      }).catch(function () { /* the frame stays dark */ });
    });
  }

  // ---------------------------------------------------------------- Today: the strip
  function strip(el) {
    var alive = true, n0 = read('now:count') || 0;
    if (n0) el.innerHTML = '<div class="w-roll-hold"></div>'; // takes its place at once: nothing below moves when the frames arrive
    frames().then(function (all) {
      if (!alive || !el.isConnected) return; if (!all.length) { el.innerHTML = ''; return; }
      var p = place(all.length), mine = all.slice((p.roll - 1) * N), from = Math.max(0, mine.length - (p.on === N ? 6 : 5)), show = mine.slice(from), cells = '', i;
      for (i = 0; i < 6; i++) { var f = show[i]; cells += '<span class="w-roll-f' + (f ? '' : ' w-roll-none') + '"' + (f ? ' data-f="' + esc(f.id) + '" data-t="' + tone(f) + '"' : '') + '><b>' + (f ? picture(f) : '') + '</b><em>' + (from + i + 1) + '</em></span>'; }
      el.innerHTML = '<a class="w-roll-strip" href="#/roll" aria-label="Roll ' + p.roll + ', ' + p.on + ' of 36 frames. Open the contact sheet"><span class="w-roll-film">' + cells + '</span></a>';
      paint(el, show);
    }).catch(function () { if (alive) el.innerHTML = ''; });
    return { destroy: function () { alive = false; } };
  }

  // ---------------------------------------------------------------- the contact sheet
  var LOOP = '<svg class="w-roll-loop" viewBox="0 0 60 40" preserveAspectRatio="none" aria-hidden="true"><path d="M33 3C14 1 3 9 3 20c0 12 13 18 28 17 16-1 27-8 26-19C56 7 42 2 24 5"/></svg>'; // grease pencil, one stroke
  function mount(el, o) {
    var alive = true, circling = false;
    function draw(all, first) {
      var p = place(all.length), r = Math.min(p.rolls, Math.max(1, Number(o.roll) || p.roll)), mine = all.slice((r - 1) * N, r * N), kept = read('now:keep') || {}, ids = Object.keys(kept).map(function (k) { return kept[k]; }), keep = mine.some(function (f) { return ids.indexOf(f.id) >= 0; }), days = {}, rows = '', i;
      all.forEach(function (f) { if (f.at) days[new Date(f.at).toDateString()] = 1; });
      var out = Object.keys(days).length, sub = mine.length + ' of 36' + (out ? '. ' + out + (out === 1 ? ' day' : ' days') : '');
      var fresh = first && mine.length === N && (read('now:developed') || 0) < r; if (fresh) write('now:developed', r);
      for (i = 0; i < N; i++) {
        var f = mine[i], d = f && !f.href && o.deed ? o.deed(f.id) || {} : f || {}, t = f ? (d.kind ? d.kind + ': ' : '') + (d.title || f.title || '') : '';
        if (i % 6 === 0) rows += (i ? '</div>' : '') + '<div class="w-roll-film">';
        rows += f ? '<a class="w-roll-f" data-f="' + esc(f.id) + '" data-t="' + tone(f) + '" href="' + esc(d.href || '#/today') + '" aria-label="' + (i + 1) + ', ' + esc(t) + (ids.indexOf(f.id) >= 0 ? ', your keeper' : '') + '"><b>' + picture(f) + '</b>' + (ids.indexOf(f.id) >= 0 ? LOOP : '') + '<em>' + (i + 1) + '</em></a>'
          : '<span class="w-roll-f w-roll-none" aria-hidden="true"><b></b><em>' + (i + 1) + '</em></span>';
      }
      el.innerHTML = o.back + '<h1>Roll ' + r + '</h1>' + (mine.length ? '<p class="w-roll-sub">' + sub + '</p>' : '') + '<div class="w-roll-sheet' + (circling ? ' w-roll-pick' : '') + (fresh ? ' w-roll-develop' : '') + '">' + rows + '</div></div>' +
        (mine.length ? '<button type="button" class="full" id="w-roll-circle" aria-pressed="' + circling + '">' + (circling ? 'Tap the frame to print' : keep ? 'Circle another' : 'Circle the one to print') + '</button>'
          : '<a class="btn primary full" href="#/today">Take the first frame</a>') +
        (p.rolls > 1 ? '<div class="row mt">' + (r > 1 ? '<a class="btn" href="#/roll/' + (r - 1) + '">Roll ' + (r - 1) + '</a>' : '') + (r < p.rolls ? '<a class="btn" href="#/roll/' + (r + 1) + '">Roll ' + (r + 1) + '</a>' : '') + '</div>' : '');
      paint(el, mine);
      var b = el.querySelector('#w-roll-circle');
      if (b) b.addEventListener('click', function () { circling = !circling; draw(all); el.querySelector('#w-roll-circle').focus({ preventScroll: true }); });
      el.querySelector('.w-roll-sheet').addEventListener('click', function (e) {
        var a = e.target.closest('a.w-roll-f'); if (!circling || !a) return; e.preventDefault();
        var k = read('now:keep') || {}, id = a.getAttribute('data-f'); var was = Object.keys(k).filter(function (x) { return k[x] === id; });
        mine.forEach(function (f) { Object.keys(k).forEach(function (x) { if (k[x] === f.id) delete k[x]; }); }); // one circle on each sheet
        if (!was.length) k[r] = id; write('now:keep', k); circling = false; draw(all); el.querySelector('#w-roll-circle').focus({ preventScroll: true });
      });
    }
    el.innerHTML = o.back + '<h1>Roll</h1>';
    frames().then(function (all) { if (alive && el.isConnected) { draw(all, true); if (o.ready) o.ready(); } }).catch(function () { if (alive) el.innerHTML = o.back + '<h1>Roll</h1><p>The roll could not be read. What you did is safe.</p>'; });
    return { destroy: function () { alive = false; } };
  }
  root.PocketRoll = { ok: true, frames: frames, strip: strip, mount: mount, place: place, ring: ring };
})(typeof window === 'undefined' ? globalThis : window);
