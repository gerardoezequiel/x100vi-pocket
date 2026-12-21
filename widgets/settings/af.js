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
    var g = sv('svg', { viewBox: '0 0 300 200', class: 'w-set-scene ' + (cls || ''), role: 'img', 'aria-label': 'A drawn street scene: bright sky with clouds, an arch with a person in the shade, a red door, a yellow awning.' });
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
    add('shirt', sv('path', { d: 'M132 170 L134 130 Q151 122 168 130 L170 170 Z' }));
    add('skin', sv('circle', { cx: 151, cy: 116, r: 11 }));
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
  /* ===== setAf: AF frames and face detection (FACTS 3, 6; manual: Autofocus, FACE/EYE DETECTION SETTING) ===== */
  (function () {
    var COLS = 13, ROWS = 9, CW = 350 / COLS, CH = 234 / ROWS;
    var SIZES = [{ l: 'Single point', n: 1 }, { l: 'Zone 3 x 3', n: 3 }, { l: 'Zone 5 x 5', n: 5 }, { l: 'Zone 7 x 7', n: 7 }, { l: 'Wide', n: 0 }];
    var OBJ = { post: [50, 0, 82, 234, 'the post in front'], person: [158, 108, 204, 234, 'the person'], lamp: [270, 30, 310, 70, 'the bright lamp behind'] };
    var FACE = [181, 97, 16];
    function hit(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
    function figs(sharp) {
      var g = sv('g');
      g.appendChild(sv('rect', { class: 'w-set-af-post', x: 50, y: 0, width: 32, height: 234, fill: '#6B655B' }));
      return g;
    }
    W.setAf = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'af');
        var si = 1, cx = 6, cy = 3, face = false, seen = {};
        var T = tasks(sh, [
          { id: 'single', text: 'Single point on the face (use the sliders or tap the picture): the face is sharp' },
          { id: 'wrong', text: 'Zone 5 x 5 over the person and the post: the zone can catch the post instead' },
          { id: 'face', text: 'Turn face detection on, with a zone near the face: the white frame snaps to it' }
        ], opt.onDone);
        var fid = nid('wsa');
        var svg = sv('svg', { viewBox: '0 0 350 234', class: 'w-set-svg drag clip', role: 'img', 'aria-label': 'A market scene with a dark post in front, a person in the middle and a bright lamp behind. A grid of 117 focus points and a gold focus frame that you can move.' });
        svg.appendChild(sv('defs', null, [sv('filter', { id: fid, x: '-30%', y: '-30%', width: '160%', height: '160%' }, [sv('feGaussianBlur', { stdDeviation: 3.5 })])]));
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 0, y: 0, width: 350, height: 234 }));
        for (var i = 0; i < 5; i++) svg.appendChild(sv('rect', { class: 'w-set-ground', x: 20 + i * 62, y: 20, width: 40, height: 150 }));
        svg.appendChild(sv('rect', { class: 'w-set-ground', x: 0, y: 190, width: 350, height: 44 }));
        function pair(build) {
          var a = sv('g'), b = sv('g', { filter: 'url(#' + fid + ')' });
          build(a); build(b); svg.appendChild(b); svg.appendChild(a); return { a: a, b: b };
        }
        var post = pair(function (g) { g.appendChild(sv('rect', { class: 'w-set-mutef', x: 50, y: 0, width: 32, height: 234 })); g.appendChild(sv('rect', { class: 'w-set-ground', x: 58, y: 0, width: 4, height: 234 })); });
        var person = pair(function (g) { g.appendChild(sv('rect', { class: 'w-set-ink', x: 160, y: 114, width: 42, height: 120, rx: 14 })); g.appendChild(sv('circle', { class: 'w-set-ink', cx: FACE[0], cy: FACE[1], r: 14 })); g.appendChild(sv('circle', { class: 'w-set-ground', cx: 175, cy: 94, r: 2.2 })); g.appendChild(sv('circle', { class: 'w-set-ground', cx: 187, cy: 94, r: 2.2 })); });
        var lamp = pair(function (g) { g.appendChild(sv('circle', { class: 'w-set-gold', cx: 290, cy: 50, r: 20 })); });
        /* grid of 117 points */
        var grid = sv('g', { class: 'w-set-grid' });
        for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) grid.appendChild(sv('rect', { class: 'w-set-mutef', x: ((c + 0.5) * CW - 2).toFixed(1), y: ((r + 0.5) * CH - 2).toFixed(1), width: 4, height: 4, opacity: 0.45 }));
        svg.appendChild(grid);
        var fr = sv('rect', { class: 'w-set-strokeg', x: 0, y: 0, width: 10, height: 10, 'vector-effect': 'non-scaling-stroke' });
        var frg = sv('g'); frg.appendChild(fr); svg.appendChild(frg);
        var fd = sv('rect', { class: 'w-set-strokew', x: FACE[0] - 20, y: FACE[1] - 20, width: 40, height: 40, rx: 4 });
        var eye = sv('circle', { class: 'w-set-ok', cx: 187, cy: 94, r: 4 });
        fd.style.opacity = 0; eye.style.opacity = 0; svg.appendChild(fd); svg.appendChild(eye);

        var sc = chips(sh, SIZES.map(function (s) { return { label: s.l }; }), si, function (i) { si = i; draw(); }, 'AF mode and frame size', 'five');
        var fb = h('button', { type: 'button', class: 'w-set-btn', 'aria-pressed': 'false', text: 'Face detection (Fn2): off' });
        var rx = range(sh, { label: 'Frame: left to right', min: 0, max: COLS - 1, value: cx, onInput: function (v) { cx = v; draw(); } });
        var ry = range(sh, { label: 'Frame: up and down', min: 0, max: ROWS - 1, value: cy, onInput: function (v) { cy = v; draw(); } });
        var rd = h('div', { class: 'w-set-read two' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        sh.on(fb, 'click', function () { face = !face; draw(); });
        sh.on(svg, 'pointerdown', function (e) {
          var b = svg.getBoundingClientRect();
          cx = clamp(Math.floor((e.clientX - b.left) / b.width * COLS), 0, COLS - 1);
          cy = clamp(Math.floor((e.clientY - b.top) / b.height * ROWS), 0, ROWS - 1);
          rx.input.value = cx; ry.input.value = cy; draw();
        });
        function target() {
          var n = SIZES[si].n, px = (cx + 0.5) * CW, py = (cy + 0.5) * CH, box;
          if (n === 0) box = [0, 0, 350, 234]; else box = [px - n * CW / 2, py - n * CH / 2, px + n * CW / 2, py + n * CH / 2];
          var near = n === 0 || (Math.abs(px - FACE[0]) <= 3.5 * CW && Math.abs(py - FACE[1]) <= 3.5 * CH);
          var cand = [];
          if (hit(box, OBJ.post)) cand.push('post');
          if (hit(box, OBJ.person)) cand.push('person');
          if (hit(box, [FACE[0] - 14, FACE[1] - 14, FACE[0] + 14, FACE[1] + 14])) { if (cand.indexOf('person') < 0) cand.push('person'); }
          if (hit(box, OBJ.lamp)) cand.push('lamp');
          var t = 'wall', faceLock = face && near;
          if (faceLock) t = 'person';
          else if (cand.length) t = cand[0];
          return { box: box, t: t, faceLock: faceLock, cand: cand, n: n };
        }
        function draw() {
          var n = SIZES[si].n, tg = target();
          sc.set(si);
          fb.setAttribute('aria-pressed', face ? 'true' : 'false'); fb.textContent = 'Face detection (Fn2): ' + (face ? 'on' : 'off');
          rx.out.textContent = String(cx + 1); ry.out.textContent = String(cy + 1);
          var w = tg.box[2] - tg.box[0], hh = tg.box[3] - tg.box[1];
          fr.setAttribute('width', w); fr.setAttribute('height', hh); fr.setAttribute('x', -w / 2); fr.setAttribute('y', -hh / 2);
          var mx = n === 0 ? 175 : (cx + 0.5) * CW, my = n === 0 ? 117 : (cy + 0.5) * CH;
          frg.style.transform = 'translate(' + mx.toFixed(1) + 'px,' + my.toFixed(1) + 'px)'; motion(frg, 'transform 0.16s ' + EASE);
          fr.setAttribute('class', tg.faceLock ? 'w-set-strokeo' : 'w-set-strokeg');
          [['post', post], ['person', person], ['lamp', lamp]].forEach(function (o) { var on = tg.t === o[0]; o[1].a.style.opacity = on ? 1 : 0; o[1].b.style.opacity = on ? 0 : 1; motion(o[1].a, 'opacity 0.16s'); motion(o[1].b, 'opacity 0.16s'); });
          fd.style.opacity = tg.faceLock ? 1 : 0; eye.style.opacity = tg.faceLock ? 1 : 0; motion(fd, 'opacity 0.16s'); motion(eye, 'opacity 0.16s');
          var name = tg.t === 'wall' ? 'the back wall (nothing you wanted)' : tg.t === 'person' ? (tg.faceLock ? 'the face (face detection)' : 'the person') : tg.t === 'post' ? 'the post in front' : 'the bright lamp behind';
          rd.textContent = '';
          [[SIZES[si].l, 'Frame'], [tg.t === 'person' ? 'Sharp' : 'Soft', 'Person']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg = 'Focus lands on ' + name + '.';
          if (tg.cand.length > 1 && !tg.faceLock) msg += ' The zone covers ' + tg.cand.length + ' things, so it can pick the wrong one.';
          out.textContent = msg;
          note.textContent = 'The camera has 117 points (13 x 9). A bigger frame is quicker to catch something but may catch the wrong thing. In the drawing the nearest thing in the frame wins; the real camera decides by itself. Face detection: Fn2. Off in crowds, on for one person.';
          sh.say(msg);
          if (n === 1 && tg.t === 'person' && !tg.faceLock) T.done('single');
          if (n === 5 && tg.t === 'post' && tg.cand.indexOf('person') >= 0) T.done('wrong');
          if (tg.faceLock && n > 1) T.done('face');
        }
        sh.box.appendChild(h('div', null, [svg, h('p', { class: 'w-set-lab', text: 'AF mode (S: single point, zone, wide)' }), sc.el, fb, rx.el, ry.el, rd, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
