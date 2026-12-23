/* Quests: a few public places with one thread, and one photo, sound or line at each. Any order, any number of days.
   PocketQuests.load()            Promise: the data (data/quests.json), or what use() was given
   PocketQuests.use(data)         the app hands over the data it has read already
   PocketQuests.points(id)        Promise: the stops with a place, for the map: {id, quest, name, place, lat, lon, keep, lens, extra, done, href}. No id: all quests
   PocketQuests.stamps()          Promise: finished quests: {id, title, place, at (ms, or null when the day is not known), points, walk: null}
   PocketQuests.progress(id)      {done, of, finished}: only the stops that count
   PocketQuests.title(ref)        'wind/port' -> {title, sub}, or null. For the roll and the journey
   PocketQuests.plan(id)          the true small plan as SVG text, in the colour of the text round it
   PocketQuests.light(stop, ms)   {from, to, today} for a stop that waits for the blue hour, or null
   PocketWidgets.quests.mount(el, opts)  opts {quest, stop, city, tick(ref, on), strip(life, label), journal, phone}. Returns {destroy}
   The page heading and the way back belong to the app. No styles yet: names start with w-quests-, everything else is the app's own.
   Storage: one more kind, qs, in xp:ticks, written by the app's own setTick. A release without quests ignores it.
   A stop without a point (where they sleep) never opens the Journal, because the Journal saves a position by itself. */
(function (root) {
  'use strict';
  if (root.PocketQuests) return;
  var DATA = null, waiting = null, SRC = root.document && root.document.currentScript ? root.document.currentScript.src : '';
  var KEEP = { photo: ['Keep a photo', '#/journal'], sound: ['Keep a sound', '#/journal/new/sound'], words: ['Keep a line', '#/journal/new/words'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function good(d) { return !!(d && Array.isArray(d.quests) && d.quests.length && d.plans && d.sources); }
  function use(d) { if (good(d)) DATA = d; return DATA; }
  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (!waiting) waiting = root.fetch(new URL('../../data/quests.json', SRC || root.location.href).href).then(function (r) { if (!r.ok) throw new Error('quests ' + r.status); return r.json(); })
      .then(function (d) { waiting = null; if (!use(d)) throw new Error('quests format'); return d; }, function (e) { waiting = null; throw e; });
    return waiting;
  }

  // ---------------------------------------------------------------- what is done
  function ticks() { try { return (JSON.parse(root.localStorage.getItem('xp:ticks')) || {}).qs || {}; } catch (e) { return {}; } }
  function find(id) { return DATA ? DATA.quests.filter(function (q) { return q.id === id; })[0] || null : null; }
  function stopOf(q, id) { return q ? q.stops.filter(function (s) { return s.id === id; })[0] || null : null; }
  function counted(q) { return q.stops.filter(function (s) { return !s.extra; }); }
  function progress(id) {
    var q = find(id), t = ticks(); if (!q) return { done: 0, of: 0, finished: false };
    var all = counted(q), n = all.filter(function (s) { return t[q.id + '/' + s.id]; }).length;
    return { done: n, of: all.length, finished: n === all.length };
  }
  function title(ref) {
    var p = String(ref).split('/'), q = find(p[0]), s = stopOf(q, p[1]);
    return s ? { title: s.name, sub: q.title } : null;
  }
  function pointsOf(q) {
    var t = ticks();
    return q.stops.filter(function (s) { return s.at; }).map(function (s) {
      var ref = q.id + '/' + s.id;
      return { id: ref, quest: q.id, name: s.name, place: q.place, lat: s.at[1], lon: s.at[0], keep: s.keep, lens: s.lens, extra: !!s.extra, done: !!t[ref], href: '#/quests/' + ref };
    });
  }
  function points(id) {
    return load().then(function (d) { var out = []; d.quests.forEach(function (q) { if (!id || q.id === id) out = out.concat(pointsOf(q)); }); return out; });
  }
  // The day a quest was finished: when its last stop that counts was done. Dates come from pocket-progress.js; 0 means done before dates were kept.
  function stamps() {
    return load().then(function (d) {
      var done = d.quests.filter(function (q) { return progress(q.id).finished; }), P = root.PocketProgress;
      return (done.length && P && P.journey ? P.journey().catch(function () { return []; }) : Promise.resolve([])).then(function (all) {
        var at = {}; all.forEach(function (x) { at[x.id] = x.at; });
        return done.map(function (q) {
          var days = counted(q).map(function (s) { return at['qs:' + q.id + '/' + s.id] || 0; }), known = days.every(function (x) { return x > 0; });
          return { id: q.id, title: q.title, place: q.place, at: known ? Math.max.apply(null, days) : null, points: pointsOf(q), walk: null };
        });
      });
    });
  }

  // ---------------------------------------------------------------- the plan and the light
  var W = 350, PAD = 14;
  function plan(id) {
    var q = find(id), p = q && DATA.plans[q.place]; if (!p) return '';
    var b = p.box, k = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), scale = (W - 2 * PAD) / ((b[2] - b[0]) * k), H = Math.round((b[3] - b[1]) * scale + 2 * PAD);
    var x = function (lon) { return (PAD + (lon - b[0]) * k * scale).toFixed(1); }, y = function (lat) { return (PAD + (b[3] - lat) * scale).toFixed(1); };
    var thin = q.place === 'Toubkal' && document.documentElement.getAttribute('data-look') === 'v2';
    var south = Math.min.apply(null, q.stops.filter(function (s) { return s.at && s.at[1] >= b[1]; }).map(function (s) { return s.at[1]; }));
    var lines = !thin ? p.lines : p.lines.map(function (l) { return l[0] === 'water' ? l : [l[0], l[1].filter(function (c) { return c[1] >= south; })]; }).filter(function (l) { return l[1].length > 1; });
    var out = lines.map(function (l) {
      return '<path class="w-quests-line' + (thin ? ' w-quests-thin' : '') + '" data-kind="' + esc(l[0]) + '" d="M' + l[1].map(function (c) { return x(c[0]) + ' ' + y(c[1]); }).join('L') + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>';
    }).join('');
    var taken = {}, t = ticks(), n = progress(id);
    q.stops.forEach(function (s) {
      if (!s.at || s.at[0] < b[0] || s.at[0] > b[2] || s.at[1] < b[1] || s.at[1] > b[3]) return; // no point, or above the villages
      var key = s.at.join(), side = taken[key] = (taken[key] || 0) + 1, cx = +x(s.at[0]) + (side - 1) * 18, cy = +y(s.at[1]), done = !!t[q.id + '/' + s.id];
      var paint = ' stroke="currentColor" stroke-width="2" fill="' + (done ? 'currentColor' : 'none') + '"';
      out += '<g class="w-quests-mark" data-stop="' + esc(s.id) + '" data-keep="' + s.keep + '" data-done="' + done + '">' +
        (s.keep === 'sound' ? '<circle cx="' + cx + '" cy="' + cy + '" r="6"' + paint + '/>'
          : s.keep === 'photo' ? '<rect x="' + (cx - 7.5) + '" y="' + (cy - 5) + '" width="15" height="10"' + paint + '/>'
          : '<rect x="' + (cx - 4.5) + '" y="' + (cy - 6.5) + '" width="9" height="13"' + paint + '/>') + '</g>';
    });
    return '<svg class="w-quests-plan" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Plan of ' + esc(q.place) + ' with the stops. ' + n.done + ' of ' + n.of + ' done.">' + out + '</svg>';
  }
  function light(s, ms) { // blue hour: from sunset until the sun is 6 degrees down. After it, tomorrow's
    if (!s || s.when !== 'blue' || !s.at || !root.PocketSun) return null;
    var t = root.PocketSun.day(ms, s.at[1], s.at[0]), today = ms < t.blueEnd;
    if (!today) t = root.PocketSun.day(ms + 86400000, s.at[1], s.at[0]);
    return t.sunset && t.blueEnd ? { from: t.sunset, to: t.blueEnd, today: today } : null;
  }

  // ---------------------------------------------------------------- the screens
  function row(href, name, mark) { return '<li><a href="' + esc(href) + '"><span>' + (mark ? '<span class="donemark">' + esc(mark) + '</span> ' : '') + esc(name) + '</span></a></li>'; }
  function list(el, o) {
    var places = []; DATA.quests.forEach(function (q) { if (places.indexOf(q.place) < 0) places.push(q.place); });
    places.sort(function (a, b) { return (b === o.city) - (a === o.city); }); // where they are comes first
    el.innerHTML = places.map(function (p) {
      return '<h2>' + esc(p) + '</h2><ul class="links">' + DATA.quests.filter(function (q) { return q.place === p; }).map(function (q) {
        var n = progress(q.id); return row('#/quests/' + q.id, q.title, n.finished ? 'Finished' : n.done ? n.done + ' of ' + n.of : '');
      }).join('') + '</ul>';
    }).join('');
  }
  function quest(el, q, alive) {
    var t = ticks(), rows = function (extra) { return q.stops.filter(function (s) { return !!s.extra === extra; }).map(function (s) { return row('#/quests/' + q.id + '/' + s.id, s.name, t[q.id + '/' + s.id] ? 'Done' : ''); }).join(''); }, more = rows(true);
    el.innerHTML = '<p>' + esc(q.line) + '</p>' + (q.always ? '<p class="w-quests-always">' + esc(q.always) + '</p>' : '') + plan(q.id) + '<ul class="links w-quests-stops">' + rows(false) + '</ul>' +
      (more ? '<h2>Only if your guide takes you there</h2><ul class="links w-quests-extra">' + more + '</ul>' : '') + '<p class="w-quests-rules">' + esc(DATA.rules) + '</p>';
    if (progress(q.id).finished) stamps().then(function (all) {
      var s = all.filter(function (x) { return x.id === q.id; })[0]; if (!alive() || !s) return;
      var p = root.document.createElement('p'); p.className = 'w-quests-finished';
      p.textContent = s.at ? 'Finished on ' + new Date(s.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '.' : 'Finished.';
      el.insertBefore(p, el.firstChild);
    }).catch(function () { /* the list already says Done */ });
  }
  function stop(el, q, s, o) {
    var ref = q.id + '/' + s.id, k = o.journal && !s.private ? KEEP[s.keep] : null, lt = light(s, Date.now()), clock = root.PocketSun && root.PocketSun.clock;
    el.innerHTML = '<p class="w-quests-where">' + esc(s.name) + '</p>' +
      '<ol class="w-quests-how">' + s.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>' +
      (lt ? '<p class="w-quests-light">' + (lt.today ? 'Today' : 'Tomorrow') + ' from ' + clock(lt.from) + ' to ' + clock(lt.to) + '.</p>' : '') +
      '<div class="w-quests-care">' + s.care.map(function (c) { return '<p>' + esc(c) + '</p>'; }).join('') + '</div>' +
      (s.life && o.strip && !o.phone ? o.strip(s.life, 'Settings for this stop') : '') +
      '<div class="w-quests-end">' + (k ? '<a class="btn primary full" id="qs-keep" href="' + k[1] + '">' + k[0] + '</a>' : '') + '<button type="button" class="full' + (k ? '' : ' primary') + '" id="qs-done"></button></div>' +
      '<p class="w-quests-fact">' + (s.fact.v === 'true' ? '' : '<b>' + esc(DATA.verdicts[s.fact.v]) + '.</b> ') + esc(s.fact.t) + '</p>' +
      '<details class="w-quests-src"><summary>Sources</summary><ul class="plain">' + s.fact.src.concat(s.care_src || []).map(function (i) { var x = DATA.sources[i]; return '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title) + '</a>. ' + esc(x.by) + '</li>'; }).join('') + '</ul></details>';
    var b = el.querySelector('#qs-done'), keep = el.querySelector('#qs-keep');
    function say() { var d = !!ticks()[ref]; b.setAttribute('aria-pressed', String(d)); b.textContent = d ? 'Done. Tap to undo' : k ? 'Done, nothing to keep' : 'Done'; }
    say(); b.addEventListener('click', function () { o.tick(ref, !ticks()[ref]); say(); });
    function done() { if (!ticks()[ref]) o.tick(ref, true); }
    if (keep) keep.addEventListener('click', function (e) {
      var J = root.PocketJournal;
      if (s.keep !== 'photo' || !J || !J.shoot) { done(); return; }
      e.preventDefault(); J.shoot();
      root.addEventListener('hashchange', function () { if (/^#\/journal\/keep\//.test(root.location.hash)) done(); }, { once: true }); // done when a photo is kept, not when the camera opens
    });
  }
  function mount(el, o) {
    var on = true, alive = function () { return on && el.isConnected; };
    load().then(function () {
      if (!alive()) return;
      var q = find(o.quest), s = stopOf(q, o.stop);
      if (s) stop(el, q, s, o); else if (q) quest(el, q, alive); else list(el, o);
    }).catch(function () { if (alive()) el.innerHTML = '<p>The quests could not start. Everything else works without them.</p>'; });
    return { destroy: function () { on = false; } };
  }
  root.PocketQuests = { ok: true, use: use, load: load, points: points, stamps: stamps, progress: progress, title: title, plan: plan, light: light };
  (root.PocketWidgets = root.PocketWidgets || {}).quests = { mount: mount };
})(typeof window === 'undefined' ? globalThis : window);
