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
  /* ===== setIso: the three ISO modes as light falls, and the ISO floor from dynamic range (FACTS 4, 12) ===== */
  (function () {
    var SH = ['1/4000', '1/3200', '1/2500', '1/2000', '1/1600', '1/1250', '1/1000', '1/800', '1/640', '1/500', '1/400', '1/320', '1/250', '1/200', '1/160', '1/125', '1/100', '1/80', '1/60', '1/50', '1/40', '1/30', '1/25', '1/20', '1/15', '1/13', '1/10', '1/8', '1/6', '1/5', '1/4', '0.3 s', '0.4 s', '0.5 s'];
    var ISOS = [125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800];
    var MODES = ['AUTO1', 'AUTO2', 'AUTO3'];
    var TMIN = { AUTO1: 12, AUTO2: 15, AUTO3: 9 }; /* index in SH of 1/250, 1/125, 1/500 */
    var DRS = [{ l: 'DR100', f: 0, t: '125' }, { l: 'DR200', f: 3, t: '250' }, { l: 'DR400', f: 6, t: '500' }];
    var NMAX = 40, TOP = ISOS.length - 1;
    function state(mode, fl, n) {
      var tm = TMIN[mode], iRange = TOP - fl;
      var s = Math.min(n, tm), i = fl + clamp(n - tm, 0, iRange), extra = Math.max(0, n - tm - iRange);
      return { s: s + extra, i: i, extra: extra, tm: tm };
    }
    function stops(n) { var w = Math.floor(n / 3), r = n % 3; return w + (r ? ' ' + r + '/3' : ''); }

    W.setIso = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'iso');
        var mi = opt.mode ? Math.max(0, MODES.indexOf(opt.mode)) : 0, di = opt.dr ? Math.max(0, ['DR100', 'DR200', 'DR400'].indexOf(opt.dr)) : 2, n = 0;
        var seen = {}, T = tasks(sh, [
          { id: 'fall', text: 'Slide to darker: the shutter line climbs first, then the ISO line' },
          { id: 'modes', text: 'Try all three modes at a dark setting and compare where ISO starts to rise' },
          { id: 'floor', text: 'Switch the dynamic range: the ISO line starts higher with DR400' }
        ], opt.onDone);
        var X0 = 8, XW = 334;
        function xx(k) { return X0 + k * XW / NMAX; }
        function ys(idx) { return 86 - idx / 28 * 64; }
        function yi(idx) { return 180 - idx / TOP * 64; }
        var svg = sv('svg', { viewBox: '0 0 350 300', class: 'w-set-svg', role: 'img', 'aria-label': 'Two graphs. Left to right the light falls. Top graph: shutter gets slower. Bottom graph: ISO rises. Below, two small pictures show grain and blur.' });
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 14, text: 'Shutter (higher is slower)' }));
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 106, text: 'ISO (higher is more grain)' }));
        svg.appendChild(sv('rect', { class: 'w-set-ground', x: 0, y: 20, width: 350, height: 68, rx: 6 }));
        svg.appendChild(sv('rect', { class: 'w-set-ground', x: 0, y: 114, width: 350, height: 68, rx: 6 }));
        var aim = sv('line', { class: 'w-set-strokem', x1: 0, x2: 350, y1: 0, y2: 0, 'stroke-dasharray': '4 4' });
        svg.appendChild(aim);
        var aimT = sv('text', { class: 'w-set-t s mute', x: 70, y: 0, text: '' });
        aimT.setAttribute('class', 'w-set-t s mute');
        svg.appendChild(aimT);
        var paths = MODES.map(function (m) { var p = sv('path', { class: 'w-set-curve ghost' }), q = sv('path', { class: 'w-set-curve ghost' }); svg.appendChild(p); svg.appendChild(q); return [p, q]; });
        var mk = sv('g', { class: 'w-set-mk' });
        mk.appendChild(sv('line', { class: 'w-set-mline', x1: 0, x2: 0, y1: 20, y2: 88 }));
        mk.appendChild(sv('line', { class: 'w-set-mline', x1: 0, x2: 0, y1: 114, y2: 182 }));
        var d1 = sv('circle', { class: 'w-set-m', r: 7, cx: 0, cy: 0 }), d2 = sv('circle', { class: 'w-set-m', r: 7, cx: 0, cy: 0 });
        svg.appendChild(mk); svg.appendChild(d1); svg.appendChild(d2);
        var fl1 = sv('text', { class: 'w-set-t s mute', x: 70, y: 0, text: '' });
        svg.appendChild(fl1);
        /* result pictures */
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 0, y: 192, width: 168, height: 84, rx: 6 }));
        var dots = sv('g', { class: 'w-set-dots' });
        var sd = 3; function rn() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
        for (var q = 0; q < 90; q++) dots.appendChild(sv('rect', { x: (6 + rn() * 156).toFixed(0), y: (198 + rn() * 72).toFixed(0), width: 4, height: 4, fill: q % 2 ? '#F3EFE6' : '#8A847A' }));
        var fig1 = sv('g', { transform: 'translate(84 248)' }, [sv('circle', { class: 'w-set-ghostfig', cx: 0, cy: -34, r: 9 }), sv('rect', { class: 'w-set-ghostfig', x: -10, y: -23, width: 20, height: 46, rx: 8 })]);
        svg.appendChild(fig1); svg.appendChild(dots);
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 84, y: 294, 'text-anchor': 'middle', text: 'grain from ISO' }));
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 182, y: 192, width: 168, height: 84, rx: 6 }));
        var gh = [];
        for (q = 0; q < 4; q++) {
          var inn = sv('g', { class: 'w-set-gh' }, [sv('circle', { class: 'w-set-ghostfig', cx: 0, cy: -34, r: 9 }), sv('rect', { class: 'w-set-ghostfig', x: -10, y: -23, width: 20, height: 46, rx: 8 })]);
          var gg = sv('g', { transform: 'translate(266 248)' }, [inn]);
          gg.style.opacity = q === 3 ? 1 : 0.3 - q * 0.06;
          svg.appendChild(gg); gh.push(inn);
        }
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 266, y: 294, 'text-anchor': 'middle', text: 'blur from a slow shutter' }));

        var mc = chips(sh, MODES.map(function (m) { return { label: m }; }), mi, function (i) { mi = i; seen[MODES[i]] = n; draw(); }, 'ISO mode', 'three');
        var dc = chips(sh, DRS.map(function (d) { return { label: d.l, title: d.l + ', lowest ISO ' + d.t }; }), di, function (i) { di = i; seen.dr = (seen.dr || 0) + 1; draw(); }, 'Dynamic range sets the lowest ISO', 'three');
        var rg = range(sh, { label: 'How dark it is', min: 0, max: NMAX, value: n, onInput: function (v) { n = v; seen[MODES[mi]] = n; draw(); } });
        var rd = h('div', { class: 'w-set-read' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });

        function curveD(m, fl, which) {
          var s = '';
          for (var k = 0; k <= NMAX; k++) { var st = state(m, fl, k); s += (k ? 'L' : 'M') + xx(k).toFixed(1) + ' ' + (which ? yi(st.i) : ys(st.s)).toFixed(1); }
          return s;
        }
        var modeStart = {};
        function draw() {
          var m = MODES[mi], fl = DRS[di].f, st = state(m, fl, n);
          mc.set(mi); dc.set(di);
          rg.out.textContent = stops(n) + ' stops';
          rg.input.setAttribute('aria-valuetext', stops(n) + ' stops darker');
          MODES.forEach(function (mm, j) {
            paths[j][0].setAttribute('d', curveD(mm, fl, 0)); paths[j][1].setAttribute('d', curveD(mm, fl, 1));
            var cl = 'w-set-curve' + (j === mi ? '' : ' ghost');
            paths[j][0].setAttribute('class', cl); paths[j][1].setAttribute('class', cl);
            if (j === mi) { svg.appendChild(paths[j][0]); svg.appendChild(paths[j][1]); }
          });
          svg.appendChild(aimT); svg.appendChild(fl1); svg.appendChild(mk); svg.appendChild(d1); svg.appendChild(d2);
          aim.setAttribute('y1', ys(st.tm)); aim.setAttribute('y2', ys(st.tm));
          aimT.setAttribute('y', ys(st.tm) - 4); aimT.textContent = m + ' aims for ' + SH[st.tm];
          fl1.setAttribute('y', yi(fl) - 4); fl1.textContent = 'lowest ISO ' + ISOS[fl];
          mk.style.transform = 'translateX(' + xx(n).toFixed(1) + 'px)'; motion(mk, 'transform 0.2s ' + EASE);
          d1.style.transform = 'translate(' + xx(n).toFixed(1) + 'px,' + ys(st.s).toFixed(1) + 'px)'; motion(d1, 'transform 0.2s ' + EASE);
          d2.style.transform = 'translate(' + xx(n).toFixed(1) + 'px,' + yi(st.i).toFixed(1) + 'px)'; motion(d2, 'transform 0.2s ' + EASE);
          var iso = ISOS[st.i], f = (st.i - fl) / (TOP - fl || 1);
          dots.style.opacity = (f * 0.55).toFixed(2); motion(dots, 'opacity 0.2s');
          gh.forEach(function (g, j) { g.style.transform = 'translateX(' + (-(st.extra * 3.2) * (3 - j) / 3).toFixed(1) + 'px)'; motion(g, 'transform 0.2s ' + EASE); });
          rd.textContent = '';
          [[SH[st.s], 'Shutter'], [String(iso), 'ISO'], [m, 'Mode']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg;
          if (n < st.tm) msg = 'Bright: lowest ISO (' + ISOS[fl] + ') and a fast shutter. Clean.';
          else if (st.i === fl && st.extra === 0 && n === st.tm) msg = 'The shutter has slowed to ' + SH[st.tm] + ', its aim. ISO is still ' + ISOS[fl] + '.';
          else if (st.extra === 0 && st.i < TOP) msg = 'Darker: the shutter stays at ' + SH[st.tm] + ' and ISO climbs to ' + iso + '. Grain grows.';
          else if (st.extra === 0) msg = 'ISO is at the top, 12800. The next stop of darkness slows the shutter.';
          else msg = 'Past the top: the shutter is slower than ' + SH[st.tm] + ' (' + SH[st.s] + '). Moving people blur.';
          out.textContent = msg;
          note.textContent = 'Aims: AUTO1 1/250, AUTO2 1/125, AUTO3 1/500. The lowest ISO is 125 with DR100, 250 with DR200, 500 with DR400.';
          sh.say(msg);
          if (n >= TMIN[m] + 3) T.done('fall');
          if (seen.AUTO1 >= 18 && seen.AUTO2 >= 18 && seen.AUTO3 >= 18) T.done('modes');
          if (di === 2 && seen.dr) T.done('floor');
        }
        sh.box.appendChild(h('div', null, [h('p', { class: 'w-set-lab', text: 'ISO mode' }), mc.el, h('p', { class: 'w-set-lab', text: 'Dynamic range (it sets the lowest ISO: 125, 250, 500)' }), dc.el, rg.el, svg, rd, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
