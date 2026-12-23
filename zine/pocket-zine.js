/* Altair: Make a zine. Turns a day, a city or the week from the Journal into
 *   1. an evening sheet: one A4 PDF with eight small pages (three folds, one cut), and on its back the walk as a drawing;
 *   2. a zine pack: a ZIP with pack.json, the photos, sounds, rings and drawings, for the bigger zines at home (FORMAT.md).
 * window.PocketZine.mount(element, { path, base, journalBase }) ; PocketZine.unmount()
 * It only reads the Journal. Nothing is sent: files leave through the phone's share sheet, when the person taps it.
 * CSP-safe: no inline styles or handlers, photos drawn on canvas. Page choices are kept in localStorage 'pz-edit'. */
(function () {
  'use strict';
  if (window.PocketZine) return;
  var VERSION = '1.1.0';
  var SCRIPT = (document.currentScript && document.currentScript.src) || '';
  var HERE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : new URL('zine/', location.href).href;
  var SITE = new URL('../', HERE).href;
  var abs = function (p) { return new URL(p, HERE).href; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var mb = function (b) { return b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB'; };
  var Z = null; // zine-core.js
  var M = { el: null, root: null, path: '', base: '#/zine', scope: '', J: null, pack: null, run: 0 };
  var q = function (s) { return M.root ? M.root.querySelector(s) : null; };
  var qa = function (s) { return M.root ? Array.prototype.slice.call(M.root.querySelectorAll(s)) : []; };
  var on = function (e, t, f) { if (e) e.addEventListener(t, f); };

  function loadScript(url) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = url; s.onload = res; s.onerror = function () { s.remove(); rej(new Error('Could not load ' + url)); };
      document.head.appendChild(s);
    });
  }
  var cssP = null;
  function loadCss() {
    if (!cssP) cssP = new Promise(function (res) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = abs('pocket-zine.css'); l.onload = res; l.onerror = res; document.head.appendChild(l);
    });
    return cssP;
  }

  // ------------------------------------------------------------------ the Journal, read only
  // If the database does not exist yet, opening it here must not create it: the Journal would then find it without its stores.
  function openDb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { res(null); return; }
      var r = indexedDB.open('pocket-journal'), fresh = false;
      r.onupgradeneeded = function () { fresh = true; r.transaction.abort(); };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); }; res(r.result); };
      r.onerror = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); if (fresh) res(null); else rej(r.error); };
      r.onblocked = function () { rej(new Error('The Journal is busy in another window. Close it and try again.')); };
    });
  }
  function readStore(d, name, key) {
    return new Promise(function (res, rej) {
      var t; try { t = d.transaction([name], 'readonly'); } catch (e) { rej(e); return; }
      var r = key == null ? t.objectStore(name).getAll() : t.objectStore(name).get(key);
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function readJournal() {
    var PJ = window.PocketJournal;
    var ready = PJ && PJ.flush ? PJ.flush().catch(function () {}) : Promise.resolve();
    return ready.then(function () {
      if (PJ && PJ.read) return PJ.read();
      return openDb().then(function (d) {
        if (!d) return { me: null, people: [], entries: [], projects: [] };
        return Promise.all([readStore(d, 'entries'), readStore(d, 'projects'), readStore(d, 'meta')]).then(function (r) {
          var meta = {}; r[2].forEach(function (m) { meta[m.k] = m.v; });
          var ppl = meta.people || {};
          d.close();
          return { me: meta.me || null, people: Object.keys(ppl).map(function (k) { return ppl[k]; }), entries: r[0], projects: r[1] };
        }, function (e) { d.close(); throw e; });
      });
    });
  }
  function media(id, which) {
    var PJ = window.PocketJournal;
    if (PJ && PJ.media) return PJ.media(id, which);
    return openDb().then(function (d) { if (!d) return null; return readStore(d, 'media', id + ':' + which).then(function (m) { d.close(); return m || null; }, function (e) { d.close(); throw e; }); });
  }
  var thumbs = {};
  function decoded(id, which) {
    return media(id, which).then(function (m) { return m || (which === 'thumb' ? media(id, 'main') : null); })
      .then(function (m) { return m ? createImageBitmap(new Blob([m.buf], { type: m.mime })) : null; }).catch(function () { return null; });
  }
  function bitmap(id, which) {
    var key = id + ':' + which;
    if (which === 'thumb' && thumbs[key]) return thumbs[key];
    var p = decoded(id, which);
    if (which === 'thumb') thumbs[key] = p;
    return p;
  }

  // ------------------------------------------------------------------ one view, one page: the studio's rule (pick.js)
  // Only photos taken within three minutes of another can be one view twice, so only those are measured, one after the other.
  var NEAR = 3 * 60e3;
  function frame(i) { return { id: i.id, at: i._ms, look: M.seen[i.id] }; }
  var RULE = {
    twin: function (a, b) { return a.kind === 'photo' && b.kind === 'photo' && window.PocketPick.singles([frame(a), frame(b)]).length < 2; },
    sharp: function (i) { return M.seen[i.id] ? M.seen[i.id].sharp : 0; },
    clean: function (t) { return window.PocketPick.clean(t); }
  };
  function measure(scope) {
    var l = Z.makePack(M.J, { scope: scope, rule: RULE }).items.filter(function (i) { return i.kind === 'photo'; });
    var near = l.filter(function (i, n) { return !M.seen[i.id] && [l[n - 1], l[n + 1]].some(function (x) { return x && Math.abs(x._ms - i._ms) <= NEAR; }); });
    var k = document.createElement('canvas'), seen = M.seen; k.width = 36; k.height = 32; var c = k.getContext('2d', { willReadFrequently: true });
    return near.reduce(function (p, i) {
      return p.then(function () { return seen === M.seen ? decoded(i.id, 'thumb') : null; }).then(function (b) { if (!b) return; c.drawImage(b, 0, 0, 36, 32); b.close(); seen[i.id] = window.PocketPick.measure(c.getImageData(0, 0, 36, 32).data, 36, 32); });
    }, Promise.resolve());
  }
  // True while the photos of this scope are still being measured; the screen is drawn when they are.
  function waits(again) {
    var scope = M.scope, looked = M.looked; if (looked[scope]) return false;
    var run = ++M.run; measure(scope).catch(function (e) { console.warn('Zine: photos not compared', e); }).then(function () { looked[scope] = 1; if (run === M.run && M.root) { again(); named(); } });
    return true;
  }

  // ------------------------------------------------------------------ scopes and the person's own page choices
  function todayKey() { return Z.dayOf(Z.stamp(Date.now())); }
  function monday(key) { var p = key.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return Z.dayOf(Z.stamp(d.getTime())); }
  function scopes() {
    var live = M.J.entries.filter(function (e) { return !e.deletedAt && !e.onlyMe; }), days = {}, weeks = {}, cities = {};
    live.forEach(function (e) { days[e.day] = 1; weeks[monday(e.day)] = 1; var c = Z.cityOf(e.place); if (c) cities[c.id] = 1; });
    var out = Object.keys(days).sort().reverse().slice(0, 14).map(function (d) { return { id: d, name: d === todayKey() ? 'Today' : Z.dayLong(d).replace(/^(...)\w* (\d+) (...).*/, '$1 $2 $3') }; });
    if (Object.keys(days).length > 1) out = Object.keys(weeks).sort().reverse().slice(0, 3).map(function (w, i) { return { id: 'week-' + w, name: i || w !== monday(todayKey()) ? 'Week of ' + +w.slice(8) + ' ' + Z.dayLong(w).split(' ')[2].slice(0, 3) : 'This week' }; }).concat(Object.keys(cities).map(function (c) { return { id: 'city-' + c, name: Z.cityName(c) }; }), out);
    return out;
  }
  function edits() { try { return JSON.parse(localStorage.getItem('pz-edit') || '{}') || {}; } catch (e) { return {}; } }
  function editOf(scope) { return edits()[scope] || {}; }
  function keepEdit(patch) { var a = edits(); a[M.scope] = Object.assign({}, a[M.scope], patch); try { localStorage.setItem('pz-edit', JSON.stringify(a)); } catch (e) { /* full: the choice lasts until the app closes */ } M.mem = M.mem || {}; M.mem[M.scope] = a[M.scope]; }
  function curEdit() { return Object.assign({}, editOf(M.scope), (M.mem || {})[M.scope]); }
  function prompts() {
    var out = {}; (M.J.projects || []).forEach(function (p) { (p.days || p.slots || []).forEach(function (d) { if (d && d.n && (d.title || d.photo)) out[p.id + ':' + d.n] = d.title || d.photo; }); });
    ((M.inv && M.inv.invitations) || []).forEach(function (x) { if (x && x.id) out['inv:' + x.id] = x.line; });
    ((M.duets && M.duets.duets) || []).forEach(function (p) { p.days.forEach(function (d) { out[p.id + ':' + d.n] = d.title; }); });
    return out;
  }
  function build(o) {
    var ed = curEdit();
    var pack = Z.makePack(M.J, Object.assign({ scope: M.scope, places: 'area', names: ed.names || 'initials', title: ed.title, sun: window.PocketSun, prompts: prompts(), rule: RULE }, o));
    // Where each thing was kept and the line of the walk stay off paper until the person turns them on. The town may stay: everybody has the same one.
    var line = pack.walk.lines.length > 0, named = pack.items.some(function (i) { return i.place && i.place.name && i.place.name !== Z.cityName(i.place.city); });
    pack.could = line || named; pack.shown = pack.could && (!!ed.where || pack.places === 'exact'); pack.plate = pack.scope.cities.length === 1 && (M.plates || {})[Z.cityName(pack.scope.cities[0])] || null;
    if (!pack.shown) {
      pack.walk = Object.assign({}, pack.walk, { lines: [] });
      pack.items = pack.items.map(function (i) { var x = Object.assign({}, i); delete x.xy; if (x.place) x.place = { city: x.place.city, name: Z.cityName(x.place.city) }; return x; });
    }
    var have = {}; pack.items.forEach(function (i) { have[i.id] = 1; });
    if (Array.isArray(ed.pages)) ed.pages.forEach(function (p) { // only the pages the person changed, and only while their photo still exists
      if (!p || !(p.n > 1 && p.n < 8) || !p.items.length || !p.items.every(function (i) { return have[i]; })) return;
      pack.pages[p.n - 1] = p;
    });
    (ed.empty || []).forEach(function (n) { if (n > 1 && n < 8) pack.pages[n - 1] = { n: n, type: 'open', items: [], ask: Z.ASKS[n] }; }); // left empty on purpose, for a pen
    return Z.settle(pack, (ed.pages || []).map(function (p) { return p.n; }).reverse(), RULE);
  }

  // ------------------------------------------------------------------ drawing a page. Everything in millimetres on paper; s = pixels per millimetre
  // Colours and faces are the studio's, so a zine wears the same look as the other pieces.
  var LOOK = null, INK = '#121110', MUTE = '#4C473F';
  function wear() {
    var D = window.PocketDraw; if (!D) throw new Error('The drawing part did not load.');
    D.use(document.documentElement.getAttribute('data-look') === 'v2' ? 'v2' : 'now');
    LOOK = D.look(); INK = LOOK.white[1]; MUTE = LOOK.id === 'v2' ? INK : '#4C473F';
  }
  function hourOf(k) { var h = LOOK.hours[k]; return h ? { name: Z.HOURS[k].name, field: h[0], ink: h[1] } : null; }
  function pencil(ink) { return LOOK.id !== 'v2' ? ink : ink === LOOK.black[1] ? LOOK.markDark : LOOK.mark; } // the walk is what a person did: red in the new look, the lighter red on night
  function faceOf(w) { return w === 600 ? LOOK.num : LOOK.id === 'v2' ? LOOK.text : [String(w), LOOK.text[1]]; }
  var PT = 0.3528, PW = 74.25, PH = 105, IN = 6;
  function fontsReady() { return document.fonts && document.fonts.load ? Promise.all([500, 600, 700].map(function (w) { var f = faceOf(w); return document.fonts.load(f[0] + ' 40px ' + f[1]); })).catch(function () {}) : Promise.resolve(); }
  function font(c, w, pt) { var f = faceOf(w); c.font = f[0] + ' ' + pt * PT + 'px ' + f[1]; }
  function wrap(c, text, w) {
    var out = [];
    String(text).split(/\n/).forEach(function (para) {
      var line = '';
      para.split(/[^\S\u00A0]+/).filter(Boolean).forEach(function (word) {
        while (c.measureText(word).width > w && word.length > 1) { var k = word.length; while (k > 1 && c.measureText(word.slice(0, k)).width > w) k--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, k)); word = word.slice(k); }
        var t = line ? line + ' ' + word : word;
        if (line && c.measureText(t).width > w) { out.push(line); line = word; } else line = t;
      });
      out.push(line);
    });
    while (out.length && !out[out.length - 1]) out.pop();
    return out;
  }
  // Text in a box: the type shrinks a little before anything is left out, and what is left out is reported, never hidden.
  function block(c, text, x, y, w, h, o) {
    var pt = o.pt, lines, lead;
    for (;;) { font(c, o.weight || 500, pt); lines = wrap(c, text, w); lead = pt * PT * (o.lead || 1.38); if (lines.length * lead <= h || pt <= (o.min || 7)) break; pt -= 0.5; }
    var max = Math.max(1, Math.floor(h / lead)), cut = lines.length > max;
    if (cut) { lines = lines.slice(0, max); var l = lines[max - 1]; while (l && c.measureText(l + ' ...').width > w) l = l.replace(/\s*\S+$/, ''); lines[max - 1] = (l || '') + ' ...'; }
    c.fillStyle = o.ink || INK; c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic';
    lines.forEach(function (t, i) { c.fillText(t, o.align === 'right' ? x + w : o.align === 'center' ? x + w / 2 : x, y + pt * PT * 0.95 + i * lead); });
    c.textAlign = 'left';
    return { h: lines.length * lead, cut: cut };
  }
  function lineText(c, t, x, y, w, pt, weight, ink, align) { font(c, weight || 500, pt); c.fillStyle = ink || INK; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic'; while (t && c.measureText(t).width > w) t = t.replace(/\s*\S+$/, ''); c.fillText(t, align === 'right' ? x + w : x, y); c.textAlign = 'left'; }
  function mark(c, p, x, y, d, ink, ground) { // the same shapes as on the phones, in ink: a solid square or an open circle, with the initial
    if (!p || p.mark === 'none') return; ink = ink || INK; ground = ground || '#FFFFFF';
    if (p.mark === 'square') { var r = d * 0.18; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + d, y, x + d, y + d, r); c.arcTo(x + d, y + d, x, y + d, r); c.arcTo(x, y + d, x, y, r); c.arcTo(x, y, x + d, y, r); c.closePath(); c.fillStyle = ink; c.fill(); }
    else { c.beginPath(); c.arc(x + d / 2, y + d / 2, d / 2 - 0.2, 0, 7); c.fillStyle = ground; c.fill(); c.strokeStyle = ink; c.lineWidth = 0.4; c.stroke(); }
    var ini = (Array.from((p.name || '').trim())[0] || '').toUpperCase();
    if (ini) { font(c, 700, d * 1.75); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = p.mark === 'square' ? ground : ink; c.fillText(ini, x + d / 2, y + d / 2 + 0.1); c.textAlign = 'left'; }
  }
  function drawRing(c, peaks, cx, cy, r, ink, lw) {
    c.strokeStyle = ink || INK; c.lineWidth = lw || r * 0.034; c.lineCap = 'round'; c.beginPath();
    Z.ring(peaks).forEach(function (v) { c.moveTo(cx + v[0] * r, cy + v[1] * r); c.lineTo(cx + v[2] * r, cy + v[3] * r); }); c.stroke();
  }
  function drawInk(c, ink, x, y, w, h, colour) {
    var k = Math.min(w / ink.w, h / ink.h), ox = x + (w - ink.w * k) / 2, oy = y + (h - ink.h * k) / 2;
    c.strokeStyle = colour || INK; c.lineWidth = ink.w * k / 130; c.lineCap = c.lineJoin = 'round';
    ink.s.forEach(function (l) { c.beginPath(); c.moveTo(ox + l[0] * k, oy + l[1] * k); if (l.length === 2) c.lineTo(ox + l[0] * k + 0.01, oy + l[1] * k); for (var i = 2; i < l.length; i += 2) c.lineTo(ox + l[i] * k, oy + l[i + 1] * k); c.stroke(); });
  }
  function drawWalk(c, walk, x, y, w, h, ink, lw) {
    var xs = [], ys = []; walk.lines.forEach(function (l) { l.points.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    if (!xs.length) return null;
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var k = Math.min(w / Math.max(60, x1 - x0), h / Math.max(60, y1 - y0)), ox = x + w / 2 - (x0 + x1) / 2 * k, oy = y + h / 2 - (y0 + y1) / 2 * k;
    var to = function (p) { return [ox + p[0] * k, oy + p[1] * k]; };
    c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round';
    walk.lines.forEach(function (l) { // one person's walk is a stroke, the other's is footsteps
      c.lineWidth = lw; c.setLineDash(l.dotted ? [0.01, lw * 2.1] : []);
      c.beginPath(); l.points.forEach(function (p, n) { var a = to(p); if (n) c.lineTo(a[0], a[1]); else { c.moveTo(a[0], a[1]); if (l.points.length === 1) c.lineTo(a[0] + 0.01, a[1]); } }); c.stroke();
    });
    c.setLineDash([]);
    return to;
  }
  function markEnds(c, pack, to, d, off, ink, ground) { if (to && pack.people.length > 1) Z.ends(pack.walk, to, d, off).forEach(function (e) { mark(c, person(pack, e.by), e.x - d / 2, e.y - d / 2, d, ink, ground); }); }
  function fitImage(c, bmp, x, y, w, h, top) {
    var k = Math.min(w / bmp.width, h / bmp.height), iw = bmp.width * k, ih = bmp.height * k, ix = x + (w - iw) / 2, iy = top ? y : y + (h - ih) / 2;
    c.imageSmoothingQuality = 'high'; c.drawImage(bmp, ix, iy, iw, ih); return { x: ix, y: iy, w: iw, h: ih };
  }
  function person(pack, id) { return pack.people.filter(function (p) { return p.id === id; })[0]; }
  function item(pack, id) { return pack.items.filter(function (i) { return i.id === id; })[0]; }
  function coverHour(pack) {
    var n = {}, bestK = null; pack.items.forEach(function (i) { if (i.hour) n[i.hour] = (n[i.hour] || 0) + (i.kind === 'photo' ? 2 : 1); });
    Object.keys(n).forEach(function (k) { if (bestK === null || n[k] > n[bestK]) bestK = k; });
    return bestK;
  }
  function rule(c, x, y, w) { c.fillStyle = INK; c.fillRect(x, y, w, 0.2); }
  function head(c, a, b) { lineText(c, a || '', IN, IN + 2.6, 40, 9, 600); lineText(c, b || '', PW / 2 - 16, IN + 2.6, PW / 2 + 16 - IN, 9, 500, INK, 'right'); rule(c, IN, IN + 3.8, PW - 2 * IN); }
  function folio(c, n) { var odd = n % 2 === 1; lineText(c, String(n), IN, PH - IN, PW - 2 * IN, 9, 600, INK, odd ? 'right' : 'left'); }
  function signs(pack, p) { return pack.people.length > 1 || !!(p && p.name); } // one person without a name needs no mark
  // The words of an entry as this page may print them: whole if the person chose it, else without its private sentences.
  function spoken(pg, i) { return (pg.own || []).indexOf(i.id) >= 0 ? i : Object.assign({}, i, { title: RULE.clean(i.title), text: RULE.clean(i.text) }); }
  function voice(c, pack, i, x, y, w, h, o) { // mark, then the words
    var p = person(pack, i.by), d = 4.2, two = signs(pack, p);
    if (two) mark(c, p, x, y, d);
    return block(c, i.role !== 'steal' && i.title && i.text ? i.title + '\n' + i.text : i.text || i.title, x + (two ? d + 2 : 0), y, w - (two ? d + 2 : 0), h, o || { pt: 9 });
  }

  // Draws page pg into c, whose unit is already one millimetre. img(id) gives a decoded photo or null. Returns notes for the person.
  function drawPage(c, pack, pg, img) {
    var W = PW - 2 * IN, notes = [], i, hr;
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, PW, PH);
    if (pg.type === 'cover') {
      hr = hourOf(coverHour(pack)) || { name: '', field: '#FFFFFF', ink: INK };
      c.fillStyle = hr.field; c.fillRect(IN, IN, W, 58);
      var cw = pack.walk.lines.length && drawWalk(c, pack.walk, IN + 9, IN + 9, W - 18, 40, pencil(hr.ink), 1.1); if (cw) markEnds(c, pack, cw, 4.6, 0, hr.ink, hr.field);
      else if (pack.plate) window.PocketDraw.plan2d(c, pack.plate, IN, IN, W, 58, [hr.field, hr.ink]);
      else {
        i = pack.items.filter(function (x) { return x.sound && x.sound.peaks.length; })[0]; if (i) drawRing(c, i.sound.peaks, PW / 2, IN + 29, 20, hr.ink);
      }
      var b = block(c, pack.title, IN, 67, W, 22, { pt: 30, min: 15, weight: 700, lead: 1.02 });
      lineText(c, pack.when, IN, 67 + b.h + 5, W, 9, 500); if (hr.name) lineText(c, hr.name, IN, 67 + b.h + 9.4, W, 9, 500);
      pack.people.forEach(function (p, n) { if (signs(pack, p)) mark(c, p, PW - IN - 4.8 * (pack.people.length - n) + 0.6, PH - IN - 4.2, 4.2); });
    } else if (pg.type === 'view') {
      i = item(pack, pg.items[0]); if (!i) return notes;
      head(c, Z.clock(i.at), i.place ? i.place.name : '');
      var top = IN + 7, bottom = 0;
      if (pg.prompt) { var pb = block(c, pg.prompt, IN, top, W, 11, { pt: 12, min: 9, weight: 700, lead: 1.1 }); top += pb.h + 2.5; }
      if (i.kind === 'photo') { var im = img(i.id); if (im) { var f = fitImage(c, im, IN, top, W, 66, true); bottom = f.y + f.h; } else { c.strokeStyle = MUTE; c.lineWidth = 0.2; c.strokeRect(IN, top, W, 41); bottom = top + 41; notes.push('A photo could not be read.'); } }
      else if (i.kind === 'drawing' && i.ink) { drawInk(c, i.ink, IN, top, W, 62); bottom = top + 62; }
      else if (i.kind === 'drawing') { var di = img(i.id); if (di) fitImage(c, di, IN, top, W, 62); bottom = top + 62; }
      else if (i.sound) { drawRing(c, i.sound.peaks, PW / 2, top + 28, 27); bottom = top + 57; }
      var st = Z.stealOf(pack.items, i.id), own = (pg.own || []).indexOf(i.id) >= 0, me = spoken(pg, i); if (st && !own) st = spoken(pg, st);
      var say = st && st.text ? st : me.text || me.title ? me : null, y = bottom + 3, room = PH - IN - 5 - y;
      if (say) { if (room > 4 && voice(c, pack, say, IN, y, W, room, { pt: 9, min: 9 }).cut) notes.push('The words on page ' + pg.n + ' are longer than the space.'); }
      else if (signs(pack, person(pack, i.by))) mark(c, person(pack, i.by), IN, y, 4.2);
      folio(c, pg.n);
    } else if (pg.type === 'across') {
      i = item(pack, pg.items[0]); var ph = i && img(i.id);
      if (ph) { c.save(); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); fitImage(c, ph, pg.side === 'left' ? 5 : 5 - PW, 5, 2 * PW - 10, PH - 10); c.restore(); }
      else notes.push('A photo could not be read.');
    } else if (pg.type === 'rings') {
      var l = pg.items.map(function (id) { return item(pack, id); }).filter(Boolean).map(function (x) { return spoken(pg, x); }), snd = l.filter(function (x) { return x.sound; }), drw = l.filter(function (x) { return x.kind === 'drawing'; })[0];
      head(c, 'What it sounded like', ''); hr = null;
      if (drw && snd.length === 1) { // the drawing laid over the ring of the sound
        drawRing(c, snd[0].sound.peaks, PW / 2, 47, 30, '#B9B4AA', 1.1);
        if (drw.ink) drawInk(c, drw.ink, IN + 4, 20, W - 8, 54); else if (img(drw.id)) fitImage(c, img(drw.id), IN + 4, 20, W - 8, 54);
        cap(snd[0], 82);
      } else {
        var slots = l.length, hh = 80 / Math.max(1, slots), r = Math.min(27, hh / 2 - 3.2);
        l.forEach(function (x, n) {
          var cy = 13 + hh * n + r + 0.5, cx = slots === 1 ? PW / 2 : n % 2 ? PW - IN - r : IN + r;
          if (x.sound) drawRing(c, x.sound.peaks, cx, cy, r); else if (x.ink) drawInk(c, x.ink, cx - r, cy - r, 2 * r, 2 * r); else if (img(x.id)) fitImage(c, img(x.id), cx - r, cy - r, 2 * r, 2 * r);
          if (slots === 1) cap(x, cy + r + 4); else side(x, n % 2 ? IN : IN + 2 * r + 3, cy, W - 2 * r - 3, n % 2);
        });
      }
      folio(c, pg.n);
    } else if (pg.type === 'words') {
      var v = pg.items.map(function (id) { return item(pack, id); }).filter(Boolean).map(function (x) { return spoken(pg, x); }).filter(function (x) { return x.text || x.title; }), each = (PH - 2 * IN - 5) / v.length;
      v.forEach(function (x, n) {
        var yy = IN + n * each; rule(c, IN, yy, W);
        var big = (x.text || '').length < 90 && v.length === 1;
        if (voice(c, pack, x, IN, yy + 3, W, each - 6, { pt: big ? 15 : 9.5, min: 9, weight: big ? 600 : 500, lead: big ? 1.2 : 1.38 }).cut) notes.push('The words on page ' + pg.n + ' are longer than the space. Shorten them in the Journal, or let the end go.');
      });
      folio(c, pg.n);
    } else if (pg.type === 'open') { // an empty page is an instruction for a pen
      rule(c, IN, IN, W); block(c, pg.ask || 'Draw here.', IN, IN + 3, W * 0.8, 20, { pt: 12, min: 9, weight: 600, lead: 1.15 }); folio(c, pg.n);
    } else if (pg.type === 'colophon') {
      var lines = [], by = {}; pack.items.forEach(function (x) { by[x.kind] = (by[x.kind] || 0) + 1; });
      rule(c, IN, IN, W); var y8 = IN + 3 + block(c, pack.title, IN, IN + 3, W, 14, { pt: 14, min: 10, weight: 700, lead: 1.05 }).h + 1.5;
      lines.push(pack.when);
      pack.people.forEach(function (p) { var d = pack.walk.km.filter(function (k) { return k.by === p.id; })[0]; if (p.name || pack.people.length > 1) lines.push({ p: p, t: (p.name && p.name.length > 1 ? p.name : '') + (d && d.km >= 0.1 ? (p.name && p.name.length > 1 ? ', ' : '') + 'about ' + d.km.toFixed(1) + ' km' : '') }); });
      lines.push('Kept: ' + [['photo', 'photo'], ['sound', 'sound'], ['words', 'note'], ['drawing', 'drawing']].filter(function (k) { return by[k[0]]; }).map(function (k) { return plural(by[k[0]], k[1]); }).join(', ') + '.');
      var ac = pack.pages[3].type === 'across' && item(pack, pack.pages[3].items[0]); if (ac) ac = spoken(pack.pages[3], ac); if (ac) lines.push('Pages 4 and 5: ' + [(ac.title || ac.text.split('\n')[0].slice(0, 80)).replace(/[.\s]+$/, ''), ac.place && ac.place.name, Z.clock(ac.at)].filter(Boolean).join(', ') + '.');
      if (pack.walk.lines.length) lines.push('The line on the cover is the walk between what was kept, north up. It leaves out 200\u00A0m around where each day began and ended.');
      lines.forEach(function (t) {
        if (t.p) { mark(c, t.p, IN, y8, 4.2); if (t.t) lineText(c, t.t, IN + 6, y8 + 3.2, W - 6, 9, 500); y8 += 6; return; }
        y8 += block(c, t, IN, y8, W, 20, { pt: 9, min: 9 }).h + 1.4;
      });
      lineText(c, 'Copy', IN, 82, 12, 9, 600); lineText(c, 'of', IN + 25, 82, 8, 9, 600); c.fillStyle = INK; c.fillRect(IN + 8, 82.4, 15, 0.2); c.fillRect(IN + 29, 82.4, 15, 0.2);
      block(c, 'If you found this, it is yours. Pass it on.', IN, 84.5, W, 5, { pt: 9, min: 9 });
      var osm = '\u00A9 OpenStreetMap contributors', credit = [pack.plate && !pack.walk.lines.length ? pack.plate.credit : '', pack.shown ? 'Place names and map positions: ' + osm + ' (ODbL).' : ''].filter(Boolean);
      if (credit.length) block(c, credit.join(' '), IN, 88.8, W, 9, { pt: 6, min: 6, weight: 600, lead: 1.3 });
    }
    return notes;
    function cap(x, y) { lineText(c, [Z.clock(x.at), x.sound ? Z.mmss(x.sound.seconds) + ' min' : '', x.place ? x.place.name : ''].filter(Boolean).join('  '), IN, y + 2.6, W, 9, 600); if (x.title || x.text) block(c, x.title || x.text, IN, y + 5, W, 9, { pt: 9, min: 9 }); }
    function side(x, sx, cy, w, right) { block(c, [Z.clock(x.at) + (x.sound ? '  ' + Z.mmss(x.sound.seconds) + ' min' : ''), x.title || x.text || ''].filter(Boolean).join('\n'), sx, cy - 4, w, 16, { pt: 9, min: 9, align: right ? 'right' : 'left' }); }
  }

  // The back of the sheet: the whole walk as one drawing. Photos are discs in the colour of their hour, sounds are their rings.
  // The number on a point is the page it is printed on; what is on no page has none.
  function drawBack(c, pack) {
    var W = 297, H = 210, m = 10, page = {}; pack.pages.forEach(function (g) { g.items.forEach(function (id) { page[id] = page[id] || g.n; }); });
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
    var to = drawWalk(c, pack.walk, m + 22, m + 20, W - 2 * m - 44, H - 2 * m - 66, pencil(INK), 0.9), seen = [];
    if (to && pack.people.length > 1) Z.ends(pack.walk, to, 6, 9).forEach(function (e) { mark(c, person(pack, e.by), e.x - 3, e.y - 3, 6); seen.push([e.x, e.y, 3.4]); });
    if (to) pack.items.forEach(function (i) {
      if (!i.xy || i.role) return; var a = to(i.xy), k = 0;
      while (k < 40 && seen.some(function (s) { return Math.hypot(s[0] - a[0], s[1] - a[1]) < s[2] + (i.sound ? 9 : 4.2); })) { k++; a = [to(i.xy)[0] + Math.cos(k * 2.4) * k * 2.2, to(i.xy)[1] + Math.sin(k * 2.4) * k * 2.2]; } // things kept in one place open like a flower
      if (i.sound && i.sound.peaks.length) { var r = Math.min(16, 7 + Math.sqrt(i.sound.seconds || 1)); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(a[0], a[1], r * 0.98, 0, 7); c.fill(); drawRing(c, i.sound.peaks, a[0], a[1], r); seen.push([a[0], a[1], r]); numberAt(page[i.id], a, 7, INK); return; }
      if (i.kind === 'words') { c.fillStyle = '#FFFFFF'; c.strokeStyle = INK; c.lineWidth = 0.35; c.beginPath(); c.rect(a[0] - 3.4, a[1] - 3.4, 6.8, 6.8); c.fill(); c.stroke(); numberAt(page[i.id], a, 7.5, INK); }
      else { var hr = hourOf(i.hour) || { field: '#FFFFFF', ink: INK }; c.fillStyle = hr.field; c.strokeStyle = INK; c.lineWidth = 0.35; c.beginPath(); c.arc(a[0], a[1], 4, 0, 7); c.fill(); c.stroke(); numberAt(page[i.id], a, 8, hr.ink); }
      seen.push([a[0], a[1], 4]);
    });
    block(c, pack.title, m, H - m - 24, 190, 16, { pt: 44, min: 20, weight: 700, lead: 1 });
    lineText(c, pack.when, m, H - m - 1.5, 120, 11, 500);
    var x = W - m, used = {}; pack.items.forEach(function (i) { if (i.hour && (i.kind === 'photo')) used[i.hour] = 1; });
    Object.keys(Z.HOURS).reverse().forEach(function (k) { if (!used[k]) return; font(c, 500, 9); var w = c.measureText(Z.HOURS[k].name).width; lineText(c, Z.HOURS[k].name, x - w, H - m - 1.5, w + 1, 9, 500); c.fillStyle = hourOf(k).field; c.strokeStyle = INK; c.lineWidth = 0.3; c.beginPath(); c.arc(x - w - 4, H - m - 2.6, 2, 0, 7); c.fill(); c.stroke(); x -= w + 11; });
    lineText(c, 'Map positions: \u00A9 OpenStreetMap contributors (ODbL)', W - m - 80, H - m - 8, 80, 6, 500, MUTE, 'right');
    function numberAt(n, a, pt, ink) { if (!n) return; font(c, 600, pt); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), a[0], a[1] + 0.1); c.textAlign = 'left'; }
  }

  // ------------------------------------------------------------------ the sheet as a PDF at 300 dots per inch
  function canvasOf(w, h) { var k = document.createElement('canvas'); k.width = w; k.height = h; return k; }
  function jpeg(k) { return new Promise(function (res, rej) { k.toBlob(function (b) { if (!b) { rej(new Error('The phone ran out of memory for the page. Close other apps and try again.')); return; } b.arrayBuffer().then(res, rej); }, 'image/jpeg', 0.92); }); }
  function renderSheet(pack, dpi, say) {
    var s = dpi / 25.4, k = canvasOf(Math.round(297 * s), Math.round(210 * s)), c = k.getContext('2d'), notes = [];
    if (!c) return Promise.reject(new Error('This phone cannot draw a page this large.'));
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, k.width, k.height);
    return Z.panels(297, 210).sort(function (a, b) { return a.n - b.n; }).reduce(function (p, box) {
      return p.then(function () {
        if (say) say(box.n);
        var pg = pack.pages[box.n - 1], need = pg.items.filter(function (id) { var i = item(pack, id); return i && (i.kind === 'photo' || (i.kind === 'drawing' && !i.ink)); }), got = {};
        return need.reduce(function (q2, id) { return q2.then(function () { return bitmap(id, 'main').then(function (b) { got[id] = b; }); }); }, Promise.resolve()).then(function () {
          c.save(); c.scale(s, s);
          if (box.turned) { c.translate(box.x + box.w, box.y + box.h); c.rotate(Math.PI); } else c.translate(box.x, box.y);
          notes = notes.concat(drawPage(c, pack, pg, function (id) { return got[id] || null; }));
          c.restore(); Object.keys(got).forEach(function (id) { if (got[id] && got[id].close) got[id].close(); });
        });
      });
    }, Promise.resolve()).then(function () {
      // where to cut: short marks on the middle fold, small enough to vanish in the spine
      var cut = Z.cutLine(297, 210); c.save(); c.scale(s, s); c.strokeStyle = '#8E877B'; c.lineWidth = 0.15; c.setLineDash([1, 1.5]); c.beginPath(); c.moveTo(cut.x0, cut.y); c.lineTo(cut.x1, cut.y); c.stroke(); c.restore();
      return jpeg(k).then(function (buf) { var out = { buf: buf, w: k.width, h: k.height, notes: notes }; k.width = k.height = 1; return out; });
    });
  }
  function renderBack(pack, dpi) {
    var s = dpi / 25.4, k = canvasOf(Math.round(297 * s), Math.round(210 * s)), c = k.getContext('2d'); c.scale(s, s); drawBack(c, pack);
    return jpeg(k).then(function (buf) { var out = { buf: buf, w: k.width, h: k.height }; k.width = k.height = 1; return out; });
  }
  // A plain PDF: one JPEG per A4 landscape page, so any copy shop prints it at the right size.
  function pdf(pages, title) {
    var enc = new TextEncoder(), parts = [], size = 0, at = [], W = 841.89, H = 595.276;
    var put = function (x) { var u = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); parts.push(u); size += u.length; };
    var obj = function (n, body) { at[n] = size; put(n + ' 0 obj\n' + body + '\nendobj\n'); };
    var hex = 'FEFF' + Array.prototype.map.call(title, function (ch) { return ('000' + ch.charCodeAt(0).toString(16)).slice(-4).toUpperCase(); }).join('');
    put('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None /Duplex /DuplexFlipShortEdge >> >>');
    obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(function (p, i) { return 4 + i * 3 + ' 0 R'; }).join(' ') + '] >>');
    obj(3, '<< /Title <' + hex + '> /Creator (Altair) >>');
    pages.forEach(function (p, i) {
      var n = 4 + i * 3, cs = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
      obj(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + (n + 1) + ' 0 R >> >> /Contents ' + (n + 2) + ' 0 R >>');
      at[n + 1] = size; put(n + 1 + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.buf.byteLength + ' >>\nstream\n'); put(p.buf); put('\nendstream\nendobj\n');
      obj(n + 2, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
    });
    var x = size, N = 4 + pages.length * 3; put('xref\n0 ' + N + '\n0000000000 65535 f \n');
    for (var i = 1; i < N; i++) put(('000000000' + at[i]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + N + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }

  // ------------------------------------------------------------------ the zine pack: a stored ZIP (photos and sounds are compressed already)
  var CRC = null;
  function crc32(u) {
    if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var v = n; for (var b = 0; b < 8; b++) v = v & 1 ? 0xEDB88320 ^ (v >>> 1) : v >>> 1; CRC[n] = v >>> 0; } }
    var r = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) r = CRC[(r ^ u[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var enc = new TextEncoder(), out = [], dir = [], off = 0, d = new Date();
    var dt = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dd = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
    files.forEach(function (f) {
      var name = enc.encode(f.name), u = new Uint8Array(f.buf), crc = crc32(u);
      var rec = function (central) { // the shared part of the local and the central record
        var v = new DataView(new ArrayBuffer(central ? 46 : 30)), p = central ? 6 : 4;
        v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) v.setUint16(4, 20, true);
        v.setUint16(p, 20, true); v.setUint16(p + 2, 0x0800, true); v.setUint16(p + 6, dt, true); v.setUint16(p + 8, dd, true); v.setUint32(p + 10, crc, true); v.setUint32(p + 14, u.length, true); v.setUint32(p + 18, u.length, true); v.setUint16(p + 22, name.length, true);
        if (central) v.setUint32(42, off, true); return v.buffer;
      };
      out.push(rec(false), name, u); dir.push(rec(true), name); off += 30 + name.length + u.length;
    });
    var ds = dir.reduce(function (a, x) { return a + x.byteLength; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true);
    return new Blob(out.concat(dir, [e.buffer]), { type: 'application/zip' });
  }
  function readme(pack) {
    return ['ZINE PACK: ' + pack.title + ', ' + pack.when, '', 'Made on the phone by Altair. Nothing was uploaded.', '',
      'pack.json   everything in order: who, when, where, words, settings, pairs, the walk, and the eight pages as you chose them',
      'media/      photos and drawings (JPEG, PNG), sounds (M4A), and two kinds of SVG: the ring of each sound and the strokes of each drawing',
      'walk.svg    the walk as one line, no streets', '',
      pack.places === 'exact' ? 'PRIVATE: this pack holds exact positions. Keep it for yourselves. To give it to someone, make it again with "Areas only".' : 'This pack holds areas and cities, no exact positions, and nothing of the walk within 200 m of where each day began and ended. Sentences with a telephone number, an email address or a link are left out.', '',
      'The photos are the 2048 pixel copies from the Journal: fine for zine pages. For wall prints use the originals; pack.json names each one and the minute it was taken.',
      'The format is open and described in FORMAT.md of the zine tool. Any program that reads JSON can use it.', ''].join('\r\n');
  }
  function hexOf(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function makePackZip(places, say) {
    // For us: full names. To give away: only what the person chose for paper (initials unless they chose otherwise).
    var pack = build(places === 'area' ? {} : { places: 'exact', names: 'names' }), enc = new TextEncoder(), files = [], missing = 0;
    if (places === 'area') pack.items = pack.items.map(function (i) { return Object.assign({}, i, { title: RULE.clean(i.title), text: RULE.clean(i.text) }); });
    return pack.items.reduce(function (p, i, n) {
      return p.then(function () {
        if (say) say(n + 1, pack.items.length);
        if (i.sound && i.art) files.push({ name: i.art, buf: enc.encode(Z.ringSvg(i.sound.peaks)).buffer });
        if (i.ink && i.art) files.push({ name: i.art, buf: enc.encode(Z.inkSvg(i.ink)).buffer });
        if (!i.file) return null;
        return media(i.id, 'main').then(function (m) {
          if (!m) { missing++; delete i.file; return null; }
          files.push({ name: i.file, buf: m.buf }); i.bytes = m.buf.byteLength;
          return window.crypto && crypto.subtle ? crypto.subtle.digest('SHA-256', m.buf).then(function (h) { i.sha256 = hexOf(h); }) : null;
        });
      });
    }, Promise.resolve()).then(function () {
      files.unshift({ name: 'README.txt', buf: enc.encode(readme(pack)).buffer }, { name: 'pack.json', buf: enc.encode(JSON.stringify(pack, function (k, v) { return k.charAt(0) === '_' || k === 'plate' || k === 'could' || k === 'shown' ? undefined : v; }, 1)).buffer });
      if (pack.walk.lines.length) files.push({ name: 'walk.svg', buf: enc.encode(Z.lineSvg(pack.walk)).buffer });
      var bad = Z.checkPack(pack); if (bad.length) throw new Error('The pack did not pass its own check: ' + bad[0]);
      return { blob: zip(files), files: files.length, missing: missing, pack: pack };
    });
  }

  // ------------------------------------------------------------------ share or download
  function fileTag() { return M.scope.replace(/^(week|city|p)-/, '') || 'zine'; }
  function give(blob, name, done) {
    var file = window.File ? new File([blob], name, { type: blob.type }) : null;
    var dl = function () { var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 60000); done('Saved as ' + name + '.'); };
    if (!file || !navigator.canShare || !navigator.canShare({ files: [file] })) { dl(); return; }
    navigator.share({ files: [file] }).then(function () { done('Shared.'); }, function (e) { if (e && e.name === 'AbortError') done('Not shared. It is still ready.'); else dl(); });
  }

  // ------------------------------------------------------------------ screens
  function header(title, meta, back) { return '<a class="back" href="' + back[0] + '">' + esc(back[1]) + '</a><h1>' + esc(title) + '</h1>' + (meta ? '<p class="zn-meta">' + meta + '</p>' : ''); }
  function counts(pack) { var n = { photo: 0, sound: 0, words: 0, drawing: 0 }; pack.items.forEach(function (i) { n[i.kind]++; }); return [[n.photo, 'photo'], [n.sound, 'sound'], [n.words, 'note'], [n.drawing, 'drawing']].filter(function (x) { return x[0]; }).map(function (x) { return plural(x[0], x[1]); }).join(', '); }
  function paint(cv, pack, n, run) {
    var pg = pack.pages[n - 1], w = cv.clientWidth || 170, dpr = Math.min(3, window.devicePixelRatio || 1), s = w * dpr / PW;
    cv.width = Math.round(PW * s); cv.height = Math.round(PH * s);
    var which = w > 240 ? 'main' : 'thumb', need = pg.items.filter(function (id) { var i = item(pack, id); return i && (i.kind === 'photo' || (i.kind === 'drawing' && !i.ink)); });
    return Promise.all(need.map(function (id) { return bitmap(id, which).then(function (b) { return [id, b]; }); })).then(function (l) {
      if (run !== M.run) return []; var got = {}; l.forEach(function (x) { got[x[0]] = x[1]; });
      var c = cv.getContext('2d'); c.setTransform(s, 0, 0, s, 0, 0); var notes = drawPage(c, pack, pg, function (id) { return got[id] || null; });
      cv.classList.add('zn-on'); if (which === 'main') l.forEach(function (x) { if (x[1] && x[1].close) x[1].close(); });
      return notes;
    });
  }
  var WHAT = { cover: 'the cover', view: 'a view', across: 'one photo across two pages', rings: 'the sounds', words: 'the words', open: 'an empty page for a pen', colophon: 'the back' };
  function pageLabel(pack, n) { var pg = pack.pages[n - 1], i = pg.items.length ? item(pack, pg.items[0]) : null; return 'Page ' + n + ', ' + WHAT[pg.type] + (i ? ', ' + i.kind + ' at ' + Z.clock(i.at) : ''); }
  function say(t) { var s = q('#zn-say'); if (s) s.textContent = t; }

  // Paper travels further than the phone. Asked once for each photo, before a sheet or a pack to give away is made; the answer stays on this phone.
  function photosOn(pack) { return [].concat.apply([], pack.pages.map(function (p) { return p.items; })).filter(function (id, i, a) { var x = item(pack, id); return a.indexOf(id) === i && x && x.kind === 'photo'; }); }
  function askFaces(ids, go) {
    var ok = {}; try { (JSON.parse(localStorage.getItem('pz-faces') || '[]') || []).forEach(function (x) { ok[x] = 1; }); } catch (e) { /* ask again */ }
    var left = ids.filter(function (id) { return !ok[id] && !(M.faces || {})[id]; }); if (!left.length) { go(); return; }
    var box = q('#zn-ask'), make = q('#zn-make'), close = function () { box.hidden = true; make.hidden = false; }; say(''); box.hidden = false; make.hidden = true; q('#zn-asks').focus({ preventScroll: true });
    q('#zn-face-no').onclick = function () { M.faces = M.faces || {}; left.forEach(function (id) { ok[id] = M.faces[id] = 1; }); try { localStorage.setItem('pz-faces', JSON.stringify(Object.keys(ok).slice(-2000))); } catch (e) { /* asked again next time */ } close(); go(); };
    q('#zn-face-yes').onclick = function () { close(); say('Tap their page and choose another photo, or leave it empty.'); };
  }
  function renderHome(then) {
    var list = scopes();
    if (!list.length) {
      M.root.innerHTML = header('Make a zine', '', ['#/journal', 'Journal']) + '<p class="zn-statement">One sheet of paper, three folds, one cut: eight small pages from your day.</p><p>Keep a photo, a sound or a line in the Journal first. One is enough: the empty pages are for a pen.</p><a class="zn-btn zn-primary" href="#/journal">Open the Journal</a>';
      return;
    }
    if (!list.some(function (s) { return s.id === M.scope; })) M.scope = (list.filter(function (s) { return /^\d/.test(s.id); })[0] || list[0]).id;
    if (waits(function () { renderHome(then); })) return;
    var pack = M.pack = build(), ed = curEdit(), run = ++M.run, names = ed.names || 'initials';
    var cell = function (n) { var fixed = n === 1 || n === 8; return (fixed ? '<span class="zn-pg" role="img" aria-label="' + esc(pageLabel(pack, n)) + '">' : '<a class="zn-pg" href="' + M.base + '/page/' + n + '" aria-label="' + esc(pageLabel(pack, n)) + '. Change it">') + '<canvas data-page="' + n + '"></canvas>' + (fixed ? '</span>' : '</a>'); };
    M.root.innerHTML = header('Make a zine', 'From ' + esc(counts(pack)) + '. One sheet of A4.', M.from ? [M.from, 'Make'] : ['#/journal', 'Journal']) +
      '<div class="zn-chips" role="group" aria-label="What goes in">' + list.map(function (s) { return '<button type="button" class="zn-chip" data-scope="' + esc(s.id) + '" aria-pressed="' + (s.id === M.scope) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' +
      '<div class="zn-book"><div class="zn-spread">' + cell(8) + cell(1) + '</div>' + [[2, 3], [4, 5], [6, 7]].map(function (s) { return '<div class="zn-spread">' + cell(s[0]) + cell(s[1]) + '</div>'; }).join('') + '</div>' +
      '<p class="zn-quiet" id="zn-notes" hidden></p>' +
      '<p>Tap a page to change it. Print an empty one and fill it with a pen, a ticket, a sugar paper.</p>' +
      '<input class="zn-input" id="zn-title" type="text" aria-label="Title" maxlength="60" autocomplete="off" placeholder="' + esc(Z.makePack(M.J, { scope: M.scope }).title) + '" value="' + esc(ed.title || '') + '">' +
      '<span class="zn-lbl" id="zn-nl">Your names on paper</span><div class="zn-seg" role="group" aria-labelledby="zn-nl">' + [['names', 'Names'], ['initials', 'Initials'], ['none', 'Marks only']].map(function (x) { return '<button type="button" data-names="' + x[0] + '" aria-pressed="' + (names === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (pack.could ? '<span class="zn-lbl" id="zn-wl">The walk and the places, on paper</span><div class="zn-seg" role="group" aria-labelledby="zn-wl">' + [['', 'Leave out'], ['1', 'Show']].map(function (x) { return '<button type="button" data-where="' + x[0] + '" aria-pressed="' + (!!ed.where === !!x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
      '<details class="zn-more"><summary>Print and fold it</summary><ol><li>Any copy shop: "A4, colour, both sides, flip on the short edge, 100 percent, not fit to page". Page 1 alone is enough if they only print one side.</li><li>Fold it in half three times and open it again: the creases make eight boxes.</li><li>Fold it once so the two short edges meet. Cut along the dotted line, from the fold to the next crease, and stop there.</li><li>Open it. Fold it the long way, printed side out, and push the two ends towards each other until the middle opens like a cross.</li><li>Close the pages around the cover. Number it: copy 1 of 3. Keep one, post one home, leave one behind.</li></ol></details>' +
      '<details class="zn-more"><summary>Zine pack, for the big ones at home</summary><p>One ZIP of everything above, for the A5 zines, the wall map and the scroll edition on a computer.</p>' +
      '<div class="zn-row2"><button type="button" class="zn-btn" data-pack="exact">For us: exact places</button><button type="button" class="zn-btn" data-pack="area">To give away: areas only</button></div><p class="zn-quiet" id="zn-packsay" role="status"></p></details>' +
      '<div class="zn-bar"><p class="zn-say" id="zn-say" role="status"></p><div id="zn-ask" hidden><p class="zn-say" id="zn-asks" tabindex="-1">Is anyone recognisable who has not said yes?</p><div class="zn-row2"><button type="button" class="zn-btn" id="zn-face-yes">Yes</button><button type="button" class="zn-btn zn-primary" id="zn-face-no">No, go on</button></div></div><button type="button" class="zn-btn zn-primary" id="zn-make">Make the sheet</button></div>';
    var chosen = q('.zn-chip[aria-pressed="true"]'); if (chosen) chosen.parentNode.scrollLeft = chosen.offsetLeft - chosen.parentNode.offsetLeft - 20;
    fontsReady().then(function () {
      if (run !== M.run) return null;
      return Promise.all(qa('canvas[data-page]').map(function (cv) { return paint(cv, pack, +cv.getAttribute('data-page'), run); }));
    }).then(function (all) { if (!all || run !== M.run) return; var n = [].concat.apply([], all).filter(function (x, i, a) { return a.indexOf(x) === i; }), p = q('#zn-notes'); if (n.length && p) { p.hidden = false; p.textContent = n.join(' '); } });
    qa('[data-scope]').forEach(function (b) { on(b, 'click', function () { M.scope = b.getAttribute('data-scope'); var y = window.scrollY; qa('[data-scope]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); renderHome(function () { window.scrollTo(0, y); var f = q('[data-scope="' + CSS.escape(M.scope) + '"]'); if (f) f.focus({ preventScroll: true }); }); }); });
    qa('[data-names]').forEach(function (b) { on(b, 'click', function () { var y = window.scrollY; keepEdit({ names: b.getAttribute('data-names') }); renderHome(); window.scrollTo(0, y); var f = q('[data-names="' + b.getAttribute('data-names') + '"]'); if (f) f.focus({ preventScroll: true }); }); });
    qa('[data-where]').forEach(function (b) { on(b, 'click', function () { var y = window.scrollY, v = b.getAttribute('data-where'); keepEdit({ where: !!v }); renderHome(); window.scrollTo(0, y); var f = q('[data-where="' + v + '"]'); if (f) f.focus({ preventScroll: true }); }); });
    var ready = null, busy = false, make = q('#zn-make');
    // A new title repaints the pages in place: redrawing the whole screen here would swallow the tap that ended the typing.
    on(q('#zn-title'), 'input', function (ev) {
      keepEdit({ title: ev.target.value.trim() }); if (ready && !busy) { ready = null; make.textContent = 'Make the sheet'; say(''); }
      clearTimeout(M.titleT); M.titleT = setTimeout(function () { if (run !== M.run) return; var fresh = build(); qa('canvas[data-page="1"], canvas[data-page="8"]').forEach(function (cv) { paint(cv, fresh, +cv.getAttribute('data-page'), run); }); }, 250);
    });
    on(make, 'click', function () {
      if (busy) return;
      if (ready) { give(ready.blob, ready.name, say); return; }
      askFaces(photosOn(build()), makeIt);
    });
    function makeIt() {
      busy = true; make.disabled = true; say('Drawing page 1 of 8');
      var fresh = build();
      fontsReady().then(function () { return renderSheet(fresh, 300, function (n) { if (run === M.run) say('Drawing page ' + n + ' of 8'); }); })
        .then(function (front) { return (fresh.walk.lines.length ? renderBack(fresh, 300) : Promise.resolve(null)).then(function (back) { return { blob: pdf(back ? [front, back] : [front], fresh.title), pages: back ? '2 pages' : '1 page', name: 'zine-' + fileTag() + '.pdf' }; }); })
        .then(function (r) { ready = r; if (run !== M.run) return; busy = false; make.disabled = false; make.textContent = 'Share the PDF'; say('Ready: ' + r.pages + ' of A4, ' + mb(r.blob.size) + '. It is still only on this phone.'); },
          function (e) { busy = false; if (run !== M.run) return; make.disabled = false; say('Could not make it: ' + (e && e.message || e)); });
    }
    qa('[data-pack]').forEach(function (b) {
      var made = null, label = b.textContent;
      on(b, 'click', function () {
        var line = q('#zn-packsay'), kind = b.getAttribute('data-pack');
        if (made) { give(made.blob, 'zine-pack-' + fileTag() + (kind === 'area' ? '-areas' : '') + '.zip', function (t) { if (line) line.textContent = t; }); return; }
        if (kind === 'area') { askFaces(build().items.filter(function (i) { return i.kind === 'photo'; }).map(function (i) { return i.id; }), pack2); return; }
        pack2();
        function pack2() {
        qa('[data-pack]').forEach(function (x) { x.disabled = true; });
        makePackZip(kind, function (n, of) { if (run === M.run) line.textContent = 'Packing ' + n + ' of ' + of; }).then(function (r) {
          if (run !== M.run) return; made = r; b.textContent = 'Share it'; line.textContent = 'Ready: ' + plural(r.files, 'file') + ', ' + mb(r.blob.size) + (r.missing ? '. ' + plural(r.missing, 'entry', 'entries') + ' came without a photo or sound file' : '') + '. It is still only on this phone.';
        }, function (e) { if (run === M.run) { b.textContent = label; line.textContent = 'Could not pack it: ' + (e && e.message || e); } }).then(function () { qa('[data-pack]').forEach(function (x) { x.disabled = false; }); });
        }
      });
    });
    if (then) then();
  }

  function renderPage(n) {
    if (!M.scope || !M.J.entries.length) { location.replace(M.base); return; }
    if (waits(function () { renderPage(n); })) return;
    var pack = M.pack = build(), pg = pack.pages[n - 1], run = ++M.run;
    if (!pg || n < 2 || n > 7) { location.replace(M.base); return; }
    var many = pg.type === 'rings' || pg.type === 'words', ch = Z.choices(pack, n), across = pg.type === 'across';
    M.root.innerHTML = header(across ? 'Pages 4 and 5' : 'Page ' + n, '', [M.base, 'Make a zine']) +
      '<div class="zn-spread' + (across ? '' : ' zn-one') + '">' + (across ? [4, 5] : [n]).map(function (x) { return '<span class="zn-pg" role="img" aria-label="' + esc(pageLabel(pack, x)) + '"><canvas data-page="' + x + '"></canvas></span>'; }).join('') + '</div>' +
      '<p class="zn-quiet" id="zn-notes" role="status"></p>' +
      '<div class="zn-row2"><button type="button" class="zn-btn" id="zn-empty">' + (pg.type === 'open' ? 'Fill it for me' : 'Leave it empty') + '</button><a class="zn-btn zn-primary" href="' + M.base + '">Done</a></div>' +
      (ch.length ? '<h2>' + (many ? 'Choose' : 'Put another one here') + '</h2>' + (pg.type === 'words' || pg.type === 'rings' ? '<div class="zn-rows">' + ch.map(function (i) { return '<button type="button" class="zn-pick" data-id="' + esc(i.id) + '" aria-pressed="' + (pg.items.indexOf(i.id) >= 0) + '"><b>' + esc(Z.clock(i.at)) + '</b> <span>' + esc((i.title || i.text || (i.sound ? 'Sound, ' + Z.mmss(i.sound.seconds) : 'Drawing')).slice(0, 90)) + '</span></button>'; }).join('') + '</div>'
        : '<div class="zn-grid">' + ch.map(function (i) { return '<button type="button" class="zn-frame" data-id="' + esc(i.id) + '" aria-pressed="' + (pg.items.indexOf(i.id) >= 0) + '" aria-label="' + esc(i.kind + ' ' + i.n + ', ' + Z.clock(i.at) + (i.title ? ', ' + i.title : '')) + '"><canvas data-thumb="' + esc(i.id) + '"></canvas><span>' + i.n + '</span></button>'; }).join('') + '</div>') : '');
    fontsReady().then(function () { return Promise.all(qa('canvas[data-page]').map(function (cv) { return paint(cv, pack, +cv.getAttribute('data-page'), run); })); }).then(function (a) { if (run === M.run && q('#zn-notes')) q('#zn-notes').textContent = [].concat.apply([], a).join(' '); });
    qa('canvas[data-thumb]').forEach(function (cv) { bitmap(cv.getAttribute('data-thumb'), 'thumb').then(function (b) { if (!b || run !== M.run) return; var w = cv.width = 220, h = cv.height = 147, k = Math.max(w / b.width, h / b.height); cv.getContext('2d').drawImage(b, (w - b.width * k) / 2, (h - b.height * k) / 2, b.width * k, b.height * k); cv.classList.add('zn-on'); }); });
    var keep = function () { var ed = curEdit(), mine = (ed.pages || []).filter(function (p) { return across ? p.n !== 4 && p.n !== 5 : p.n !== n; }); (across ? [4, 5] : [n]).forEach(function (x) { mine.push(pack.pages[x - 1]); }); keepEdit({ pages: mine, empty: (ed.empty || []).filter(function (x) { return across ? x !== 4 && x !== 5 : x !== n; }) }); };
    qa('[data-id]').forEach(function (b) { on(b, 'click', function () { var id = b.getAttribute('data-id'), y = window.scrollY; Z.setPage(pack, n, id); keep(); renderPage(n); window.scrollTo(0, y); var f = q('[data-id="' + CSS.escape(id) + '"]'); if (f) f.focus({ preventScroll: true }); }); });
    on(q('#zn-empty'), 'click', function () {
      var ed = curEdit(), off = (across ? [4, 5] : [n]);
      if (pg.type === 'open') { keepEdit({ pages: (ed.pages || []).filter(function (p) { return off.indexOf(p.n) < 0; }), empty: (ed.empty || []).filter(function (x) { return off.indexOf(x) < 0; }) }); }
      else keepEdit({ pages: (ed.pages || []).filter(function (p) { return off.indexOf(p.n) < 0; }), empty: (ed.empty || []).concat(off) });
      renderPage(n);
    });
  }

  function render() {
    if (!M.root || !M.root.isConnected) return;
    var p = M.path.split('/').filter(Boolean);
    // The address chooses on arrival only: back from a page, the choice made here stays.
    if (/^\d{4}-\d{2}-\d{2}$/.test(p[0] || '')) { if (M.arrived) M.scope = p[0]; M.path = ''; }   // #/zine/2026-12-23 opens on that day, if something is kept from it
    else if (p[0] === 'wall') { if (M.arrived) M.scope = (scopes()[0] || { id: '' }).id; M.path = ''; }   // from Everything: the widest choice there is
    if (p[0] === 'page' && +p[1]) renderPage(+p[1]); else renderHome();
    named();
  }
  function named() { var h = M.root.querySelector('h1'); if (h) document.title = h.textContent + ' | Altair'; }
  function getJson(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function mount(el, opts) {
    if (!el) throw new Error('PocketZine.mount needs an element');
    opts = opts || {}; M.base = opts.base || '#/zine'; M.path = String(opts.path || '');
    // Make opens the zine from a day's piece, or from its wall (.../wall): Back returns there, also after a page was changed. From anywhere else it is the Journal.
    if (/^(\d{4}-\d{2}-\d{2}\/)?wall$/.test(M.path)) M.from = '#/make'; else if (/^\d{4}-\d{2}-\d{2}$/.test(M.path)) M.from = '#/make/' + M.path; else if (!M.path && !/^page\//.test(M.last || '')) M.from = ''; M.arrived = M.path !== M.last && !/^page\//.test(M.last || ''); M.last = M.path;
    if (M.el !== el || !M.root || !M.root.isConnected) { el.innerHTML = ''; M.root = document.createElement('div'); M.root.className = 'zn'; el.appendChild(M.root); M.el = el; M.root.innerHTML = '<h1>Make a zine</h1><p class="zn-quiet">Opening the journal...</p>'; }
    var first = !M.path, mine = M.root;
    var ready = Promise.all([loadCss(), window.ZineCore ? null : loadScript(abs('zine-core.js')), window.PocketDraw ? null : loadScript(new URL('studio/draw.js', SITE).href), window.PocketPick ? null : loadScript(new URL('studio/pick.js', SITE).href), M.plates ? null : getJson(new URL('studio/plates.json', SITE).href).then(function (d) { M.plates = d; }), window.PocketSun ? null : loadScript(new URL('pocket-sun.js', SITE).href).catch(function () {}), M.duets ? null : getJson(new URL('journal/prompts.json', SITE).href).then(function (d) { M.duets = d || {}; }), M.inv ? null : getJson(new URL('now/invitations.json', SITE).href).then(function (d) { M.inv = d || {}; })])
      .then(function () { Z = window.ZineCore; wear(); return first || !M.J ? readJournal().then(function (j) { M.J = j; M.looked = {}; M.seen = M.seen || {}; }) : null; })
      .then(function () { if (M.root === mine) render(); return api; }, function (e) {
        if (M.root === mine) M.root.innerHTML = '<h1>Make a zine</h1><p>The Journal could not be read just now: ' + esc(e && e.message || e) + '</p><p class="zn-quiet">Nothing was changed. Close the app, open it again and try once more.</p><a class="zn-btn" href="#/journal">Open the Journal</a>';
      });
    return { ready: ready, destroy: unmount };
  }
  function unmount() { M.run++; Object.keys(thumbs).forEach(function (k) { thumbs[k].then(function (b) { if (b && b.close) b.close(); }); }); thumbs = {}; if (M.root) M.root.remove(); M.root = M.el = null; M.J = M.seen = null; M.last = ''; }
  var api = { version: VERSION, mount: mount, unmount: unmount, files: ['pocket-zine.js', 'pocket-zine.css', 'zine-core.js'].map(abs),
    test: { build: function () { return build(); }, sheet: function () { return fontsReady().then(function () { return renderSheet(build(), 300); }); }, back: function () { return renderBack(build(), 300); }, pack: function (p) { return makePackZip(p); }, pdf: pdf } };
  window.PocketZine = api;
})();
