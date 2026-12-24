/* X100VI Pocket: setting widgets (what each setting does to the photo).
   Plain JS, no build step needed to run, no inline styles, CSP-safe (style-src 'self').
   Each widget: window.PocketWidgets.<name>.mount(element, options) -> { destroy() }.
   Motion uses transform and opacity only and stops under prefers-reduced-motion.
   Numbers come from FACTS.md sections 4, 5, 6, 12 and the official manual text; drawings are illustrative. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function still() { return mq.matches; }

  /* base folder of this script, and settings.css loaded from it once */
  var BASE = (function () {
    var cs = document.currentScript || document.querySelector('script[src*="widgets/settings/"]'), src = cs && cs.src;
    if (!src) return '';
    if (!document.querySelector('link[data-wset]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = src.replace(/[^\/]*$/, 'settings.css'); l.setAttribute('data-wset', '1');
      document.head.appendChild(l);
    }
    return src.replace(/[^\/]*$/, '');
  })();

  function fill(e, a, kids) {
    var k, v;
    if (a) for (k in a) {
      v = a[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else if (k === 'css') { for (var p in v) e.style[p] = v[p]; } /* CSSOM, allowed by CSP */
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }
  function h(tag, a, kids) { return fill(document.createElement(tag), a, kids); }
  function sv(tag, a, kids) { return fill(document.createElementNS(NS, tag), a, kids); }
  function motion(el, prop) { el.style.transition = still() ? 'none' : prop; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  var EASE = 'cubic-bezier(0.2, 0, 0, 1)';
  var uid = 0;
  function nid(p) { uid++; return p + uid + Math.random().toString(36).slice(2, 5); }

  /* one widget shell: cleanup list, live status, root */
  function shell(root, name) {
    root.textContent = '';
    var box = h('div', { class: 'w-set w-set-' + name });
    root.appendChild(box);
    var offs = [], timers = [], frames = [], dead = false;
    var status = h('p', { class: 'w-set-sr', role: 'status', 'aria-live': 'polite' });
    box.appendChild(status);
    return {
      box: box,
      say: function (t) { status.textContent = t; },
      on: function (t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); },
      later: function (fn, ms) { var id = setTimeout(function () { if (!dead) fn(); }, ms); timers.push(id); return id; },
      /* run fn(t) with t from 0 to 1 over ms; reduced motion jumps to the end. returns cancel() */
      tween: function (ms, fn, end) {
        if (still()) { fn(1); if (end) end(); return function () {}; }
        var t0 = null, id, off = false;
        function step(ts) {
          if (off || dead) return;
          if (t0 == null) t0 = ts;
          var t = clamp((ts - t0) / ms, 0, 1);
          fn(t);
          if (t < 1) { id = requestAnimationFrame(step); frames.push(id); } else if (end) end();
        }
        id = requestAnimationFrame(step); frames.push(id);
        return function () { off = true; cancelAnimationFrame(id); };
      },
      destroy: function () {
        dead = true;
        offs.forEach(function (f) { f(); }); timers.forEach(clearTimeout); frames.forEach(cancelAnimationFrame);
        offs = []; timers = []; frames = [];
        if (box.parentNode) box.parentNode.removeChild(box);
      }
    };
  }

  /* a row of buttons, one pressed */
  function chips(sh, items, cur, onPick, label, cls) {
    var wrap = h('div', { class: 'w-set-chips ' + (cls || ''), role: 'group', 'aria-label': label });
    var btns = items.map(function (it, i) {
      var b = h('button', { type: 'button', 'aria-pressed': i === cur ? 'true' : 'false', text: it.label });
      if (it.title) b.setAttribute('aria-label', it.title);
      sh.on(b, 'click', function () { if (!b.disabled) onPick(i); });
      wrap.appendChild(b);
      return b;
    });
    return {
      el: wrap, btns: btns,
      set: function (i) { btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); }); },
      disable: function (i, off) { btns[i].disabled = !!off; }
    };
  }

  /* "Try this" list: ticks appear as the reader does each thing; onDone fires once */
  function tasks(sh, items, onDone) {
    var ul = h('ul', { class: 'w-set-tasks', 'aria-label': 'Try this' });
    var map = {}, count = 0, fired = false;
    items.forEach(function (it) {
      var tick = h('span', { class: 'w-set-tick', 'aria-hidden': 'true' });
      var li = h('li', null, [tick, h('span', { text: it.text }), h('span', { class: 'w-set-sr', text: ' (not done yet)' })]);
      map[it.id] = li; ul.appendChild(li);
    });
    var wrap = h('div', { class: 'w-set-try' }, [h('p', { class: 'w-set-lab', text: 'Try this' }), ul]);
    return {
      el: wrap,
      done: function (id) {
        var li = map[id];
        if (!li || li.getAttribute('data-done')) return;
        li.setAttribute('data-done', '1');
        li.className = 'done';
        li.lastChild.textContent = ' (done)';
        count++;
        sh.say('Done: ' + items.filter(function (i) { return i.id === id; })[0].text);
        if (count === items.length && !fired) {
          fired = true;
          wrap.appendChild(h('p', { class: 'w-set-win', text: 'All done. You have seen it work.' }));
          if (typeof onDone === 'function') { try { onDone({ correct: true }); } catch (e) { /* the host must not break the widget */ } }
        }
      }
    };
  }

  function range(sh, o) {
    var id = nid('wsr');
    var lab = h('label', { class: 'w-set-lab', for: id, text: o.label });
    var inp = h('input', { type: 'range', id: id, min: o.min, max: o.max, step: o.step || 1, value: o.value });
    var out = h('output', { class: 'w-set-val', for: id });
    sh.on(inp, 'input', function () { o.onInput(+inp.value); });
    return { el: h('div', { class: 'w-set-range' }, [h('div', { class: 'w-set-rhead' }, [lab, out]), inp]), input: inp, out: out };
  }

  /* ---- the shared street scene (original drawing). Regions carry a scene brightness in stops (ev),
     so the same drawing can be shown with different dynamic range, tone curve, colour and grain. ---- */
  var REG = [
    ['sky', 3.2, [150, 190, 235]], ['sun', 6, [255, 240, 205]], ['cloud', 2.4, [236, 236, 242]], ['cloud2', 1.6, [170, 180, 205]],
    ['wallL', 0.8, [214, 170, 120]], ['wallR', 0.4, [205, 120, 90]], ['arch', -2.6, [90, 70, 70]], ['ground', -0.8, [150, 140, 130]],
    ['door', 0, [190, 40, 40]], ['awn', 1, [232, 190, 40]], ['plant', -0.5, [50, 140, 60]], ['shut', 0, [40, 95, 175]],
    ['skin', -1.4, [205, 145, 115]], ['shirt', -3, [70, 85, 130]]
  ];
  function lumaOf(c) { return (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  /* tone: scene brightness -> 0..1. p: head (stops of highlight room), hi, sh (-2..+4), low */
  function tone(ev, p) {
    var low = p.low != null ? p.low : -4, head = p.head != null ? p.head : 2.5;
    var y = Math.pow(clamp((ev + (p.ev || 0) - low) / (head - low), 0, 1), 1.7);
    return curveY(y, p.hi || 0, p.sh || 0);
  }
  /* the highlight and shadow tone curve: positive highlight = harder highlights, positive shadow = darker shadows */
  function curveY(y, hi, sh) {
    y += 0.1 * hi * smooth(0.5, 1, y) * (1 - y * 0.35) - 0.09 * sh * (1 - smooth(0, 0.55, y));
    return clamp(y, 0, 1);
  }
  function buildScene(cls) {
    var v2 = document.documentElement.getAttribute('data-look') === 'v2';
    var g = sv('svg', { viewBox: '0 0 300 200', class: 'w-set-scene ' + (cls || ''), role: 'img', 'aria-label': 'A drawn street scene: bright sky with clouds, an arch with ' + (v2 ? 'a clay jar' : 'a person') + ' in the shade, a red door, a yellow awning.' });
    var R = {};
    function add(id, el) { R[id] = R[id] || []; R[id].push(el); g.appendChild(el); return el; }
    add('sky', sv('rect', { x: 0, y: 0, width: 300, height: 120 }));
    add('sun', sv('circle', { cx: 246, cy: 36, r: 17 }));
    [[60, 42, 26], [88, 34, 22], [112, 44, 20], [76, 50, 24]].forEach(function (c) { add('cloud', sv('circle', { cx: c[0], cy: c[1], r: c[2] })); });
    [[70, 60, 20], [96, 58, 18], [116, 60, 14]].forEach(function (c) { add('cloud2', sv('ellipse', { cx: c[0], cy: c[1], rx: c[2], ry: 7 })); });
    add('wallL', sv('rect', { x: 0, y: 70, width: 112, height: 100 }));
    add('wallR', sv('rect', { x: 190, y: 62, width: 110, height: 108 }));
    add('arch', sv('path', { d: 'M112 170 L112 100 Q151 52 190 100 L190 170 Z' }));
    add('ground', sv('rect', { x: 0, y: 170, width: 300, height: 30 }));
    add('door', sv('rect', { x: 18, y: 104, width: 34, height: 66, rx: 3 }));
    add('shut', sv('rect', { x: 66, y: 96, width: 26, height: 30, rx: 2 }));
    add('awn', sv('path', { d: 'M200 92 L290 92 L296 112 L194 112 Z' }));
    add('plant', sv('circle', { cx: 262, cy: 156, r: 13 }));
    add('plant', sv('circle', { cx: 276, cy: 160, r: 10 }));
    add('shirt', sv('path', { d: v2 ? 'M141 170 C122 158 124 134 142 126 L160 126 C178 134 180 158 161 170 Z' : 'M132 170 L134 130 Q151 122 168 130 L170 170 Z' }));
    add('skin', v2 ? sv('path', { d: 'M142 126 L145 115 H139 V109 H163 V115 H157 L160 126 Z' }) : sv('circle', { cx: 151, cy: 116, r: 11 }));
    var dots = sv('rect', { x: 0, y: 0, width: 300, height: 200, class: 'w-set-grainlayer', 'aria-hidden': 'true' });
    return {
      svg: g, regions: R, grainRect: dots,
      /* p: head, hi, sh, color (-4..+4), mono (bool), tint [r,g,b] multipliers, red (acros R filter) */
      grade: function (p) {
        var satK = p.mono ? 0 : Math.max(0, 1 + (p.color || 0) * 0.2) * (p.satMul == null ? 1 : p.satMul);
        var t = p.tint || [1, 1, 1];
        REG.forEach(function (r) {
          var y = tone(r[1], p), c = r[2], l = lumaOf(c), out = [];
          for (var i = 0; i < 3; i++) {
            var rel = c[i] / 255 / (l || 1);
            out.push(clamp(y * (1 + satK * (rel - 1)) * t[i], 0, 1) * 255);
          }
          var col = 'rgb(' + Math.round(out[0]) + ',' + Math.round(out[1]) + ',' + Math.round(out[2]) + ')';
          (R[r[0]] || []).forEach(function (el) { el.setAttribute('fill', col); });
        });
      }
    };
  }
  /* a random-dot tile for grain, built once per page */
  function grainPattern(svg, size, id, dot, count, seed) {
    var d = svg.querySelector('defs') || svg.insertBefore(sv('defs'), svg.firstChild);
    var pat = sv('pattern', { id: id, width: size, height: size, patternUnits: 'userSpaceOnUse' });
    var s = seed || 7;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < count; i++) pat.appendChild(sv('rect', { x: (rnd() * size).toFixed(1), y: (rnd() * size).toFixed(1), width: dot, height: dot, fill: rnd() < 0.5 ? '#000' : '#fff' }));
    d.appendChild(pat);
    return pat;
  }
  function plain(o) { return o; }
  /* ===== setRaw: FINE+RAW and RAW CONVERSION in the camera (FACTS 5, 6; manual: IMAGE QUALITY, RAW CONVERSION) ===== */
  (function () {
    var SIMS = [{ l: 'Same look', g: {} }, { l: 'ACROS', g: { mono: 1 } }, { l: 'Classic Chrome', g: { satMul: 0.7, tint: [0.97, 1, 1.04] } }, { l: 'Nostalgic Neg.', g: { satMul: 1.25, tint: [1.1, 1, 0.88] } }];
    var DRS = [{ l: 'DR100', h: 1.6 }, { l: 'DR200', h: 2.8 }, { l: 'DR400', h: 4 }];
    function thumb(x, y) { var s = buildScene('w-set-th'); s.svg.setAttribute('x', x); s.svg.setAttribute('y', y); s.svg.setAttribute('width', 108); s.svg.setAttribute('height', 72); s.svg.removeAttribute('role'); s.svg.removeAttribute('aria-label'); s.svg.setAttribute('aria-hidden', 'true'); return s; }
    /* new look: one RAW file, developed in the camera with each of the seven looks (data/looks.json). Nothing here is simulated. */
    var LOOKS = [['C1', 'Easy Reala Ace', 'REALA ACE, DR400'], ['C2', 'Kodachrome 64', 'CLASSIC CHROME, DR200'], ['C3', 'Appalachian Negative', 'NOSTALGIC Neg., DR400'], ['C4', 'Tri-X 400', 'ACROS+R FILTER, DR200'], ['C5', 'Pacific Blues', 'CLASSIC Neg., DR400'], ['C6', 'Fluorescent Night', 'NOSTALGIC Neg., DR200'], ['C7', 'T-Max P3200', 'ACROS, DR400']];
    function photoFiles(root, opt) {
      var sh = shell(root, 'raw'), shot = false, at = -1, seen = {};
      var T = tasks(sh, [
        { id: 'shoot', text: 'Take a photo: FINE+RAW saves two files' },
        { id: 'conv', text: 'Choose C4: a third file appears; the first two do not change' },
        { id: 'again', text: 'Choose another look: the same RAW gives another JPEG' }
      ], opt.onDone);
      function file(name) {
        var pic = h('div', { class: 'w-raw-pic' }), sub = h('span', { class: 'w-raw-sub' });
        return { el: h('li', null, [pic, h('b', { text: name }), sub]), pic: pic, sub: sub };
      }
      function photo(i) { return h('img', { src: BASE + '../../img/look-c' + (i + 1) + '.jpg', width: 667, height: 1000, alt: 'A grey stone church, developed with look ' + LOOKS[i][0] + ' ' + LOOKS[i][1] + '.' }); }
      function put(f, kid, sub) { f.pic.textContent = ''; if (kid) f.pic.appendChild(kid); f.pic.classList.toggle('none', !kid); f.sub.textContent = sub; }
      var jpg = file('JPEG'), raw = file('RAW'), made = file('New JPEG');
      var bt = h('button', { type: 'button', class: 'w-set-btn', text: 'Take a photo (FINE+RAW)' });
      var lc = chips(sh, LOOKS.map(function (l) { return { label: l[0], title: l[0] + ' ' + l[1] }; }), -1, function (i) {
        at = i; seen[i] = 1; put(made, photo(i), LOOKS[i][0]); draw();
        if (i === 3) T.done('conv');
        if (Object.keys(seen).length > 1) T.done('again');
      }, 'Look for the new JPEG', 'w-raw-looks');
      var out = h('p', { class: 'w-set-out' });
      function draw() {
        lc.set(at); LOOKS.forEach(function (l, i) { lc.disable(i, !shot); });
        bt.textContent = shot ? 'Take another photo' : 'Take a photo (FINE+RAW)';
        out.textContent = !shot ? 'FINE+RAW records two files for each shot.' : at < 0 ? 'Two files. Now choose a look for the RAW.' : LOOKS[at][1] + ': ' + LOOKS[at][2] + '. The JPEG and the RAW stay as they were.';
        sh.say(out.textContent);
      }
      function empty() { put(jpg, null, 'finished'); put(raw, null, 'untouched'); put(made, null, 'from RAW'); }
      sh.on(bt, 'click', function () {
        shot = true; at = -1; empty(); put(jpg, photo(0), 'C1 baked in'); put(raw, h('span', { class: 'w-raw-no', 'aria-hidden': 'true', text: 'RAW' }), 'untouched'); T.done('shoot'); draw();
      });
      var note = h('p', { class: 'w-set-note', text: 'In the camera: PLAY, show the RAW, press Q, change the settings, press Q, MENU/OK to save. Dynamic range and exposure (push/pull) can be changed there too. Some settings may be unavailable, depending on how the photo was taken. The photograph is one RAW file, developed in the camera with each look.' });
      sh.box.appendChild(h('div', null, [h('ul', { class: 'w-raw-files', 'aria-label': 'Files on the card' }, [jpg.el, raw.el, made.el]), bt, lc.el, out, T.el, note]));
      empty(); draw();
      return { destroy: sh.destroy };
    }

    W.setRaw = {
      mount: function (root, opt) {
        opt = opt || {};
        if (document.documentElement.getAttribute('data-look') === 'v2') return photoFiles(root, opt);
        var sh = shell(root, 'raw');
        var shot = false, conv = false, si = 1, di = 1, ev = 0;
        var T = tasks(sh, [
          { id: 'shoot', text: 'Tap "Take a photo": FINE+RAW saves two files' },
          { id: 'conv', text: 'Convert the RAW to ACROS: a third file appears; the first two do not change' },
          { id: 'dr', text: 'Convert again with DR400: the clouds come back in the new copy' }
        ], opt.onDone);
        var svg = sv('svg', { viewBox: '0 0 350 176', class: 'w-set-svg', role: 'img', 'aria-label': 'Three files side by side: the JPEG from the camera with the look baked in, the RAW with nothing baked in, and a new JPEG made later from the RAW.' });
        var t1 = thumb(0, 30), t2 = thumb(121, 30), t3 = thumb(242, 30);
        var g1 = sv('g'), g2 = sv('g'), g3 = sv('g');
        [[g1, t1, 'JPEG', 'look baked in'], [g2, t2, 'RAW', 'untouched'], [g3, t3, 'New JPEG', 'from RAW']].forEach(function (a) {
          a[0].appendChild(sv('rect', { class: 'w-set-card', x: a[1].svg.getAttribute('x') - 0, y: 24, width: 108, height: 84, rx: 6 }));
          a[0].appendChild(a[1].svg);
          a[0].appendChild(sv('text', { class: 'w-set-t', x: +a[1].svg.getAttribute('x') + 54, y: 130, 'text-anchor': 'middle', text: a[2] }));
          a[0].appendChild(sv('text', { class: 'w-set-t s mute', x: +a[1].svg.getAttribute('x') + 54, y: 150, 'text-anchor': 'middle', text: a[3] }));
          svg.appendChild(a[0]);
        });
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 16, text: 'Files on the card' }));
        var arrow = sv('path', { class: 'w-set-strokem', d: 'M229 66 L240 66 M235 61 L240 66 L235 71' });
        svg.appendChild(arrow);
        var bt = h('button', { type: 'button', class: 'w-set-btn w-set-primary', text: 'Take a photo (FINE+RAW)' });
        var cb = h('button', { type: 'button', class: 'w-set-btn', text: 'Convert the RAW in the camera' });
        var sc = chips(sh, SIMS.map(function (s) { return { label: s.l }; }), si, function (i) { si = i; if (conv) draw(); }, 'Film simulation for the copy', 'two');
        var dc = chips(sh, DRS.map(function (d) { return { label: d.l }; }), di, function (i) { di = i; if (conv) draw(); }, 'Dynamic range for the copy', 'three');
        var rg = range(sh, { label: 'Push/pull (exposure of the copy)', min: -3, max: 3, step: 1, value: 0, onInput: function (v) { ev = v / 3; if (conv) draw(); } });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        function fmt(v) { var n = Math.round(v * 3); return n === 0 ? '0' : (n > 0 ? '+' : '-') + (Math.abs(n) % 3 === 0 ? String(Math.abs(n) / 3) : (Math.floor(Math.abs(n) / 3) ? Math.floor(Math.abs(n) / 3) + ' ' : '') + (Math.abs(n) % 3) + '/3'); }
        function reveal(g, on) { g.classList.toggle('w-set-todo', !on); motion(g.querySelector('.w-set-th'), 'opacity 0.24s'); } /* not made yet: an empty frame, the name stays readable */
        function draw() {
          sc.set(si); dc.set(di);
          rg.out.textContent = fmt(ev);
          t1.grade({ head: 1.6 });
          t2.grade({ head: 4.6, low: -5, satMul: 0.6 });
          var s = SIMS[si].g, gg = { head: DRS[di].h, ev: ev, mono: s.mono, satMul: s.satMul, tint: s.tint };
          t3.grade(gg);
          reveal(g1, shot); reveal(g2, shot); reveal(g3, conv);
          arrow.style.opacity = 1;
          bt.textContent = shot ? 'Take another photo' : 'Take a photo (FINE+RAW)';
          cb.disabled = !shot;
          var msg = !shot ? 'Tap the button: FINE+RAW records two files for each shot.' : !conv ? 'Two files: a finished JPEG with the look baked in, and the RAW. The sky is blank in this JPEG (drawn at DR100).' : 'A third file: a new JPEG made from the RAW with ' + SIMS[si].l + ', ' + DRS[di].l + ' and exposure ' + fmt(ev) + '. The JPEG and the RAW are untouched.';
          out.textContent = msg;
          note.textContent = 'RAW has nothing baked in, so the look can be chosen again later. In the camera: PLAY, show the RAW, press Q, change, press Q, MENU/OK to save. Some settings may be unavailable, depending on how the photo was taken. Yours: RAW RECORDING is LOSSLESS COMPRESSED: same quality, about 30 to 90 per cent of the uncompressed size. The picture is a drawing, and the push/pull steps are only an example: your camera shows its own range.';
          sh.say(msg);
        }
        sh.on(bt, 'click', function () { shot = true; conv = false; T.done('shoot'); draw(); });
        sh.on(cb, 'click', function () { if (!shot) return; conv = true; draw(); if (si === 1) T.done('conv'); if (di === 2 && conv && seenConv) T.done('dr'); seenConv = true; });
        var seenConv = false;
        sh.box.appendChild(h('div', null, [svg, bt, h('p', { class: 'w-set-lab', text: 'RAW CONVERSION: choose for the copy' }), sc.el, dc.el, rg.el, cb, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
