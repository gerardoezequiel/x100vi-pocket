/* PocketLost: Get lost. One card at a time, chosen by reading the line you are drawing. Needs pocket-trace.js and pocket-line.js.
 *   PocketLost.mount(el, {place, at: [lat, lon] or null, back, moves, rules, safety, onDone(id)}) -> {destroy}
 * The engine follows the owner's own Derive project (oracle-generator.ts, event-triggers.ts): what you are doing now picks the pack,
 * a pack rests after it is used, no card comes twice until all have come. Nothing is guessed: with no position, the cards are the plain moves.
 * Always a time limit and a way back. Not offered in the mountain, nor when the sun is about to set.
 * Storage: localStorage 'lost:now' while you are out, 'lost:seen'. */
(function (root) {
  'use strict';
  var doc = root.document, HERE = doc && doc.currentScript ? doc.currentScript.src : '';
  var T = 0, U = 1, LAT = 2, LON = 3, ELE = 5, MIN = 60000;
  var REST = { crossed: 8, mark: 8, fast: 8, straight: 8, low: 20, keep: 12, sunset: 999 }; // minutes before the same pack speaks again
  var QUIET = /mosque|zaouia|tomb|cemetery|synagogue|church|station|stop|airport|île|agdal/i; // no games around prayer, graves, buses or the royal gardens
  var WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

  // ---------------------------------------------------------------- reading the walk
  function metres(a, b) { return root.PocketTrace._.metres(a[LAT], a[LON], b[LAT], b[LON]); }
  function read(pts, now) {
    var n = pts.length, last = pts[n - 1], out = { still: 0, pace: null, straight: 0, crossed: 0, away: null };
    if (!n || now - last[U] > 40000) return out;                       // the phone does not know where you are now
    for (var j = n - 1; j > 0 && pts[j][T] - pts[j - 1][U] <= 30000 && metres(pts[j - 1], last) < 15; j--) { /* back to when you came within 15 metres of here */ }
    out.still = (last[U] - pts[j][T]) / 1000;
    var first = pts[0], y = (first[LAT] - last[LAT]) * 111320, x = (first[LON] - last[LON]) * 111320 * Math.cos(last[LAT] * Math.PI / 180);
    out.away = { m: Math.sqrt(x * x + y * y), dir: WINDS[Math.round(((Math.atan2(x, y) * 180 / Math.PI + 360) % 360) / 45) % 8] };
    var d = 0, i;
    for (i = n - 1; i > 0 && last[U] - pts[i - 1][U] < 75000 && pts[i][T] - pts[i - 1][U] <= 30000; i--) d += metres(pts[i - 1], pts[i]);
    if (i < n - 1 && last[U] - pts[i][U] >= 45000) out.pace = d / ((last[U] - pts[i][U]) / 1000);
    // straight: how far back a tight corridor of 15 metres reaches
    for (i = n - 2; i >= 0 && pts[i + 1][T] - pts[i][U] <= 30000; i--) if (!corridor(pts, i, n - 1)) break;
    out.straight = metres(pts[i + 1], last);
    // crossed: on the spot of a point at least five minutes and 150 metres of walking ago
    for (i = n - 1, d = 0; i > 0; i--) {
      d += metres(pts[i - 1], pts[i]);
      if (d > 150 && last[T] - pts[i - 1][U] > 5 * MIN && metres(pts[i - 1], last) < 15) { out.crossed = Math.round((last[T] - pts[i - 1][U]) / MIN); break; }
    }
    return out;
  }
  function corridor(p, a, b) {
    var k = 111320 * Math.cos(p[a][LAT] * Math.PI / 180), bx = (p[b][LON] - p[a][LON]) * k, by = (p[b][LAT] - p[a][LAT]) * 111320, L = Math.sqrt(bx * bx + by * by); if (L < 1) return true;
    for (var i = a + 1; i < b; i += Math.max(1, (b - a) >> 5)) if (Math.abs(((p[i][LON] - p[a][LON]) * k * by - (p[i][LAT] - p[a][LAT]) * 111320 * bx) / L) > 15) return false;
    return true;
  }

  // ---------------------------------------------------------------- dealing
  // s: {last: pack, since: moves since a stop, at: {pack: time}, marks: [names], seen: [ids], kept: time, now}
  // Returns {id, pack, text}. Changes nothing; mount() writes the result into s.
  function deal(s, sig, packs, rnd) {
    var rested = function (k) { return !s.at[k] || s.now - s.at[k] >= REST[k] * MIN; }, stop = s.last === 'still' || s.last === 'rules', pack = null, say = {};
    if (sig.sun != null && sig.sun <= 20 && rested('sunset')) { pack = 'sunset'; say.min = Math.max(1, Math.round(sig.sun)); }
    else if (sig.still >= 45 && !stop) pack = rnd() < 0.6 ? 'still' : 'rules';
    else if (sig.crossed && rested('crossed')) { pack = 'crossed'; say.min = sig.crossed; }
    else if (sig.mark && !QUIET.test(sig.mark) && s.marks.indexOf(sig.mark) < 0 && rested('mark')) { pack = 'mark'; say.name = sig.mark; }
    else if (sig.pace > 1.5 && rested('fast')) pack = 'fast';
    else if (sig.straight >= 250 && rested('straight')) { pack = 'straight'; say.m = Math.round(sig.straight / 10) * 10; }
    else if (sig.low && rested('low')) pack = 'low';
    else if (s.now - s.kept >= 12 * MIN && rested('keep')) pack = 'keep';
    else pack = s.since >= 2 && !stop ? 'rules' : 'moves';
    var ids = packs[pack].map(function (_, i) { return pack + i; }), left = ids.filter(function (id) { return s.seen.indexOf(id) < 0; });
    var from = left.length ? left : ids.filter(function (id) { return id !== s.card; }), id = (from.length ? from : ids)[Math.floor(rnd() * (from.length || ids.length))];
    return { id: id, pack: pack, mark: say.name || null, again: !left.length, text: packs[pack][+id.slice(pack.length)].replace(/\{(\w+)\}/g, function (_, k) { return say[k]; }) };
  }

  // ---------------------------------------------------------------- the screen
  var view = null, o = {}, packs = null, s = null, offs = [], turn = 0, here = null;
  function P() { return root.PocketTrace; }
  function L() { return root.PocketLine; }
  function q(x) { return view.querySelector(x); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(k) { try { return JSON.parse(root.localStorage.getItem('lost:' + k)); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) root.localStorage.removeItem('lost:' + k); else root.localStorage.setItem('lost:' + k, JSON.stringify(v)); } catch (e) { /* blocked: this walk is only in memory */ } }
  function clear() { offs.forEach(function (f) { f(); }); offs = []; turn++; }
  function keep() { set('now', s); }
  function at() { // where you are, else the place chosen on Today
    var p = P().now().pts, l = p[p.length - 1];
    return l ? [l[LAT], l[LON], l[ELE]] : o.at ? [o.at[0], o.at[1], null] : null;
  }
  function sky() { // the hour, and minutes to sunset when there is a place
    var a = at(), now = Date.now(), N = root.PocketNow, S = root.PocketSun, d = a && S ? S.day(now, a[0], a[1]) : null;
    return { light: N ? N.light(now, a ? a[0] : null, a ? a[1] : null) : 'day', sun: d && d.sunset ? (d.sunset - now) / MIN : null, low: d ? now > d.goldenStart : false };
  }
  function high() { var a = at(); return o.place === 'Toubkal' && !P().now().pts.length || !!a && ((a[0] > 31.03 && a[0] < 31.175 && a[1] > -7.98 && a[1] < -7.86) || a[2] > 1400); }
  function field(light, html, cls) { return '<section class="tl-field ' + (cls || '') + '" data-light="' + light + '">' + html + '</section>'; }

  function start() {
    clear();
    var k = sky(), dark = k.light === 'night' || k.light === 'blue' || k.light === 'dawn' || (k.sun != null && k.sun > 0 && k.sun < 20);
    var no = high() || dark;
    var time = [20, 40, 60].filter(function (m) { return k.sun == null || k.sun <= 0 || m <= k.sun; });
    var care = '<p class="tl-how">Note where you start.</p><ul class="plain note">' + (o.safety || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    view.innerHTML = field(k.light, (o.back || '') + '<h1 class="tl-word"><span>' + (no ? 'Not now' : 'Get lost') + '</span></h1><p class="tl-line">' + (no ? 'Getting lost is for daylight, in a town.' : 'One card at a time. It decides the turns.') + '</p>' +
      (no ? '<div class="tl-act tl-lead"><a class="btn tl-go" href="#/today">Something for now</a><a class="btn" href="#/line">Draw the line</a></div>' : '<div class="tl-care">' + care + '</div><fieldset class="tl-mins"><legend class="tl-vh">How long, in minutes?</legend>' + time.map(function (m, i) { return '<label><input type="radio" name="mins" value="' + m + '"' + (i ? '' : ' checked') + '><span>' + m + '<small> min</small></span></label>'; }).join('') + '</fieldset><button type="button" class="tl-go">Go</button>'), no ? 'tl-live tl-lost' : 'tl-start tl-lost') +
      (no ? '' : '<ul class="links"><li><a href="#/line"><span>Or walk your own way, and draw the line</span></a></li></ul>');
    if (no) return;
    q('button.tl-go').addEventListener('click', function () {
      var now = Date.now(), own = !P().now().on;
      s = { id: now, start: now, mins: +q('input:checked').value, own: own, last: '', since: 0, at: {}, marks: [], seen: get('seen') || [], kept: now, card: '', text: '', now: now };
      if (own) P().start();
      next(); out();
    });
  }
  function next() {
    s.now = Date.now();
    var k = sky(), pts = P().now().pts, sig = read(pts, s.now); sig.sun = k.sun != null && k.sun > 0 ? k.sun : null; sig.low = k.low && k.sun > 20; sig.mark = here;
    var c = deal(s, sig, packs, Math.random);
    if (c.again) s.seen = s.seen.filter(function (id) { return id.replace(/\d+$/, '') !== c.pack; });
    s.seen.push(c.id); set('seen', s.seen); s.at[c.pack] = s.now; if (c.mark) s.marks.push(c.mark);
    s.since = c.pack === 'moves' ? s.since + 1 : c.pack === 'still' || c.pack === 'rules' ? 0 : s.since;
    s.last = c.pack; s.card = c.id; s.text = c.text; keep();
  }
  function left() { return Math.ceil(s.mins - (Date.now() - s.start) / MIN); }
  function draw(pts, back, h) { return L().svg([{ pts: pts }], { W: 390, H: h || 300, pad: back ? [34, 40, 44, 40] : [24, 30, 24, 30], least: 160, ends: back }); }

  // Out walking: the card, and under it the line it is making you draw.
  function out() {
    clear(); var mine = turn, drawn = 0, later = 0, night = null;
    if (high()) { finish('Here you stay with your guide. This is where getting lost ends.'); return; }
    view.innerHTML = field(sky().light, '<div class="tl-top"><span class="tl-left"></span><button type="button" class="tl-way">Way back</button></div><h1 class="tl-card" aria-live="polite"></h1><div class="tl-sheet"></div><p class="tl-say" role="status"></p><div class="tl-act"></div>', 'tl-live tl-lost');
    function card() { q('.tl-card').textContent = s.text; }
    function more() { if (P().now().why === 'paused') P().start(); next(); card(); }
    function acts() {
      q('.tl-act').innerHTML = '<button type="button" class="tl-go">Next card</button><button type="button" class="tl-keep">Keep</button>';
      q('.tl-act .tl-go').addEventListener('click', more); q('.tl-act').classList.remove('tl-kept');
      q('.tl-keep').addEventListener('click', function () {
        s.kept = Date.now(); keep();
        q('.tl-act').innerHTML = [['#/journal', 'Photo'], ['#/journal/new/sound', 'Sound'], ['#/journal/new/words', 'Words']].map(function (a) { return '<a class="btn" href="' + a[0] + '">' + a[1] + '</a>'; }).join('') + '<button type="button" class="tl-go">Next card</button>';
        q('.tl-act a').addEventListener('click', function (e) { var J = root.PocketJournal; if (J && J.shoot) { e.preventDefault(); J.shoot(); } });
        q('.tl-act').classList.add('tl-kept'); q('.tl-act .tl-go').addEventListener('click', function () { more(); acts(); q('.tl-act .tl-go').focus(); }); q('.tl-act a').focus();
      });
    }
    function show() {
      if (mine !== turn) return;
      if (left() <= 0) { way(); return; }
      if (high()) { finish('Here you stay with your guide. This is where getting lost ends.'); return; }
      var n = P().now(), say = n.why === 'denied' ? 'Location is off, so no line and no way back from here. The cards still work.' : n.why === 'finding' ? 'Looking for you, to start the line.' : n.why === 'paused' ? 'The app was closed, so the line stopped. The next card starts it again.' : '';
      if (n.pts.length && !s.drew) { s.drew = true; keep(); }
      q('.tl-left').textContent = left() + ' min left'; if (q('.tl-say').textContent !== say) q('.tl-say').textContent = say;
      clearTimeout(later); later = setTimeout(line, Math.max(0, drawn + 2000 - root.performance.now()));
    }
    function line() {
      if (mine !== turn) return; drawn = root.performance.now(); var pts = P().now().pts, l = pts[pts.length - 1];
      if (l && root.PocketPlace) root.PocketPlace.near(l[LAT], l[LON], l[4]).then(function (p) { here = p && p.mark; });
      if (night && night.on()) night.draw(); else if (l) q('.tl-sheet').innerHTML = draw(pts);
    }
    q('.tl-way').addEventListener('click', way);
    card(); acts(); show();
    night = L().night({ may: function () { return P().now().on && !P().now().why && P().now().awake !== false; }, draw: function (el) { el.innerHTML = L().svg([{ pts: P().now().pts }], { W: 390, H: 700, pad: [330, 40, 90, 40], least: 160, pen: 0.8 }) + '<b>' + esc(s.text) + '</b>'; }, lit: line });
    offs.push(P().on(show), night.destroy, function () { clearTimeout(later); });
    var tick = setInterval(show, 10000); offs.push(function () { clearInterval(tick); });
  }

  // The way back: how far and in which direction, and the drawing to find it. Not turn by turn.
  function way() {
    clear(); var mine = turn, over = left() <= 0;
    function text() {
      var a = read(P().now().pts, Date.now()).away, lead = over ? 'Time. ' : '';
      return !a ? lead + 'The phone does not know where you are. Go back the way you remember.' : a.m < 60 ? lead + 'You are back where you started.' : lead + 'You started ' + (a.m < 1000 ? Math.round(a.m / 10) * 10 + '\u00a0m' : (a.m / 1000).toFixed(1) + '\u00a0km') + ' ' + a.dir + ' of here.' + (over ? ' Try without the map first.' : '');
    }
    view.innerHTML = field(sky().light, '<h1 class="tl-card" aria-live="polite"></h1><div class="tl-sheet"></div><div class="tl-act">' + (over ? '' : '<button type="button" class="tl-go">Go on</button>') + '<a class="btn" href="#/map">Map</a><button type="button" class="tl-fin ' + (over ? 'tl-go' : 'tl-end') + '">End</button></div>', 'tl-live tl-lost');
    if (!over) q('.tl-go').addEventListener('click', out);
    q('.tl-fin').addEventListener('click', function () { finish(); });
    function show() { if (mine !== turn) return; var t = text(), pts = P().now().pts; if (q('.tl-card').textContent !== t) q('.tl-card').textContent = t; if (pts.length) q('.tl-sheet').innerHTML = draw(pts, true, 380); }
    show(); var tick = setInterval(show, 5000); offs.push(function () { clearInterval(tick); });
  }

  function walked(from) { // what was kept on this walk; an empty list when the Journal does not answer within a second
    var none = new Promise(function (r) { setTimeout(r, 1000, []); });
    return Promise.race([none, o.kept ? o.kept().catch(function () { return []; }) : none]).then(function (l) { return l.filter(function (e) { return e.at >= from - MIN; }); });
  }
  function finish(why) {
    clear(); var from = s.start, id = s.id, own = s.own, light = sky().light, mine = turn; s = null; set('now', null);
    if (!why && o.onDone) o.onDone(id);
    Promise.all([(own && P().now().on ? P().stop() : Promise.resolve(null)).catch(function () { return null; }), walked(from)]).then(function (r) {
      if (mine !== turn) return;
      var w = r[0], pic = r[1].filter(function (e) { return e.kind === 'photo'; })[0], piece = r[1].filter(function (e) { return e.kind !== 'words' && !e.onlyMe; })[0];
      var ways = [['#/journal/new/words', 'Keep a sentence']];
      if (pic) ways.unshift(['#/journal/day/' + pic.day, 'The photos']);
      if (piece) ways.splice(1, 0, ['#/make/' + piece.day, 'Make']);
      if (w) ways.push(['#/line/' + w.id, 'The line']);
      if (doc.documentElement.getAttribute('data-look') === 'v2') { over(w, pic, piece, why, light); return; }
      view.innerHTML = field(light, '<div class="tl-sheet">' + (w ? L().svg([w], { W: 390, H: 340, pad: [24, 30, 24, 30] }) : '') + '</div><h1 class="tl-card">' + esc(why || 'Sit down somewhere') + '</h1><p class="tl-line tl-last">' + (!why && pic ? 'Look at the photos once and keep one.' : '') + '</p><div class="tl-act tl-lead">' + ways.map(function (a, i) { return '<a class="btn' + (i ? '' : ' tl-go') + '" href="' + esc(a[0]) + '">' + a[1] + '</a>'; }).join('') + '</div>', 'tl-live tl-lost');
    });
  }

  // The new look: only the line, as large as the page, Keep, and one word to go on.
  function over(w, pic, piece, why, light) {
    var big = w && !why && w.metres >= 60; // under 60 metres the phone's own error is as long as the walk
    var go = pic ? '#/journal/day/' + pic.day : '#/journal/new/words', word = piece ? ['#/make/' + piece.day, 'Make'] : w ? ['#/line/' + w.id, 'The line'] : null;
    view.innerHTML = field(light, (big ? '<h1 class="tl-vh">Your walk as one line</h1><div class="tl-sheet"></div>' : '<h1 class="tl-card">' + esc(why || 'Sit down somewhere') + '</h1>') +
      '<div class="tl-act tl-lead"><a class="btn tl-go" href="' + esc(go) + '">Keep</a>' + (word ? '<a class="btn" href="' + esc(word[0]) + '">' + word[1] + '</a>' : '') + '</div>', 'tl-live tl-lost tl-over');
    if (!big) return;
    var box = q('.tl-sheet').getBoundingClientRect();
    q('.tl-sheet').innerHTML = L().svg([w], { W: Math.round(box.width), H: Math.round(box.height), pad: [28, 28, 28, 28] });
  }

  function mount(el, opts) {
    view = el; o = opts; var mine = ++turn;
    var ready = packs ? Promise.resolve() : root.fetch(HERE.replace(/[^/]*$/, 'lost.json')).then(function (r) { if (!r.ok) throw new Error('cards'); return r.json(); }).then(function (d) { packs = d; });
    ready.catch(function () { packs = null; }).then(function () { return P().ready; }).then(function () { // the recorder wakes first, then this screen knows whether the line is still on
      if (mine !== turn) return;
      if (!packs) packs = { still: o.rules, sunset: o.moves, crossed: o.moves, mark: o.moves, fast: o.moves, straight: o.moves, low: o.moves, keep: o.rules };
      packs.moves = o.moves; packs.rules = o.rules;
      s = get('now'); if (s && (!s.id || Date.now() - s.start > 6 * 3600e3)) { s = null; set('now', null); }
      if (!s) { start(); return; }
      if (s.own && !P().now().on) { if (s.drew) { finish(); return; } P().start(); } // stopped on the other screen, or never got going
      out();
    });
    return { destroy: function () { clear(); } };
  }
  root.PocketLost = { mount: mount, _: { read: read, deal: deal, QUIET: QUIET } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PocketLost;
})(typeof window !== 'undefined' ? window : globalThis);
