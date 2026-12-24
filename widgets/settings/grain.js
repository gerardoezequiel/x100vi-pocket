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
  /* ===== setGrain: GRAIN EFFECT, COLOR CHROME EFFECT and COLOR CHROME FX BLUE (FACTS 5; manual: image quality settings) ===== */
  (function () {
    var LV = ['OFF', 'WEAK', 'STRONG'];
    var PRE = [['C1', 1, 0, 2, 1], ['C2', 1, 0, 2, 0], ['C3', 1, 1, 2, 1], ['C4', 2, 1, 2, 0], ['C5', 2, 1, 2, 1], ['C6', 2, 0, 2, 1], ['C7', 2, 1, 0, 0]];
    var HUES = [[0, 'Red'], [50, 'Yellow'], [130, 'Green'], [215, 'Blue']];
    W.setGrain = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'grain');
        var rough = 0, size = 0, cc = 0, fx = 0, pre = -1, seen = {};
        var T = tasks(sh, [
          { id: 'grain', text: 'Set Grain to STRONG and LARGE: the picture gets rough' },
          { id: 'chrome', text: 'Switch Color Chrome from OFF to STRONG: the tones in the red, yellow and green stripes return' },
          { id: 'blue', text: 'Switch FX Blue to STRONG: the blue stripes get their tones back' }
        ], opt.onDone);
        var sc = buildScene('w-set-sc');
        var gS = nid('wsgs'), gL = nid('wsgl');
        grainPattern(sc.svg, gS, 1.5, 2550, 5); grainPattern(sc.svg, gL, 2.4, 1600, 9);
        sc.svg.appendChild(sc.grainRect);
        sc.grade({ head: 2.8 });
        var sw = sv('svg', { viewBox: '0 0 350 112', class: 'w-set-svg', role: 'img', 'aria-label': 'Four colour ramps, red, yellow, green and blue, each from dark to light. With Color Chrome off, the dark steps of the saturated colours merge into one flat tone.' });
        var stripes = HUES.map(function (hh, r) {
          sw.appendChild(sv('text', { class: 'w-set-t s mute', x: 0, y: 14 + r * 28, text: hh[1] }));
          var arr = [];
          for (var i = 0; i < 8; i++) { var rc = sv('rect', { x: 62 + i * 36, y: 2 + r * 28, width: 36, height: 24 }); sw.appendChild(rc); arr.push(rc); }
          return arr;
        });
        var rc = chips(sh, [{ label: 'Off' }, { label: 'Weak' }, { label: 'Strong' }], rough, function (i) { rough = i; pre = -1; draw(); }, 'Grain roughness', 'three');
        var sc2 = chips(sh, [{ label: 'Small' }, { label: 'Large' }], size, function (i) { size = i; pre = -1; draw(); }, 'Grain size', 'two');
        var cc1 = chips(sh, [{ label: 'Off' }, { label: 'Weak' }, { label: 'Strong' }], cc, function (i) { cc = i; pre = -1; draw(); }, 'Color Chrome Effect', 'three');
        var fx1 = chips(sh, [{ label: 'Off' }, { label: 'Weak' }, { label: 'Strong' }], fx, function (i) { fx = i; pre = -1; draw(); }, 'Color Chrome FX Blue', 'three');
        var pc = chips(sh, PRE.map(function (p) { return { label: p[0] }; }), -1, function (i) { var p = PRE[i]; rough = p[1]; size = p[2]; cc = p[3]; fx = p[4]; pre = i; draw(); }, 'Set to one of your looks', 'seven');
        var rd = h('div', { class: 'w-set-read two' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        function ramp(r, k) {
          var floor = 0.46 - 0.28 * k, seenL = {};
          stripes[r].forEach(function (rc, i) {
            var L = Math.max(0.18 + i * 0.085, floor), key = L.toFixed(3);
            seenL[key] = 1;
            rc.setAttribute('fill', 'hsl(' + HUES[r][0] + ',100%,' + Math.round(L * 100) + '%)');
          });
          return Object.keys(seenL).length;
        }
        function draw() {
          pc.set(pre); rc.set(rough); sc2.set(size); cc1.set(cc); fx1.set(fx);
          sc.grainRect.setAttribute('fill', 'url(#' + (size ? gL : gS) + ')');
          sc.grainRect.style.opacity = [0, 0.22, 0.5][rough]; motion(sc.grainRect, 'opacity 0.2s');
          var k = [0, 0.5, 1];
          var tones = Math.min(ramp(0, k[cc]), ramp(1, k[cc]), ramp(2, k[cc])), blue = ramp(3, k[fx]);
          rd.textContent = '';
          [[tones + ' of 8', 'Red, yellow, green tones'], [blue + ' of 8', 'Blue tones']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg = 'Grain: ' + LV[rough] + (rough ? ', ' + (size ? 'LARGE (coarser)' : 'SMALL (finer)') : '') + '. Color Chrome: ' + LV[cc] + '. FX Blue: ' + LV[fx] + '.';
          out.textContent = msg;
          note.textContent = 'Grain adds the look of film: STRONG is rougher, WEAK smoother, LARGE coarser, SMALL finer. Color Chrome adds range of tone to strongly saturated colours (reds, yellows, greens); FX Blue does it for blues. Drawn for clarity: the camera effect is subtler.';
          sh.say(msg);
          if (rough === 2 && size === 1) T.done('grain');
          if (cc === 0) seen.ccoff = 1;
          if (cc === 2 && seen.ccoff) T.done('chrome');
          if (fx === 0) seen.fxoff = 1;
          if (fx === 2 && seen.fxoff) T.done('blue');
        }
        sh.box.appendChild(h('div', null, [sc.svg, h('p', { class: 'w-set-lab', text: 'Grain: roughness' }), rc.el, h('p', { class: 'w-set-lab', text: 'Grain: size' }), sc2.el, sw, h('p', { class: 'w-set-lab', text: 'Color Chrome Effect' }), cc1.el, h('p', { class: 'w-set-lab', text: 'Color Chrome FX Blue' }), fx1.el, rd, h('p', { class: 'w-set-lab', text: 'Or start from one of your looks' }), pc.el, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
