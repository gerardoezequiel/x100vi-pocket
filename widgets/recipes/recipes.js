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
  var K_TYPED = PFX + 'typed', K_SEND = PFX + 'send', K_SET = PFX + 'set', K_TAB = PFX + 'loadtab', K_CMP = PFX + 'compare',
    K_FAST = PFX + 'fast', K_SLOTS = PFX + 'slots', K_BASE = PFX + 'base';
  // Compare order: the look lines as listed in the cards (camera menu order), then exposure and ISO.
  var CMP_ORDER = ['FILM SIMULATION', 'MONOCHROMATIC COLOR', 'GRAIN EFFECT', 'COLOR CHROME EFFECT', 'COLOR CHROME FX BLUE',
    'WHITE BALANCE', 'DYNAMIC RANGE', 'HIGHLIGHT', 'SHADOW', 'COLOR', 'SHARPNESS', 'HIGH ISO NR', 'CLARITY'];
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
    var folds = document.documentElement.getAttribute('data-look') === 'v2'; // the new look: one set on the page, the other tools one tap away
    function put(sec, title) {
      if (!folds) { shell.appendChild(sec); return; }
      var tog = h('button', { type: 'button', class: 'w-recipes-more', 'aria-expanded': 'false' }, [h('span', { text: title }), h('span', { class: 'w-recipes-chev', 'aria-hidden': 'true' })]);
      sec.hidden = true;
      on(tog, 'click', function () { sec.hidden = !sec.hidden; tog.setAttribute('aria-expanded', String(!sec.hidden)); });
      shell.appendChild(h('div', { class: 'w-recipes-fold' }, [h('h2', {}, [tog]), sec]));
    }
    function go(sec, how) {
      if (folds && sec.hidden) sec.parentNode.querySelector('.w-recipes-more').click();
      (folds ? sec.parentNode : sec).scrollIntoView(how);
    }
    function build() {
      shell.textContent = '';
      refs = { typedBtns: [], rowMarks: [] };

      // progress
      el.progText = h('p', { class: 'w-recipes-prog-main' });
      el.fill = h('span', { class: 'w-recipes-fill' });
      var bar = h('div', { class: 'w-recipes-bar', 'aria-hidden': 'true' }, [el.fill]);
      el.prog = h('section', { class: 'w-recipes-prog', 'aria-label': 'Typing progress' }, [el.progText, bar]);
      shell.appendChild(el.prog);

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
      if (data.note) {
        var howId = 'w-recipes-how' + id;
        var howTog = h('button', { type: 'button', class: 'w-recipes-more', 'aria-expanded': 'false', 'aria-controls': howId }, [
          h('span', { text: 'How to read a card' }), h('span', { class: 'w-recipes-chev', 'aria-hidden': 'true' })
        ]);
        var how = h('p', { id: howId, class: 'w-recipes-note w-recipes-howto', text: data.note });
        how.hidden = true;
        on(howTog, 'click', function () {
          var now = howTog.getAttribute('aria-expanded') !== 'true';
          howTog.setAttribute('aria-expanded', String(now)); how.hidden = !now;
        });
        shell.appendChild(howTog);
        shell.appendChild(how);
      }

      if (data.load && data.load.fast) put(buildFast(), data.load.fast.title);
      put(buildCompare(), 'Compare two recipes');
      put(buildSend(), 'Send a set with FUJISTYLE');
      if (folds) el.sendTog.click(); // the fold is the one press
      el.quizHost = h('section', { class: 'w-recipes-sec w-recipes-quiz', 'aria-labelledby': 'w-recipes-q-h' + id });
      put(el.quizHost, 'Which look now?');
      shell.appendChild(buildNot());

      renderSet();
      newQuiz();
      refreshTyped();
      drawCompare();
      if (el.fastSec) drawFast();
      if (options.section === 'send') { if (!folds) el.sendTog.click(); go(el.sendSec); }
      else if (options.section === 'compare') go(el.cmpSec);
      else if (options.section === 'fast' && el.fastSec) go(el.fastSec);
      else if (options.section === 'practice') go(el.quizHost);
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
      el.setHead.appendChild(h('h2', { class: 'w-recipes-h2', text: s.title.replace(/^Set \d+:\s*/, '') }));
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
      var smp = sampleOf(r.id);
      if (smp) {
        c.appendChild(h('figure', { class: 'w-recipes-fig' }, [sampleImg(smp, 'Sample: ' + r.title),
          h('figcaption', { class: 'w-recipes-note', text: smp.caption }),
          smp.light ? h('p', { class: 'w-recipes-light', text: smp.light }) : null]));
      } else if (sr && sr.sample) {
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

      if (r.load) c.appendChild(loadPanel(r));
      var cb = h('button', { type: 'button', class: 'w-recipes-cmpbtn', text: 'Compare with another recipe' });
      on(cb, 'click', function () { setCompare(r.id, null); go(el.cmpSec, { block: 'start' }); el.cmpA.focus({ preventScroll: true }); });
      c.appendChild(cb);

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

    /* ---------- samples ---------- */
    function sampleOf(rid) {
      var S = data.samples;
      if (!S || !S.items || !S.items[rid]) return null;
      var it = S.items[rid];
      return { src: base + S.dir + it.file, w: it.w, h: it.h, caption: S.caption || '', light: it.light_note || '' };
    }
    function sampleImg(smp, alt) {
      return h('img', { class: 'w-recipes-sample wide', src: smp.src, width: smp.w, height: smp.h, alt: alt, loading: 'lazy', decoding: 'async' });
    }

    /* ---------- how to load (per recipe) ---------- */
    function loadPanel(r) {
      var L = data.load || {}, ld = r.load;
      var wrap = h('section', { class: 'w-recipes-load', 'aria-label': 'How to load ' + r.title });
      wrap.appendChild(h('h3', { class: 'w-recipes-h3', text: 'How to load it' }));
      var tabs = [{ k: 'fujistyle', t: 'FUJISTYLE' }, { k: 'camera', t: 'On the camera' }];
      var want = load(K_TAB, 'fujistyle');
      if (!tabs.some(function (x) { return x.k === want; })) want = 'fujistyle';
      var bar = h('div', { class: 'w-recipes-tabs', role: 'group', 'aria-label': 'Choose how to load' });
      var body = h('div', { class: 'w-recipes-tabbody', 'aria-live': 'polite' });
      var btns = tabs.map(function (tb) {
        var b = h('button', { type: 'button', class: 'w-recipes-tab', 'aria-pressed': 'false', text: tb.t });
        on(b, 'click', function () { show(tb.k); save(K_TAB, tb.k); });
        bar.appendChild(b);
        return b;
      });
      function show(k) {
        tabs.forEach(function (tb, i) { btns[i].setAttribute('aria-pressed', tb.k === k ? 'true' : 'false'); });
        body.textContent = '';
        if (k === 'fujistyle') {
          body.appendChild(h('div', { class: 'w-recipes-gate small', role: 'note' }, [
            h('span', { class: 'w-recipes-gate-k', text: 'Gate' }), h('p', { text: L.gate || '' })]));
          body.appendChild(ordered(ld.fujistyle.steps));
          if (ld.fujistyle.not_written && ld.fujistyle.not_written.length) {
            body.appendChild(h('p', { class: 'w-recipes-lab', text: 'Not written by FUJISTYLE' }));
            body.appendChild(list(ld.fujistyle.not_written));
          }
          if (L.fujistyle_notes && L.fujistyle_notes.length) {
            body.appendChild(h('p', { class: 'w-recipes-lab', text: 'Good to know' }));
            body.appendChild(list(L.fujistyle_notes));
          }
        } else if (k === 'camera') {
          body.appendChild(h('p', { class: 'w-recipes-why', text: L.camera_why || '' }));
          body.appendChild(ordered(L.camera_steps || []));
          body.appendChild(h('p', { class: 'w-recipes-lab', text: 'Lines to change, in the camera\'s order' }));
          var ol = h('ol', { class: 'w-recipes-vals w-recipes-cam' });
          ld.camera.rows.forEach(function (row) {
            var li = h('li', {}, [h('span', { class: 'w-recipes-vl', text: row[0] }), h('span', { class: 'w-recipes-val', text: row[1] })]);
            if (row[2]) li.appendChild(h('span', { class: 'w-recipes-hint', text: row[2] }));
            ol.appendChild(li);
          });
          body.appendChild(ol);
          body.appendChild(h('div', { class: 'w-recipes-name' }, [
            h('span', { class: 'w-recipes-lab', text: 'EDIT CUSTOM NAME' }), h('span', { class: 'w-recipes-nameval', text: ld.camera.name })]));
          body.appendChild(h('p', { class: 'w-recipes-note', text: L.camera_order_note || '' }));
          if (L.camera_source) body.appendChild(h('p', { class: 'w-recipes-note', text: 'Source: ' + L.camera_source + '.' }));
          if (el.fastSec) {
            var fb2 = h('button', { type: 'button', class: 'w-recipes-cmpbtn', text: 'Fast entry: only the lines that change' });
            on(fb2, 'click', function () { setFast(null, r.id); go(el.fastSec, { block: 'start' }); });
            body.appendChild(fb2);
          }
        }
      }
      show(want);
      wrap.appendChild(bar); wrap.appendChild(body);
      return wrap;
    }
    function ordered(items) {
      var ol = h('ol', { class: 'w-recipes-ord' });
      items.forEach(function (t) { ol.appendChild(h('li', { text: t })); });
      return ol;
    }

    /* ---------- fast entry: only the lines that differ from what the slot holds now ---------- */
    var fast = { slot: 'C1', rid: null, done: {} };
    function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return k in o ? o[k] : m; }); }
    function slotsNow() {
      var bi = load(K_BASE, 0);
      if (typeof bi !== 'number' || !data.sets[bi]) bi = 0;
      var mine = load(K_SLOTS, {}) || {};
      var out = {};
      data.sets[bi].slots.forEach(function (s) {
        out[s.slot] = byId[mine[s.slot]] ? { rid: mine[s.slot], from: 'saved' } : { rid: s.recipe, from: 'set' };
      });
      return { base: bi, slots: out };
    }
    function fastDiff(fromId, toId) {
      var F = data.load.fast, from = {}, out = [];
      byId[fromId].load.camera.rows.forEach(function (x) { from[x[0]] = x[1]; });
      byId[toId].load.camera.rows.forEach(function (x) {
        if (!(x[0] in from)) out.push({ k: x[0], v: x[1], hint: x[2], was: F.unknown_was });
        else if (from[x[0]] !== x[1]) out.push({ k: x[0], v: x[1], hint: x[2], was: from[x[0]] });
      });
      var n = out.length;
      if (n || byId[fromId].name !== byId[toId].name) {
        out.push({ k: F.save[0], v: '', hint: F.save[1], step: true });
        if (byId[fromId].name !== byId[toId].name) out.push({ k: 'EDIT CUSTOM NAME', v: byId[toId].name, hint: F.name_hint, was: byId[fromId].name, name: true });
      }
      return out;
    }
    function changes(list) { return list.filter(function (x) { return !x.step; }).length; }
    function estimate(list) {
      var E = data.load.fast.estimate, s = E.base;
      list.forEach(function (x) {
        if (x.step) s += E.save;
        else if (x.name) s += E.name;
        else s += E.line + (E.extra[x.k] || 0) + (x.k === 'WHITE BALANCE' && /TEMPERATURE/.test(x.v) ? E.kelvin_extra : 0);
      });
      return Math.max(1, Math.round(s / 60));
    }
    function closest(toId, now) {
      var best = null;
      Object.keys(now.slots).forEach(function (sl) {
        var n = changes(fastDiff(now.slots[sl].rid, toId));
        if (!best || n < best.n) best = { slot: sl, n: n };
      });
      return best;
    }
    function buildFast() {
      var F = data.load.fast;
      var sec = h('section', { class: 'w-recipes-sec w-recipes-fast', 'aria-labelledby': 'w-recipes-f-h' + id });
      sec.appendChild(h('h2', { class: 'w-recipes-h2', id: 'w-recipes-f-h' + id, text: F.title }));
      sec.appendChild(h('p', { class: 'w-recipes-note', text: F.intro }));
      var sv = load(K_FAST, null);
      if (sv && /^C[1-7]$/.test(sv.slot)) fast.slot = sv.slot;
      fast.rid = sv && byId[sv.rid] ? sv.rid : data.sets[cur === 0 ? 1 : cur].slots[0].recipe;
      if (sv && sv.done && sv.slot === fast.slot && sv.rid === fast.rid) sv.done.forEach(function (k) { fast.done[k] = true; });

      el.fastBase = h('select', { class: 'w-recipes-select', 'aria-label': F.base_label });
      data.sets.forEach(function (s, i) { el.fastBase.appendChild(h('option', { value: String(i), text: s.title })); });
      on(el.fastBase, 'change', function () { save(K_BASE, Number(el.fastBase.value)); save(K_SLOTS, {}); fast.done = {}; drawFast(); });
      sec.appendChild(h('label', { class: 'w-recipes-lab w-recipes-fastbase' }, [F.base_label, el.fastBase]));

      var grid = h('div', { class: 'w-recipes-fastslots', role: 'group', 'aria-label': 'Slot to change' });
      el.fastSlotBtns = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].map(function (sl) {
        var b = h('button', { type: 'button', class: 'w-recipes-fastslot', 'aria-pressed': 'false', text: sl });
        on(b, 'click', function () { setFast(sl, null); });
        grid.appendChild(b);
        return b;
      });
      sec.appendChild(grid);
      el.fastNow = h('p', { class: 'w-recipes-fastnow', 'aria-live': 'polite' });
      sec.appendChild(el.fastNow);

      el.fastSel = h('select', { class: 'w-recipes-select', 'aria-label': 'Recipe to put in the slot' });
      [['colour', 'Colour'], ['bw', 'Black and white']].forEach(function (g) {
        var og = h('optgroup', { label: g[1] });
        data.recipes.forEach(function (r) { if (r.kind === g[0]) og.appendChild(h('option', { value: r.id, text: r.title })); });
        el.fastSel.appendChild(og);
      });
      on(el.fastSel, 'change', function () { setFast(null, el.fastSel.value); });
      sec.appendChild(h('label', { class: 'w-recipes-lab' }, ['New recipe', el.fastSel]));

      el.fastTip = h('div', { class: 'w-recipes-fasttip' });
      sec.appendChild(el.fastTip);
      el.fastSum = h('div', { class: 'w-recipes-fastsum', 'aria-live': 'polite' });
      sec.appendChild(el.fastSum);
      el.fastList = h('ol', { class: 'w-recipes-fastlist' });
      sec.appendChild(el.fastList);
      el.fastProg = h('p', { class: 'w-recipes-note', 'aria-live': 'polite' });
      sec.appendChild(el.fastProg);
      el.fastSaved = h('button', { type: 'button', class: 'w-recipes-btn primary' });
      on(el.fastSaved, 'click', function () {
        var m = load(K_SLOTS, {}) || {};
        m[fast.slot] = fast.rid; save(K_SLOTS, m);
        fast.done = {}; persistFast(); drawFast();
      });
      sec.appendChild(el.fastSaved);
      sec.appendChild(h('p', { class: 'w-recipes-note', text: F.warn }));
      el.fastSec = sec;
      return sec;
    }
    function persistFast() { save(K_FAST, { slot: fast.slot, rid: fast.rid, done: Object.keys(fast.done) }); }
    function setFast(slot, rid) {
      if (slot) fast.slot = slot;
      if (rid) fast.rid = rid;
      fast.done = {};
      persistFast();
      drawFast();
    }
    function drawFast() {
      var F = data.load.fast, now = slotsNow(), cell = now.slots[fast.slot], to = byId[fast.rid], from = byId[cell.rid];
      el.fastBase.value = String(now.base);
      el.fastSel.value = fast.rid;
      el.fastSlotBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === fast.slot ? 'true' : 'false'); });
      var src = cell.from === 'saved' ? F.now_saved : (now.base === 0 ? F.now_set1 : fmt(F.now_set, { set: 'Set ' + (now.base + 1) }));
      el.fastNow.textContent = '';
      el.fastNow.appendChild(h('span', { class: 'w-recipes-lab', text: 'Now in ' + fast.slot }));
      el.fastNow.appendChild(h('span', { class: 'w-recipes-fastnowv', text: from.title }));
      el.fastNow.appendChild(h('span', { class: 'w-recipes-note', text: ' (' + src + ')' }));

      var list = fastDiff(from.id, to.id), n = changes(list);
      // tip: closest slot
      el.fastTip.textContent = '';
      var best = closest(to.id, now);
      var tipLine = h('p', { class: 'w-recipes-why' }, [h('b', { text: F.tip + ' ' })]);
      if (best && best.slot !== fast.slot && best.n < n) {
        tipLine.appendChild(document.createTextNode('For ' + to.title + ' that is ' + best.slot + ' (' + byId[now.slots[best.slot].rid].title + '): ' + best.n + ' changes instead of ' + n + '.'));
        el.fastTip.appendChild(tipLine);
        var use = h('button', { type: 'button', class: 'w-recipes-tab w-recipes-usebtn', text: 'Use ' + best.slot });
        on(use, 'click', function () { setFast(best.slot, null); });
        el.fastTip.appendChild(use);
      } else if (n) {
        tipLine.appendChild(document.createTextNode(fast.slot + ' is already the closest slot for ' + to.title + '.'));
        el.fastTip.appendChild(tipLine);
      }

      if (n) { // what the reader is about to lose, and the way back
        var home = byId[data.sets[0].slots.filter(function (x) { return x.slot === fast.slot; })[0].recipe];
        el.fastTip.appendChild(h('p', { class: 'w-recipes-off', text: fmt(from.id === home.id ? F.replaces : F.replaces_other, { slot: fast.slot, title: home.title }) }));
      }
      el.fastSum.textContent = '';
      el.fastList.textContent = '';
      if (!list.length) {
        el.fastSum.appendChild(h('p', { class: 'w-recipes-fastbig', text: fmt(F.same, { slot: fast.slot }) }));
        el.fastProg.textContent = ''; el.fastSaved.hidden = true;
        return;
      }
      el.fastSum.appendChild(h('p', { class: 'w-recipes-fastbig' }, [
        h('span', { class: 'w-recipes-fastn', text: String(n) }), ' ' + (n === 1 ? 'change' : 'changes') + ', about ' + estimate(list) + ' min']));
      el.fastSum.appendChild(h('p', { class: 'w-recipes-note', text: F.estimate.note }));
      el.fastSum.appendChild(h('p', { class: 'w-recipes-fastopen' }, [h('span', { class: 'w-recipes-lab', text: 'Open' }), fmt(F.open, { slot: fast.slot })]));
      list.forEach(function (x) {
        var key = x.k;
        var b = h('button', { type: 'button', class: 'w-recipes-fastitem' + (x.step ? ' step' : ''), 'aria-pressed': fast.done[key] ? 'true' : 'false' }, [
          h('span', { class: 'w-recipes-box', 'aria-hidden': 'true' }),
          h('span', { class: 'w-recipes-fastmain' }, [
            h('span', { class: 'w-recipes-fastk', text: x.k }),
            x.v ? h('span', { class: 'w-recipes-fastv', text: x.v }) : null,
            x.was ? h('span', { class: 'w-recipes-fastwas', text: 'Now: ' + x.was }) : null,
            x.hint ? h('span', { class: 'w-recipes-hint', text: x.hint }) : null
          ])
        ]);
        on(b, 'click', function () {
          if (fast.done[key]) delete fast.done[key]; else fast.done[key] = true;
          b.setAttribute('aria-pressed', fast.done[key] ? 'true' : 'false');
          persistFast(); prog();
        });
        el.fastList.appendChild(h('li', {}, [b]));
      });
      function prog() {
        var d = list.filter(function (x) { return fast.done[x.k]; }).length;
        el.fastProg.textContent = d + ' of ' + list.length + ' steps ticked';
      }
      prog();
      el.fastSaved.hidden = false;
      el.fastSaved.textContent = fmt(F.saved_btn, { slot: fast.slot, title: to.title });
    }

    /* ---------- compare two recipes ---------- */
    var cmp = { a: null, b: null, diffOnly: false };
    function buildCompare() {
      var sec = h('section', { class: 'w-recipes-sec w-recipes-cmp', 'aria-labelledby': 'w-recipes-c-h' + id });
      sec.appendChild(h('h2', { class: 'w-recipes-h2', id: 'w-recipes-c-h' + id, text: 'Compare two recipes' }));
      var saved = load(K_CMP, null);
      var s0 = data.sets[cur].slots;
      cmp.a = saved && byId[saved[0]] ? saved[0] : s0[0].recipe;
      cmp.b = saved && byId[saved[1]] ? saved[1] : s0[1].recipe;
      function sel(label, which) {
        var s = h('select', { class: 'w-recipes-select', 'aria-label': label });
        [['colour', 'Colour'], ['bw', 'Black and white']].forEach(function (g) {
          var og = h('optgroup', { label: g[1] });
          data.recipes.forEach(function (r) { if (r.kind === g[0]) og.appendChild(h('option', { value: r.id, text: r.title })); });
          s.appendChild(og);
        });
        on(s, 'change', function () { if (which === 'a') setCompare(s.value, null); else setCompare(null, s.value); });
        return s;
      }
      el.cmpA = sel('First recipe', 'a'); el.cmpB = sel('Second recipe', 'b');
      sec.appendChild(h('div', { class: 'w-recipes-cmpsel' }, [
        h('label', { class: 'w-recipes-lab' }, ['First', el.cmpA]), h('label', { class: 'w-recipes-lab' }, ['Second', el.cmpB])]));
      el.cmpPics = h('div', { class: 'w-recipes-cmppics' });
      sec.appendChild(el.cmpPics);
      el.cmpDiff = h('button', { type: 'button', class: 'w-recipes-tab w-recipes-diffbtn', 'aria-pressed': 'false', text: 'Only lines that differ' });
      on(el.cmpDiff, 'click', function () { cmp.diffOnly = !cmp.diffOnly; drawCompare(); });
      el.cmpCount = h('p', { class: 'w-recipes-note', 'aria-live': 'polite' });
      sec.appendChild(h('div', { class: 'w-recipes-cmpbar' }, [el.cmpCount, el.cmpDiff]));
      el.cmpRows = h('dl', { class: 'w-recipes-cmprows' });
      sec.appendChild(el.cmpRows);
      if (data.samples && data.samples.note) sec.appendChild(h('p', { class: 'w-recipes-note', text: data.samples.note + (data.samples.credit ? ' ' + data.samples.credit : '') }));
      el.cmpSec = sec;
      return sec;
    }
    function setCompare(a, b) {
      if (a) cmp.a = a;
      if (b) cmp.b = b;
      if (cmp.a === cmp.b) {
        var alt = data.recipes.filter(function (r) { return r.id !== cmp.a; })[0];
        if (a) cmp.b = alt.id; else cmp.a = alt.id;
      }
      save(K_CMP, [cmp.a, cmp.b]);
      drawCompare();
    }
    function valMap(r) {
      var m = {};
      r.values.forEach(function (v) { m[v[0]] = v[1]; });
      m['Exposure dial'] = r.dial; m['ISO'] = r.iso;
      return m;
    }
    function drawCompare() {
      var A = byId[cmp.a], B = byId[cmp.b];
      el.cmpA.value = A.id; el.cmpB.value = B.id;
      el.cmpDiff.setAttribute('aria-pressed', cmp.diffOnly ? 'true' : 'false');
      el.cmpPics.textContent = '';
      [A, B].forEach(function (r) {
        var smp = sampleOf(r.id);
        var fig = h('figure', { class: 'w-recipes-cmpfig' }, [
          smp ? sampleImg(smp, 'Sample: ' + r.title) : h('div', { class: 'w-recipes-nosample', text: 'No sample yet' }),
          h('figcaption', {}, [r.title, smp && smp.light ? h('span', { class: 'w-recipes-light', text: 'Set for lamps: blue in daylight.' }) : null])]);
        el.cmpPics.appendChild(fig);
      });
      var ma = valMap(A), mb = valMap(B);
      var labels = CMP_ORDER.concat(['Exposure dial', 'ISO']).filter(function (k) { return k in ma || k in mb; });
      var diff = 0;
      el.cmpRows.textContent = '';
      labels.forEach(function (k) {
        var va = k in ma ? ma[k] : 'Not used', vb = k in mb ? mb[k] : 'Not used';
        var same = va === vb;
        if (!same) diff++;
        if (same && cmp.diffOnly) return;
        el.cmpRows.appendChild(h('div', { class: 'w-recipes-cmprow' + (same ? ' same' : ' diff') }, [
          h('dt', {}, [k, same ? null : h('span', { class: 'w-recipes-sr', text: ', differs' })]),
          h('dd', {}, [h('span', { text: va }), h('span', { text: vb })])]));
      });
      el.cmpCount.textContent = diff + ' of ' + labels.length + ' lines differ';
    }

    function refreshTyped() {
      refs.typedBtns.forEach(function (b) { b.setAttribute('aria-pressed', typed[b.getAttribute('data-rid')] ? 'true' : 'false'); });
      refs.rowMarks.forEach(function (m) { m.classList.toggle('on', !!typed[m.getAttribute('data-rid')]); });
      var total = data.recipes.length;
      var n = Object.keys(typed).length;
      el.prog.hidden = !n;
      el.progText.textContent = n + ' of ' + total + ' typed';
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
