/* phrases: Tashelhit and Darija phrase cards, a "say it" round and a mark.
   window.PocketWidgets.phrases.mount(el, { lang: 'tsh' | 'dar', mode: 'cards' | 'say' | 'list', groups: ['photo', ...], onDone })
   Data: site/data/phrases.json (fetched once, same origin). Styles: phrases.css (named in the lesson's do.css).
   Progress stays on the phone in localStorage ('pocket.phrases.v1'). No external requests. */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var SRC = (document.currentScript && document.currentScript.src) || '';
  var KEY = 'pocket.phrases.v1';
  var SVG = 'http://www.w3.org/2000/svg';
  var LANGS = ['tsh', 'dar'];
  var MODES = [['cards', 'Cards'], ['say', 'Say it'], ['list', 'All']];
  var cache = {};

  function dataUrl(o) {
    if (o && typeof o.src === 'string' && o.src) return o.src;
    try { return new URL('../../data/phrases.json', SRC || location.href).href; } catch (e) { return 'data/phrases.json'; }
  }
  function getData(o) {
    var u = dataUrl(o);
    if (!cache[u]) {
      cache[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error('phrases ' + r.status); return r.json(); })
        .then(function (d) { if (!d || !Array.isArray(d.phrases)) throw new Error('phrases format'); return d; });
      cache[u].catch(function () { delete cache[u]; });
    }
    return cache[u];
  }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') return s; } catch (e) { /* blocked */ }
    return {};
  }
  // Read, change one key, write: several mounted copies never overwrite each other's progress.
  function update(fn) {
    var s = load();
    s.badges = s.badges && typeof s.badges === 'object' ? s.badges : {};
    s.turned = s.turned && typeof s.turned === 'object' ? s.turned : {};
    fn(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* full or blocked */ }
    return s;
  }
  function badgeOf(l) { var b = load().badges; return b && typeof b[l] === 'string' ? b[l] : ''; }
  function turnedOf(l) { var t = load().turned; return t && Array.isArray(t[l]) ? t[l] : []; }
  function mk(t, c, txt) {
    var e = document.createElement(t);
    if (c) e.className = c;
    if (txt != null) e.textContent = String(txt);
    return e;
  }
  function btn(c, txt, fn) {
    var b = mk('button', c, txt);
    b.type = 'button';
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  // Pronunciations break only at spaces, never inside a word: a-zool stays whole.
  function nb(t) { return String(t == null ? '' : t).replace(/-/g, '\u2011'); }
  function today() {
    try { return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }

  function mount(el, o) {
    o = o || {};
    var dead = false, timers = [];
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var root = mk('div', 'w-phrases');
    el.appendChild(root);
    root.appendChild(mk('p', 'w-phrases-mute', 'Loading phrases\u2026'));

    function later(fn, ms) { var t = setTimeout(function () { if (!dead) fn(); }, ms); timers.push(t); }
    function done() { if (typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } }

    getData(o).then(function (D) { if (!dead) start(D); }).catch(function () {
      if (dead) return;
      root.textContent = '';
      root.appendChild(mk('p', 'w-phrases-mute', 'The phrases could not load. Open the app once with a connection so it can save them for offline.'));
    });

    function start(D) {
      var lang = LANGS.indexOf(o.lang) >= 0 ? o.lang : 'tsh';
      var mode = ['cards', 'say', 'list'].indexOf(o.mode) >= 0 ? o.mode : 'cards';
      var groups = Array.isArray(o.groups) && o.groups.length ? o.groups : null;
      var langInfo = D.langs || {};
      var idx = { tsh: 0, dar: 0 }, back = false, cardsDone = false;
      var round = null; // say-it round state
      var body = null;

      function items() {
        return D.phrases.filter(function (p) { return p && p[lang] && (!groups || groups.indexOf(p.group) >= 0); });
      }
      function byId(id) { for (var i = 0; i < D.phrases.length; i++) if (D.phrases[i].id === id) return D.phrases[i]; return null; }
      function other(l) { return l === 'tsh' ? 'dar' : 'tsh'; }
      function langName(l) { return (langInfo[l] && langInfo[l].name) || (l === 'tsh' ? 'Tashelhit' : 'Darija'); }
      function labels(L) { return Array.isArray(L.labels) && L.labels.length === 2 ? L.labels : ['To a man', 'To a woman']; }
      function code(l, script) { return (l === 'tsh' ? 'shi' : 'ary') + '-' + script; }

      function seg(label, list, cur, pick) {
        var g = mk('div', 'w-phrases-seg');
        g.setAttribute('role', 'group');
        g.setAttribute('aria-label', label);
        list.forEach(function (it) {
          var b = btn('w-phrases-segbtn', it[1], function () { if (it[0] !== cur) pick(it[0]); });
          b.setAttribute('aria-pressed', String(it[0] === cur));
          g.appendChild(b);
        });
        return g;
      }
      function segs(states, label) {
        var w = mk('div', 'w-phrases-segs');
        var ol = mk('ol');
        ol.setAttribute('aria-hidden', 'true');
        states.forEach(function (s) { ol.appendChild(mk('li', s ? 'is-' + s : null)); });
        w.appendChild(ol);
        w.appendChild(mk('span', null, label));
        return w;
      }
      // One phrase in one language: Latin, Tifinagh (Tashelhit only), how to say it.
      function phraseBlock(L, l, big) {
        var f = document.createDocumentFragment();
        var lat = mk('span', big ? 'w-phrases-big' : 'w-phrases-lat', L.latin);
        lat.setAttribute('lang', code(l, 'Latn'));
        f.appendChild(lat);
        if (L.tif) {
          var tif = mk('span', 'w-phrases-tif', L.tif);
          tif.setAttribute('lang', code(l, 'Tfng'));
          f.appendChild(tif);
        }
        if (L.say) {
          var s = mk('span', 'w-phrases-say');
          s.appendChild(mk('b', null, 'Say '));
          s.appendChild(document.createTextNode(nb(L.say)));
          f.appendChild(s);
        }
        return f;
      }
      function answer(p, l, host) {
        var L = p[l];
        if (L.woman) {
          var forms = mk('span', 'w-phrases-forms');
          var lb = labels(L);
          [[lb[0], L], [lb[1], L.woman]].forEach(function (r) {
            var row = mk('span', 'w-phrases-form');
            row.appendChild(mk('span', 'w-phrases-formlbl', r[0]));
            row.appendChild(phraseBlock(r[1], l, true));
            forms.appendChild(row);
          });
          host.appendChild(forms);
        } else {
          host.appendChild(phraseBlock(L, l, true));
        }
        if (L.note) host.appendChild(mk('span', 'w-phrases-note', nb(L.note)));
        var O = p[other(l)];
        if (O && O.latin) {
          var line = mk('span', 'w-phrases-other');
          line.appendChild(mk('b', null, 'In ' + langName(other(l)) + ': '));
          var ol = mk('span', null, O.latin + (O.woman ? ' / ' + O.woman.latin : ''));
          ol.setAttribute('lang', code(other(l), 'Latn'));
          line.appendChild(ol);
          if (O.say) line.appendChild(document.createTextNode(' (' + nb(O.say) + (O.woman && O.woman.say ? ' / ' + nb(O.woman.say) : '') + ')'));
          host.appendChild(line);
        }
        if (L.check) host.appendChild(mk('span', 'w-phrases-check', 'Check with a local'));
      }
      // The card turn: a quarter turn out, swap the face, a quarter turn in. Transform only.
      function turn(card, swap) {
        if (reduce) { swap(); return; }
        card.classList.add('is-out');
        later(function () {
          swap();
          card.classList.remove('is-out');
          card.classList.add('is-in');
          void card.offsetWidth;
          card.classList.remove('is-in');
        }, 140);
      }
      function arrive(node) {
        if (reduce) return;
        node.classList.add('is-new');
        void node.offsetWidth;
        requestAnimationFrame(function () { node.classList.remove('is-new'); });
      }

      function render() {
        root.textContent = '';
        root.appendChild(seg('Language', LANGS.map(function (l) { return [l, langName(l)]; }), lang, function (l) { lang = l; back = false; round = null; render(); }));
        root.appendChild(seg('Practice mode', MODES, mode, function (m) { mode = m; back = false; round = null; render(); }));
        var where = langInfo[lang] && langInfo[lang].where;
        if (where) root.appendChild(mk('p', 'w-phrases-where', where));
        body = mk('div', 'w-phrases-body');
        root.appendChild(body);
        if (mode === 'cards') cards();
        else if (mode === 'say') say();
        else list();
        arrive(body);
      }

      // CARDS
      function cards() {
        var list = items();
        if (!list.length) { body.appendChild(mk('p', 'w-phrases-mute', 'No phrases here yet.')); return; }
        var i = Math.max(0, Math.min(idx[lang], list.length - 1));
        idx[lang] = i;
        var p = list[i];
        var seen = turnedOf(lang).slice();
        body.appendChild(segs(list.map(function (q, k) { return k === i ? 'cur' : (seen.indexOf(q.id) >= 0 ? 'done' : ''); }), (i + 1) + ' of ' + list.length));
        var card = btn('w-phrases-card');
        var live = mk('span', 'w-phrases-face');
        live.setAttribute('aria-live', 'polite');
        card.appendChild(live);
        function fill() {
          live.textContent = '';
          card.classList.toggle('is-back', back);
          if (!back) {
            live.appendChild(mk('span', 'w-phrases-en', p.en));
            var g = (D.groups || []).filter(function (x) { return x.id === p.group; })[0];
            if (g) live.appendChild(mk('span', 'w-phrases-meta', g.title));
            if (p.when) live.appendChild(mk('span', 'w-phrases-meta', p.when));
            live.appendChild(mk('span', 'w-phrases-hint', 'Say it in ' + langName(lang) + ', then tap to turn'));
          } else {
            live.appendChild(mk('span', 'w-phrases-meta w-phrases-top', p.en));
            answer(p, lang, live);
          }
        }
        fill();
        card.addEventListener('click', function () {
          turn(card, function () {
            back = !back;
            fill();
            if (back && seen.indexOf(p.id) < 0) {
              seen.push(p.id);
              update(function (s) { var t = Array.isArray(s.turned[lang]) ? s.turned[lang] : (s.turned[lang] = []); if (t.indexOf(p.id) < 0) t.push(p.id); });
              // the current segment keeps its tick; it shows as done once you move on
              if (!cardsDone && list.every(function (q) { return seen.indexOf(q.id) >= 0; })) { cardsDone = true; done(); }
            }
          });
        });
        body.appendChild(card);
        var nav = mk('div', 'w-phrases-nav');
        var prev = btn('w-phrases-btn', 'Back', function () { idx[lang] = i - 1; back = false; render(); });
        prev.disabled = i === 0;
        var next = btn('w-phrases-btn is-primary', i === list.length - 1 ? 'First card' : 'Next', function () { idx[lang] = i === list.length - 1 ? 0 : i + 1; back = false; render(); });
        nav.appendChild(prev);
        nav.appendChild(next);
        body.appendChild(nav);
        if (!cardsDone && list.every(function (q) { return seen.indexOf(q.id) >= 0; })) { cardsDone = true; done(); }
      }

      // SAY IT: a short walk, one situation at a time; "Not yet" comes back at the end.
      function mark(l, earned, press) {
        var b = (D.badges || {})[l] || {};
        var m = mk('div', 'w-phrases-mark' + (earned ? ' is-earned' : '') + (press && !reduce ? ' is-press' : ''));
        var svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 0 64 64');
        svg.setAttribute('class', 'w-phrases-markart');
        svg.setAttribute('aria-hidden', 'true');
        [['path', { d: 'M12 10h40a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H30l-11 10V42h-7a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z' }],
          ['rect', { x: '20', y: '19', width: '24', height: '15', rx: '2' }],
          ['circle', { cx: '32', cy: '26.5', r: '4.5' }],
          ['path', { d: 'M38 19v-3h4v3' }]].forEach(function (s) {
          var n = document.createElementNS(SVG, s[0]);
          Object.keys(s[1]).forEach(function (k) { n.setAttribute(k, s[1][k]); });
          svg.appendChild(n);
        });
        m.appendChild(svg);
        var t = mk('div', 'w-phrases-marktext');
        t.appendChild(mk('span', 'w-phrases-markname', b.name || ('Asked in ' + langName(l))));
        t.appendChild(mk('span', earned ? 'w-phrases-markdate' : 'w-phrases-markrule', earned ? (badgeOf(l) || 'Earned') : (b.rule || 'Finish the round with every phrase marked Got it.')));
        m.appendChild(t);
        return m;
      }
      function say() {
        var P = (D.practice || {})[lang];
        var steps = P && Array.isArray(P.steps) ? P.steps.filter(function (s) { var q = byId(s.id); return q && q[lang]; }) : [];
        if (!steps.length) { body.appendChild(mk('p', 'w-phrases-mute', 'No practice round here yet.')); return; }
        if (!round) {
          body.appendChild(mk('h3', 'w-phrases-h', P.title || 'Practice round'));
          if (P.intro) body.appendChild(mk('p', 'w-phrases-p', P.intro));
          body.appendChild(mark(lang, !!badgeOf(lang), false));
          var go = btn('w-phrases-btn is-primary w-phrases-wide', badgeOf(lang) ? 'Walk it again' : 'Start the walk', function () {
            round = { queue: steps.map(function (_, k) { return k; }), state: steps.map(function () { return ''; }), shown: false, retries: 0 };
            render();
          });
          body.appendChild(go);
          return;
        }
        if (!round.queue.length) {
          var first = !badgeOf(lang);
          if (first) update(function (s) { if (!s.badges[lang]) s.badges[lang] = today() || 'Earned'; });
          body.appendChild(mk('h3', 'w-phrases-h', 'You walked it'));
          body.appendChild(mk('p', 'w-phrases-p', (round.retries ? 'Every phrase said, with ' + (['', 'one', 'two', 'three', 'four', 'five'][round.retries] || round.retries) + (round.retries === 1 ? ' more go.' : ' more goes.') : 'Every phrase said first time.') + ' Now try one for real, and accept any answer.'));
          body.appendChild(mark(lang, true, first));
          body.appendChild(btn('w-phrases-btn w-phrases-wide', 'Walk it again', function () { round = null; render(); }));
          done();
          return;
        }
        var k = round.queue[0], s = steps[k], p = byId(s.id);
        body.appendChild(segs(round.state.map(function (v, j) { return j === k ? 'cur' : v; }), (round.state.filter(function (v) { return v === 'done'; }).length) + ' of ' + steps.length));
        var plate = mk('div', 'w-phrases-situ');
        if (s.where) plate.appendChild(mk('p', 'w-phrases-meta', s.where));
        plate.appendChild(mk('p', 'w-phrases-en', s.prompt || p.en));
        var ans = mk('div', 'w-phrases-ans');
        ans.setAttribute('aria-live', 'polite');
        plate.appendChild(ans);
        body.appendChild(plate);
        var nav = mk('div', 'w-phrases-nav');
        if (!round.shown) {
          nav.appendChild(btn('w-phrases-btn is-primary', 'I said it: show me', function () {
            turn(plate, function () { round.shown = true; render(); });
          }));
        } else {
          answer(p, lang, ans);
          nav.appendChild(btn('w-phrases-btn', 'Not yet', function () {
            round.queue.push(round.queue.shift());
            round.retries++;
            round.shown = false;
            render();
          }));
          nav.appendChild(btn('w-phrases-btn is-primary', 'Got it', function () {
            round.state[k] = 'done';
            round.queue.shift();
            round.shown = false;
            render();
          }));
        }
        body.appendChild(nav);
      }

      // ALL: where to use which, the sounds, every phrase, numbers, sources.
      function list() {
        if (Array.isArray(D.where) && D.where.length) {
          body.appendChild(mk('h3', 'w-phrases-h', 'Which language where'));
          var ul = mk('ul', 'w-phrases-rows');
          D.where.forEach(function (w) {
            var li = mk('li');
            li.appendChild(mk('span', 'w-phrases-rowtitle', w.place));
            li.appendChild(mk('span', 'w-phrases-rowtext', w.text));
            ul.appendChild(li);
          });
          body.appendChild(ul);
        }
        if (Array.isArray(D.sounds) && D.sounds.length) {
          body.appendChild(mk('h3', 'w-phrases-h', 'Sounds to know'));
          var su = mk('ul', 'w-phrases-rows');
          D.sounds.forEach(function (s) {
            var li = mk('li', 'w-phrases-sound');
            li.appendChild(mk('span', 'w-phrases-rowtitle', s.key));
            li.appendChild(mk('span', 'w-phrases-rowtext', s.text));
            su.appendChild(li);
          });
          body.appendChild(su);
        }
        var order = [lang, other(lang)];
        (D.groups || []).forEach(function (g) {
          var ps = D.phrases.filter(function (p) { return p.group === g.id && (!groups || groups.indexOf(p.group) >= 0); });
          if (!ps.length) return;
          body.appendChild(mk('h3', 'w-phrases-h', g.title));
          var ul = mk('ul', 'w-phrases-rows');
          ps.forEach(function (p) {
            var li = mk('li');
            li.appendChild(mk('span', 'w-phrases-rowtitle', p.en));
            order.forEach(function (l) {
              var L = p[l];
              if (!L) return;
              var line = mk('span', 'w-phrases-line' + (l === lang ? ' is-main' : ''));
              line.appendChild(mk('span', 'w-phrases-formlbl', langName(l) + (L.woman ? ', ' + labels(L)[0].toLowerCase() : '')));
              line.appendChild(phraseBlock(L, l, false));
              li.appendChild(line);
              if (L.woman) {
                var lw = mk('span', 'w-phrases-line' + (l === lang ? ' is-main' : ''));
                lw.appendChild(mk('span', 'w-phrases-formlbl', langName(l) + ', ' + labels(L)[1].toLowerCase()));
                lw.appendChild(phraseBlock(L.woman, l, false));
                li.appendChild(lw);
              }
              if (L.note) li.appendChild(mk('span', 'w-phrases-rowtext', nb(L.note)));
              if (L.check) li.appendChild(mk('span', 'w-phrases-check', langName(l) + ': check with a local'));
            });
            if (p.note) li.appendChild(mk('span', 'w-phrases-rowtext', nb(p.note)));
            ul.appendChild(li);
          });
          body.appendChild(ul);
        });
        var N = D.numbers;
        if (N && Array.isArray(N.rows) && N.rows.length) {
          body.appendChild(mk('h3', 'w-phrases-h', 'Numbers'));
          if (N.note) body.appendChild(mk('p', 'w-phrases-p', N.note));
          var nu = mk('ul', 'w-phrases-rows w-phrases-nums');
          N.rows.forEach(function (r) {
            var li = mk('li');
            li.appendChild(mk('span', 'w-phrases-num', r.n));
            var cell = mk('span', 'w-phrases-numcell');
            order.forEach(function (l) {
              if (!r[l]) return;
              var line = mk('span', 'w-phrases-line' + (l === lang ? ' is-main' : ''));
              line.appendChild(mk('span', 'w-phrases-formlbl', langName(l)));
              line.appendChild(phraseBlock(r[l], l, false));
              cell.appendChild(line);
            });
            li.appendChild(cell);
            nu.appendChild(li);
          });
          body.appendChild(nu);
        }
        if (D.spelling_note) body.appendChild(mk('p', 'w-phrases-p w-phrases-mute', D.spelling_note));
        if (Array.isArray(D.sources) && D.sources.length) {
          body.appendChild(mk('h3', 'w-phrases-h', 'Sources'));
          var so = mk('ul', 'w-phrases-src');
          D.sources.forEach(function (s) { so.appendChild(mk('li', null, s.title)); });
          body.appendChild(so);
        }
      }

      render();
    }

    return {
      destroy: function () {
        dead = true;
        timers.forEach(clearTimeout);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  W.phrases = { mount: mount };
})();
