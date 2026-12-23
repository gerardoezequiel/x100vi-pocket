/* Altair: zine core. Pure functions, no screen, no storage, no network. Runs on the phone and in Node.
 * It turns journal entries into a "pocket-zine-pack" (the open format in FORMAT.md) and chooses the eight pages of the evening sheet.
 * Times inside a pack are written as the phone showed them, with their offset, so a zine made in London still says 17:40 in Essaouira. */
(function (root) {
  'use strict';
  var TYPE = 'pocket-zine-pack', SCHEMA = 1;

  // One flat colour per hour of light (EXPERIENCE.md 2.4). The name is always printed too: colour never says it alone.
  var HOURS = {
    dawn: { name: 'Dawn', field: '#F0B3A6', ink: '#121110' },
    golden: { name: 'Golden light', field: '#F5B335', ink: '#121110' },
    day: { name: 'Day', field: '#BFE0EA', ink: '#121110' },
    blue: { name: 'Blue hour', field: '#243B8F', ink: '#F4F1EA' },
    night: { name: 'Night', field: '#1B1836', ink: '#F4F1EA' }
  };
  var CITIES = [
    { id: 'essaouira', name: 'Essaouira', lat: 31.512, lon: -9.766, r: 40 },
    { id: 'marrakesh', name: 'Marrakesh', lat: 31.629, lon: -7.99, r: 40 },
    { id: 'toubkal', name: 'Toubkal', lat: 31.1, lon: -7.92, r: 35 },
    { id: 'london', name: 'London', lat: 51.5074, lon: -0.1278, r: 40 }
  ];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function finite(v) { return typeof v === 'number' && isFinite(v); }
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
  function km(a, b) {
    var R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var x = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.pow(Math.sin(dLon / 2), 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function hasPlace(p) { return !!p && finite(p.lat) && finite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; }
  function cityOf(p) {
    if (!hasPlace(p)) return null;
    var best = null, bd = 1e9;
    CITIES.forEach(function (c) { var d = km(p, c); if (d < c.r && d < bd) { bd = d; best = c; } });
    return best;
  }
  function cityName(id) { var c = CITIES.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ''; }

  // ---- time: a local stamp with offset, "2026-12-21T17:40:00+00:00"
  function stamp(ms) {
    var d = new Date(ms), o = -d.getTimezoneOffset(), s = o < 0 ? '-' : '+'; o = Math.abs(o);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + s + pad(Math.floor(o / 60)) + ':' + pad(o % 60);
  }
  function clock(iso) { return String(iso).slice(11, 16); }
  function dayOf(iso) { return String(iso).slice(0, 10); }
  function dayLong(key) { var p = String(key).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function daySpan(days) {
    if (!days.length) return '';
    var a = days[0].split('-'), b = days[days.length - 1].split('-');
    if (days.length === 1) return +a[2] + ' ' + MONTHS[+a[1] - 1] + ' ' + a[0];
    if (a[1] === b[1] && a[0] === b[0]) return +a[2] + ' to ' + +b[2] + ' ' + MONTHS[+b[1] - 1] + ' ' + b[0];
    return +a[2] + ' ' + MONTHS[+a[1] - 1].slice(0, 3) + ' to ' + +b[2] + ' ' + MONTHS[+b[1] - 1].slice(0, 3) + ' ' + b[0];
  }
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + pad(s % 60); }

  // ---- the light at that moment and place. Without a place there is no claim.
  function hourOf(ms, place, sun) {
    if (!sun || !hasPlace(place)) return null;
    var t = sun.day(ms, place.lat, place.lon);
    if (t.sunrise == null || t.sunset == null) return null;
    if (ms < t.blueStart || ms >= t.blueEnd) return 'night';
    if (ms < t.sunrise) return 'dawn';
    if (ms < t.goldenEnd || (ms >= t.goldenStart && ms < t.sunset)) return 'golden';
    return ms < t.sunset ? 'day' : 'blue';
  }

  // ---- people: the square and the round mark each one picked in the Journal. Whoever set a name first keeps the mark they picked (the Journal's own rule).
  function marked(people) {
    var used = {};
    return people.slice().sort(function (a, b) { return (a.since || 0) - (b.since || 0) || (a.id < b.id ? -1 : 1); }).map(function (p) {
      var k = p.pick === 2 ? 2 : 1; if (used[k]) k = used[3 - k] ? 3 : 3 - k; used[k] = 1;
      return { id: String(p.id || ''), name: str(p.name, 24), mark: k === 1 ? 'square' : k === 2 ? 'round' : 'none' };
    });
  }

  // ---- the walk as one stroke per person: map positions flattened to a box 1000 wide. No streets, no coordinates.
  function flatten(items) {
    var pts = items.filter(function (i) { return !i._off && hasPlace(i._p); });
    if (!pts.length) return { w: 1000, h: 700, at: {}, lines: [] };
    var r = Math.PI / 180, lat0 = pts.reduce(function (s, i) { return s + i._p.lat; }, 0) / pts.length, kx = Math.cos(lat0 * r);
    var X = pts.map(function (i) { return i._p.lon * kx; }), Y = pts.map(function (i) { return -i._p.lat; });
    var x0 = Math.min.apply(null, X), x1 = Math.max.apply(null, X), y0 = Math.min.apply(null, Y), y1 = Math.max.apply(null, Y);
    var min = 0.0027; // about 300 m: a few steps around one square are not blown up into a journey
    var w = Math.max(x1 - x0, min), h = Math.max(y1 - y0, min * 0.7), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = 880 / w, H = Math.round(Math.max(420, Math.min(1400, h * k + 120)));
    if (h * k > H - 120) k = (H - 120) / h;
    var at = {}, by = {}, order = [];
    pts.forEach(function (i, n) {
      var q = [Math.round(500 + (X[n] - cx) * k), Math.round(H / 2 + (Y[n] - cy) * k)];
      at[i.id] = q;
      if (!by[i.by]) { by[i.by] = []; order.push(i.by); }
      var l = by[i.by], last = l[l.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) l.push(q);
    });
    return { w: 1000, h: H, at: at, lines: order.map(function (b) { return { by: b, points: by[b] }; }) };
  }
  // Where each person's mark goes: at both ends of their line, set back by off, never on top of another mark. to() maps the box to the page.
  function ends(walk, to, d, off) {
    var out = [];
    walk.lines.forEach(function (l) {
      var p = l.points.map(to), n = p.length, put = function (a, b) {
        var dx = b ? a[0] - b[0] : 0, dy = b ? a[1] - b[1] : -1, L = Math.sqrt(dx * dx + dy * dy) || 1, x = a[0] + dx / L * off, y = a[1] + dy / L * off, k = 0;
        while (k++ < 12 && out.some(function (o) { return Math.abs(o.x - x) < d * 1.08 && Math.abs(o.y - y) < d * 1.08; })) { x += d * 1.1 * (k % 2 ? 1 : -1) * k; }
        out.push({ by: l.by, x: x, y: y });
      };
      if (n) { put(p[0], p[1]); if (n > 1) put(p[n - 1], p[n - 2]); }
    });
    return out;
  }
  function walked(list) { var d = 0, last = null; list.forEach(function (i) { if (!hasPlace(i._p)) return; if (last) { var s = km(last, i._p); if (s < 30) d += s; } last = i._p; }); return Math.round(d * 10) / 10; }

  // ---- a sound drawn as a ring: one ray per loudness value, starting at the top, clockwise. Unit circle, radius 1.
  function ring(peaks) {
    // The same shape as on the phone (now/roll.js): quiet sounds make a thin ring, loud ones a wide sun.
    return (peaks || []).map(function (v, i, p) { var a = i / p.length * 2 * Math.PI - Math.PI / 2, r0 = 0.5, r1 = 0.5 + 0.5 * Math.max(0.02, Math.min(1, Number(v) || 0)); return [Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1]; });
  }
  function ringSvg(peaks, ink) {
    var f = function (v) { return (50 + v * 48).toFixed(1); };
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="' + (ink || '#121110') + '" stroke-width="1.5" stroke-linecap="round">' +
      ring(peaks).map(function (r) { return '<path d="M' + f(r[0]) + ' ' + f(r[1]) + 'L' + f(r[2]) + ' ' + f(r[3]) + '"/>'; }).join('') + '</g></svg>';
  }

  // ---- a finger drawing: strokes of x, y pairs in a box w by h
  function cleanInk(ink) {
    if (!ink || !finite(ink.w) || !finite(ink.h) || !(ink.w > 0) || !(ink.h > 0) || !Array.isArray(ink.s)) return null;
    var left = 60000, s = [];
    ink.s.forEach(function (l) { if (!Array.isArray(l) || left <= 0) return; var a = l.slice(0, left).map(function (v) { return Math.round(Number(v) || 0); }); if (a.length % 2) a.pop(); left -= a.length; if (a.length) s.push(a); });
    return s.length ? { w: Math.round(ink.w), h: Math.round(ink.h), s: s } : null;
  }
  function inkPath(l) { var d = 'M' + l[0] + ' ' + l[1]; if (l.length === 2) return d + 'l0.1 0'; for (var i = 2; i < l.length; i += 2) d += 'L' + l[i] + ' ' + l[i + 1]; return d; }
  function inkSvg(ink, colour) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + ink.w + ' ' + ink.h + '"><g fill="none" stroke="' + (colour || '#121110') + '" stroke-width="' + (ink.w / 130).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round">' +
      ink.s.map(function (l) { return '<path d="' + inkPath(l) + '"/>'; }).join('') + '</g></svg>';
  }
  function lineSvg(walk, colour) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + walk.w + ' ' + walk.h + '"><g fill="none" stroke="' + (colour || '#121110') + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">' +
      walk.lines.map(function (l) { return '<path' + (l.dotted ? ' stroke-dasharray="0.1 16"' : '') + ' d="' + inkPath([].concat.apply([], l.points)) + '"/>'; }).join('') + '</g></svg>';
  }

  // ------------------------------------------------------------------ journal -> pack
  // journal: { me, people, entries, projects } as PocketJournal.read() or a journal.json gives them.
  // o: { scope: 'YYYY-MM-DD' | 'week-YYYY-MM-DD' (its Monday) | 'city-<id>' | 'p-<project>' | 'all', places: 'exact' | 'area', names: 'names' | 'initials' | 'none', title, sun, now, prompts }
  // Where an entry belongs: its own place, else the place of what it speaks about, else where the nearest thing that day was kept.
  function cityFor(e, all) {
    var c = cityOf(e.place); if (c) return c;
    var a = e.about && all.filter(function (x) { return x.id === e.about; })[0]; if (a && cityOf(a.place)) return cityOf(a.place);
    var gap = 1e18; all.forEach(function (x) { var k = x.day === e.day && !x.deletedAt && cityOf(x.place), g = Math.abs(x.at - e.at); if (k && g < gap) { gap = g; c = k; } }); return c;
  }
  function inScope(e, day, scope, all) {
    if (scope === 'all') return true;
    if (/^week-/.test(scope)) { var p = scope.slice(5).split('-'), a = new Date(+p[0], +p[1] - 1, +p[2], 12), q = day.split('-'), n = Math.round((new Date(+q[0], +q[1] - 1, +q[2], 12) - a) / 864e5); return n >= 0 && n < 7; }
    if (/^city-/.test(scope)) { var c = cityFor(e, all); return !!c && c.id === scope.slice(5); }
    if (/^p-/.test(scope)) return e.project === scope.slice(2);
    return day === scope;
  }
  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/aac': 'aac' };
  function extOf(mime) { return EXT[String(mime || '').split(';')[0]] || 'bin'; }

  // Anything that can be left behind or given away must not show where they sleep: nothing is drawn within 200 m of where either
  // person's day began or ended (the rule of derive/pocket-trace.js). The ends come from the whole journal of that day, not only from what is on the page.
  var DOOR = 200;
  function doors(entries) {
    var by = {}, out = {};
    entries.forEach(function (e) { if (e.deletedAt || !hasPlace(e.place)) return; var k = (e.author || '') + '|' + e.day, b = by[k] || (by[k] = { day: e.day, a: e, z: e }); if (e.at < b.a.at) b.a = e; if (e.at > b.z.at) b.z = e; });
    Object.keys(by).forEach(function (k) { var b = by[k]; (out[b.day] = out[b.day] || []).push(b.a.place, b.z.place); });
    return out;
  }
  function makePack(journal, o) {
    o = o || {};
    var scope = o.scope || 'all', exact = o.places !== 'area', me = journal.me || null;
    var also = {}; ((me && me.also) || []).forEach(function (x) { also[x] = 1; });
    var who = function (e) { return !e.author || also[e.author] ? (me ? me.id : '') : e.author; };
    var list = (journal.entries || []).filter(function (e) { return e && !e.deletedAt && !e.onlyMe && inScope(e, e.day || dayOf(stamp(e.at)), scope, journal.entries); })
      .sort(function (a, b) { return a.at - b.at || (a.createdAt || 0) - (b.createdAt || 0); });
    // A person's page edits (steals) and cards belong to the entry or the day they speak about.
    var used = {}; list.forEach(function (e) { used[who(e)] = 1; });
    var ppl = marked((me || used[''] ? [me || { id: '', name: '', pick: 1 }] : []).concat((journal.people || []).filter(function (p) { return p && p.id && !(me && p.id === me.id) && !also[p.id]; }))).filter(function (p) { return used[p.id]; });
    Object.keys(used).forEach(function (id) { if (!ppl.some(function (p) { return p.id === id; })) ppl.push({ id: id, name: '', mark: ppl.length ? 'round' : 'square' }); });
    var names = o.names || 'names';
    ppl.forEach(function (p) { if (names === 'none') p.name = ''; else if (names === 'initials') p.name = (Array.from(p.name.trim())[0] || '').toUpperCase(); });

    var ids = {}; list.forEach(function (e) { ids[e.id] = 1; });
    var items = list.map(function (e, i) {
      var kind = e.role === 'drawing' ? 'drawing' : e.kind, c = cityOf(e.place), m = e.media || {}, at = e.clock || stamp(e.at);
      if (!e.clock && e.day && e.day !== dayOf(at)) at = e.day + at.slice(10);
      var it = { id: String(e.id), n: i + 1, kind: kind, by: who(e), at: at, hour: hourOf(e.at, e.place, o.sun), title: str(e.title, 300), text: str(e.text, 60000), _p: e.place, _ms: e.at };
      if (e.tags && e.tags.length) it.tags = e.tags.slice(0, 12);
      if (hasPlace(e.place)) {
        it.place = { city: c ? c.id : null, name: str((exact && e.place.label) || e.place.share, 120) || (c ? c.name : '') };
        if (exact) { it.place.lat = e.place.lat; it.place.lon = e.place.lon; if (e.place.acc) it.place.accuracy = e.place.acc; }
      }
      if (e.look) it.look = e.look;
      if (e.life && Object.keys(e.life).length) it.settings = e.life;
      if (kind === 'photo' || kind === 'drawing') { it.width = m.w || null; it.height = m.h || null; }
      if (kind === 'photo') it.original = { name: m.name || null, camera: m.camera || null, takenAt: at };
      if (kind === 'sound') it.sound = { seconds: Math.round((m.dur || 0) * 10) / 10, peaks: (m.peaks || []).map(function (v) { return Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 1000) / 1000; }) };
      if (kind === 'drawing' && cleanInk(e.ink)) it.ink = cleanInk(e.ink);
      if (e.role === 'steal' || e.role === 'card') it.role = e.role;
      if (e.about && ids[e.about]) it.about = e.about;
      if (e.project) it.project = e.project;
      if (e.part) it.part = e.part;
      if (e.invitation) it.invitation = e.invitation;
      if (e.lead) it.lead = e.lead;
      if (e.kind !== 'words') {
        it.mime = String(m.mime || (e.kind === 'photo' ? 'image/jpeg' : 'audio/mp4')).split(';')[0];
        it.file = 'media/' + pad(i + 1, 3) + '-' + kind + '.' + extOf(it.mime);
        if (kind === 'sound' && it.sound.peaks.length) it.art = 'media/' + pad(i + 1, 3) + '-ring.svg';
        if (it.ink) it.art = 'media/' + pad(i + 1, 3) + '-drawing.svg';
      }
      return it;
    });
    var days = Object.keys(items.reduce(function (a, i) { a[dayOf(i.at)] = 1; return a; }, {})).sort();
    var cities = []; items.forEach(function (i) { var c = i.place && i.place.city; if (c && cities.indexOf(c) < 0) cities.push(c); });
    if (!exact) { var dr = doors(journal.entries || []); items.forEach(function (i, n) { i._off = hasPlace(i._p) && (dr[list[n].day] || []).some(function (p) { return km(p, i._p) * 1000 < DOOR; }); }); }
    var walk = flatten(items);
    walk.lines.forEach(function (l) { l.dotted = ppl.length > 1 && ppl.some(function (p) { return p.id === l.by && p.mark === 'round'; }); }); // solid for the square mark, dotted for the round one, whoever comes first
    items.forEach(function (i) { if (walk.at[i.id]) i.xy = walk.at[i.id]; });
    var title = str(o.title, 80).trim() || (cities.length ? cities.map(cityName).join(', ') : days.length === 1 ? dayLong(days[0]) : 'A week');
    var pack = {
      documentType: TYPE, schemaVersion: SCHEMA,
      madeAt: stamp(o.now || Date.now()), madeBy: 'Altair',
      title: title, when: daySpan(days), scope: { kind: /^week-/.test(scope) ? 'week' : /^city-/.test(scope) ? 'city' : /^p-/.test(scope) ? 'project' : scope === 'all' ? 'all' : 'day', key: scope, days: days, cities: cities },
      places: exact ? 'exact' : 'area', people: ppl, items: items,
      walk: { w: walk.w, h: walk.h, lines: walk.lines, km: ppl.map(function (p) { return { by: p.id, km: walked(items.filter(function (i) { return i.by === p.id; })) }; }) },
      pairs: pairsOf(items, ppl, o.prompts || {}),
      credits: ['Map positions: © OpenStreetMap contributors (ODbL), where a place name or a map is shown.', 'Photos, sounds, drawings and words: the people named here. All rights reserved unless they say otherwise.']
    };
    pack.pages = autoPages(pack, o.rule);
    items.forEach(function (i) { delete i._p; });
    return pack;
  }

  // A pack (exact places) back to journal shape, and several journals joined into one: the newest copy of an entry wins.
  function toJournal(pack) {
    return { me: null, people: (pack.people || []).map(function (p, n) { return { id: p.id, name: p.name, pick: p.mark === 'round' ? 2 : 1, since: n + 1 }; }), projects: [], entries: pack.items.map(function (i) {
      return { id: i.id, kind: i.kind === 'drawing' ? 'photo' : i.kind, role: i.kind === 'drawing' ? 'drawing' : i.role || null, author: i.by, at: Date.parse(i.at), clock: i.at, day: dayOf(i.at), title: i.title, text: i.text, tags: i.tags || [],
        place: hasPlace(i.place) ? { lat: i.place.lat, lon: i.place.lon, acc: i.place.accuracy, label: i.place.name, share: i.place.name } : null, look: i.look, life: i.settings, about: i.about, project: i.project, part: i.part, invitation: i.invitation, lead: i.lead, ink: i.ink, updatedAt: Date.parse(pack.madeAt) || 0, file: i.file,
        media: i.file ? { mime: i.mime, w: i.width, h: i.height, dur: i.sound && i.sound.seconds, peaks: i.sound && i.sound.peaks, name: i.original && i.original.name, camera: i.original && i.original.camera } : null };
    }) };
  }
  function join(list) {
    var ppl = {}, ent = {}, gone = {}, pro = {};
    list.forEach(function (j) {
      [j.me].concat(j.people || []).forEach(function (p) { if (p && p.id && (!ppl[p.id] || !ppl[p.id].name)) ppl[p.id] = p; });
      (j.projects || []).forEach(function (p) { if (p && p.id) pro[p.id] = p; }); (j.gone || []).forEach(function (g) { gone[g] = (j.me && j.me.id) || ''; }); // a person can only take back their own entries
      (j.entries || []).forEach(function (e) { var o = Object.assign({}, e, { author: e.author || (j.me && j.me.id) || '' }), old = ent[e.id]; if (!old || (o.updatedAt || 0) > (old.updatedAt || 0)) ent[e.id] = Object.assign({}, old && old.src2 ? { src2: old.src2 } : {}, o); });
    });
    return { me: null, people: Object.keys(ppl).map(function (k) { return ppl[k]; }), projects: Object.keys(pro).map(function (k) { return pro[k]; }), entries: Object.keys(ent).filter(function (k) { return !(k in gone) || gone[k] !== ent[k].author; }).map(function (k) { return ent[k]; }) };
  }

  // ---- pairs: two answers to one instruction. The steal (chosen by the other person) decides which frame stands for you.
  function best(list, items) {
    var stolen = {}; items.forEach(function (i) { if (i.role === 'steal' && i.about) stolen[i.about] = i._ms || 1; });
    var rank = { photo: 0, drawing: 1, sound: 2, words: 3 };
    return list.slice().sort(function (a, b) { return (stolen[b.id] || 0) - (stolen[a.id] || 0) || rank[a.kind] - rank[b.kind] || (b.lead || 0) - (a.lead || 0) || (a.at < b.at ? 1 : -1); })[0] || null;
  }
  function stealOf(items, id) { return items.filter(function (i) { return i.role === 'steal' && i.about === id; }).pop() || null; }
  function pairsOf(items, ppl, prompts) {
    var by = {}, order = [];
    items.forEach(function (i) { // one instruction of a project, or one invitation answered by both on the same day
      if (i.role && i.role !== 'drawing') return; var k = i.project && i.part ? i.project + ':' + i.part : i.invitation ? 'inv:' + i.invitation + ':' + dayOf(i.at) : ''; if (!k) return; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(i); });
    return order.map(function (k) {
      var l = by[k], a = {};
      ppl.forEach(function (p) { var b = best(l.filter(function (i) { return i.by === p.id; }), items); if (b) a[p.id] = b.id; });
      var o = { prompt: str(prompts[k] || prompts['inv:' + l[0].invitation], 300), answers: a }; if (l[0].project && l[0].part) { o.project = l[0].project; o.part = l[0].part; } else o.invitation = l[0].invitation;
      return o;
    }).filter(function (o) { return o.project || Object.keys(o.answers).length > 1; }).sort(function (a, b) { return (a.part || 99) - (b.part || 99); });
  }

  // ------------------------------------------------------------------ eight pages, chosen
  // An empty page is an instruction for a pen, on paper.
  var ASKS = { 2: 'Draw the first thing you saw today.', 3: 'Glue something flat here: a ticket, a label, a sugar paper.', 4: 'Close your eyes for one minute. Write what you heard.', 5: 'Ask someone to write one word here.', 6: 'Draw a sound: loud is long, quiet is short.', 7: 'One line to someone who lives on this street.' };
  function spread(list, n) { if (list.length <= n) return list.slice(); var out = []; for (var i = 0; i < n; i++) out.push(list[Math.round(i * (list.length - 1) / Math.max(1, n - 1))]); return out.filter(function (x, i, a) { return a.indexOf(x) === i; }); }
  function score(i, items) { return (stealOf(items, i.id) ? 100 : 0) + (i.lead ? 20 : 0) + (i.text || i.title ? 6 : 0) + (i.project ? 3 : 0) + (i.look ? 1 : 0); }
  // rule = what the studio knows about photos and words (pick.js): twin(a, b) one view twice, sharp(i), clean(text) without private sentences.
  var PLAIN = { twin: function () { return false; }, sharp: function () { return 0; }, clean: function (t) { return t || ''; } };
  function says(i, rule) { return !!(rule.clean(i.text) || rule.clean(i.title)); }
  // Of several frames of one view, one: the one the person did most with, then the sharpest.
  function singles(list, items, rule) {
    return list.reduce(function (kept, p) {
      var k = kept.findIndex(function (q) { return rule.twin(q, p); }); if (k < 0) return kept.concat([p]);
      var d = score(p, items) - score(kept[k], items) || rule.sharp(p) - rule.sharp(kept[k]); return d > 0 ? kept.map(function (q, n) { return n === k ? p : q; }) : kept;
    }, []);
  }
  function autoPages(pack, rule) {
    rule = rule || PLAIN;
    var items = pack.items, photos = items.filter(function (i) { return i.kind === 'photo' && i.file; }), sounds = items.filter(function (i) { return i.kind === 'sound'; });
    var draws = items.filter(function (i) { return i.kind === 'drawing'; }), words = items.filter(function (i) { return i.kind === 'words' && !i.role && says(i, rule); }), steals = items.filter(function (i) { return i.role === 'steal' && i.text && says(i, rule); });
    var left = singles(photos, items, rule).sort(function (a, b) { return score(b, items) - score(a, items) || a.n - b.n; });
    var used = function (x) { if (x) left = left.filter(function (i) { return i !== x && !rule.twin(i, x); }); return x || null; };
    var take = function (test) { return used(left.filter(function (i) { return !test || test(i); })[0]); };
    var P = [{ n: 1, type: 'cover', items: [] }], a = null, b = null, pair = pack.pairs.filter(function (p) { return Object.keys(p.answers).length > 1; }).pop();
    // 2 and 3: two people, two views. The same instruction if there is one, else the two photos closest in time.
    if (pair) {
      var get = function (id) { return items.filter(function (i) { return i.id === id; })[0]; };
      a = get(pair.answers[pack.people[0].id]); b = pack.people[1] && get(pair.answers[pack.people[1].id]);
      if (a && a.kind !== 'photo' && a.kind !== 'drawing' && a.kind !== 'sound') a = null; if (b && b.kind !== 'photo' && b.kind !== 'drawing' && b.kind !== 'sound') b = null;
      used(a); used(b);
    }
    var wide = function (i) { return i.width && i.height && i.width / i.height >= 1.25 && !stealOf(items, i.id); }; // the middle has no room for words, and a stolen photo has a line to carry
    var mid = left.length > 2 || (left.length && !a && !b && left.length !== 2) ? take(wide) : a && b ? take(wide) : null;
    if (!a && !b && pack.people.length > 1) {
      var gap = 1e18, one = pack.people[0].id;
      left.forEach(function (x) { if (x.by !== one) return; left.forEach(function (y) { if (y.by === one || rule.twin(x, y)) return; var d = Math.abs(x._ms - y._ms) - (score(x, items) + score(y, items)) * 6e5; if (d < gap) { gap = d; a = x; b = y; } }); });
      used(a); used(b);
    }
    a = a || take(); b = b || take();
    P.push({ n: 2, type: a ? 'view' : 'open', items: a ? [a.id] : [], ask: ASKS[2] });
    P.push({ n: 3, type: b ? 'view' : 'open', items: b ? [b.id] : [], ask: ASKS[3] });
    P[1].prompt = P[2].prompt = pair && a && b ? pair.prompt : '';
    if (mid) { P.push({ n: 4, type: 'across', side: 'left', items: [mid.id] }); P.push({ n: 5, type: 'across', side: 'right', items: [mid.id] }); }
    else {
      var c = take(), d = take();
      P.push({ n: 4, type: c ? 'view' : 'open', items: c ? [c.id] : [], ask: ASKS[4] });
      P.push({ n: 5, type: d ? 'view' : 'open', items: d ? [d.id] : [], ask: ASKS[5] });
    }
    // 6: what it sounded like. 7: words, one voice each.
    var six = spread(sounds, 3), x = draws.length ? draws[draws.length - 1] : null, e = null;
    if (six.length || x) P.push({ n: 6, type: 'rings', items: six.map(function (i) { return i.id; }).concat(x ? [x.id] : []) });
    else { e = take(); P.push({ n: 6, type: e ? 'view' : 'open', items: e ? [e.id] : [], ask: ASKS[6] }); }
    var voices = []; pack.people.forEach(function (p) { var w = words.filter(function (i) { return i.by === p.id; }).sort(function (q, r) { return r.text.length - q.text.length; })[0] || steals.filter(function (i) { return i.by === p.id; }).pop(); if (w) voices.push(w); });
    if (voices.length === 1) words.concat(steals).some(function (w) { if (voices.indexOf(w) < 0) { voices.push(w); return true; } return false; });
    if (voices.length) P.push({ n: 7, type: 'words', items: voices.slice(0, 2).map(function (i) { return i.id; }) });
    else { e = take(); P.push({ n: 7, type: e ? 'view' : 'open', items: e ? [e.id] : [], ask: ASKS[7] }); }
    P.push({ n: 8, type: 'colophon', items: [] });
    P.forEach(function (p) { if (p.type !== 'open') delete p.ask; if (!p.prompt) delete p.prompt; });
    return P;
  }
  // One view, one page. The pages a person chose keep theirs (the latest choice first); the others find another photo, or stay open for a pen.
  function settle(pack, fixed, rule) {
    rule = rule || PLAIN; fixed = fixed || [];
    var byId = {}; pack.items.forEach(function (i) { byId[i.id] = i; });
    var like = function (id) { return byId[id] && Object.keys(seen).some(function (k) { return k !== id && byId[k] && rule.twin(byId[k], byId[id]); }); };
    var seen = {}, redo = [], order = fixed.concat([2, 3, 4, 5, 6, 7]).filter(function (n, i, a) { return n > 1 && n < 8 && a.indexOf(n) === i; });
    order.forEach(function (n) { var g = pack.pages[n - 1], id = g.items[0], two = g.type === 'across'; if (!id || (g.type !== 'view' && !two)) return; if ((seen[id] && !(two && seen[id] === 'mid')) || (fixed.indexOf(n) < 0 && like(id))) { if (redo.indexOf(two ? 4 : n) < 0) redo.push(two ? 4 : n); } else seen[id] = two ? 'mid' : n; });
    var pool = singles(pack.items.filter(function (i) { return i.kind === 'photo' && i.file && !seen[i.id] && !like(i.id); }), pack.items, rule).sort(function (a, b) { return score(b, pack.items) - score(a, pack.items) || a.n - b.n; });
    var next = function (test) { var x = pool.filter(function (i) { return !test || test(i); })[0]; if (x) pool = pool.filter(function (i) { return i !== x && !rule.twin(i, x); }); return x || null; };
    var view = function (n) { var i = next(); pack.pages[n - 1] = i ? { n: n, type: 'view', items: [i.id] } : { n: n, type: 'open', items: [], ask: ASKS[n] }; };
    redo.forEach(function (n) {
      if (pack.pages[n - 1].type !== 'across') { view(n); return; }
      var w = next(function (i) { return i.width / i.height >= 1.25 && !stealOf(pack.items, i.id); });
      if (w) { pack.pages[3].items = [w.id]; pack.pages[4].items = [w.id]; } else { view(4); view(5); }
    });
    return pack;
  }
  // What may stand on a page when the person wants another choice.
  function choices(pack, n) {
    var pg = pack.pages[n - 1]; if (!pg || n === 1 || n === 8) return [];
    var kinds = pg.type === 'rings' ? ['sound', 'drawing'] : pg.type === 'words' ? ['words'] : ['photo', 'drawing'];
    return pack.items.filter(function (i) { return kinds.indexOf(i.kind) >= 0 && i.role !== 'card' && (i.kind !== 'words' || i.text || i.title); });
  }
  // own = what the person tapped: their words are printed whole, private or not.
  function setPage(pack, n, id) {
    var pg = pack.pages[n - 1], it = pack.items.filter(function (i) { return i.id === id; })[0]; if (!pg || !it) return;
    if (pg.type === 'rings' || pg.type === 'words') {
      pg.own = (pg.own || []).concat(id); var k = pg.items.indexOf(id), max = pg.type === 'words' ? 2 : 4;
      if (k >= 0) { if (pg.items.length > 1) pg.items.splice(k, 1); } else { pg.items.push(id); if (pg.items.length > max) pg.items.shift(); }
      return;
    }
    if (pg.type === 'across') { pack.pages[3].items = [id]; pack.pages[4].items = [id]; pack.pages[3].own = pack.pages[4].own = [id]; return; }
    pg.type = 'view'; pg.items = [id]; pg.own = [id]; delete pg.ask; delete pg.prompt;
  }

  // ------------------------------------------------------------------ the sheet: A4 landscape, eight panels, three folds, one cut
  // Seen from the printed side: top row 5 4 3 2 upside down, bottom row 6 7 8 1. The cut runs along the middle fold, between the outer panels.
  function panels(W, H) {
    var w = W / 4, h = H / 2;
    return [[5, 0, 0, 1], [4, 1, 0, 1], [3, 2, 0, 1], [2, 3, 0, 1], [6, 0, 1, 0], [7, 1, 1, 0], [8, 2, 1, 0], [1, 3, 1, 0]].map(function (p) { return { n: p[0], x: p[1] * w, y: p[2] * h, w: w, h: h, turned: !!p[3] }; });
  }
  function cutLine(W, H) { return { x0: W / 4, x1: W * 3 / 4, y: H / 2 }; }

  // ------------------------------------------------------------------ check a pack that came from somewhere else
  function checkPack(p) {
    var bad = [], ids = {};
    if (!p || typeof p !== 'object') return ['not an object'];
    if (p.documentType !== TYPE) return ['documentType is not ' + TYPE];
    if (!(p.schemaVersion >= 1) || p.schemaVersion > SCHEMA) return ['schemaVersion ' + p.schemaVersion + ' is newer than this tool (' + SCHEMA + ')'];
    if (!Array.isArray(p.items)) return ['items is missing'];
    if (!Array.isArray(p.people)) bad.push('people is missing');
    p.items.forEach(function (i, n) {
      var w = 'items[' + n + ']';
      if (!i || typeof i !== 'object') { bad.push(w + ' is not an object'); return; }
      if (!/^[A-Za-z0-9-]{1,60}$/.test(i.id) || ids[i.id]) bad.push(w + '.id is missing or used twice'); ids[i.id] = 1;
      if (['photo', 'sound', 'words', 'drawing'].indexOf(i.kind) < 0) bad.push(w + '.kind is unknown');
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(i.at)) bad.push(w + '.at is not a local time with offset');
      if (i.file != null && !/^media\/[A-Za-z0-9._-]+$/.test(i.file)) bad.push(w + '.file is not a plain name inside media/');
      if (p.places === 'area' && i.place && (i.place.lat != null || i.place.lon != null)) bad.push(w + ' has coordinates although places is "area"');
    });
    (p.pages || []).forEach(function (g, n) { (g.items || []).forEach(function (id) { if (!ids[id]) bad.push('pages[' + n + '] names an unknown item'); }); });
    return bad;
  }

  var api = { TYPE: TYPE, SCHEMA: SCHEMA, HOURS: HOURS, CITIES: CITIES, stamp: stamp, clock: clock, dayOf: dayOf, dayLong: dayLong, daySpan: daySpan, mmss: mmss, km: km, cityOf: cityOf, cityName: cityName, hourOf: hourOf, marked: marked,
    ring: ring, ringSvg: ringSvg, cleanInk: cleanInk, inkSvg: inkSvg, lineSvg: lineSvg, makePack: makePack, toJournal: toJournal, join: join, ends: ends, walked: walked, autoPages: autoPages, ASKS: ASKS, stealOf: stealOf, choices: choices, setPage: setPage, settle: settle, panels: panels, cutLine: cutLine, checkPack: checkPack, extOf: extOf };
  root.ZineCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
