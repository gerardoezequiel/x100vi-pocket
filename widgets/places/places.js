/* places: history, food, architecture, field notes and listening for the places of the trip.
   window.PocketWidgets.places.mount(el, { view, city, card, compact, onDone, go, src })
     view: 'places' | 'culture' | 'claims' | 'field' | 'notes' | 'sounds' | 'card' (with card: id)
     compact: true in a lesson (no tabs, no city switch)
     go(cardId | '' | 'culture'): optional, called instead of opening a card in place, so the app can use its own route
   window.PocketPlaces.sheet(spotId, { href }) -> Promise of an element, or null: "History of this place" for the map.
   Data: site/data/places-culture.json (same origin, fetched once). Styles: places.css.
   Notes, sound maps, answers and dates stay on the phone in localStorage ('pocket.places.v1'). Nothing is sent anywhere. */
(function () {
  'use strict';
  if (window.PocketPlaces) return;
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var SRC = (document.currentScript && document.currentScript.src) || '';
  var STORE = 'pocket.places.v1';
  var SVG = 'http://www.w3.org/2000/svg';
  var LETTERS = ['A', 'L', 'I', 'F', 'E'];
  var LIFE = { A: 'Aperture', L: 'Look', I: 'ISO mode', F: 'Focus', E: 'Exposure dial' };
  var TABS = [['places', 'Places'], ['culture', 'Culture'], ['claims', 'Legends'], ['field', 'Field']];
  var KINDS = [['nature', 'Nature'], ['people', 'People'], ['work', 'Work'], ['music', 'Music']];
  var cache = {};

  function rel(p) { try { return new URL(p, SRC || location.href).href; } catch (e) { return p; } }
  function getData(o) {
    var u = o && typeof o.src === 'string' && o.src ? o.src : rel('../../data/places-culture.json');
    if (!cache[u]) {
      cache[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error('places ' + r.status); return r.json(); })
        .then(function (d) { if (!d || !Array.isArray(d.cards) || !Array.isArray(d.cities)) throw new Error('places format'); return d; });
      cache[u].catch(function () { delete cache[u]; });
    }
    return cache[u];
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { /* blocked or damaged */ }
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
    ['been', 'claims', 'notes', 'sounds'].forEach(function (k) { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    return s;
  }
  // Read, change one thing, write: two open copies never overwrite each other. False when the phone refuses to store it.
  function update(fn) {
    var s = load(); fn(s);
    try { localStorage.setItem(STORE, JSON.stringify(s)); return true; } catch (e) { return false; }
  }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = 'w-places-' + c.split(' ').join(' w-places-'); if (txt != null) e.textContent = String(txt); return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function btn(c, txt, fn) { var b = mk('button', c, txt); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function link(c, txt, href) { var a = mk('a', c, txt); a.href = href; return a; }
  function s$(t, at) { var n = document.createElementNS(SVG, t); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
  function dayText(ms) { try { return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function calm() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // ---------------------------------------------------------------- the sun, on this day (pocket-sun.js; no network)
  function sunDay(city) { try { return window.PocketSun ? window.PocketSun.day(Date.now(), city.lat, city.lon) : null; } catch (e) { return null; } }
  // The moment today when the sun stands at a compass bearing, or null when it is down by then.
  function sunAt(az, city) {
    var d = sunDay(city);
    if (!d || !d.sunrise || !d.sunset) return null;
    var S = window.PocketSun, a = d.sunrise, b = d.sunset;
    function turn(ms) { return S.pos(ms, city.lat, city.lon).az; }
    if (!(turn(a) < az && turn(b) > az)) return null;
    while (b - a > 20000) { var m = (a + b) / 2; if (turn(m) < az) a = m; else b = m; }
    return Math.round(a);
  }

  // ---------------------------------------------------------------- one card, used by the widget and by the map
  function cityOf(D, id) { return D.cities.filter(function (c) { return c.id === id; })[0] || D.cities[0]; }
  function cardOf(D, id) { return D.cards.filter(function (c) { return c.id === id; })[0] || null; }
  function art(c, cls) { var i = mk('img', cls); i.src = rel('img/' + c.art + '.svg'); i.alt = ''; i.width = 600; i.height = 400; i.decoding = 'async'; i.addEventListener('error', function () { i.remove(); }); return i; }
  function strip(life) {
    var w = mk('div', 'life'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Camera settings');
    LETTERS.forEach(function (k) {
      if (!life || !life[k]) return;
      var b = mk('b', 'badge is' + k, k); b.setAttribute('aria-label', LIFE[k]);
      add(w, add(mk('div', 'cell'), b, mk('span', 'val', life[k])));
    });
    return w;
  }
  function list(items, cls) { var u = mk('ul', cls || 'dots'); (items || []).forEach(function (t) { add(u, mk('li', '', t)); }); return u; }
  function refs(D) { // numbers sources in the order they are used on this screen
    var ids = [];
    return { mark: function (src) { return (src || []).filter(function (i) { return D.sources[i]; }).map(function (i) { if (ids.indexOf(i) < 0) ids.push(i); return ids.indexOf(i) + 1; }); }, ids: ids };
  }
  function cite(host, nums) { if (nums.length) { host.appendChild(document.createTextNode(' ')); var c = mk('span', 'cite', '[' + nums.join(', ') + ']'); c.setAttribute('aria-label', 'Source ' + nums.join(' and ')); host.appendChild(c); } return host; }
  function sources(D, ids) {
    if (!ids.length) return null;
    var d = mk('details', 'more'), ol = mk('ol', 'src');
    add(d, mk('summary', '', 'Sources (' + ids.length + ')'), mk('p', 'mute', 'These open on the web and need a connection.'), ol);
    ids.forEach(function (i) {
      var s = D.sources[i], li = mk('li');
      if (/^https?:\/\//.test(s.url)) { var a = link('', s.title, s.url); a.target = '_blank'; a.rel = 'noopener noreferrer'; add(li, a); } else add(li, mk('span', '', s.title));
      add(li, mk('span', 'by', s.by)); add(ol, li);
    });
    return d;
  }
  function story(D, c, R, max) {
    var w = mk('div', 'story');
    c.story.slice(0, max || c.story.length).forEach(function (s) {
      var p = mk('p', 'para');
      if (s.v !== 'true') { add(p, mk('b', 'verdict is-' + s.v, D.verdicts[s.v])); p.appendChild(document.createTextNode(' ')); }
      p.appendChild(document.createTextNode(s.t));
      add(w, cite(p, R.mark(s.src)));
    });
    return w;
  }
  function today(c, city) { // "Today at 15:45: sun down the main street"
    var rows = (c.align || []).map(function (a) { var t = sunAt(a.az, city); return t ? [t, a.text] : null; }).filter(Boolean);
    if (!rows.length) return null;
    var u = mk('ul', 'times');
    rows.forEach(function (r) { add(u, add(mk('li'), mk('b', 'time', clock(r[0])), mk('span', '', r[1]))); });
    return add(mk('div', 'today'), mk('p', 'lbl', 'Today'), u);
  }
  function labelled(name, text) { var p = mk('p', 'para'); add(p, mk('b', 'lbl', name)); p.appendChild(document.createTextNode(' ' + text)); return p; }

  function sheet(id, o) {
    o = o || {};
    return getData(o).then(function (D) {
      var c = cardOf(D, id);
      if (!c) return null;
      var R = refs(D), w = mk('section', 'root sheet'); w.className = 'w-places w-places-sheet';
      w.setAttribute('aria-label', 'History of this place');
      add(w, mk('h4', 'h', 'History of this place'), mk('p', 'line', c.line), story(D, c, R, 2), today(c, cityOf(D, c.city)));
      if (c.care) add(w, labelled('Respect:', c.care));
      add(w, link('btn is-primary wide', 'Read the whole card', (o.href || '#/places/') + c.id));
      return w;
    });
  }

  function mount(el, o) {
    o = o || {};
    var dead = false, stops = [];
    var root = document.createElement('div'); root.className = 'w-places'; el.appendChild(root);
    add(root, mk('p', 'mute', 'Opening the places\u2026'));
    var doneSent = false;
    function done() { if (doneSent) return; doneSent = true; if (typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } }
    getData(o).then(function (D) { if (!dead) { start(D); if (typeof o.onReady === 'function') { try { o.onReady(); } catch (e) { /* host */ } } } }).catch(function () {
      if (dead) return;
      root.textContent = '';
      add(root, mk('p', 'mute', 'The places could not load. Open the app once with a connection so it can save them for offline.'));
    });

    function start(D) {
      var asked = o.card ? cardOf(D, o.card) : null;
      var city = cityOf(D, asked ? asked.city : o.city);
      var view = asked ? 'card' : (['places', 'culture', 'claims', 'field', 'notes', 'sounds'].indexOf(o.view) >= 0 ? o.view : 'places');
      var tab = asked && asked.kind === 'culture' ? 'culture' : (view === 'notes' || view === 'sounds' ? 'field' : (view === 'card' ? 'places' : view));
      var cur = asked, item = null, body;

      function halt() { stops.forEach(function (f) { f(); }); stops = []; }
      function toTop() { var r = root.getBoundingClientRect(); if (r.top < 0) window.scrollBy(0, r.top - 12); }
      function show(v, x) { view = v; if (v === 'card') cur = x; else item = x || null; render(); toTop(); var h = body.querySelector('h1, h2, h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
      function open(c) { if (o.go) o.go(c.id, city.id); else show('card', c); }
      function seg(label, opts, now, pick) {
        var g = mk('div', 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
        opts.forEach(function (x) { var b = btn('segbtn', x[1], function () { if (x[0] !== now) pick(x[0]); }); b.setAttribute('aria-pressed', String(x[0] === now)); add(g, b); });
        return g;
      }
      function town(opts, now, pick) { // the new look: one word that opens the list, as on Today
        var l = mk('label', 'town'), s = mk('select'); s.setAttribute('aria-label', 'City');
        opts.forEach(function (x) { var p = mk('option', '', x[1]); p.value = x[0]; p.selected = x[0] === now; add(s, p); });
        s.addEventListener('change', function () { pick(s.value); });
        return add(l, s);
      }
      function counter(states, text) {
        var w = mk('div', 'segs'), ol = mk('ol'); ol.setAttribute('aria-hidden', 'true');
        states.forEach(function (s) { add(ol, mk('li', s ? 'is-' + s : '')); });
        return add(w, ol, mk('span', '', text));
      }
      function always(c) { return c && c.always ? mk('p', 'always', c.always) : null; }
      function here(x) { return x.city === city.id || x.city === 'any'; }
      function saved(ok, host) { if (!ok) add(host, mk('p', 'warn', 'This phone would not store that. Copy it to your Journal before you leave this screen.')); }

      function render() {
        halt(); root.textContent = '';
        if (!o.compact && view !== 'card' && !item) {
          if (D.cities.length > 1) add(root, (document.documentElement.getAttribute('data-look') === 'v2' ? town : seg.bind(null, 'City'))(D.cities.map(function (c) { return [c.id, c.name]; }), city.id, function (id) { city = cityOf(D, id); render(); }));
          add(root, seg('Section', TABS, tab, function (t) { tab = t; view = t; render(); }));
        }
        body = mk('div', 'body'); add(root, body);
        ({ places: places, culture: culture, claims: claims, field: field, notes: notes, sounds: sounds, card: card })[view]();
        if (!calm() && body.animate) body.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.2,0,0,1)' });
      }

      // PLACES and CULTURE: ruled rows with a drawing
      function tiles(kind) {
        var u = mk('ul', 'tiles'), been = load().been;
        D.cards.filter(function (c) { return c.city === city.id && c.kind === kind; }).forEach(function (c) {
          var b = btn('tile', null, function () { open(c); });
          add(b, art(c, 'tileart'), mk('span', 'tilename', c.name || c.title), been[c.id] ? mk('span', 'was', been[c.id]) : null);
          add(u, add(mk('li'), b));
        });
        return u;
      }
      // The lead picture: the next moment when the sun lines up with something, or the first card.
      function lead() {
        var now = Date.now(), best = null, first = null;
        D.cards.forEach(function (c) {
          if (c.city !== city.id) return;
          (c.align || []).forEach(function (a) { var t = sunAt(a.az, city); if (!t) return; if (!first || t < first.t) first = { t: t, c: c, a: a }; if (t > now - 9e5 && (!best || t < best.t)) best = { t: t, c: c, a: a }; });
        });
        var x = best || first, c = x ? x.c : D.cards.filter(function (q) { return q.city === city.id; })[0];
        var b = btn('lead', null, function () { open(c); });
        add(b, art(c, 'leadart'));
        if (x) add(b, mk('span', 'leadtime', clock(x.t)), mk('span', 'leadtext', (best ? '' : 'Tomorrow. ') + x.a.text));
        else add(b, mk('span', 'leadtext', c.line));
        return b;
      }
      function lightToday() {
        var d = sunDay(city), all = [];
        if (!d || !d.sunrise) return null;
        all.push([d.sunrise, 'Sunrise']);
        D.cards.forEach(function (c) { if (c.city === city.id) (c.align || []).forEach(function (a) { var t = sunAt(a.az, city); if (t) all.push([t, a.text]); }); });
        if (d.goldenStart) all.push([d.goldenStart, 'Golden light begins']);
        all.push([d.sunset, 'Sunset']);
        all.sort(function (a, b) { return a[0] - b[0]; });
        var u = mk('ul', 'times'), now = Date.now(), next = false;
        all.forEach(function (r) { var li = add(mk('li'), mk('b', 'time', clock(r[0])), mk('span', '', r[1])); if (r[0] < now) li.classList.add('w-places-past'); else if (!next) { next = true; li.classList.add('w-places-next'); } add(u, li); });
        return add(mk('section', 'today'), mk('h3', 'h', 'The sun in ' + city.name + ' today'), u, mk('p', 'mute', 'Calculated on your phone, on the phone\'s own clock. Hills, walls and cloud are not included.'));
      }
      function places() {
        var R = refs(D);
        add(body, lead(), tiles('place'), mk('h2', 'title gap', city.line), cite(mk('p', 'para', city.intro), R.mark(city.src)), lightToday());
        if (city.care) add(body, mk('h3', 'h', 'Respect'), list(city.care));
        add(body, sources(D, R.ids));
      }
      function culture() { add(body, tiles('culture')); }

      // CARD
      function card() {
        var c = cur, R = refs(D), c0 = cityOf(D, c.city), cul = c.kind === 'culture', H = o.h1 ? 'h2' : 'h3';
        add(body, btn('back', cul ? 'All culture cards' : 'All places', function () { if (o.go) o.go(cul ? 'culture' : '', c0.id); else { tab = cul ? 'culture' : 'places'; city = c0; show(tab); } }));
        add(body, art(c, 'art'), mk(o.h1 ? 'h1' : 'h2', 'title', c.title), mk('p', 'mute', [c.also, c.when].filter(Boolean).join('. ') + '.'), story(D, c, R));
        if (c.look && c.look.length) add(body, mk(H, 'h', 'Look for'), list(c.look));
        if (c.light) add(body, mk(H, 'h', 'The light'), mk('p', 'para', c.light), today(c, c0));
        if (c.photo) add(body, mk(H, 'h', 'Photograph it'), add(mk('div', 'plate'), mk('p', 'goal', c.photo.goal), strip(c.photo.life), labelled('You nailed it when:', c.photo.pass)), always(c0));
        if (c.listen) add(body, mk(H, 'h', 'Listen'), mk('p', 'para', c.listen));
        if (c.care) add(body, mk(H, 'h', 'Respect'), cite(mk('p', 'para', c.care), R.mark(c.care_src)));
        var nav = mk('ul', 'links');
        if (!cul && c.spot !== false) add(nav, add(mk('li'), link('', 'On the map', '#/map/' + (c.lat ? 'at/' + c.lon + ',' + c.lat + ',16/' + encodeURIComponent(c.pin || c.title) : 'spot/' + c.id)))); // a card without its own point has the id of a spot in map/places.json; spot: false, the app has no point for it
        (c.missions || []).forEach(function (n) { add(nav, add(mk('li'), link('', 'Mission ' + n, '#/trip/ch-' + n))); });
        (c.lessons || []).forEach(function (id) { if (D.lesson_titles && D.lesson_titles[id]) add(nav, add(mk('li'), link('', 'Lesson: ' + D.lesson_titles[id], '#/lesson/' + id))); });
        if (nav.children.length) add(body, mk(H, 'h', 'Go further'), nav);
        var was = load().been[c.id], stamp = mk('div', 'stamp'); stamp.setAttribute('aria-live', 'polite');
        function drawStamp(press) {
          stamp.textContent = '';
          if (was) {
            var p = mk('p', 'stamped', (cul ? 'Tried on ' : 'You stood here on ') + was); add(stamp, p);
            if (press && !calm() && p.animate) p.animate([{ transform: 'scale(0.94)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'cubic-bezier(0.2,0,0,1)' });
            add(stamp, btn('btn', 'Undo', function () { update(function (s) { delete s.been[c.id]; }); was = ''; drawStamp(); }));
          } else add(stamp, btn('btn is-primary wide', cul ? 'I tried this' : 'I stood here', function () { was = dayText(Date.now()); saved(update(function (s) { s.been[c.id] = was; }), stamp); drawStamp(true); done(); }));
        }
        drawStamp(false);
        add(body, stamp, sources(D, R.ids));
      }

      // LEGENDS: true, complicated or legend?
      function claims() {
        var all = D.claims.filter(here), ans = load().claims, left = all.filter(function (c) { return !ans[c.id]; });
        var c = item || left[0];
        function states(id) { return all.map(function (x) { return x.id === id ? 'cur' : ans[x.id] ? 'done' : ''; }); }
        if (!all.length) { add(body, mk('p', 'mute', 'No stories to judge here yet.')); return; }
        if (!c) {
          var right = all.filter(function (x) { return ans[x.id] === x.verdict; }).length;
          add(body, mk('h2', 'title', 'You and the sources agree on ' + right + ' of ' + all.length), mk('p', 'para', 'Now the fun part: ask somebody in town to tell you one of the legends, and listen to how they tell it.'));
          var u = mk('ul', 'rows');
          all.forEach(function (x) { add(u, add(mk('li', 'verdictrow'), mk('b', 'verdict is-' + x.verdict, D.verdicts[x.verdict]), mk('span', 'rowtitle', x.claim), mk('span', 'rowline', x.why))); });
          add(body, u, btn('btn wide', 'Judge them again', function () { update(function (s) { all.forEach(function (x) { delete s.claims[x.id]; }); }); item = null; render(); toTop(); }));
          done();
          return;
        }
        var R = refs(D), n = all.indexOf(c) + 1, box = mk('div', 'choices'), out = mk('div', 'answer'); out.setAttribute('aria-live', 'polite');
        add(body, counter(states(c.id), n + ' of ' + all.length), mk('h2', 'claim', c.claim), box, out);
        function reveal(pick) {
          box.textContent = '';
          add(out, mk('p', 'result' + (pick === c.verdict ? ' is-right' : ''), pick === c.verdict ? 'The sources agree with you.' : 'The sources see it differently.'),
            cite(add(mk('p', 'para'), mk('b', 'verdict is-' + c.verdict, D.verdicts[c.verdict]), document.createTextNode(' ' + c.why)), R.mark(c.src)),
            btn('btn is-primary wide', left.length > 1 || !left.length ? 'Next story' : 'See the result', function () { item = null; render(); toTop(); }), sources(D, R.ids));
        }
        [['true', D.verdicts['true']], ['mixed', D.verdicts.mixed], ['legend', D.verdicts.legend]].forEach(function (v) {
          add(box, btn('choice', v[1], function () { update(function (s) { s.claims[c.id] = v[0]; }); reveal(v[0]); }));
        });
      }

      // FIELD: the list of notes and listening prompts
      function promptRows(arr, kind, kept) {
        var u = mk('ul', 'rows');
        arr.filter(here).forEach(function (x) {
          var b = btn('row', null, function () { show(kind, x); });
          add(b, add(mk('span', 'rowtext'), mk('span', 'rowtitle', x.title), mk('span', 'rowline', x.where), kept[x.id] ? mk('span', 'was', 'Kept, ' + dayText(kept[x.id].at)) : null));
          add(u, add(mk('li'), b));
        });
        return u;
      }
      function field() {
        var s = load();
        add(body, mk('h2', 'title', 'First see, then say, then guess'), always(city), mk('h3', 'h', 'Field notes'), promptRows(D.notes, 'notes', s.notes), mk('h3', 'h', 'Listening'), promptRows(D.sounds, 'sounds', s.sounds));
      }
      function backToField() { return btn('back', 'All exercises', function () { tab = 'field'; show(o.compact ? view : 'field'); }); }

      function timer(secs, label) { // a finite minute: a line that empties once, and the seconds in words
        var w = mk('div', 'timer'), bar = mk('span', 'bar'), t = mk('span', 'left', secs + ' s'), end = 0, iv = null;
        var live = mk('span', 'sr'); live.setAttribute('aria-live', 'polite');
        t.setAttribute('aria-hidden', 'true');
        function stop(msg) { if (iv) clearInterval(iv); iv = null; bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)'; b.textContent = label; t.textContent = msg || secs + ' s'; if (msg) live.textContent = msg; }
        var b = btn('btn', label, function () {
          if (iv) { stop(); return; }
          end = Date.now() + secs * 1000; b.textContent = 'Stop'; live.textContent = 'Started';
          if (!calm()) { void bar.offsetWidth; bar.style.transition = 'transform ' + secs + 's linear'; bar.style.transform = 'scaleX(0)'; }
          iv = setInterval(function () { var s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) stop('Done'); else t.textContent = s + ' s'; }, 250);
        });
        stops.push(function () { if (iv) clearInterval(iv); });
        return add(w, add(mk('span', 'track'), bar), add(mk('div', 'timerow'), b, t), live);
      }
      function area(label, hint, val, onInput) {
        var l = mk('label', 'field'), t = document.createElement('textarea'); t.rows = 3; t.value = val || ''; t.className = 'w-places-input';
        t.addEventListener('input', function () { onInput(t.value); });
        return add(l, mk('span', 'lbl', label), hint ? mk('span', 'hint', hint) : null, t);
      }

      // FIELD NOTES: observe, describe, interpret, ask
      var STEPS = ['Observe', 'Describe', 'Interpret', 'Ask'];
      function notes() {
        if (!item) { add(body, mk('p', 'para', 'Choose a scene. Buy a coffee or stand to the side, and stay ten minutes.'), promptRows(D.notes, 'notes', load().notes)); return; }
        var x = item, n = load().notes[x.id] || {}, step = 0, host = mk('div', 'step'), warn = mk('div');
        function keep(k) { return function (v) { n[k] = v; n.at = Date.now(); warn.textContent = ''; saved(update(function (s) { s.notes[x.id] = Object.assign({}, s.notes[x.id], n); }), warn); if (n.saw && n.one && n.two && n.saw.trim() && n.one.trim() && n.two.trim()) done(); }; }
        function draw() {
          halt(); host.textContent = '';
          add(host, counter(STEPS.map(function (_, i) { return i === step ? 'cur' : i < step ? 'done' : ''; }), STEPS[step]));
          if (step === 0) add(host, mk('h3', 'h', 'Camera down. Only look.'), list(x.observe), timer(60, 'Look for one minute'));
          if (step === 1) add(host, mk('h3', 'h', 'Write only what a camera or a microphone could catch'), area('What I saw and heard', 'Not "he was angry". Rather "he put the crate down hard".', n.saw, keep('saw')));
          if (step === 2) add(host, mk('h3', 'h', x.interpret), area('One explanation', '', n.one, keep('one')), area('Another one that also fits', 'If you cannot find one, look again.', n.two, keep('two')));
          if (step === 3) {
            add(host, mk('h3', 'h', x.ask), area('What I learned', 'Ask first if you want to write down somebody\'s words. Leave out names.', n.learned, keep('learned')));
            var msg = mk('p', 'mute'); msg.setAttribute('aria-live', 'polite');
            add(host, btn('btn wide', 'Copy these notes', function () {
              var txt = [x.title + ', ' + dayText(Date.now()), n.saw && 'I saw: ' + n.saw, n.one && 'Perhaps: ' + n.one, n.two && 'Or: ' + n.two, n.learned && 'I learned: ' + n.learned].filter(Boolean).join('\n\n');
              var ok = function () { msg.textContent = 'Copied. Paste it into a new entry in your Journal.'; }, no = function () { msg.textContent = 'This phone did not allow copying. Your notes are still kept here.'; };
              if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, no); else no();
            }), msg, link('btn wide', 'Open the Journal', '#/journal/new/words'));
          }
          var nav = mk('div', 'nav'), prev = btn('btn', 'Back', function () { step--; draw(); });
          prev.disabled = step === 0;
          add(host, add(nav, prev, step < 3 ? btn('btn is-primary', 'Next', function () { step++; draw(); }) : btn('btn is-primary', 'Finish', function () { tab = 'field'; show(o.compact ? 'notes' : 'field'); })));
        }
        add(body, backToField(), mk('h2', 'title', x.title), mk('p', 'mute', x.where), always(city), host, warn); draw();
        add(body, sources(D, (D.method && D.method.notes) || []));
      }

      // LISTENING: you are the dot in the middle; put each sound where it comes from
      function where(m) {
        var d = Math.hypot(m.x, m.y), a = (Math.atan2(m.x, -m.y) * 180 / Math.PI + 360) % 360;
        return ['ahead', 'ahead right', 'right', 'behind right', 'behind', 'behind left', 'left', 'ahead left'][Math.round(a / 45) % 8] + ', ' + (d < 50 ? 'near' : d < 100 ? 'not far' : 'far');
      }
      function shape(k, x, y, r) {
        if (k === 'people') return s$('circle', { cx: x, cy: y, r: r, 'class': 'w-places-ink' });
        if (k === 'work') return s$('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, 'class': 'w-places-ink' });
        if (k === 'music') return s$('path', { d: 'M' + x + ' ' + (y - r * 1.2) + 'L' + (x + r * 1.15) + ' ' + (y + r * 0.9) + 'H' + (x - r * 1.15) + 'z', 'class': 'w-places-ink' });
        return s$('path', { d: 'M' + (x - r * 1.5) + ' ' + y + 'q' + r * 0.75 + ' ' + -r * 1.4 + ' ' + r * 1.5 + ' 0t' + r * 1.5 + ' 0', 'class': 'w-places-wave' });
      }
      function sounds() {
        if (!item) { add(body, mk('p', 'para', 'Choose a listening exercise. All you need is one minute and a safe place to stand.'), promptRows(D.sounds, 'sounds', load().sounds)); return; }
        var x = item, st = load().sounds[x.id] || {}, marks = Array.isArray(st.marks) ? st.marks : [], kind = 'nature', warn = mk('div');
        function keep() { warn.textContent = ''; saved(update(function (s) { if (marks.length) s.sounds[x.id] = { at: Date.now(), marks: marks }; else delete s.sounds[x.id]; }), warn); if (marks.length >= 4) done(); }
        var pick = mk('div'), svg = s$('svg', { viewBox: '-160 -160 320 320', 'class': 'w-places-map', role: 'img', 'aria-label': 'Sound map. Tap where a sound comes from. You are the dot in the middle.' }), rowsEl = mk('ol', 'marks');
        function put(px, py) { var d = Math.hypot(px, py), k = d > 148 ? 148 / d : 1; marks.push({ x: Math.round(px * k), y: Math.round(py * k), k: kind, v: 1, name: '' }); keep(); draw(); }
        function draw() {
          svg.textContent = '';
          [50, 100, 150].forEach(function (r) { svg.appendChild(s$('circle', { cx: 0, cy: 0, r: r, 'class': 'w-places-ring' })); });
          svg.appendChild(s$('path', { d: 'M0 -158l5 9h-10z', 'class': 'w-places-ink' }));
          svg.appendChild(s$('circle', { cx: 0, cy: 0, r: 5, 'class': 'w-places-you' }));
          marks.forEach(function (m, i) {
            for (var v = 1; v < (m.v || 1); v++) svg.appendChild(s$('circle', { cx: m.x, cy: m.y, r: 9 + v * 8, 'class': 'w-places-loud' }));
            svg.appendChild(shape(m.k, m.x, m.y, 7));
            var t = s$('text', { x: m.x + (m.x > 120 ? -14 : 12), y: m.y - 9, 'class': 'w-places-num', 'text-anchor': m.x > 120 ? 'end' : 'start' }); t.textContent = String(i + 1); svg.appendChild(t);
          });
          rowsEl.textContent = '';
          marks.forEach(function (m, i) {
            var inp = document.createElement('input'); inp.type = 'text'; inp.value = m.name || ''; inp.className = 'w-places-input'; inp.placeholder = 'What is it?'; inp.setAttribute('aria-label', 'Name of sound ' + (i + 1)); inp.maxLength = 60;
            inp.addEventListener('input', function () { m.name = inp.value; keep(); });
            var rm = btn('small', 'Remove', function () { marks.splice(i, 1); keep(); draw(); }); rm.setAttribute('aria-label', 'Remove sound ' + (i + 1));
            var ld = btn('small', ['Quiet', 'Clear', 'Loud'][(m.v || 1) - 1], function () { m.v = (m.v || 1) % 3 + 1; keep(); draw(); }); ld.setAttribute('aria-label', 'Sound ' + (i + 1) + ' is ' + ['quiet', 'clear', 'loud'][(m.v || 1) - 1] + '. Change how loud');
            add(rowsEl, add(mk('li'), mk('span', 'markhead', (i + 1) + '. ' + KINDS.filter(function (q) { return q[0] === m.k; })[0][1] + ', ' + where(m)), inp, add(mk('span', 'markbtns'), ld, rm)));
          });
        }
        function drawPick() { pick.textContent = ''; add(pick, seg('Kind of sound', KINDS, kind, function (k) { kind = k; drawPick(); })); }
        svg.addEventListener('click', function (e) {
          var r = svg.getBoundingClientRect(), k = 320 / r.width, px = (e.clientX - r.left) * k - 160, py = (e.clientY - r.top) * k - 160;
          var hit = marks.filter(function (m) { return Math.hypot(m.x - px, m.y - py) < 16; })[0];
          if (hit) { hit.v = (hit.v || 1) % 3 + 1; keep(); draw(); } else if (marks.length < 12) put(px, py);
        });
        // the same without tapping the drawing
        var byHand = mk('details', 'more'), dir = document.createElement('select'), far = document.createElement('select');
        ['Ahead', 'Ahead right', 'Right', 'Behind right', 'Behind', 'Behind left', 'Left', 'Ahead left'].forEach(function (t, i) { dir.add(new Option(t, String(i * 45))); });
        [['Near', 32], ['Not far', 76], ['Far', 128]].forEach(function (t) { far.add(new Option(t[0], String(t[1]))); });
        dir.className = far.className = 'w-places-input'; dir.setAttribute('aria-label', 'Direction'); far.setAttribute('aria-label', 'Distance');
        add(byHand, mk('summary', '', 'Add without tapping the map'), add(mk('div', 'hand'), dir, far, btn('btn', 'Add', function () { if (marks.length >= 12) return; var a = Number(dir.value) * Math.PI / 180, d = Number(far.value); put(Math.sin(a) * d, -Math.cos(a) * d); })));
        drawPick(); draw();
        add(body, backToField(), mk('h2', 'title', x.title), mk('p', 'mute', x.where), always(city), mk('p', 'para', x['do']), mk('h3', 'h', 'Listen for'), list(x.hunt), timer(60, 'Listen for one minute'),
          mk('h3', 'h', 'Draw what you heard'), mk('p', 'mute', 'You are the dot. The arrow is ahead of you. Choose a kind, tap where the sound came from, and tap a mark again to make it louder.'), pick, svg, rowsEl, byHand, warn,
          mk('h3', 'h', 'Then one picture'), mk('p', 'para', x.pair), sources(D, (D.method && D.method.sounds) || []));
      }
      render();
    }
    return { destroy: function () { dead = true; stops.forEach(function (f) { f(); }); stops = []; if (root.parentNode) root.parentNode.removeChild(root); } };
  }

  W.places = { mount: mount };
  window.PocketPlaces = {
    version: '1.0.0',
    sheet: sheet,
    data: getData,
    // new pins for the map: pass as `places` to PocketMap.mount
    spots: function () { return getData().then(function (D) { return D.cards.filter(function (c) { return c.lat; }).map(function (c) { return { id: c.id, name: c.pin || c.title, city: cityOf(D, c.city).name, lat: c.lat, lon: c.lon, note: '', light: c.light }; }); }); },
    // what the traveller kept (notes, sound maps, dates), for the Journal or an export
    kept: load
  };
})();
