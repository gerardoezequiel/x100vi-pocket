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
  /* ===== setLook: the seven looks, C1 to C7 (FACTS 5; manual: FILM SIMULATION and the image quality settings) ===== */
  (function () {
    var LOOKS = [
      { id: 'C1', name: 'EASY REALA ACE', fs: 'REALA ACE', dr: 'DR400 (lowest ISO 500)', hs: '-1 / 0', col: '0', wb: 'auto R0 B0', grain: 'weak, small', sharp: '0', cc: 'strong / weak', best: 'Everyday, any light, day or night', dial: '+1/3' },
      { id: 'C2', name: 'KODACHROME 64', fs: 'CLASSIC CHROME', dr: 'DR200 (lowest ISO 250)', hs: '0 / +0.5', col: '+2', wb: 'daylight R+2 B-5', grain: 'weak, small', sharp: '+1', cc: 'strong / off', best: 'Strong sun; first choice on snow', dial: '0 (+2/3 on snow)' },
      { id: 'C3', name: 'APPALACHIAN NEGATIVE', fs: 'NOSTALGIC Neg.', dr: 'DR400 (lowest ISO 500)', hs: '-1.5 / 0', col: '+4', wb: '5200K R+2 B-2', grain: 'weak, large', sharp: '+2', cc: 'strong / weak', best: 'Warm, mixed light, souks', dial: '+2/3' },
      { id: 'C4', name: 'TRI-X 400', fs: 'ACROS+R FILTER', dr: 'DR200 (lowest ISO 250)', hs: '+1 / +4', col: 'none (black and white)', wb: 'daylight R+9 B-9', grain: 'strong, large', sharp: '+1', cc: 'strong / off', best: 'Black and white, any light', dial: '+1/3' },
      { id: 'C5', name: 'PACIFIC BLUES', fs: 'CLASSIC Neg.', dr: 'DR400 (lowest ISO 500)', hs: '-2 / +3', col: '+4', wb: '5800K R+1 B-3', grain: 'strong, large', sharp: '-2', cc: 'strong / weak', best: 'Coast, in sun or cloud', dial: '+2/3 to +1' },
      { id: 'C6', name: 'FLUORESCENT NIGHT', fs: 'NOSTALGIC Neg.', dr: 'DR200 (lowest ISO 250)', hs: '-1 / -1.5', col: '+4', wb: 'fluorescent 2, R-8 B-1', grain: 'strong, small', sharp: '-2', cc: 'strong / weak', best: 'Special effect for lamps at night (green tint)', dial: '-1/3 to -2/3 at night' },
      { id: 'C7', name: 'TMAX P3200', fs: 'ACROS', dr: 'DR400 (lowest ISO 500)', hs: '+1 / +3', col: 'none (black and white)', wb: '5500K R+4 B+7', grain: 'strong, large', sharp: '+2', cc: 'off / off', best: 'Night and dark places in black and white', dial: '0' }
    ];
    var SIMS = {
      'REALA ACE': 'Faithful colour with hard tonality, suitable for various scenes.',
      'CLASSIC CHROME': 'Soft colour and enhanced shadow contrast for a calm look.',
      'NOSTALGIC Neg.': 'Amber tinted highlights and rich shadow tone, for a printed photo look.',
      'ACROS+R FILTER': 'Black and white. The red filter enhances contrast and darkens skies considerably.',
      'CLASSIC Neg.': 'Enhanced colour with hard tonality to increase image depth.',
      'ACROS': 'Black and white with rich detail and sharpness.'
    };
    var ROWS = [
      ['Film simulation', 'fs', function (L) { return (SIMS[L.fs] || '') + ' This is the biggest part of a look.'; }],
      ['Dynamic range', 'dr', function () { return 'Wide dynamic range reduces loss of detail in highlights. DR200 needs ISO 250 or more, DR400 needs ISO 500 or more, so the camera starts higher.'; }],
      ['Highlight / shadow', 'hs', function () { return 'Higher values make highlights and shadows harsher, lower values softer. Positive shadow means darker shadows.'; }],
      ['Color', 'col', function () { return 'Adjusts colour density: higher is stronger colour.'; }],
      ['White balance', 'wb', function () { return 'Matches the colour of the light. The numbers shift it towards red or blue (R, B).'; }],
      ['Grain', 'grain', function () { return 'Adds film grain. Strong is rougher, weak is smoother. Large is coarser, small is finer.'; }],
      ['Sharpness', 'sharp', function () { return 'Sharpens or softens outlines.'; }],
      ['Color Chrome / FX Blue', 'cc', function () { return 'Adds range of tone for saturated colours (reds, yellows, greens) and, for FX Blue, for blues.'; }]
    ];
    W.setLook = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'look');
        var li = opt.look ? Math.max(0, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'].indexOf(opt.look)) : 0, ri = 0, wipe = 55, views = {};
        var T = tasks(sh, [
          { id: 'looks', text: 'Tap three different looks, for example C1, C3 and C4' },
          { id: 'wipe', text: 'Drag the comparison line across the photo' },
          { id: 'row', text: 'Tap a value in the table to read what it does' }
        ], opt.onDone);
        var base = BASE + '../../img/look-c';
        var ph = h('div', { class: 'w-set-photo w-set-wipe' });
        var imgB = h('img', { alt: 'The same church, in the look you compare with.', src: base + '1.jpg', decoding: 'async' });
        var imgA = h('img', { alt: 'The same church, in the chosen look.', src: base + '1.jpg', class: 'on', decoding: 'async' });
        imgA.style.transition = 'none';
        var line = h('div', { class: 'w-set-wline', 'aria-hidden': 'true' });
        var tagA = h('span', { class: 'w-set-wtag a' }), tagB = h('span', { class: 'w-set-wtag b' });
        ph.appendChild(imgB); ph.appendChild(imgA); ph.appendChild(line); ph.appendChild(tagA); ph.appendChild(tagB);
        var lc = chips(sh, LOOKS.map(function (l) { return { label: l.id, title: l.id + ' ' + l.name }; }), li, function (i) { li = i; views[i] = 1; draw(); }, 'Look (Fn1 on the camera)', 'seven');
        var rg = range(sh, { label: 'Compare: chosen look on the left', min: 0, max: 100, value: wipe, onInput: function (v) { wipe = v; seenWipe = 1; draw(); } });
        var seenWipe = 0;
        var tb = h('table', { class: 'w-set-table' });
        var out = h('p', { class: 'w-set-out' }), note = h('p', { class: 'w-set-note' });
        var credit = h('p', { class: 'w-set-cap', text: 'Real camera output, not a drawing: one RAW file (Fujifilm X100VI, raw.pixls.us, CC0 1.0), developed in the camera with your seven looks, then resized.' });
        function draw() {
          var L = LOOKS[li], R = LOOKS[li === 0 ? 3 : 0];
          lc.set(li);
          imgA.src = base + (li + 1) + '.jpg'; imgB.src = base + (LOOKS.indexOf(R) + 1) + '.jpg';
          imgA.style.clipPath = 'inset(0 ' + (100 - wipe) + '% 0 0)';
          line.style.transform = 'translateX(' + wipe + '%)';
          tagA.textContent = L.id; tagB.textContent = R.id;
          rg.out.textContent = L.id + ' | ' + R.id; rg.input.value = wipe;
          tb.textContent = '';
          ROWS.forEach(function (r, i) {
            var b = h('button', { type: 'button', 'aria-pressed': i === ri ? 'true' : 'false', text: r[0] });
            sh.on(b, 'click', function () { ri = i; seenRow = 1; draw(); });
            tb.appendChild(h('tr', null, [h('th', null, [b]), h('td', { text: L[r[1]] })]));
          });
          var hint = ROWS[ri][2](L);
          out.textContent = L.id + ' ' + L.name + ': ' + L.best + '.';
          note.textContent = hint + ' Recipe author\u2019s start for the exposure dial: ' + L.dial + '. Yours is in Pick.';
          sh.say(out.textContent);
          if (Object.keys(views).length >= 3) T.done('looks');
          if (seenWipe) T.done('wipe');
          if (seenRow) T.done('row');
        }
        var seenRow = 0; views[li] = 1;
        sh.box.appendChild(h('div', null, [ph, credit, h('p', { class: 'w-set-lab', text: 'Look' }), lc.el, rg.el, out, tb, note, T.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();

})();
