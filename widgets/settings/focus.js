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
  /* ===== setFocus: S, C and M (FACTS 2, 3; manual: Focus Mode) ===== */
  (function () {
    var MODES = ['S', 'C', 'M'];
    function fig(cls) { return [sv('circle', { class: cls, cx: 0, cy: -38, r: 9 }), sv('rect', { class: cls, x: -10, y: -28, width: 20, height: 28, rx: 7 })]; }
    W.setFocus = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'focus');
        var mi = opt.mode ? Math.max(0, MODES.indexOf(opt.mode)) : 0, d = 5, f = 5, held = false, busy = false, cancel = null, seen = {};
        var T = tasks(sh, [
          { id: 's', text: 'On S, hold the half-press at 5 m, then walk: the focus stays behind and the photo is soft' },
          { id: 'c', text: 'On C, hold the half-press and walk: the focus follows and the photo stays sharp' },
          { id: 'm', text: 'On M, walk: nothing follows. Press AEL/AFL and it focuses once' }
        ], opt.onDone);
        var fid = nid('wsf');
        var svg = sv('svg', { viewBox: '0 0 350 214', class: 'w-set-svg', role: 'img', 'aria-label': 'Top: the photo of a person, sharp or soft. Below: the camera on the left, a person walking towards it, and a gold line where the focus is set.' });
        svg.appendChild(sv('defs', null, [sv('filter', { id: fid, x: '-50%', y: '-50%', width: '200%', height: '200%' }, [sv('feGaussianBlur', { stdDeviation: 4 })])]));
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 16, text: 'Your photo' }));
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 0, y: 24, width: 130, height: 90, rx: 6 }));
        var tf = sv('g', { transform: 'translate(65 108) scale(1.5)' });
        var tSharp = sv('g', null, fig('w-set-ink')), tSoft = sv('g', { filter: 'url(#' + fid + ')' }, fig('w-set-ink'));
        tf.appendChild(tSharp); tf.appendChild(tSoft); svg.appendChild(tf);
        var verdict = sv('text', { class: 'w-set-t', x: 146, y: 54, text: '' });
        var ind = sv('text', { class: 'w-set-t mute', x: 146, y: 80, text: '' });
        var ind2 = sv('text', { class: 'w-set-t mute', x: 146, y: 104, text: '' });
        svg.appendChild(verdict); svg.appendChild(ind); svg.appendChild(ind2);
        /* lane */
        svg.appendChild(sv('rect', { class: 'w-set-ground', x: 0, y: 132, width: 350, height: 60, rx: 6 }));
        svg.appendChild(sv('rect', { class: 'w-set-mutef', x: 6, y: 150, width: 22, height: 24, rx: 4 }));
        svg.appendChild(sv('circle', { class: 'w-set-ink', cx: 28, cy: 162, r: 6 }));
        var fline = sv('g', null, [sv('line', { class: 'w-set-strokeg', x1: 0, x2: 0, y1: 134, y2: 190 })]);
        svg.appendChild(fline);
        var pg = sv('g', null, [sv('g', { transform: 'translate(0 184)' }, fig('w-set-mutef'))]);
        svg.appendChild(pg);
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 6, y: 207, text: 'camera' }));
        var flab = sv('text', { class: 'w-set-t s', x: 0, y: 207, 'text-anchor': 'middle', text: '' });
        svg.appendChild(flab);

        var mc = chips(sh, [{ label: 'S once', title: 'S, single autofocus: focus once' }, { label: 'C follow', title: 'C, continuous autofocus: follow' }, { label: 'M manual', title: 'M, manual focus' }], mi, function (i) { mi = i; held = false; draw(); }, 'Focus switch on the side of the body', 'three');
        var hb = h('button', { type: 'button', class: 'w-set-btn', 'aria-pressed': 'false', text: 'Half-press: not held' });
        var ab = h('button', { type: 'button', class: 'w-set-btn', text: 'AEL/AFL: focus once' });
        var wk = h('button', { type: 'button', class: 'w-set-btn w-set-primary', text: 'Walk towards the camera' });
        var rs = h('button', { type: 'button', class: 'w-set-btn', text: 'Back to 5 m' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        var rd = h('div', { class: 'w-set-read' });

        function px(m) { return 34 + m * 44; }
        function draw() {
          var m = MODES[mi];
          mc.set(mi);
          hb.setAttribute('aria-pressed', held ? 'true' : 'false'); hb.textContent = held ? 'Half-press: held' : 'Half-press: not held';
          hb.hidden = m === 'M'; ab.hidden = m !== 'M';
          var off = Math.abs(d - f), soft = clamp((off - 0.25) / 1.0, 0, 1);
          tSoft.style.opacity = soft.toFixed(2); tSharp.style.opacity = (1 - soft).toFixed(2);
          var sc = 1.5 + (5 - d) * 0.12; tf.setAttribute('transform', 'translate(65 108) scale(' + sc.toFixed(2) + ')');
          pg.style.transform = 'translateX(' + px(d).toFixed(1) + 'px)';
          fline.style.transform = 'translateX(' + px(f).toFixed(1) + 'px)';
          flab.style.transform = 'translateX(' + px(f).toFixed(1) + 'px)'; flab.textContent = 'focus ' + f.toFixed(1) + ' m';
          verdict.textContent = soft < 0.3 ? 'Sharp' : 'Soft';
          ind.textContent = m === 'S' ? (held ? 'Locked (green dot)' : 'Not focusing') : m === 'C' ? (held ? 'Following (green dot)' : 'Not focusing') : 'Manual focus';
          ind2.textContent = 'Person at ' + d.toFixed(1) + ' m';
          rd.textContent = '';
          [[d.toFixed(1) + ' m', 'Person'], [f.toFixed(1) + ' m', 'Focus'], [soft < 0.3 ? 'Sharp' : 'Soft', 'Photo']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg;
          if (m === 'S') msg = held ? 'S: focus locked at ' + f.toFixed(1) + ' m while you hold the half-press. If the person moves, it does not follow.' : 'S: nothing is focusing. Hold the half-press to lock focus on the person.';
          else if (m === 'C') msg = held ? 'C: while you hold the half-press, focus keeps following the person.' : 'C: it only follows while the shutter button is half-pressed.';
          else msg = 'M: the camera never moves the focus by itself. AEL/AFL focuses once, then it stays.';
          out.textContent = msg;
          note.textContent = 'Your plan: M by day with AEL/AFL. S in the dark. C for one moving person, with Fn2 face detection.';
          sh.say(msg + ' Photo: ' + (soft < 0.3 ? 'sharp.' : 'soft.'));
        }
        function checks() {
          var m = MODES[mi], soft = Math.abs(d - f) > 1.25;
          if (d < 2.6) {
            if (m === 'S' && held && soft) T.done('s');
            if (m === 'C' && held && !soft) T.done('c');
          }
          if (m === 'M') { if (soft) seen.msoft = 1; if (seen.msoft && !soft) T.done('m'); }
        }
        sh.on(hb, 'click', function () { held = !held; if (held) f = d; draw(); });
        sh.on(ab, 'click', function () { f = d; draw(); checks(); });
        sh.on(wk, 'click', function () {
          if (busy) return; busy = true; var from = d;
          cancel = sh.tween(2400, function (t) { d = lerp(from, 2, t * t * (3 - 2 * t)); if (MODES[mi] === 'C' && held) f = d; draw(); }, function () { busy = false; checks(); });
        });
        sh.on(rs, 'click', function () { if (cancel) cancel(); busy = false; d = 5; if (held && MODES[mi] !== 'M') f = d; draw(); });
        sh.box.appendChild(h('div', null, [svg, h('p', { class: 'w-set-lab', text: 'Focus mode' }), mc.el, hb, ab, wk, rs, rd, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
