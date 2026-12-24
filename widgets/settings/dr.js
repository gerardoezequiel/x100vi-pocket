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
  var KNEE = 0.8; /* the bright wall, in stops: up to here every DR setting shows the same tone */
  function tone(ev, p) {
    if (p.roll) return ev <= KNEE ? 0.5 * Math.pow(Math.max(0, (ev + 4) / (KNEE + 4)), 1.7) : 0.5 + 0.5 * Math.pow(Math.min(1, (ev - KNEE) / (p.head - KNEE)), p.roll);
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
    var g = sv('svg', { viewBox: '0 0 300 200', class: 'w-set-scene ' + (cls || ''), role: 'img', 'aria-label': 'A drawn street scene: bright sky with clouds, an arch with ' + (v2 ? 'a clay jar' : 'a person') + ' in the shade, a ' + (v2 ? '' : 'red ') + 'door, ' + (v2 ? 'an' : 'a yellow') + ' awning.' });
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
          if (v2) out = [lerp(11, 242, y), lerp(42, 245, y), lerp(138, 247, y)]; /* new look: from ink to paper, colour only in photographs */
          var col = 'rgb(' + Math.round(out[0]) + ',' + Math.round(out[1]) + ',' + Math.round(out[2]) + ')';
          (R[r[0]] || []).forEach(function (el) { el.setAttribute('fill', col); });
        });
      }
    };
  }
  /* a random-dot tile for grain, built once per page */
  function grainPattern(svg, id, dot, count, seed) {
    var d = svg.querySelector('defs') || svg.insertBefore(sv('defs'), svg.firstChild);
    var pat = sv('pattern', { id: id, width: 300, height: 200, patternUnits: 'userSpaceOnUse' });
    var s = seed || 7;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    var v2 = document.documentElement.getAttribute('data-look') === 'v2', ds = ['', ''];
    for (var i = 0; i < count; i++) ds[rnd() < 0.5 ? 0 : 1] += 'M' + (rnd() * 300).toFixed(1) + ' ' + (rnd() * 200).toFixed(1) + 'h' + dot + 'v' + dot + 'h-' + dot + 'z';
    (v2 ? ['#0B2A8A', '#F2F5F7'] : ['#000', '#fff']).forEach(function (ink, k) { pat.appendChild(sv('path', { d: ds[k], fill: ink })); });
    d.appendChild(pat);
    return pat;
  }
  function plain(o) { return o; }
  /* ===== setDr: DR100, DR200, DR400 and the ISO floor (FACTS 5, 12; manual: DYNAMIC RANGE) ===== */
  (function () {
    var ISOS = [125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800];
    var DRS = [{ l: 'DR100', f: 0, head: 1.6, roll: 0.4, looks: 'none of your seven looks' }, { l: 'DR200', f: 3, head: 4, roll: 0.4, looks: 'C2, C4 and C6' }, { l: 'DR400', f: 6, head: 4, roll: 1, looks: 'C1, C3, C5 and C7' }];
    var FIX = { 160: 640, 320: 1250, 640: 2500, 1250: 5000, 2500: 10000, 5000: 20000, 10000: 40000 };
    function sunDenom(iso) { return FIX[iso] || iso * 4; }

    W.setDr = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'dr');
        var di = opt.dr ? Math.max(0, ['DR100', 'DR200', 'DR400'].indexOf(opt.dr)) : 0, ii = 0, seen = {};
        var T = tasks(sh, [
          { id: 'sky', text: 'Pick DR100, then DR400: watch the clouds come back' },
          { id: 'floor', text: 'With DR100 and ISO 125, tap DR400: the camera lifts ISO to 500' },
          { id: 'push', text: 'With DR400 on, try to drag ISO below 500' }
        ], opt.onDone);
        var sc = buildScene('w-set-sc');
        var gid = nid('wsg');
        grainPattern(sc.svg, gid, 1.6, 1650, 11);
        sc.grainRect.setAttribute('fill', 'url(#' + gid + ')'); sc.svg.appendChild(sc.grainRect);
        var dc = chips(sh, DRS.map(function (d) { return { label: d.l }; }), di, function (i) {
          di = i; seen[i] = 1;
          var fl = DRS[i].f;
          if (ii < fl) { var was = ISOS[ii]; ii = fl; flash = 'The camera lifted ISO from ' + was + ' to ' + ISOS[ii] + ': ' + DRS[i].l + ' needs ISO ' + ISOS[ii] + ' or more.'; if (i === 2 && was === 125) T.done('floor'); } else flash = '';
          draw();
        }, 'Dynamic range', 'three');
        var flash = '';
        var rg = range(sh, { label: 'ISO', min: 0, max: ISOS.length - 1, value: 0, onInput: function (v) {
          var fl = DRS[di].f;
          if (v < fl) { rg.input.value = fl; v = fl; flash = DRS[di].l + ' needs ISO ' + ISOS[fl] + ' or more, so the camera will not go lower.'; if (di === 2) T.done('push'); } else flash = '';
          ii = v; draw();
        } });
        var rd = h('div', { class: 'w-set-read' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        function draw() {
          var d = DRS[di], iso = ISOS[ii];
          dc.set(di);
          rg.input.value = ii; rg.out.textContent = String(iso); rg.input.setAttribute('aria-valuetext', 'ISO ' + iso);
          sc.grade(d);
          var ds = tone(3.2, d) - tone(2.4, d);
          var sky = ds < 0.02 ? 'Lost' : ds < 0.08 ? 'Some' : 'Kept';
          sc.grainRect.style.opacity = (ii / 20 * ii / 20 * 0.7).toFixed(2); motion(sc.grainRect, 'opacity 0.2s');
          rd.textContent = '';
          [[sky, 'Cloud detail'], [String(ISOS[d.f]), 'Lowest ISO'], ['1/' + sunDenom(iso), 'Full sun, f/8']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg = flash || (sky === 'Lost' ? d.l + ': the bright sky is white and the clouds are gone. Contrast is high.' : sky === 'Some' ? d.l + ': some cloud comes back. The highlights have room.' : d.l + ': the clouds show clearly. The picture is flatter, with room in the highlights.');
          out.textContent = msg;
          note.textContent = 'In your seven looks: ' + d.looks + ' use ' + d.l + '. Higher values can show mottling. The picture is a drawing, not a measurement. Full sun at f/8 needs about 1/1000 at ISO 250; each doubling of ISO halves the time.';
          sh.say(msg);
          if (seen[0] && seen[2]) T.done('sky');
        }
        sh.box.appendChild(h('div', null, [sc.svg, h('p', { class: 'w-set-lab', text: 'Dynamic range' }), dc.el, rg.el, rd, out, note, T.el]));
        seen[di] = 1;
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
