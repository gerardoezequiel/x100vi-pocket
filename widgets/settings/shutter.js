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
  /* ===== setShutter: mechanical and electronic shutter (FACTS 6, 8, 12; manual: SHUTTER TYPE) ===== */
  (function () {
    var TYPES = ['MECHANICAL + ELECTRONIC', 'MECHANICAL', 'ELECTRONIC'];
    var SPEEDS = [250, 1000, 2000, 4000, 16000];
    W.setShutter = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'shutter');
        var ti = 0, ai = 1, si = 1, busy = false, cancel = null, lastE = false, seen = {};
        var T = tasks(sh, [
          { id: 'elec', text: 'Choose ELECTRONIC and fire: the pole leans and nothing clicks' },
          { id: 'switch', text: 'On MECHANICAL + ELECTRONIC, fire at 1/2000 and then at 1/16000: it changes shutter by itself' },
          { id: 'cap', text: 'Choose MECHANICAL, f/2 and 1/16000, then fire: the speed is capped' }
        ], opt.onDone);
        var cid = nid('wsc');
        var svg = sv('svg', { viewBox: '0 0 350 176', class: 'w-set-svg', role: 'img', 'aria-label': 'Left: the sensor window with shutter blades and a moving pole. Right: the photo you get, with the pole straight or leaning.' });
        svg.appendChild(sv('defs', null, [sv('clipPath', { id: cid }, [sv('rect', { x: 0, y: 24, width: 160, height: 110 })])]));
        svg.appendChild(sv('text', { class: 'w-set-t', x: 0, y: 16, text: 'Inside the camera' }));
        svg.appendChild(sv('text', { class: 'w-set-t', x: 190, y: 16, text: 'Your photo' }));
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 0, y: 24, width: 160, height: 110, rx: 6 }));
        var pole = sv('rect', { class: 'w-set-gold', x: -5, y: 34, width: 10, height: 90, rx: 2 });
        pole.style.transform = 'translateX(40px)';
        svg.appendChild(pole);
        var cg = sv('g', { 'clip-path': 'url(#' + cid + ')' });
        var bt = sv('rect', { class: 'w-set-blade', x: 0, y: 24, width: 160, height: 55 }), bb = sv('rect', { class: 'w-set-blade', x: 0, y: 79, width: 160, height: 55 });
        cg.appendChild(bt); cg.appendChild(bb);
        var scan = sv('rect', { class: 'w-set-red', x: 0, y: 24, width: 160, height: 3 });
        scan.style.opacity = 0; cg.appendChild(scan);
        svg.appendChild(cg);
        svg.appendChild(sv('rect', { class: 'w-set-frame', x: 190, y: 24, width: 160, height: 110, rx: 6 }));
        var gpole = sv('rect', { class: 'w-set-ink', x: 265, y: 34, width: 10, height: 90, rx: 2 });
        gpole.style.transformBox = 'fill-box'; gpole.style.transformOrigin = '50% 100%';
        svg.appendChild(gpole);
        var snd = sv('text', { class: 'w-set-t', x: 80, y: 152, 'text-anchor': 'middle', text: '' });
        var snd2 = sv('text', { class: 'w-set-t mute', x: 270, y: 152, 'text-anchor': 'middle', text: '' });
        svg.appendChild(snd); svg.appendChild(snd2);
        snd.style.opacity = 0;
        svg.appendChild(sv('text', { class: 'w-set-t s mute', x: 80, y: 172, 'text-anchor': 'middle', text: 'blades or a fast read-out' }));

        var tc = chips(sh, [{ label: 'Mech + Elec', title: 'MECHANICAL + ELECTRONIC' }, { label: 'Mechanical', title: 'MECHANICAL' }, { label: 'Electronic', title: 'ELECTRONIC' }], ti, function (i) { ti = i; draw(); }, 'Shutter type', 'three');
        var ac = chips(sh, [{ label: 'f/2' }, { label: 'f/4.5 or smaller (f/8)', title: 'f/4.5 or smaller, for example f/8' }], ai, function (i) { ai = i; draw(); }, 'Aperture', 'two');
        var sc = chips(sh, SPEEDS.map(function (s) { return { label: '1/' + s }; }), si, function (i) { si = i; draw(); }, 'Shutter speed', 'five');
        var go = h('button', { type: 'button', class: 'w-set-btn w-set-primary', text: 'Fire the shutter' });
        var rd = h('div', { class: 'w-set-read' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });

        function plan() {
          var limit = ai === 0 ? 2000 : 4000, d = SPEEDS[si], mechOk = d <= limit, type = TYPES[ti], used, capped = false;
          if (ti === 2) used = 'E';
          else if (ti === 1) { used = 'M'; capped = !mechOk; }
          else used = mechOk ? 'M' : 'E';
          return { limit: limit, d: d, used: used, capped: capped };
        }
        function draw() {
          var p = plan();
          tc.set(ti); ac.set(ai); sc.set(si);
          rd.textContent = '';
          [[p.used === 'M' ? 'Mechanical' : 'Electronic', 'Fires'], [p.used === 'M' ? 'Click' : 'Silent', 'Sound'], [p.used === 'M' ? 'Straight' : 'May lean', 'Moving things']].forEach(function (c) { rd.appendChild(h('div', null, [h('b', { text: c[0] }), h('span', { text: c[1] })])); });
          var msg;
          if (p.capped) msg = 'The mechanical shutter stops at 1/' + p.limit + ' at this aperture. 1/' + p.d + ' is not possible, so the speed is capped.';
          else if (ti === 0) msg = p.used === 'M' ? 'The camera chooses: 1/' + p.d + ' is within the mechanical limit (1/' + p.limit + '), so the blades fire.' : 'The camera chooses: 1/' + p.d + ' is faster than the mechanical limit (1/' + p.limit + '), so it switches to electronic.';
          else if (ti === 1) msg = 'Mechanical only: blades, a click, no leaning. Limit 1/' + p.limit + ' here.';
          else msg = 'Electronic only: no blades and no sound. Fast movement can bend.';
          out.textContent = msg;
          note.textContent = 'Limit: 1/2000 at f/2, up to 1/4000 at f/4.5 and smaller openings. Electronic can lean or show bands under lamps. Respect people when the shutter is silent.';
          sh.say(msg);
        }
        function fire() {
          if (busy) return;
          busy = true; var p = plan(), mech = p.used === 'M';
          sh.say(mech ? 'Fired: mechanical, click.' : 'Fired: electronic, silent.');
          snd.textContent = ''; snd.style.opacity = 0;
          cancel = sh.tween(mech ? 900 : 700, function (t) {
            var x = 40 + t * 80;
            pole.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
            if (mech) {
              var o = t < 0.25 ? t / 0.25 : t < 0.5 ? 1 : t < 0.75 ? 1 - (t - 0.5) / 0.25 : 0; o = o * o * (3 - 2 * o);
              bt.style.transform = 'translateY(' + (-55 * o).toFixed(1) + 'px)'; bb.style.transform = 'translateY(' + (55 * o).toFixed(1) + 'px)';
              scan.style.opacity = 0;
            } else {
              bt.style.transform = 'translateY(-55px)'; bb.style.transform = 'translateY(55px)';
              scan.style.opacity = 1; scan.style.transform = 'translateY(' + (t * 107).toFixed(1) + 'px)';
            }
          }, function () {
            busy = false; scan.style.opacity = 0;
            pole.style.transform = 'translateX(40px)';
            bt.style.transform = ''; bb.style.transform = '';
            gpole.style.transform = mech ? 'skewX(0deg)' : 'skewX(-14deg)'; motion(gpole, 'transform 0.16s ' + EASE);
            snd.textContent = mech ? 'CLICK' : 'silent'; snd.style.opacity = 1;
            snd2.textContent = mech ? 'straight' : 'leaning';
            if (!mech) T.done('elec');
            if (ti === 0) { seen[p.used] = 1; if (seen.M && seen.E) T.done('switch'); }
            if (p.capped && p.d === 16000 && ai === 0) T.done('cap');
          });
        }
        sh.on(go, 'click', fire);
        sh.box.appendChild(h('div', null, [svg, h('p', { class: 'w-set-lab', text: 'Shutter type (menu: SHOOTING SETTING)' }), tc.el, h('p', { class: 'w-set-lab', text: 'Aperture' }), ac.el, h('p', { class: 'w-set-lab', text: 'Shutter speed' }), sc.el, go, rd, out, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
