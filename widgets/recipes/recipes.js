/*
 * X100VI Pocket: Recipes widget.
 *   PocketWidgets.recipes.mount(element, { data, dataUrl }) -> { destroy() }
 * Plain script, no libraries, no external requests (links to author pages are plain anchors).
 * All text and every camera value comes from data/recipes.json; nothing is computed or invented
 * except counts of typed recipes and the practice score.
 */
(function () {
  'use strict';
  window.PocketWidgets = window.PocketWidgets || {};

  var PFX = 'x100vi-recipes-';
  var K_TYPED = PFX + 'typed', K_SEND = PFX + 'send', K_SET = PFX + 'set';
  var QCOUNT = 5;
  var live = []; // mounted instances, so a second mount on the same element replaces the first
  var uid = 0;

  function load(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode: keep going */ } }

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'class') el.className = attrs[k];
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function mount(root, options) {
    options = options || {};
    live = live.filter(function (inst) {
      if (inst.root === root) { inst.destroy(); return false; }
      return true;
    });

    var id = ++uid;
    var base = options.base || '';
    var onDoneFired = false;
    var listeners = [];
    var dead = false;
    function on(el, ev, fn) { el.addEventListener(ev, fn); listeners.push([el, ev, fn]); }

    var data, byId = {}, set1Ids = {};
    var typed = {}, sendDone = {};
    var cur = 0;               // current set index
    var open = {};             // open slot cards, keyed "setIndex:slot"
    var refs = { typedBtns: [], rowMarks: [] };
    var quiz = null;

    root.textContent = '';
    root.classList.add('w-recipes');
    var shell = h('div', { class: 'w-recipes-in' });
    root.appendChild(shell);
    shell.appendChild(h('p', { class: 'w-recipes-note', text: 'Loading the recipes...', role: 'status' }));

    function start(d) {
      if (dead) return;
      data = d;
      d.recipes.forEach(function (r) { byId[r.id] = r; });
      d.sets[0].slots.forEach(function (s) { set1Ids[s.recipe] = true; });
      (load(K_TYPED, []) || []).forEach(function (rid) { if (byId[rid]) typed[rid] = true; });
      (load(K_SEND, []) || []).forEach(function (i) { sendDone[i] = true; });
      var saved = load(K_SET, 0);
      cur = (typeof saved === 'number' && d.sets[saved]) ? saved : 0;
      if (options.set) {
        for (var si = 0; si < d.sets.length; si++) if (d.sets[si].id === options.set || d.sets[si].id === String(options.set).replace('set-', 'set')) cur = si;
      }
      build();
    }

    if (options.data) start(options.data);
    else {
      fetch(options.dataUrl || 'data/recipes.json', { credentials: 'same-origin' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(start)
        .catch(function () {
          if (dead) return;
          shell.textContent = '';
          shell.appendChild(h('p', { class: 'w-recipes-note', text: 'The recipes could not be loaded. Open the app once online, then try again.', role: 'alert' }));
        });
    }

    /* ---------- build ---------- */
    var el = {};
    function build() {
      shell.textContent = '';
      refs = { typedBtns: [], rowMarks: [] };

      // progress
      el.progText = h('p', { class: 'w-recipes-prog-main' });
      el.progSub = h('p', { class: 'w-recipes-note w-recipes-prog-sub' });
      el.fill = h('span', { class: 'w-recipes-fill' });
      var bar = h('div', { class: 'w-recipes-bar', 'aria-hidden': 'true' }, [el.fill]);
      shell.appendChild(h('section', { class: 'w-recipes-prog', 'aria-label': 'Typing progress' }, [el.progText, bar, el.progSub]));

      if (data.note) shell.appendChild(h('p', { class: 'w-recipes-note w-recipes-howto', text: data.note }));

      // set picker
      var picker = h('div', { class: 'w-recipes-seg', role: 'group', 'aria-label': 'Choose a set' });
      el.setBtns = data.sets.map(function (s, i) {
        var b = h('button', { type: 'button', class: 'w-recipes-setbtn', 'aria-pressed': 'false' }, [
          h('span', { text: 'Set ' + (i + 1) })
        ]);
        if (s.on_camera) {
          b.appendChild(h('span', { class: 'w-recipes-dot', 'aria-hidden': 'true' }));
          b.appendChild(h('span', { class: 'w-recipes-sr', text: ', ' + (s.badge || 'On your camera') }));
        }
        on(b, 'click', function () { selectSet(i); });
        picker.appendChild(b);
        return b;
      });
      shell.appendChild(picker);

      el.setHead = h('div', { class: 'w-recipes-sethead', 'aria-live': 'polite' });
      shell.appendChild(el.setHead);
      el.slots = h('ul', { class: 'w-recipes-slots' });
      shell.appendChild(el.slots);

      shell.appendChild(buildSend());
      el.quizHost = h('section', { class: 'w-recipes-sec w-recipes-quiz', 'aria-labelledby': 'w-recipes-q-h' + id });
      shell.appendChild(el.quizHost);
      shell.appendChild(buildNot());

      renderSet();
      newQuiz();
      refreshTyped();
      if (options.section === 'send') { el.sendTog.click(); el.sendSec.scrollIntoView(); }
      else if (options.section === 'practice') el.quizHost.scrollIntoView();
    }

    function selectSet(i) {
      cur = i; save(K_SET, i);
      renderSet();
      newQuiz();
    }

    /* ---------- set + slots ---------- */
    function renderSet() {
      var s = data.sets[cur];
      el.setBtns.forEach(function (b, i) { b.setAttribute('aria-pressed', i === cur ? 'true' : 'false'); });
      el.setHead.textContent = '';
      el.setHead.appendChild(h('h2', { class: 'w-recipes-h2', text: s.title }));
      el.setHead.appendChild(h('p', { class: 'w-recipes-badge' + (s.on_camera ? '' : ' off'), text: s.on_camera ? (s.badge || 'On your camera') : 'Not on your camera' }));
      el.setHead.appendChild(h('p', { class: 'w-recipes-theme', text: s.theme }));

      el.slots.textContent = '';
      refs.typedBtns = []; refs.rowMarks = [];
      s.slots.forEach(function (sl) { el.slots.appendChild(slotItem(sl)); });
    }

    function slotItem(sl) {
      var s0 = data.sets[cur];
      var r = byId[sl.recipe];
      var key = cur + ':' + sl.slot;
      var panelId = 'w-recipes-p' + id + '-' + cur + sl.slot;
      var isOpen = !!open[key];
      var mark = h('span', { class: 'w-recipes-mark', 'data-rid': r.id, 'aria-hidden': 'true', text: 'Typed' });
      refs.rowMarks.push(mark);
      var btn = h('button', { type: 'button', class: 'w-recipes-row', 'aria-expanded': String(isOpen), 'aria-controls': panelId }, [
        h('span', { class: 'w-recipes-slot', 'aria-hidden': 'true', text: sl.slot }),
        h('span', { class: 'w-recipes-main' }, [
          h('span', { class: 'w-recipes-titleline' }, [
            h('span', { class: 'w-recipes-title' }, [h('span', { class: 'w-recipes-sr', text: sl.slot + ', ' }), r.title]),
            mark
          ]),
          h('span', { class: 'w-recipes-chips' }, [h('span', { class: 'w-recipes-chip', text: data.roles[sl.slot] })]),
          h('span', { class: 'w-recipes-line', text: sl.role }),
          h('span', { class: 'w-recipes-dial', text: 'Dial ' + r.dial })
        ]),
        h('span', { class: 'w-recipes-chev', 'aria-hidden': 'true' })
      ]);
      var panel = h('div', { class: 'w-recipes-panel', id: panelId, role: 'region', 'aria-label': r.title + ' recipe' });
      panel.hidden = !isOpen;
      var built = false;
      var sr = null;
      (s0.recipes || []).forEach(function (x) { if (x.slot === sl.slot) sr = x; });
      function fill() { if (!built) { panel.appendChild(card(r, sr)); built = true; } }
      if (isOpen) fill();
      on(btn, 'click', function () {
        var now = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(now));
        open[key] = now;
        if (now) { fill(); panel.hidden = false; refreshTyped(); } else panel.hidden = true;
      });
      return h('li', { class: 'w-recipes-item' }, [btn, panel]);
    }

    function card(r, sr) {
      var c = h('div', { class: 'w-recipes-card' });
      c.appendChild(h('p', { class: 'w-recipes-kind', text: r.kind === 'bw' ? 'Black and white' : 'Colour' }));
      if (sr && sr.sample) {
        var im = h('img', { class: 'w-recipes-sample', src: base + sr.sample, alt: 'Sample: ' + r.title + ' on the camera', loading: 'lazy', decoding: 'async' });
        c.appendChild(h('figure', { class: 'w-recipes-fig' }, [im, h('figcaption', { class: 'w-recipes-note', text: 'Sample from your camera' })]));
      }
      if (sr && sr.not_on_camera) c.appendChild(h('p', { class: 'w-recipes-off', text: sr.not_on_camera }));
      c.appendChild(h('div', { class: 'w-recipes-name' }, [
        h('span', { class: 'w-recipes-lab', text: 'Name to type' }),
        h('span', { class: 'w-recipes-nameval', text: r.name })
      ]));
      c.appendChild(h('p', { class: 'w-recipes-why' }, [h('b', { text: 'Why. ' }), r.why]));
      c.appendChild(h('p', { class: 'w-recipes-why' }, [h('b', { text: 'When. ' }), r.when]));
      c.appendChild(h('dl', { class: 'w-recipes-two' }, [
        h('div', {}, [h('dt', { text: 'Exposure dial start' }), h('dd', { text: r.dial })]),
        h('div', {}, [h('dt', { text: 'ISO' }), h('dd', { text: r.iso })])
      ]));

      c.appendChild(h('h3', { class: 'w-recipes-h3', text: 'Values, in the order to type' }));
      var ol = h('ol', { class: 'w-recipes-vals' });
      r.values.forEach(function (v) {
        var val = h('span', { class: 'w-recipes-val' }, [v[1]]);
        if (v[2]) val.appendChild(h('span', { class: 'w-recipes-tweak', text: 'tweak' }));
        ol.appendChild(h('li', { class: v[2] ? 'is-tweak' : null }, [h('span', { class: 'w-recipes-vl', text: v[0] }), val]));
      });
      c.appendChild(ol);
      c.appendChild(h('p', { class: 'w-recipes-note', text: 'Also set: ' + data.same_in_all }));
      c.appendChild(h('p', { class: 'w-recipes-note', text: data.editor_order }));

      if (r.tweaks && r.tweaks.length) {
        c.appendChild(h('h3', { class: 'w-recipes-h3', text: 'Tweaks' }));
        var ul = h('ul', { class: 'w-recipes-list' });
        r.tweaks.forEach(function (t) { ul.appendChild(h('li', { text: t })); });
        c.appendChild(ul);
      }
      if (r.adapted && r.adapted.length) {
        c.appendChild(h('h3', { class: 'w-recipes-h3', text: 'Adapted' }));
        var ua = h('ul', { class: 'w-recipes-list' });
        r.adapted.forEach(function (t) { ua.appendChild(h('li', { text: typeof t === 'string' ? t : JSON.stringify(t) })); });
        c.appendChild(ua);
      }

      c.appendChild(h('p', { class: 'w-recipes-meta', text: r.made_for + '. Published ' + r.published + '.' }));
      c.appendChild(h('p', { class: 'w-recipes-meta', text: r.popularity }));
      if (set1Ids[r.id]) c.appendChild(h('p', { class: 'w-recipes-meta', text: 'In Set 1, so it is already on your camera. Typing it is optional.' }));
      if (r.source) c.appendChild(h('p', { class: 'w-recipes-meta' }, [
        h('a', { href: r.source, target: '_blank', rel: 'noopener noreferrer', text: 'Author page (online)' })
      ]));

      var t = h('button', { type: 'button', class: 'w-recipes-typed', 'data-rid': r.id, 'aria-pressed': 'false' }, [
        h('span', { class: 'w-recipes-box', 'aria-hidden': 'true' }),
        h('span', { text: 'Typed in FUJISTYLE' })
      ]);
      on(t, 'click', function () {
        if (typed[r.id]) delete typed[r.id]; else typed[r.id] = true;
        save(K_TYPED, Object.keys(typed));
        refreshTyped();
      });
      refs.typedBtns.push(t);
      c.appendChild(t);
      return c;
    }

    function refreshTyped() {
      refs.typedBtns.forEach(function (b) { b.setAttribute('aria-pressed', typed[b.getAttribute('data-rid')] ? 'true' : 'false'); });
      refs.rowMarks.forEach(function (m) { m.classList.toggle('on', !!typed[m.getAttribute('data-rid')]); });
      var total = data.recipes.length;
      var n = Object.keys(typed).length;
      var left = data.recipes.filter(function (r) { return !set1Ids[r.id] && !typed[r.id]; }).length;
      el.progText.textContent = n + ' of ' + total + ' typed';
      el.progSub.textContent = left + ' to type after Set 1';
      el.fill.style.transform = 'scaleX(' + (total ? n / total : 0) + ')';
    }

    /* ---------- send panel ---------- */
    function buildSend() {
      var sd = data.send;
      var sec = h('section', { class: 'w-recipes-sec', 'aria-labelledby': 'w-recipes-s-h' + id });
      sec.appendChild(h('h2', { class: 'w-recipes-h2', id: 'w-recipes-s-h' + id, text: 'Send a set with FUJISTYLE' }));
      sec.appendChild(h('div', { class: 'w-recipes-gate', role: 'note' }, [
        h('span', { class: 'w-recipes-gate-k', text: 'Gate' }),
        h('p', { text: sd.gate })
      ]));
      var bodyId = 'w-recipes-sb' + id;
      var tog = h('button', { type: 'button', class: 'w-recipes-more', 'aria-expanded': 'false', 'aria-controls': bodyId }, [
        h('span', { text: 'Needs, facts and steps' }), h('span', { class: 'w-recipes-chev', 'aria-hidden': 'true' })
      ]);
      var body = h('div', { id: bodyId, class: 'w-recipes-body' });
      body.hidden = true;
      on(tog, 'click', function () {
        var now = tog.getAttribute('aria-expanded') !== 'true';
        tog.setAttribute('aria-expanded', String(now)); body.hidden = !now;
      });

      body.appendChild(h('h3', { class: 'w-recipes-h3', text: 'You need' }));
      body.appendChild(list(sd.needs));
      body.appendChild(h('h3', { class: 'w-recipes-h3', text: 'Facts' }));
      body.appendChild(list(sd.facts));
      body.appendChild(h('h3', { class: 'w-recipes-h3', text: 'Steps' }));
      var steps = h('ol', { class: 'w-recipes-steps' });
      var stepBtns = [];
      sd.steps.forEach(function (st, i) {
        var b = h('button', { type: 'button', class: 'w-recipes-stepbtn', 'aria-pressed': sendDone[i] ? 'true' : 'false' }, [
          h('span', { class: 'w-recipes-box', 'aria-hidden': 'true' }),
          h('span', { class: 'w-recipes-steptitle' }, [h('span', { class: 'w-recipes-sn', text: (i + 1) + '.' }), ' ' + st.title])
        ]);
        on(b, 'click', function () {
          if (sendDone[i]) delete sendDone[i]; else sendDone[i] = true;
          b.setAttribute('aria-pressed', sendDone[i] ? 'true' : 'false');
          save(K_SEND, Object.keys(sendDone).map(Number));
          count();
        });
        stepBtns.push(b);
        steps.appendChild(h('li', {}, [b, list(st.do, 'w-recipes-do')]));
      });
      body.appendChild(steps);
      var sc = h('p', { class: 'w-recipes-note', 'aria-live': 'polite' });
      function count() { sc.textContent = Object.keys(sendDone).length + ' of ' + sd.steps.length + ' steps ticked'; }
      count();
      body.appendChild(sc);
      body.appendChild(h('div', { class: 'w-recipes-opinion' }, [h('p', { text: sd.which_app })]));
      el.sendTog = tog; el.sendSec = sec;
      sec.appendChild(tog); sec.appendChild(body);
      return sec;
    }
    function list(items, cls) {
      var ul = h('ul', { class: 'w-recipes-list' + (cls ? ' ' + cls : '') });
      items.forEach(function (t) { ul.appendChild(h('li', { text: t })); });
      return ul;
    }

    /* ---------- practice ---------- */
    function newQuiz() {
      var s = data.sets[cur];
      var picks = shuffle(s.slots).slice(0, QCOUNT);
      var types = shuffle(['line', 'role', 'recipe', 'slotToTitle', 'line']);
      quiz = {
        i: 0, score: 0, answered: false,
        qs: picks.map(function (sl, k) { return { sl: sl, type: types[k] }; })
      };
      renderQuiz();
    }
    function renderQuiz() {
      var host = el.quizHost, s = data.sets[cur];
      host.textContent = '';
      host.appendChild(h('h2', { class: 'w-recipes-h2', id: 'w-recipes-q-h' + id, text: 'Which look now?' }));
      if (quiz.i >= quiz.qs.length) {
        if (!onDoneFired && typeof options.onDone === 'function') {
          onDoneFired = true;
          try { options.onDone({ correct: true, score: quiz.score, total: quiz.qs.length }); } catch (e) { /* owner code */ }
        }
        host.appendChild(h('div', { class: 'w-recipes-qcard' }, [
          h('p', { class: 'w-recipes-score', text: quiz.score + ' of ' + quiz.qs.length }),
          h('p', { text: 'for ' + s.title + '.' }),
          h('button', { type: 'button', class: 'w-recipes-btn primary', text: 'Try again' })
        ]));
        on(host.querySelector('button'), 'click', newQuiz);
        return;
      }
      var q = quiz.qs[quiz.i], r = byId[q.sl.recipe];
      var prompt, answerSlot = q.sl.slot, opts, optLabel;
      if (q.type === 'line') prompt = 'Which slot of this set fits: "' + q.sl.role + '"';
      else if (q.type === 'role') prompt = 'Which slot is "' + data.roles[q.sl.slot] + '"?';
      else if (q.type === 'recipe') prompt = 'Which slot holds ' + r.title + '?';
      else prompt = 'What is in slot ' + q.sl.slot + '?';
      var byTitle = q.type === 'slotToTitle';
      if (byTitle) opts = shuffle(s.slots.filter(function (x) { return x.slot !== q.sl.slot; })).slice(0, 3).concat([q.sl]);
      else opts = s.slots;
      if (byTitle) opts = shuffle(opts);

      var card = h('div', { class: 'w-recipes-qcard' });
      card.appendChild(h('p', { class: 'w-recipes-note w-recipes-qn', text: 'Question ' + (quiz.i + 1) + ' of ' + quiz.qs.length + '. Score ' + quiz.score }));
      card.appendChild(h('p', { class: 'w-recipes-q', text: prompt }));
      var grid = h('div', { class: 'w-recipes-opts' + (byTitle ? ' wide' : ''), role: 'group', 'aria-label': 'Answers' });
      var fb = h('p', { class: 'w-recipes-fb', role: 'status' });
      var next = h('button', { type: 'button', class: 'w-recipes-btn primary', text: quiz.i + 1 === quiz.qs.length ? 'See score' : 'Next question' });
      next.hidden = true;
      var btns = opts.map(function (o) {
        var b = h('button', { type: 'button', class: 'w-recipes-opt', 'data-slot': o.slot,
          text: byTitle ? byId[o.recipe].title : o.slot });
        on(b, 'click', function () {
          if (quiz.answered) return;
          quiz.answered = true;
          var ok = o.slot === answerSlot;
          if (ok) quiz.score++;
          btns.forEach(function (x) {
            x.disabled = true;
            if (x.getAttribute('data-slot') === answerSlot) x.classList.add('right');
          });
          if (!ok) b.classList.add('wrong');
          fb.classList.add(ok ? 'ok' : 'no');
          fb.textContent = (ok ? 'Right. ' : 'Not quite. ') + answerSlot + ' is ' + r.title + ' (' + data.roles[answerSlot] + ').' + (q.type === 'line' ? '' : ' ' + q.sl.role);
          next.hidden = false;
          next.focus();
        });
        grid.appendChild(b);
        return b;
      });
      quiz.answered = false;
      on(next, 'click', function () { quiz.i++; renderQuiz(); var f = host.querySelector('.w-recipes-opt, .w-recipes-btn'); if (f) f.focus({ preventScroll: true }); });
      card.appendChild(grid); card.appendChild(fb); card.appendChild(next);
      host.appendChild(card);
    }

    /* ---------- not included ---------- */
    function buildNot() {
      var sec = h('section', { class: 'w-recipes-sec' });
      var bid = 'w-recipes-n' + id;
      var tog = h('button', { type: 'button', class: 'w-recipes-more', 'aria-expanded': 'false', 'aria-controls': bid }, [
        h('span', { text: 'Not included' }), h('span', { class: 'w-recipes-chev', 'aria-hidden': 'true' })
      ]);
      var body = h('div', { id: bid, class: 'w-recipes-body' });
      body.hidden = true;
      data.not_included.forEach(function (n) {
        body.appendChild(h('h3', { class: 'w-recipes-h3', text: n.title }));
        body.appendChild(h('p', { class: 'w-recipes-why', text: n.why }));
      });
      body.appendChild(h('p', { class: 'w-recipes-note', text: data.about }));
      on(tog, 'click', function () {
        var now = tog.getAttribute('aria-expanded') !== 'true';
        tog.setAttribute('aria-expanded', String(now)); body.hidden = !now;
      });
      sec.appendChild(tog); sec.appendChild(body);
      return sec;
    }

    var inst = {
      root: root,
      destroy: function () {
        if (dead) return;
        dead = true;
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        listeners = [];
        root.textContent = '';
        root.classList.remove('w-recipes');
        live = live.filter(function (x) { return x !== inst; });
      }
    };
    live.push(inst);
    return inst;
  }

  window.PocketWidgets.recipes = { mount: mount };

  // Optional: <script src="recipes.js" data-mount="#host" data-url="data/recipes.json" defer> mounts on load
  // (used by demo.html, because the CSP forbids inline scripts).
  var me = document.currentScript;
  if (me && me.getAttribute('data-mount')) {
    var go = function () {
      var host = document.querySelector(me.getAttribute('data-mount'));
      if (host) mount(host, { dataUrl: me.getAttribute('data-url') || undefined, base: me.getAttribute('data-base') || '', set: me.getAttribute('data-set') || undefined, section: me.getAttribute('data-section') || undefined });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
