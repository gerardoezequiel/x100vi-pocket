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
  /* ===== setNd: the built-in ND filter, 4 EV (FACTS 3, 12; manual: ND FILTER) ===== */
  (function () {
    W.setNd = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'nd');
        var ap = 1, nd = 0, mech = 1, seen = {};
        var T = tasks(sh, [
          { id: 'bright', text: 'Choose f/2 in the sun with mechanical only and the ND filter off: too bright' },
          { id: 'fix', text: 'Switch the ND filter on: the photo is right again' },
          { id: 'f8', text: 'Choose f/8: the sun needs no filter, but the background is sharp' }
        ], opt.onDone);
        var svg = sv('svg', { viewBox: '0 0 350 208', class: 'w-set-svg', role: 'img', 'aria-label': 'Sunlight enters the lens. The ND filter plate slides in front of the sensor and cuts the light. On the right, a photo shows the background blurred at f/2 and sharp at f/8, and white if over-exposed.' });
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 16, text: 'Light in' }));
        svg.appendChild(sv('circle', { class: 'w-set-gold', cx: 24, cy: 70, r: 14 }));
        var rays = [];
        for (var i = 0; i < 4; i++) { var r = sv('line', { class: 'w-set-strokeg', x1: 44, y1: 56 + i * 9, x2: 150, y2: 56 + i * 9 }); svg.appendChild(r); rays.push(r); }
        var rays2 = [];
        for (i = 0; i < 4; i++) { var r2 = sv('line', { class: 'w-set-strokeg', x1: 150, y1: 56 + i * 9, x2: 200, y2: 56 + i * 9 }); svg.appendChild(r2); rays2.push(r2); }
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 150, y: 36, width: 8, height: 70, rx: 2 }));
        var plate = sv('rect', { class: 'w-set-blade', x: 166, y: 30, width: 14, height: 82, rx: 3 });
        svg.appendChild(plate);
        svg.appendChild(sv('rect', { class: 'w-set-mutef', x: 200, y: 36, width: 6, height: 70, rx: 2 }));
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 100, y: 128, 'text-anchor': 'middle', text: 'ND plate' }));
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 203, y: 128, 'text-anchor': 'middle', text: 'sensor' }));
        /* photo */
        svg.appendChild(sv('text', { class: 'w-set-t', x: 230, y: 16, text: 'Your photo' }));
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 230, y: 24, width: 120, height: 90, rx: 6 }));
        var bg = [[250, 44], [286, 40], [322, 50], [262, 66], [304, 70], [334, 78]].map(function (c) {
          var g = sv('g', { transform: 'translate(' + c[0] + ' ' + c[1] + ')' }, [sv('circle', { class: 'w-set-gold', cx: 0, cy: 0, r: 8, opacity: 0.8 })]);
          svg.appendChild(g); return g.firstChild;
        });
        var fig = sv('g', { transform: 'translate(290 106)' }, [sv('circle', { class: 'w-set-ink', cx: 0, cy: -38, r: 8 }), sv('rect', { class: 'w-set-ink', x: -9, y: -28, width: 18, height: 28, rx: 6 })]);
        svg.appendChild(fig);
        var white = sv('rect', { class: 'w-set-ink', x: 230, y: 24, width: 120, height: 90, rx: 6 });
        white.style.opacity = 0; svg.appendChild(white);
        /* exposure scale */
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 158, text: 'Exposure' }));
        svg.appendChild(sv('rect', { class: 'w-set-ground', x: 0, y: 168, width: 350, height: 14, rx: 7 }));
        svg.appendChild(sv('rect', { class: 'w-set-ok', x: 150, y: 168, width: 50, height: 14, rx: 7, opacity: 0.45 }));
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 0, y: 202, text: 'too dark' }));
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 175, y: 202, 'text-anchor': 'middle', text: 'right' }));
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 350, y: 202, 'text-anchor': 'end', text: 'too bright' }));
        var mk = sv('circle', { class: 'w-set-m', cx: 175, cy: 175, r: 11 });
        svg.appendChild(mk);

        var ac = chips(sh, [{ label: 'f/2' }, { label: 'f/8' }], ap, function (i) { ap = i; draw(); }, 'Aperture', 'two');
        var nc = chips(sh, [{ label: 'ND filter off' }, { label: 'ND filter on' }], nd, function (i) { nd = i; draw(); }, 'ND filter', 'two');
        var mc = chips(sh, [{ label: 'Mechanical only' }, { label: 'Mech + Elec (yours)', title: 'MECHANICAL + ELECTRONIC, yours' }], mech, function (i) { mech = i; draw(); }, 'Shutter type', 'two');
        var rd = h('div', { class: 'w-set-read' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        function draw() {
          ac.set(ap); nc.set(nd); mc.set(mech);
          var need = ap === 0 ? 16000 : 1000; if (nd) need = need / 16;
          var limit = ap === 0 ? 2000 : 4000;
          var over = (!mech && need > limit) ? Math.log(need / limit) / Math.LN2 : 0;
          var used = mech ? (need <= limit ? 'Mechanical' : 'Electronic') : 'Mechanical';
          var shown = mech ? need : Math.min(need, limit);
          rd.textContent = '';
          [['1/' + need, 'Speed needed'], [used, 'Shutter'], [over ? '+' + over.toFixed(0) + ' stops' : 'Right', 'Exposure']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          rays2.forEach(function (r) { r.style.opacity = nd ? 0.25 : 1; motion(r, 'opacity 0.24s'); });
          plate.style.transform = nd ? 'translateX(0)' : 'translateX(-40px)'; plate.style.opacity = nd ? 1 : 0.25;
          motion(plate, 'transform 0.24s ' + EASE + ', opacity 0.24s');
          bg.forEach(function (c) { c.style.transform = 'scale(' + (ap === 0 ? 1.9 : 0.55) + ')'; c.style.opacity = ap === 0 ? 0.45 : 0.95; motion(c, 'transform 0.24s ' + EASE + ', opacity 0.24s'); });
          white.style.opacity = Math.min(0.92, over / 3 * 0.92).toFixed(2); motion(white, 'opacity 0.24s');
          mk.style.transform = 'translateX(' + (over ? Math.min(150, 30 + over * 40) : 0) + 'px)'; motion(mk, 'transform 0.24s ' + EASE);
          var msg;
          if (over) msg = 'Too bright by ' + over.toFixed(0) + ' stops. The mechanical shutter stops at 1/' + limit + ' but the sun needs 1/' + need + '.';
          else if (ap === 0 && nd) msg = 'ND on: it cuts 4 stops, so f/2 in full sun needs 1/' + need + '. Right, with the blurred background.';
          else if (ap === 0) msg = 'f/2 in full sun needs 1/' + need + ', so the camera switches to the electronic shutter. Right, but it can bend fast movement.';
          else if (nd) msg = 'f/8 does not need ND: with it on, the camera needs only 1/' + need + '. Fine, but nothing is gained.';
          else msg = 'f/8 in full sun needs about 1/1000. Right, and the background is sharp.';
          out.textContent = msg;
          note.textContent = 'ND filter: 4 stops (16 times less light). Full sun, f/8, ISO 250: about 1/1000. Same sun at f/2: about 1/16000. Turning and holding the viewfinder selector should switch the filter. That is not confirmed on your camera yet: test it once in the lesson Six presses.';
          sh.say(msg);
          if (ap === 0 && !nd && !mech && over) seen.bright = 1; if (seen.bright) { /* keep */ }
          if (seen.bright && ap === 0 && nd && !mech && !over) T.done('fix');
          if (ap === 0 && !nd && !mech && over) T.done('bright');
          if (ap === 1 && seen.bright) T.done('f8');
        }
        sh.box.appendChild(h('div', null, [svg, h('p', { class: 'w-set-lab', text: 'Aperture' }), ac.el, h('p', { class: 'w-set-lab', text: 'Built-in ND filter' }), nc.el, h('p', { class: 'w-set-lab', text: 'Shutter type' }), mc.el, rd, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
