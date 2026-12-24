/* Altair, make studio: the screen. Seven things to make from what the Journal kept, drawn by draw.js, filmed by film.js.
 * It reads the Journal and never writes to it. Nothing leaves the phone except through the share sheet, after a tap.
 *   PocketStudio.mount(el, { path, base, back, sun }) -> { ready, destroy }
 * #/make: the wall. #/make/photo: one piece with its controls. #/make/2026-12-23 (or /today), and /2026-12-23/reel: the piece of that day, finished. The first goes back to the Journal, the second to the wall.
 * Its own keys in localStorage: ps-edit (choices), ps-ok (photos and sounds already answered for, in one piece only: small on a contact sheet is not full size). */
(function () {
  'use strict';
  var HERE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  var SIZE = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '3:2': [1620, 1080], A3: [1240, 1754] };
  var PIECES = {
    poster: { name: 'Poster', f: ['4:5', '9:16', '1:1', '3:2', 'A3'], rule: 'A photo stays whole.', need: 'photo' },
    photo: { name: 'Post', f: ['4:5', '1:1', '9:16', '3:2', 'A3'], rule: 'A photo hangs the right way up.', need: 'photo' },
    sheet: { name: 'Contact sheet', f: ['4:5', '9:16', '1:1', '3:2', 'A3'], rule: 'Show only the best.', need: 'photo' },
    walk: { name: 'The walk', f: ['4:5', '1:1', '9:16', 'A3'], rule: 'Start at the beginning.', need: 'two' },
    film: { name: 'Reel', f: ['9:16', '4:5', '1:1'], rule: 'A film needs pictures.', need: 'photo' },
    colours: { name: 'Colours', f: ['4:5', '9:16', '1:1', '3:2', 'A3'], rule: 'Colours only, no picture.', need: 'photo' },
    sound: { name: 'Sound', f: ['1:1', '4:5', '9:16', '3:2', 'A3'], rule: 'A sound cannot be seen.', need: 'sound' }
  };
  var ORDER = ['poster', 'film', 'sheet', 'walk', 'colours', 'sound', 'photo'], PAPERS = [['hour', 'Colour of the hour'], ['photo', 'Colour of the photo'], ['white', 'White'], ['black', 'Black']], NO_PAPER = { sheet: 1 };
  // The finished piece of a day: in this order, only with enough photos for it. GOOD: how many the app takes by itself; more can be tapped in.
  var READY = ['photo', 'poster', 'film', 'sheet', 'walk', 'colours', 'sound'], ENOUGH = { film: 2, sheet: 3, colours: 2 }, GOOD = { film: 9, walk: 9, colours: 6 }, ALIAS = { post: 'photo', reel: 'film' }, MEASURED = 80;
  var MAX = { photo: 1, poster: 1, sheet: 60, walk: 18, film: 14, colours: 8, sound: 1 };
  var M = null, D, F, C, loads = {}, TICK = 0;   // TICK never restarts: a job started in one screen can never pass for a job of the next

  function begin() { return (M.run = ++TICK); }
  function gone(run) { return !M || M.run !== run; }
  function halted() { return new DOMException('', 'AbortError'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function $(s, r) { return (r || M.el).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || M.el).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '{}') || {}; localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or private: it lasts until the app closes */ } return {}; }
  function script(n) { return loads[n] || (loads[n] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = HERE + n; s.onload = res; s.onerror = function () { delete loads[n]; s.remove(); rej(new Error(n)); }; document.head.appendChild(s); })); }
  function sheetCss() { return loads.css || (loads.css = new Promise(function (res) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = HERE + 'studio.css'; l.onload = l.onerror = res; document.head.appendChild(l); })); }
  function fonts() { return document.fonts && document.fonts.load ? Promise.race([new Promise(function (r) { setTimeout(r, 2500); }), Promise.all(['big', 'text', 'num'].map(function (k) { var f = D.look()[k]; return document.fonts.load(f[0] + ' 40px ' + f[1].split(',')[0]); }))]).catch(function () {}) : Promise.resolve(); }

  // ------------------------------------------------------------------ the Journal, to read only
  // Opening must never create the database: the Journal would then find it without its stores.
  function db() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { res(null); return; } var r = indexedDB.open('pocket-journal'), fresh = false;
      r.onupgradeneeded = function () { fresh = true; r.transaction.abort(); };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); }; res(r.result); };
      r.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); if (fresh) res(null); else rej(r.error); };
      r.onblocked = function () { rej(new Error('busy')); };
    });
  }
  function read(name, key) {
    return db().then(function (d) {
      if (!d) return key == null ? [] : null;
      return new Promise(function (res, rej) { var t = d.transaction([name], 'readonly'), r = key == null ? t.objectStore(name).getAll() : t.objectStore(name).get(key); r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }).then(function (v) { d.close(); return v; }, function (e) { d.close(); throw e; });
    });
  }
  function hourOf(e) {
    var s = M.o.sun || window.PocketSun, p = e.place; if (!s || !p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
    var t = s.day(e.at, p.lat, p.lon), m = e.at; if (t.sunrise == null || t.sunset == null) return null;
    if (m < t.blueStart || m >= t.blueEnd) return 'night'; if (m < t.sunrise) return 'dawn'; if (m < t.goldenEnd || (m >= t.goldenStart && m < t.sunset)) return 'golden'; return m < t.sunset ? 'day' : 'blue';
  }
  // A picture no larger than it will be drawn. The full ones are let go as soon as they are used: a phone has little memory.
  function picture(id, long) {
    return read('media', id + (long ? ':main' : ':thumb')).then(function (m) { return m || read('media', id + ':main'); }).then(function (m) {
      if (!m || !m.buf) return null; return createImageBitmap(new Blob([m.buf], { type: m.mime || 'image/jpeg' })).then(function (b) {
        var k = Math.min(1, (long || 900) / Math.max(b.width, b.height)); if (k > 0.8) return b;
        var c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
      });
    }).catch(function () { return null; });
  }
  function thumb(e) { return M.th[e.id] || (M.th[e.id] = picture(e.id)); }
  function heard(e) {
    if (!M.snd[e.id]) M.snd[e.id] = read('media', e.id + ':main').then(function (m) {
      if (!m || !m.buf) throw new Error('no sound'); var C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ac = new C(1, 1, 48000);
      return new Promise(function (res, rej) { var p = ac.decodeAudioData(m.buf.slice(0), res, rej); if (p && p.then) p.then(res, rej); });
    }).then(function (b) { return { buf: b, snd: D.listen(b.getChannelData(0), b.sampleRate) }; }).catch(function () { var m = e.media || {}; return { buf: null, snd: D.fromPeaks(m.peaks, m.dur) }; });
    return M.snd[e.id];
  }

  // ------------------------------------------------------------------ what there is
  function today() { var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function dayName(k) { var p = k.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12); return k === today() ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''); }
  function dated(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }   // on paper a day has its date: tomorrow it is no longer today
  // Only what was made on this phone, as in the Journal's isMine: the other person posts their own.
  function mine(e) { var m = M.me; return !e.author || !!(m && (e.author === m.id || (m.also || []).indexOf(e.author) >= 0)); }
  function live() { return M.J.filter(function (e) { return e && !e.deletedAt && !e.onlyMe && mine(e) && (e.kind === 'photo' || e.kind === 'sound' || ((e.kind === 'words' || e.kind === 'note') && (e.text || e.title))); }).sort(function (a, b) { return a.at - b.at || (a.createdAt || 0) - (b.createdAt || 0); }); }
  function scopes() { var d = {}; live().forEach(function (e) { d[e.day] = 1; }); var k = Object.keys(d).sort().reverse(); return (k.length > 1 ? [['all', 'Everything']] : []).concat(k.slice(0, 21).map(function (x) { return [x, dayName(x)]; })); }
  function inScope() { return live().filter(function (e) { return M.scope === 'all' || e.day === M.scope; }); }
  function can(p) { var l = inScope(), ph = l.filter(function (e) { return e.kind === 'photo'; }).length, n = PIECES[p].need; return n === 'photo' ? ph > 0 : n === 'two' ? ph > 1 : l.some(function (e) { return e.kind === 'sound'; }); }

  // ------------------------------------------------------------------ choices, one set for each day and piece
  function edit(p) { var k = M.scope + '/' + p; return M.ed[k] || (M.ed[k] = Object.assign({}, store('ps-edit')[k])); }
  function keep(p, given) { settle(p, given); var a = store('ps-edit'), k = M.scope + '/' + p; a[k] = M.ed[k]; var ks = Object.keys(a); if (ks.length > 120) delete a[ks[0]]; store('ps-edit', a); }
  function eligible(p) { return inScope().filter(function (e) { return e.kind === 'photo' || (e.kind === 'sound' && (p === 'sheet' || p === 'walk')) || (e.kind !== 'sound' && (p === 'sheet' || p === 'walk')); }); }
  // Spread over the day when there is more than a piece can hold, never only its first hour.
  function spread(l, n) { if (l.length <= n) return l; return Array.from({ length: n }, function (_, i) { return l[Math.round(i * (l.length - 1) / Math.max(1, n - 1))]; }); }
  // What the app can know about a photo before it chooses: numbers from the small copy, and what the person did with it.
  function prepare() {
    var me = M, l = inScope().filter(function (e) { return e.kind === 'photo' && !M.look[e.id]; }); if (l.length < 2 || l.length > MEASURED) return Promise.resolve();
    var k = document.createElement('canvas'); k.width = 36; k.height = 32; var c = k.getContext('2d', { willReadFrequently: true });
    return l.reduce(function (q, e) { return q.then(function () { return M === me ? thumb(e) : null; }).then(function (im) { if (!im || M !== me) return; c.drawImage(im, 0, 0, 36, 32); M.look[e.id] = C.measure(c.getImageData(0, 0, 36, 32).data, 36, 32); }); }, Promise.resolve()).then(function () { k.width = 0; });
  }
  function known(e) {
    var m = e.media || {}, circles = edit('sheet').circles || {};
    return { id: e.id, at: e.at, ratio: m.w && m.h ? m.w / m.h : 0, look: M.look[e.id], circled: !!circles[e.id], said: !!(e.text || e.title), heard: M.J.some(function (x) { return x.kind === 'sound' && !x.deletedAt && x.about === e.id; }), asked: !!(e.invitation || e.mission) };
  }
  function picked(p, l, n) {
    if (p === 'sheet') return spread(l, n);
    n = Math.min(n, GOOD[p]); var snd = spread(l.filter(function (e) { return e.kind === 'sound'; }), Math.floor(n / 3)), ph = C.choose(l.filter(function (e) { return e.kind === 'photo'; }).map(known), n - snd.length).map(function (x) { return x.id; });
    return l.filter(function (e) { return snd.indexOf(e) >= 0 || ph.indexOf(e.id) >= 0; });
  }
  function single(p) { return p === 'photo' || p === 'poster'; }
  function wordy(e) { return e.kind !== 'photo' && e.kind !== 'sound'; }
  function chosen(p) {
    var ed = edit(p), l = eligible(p), one = single(p) || p === 'sound', on;
    if (one) { on = l.filter(function (e) { return e.id === ed.pick; }); if (on.length || !l.length || p === 'sound') return on.length ? on : l.slice(-1); var best = C.one(l.map(known)).id; return l.filter(function (e) { return e.id === best; }); }
    if (ed.on) { on = l.filter(function (e) { return ed.on.indexOf(e.id) >= 0; }); if (on.some(function (e) { return e.kind === 'photo'; })) return on.slice(0, MAX[p]); }
    // Words are private until they are tapped in: they may name someone, and they may be on a part nobody turned to.
    var w = l.filter(function (e) { return wordy(e) && (ed.words || {})[e.id]; }).slice(0, MAX[p] - 1), r = picked(p, l.filter(function (e) { return !wordy(e); }), MAX[p] - w.length); return l.filter(function (e) { return w.indexOf(e) >= 0 || r.indexOf(e) >= 0; });
  }
  function soundOf(p) { if (p !== 'sound' && p !== 'film') return null; var ed = edit(p), l = inScope().filter(function (e) { return e.kind === 'sound'; }); if (p === 'film' && ed.snd === 'none') return null; return l.filter(function (e) { return e.id === ed.snd; })[0] || (p === 'film' ? C.sound(l, chosen(p)) : l.slice(-1)[0]) || null; }
  function formatOf(p) { var f = edit(p).f; return PIECES[p].f.indexOf(f) >= 0 ? f : p === 'sheet' ? fullest() : fresh() && (edit(p).auto || unmade(p)) && lying(p) || PIECES[p].f[0]; }
  // A photograph that lies down leaves two thirds of an upright paper empty. In a new piece the paper follows the photograph, until somebody chooses a size.
  function lying(p) {
    if (p !== 'photo' && p !== 'walk') return '';
    var l = chosen(p).filter(function (e) { return e.kind === 'photo' && e.media && e.media.w && e.media.h; }), n = l.filter(function (e) { return e.media.w / e.media.h > 1.1; }).length;
    return n * 2 <= l.length ? '' : p === 'photo' ? '3:2' : '1:1';
  }
  // Nothing changed in it and nothing of it shared: a piece somebody made keeps the size it was made in.
  function unmade(p) { var ok = store('ps-ok'); return !store('ps-edit')[M.scope + '/' + p] && !inScope().some(function (e) { return ok[p + '/' + e.id]; }); }
  // The first change, or the first sharing, fixes the size on the screen. Only a Post goes on following the photograph that is tapped, until it is shared.
  function settle(p, given) {
    var ed = edit(p); if (!fresh() || ed.f || (p !== 'photo' && p !== 'walk')) return;
    if (p === 'photo' && !given) { if (unmade(p)) ed.auto = 1; } else ed.f = M.paper && M.paper[0] === p ? M.paper[1] : formatOf(p);
  }
  // A contact sheet starts in the shape its frames fill best.
  function fullest() { var n = chosen('sheet').length; return ['4:5', '1:1', '3:2'].reduce(function (a, f) { return D.covers(n, SIZE[f][0], SIZE[f][1]) > D.covers(n, SIZE[a][0], SIZE[a][1]) + 0.05 ? f : a; }); }
  // The wall in columns that end near each other: every way to share out the tiles is tried, the first tile stays first.
  function columns(ps, tall, n) {
    var best = null, high = ps.map(tall), all = Math.pow(n, Math.max(0, ps.length - 1));
    for (var k = 0; k < all; k++) { var cols = [], h = [], r = k, i; for (i = 0; i < n; i++) { cols.push([]); h.push(0); } ps.forEach(function (p, j) { var c = j ? r % n : 0; if (j) r = Math.floor(r / n); cols[c].push(p); h[c] += high[j]; }); var gap = Math.max.apply(null, h) - Math.min.apply(null, h); if (!best || gap < best.gap - 0.02) best = { gap: gap, cols: cols }; }
    return best.cols.filter(function (c) { return c.length; });
  }

  // The poster names the town, never the street, and only when the photo was kept there. The date and the town can be tapped away.
  var TOWNS = [['Essaouira', 31.512, -9.766, 25], ['Marrakesh', 31.629, -7.99, 25], ['Toubkal', 31.1, -7.92, 25], ['London', 51.507, -0.128, 30]];
  function townOf(e) { var p = e.place; if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return ''; var t = TOWNS.filter(function (t) { return Math.hypot(p.lat - t[1], (p.lon - t[2]) * Math.cos(t[1] * Math.PI / 180)) * 111.2 <= t[3]; })[0]; return t ? t[0] : ''; }
  // The plan of a town, the same for everybody. It holds nothing of where the photo was taken.
  var plates = null;
  function plateOf(town) { if (!town) return Promise.resolve(null); if (!plates) plates = fetch(HERE + 'plates.json', { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('plates.json ' + r.status); return r.json(); }).catch(function (e) { plates = null; if (window.console) console.warn(e); return {}; }); return plates.then(function (p) { return p[town] || null; }); }
  function skyOf(e) {
    var s = M.o.sun || window.PocketSun, p = e.place; if (!s || !p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
    var d = e.day.split('-'), a = new Date(+d[0], +d[1] - 1, +d[2]).getTime(), len = new Date(+d[0], +d[1] - 1, +d[2] + 1).getTime() - a, part = function (x) { return Math.min(1, Math.max(0, (x.at - a) / len)); };
    var la = Math.round(p.lat * 10) / 10, lo = Math.round(p.lon * 10) / 10;                   // to about 10 km: the drawing holds no position
    return { alt: Array.from({ length: 97 }, function (_, i) { return s.pos(a + len * i / 96, la, lo).alt; }), at: inScope().filter(function (x) { return x.day === e.day && !wordy(x); }).map(part), me: part(e) };
  }

  // Everything a piece needs, at the size it will be drawn. long: null = the small copies.
  // What leaves the phone holds every photograph that was chosen, or the person is told which one is missing.
  function moment(e) { return new Date(e.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }); }
  function small(low) { return !low.length ? '' : low.length > 2 ? 'Only small copies of ' + low.length + ' photos could be read.' : low.length > 1 ? 'Only small copies of the photos from ' + low.join(' and ') + ' could be read.' : 'Only a small copy of the photo from ' + low[0] + ' could be read.'; }
  // The lost ones first. With both kinds the photographs are counted, not named, so that the note stays short.
  function note(none, low) {
    var l = low.length; if (!none.length) return small(low);
    return (none.length > 1 ? none.length + ' photos could not be read, so they are left out.' : (l ? '1 photo' : 'The photo from ' + none[0]) + ' could not be read, so it is left out.') + (!l ? '' : l > 1 ? ' Only small copies of ' + l + ' photos could be read.' : ' Only a small copy of 1 photo could be read.');
  }
  function unread(e, p) { var x = new Error('photo not read'); x.id = e.id; x.say = 'The photo from ' + moment(e) + ' could not be read.' + (single(p) ? ' Choose another.' : p === 'sheet' || !chosen(p).some(function (x) { return x.kind === 'photo' && x.id !== e.id; }) ? '' : ' Take it out.'); return x; }
  // A frame of the contact sheet is small and cannot be taken out: there the small copy will do, and a photograph that is lost is left out.
  function gather(p, long) {
    var ed = edit(p), list = chosen(p), s = soundOf(p), num = {}, me = M, here = function () { if (M !== me) throw halted(); }, scope = M.scope; inScope().forEach(function (e, i) { num[e.id] = i + 1; });
    if (p === 'sound' && !ed.broke) list = [];
    var items = [], low = [], none = [], lost, q = Promise.resolve();
    list.forEach(function (e) {
      var it = { id: e.id, no: num[e.id], at: e.at, hour: hourOf(e), kind: e.kind === 'photo' || e.kind === 'sound' ? e.kind : 'words', lat: e.place && typeof e.place.lat === 'number' ? e.place.lat : undefined }; items.push(it);
      if (e.kind === 'photo') q = q.then(function () { here(); return long ? picture(e.id, long).then(function (im) { if (im || p !== 'sheet') return im; return picture(e.id).then(function (sm) { if (sm) low.push(moment(e)); return sm; }); }) : thumb(e); }).then(function (im) { if (!im && p === 'sheet') { none.push(moment(e)); lost = e; } else if (long && !im) throw unread(e, p); it.im = im; });
      else if (e.kind === 'sound') q = q.then(function () { here(); return heard(e); }).then(function (h) { it.snd = h.snd; }); else it.text = e.text || e.title;
    });
    return q.then(function () {
      if (none.length) { items = items.filter(function (i) { return i.kind !== 'photo' || i.im; }); if (long && !items.some(function (i) { return i.im; })) throw none.length > 1 ? Object.assign(new Error('no photo read'), { say: 'None of the photos could be read.' }) : unread(lost, p); }
      here(); return s ? heard(s) : null; }).then(function (h) {
      here();
      var d = { items: items, line: (ed.line || '').trim(), seed: ed.seed || 0, broke: !!ed.broke, paper: ed.paper || 'hour', circles: ed.circles || {}, when: scope === 'all' ? '' : dated(scope) };
      if (p === 'sheet') { var top = document.documentElement; d.day = top.getAttribute('data-look') === 'v2' && top.getAttribute('data-theme') === 'day'; }   // the new look has a pale contact sheet by day
      if (p === 'poster' && list[0]) { d.sky = skyOf(list[0]); d.town = ed.town === 0 ? '' : townOf(list[0]); d.when = ed.date === 0 ? '' : dated(list[0].day); }
      if (p === 'poster') return plateOf(list[0] && ed.map !== 0 ? townOf(list[0]) : '').then(function (t) { here(); d.plate = t; return d; });
      d.small = note(none, low); if (h) { d.snd = h.snd; d.buf = h.buf; d.sndItem = { hour: hourOf(s) }; } return d;
    }).catch(function (e) { if (long) release({ items: items }); throw e; });
  }
  function free(b) { if (b && b.close) b.close(); else if (b) b.width = 0; }   // a phone holds the memory of a canvas until its size is nought
  function release(d) { d.items.forEach(function (i) { free(i.im); i.im = null; }); }
  function opt(p, f, extra) { return Object.assign({ print: f === 'A3' }, extra); }

  // ------------------------------------------------------------------ the first screen: six things, drawn from today
  function back(h, n) { return '<a class="back st-back" href="' + esc(h) + '">' + esc(n) + '</a>'; }
  // On a low screen the shapes would start cut under Share: then the piece goes to the top, where it stays, and the row is whole.
  function clear() { var s = $('.st-stage'), y = window.scrollY, to = $(fresh() ? '.st-line' : '.st-shapes').getBoundingClientRect().bottom <= $('.st-end').getBoundingClientRect().top ? y : Math.max(y, top()), first = fresh() && $('.st-said button');
    function top() { return Math.round(s.getBoundingClientRect().top + y - (parseFloat(getComputedStyle(s).top) || 0)); }
    if (!first) return to;
    var r = first.getBoundingClientRect(), end = $('.st-end').getBoundingClientRect().top + to - y;   // new look: the first sentence to choose stands whole above Share, or below it, never cut
    if (r.top >= end || r.bottom <= end) return to;
    var up = to + Math.ceil(r.bottom - end), most = $('.st-shapes').getBoundingClientRect().top + y - (parseFloat(getComputedStyle(s).top) || 0) - s.offsetHeight;   // the piece is pinned: the sizes may come up to its foot, not under it
    return up <= most ? up : Math.max(0, to - Math.ceil(end - r.top)); }
  // The zine has its own screen. Its tile is the sheet: eight pages, the folds, the cut in the middle, the cover at the lower right.
  function sheet() { return '<a href="#/zine/' + (M.scope === 'all' ? '' : M.scope + '/') + 'wall" class="st-tile st-sheet"><svg viewBox="0 0 297 210" aria-hidden="true"><path class="st-cover" d="M222.75 105H297V210H222.75Z"/><path d="M74.25 0V210M148.5 0V210M222.75 0V210M0 105H297"/><path class="st-cut" d="M74.25 105H222.75"/></svg><span>Zine</span></a>'; }
  function home() {
    var sc = scopes(), b = M.base, el = M.el;
    if (!sc.length) { el.innerHTML = '<div class="st">' + back('#/journal', 'Journal') + '<h1>Make something</h1><p>Keep one photo in the Journal and six things can be made from it.</p><p><a class="st-go" href="#/journal">Open the Journal</a></p></div>'; return Promise.resolve(); }
    if (!sc.some(function (s) { return s[0] === M.scope; })) M.scope = sc[sc[0][0] === 'all' && sc.length > 1 ? 1 : 0][0];
    var ps = ORDER.filter(can), done = M.scope === 'all' ? [] : ready(), to = function (p) { return b + '/' + (done.indexOf(p) >= 0 ? M.scope + '/' : '') + p; };   // a day's tile opens the finished piece
    el.innerHTML = '<div class="st">' + back('#/journal', 'Journal') + '<h1>Make something</h1>' + (sc.length > 1 ? '<div class="st-days" role="group" aria-label="From which day">' + sc.map(function (s) { return '<button type="button" data-day="' + s[0] + '" aria-pressed="' + (s[0] === M.scope) + '">' + esc(s[1]) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="st-wall">' + columns(ps.concat(photosIn() ? 'zine' : []), function (p) { var z = p === 'zine' ? [297, 210] : SIZE[formatOf(p)]; return z[1] / z[0] + 0.28; }, window.innerWidth >= 560 ? 3 : 2).map(function (c) { return '<div>' + c.map(function (p) { return p === 'zine' ? sheet() : '<a href="' + to(p) + '" class="st-tile" data-p="' + p + '"><canvas aria-hidden="true"></canvas><span>' + PIECES[p].name + '</span></a>'; }).join('') + '</div>'; }).join('') + '</div>' +
      (ps.length ? '' : '<p>That day has only words. Choose another day, or add a photo.</p>') + '</div>';
    $$('[data-day]').forEach(function (x) { x.addEventListener('click', function () { M.scope = x.dataset.day; M.memo.scope = M.scope; var at = $('.st-days').scrollLeft; home(); var n = $('.st-days'); if (n) n.scrollLeft = at; var a = $('[data-day="' + M.scope + '"]'); if (a) a.focus({ preventScroll: true }); }); });
    var run = begin(), q = prepare();
    ps.forEach(function (p) { var f = formatOf(p), z = SIZE[f], k = $('[data-p="' + p + '"] canvas'); k.width = 360; k.height = Math.round(360 * z[1] / z[0]); });
    ps.forEach(function (p) { q = q.then(function () { return gone(run) ? null : gather(p); }).then(function (d) { if (d && !gone(run)) show($('[data-p="' + p + '"] canvas'), p, d, 0, 1.1); }); });
    return q.catch(function (e) { if (!gone(run)) throw e; });
  }
  function show(k, p, d, page, t) { var z = SIZE[formatOf(p)], c = k.getContext('2d'), s = k.width / z[0]; c.setTransform(s, 0, 0, s, 0, 0); try { D.paint(c, z[0], z[1], p, d, null, opt(p, formatOf(p), { page: page || 0, t: t || 0, plan: p === 'film' ? D.plan(d) : null })); k.classList.add('st-on'); } catch (e) { if (window.console) console.error(e); } }

  // ------------------------------------------------------------------ one piece
  function shape(f) { var z = SIZE[f], h = 26, w = h * z[0] / z[1]; if (w > 32) { w = 32; h = w * z[1] / z[0]; } return '<svg viewBox="0 0 34 30" width="34" height="30" aria-hidden="true"><rect x="' + (17 - w / 2).toFixed(1) + '" y="' + (15 - h / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '"/></svg>'; }
  // New look: one order in every piece. The first of a piece's own list stays the shape it opens in.
  function shapes(f) { return fresh() ? ['4:5', '1:1', '9:16', '3:2', 'A3'].filter(function (x) { return f.indexOf(x) >= 0; }) : f; }
  function photosIn() { return inScope().filter(function (e) { return e.kind === 'photo'; }).length; }
  function ready() { var n = photosIn(); return READY.filter(function (p) { return can(p) && n >= (ENOUGH[p] || 0); }); }
  function finished(want) {
    var ps = ready(), p = [want, M.memo.last[M.scope]].filter(function (x) { return ps.indexOf(x) >= 0; })[0] || C.opens({ photos: photosIn() }, ps);
    if (p) return room(p);
    M.el.innerHTML = '<div class="st">' + (inScope().length ? back('#/journal/day/' + M.day, 'Day') : back('#/journal', 'Journal')) + '<h1>' + esc(dayName(M.scope)) + '</h1><p>' + (inScope().length ? 'That day has only words. Add a photo or a sound and a piece can be made from it.' : 'Nothing is kept from that day yet. One photo is enough for a first piece.') + '</p><p><a class="st-go" href="#/journal">Open the Journal</a></p></div>'; return Promise.resolve();
  }
  function lines(p) { return C.lines(inScope().filter(function (e) { return e.text || e.title; }), chosen(p)).slice(0, 6); }
  function room(p) {
    var P = PIECES[p], ed = edit(p), l = eligible(p).filter(function (e) { return p !== 'sound'; }), many = !single(p) && p !== 'sound', snds = p === 'sound' || p === 'film' ? inScope().filter(function (e) { return e.kind === 'sound'; }) : [];
    var strip = p !== 'sound' && (many ? l.length > 1 : l.length > 1);
    var said = lines(p), pieces = M.day ? ready() : [], shut = M.day && !M.open; M.p = p; M.page = 0; if (M.day) M.memo.last[M.scope] = p;
    // Two more that have their own screens. Arrange is Frame: it opens with photos or words, on one day; in the old look the day page keeps it.
    var links = !M.day ? '' : (photosIn() ? '<a href="#/zine/' + M.day + '">Zine</a>' : '') + (document.documentElement.getAttribute('data-look') === 'v2' && inScope().some(function (e) { return e.kind !== 'sound'; }) ? '<a href="#/journal/frame/' + M.day + '">Arrange</a>' : '');
    M.el.innerHTML = '<div class="st st-room" data-piece="' + p + '">' + (M.day ? (M.asked ? back(M.base, 'Make') : back('#/journal/day/' + M.day, 'Day')) + '<h1>' + esc(dayName(M.scope)) : back(M.base, 'Make') + '<h1>' + P.name) + '</h1>' +
      '<div class="st-stage"><canvas id="st-c" role="img"></canvas></div><div class="st-turn" hidden><button type="button" id="st-prev" aria-label="Before">\u2190</button><span id="st-pg"></span><button type="button" id="st-next" aria-label="Next">\u2192</button></div>' +
      (p === 'film' ? '<button type="button" class="st-btn" id="st-play">Play</button>' : '') +
      (pieces.length > 1 || links ? '<div class="st-pieces" role="group" aria-label="Piece">' + pieces.map(function (x) { return '<button type="button" data-go="' + x + '" aria-pressed="' + (x === p) + '">' + PIECES[x].name + '</button>'; }).join('') + links + '</div>' : '') +
      '<div id="st-more"' + (shut ? ' hidden' : '') + '><div class="st-shapes" role="group" aria-label="Format">' + shapes(P.f).map(function (f) { return '<button type="button" data-f="' + f + '" aria-pressed="' + (f === formatOf(p)) + '">' + shape(f) + '<span>' + (f === 'A3' ? 'Print' : f) + '</span></button>'; }).join('') + '</div>' +
      '<label class="st-line" data-t="' + esc(ed.line || '') + '"><span class="st-sr">Words on it</span><textarea id="st-text" rows="1" maxlength="90" autocomplete="off" enterkeyhint="done" placeholder="Your words">' + esc(ed.line || '') + '</textarea></label>' +
      (said.length ? '<div class="st-said" role="group" aria-label="What you wrote">' + said.map(function (t) { return '<button type="button" aria-pressed="' + (t === ed.line) + '">' + esc(t) + '</button>'; }).join('') + '</div>' : '') +
      (p === 'poster' ? '<div class="st-facts" role="group" aria-label="Also on it"></div>' : '') +
      (strip ? '<div class="st-strip" role="group" aria-label="' + (p === 'sheet' ? 'Circle the ones to keep, tap words to put them in' : many ? 'What is in it' : 'Which photo') + '">' + l.map(function (e) { return '<button type="button" ' + (wordy(e) ? 'class="st-words" ' : '') + (e.kind === 'photo' ? 'aria-label="Photo, ' + new Date(e.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + '" ' : '') + 'data-e="' + esc(e.id) + '">' + (e.kind === 'photo' ? '<canvas width="120" height="80"></canvas>' : '<span>' + esc(e.kind === 'sound' ? 'Sound' : (e.text || e.title).slice(0, 24)) + '</span>') + '</button>'; }).join('') + '</div>' : '') +
      (snds.length > 1 || (p === 'film' && snds.length) ? '<label class="st-pick">Sound <select id="st-snd">' + snds.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc((e.title || new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) + (e.media && e.media.dur ? ', ' + Math.round(e.media.dur) + ' s' : '')) + '</option>'; }).join('') + (p === 'film' ? '<option value="none">Silent</option>' : '') + '</select></label>' : '') +
      '<div class="st-tools">' + (NO_PAPER[p] ? '' : '<div class="st-papers" role="group" aria-label="Paper">' + PAPERS.filter(function (x) { return p !== 'sound' || x[0] !== 'photo' || eligible(p).length; }).map(function (x) { return '<button type="button" data-paper="' + x[0] + '" aria-label="' + x[1] + '" aria-pressed="' + ((ed.paper || 'hour') === x[0]) + '"><canvas width="44" height="44"></canvas></button>'; }).join('') + '</div>') + (p === 'sheet' || p === 'film' ? '' : '<button type="button" class="st-btn" id="st-again">Again</button>') + '</div>' +
      '<button type="button" class="st-rule" id="st-rule" aria-pressed="' + !!ed.broke + '"><span>' + P.rule + '</span><b>' + (ed.broke ? 'Broken' : 'Break it') + '</b></button></div>' +
      '<div class="st-end"><div id="st-ask" hidden></div><div class="st-two"><button type="button" class="st-go" id="st-go">Share</button>' + (M.day ? '<button type="button" class="st-btn" id="st-change" aria-expanded="' + !shut + '" aria-controls="st-more">' + (shut ? 'Change' : 'Done') + '</button>' : '') + '</div><p id="st-say" role="status"></p></div></div>';
    if (snds.length && $('#st-snd')) $('#st-snd').value = p === 'film' && ed.snd === 'none' ? 'none' : (soundOf(p) || {}).id || '';
    $$('.st-strip canvas').forEach(function (k) { var id = k.parentNode.dataset.e, e = l.filter(function (x) { return x.id === id; })[0]; thumb(e).then(function (im) { if (im && k.isConnected) { var c = k.getContext('2d'), s = Math.max(120 / im.width, 80 / im.height); c.drawImage(im, 60 - im.width * s / 2, 40 - im.height * s / 2, im.width * s, im.height * s); } }); });
    var on = $('.st-pieces [aria-pressed="true"]'); if (on) on.parentNode.scrollLeft = (on.previousElementSibling || on).offsetLeft - on.parentNode.firstElementChild.offsetLeft;   // the one before it stands whole at the margin
    fit(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(fit);
    wire(p); marks(p); return refresh();
  }
  // New look. When the row of pieces is wider than the screen its gaps give or take a little, so that its edge falls between two words, and a chevron at either end says that more stand there. A tall phone shows all of them, on two lines (studio.css).
  function fresh() { return document.documentElement.getAttribute('data-look') === 'v2'; }
  function fit() {
    var row = $('.st-pieces'), cue; if (!row || !fresh()) return;
    cue = $('.st-cue'); if (!cue) { cue = document.createElement('i'); cue.className = 'st-cue'; row.parentNode.insertBefore(cue, row); }
    var more = function () { cue.classList.toggle('st-on', row.scrollLeft + row.clientWidth < row.scrollWidth - 8); cue.classList.toggle('st-was', row.scrollLeft > 8); };
    row.onscroll = more; row.style.columnGap = ''; if (row.scrollWidth <= row.clientWidth) { more(); return; }
    var all = [].slice.call(row.children), at = Math.max(0, all.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true'; }) - 1), cs = getComputedStyle(row), wide = row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), arrow = 17;   // an arrow and its air, inside the margin
    // As many words as fit with 11 px between them; the gap then puts the next word 2 px outside.
    var take = function (l, room) { var sum = 0, n = 0, w; while (n < l.length) { w = l[n].getBoundingClientRect().width; if (sum + w + (n + 1) * 11 > room + 2) break; sum += w; n++; } return n && { n: n, gap: (room + 2 - sum) / n }; };
    var t = take(all.slice(at), wide - (at ? 2 : 1) * arrow), end = t && at + t.n >= all.length; if (end) t = take(all.slice().reverse(), wide - arrow);   // the last words are set from the other end
    if (t) { row.style.columnGap = t.gap + 'px'; row.scrollLeft = end ? row.scrollWidth : at ? Math.round(all[at].offsetLeft - all[0].offsetLeft - arrow) : 0; } more();
  }
  function marks(p) {
    var ed = edit(p), on = {}; chosen(p).forEach(function (e) { on[e.id] = 1; });
    $$('.st-strip button').forEach(function (b) { var id = b.dataset.e, is = p === 'sheet' && !b.classList.contains('st-words') ? !!(ed.circles || {})[id] : !!on[id]; b.setAttribute('aria-pressed', is); });
    if (M.strip !== p) { M.strip = p; var f = $('.st-strip [aria-pressed="true"]'); if (f && single(p)) f.parentNode.scrollLeft = f.offsetLeft - 60; }
  }
  function wire(p) {
    var ed = edit(p), on = function (s, ev, f) { var x = typeof s === 'string' ? $(s) : s; if (x) x.addEventListener(ev, f); };
    var me = M, changed = function (still) { if (M !== me || M.p !== p) return; keep(p); refresh(still === true); };
    on('.st-pieces', 'focusin', function (e) { var b = e.target, row = $('.st-pieces'); if (!fresh() || !b.matches(':focus-visible')) return; requestAnimationFrame(function () { var r = b.getBoundingClientRect(), w = row.getBoundingClientRect(), past = r.right + 32 - w.right, short = w.left + 32 - r.left; if (row.scrollWidth > row.clientWidth) row.scrollLeft += past > 0 ? past : short > 0 ? -short : 0; }); });   // from a keyboard: the word and its ring stand whole between the arrows
    $$('[data-f]').forEach(function (b) { on(b, 'click', function () { ed.f = b.dataset.f; M.page = 0; $$('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); changed(); }); });
    $$('[data-paper]').forEach(function (b) { on(b, 'click', function () { ed.paper = b.dataset.paper; $$('[data-paper]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); changed(); }); });
    $$('.st-strip button').forEach(function (b) {
      on(b, 'click', function () {
        var id = b.dataset.e;
        if (single(p)) { ed.pick = id; if (p === 'poster') facts(changed); }
        else if (p === 'sheet' && b.classList.contains('st-words')) { ed.words = Object.assign({}, ed.words); if (ed.words[id]) delete ed.words[id]; else ed.words[id] = 1; M.page = 0; }
        else if (p === 'sheet') { ed.circles = Object.assign({}, ed.circles); if (ed.circles[id]) delete ed.circles[id]; else ed.circles[id] = 1; }
        else {
          var l = chosen(p).map(function (e) { return e.id; }), at = l.indexOf(id);
          if (at >= 0) { l.splice(at, 1); if (!eligible(p).some(function (e) { return e.kind === 'photo' && l.indexOf(e.id) >= 0; })) { say('It needs one photo.'); return; } }
          else { if (l.length >= MAX[p]) { say('Full at ' + MAX[p] + '. Take one out first.'); return; } l.push(id); }
          ed.on = l; M.page = 0;
        }
        marks(p); changed();
      });
    });
    // Kept at once, drawn a moment later. A Share tapped in between waits for the new words.
    // While typing the piece scrolls away. It is pinned again only after the tap that ends the typing, or it would slide under the finger and take the tap.
    on('#st-text', 'focus', function (e) { e.target.closest('.st-room').classList.add('st-typing'); });
    on('#st-text', 'blur', function (e) { var t = e.target, r = t.closest('.st-room'); setTimeout(function off() { if (r.querySelector(':active')) return setTimeout(off, 60); if (document.activeElement !== t) r.classList.remove('st-typing'); }, 60); });
    on('#st-text', 'input', function () { ed.line = $('#st-text').value.replace(/\s*\n\s*/g, ' '); grow(ed.line); saying(ed); keep(p); begin(); quiet(); M.files = null; ask(null); label(); clearTimeout(M.typing); M.pend = function () { clearTimeout(M.typing); M.pend = null; changed(true); }; M.typing = setTimeout(M.pend, 220); }); on('#st-text', 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    on('#st-snd', 'change', function () { ed.snd = $('#st-snd').value; changed(); });
    on('#st-again', 'click', function () { ed.seed = (ed.seed || 0) + 1; changed(); });
    on('#st-rule', 'click', function () { ed.broke = !ed.broke; var b = $('#st-rule'); b.setAttribute('aria-pressed', !!ed.broke); $('b', b).textContent = ed.broke ? 'Broken' : 'Break it'; changed(); });
    $$('.st-said button').forEach(function (b) { on(b, 'click', function () { ed.line = b.textContent === ed.line ? '' : b.textContent; $('#st-text').value = ed.line; grow(ed.line); saying(ed); if (fresh()) window.scrollTo(0, clear()); changed(); }); });
    if (p === 'poster') facts(changed);
    on('#st-change', 'click', function () { M.open = !M.open; $('#st-more').hidden = !M.open; var b = $('#st-change'); b.setAttribute('aria-expanded', M.open); b.textContent = M.open ? 'Done' : 'Change'; fit(); window.scrollTo(0, M.open ? clear() : 0); });
    var other = function (q) { room(q); var b = $('[data-go="' + q + '"]'); if (b) { b.focus({ preventScroll: true }); } };
    $$('[data-go]').forEach(function (b) { on(b, 'click', function () { if (b.dataset.go !== M.p) other(b.dataset.go); }); });
    var turn = function (d) { M.page = Math.max(0, Math.min(M.n - 1, M.page + d)); paint(); };
    // A swipe goes through the parts of a piece, and past its last part to the next piece of the day.
    var swipe = function (d) { if (M.page + d >= 0 && M.page + d < M.n) { turn(d); return; } var ps = M.day ? ready() : [], q = ps[ps.indexOf(p) + d]; if (q) other(q); };
    on('#st-prev', 'click', function () { turn(-1); }); on('#st-next', 'click', function () { turn(1); });
    var x0 = null; on('#st-c', 'touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }); on('#st-c', 'touchend', function (e) { if (x0 == null) return; var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) swipe(d < 0 ? 1 : -1); });
    on('#st-play', 'click', play); on('#st-go', 'click', go);
  }

  // Town and date belong to the photo, so another photo brings its own.
  function facts(changed) {
    var ed = edit('poster'), e = chosen('poster')[0], l = [['town', townOf(e)], ['date', dated(e.day)], ['map', townOf(e) && townOf(e) !== 'London' ? 'Map' : '']].filter(function (x) { return x[1]; });
    $('.st-facts').innerHTML = l.map(function (x) { return '<button type="button" class="st-btn" data-fact="' + x[0] + '" aria-pressed="' + (ed[x[0]] !== 0) + '">' + esc(x[1]) + '</button>'; }).join('');
    $$('[data-fact]').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.fact; if (ed[k] === 0) delete ed[k]; else ed[k] = 0; b.setAttribute('aria-pressed', ed[k] !== 0); changed(); }); });
  }
  function saying(ed) { $$('.st-said button').forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === ed.line); }); }

  // The preview, and the files made ready behind it: Safari opens the share sheet only straight after a tap.
  function refresh(still) {
    var p = M.p, run = begin(); quiet(); M.files = null; M.bad = false; if (!still) M.want = false; clearTimeout(M.later); ask(null); if (!M.want) say(''); label();
    return gather(p).then(function (d) {
      if (gone(run)) return; M.d = d; var f = formatOf(p); M.paper = [p, f]; if (fresh()) $$('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.f === f); }); var z = SIZE[f], k = $('#st-c'), dpr = Math.min(2.5, window.devicePixelRatio || 1), box = k.parentNode.clientWidth || 340, low = window.innerHeight < 620;
      M.n = p === 'film' ? 1 : D.pages(k.getContext('2d'), z[0], z[1], p, d); M.page = Math.min(M.page, M.n - 1);
      var h = Math.min(window.innerHeight * (low ? 0.38 : 0.46), 520) - ((low || (fresh() && window.innerHeight < 700)) && (M.n > 1 || p === 'film') ? 48 : 0), w =   // on a low screen the row of arrows, or Play, takes its height from the picture
        Math.min(box, h * z[0] / z[1]);
      k.width = Math.round(w * dpr); k.height = Math.round(k.width * z[1] / z[0]); k.style.width = Math.round(w) + 'px'; k.style.height = 'auto';
      paint(); papers(d);
      if (p !== 'film' && f !== 'A3') M.later = setTimeout(function () { stills(run).catch(function (e) { if (!gone(run) && e.name !== 'AbortError') failed(e); }); }, 450);
    }).catch(function (e) { if (gone(run)) return; if (window.console) console.error(e); failed(e); });
  }
  function failed(e) { var asked = M.want; M.bad = true; M.want = false; label(); say(e.say || 'That did not work. Try again.'); if (e.id) point(e.id, asked); }
  // The photograph the sentence names stands in sight in the strip. The page itself moves only after a tap.
  function point(id, asked) {
    if ((asked || fresh()) && $('#st-more').hidden && $('#st-change')) { $('#st-change').click(); asked = true; }   // new look: what the sentence asks for is always one tap away
    var b = $$('.st-strip button').filter(function (x) { return x.dataset.e === id; })[0]; if (!b) return; b.parentNode.scrollLeft = b.offsetLeft - 60; b.parentNode.classList.add('st-one'); b.classList.add('st-named'); if (!asked) return;
    var over = b.getBoundingClientRect().bottom + 8 - $('.st-end').getBoundingClientRect().top; if (over > 0) window.scrollBy(0, Math.ceil(over));
  }
  function paint() {
    var k = $('#st-c'), p = M.p; if (!k || !M.d) return; show(k, p, M.d, M.page, p === 'film' ? (M.at == null ? 1.1 : M.at) : 0);
    k.setAttribute('aria-label', PIECES[p].name + ', ' + formatOf(p).replace('A3', 'for print') + (M.n > 1 ? ', part ' + (M.page + 1) + ' of ' + M.n : ''));
    var t = $('.st-turn'); t.hidden = M.n < 2; $('#st-pg').textContent = (M.page + 1) + '/' + M.n; $('#st-prev').disabled = !M.page; $('#st-next').disabled = M.page >= M.n - 1;
  }
  function papers(d) { var seen = {}, ph = d.items.filter(function (i) { return i.im; })[0]; $$('[data-paper]').forEach(function (b) { var c = $('canvas', b).getContext('2d'); c.fillStyle = D.paperOf({ paper: b.dataset.paper, items: d.items, hour: d.sndItem && d.sndItem.hour }, null, ph || d.sndItem)[0]; c.fillRect(0, 0, 44, 44); var hex = c.fillStyle; b.hidden = !!seen[hex] && b.getAttribute('aria-pressed') !== 'true'; seen[hex] = 1; }); }
  function label() { var p = M.p, f = formatOf(p), b = $('#st-go'), made = !!M.files; if (!b) return; b.disabled = !!M.busy; b.textContent = M.busy ? 'Stop' : M.bad && !made ? 'Try again' : made || (p !== 'film' && f !== 'A3') ? 'Share' : p === 'film' ? (F && F.how() === 'frames' ? 'Make the pictures' : 'Make the reel') : 'Make the print'; if (M.busy) b.disabled = false; }
  // The field is as tall as its words. Once the page is painted Safari can leave the hidden copy, which gives the row its height, at the old one: so the field is measured itself.
  function grow(t) { var x = $('#st-text'); $('.st-line').setAttribute('data-t', t); x.style.minHeight = ''; x.style.height = '0px'; var h = x.scrollHeight; x.style.height = ''; x.style.minHeight = h + 'px'; }
  function say(t) { var x = $('#st-say'), s = $('.st-strip.st-one'); if (s) { s.classList.remove('st-one'); $('.st-named', s).classList.remove('st-named'); } if (x) x.textContent = t; }
  function name(ext, i) { return 'altair-' + M.p + (M.scope === 'all' ? '' : '-' + M.scope) + (i == null ? '' : '-' + pad(i + 1)) + '.' + ext; }
  function jpeg(k, q) { return new Promise(function (res, rej) { k.toBlob(function (b) { if (b) res(b); else rej(new Error('too big')); }, 'image/jpeg', q || 0.92); }); }
  function long(p, f) { return single(p) ? 2048 : p === 'sheet' ? (f === 'A3' ? 900 : 560) : p === 'colours' ? (edit(p).broke ? 1600 : 400) : p === 'film' ? 1920 : f === 'A3' ? 2048 : 1300; }

  // A sheet left empty never leaves the phone. A photograph that is itself one colour may.
  function drawn(d) { var ph = d.items.filter(function (i) { return i.im; }); if (!ph.length || ph.some(function (i) { return !D.flat(i.im); })) throw new Error('nothing was drawn'); }
  function stills(run) {
    var bare = true, p = M.p, f = formatOf(p), z = SIZE[f], out = [], d0, k = document.createElement('canvas');
    return gather(p, long(p, f)).then(function (d) {
      if (gone(run)) { release(d); throw halted(); } d0 = d; var n, i = 0; k.width = z[0]; k.height = z[1]; var c = k.getContext('2d'); n = D.pages(c, z[0], z[1], p, d);
      var next = function () { if (gone(run)) throw halted(); if (i >= n) { if (bare) drawn(d); return; } c.setTransform(1, 0, 0, 1, 0, 0); D.paint(c, z[0], z[1], p, d, null, { page: i }); bare = bare && D.flat(k); return jpeg(k).then(function (b) { if (gone(run)) throw halted(); out.push(new File([b], name('jpg', n > 1 ? i : null), { type: 'image/jpeg' })); i++; return next(); }); };
      return next();
    }).then(function () { k.width = 0; release(d0); if (gone(run)) throw halted(); M.files = out; label(); if (d0.small) { M.want = false; say(d0.small); } else if (M.want) { M.want = false; say(''); go(); } return out; }, function (e) { k.width = 0; if (d0) release(d0); throw e; });
  }
  // Paper at 300 dots to the inch, drawn in bands so that the phone never holds a whole poster. The walk is A4 pages to join side by side.
  function print(run) {
    var bare = true, p = M.p, z = SIZE.A3, big = p === 'walk' ? 2480 : 3508, tall = p === 'walk' ? 3508 : 4961, pt = p === 'walk' ? [595.276, 841.89] : [841.89, 1190.551], d0, pages = [], k = document.createElement('canvas'), file = name('pdf');
    return gather(p, long(p, 'A3')).then(function (d) {
      if (gone(run)) { release(d); throw halted(); } d0 = d; var s = big / z[0], band = 1200, c, n, pg = 0, y = 0, now = []; k.width = big; k.height = band + 6; c = k.getContext('2d'); n = D.pages(c, z[0], z[1], p, d);
      var next = function () {
        if (gone(run)) throw halted(); if (pg >= n) { if (bare) drawn(d); return; } var h = Math.min(band + 6, tall - y); if (k.height !== h) k.height = h;
        c.setTransform(s, 0, 0, tall / z[1], 0, -y); D.paint(c, z[0], z[1], p, d, null, opt(p, 'A3', { page: pg })); bare = bare && D.flat(k);
        return jpeg(k, 0.9).then(function (b) { return b.arrayBuffer(); }).then(function (b) { if (gone(run)) throw halted(); now.push({ y: y, h: h, buf: b }); y += band; if (y >= tall) { pages.push(now); now = []; y = 0; pg++; } say('Drawing ' + Math.round((pg + y / tall) / n * 100) + '%'); return next(); });
      };
      return next();
    }).then(function () { k.width = 0; release(d0); M.small = d0.small; return [new File([pdf(pages, big, tall, pt)], file, { type: 'application/pdf' })]; }, function (e) { k.width = 0; if (d0) release(d0); throw e; });
  }
  function pdf(pages, w, h, pt) {
    var enc = new TextEncoder(), parts = [], size = 0, at = [0], kids = [], id = 3, put = function (x) { var u = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); parts.push(u); size += u.length; }, body = [];
    pages.forEach(function (b) { var pg = id++, ct = id++, im = b.map(function () { return id++; }); kids.push(pg); body.push([pg, ct, im, b]); });
    put('%PDF-1.4\n%'); put(new Uint8Array([226, 227, 207, 211, 10])); var obj = function (n, s) { at[n] = size; put(n + ' 0 obj\n' + s + '\nendobj\n'); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'); obj(2, '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] >>');
    body.forEach(function (q) {
      var k = pt[1] / h, cs = q[3].map(function (b, i) { return 'q ' + pt[0] + ' 0 0 ' + (b.h * k).toFixed(4) + ' 0 ' + (pt[1] - (b.y + b.h) * k).toFixed(4) + ' cm /I' + i + ' Do Q'; }).reverse().join('\n');
      obj(q[0], '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pt[0] + ' ' + pt[1] + '] /Resources << /XObject << ' + q[2].map(function (n, i) { return '/I' + i + ' ' + n + ' 0 R'; }).join(' ') + ' >> >> /Contents ' + q[1] + ' 0 R >>'); obj(q[1], '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      q[3].forEach(function (b, i) { at[q[2][i]] = size; put(q[2][i] + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + b.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + b.buf.byteLength + ' >>\nstream\n'); put(b.buf); put('\nendstream\nendobj\n'); });
    });
    var x = size; put('xref\n0 ' + id + '\n0000000000 65535 f \n'); for (var i = 1; i < id; i++) put(('000000000' + at[i]).slice(-10) + ' 00000 n \n'); put('trailer\n<< /Size ' + id + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n'); return new Blob(parts, { type: 'application/pdf' });
  }
  function film(run) {
    var p = 'film', f = formatOf(p), z = SIZE[f], d0, file = name('mp4');
    return gather(p, long(p, f)).then(function (d) {
      if (gone(run)) { release(d); throw halted(); } d0 = d; var plan = D.plan(d), at = function (c, t) { D.paint(c, z[0], z[1], p, d, null, { t: t, plan: plan }); };
      if (F.how() === 'frames') { var k = document.createElement('canvas'), c, out = [], i = 0, t = plan.broke ? [plan.end * 0.33, plan.end * 0.66, plan.dur] : plan.shots.slice(0, 9).map(function (s) { return (s.a + s.b) / 2; }).concat(plan.dur); k.width = z[0]; k.height = z[1]; c = k.getContext('2d'); var next = function () { if (gone(run)) throw halted(); if (i >= t.length) return out; at(c, t[i]); return jpeg(k).then(function (b) { if (gone(run)) throw halted(); out.push(new File([b], name('jpg', i), { type: 'image/jpeg' })); i++; return next(); }); }; return next(); }
      M.stop = typeof AbortController === 'function' ? new AbortController() : null;
      return F.make(at, { W: z[0], H: z[1], fps: 30, dur: plan.dur, audio: d.buf || null, s0: plan.s0, peak: d.snd ? d.snd.peak : 1, signal: M.stop && M.stop.signal, onProgress: function (v) { if (!gone(run)) say('Making the reel, ' + Math.round(v * 100) + '%'); } }).then(function (b) { return [new File([b], file, { type: 'video/mp4' })]; });
    }).then(function (r) { release(d0); return r; }, function (e) { if (d0) release(d0); throw e; });
  }
  function quiet() { M.at = null; if (M.playing) { var s = M.playing; M.playing = null; s(); } if (M.stop) { M.stop.abort(); M.stop = null; } M.busy = false; var b = $('#st-play'); if (b) b.textContent = 'Play'; }
  function play() {
    if (M.playing) { quiet(); paint(); return; } if (!M.d || M.busy) return; var d = M.d, plan = D.plan(d); if (!plan) return; $('#st-play').textContent = 'Stop';
    M.playing = F.play(function (t) { M.at = t; paint(); }, { dur: plan.dur, audio: d.buf || null, s0: plan.s0, peak: d.snd ? d.snd.peak : 1, onEnd: function () { M.playing = null; M.at = null; var b = $('#st-play'); if (b) b.textContent = 'Play'; } });
  }

  // ------------------------------------------------------------------ before anything leaves the phone
  function inIt() { var p = M.p, l = p === 'colours' && !edit(p).broke ? [] : p === 'sound' && !edit(p).broke ? [] : chosen(p), s = p === 'film' ? soundOf(p) : null; if (p === 'film' && edit(p).broke) l = []; return { ph: l.filter(function (e) { return e.kind === 'photo'; }), snd: s ? [s] : [] }; }
  function open() { var ok = store('ps-ok'), i = inIt(), left = function (e) { return !ok[M.p + '/' + e.id]; }; return { ph: i.ph.filter(left), snd: i.snd.filter(left) }; }
  function ask(o) {
    var a = $('#st-ask'), g = $('#st-go'); if (!a) return; a.hidden = !o; g.parentNode.hidden = !!o; if (!o) { a.innerHTML = ''; return; }
    var who = o.ph.length && o.snd.length ? 'Is there anyone recognisable, or heard, who has not agreed?' : o.snd.length ? 'Can anyone be heard who has not agreed?' : 'Is there anyone recognisable who has not agreed?';
    a.innerHTML = '<p tabindex="-1" id="st-who">' + who + '</p><div><button type="button" class="st-btn" id="st-yes">Yes, stop</button><button type="button" class="st-go" id="st-no">No, share it</button></div>';
    $('#st-no').addEventListener('click', function () { if (fresh() && (M.p === 'photo' || M.p === 'walk')) keep(M.p, true); var ok = store('ps-ok'); o.ph.concat(o.snd).forEach(function (e) { ok[M.p + '/' + e.id] = 1; }); store('ps-ok', ok); ask(null); give(); });
    $('#st-yes').addEventListener('click', function () { ask(null); say(single(M.p) ? 'Then ask them first, or choose another photo.' : 'Then ask them first, or take that one out.'); $('#st-go').focus(); });
    say(''); $('#st-who').focus({ preventScroll: true });
    // The question is about what is in the piece, so it may not cover it.
    var over = $('#st-c').getBoundingClientRect().bottom + 8 - $('.st-end').getBoundingClientRect().top; if (over > 0) window.scrollBy(0, Math.ceil(over));
  }
  function go() {
    if (M.busy) { begin(); quiet(); label(); say('Stopped.'); return; }
    if (M.playing) quiet();
    if (M.pend) M.pend();
    if (M.files) { var o = open(); if (o.ph.length || o.snd.length) ask(o); else give(); return; }
    var p = M.p, f = formatOf(p); if (p !== 'film' && f !== 'A3') { M.want = true; say('One moment.'); if (M.bad) { M.bad = false; label(); refresh(true); } return; }
    var run = M.run; M.busy = true; label(); say(p === 'film' ? 'Keep this screen open.' : 'Drawing');
    (p === 'film' ? film(run) : print(run)).then(function (r) { if (gone(run)) return; M.busy = false; M.files = r; M.bad = false; label(); say((M.small ? M.small + ' ' : '') + size(r)); M.small = ''; }, function (e) { if (gone(run)) return; M.busy = false; M.bad = true; label(); if (window.console) console.warn(e); say(e && e.say ? e.say : e && e.message && /screen open/.test(e.message) ? e.message + '.' : 'That did not work. Try with fewer photos.'); if (e && e.id) point(e.id, true); });
  }
  function size(r) { var b = r.reduce(function (a, f) { return a + f.size; }, 0); return (r.length > 1 ? r.length + ' pictures, ' : '') + (b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1000) + ' KB'); }
  function give() {
    var r = M.files; if (!r) return; var dl = function () { r.forEach(function (f, i) { setTimeout(function () { var u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }, i * 250); }); say('Saved.'); };
    if (!navigator.canShare || !navigator.canShare({ files: r })) { dl(); return; }
    navigator.share({ files: r }).then(function () { if (M) say('Shared.'); }, function (e) { if (!M) return; if (e && e.name === 'AbortError') say(''); else if (e && e.name === 'NotAllowedError') say('Ready. Tap Share.'); else dl(); });
  }

  // ------------------------------------------------------------------ in and out
  var memo = { last: {} };
  function dayOf(path) { return path === 'today' ? today() : /^\d{4}-\d{2}-\d{2}$/.test(path || '') ? path : ''; }
  function mount(el, o) {
    if (M) destroy(); o = o || {}; M = { el: el, o: o, base: o.base || '#/make', J: [], th: {}, snd: {}, look: {}, ed: {}, day: dayOf(o.path), open: false, run: ++TICK, scope: memo.scope || '', memo: memo, n: 1, page: 0 }; var me = M, p = PIECES[o.path] ? o.path : '', want = M.day ? location.hash.split('/')[3] || '' : ''; if (M.day) M.scope = M.day; want = ALIAS[want] || want; M.asked = !!want;
    el.innerHTML = '<div class="st"><h1>' + (M.day ? esc(dayName(M.day)) : p ? PIECES[p].name : 'Make something') + '</h1></div>';
    var PJ = window.PocketJournal, ready = script('draw.js').then(function () { D = window.PocketDraw; D.use(document.documentElement.getAttribute('data-look') === 'v2' ? 'v2' : 'now'); return Promise.all([ script('film.js'), script('pick.js'), sheetCss(), fonts(), PJ && PJ.flush ? PJ.flush().catch(function () {}) : null]); }).then(function () { return Promise.all([read('entries'), read('meta', 'me')]); }).then(function (r) {
      if (M !== me) return; var j = r[0]; M.me = r[1] && r[1].v || null; D = window.PocketDraw; F = window.PocketFilm; C = window.PocketPick; M.J = j || []; if (M.day) return prepare().then(function () { if (M === me) return finished(want); }); if (!p) return home();
      var sc = scopes(); if (!sc.length) return home(); if (!sc.some(function (s) { return s[0] === M.scope; })) M.scope = sc[sc[0][0] === 'all' && sc.length > 1 ? 1 : 0][0];
      if (!can(p)) { var s = sc.filter(function (x) { M.scope = x[0]; return can(p); })[0]; if (!s) { M.scope = sc[0][0]; return home(); } M.scope = s[0]; }
      return prepare().then(function () { if (M === me) return room(p); });
    }).catch(function (e) { if (M !== me) return; if (window.console) console.error(e); el.innerHTML = '<div class="st">' + back('#/journal', 'Journal') + '<h1>Make something</h1><p>The Journal could not be read just now. Close the app, open it and try again. Nothing is lost.</p></div>'; });
    M.hide = function () { if (document.hidden && M && M.playing) { quiet(); paint(); } }; document.addEventListener('visibilitychange', M.hide);
    return { ready: ready, destroy: function () { if (M === me) destroy(); } };
  }
  function destroy() { if (!M) return; begin(); clearTimeout(M.later); clearTimeout(M.typing); if (M.playing) { var s = M.playing; M.playing = null; s(); } if (M.stop) M.stop.abort(); document.removeEventListener('visibilitychange', M.hide); Object.keys(M.th).forEach(function (k) { M.th[k].then(free); }); M = null; }
  window.PocketStudio = { mount: mount, pieces: Object.keys(PIECES) };
})();
