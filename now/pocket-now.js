/* Now: one invitation, chosen on the phone from the place, the date and the light. No network after the first load, nothing recorded.
   PocketNow.ready                 promise, never rejects: the invitations are read (PocketNow.ok says whether they are there)
   PocketNow.mount(el, opts)       Today: place, light and invitation. opts {place, onPlace(name)}. Returns {destroy}
   PocketNow.screen(el, id, opts)  one invitation, step by step. opts {place, back, journal}. Returns {destroy}
   PocketNow.pick, .light, .ring   the pure parts, for tests
   Storage: localStorage now:step (which "Another") and now:done (day:id = time). Nothing else.
   Direction: EXPERIENCE.md 3.3 and 3.4. Styles: now/now.css. */
(function (root) {
  'use strict';
  var SENSES = ['look', 'listen', 'lose', 'make'], LIGHTS = ['dawn', 'day', 'golden', 'blue', 'night'];
  var LIGHT_NAME = { dawn: 'Dawn', day: 'Day', golden: 'Golden light', blue: 'Blue hour', night: 'Night' };
  var RIDGE = { Toubkal: ' Behind a ridge the sun goes earlier.' };
  var KEEP = { photo: ['Keep a photo', '#/journal'], sound: ['Keep a sound', '#/journal/new/sound'], words: ['Keep a line', '#/journal/new/words'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------------------------------------------------------------- choosing
  function light(ms, lat, lon) {
    if (lat == null || !root.PocketSun) { // no position: the hour of the phone's clock is enough for a mood, never for a time
      var h = new Date(ms).getHours() + new Date(ms).getMinutes() / 60;
      return h < 6.5 || h >= 19 ? 'night' : h < 8 ? 'dawn' : h < 16 ? 'day' : h < 17.75 ? 'golden' : 'blue';
    }
    var t = root.PocketSun.day(ms, lat, lon);
    if (ms < t.blueStart || ms >= t.blueEnd) return 'night';
    if (ms < t.sunrise) return 'dawn';
    if (ms < t.goldenEnd || (ms >= t.goldenStart && ms < t.sunset)) return 'golden';
    return ms < t.goldenStart ? 'day' : 'blue';
  }
  function dayNumber(ms) { var d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function inSeason(x, day) { // a star has its weeks: dates ["12-15", "01-03"], both ends included
    if (!x.dates) return true;
    var md = new Date(day * 86400000).toISOString().slice(5, 10), a = x.dates[0], b = x.dates[1];
    return a <= b ? md >= a && md <= b : md >= a || md <= b;
  }
  function pool(data, place, lt, day) {
    var tags = (data.places[place] || data.places.Elsewhere).tags;
    return data.invitations.filter(function (x) {
      return inSeason(x, day) && x.where.some(function (w) { return tags.indexOf(w) >= 0; }) && (x.light.indexOf('any') >= 0 || x.light.indexOf(lt) >= 0);
    });
  }
  // step 0 is the invitation of the hour, the same on both phones; each "Another" is one step on, a different sense each time
  function pick(data, q) {
    var all = pool(data, q.place, q.light, q.day); if (!all.length) return null;
    var senses = SENSES.filter(function (s) { return all.some(function (x) { return x.sense === s; }); }), n = senses.length;
    var step = q.step || 0, round = Math.floor(step / n), at = q.day + Math.max(0, LIGHTS.indexOf(q.light)) + step % n, turn = Math.floor(at / n);
    var mine = all.filter(function (x) { return x.sense === senses[at % n]; });
    // short light first: at dawn, golden and blue hour the first round takes what only that light gives, when there is a choice
    var near = q.light === 'day' ? [] : mine.filter(function (x) { return x.light[0] !== 'any' && x.light.length <= 2; });
    var first = near.length ? near[turn % near.length] : mine[turn % mine.length];
    if (!round) return first;
    var rest = mine.filter(function (x) { return x !== first; });
    return rest.length ? rest[(turn + round - 1) % rest.length] : first;
  }

  // ---------------------------------------------------------------- the ring: today's light as a dial, noon at the top
  function ring(ms, lat, lon) {
    if (lat == null || !root.PocketSun) return '';
    var t = root.PocketSun.day(ms, lat, lon); if (t.sunrise == null || t.sunset == null) return '';
    var C = 100, R = 66, half = 43200000, ang = function (m) { return ((m - t.noon) / half) * Math.PI; };
    var at = function (a, r) { return (C + r * Math.sin(a)).toFixed(1) + ' ' + (C - r * Math.cos(a)).toFixed(1); };
    var a0 = ang(t.sunrise), a1 = ang(t.sunset), N = 72, rays = '', i;
    for (i = 0; i < N; i++) {
      var a = -Math.PI + (i + 0.5) / N * 2 * Math.PI; if (a > a0 - 0.02 && a < a1 + 0.02) continue;
      var deep = -root.PocketSun.pos(t.noon + a / Math.PI * half, lat, lon).alt; // the deeper the night, the longer the ray
      rays += 'M' + at(a, R - 4) + 'L' + at(a, R + 2 + Math.max(0, Math.min(1, deep / 70)) * 24);
    }
    var n = ang(ms); while (n > Math.PI) n -= 2 * Math.PI; while (n < -Math.PI) n += 2 * Math.PI;
    var p = at(n, R).split(' ');
    var say = 'Daylight from ' + root.PocketSun.clock(t.sunrise) + ' to ' + root.PocketSun.clock(t.sunset) + '. Now ' + root.PocketSun.clock(ms) + '.';
    return '<svg class="w-now-ring" viewBox="0 0 200 200" role="img" aria-label="' + say + '">' +
      '<path class="w-now-day" d="M' + at(a0, R) + 'A' + R + ' ' + R + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + at(a1, R) + '"/>' +
      '<path class="w-now-rays" d="' + rays + '"/><circle class="w-now-halo" cx="' + p[0] + '" cy="' + p[1] + '" r="15"/><circle class="w-now-dot" cx="' + p[0] + '" cy="' + p[1] + '" r="9"/></svg>';
  }

  // ---------------------------------------------------------------- Today
  var DATA = null, HERE = root.document && root.document.currentScript ? root.document.currentScript.src : '';
  function get(k) { try { return JSON.parse(root.localStorage.getItem('now:' + k)); } catch (e) { return null; } }
  function set(k, v) { try { root.localStorage.setItem('now:' + k, JSON.stringify(v)); } catch (e) { /* full or blocked: the screen still works */ } }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function where(place) { var p = DATA.places[place]; return p && p.at ? p.at : [null, null]; }
  function lightLine(place, ms) {
    var at = where(place); if (at[0] == null) return '<b class="w-now-lt">' + LIGHT_NAME[light(ms, null, null)] + '.</b>'; if (!root.PocketSun) return '';
    var l = root.PocketSun.next(ms, at[0], at[1]);
    return '<b>' + esc(l.now) + '.</b> ' + esc(l.line) + (RIDGE[place] || '');
  }
  function field(data, place, ms, step) {
    var at = (data.places[place] || {}).at || [null, null], lt = light(ms, at[0], at[1]);
    var x = pick(data, { place: place, light: lt, day: dayNumber(ms), step: step });
    if (!x) return '';
    return '<section class="w-now" data-light="' + lt + '" data-place="' + esc(place) + '" data-inv="' + esc(x.id) + '" aria-labelledby="w-now-line">' +
      '<div class="w-now-head"><p class="w-now-word w-now-' + x.sense + '"><span>' + esc(data.words[x.sense]) + '</span></p>' + ring(ms, at[0], at[1]) + '</div>' +
      '<h2 id="w-now-line">' + esc(x.line) + '</h2><p class="w-now-meta' + (at[0] == null ? '">' + LIGHT_NAME[lt] + '. ' : ' w-now-only">') + '<span class="w-now-min">' + x.minutes + ' minutes</span></p>' +
      '<div class="w-now-go"><a class="btn w-now-main" href="#/invite/' + esc(x.id) + '"><span class="w-now-v1">Go</span><span class="w-now-v2"><span>' + esc(data.words[x.sense]) + '</span> <span>' + x.minutes + ' min</span></span></a><button type="button" id="w-now-other">Another</button></div></section>';
  }
  function mount(el, o) {
    var place = DATA.places[o.place] ? o.place : 'Elsewhere', key = '', pic = null;
    function hang() { var h = el.querySelector('.w-now-head'); if (pic && h) h.appendChild(pic); }
    function step() { var s = get('step'); return s && s.key === key ? s.n : 0; }
    function draw(focus) {
      var ms = Date.now(), at = where(place), names = Object.keys(DATA.places);
      key = [place, dayKey(ms), light(ms, at[0], at[1])].join('|');
      el.innerHTML = '<label class="w-now-place"><span class="w-now-vh">Where are you?</span><select id="place">' + names.map(function (n) { return '<option' + (n === place ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label>' +
        '<p id="light">' + lightLine(place, ms) + '</p><p id="w-now-save" aria-hidden="true">' + esc(o.saved ? o.saved() : '') + '</p>' + field(DATA, place, ms, step());
      hang();
      el.querySelector('#place').addEventListener('change', function (e) { place = e.target.value; draw('#place'); if (o.onPlace) o.onPlace(place); });
      var other = el.querySelector('#w-now-other');
      if (other) other.addEventListener('click', function () { set('step', { key: key, n: step() + 1 }); draw('#w-now-other'); });
      if (focus && el.querySelector(focus)) el.querySelector(focus).focus({ preventScroll: true });
    }
    function wake() { if (root.document.visibilityState === 'visible') draw(root.document.activeElement && root.document.activeElement.id === 'w-now-other' ? '#w-now-other' : ''); } // the light may have changed in the pocket
    draw(); root.document.addEventListener('visibilitychange', wake);
    return { photo: function (node) { pic = node; hang(); }, destroy: function () { root.document.removeEventListener('visibilitychange', wake); } }; // photo: today's last one, kept through every redraw
  }

  // ---------------------------------------------------------------- one invitation, step by step
  function screen(el, id, o) {
    var x = DATA.invitations.filter(function (y) { return y.id === id; })[0], ms = Date.now(), at = where(o.place);
    if (!x) { el.innerHTML = o.back + '<h1>This invitation has changed</h1><p><a class="btn primary full" href="#/today">See the one for now</a></p>'; return { destroy: function () {} }; }
    var k = o.journal ? KEEP[x.keep] : null, key = dayKey(ms) + ':' + x.id;
    function done() { return !!(get('done') || {})[key]; }
    function mark(on) { var d = get('done') || {}; if (on) d[key] = Date.now(); else delete d[key]; set('done', d); }
    el.innerHTML = '<section class="w-now w-now-open" data-light="' + light(ms, at[0], at[1]) + '">' + o.back +
      '<p class="w-now-word w-now-' + x.sense + '"><span>' + esc(DATA.words[x.sense]) + '</span></p>' +
      '<h1>' + esc(x.line) + '</h1><p class="w-now-meta">' + x.minutes + ' minutes</p>' +
      '<ol class="w-now-how">' + x.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>' +
      (x.care || o.place === 'Toubkal' ? '<p class="w-now-care">' + esc(x.care || 'At a rest stop or where you sleep, with your guide and your group.') + '</p>' : '') + '</section>' +
      '<div class="w-now-end">' + (k ? '<a class="btn primary full" id="w-now-keep" href="' + k[1] + '">' + k[0] + '</a>' : '') +
      '<button type="button" class="full" id="w-now-done"></button>' +
      (x.keep === 'photo' ? '<ul class="links"><li><a href="#/pick"><span>Settings for this light</span></a></li></ul>' : '') + '</div>';
    var b = el.querySelector('#w-now-done'), keep = el.querySelector('#w-now-keep');
    function say() { var d = done(); b.setAttribute('aria-pressed', String(d)); b.textContent = d ? 'Done today' : k ? 'Done, nothing to keep' : 'Done'; }
    say(); b.addEventListener('click', function () { mark(!done()); say(); });
    if (keep) keep.addEventListener('click', function () { mark(true); });
    return { destroy: function () {} };
  }

  // what a lesson leads to outside: an invitation that suits this place and season, or a mission's id
  var NEXT = {};
  function next(lesson, place) {
    var id = NEXT[lesson], x = root.PocketNow.ok && DATA.invitations.filter(function (y) { return y.id === id; })[0];
    if (!x) return /^ch-\d+$/.test(id || '') ? { mission: Number(id.slice(3)) } : null;
    var tags = (DATA.places[place] || DATA.places.Elsewhere).tags;
    return inSeason(x, dayNumber(Date.now())) && x.where.some(function (w) { return tags.indexOf(w) >= 0; }) ? { href: '#/invite/' + x.id, line: x.line } : null;
  }

  root.PocketNow = { ok: false, ready: Promise.resolve(false), pick: pick, light: light, dayNumber: dayNumber, ring: ring, field: field, mount: mount, screen: screen, next: next };
  if (HERE && root.fetch) root.PocketNow.ready = root.fetch(HERE.replace(/[^/]*$/, 'invitations.json')).then(function (r) { if (!r.ok) throw new Error('invitations'); return r.json(); })
    .then(function (d) { DATA = d; root.PocketNow.data = d; root.PocketNow.ok = !!(d && d.invitations && d.invitations.length && d.places); return root.fetch(HERE.replace(/[^/]*$/, 'try.json')).then(function (r) { return r.ok ? r.json() : {}; }).then(function (n) { NEXT = n; }, function () {}); }).then(function () { return root.PocketNow.ok; }).catch(function () { return false; });
})(typeof window === 'undefined' ? globalThis : window);
