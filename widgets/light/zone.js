/* X100VI Pocket: light and focus widgets.
   Plain JS, no build step, no inline styles, CSP-safe (style-src 'self').
   Each widget: window.PocketWidgets.<name>.mount(element, options) -> { destroy() }.
   Motion uses transform and opacity only and stops under prefers-reduced-motion.
   Numbers come from FACTS.md sections 4, 10, 11, 12 and the manual pages 03, 04, 05, 12. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function still() { return mq.matches; }

  /* load light.css from the folder this script came from, once */
  (function () {
    var cs = document.currentScript || document.querySelector('script[src*="widgets/light/"]'), src = cs && cs.src;
    if (!src || document.querySelector('link[data-wlight]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = src.replace(/[^\/]*$/, 'light.css'); l.setAttribute('data-wlight', '1');
    document.head.appendChild(l);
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

  /* one widget shell: cleanup list, live status, root */
  function shell(root, name) {
    root.textContent = '';
    var box = h('div', { class: 'w-light w-light-' + name });
    root.appendChild(box);
    var offs = [], timers = [];
    var status = h('p', { class: 'w-light-sr', role: 'status', 'aria-live': 'polite' });
    box.appendChild(status);
    return {
      box: box,
      say: function (t) { status.textContent = t; },
      on: function (t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); },
      later: function (fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; },
      destroy: function () { offs.forEach(function (f) { f(); }); timers.forEach(clearTimeout); offs = []; timers = []; if (box.parentNode) box.parentNode.removeChild(box); }
    };
  }

  /* a row of buttons, one pressed: returns {set(i), el, btns} */
  function chips(sh, items, cur, onPick, label, cls) {
    var wrap = h('div', { class: 'w-light-chips ' + (cls || ''), role: 'group', 'aria-label': label });
    var btns = items.map(function (it, i) {
      var b = h('button', { type: 'button', 'aria-pressed': i === cur ? 'true' : 'false', text: it.label });
      if (it.title) b.setAttribute('aria-label', it.title);
      sh.on(b, 'click', function () { if (!b.disabled) { onPick(i); } });
      wrap.appendChild(b);
      return b;
    });
    return {
      el: wrap, btns: btns,
      set: function (i) { btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); }); },
      disable: function (i, off) { btns[i].disabled = !!off; btns[i].setAttribute('aria-disabled', off ? 'true' : 'false'); }
    };
  }

  /* "Try this" list: ticks appear as the reader does each thing; onDone fires once */
  function tasks(sh, items, onDone) {
    var ul = h('ul', { class: 'w-light-tasks', 'aria-label': 'Try this' });
    var map = {}, count = 0, fired = false;
    items.forEach(function (it) {
      var tick = h('span', { class: 'w-light-tick', 'aria-hidden': 'true' });
      var li = h('li', null, [tick, h('span', { text: it.text }), h('span', { class: 'w-light-sr', text: ' (not done yet)' })]);
      map[it.id] = li; ul.appendChild(li);
    });
    var wrap = h('div', { class: 'w-light-try' }, [h('p', { class: 'w-light-lab', text: 'Try this' }), ul]);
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
          wrap.appendChild(h('p', { class: 'w-light-win', text: 'All done. You have seen it work.' }));
          sh.say('All done.');
          if (typeof onDone === 'function') { try { onDone({ correct: true }); } catch (e) { /* the host must not break the widget */ } }
        }
      }
    };
  }

  function range(sh, o) {
    var id = 'wlr' + Math.random().toString(36).slice(2, 8);
    var lab = h('label', { class: 'w-light-lab', for: id, text: o.label });
    var inp = h('input', { type: 'range', id: id, min: o.min, max: o.max, step: o.step || 1, value: o.value });
    var out = h('output', { class: 'w-light-val', for: id });
    sh.on(inp, 'input', function () { o.onInput(+inp.value); });
    return { el: h('div', { class: 'w-light-range' }, [h('div', { class: 'w-light-rhead' }, [lab, out]), inp]), input: inp, out: out };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }


  /* ===== zone: the sharp zone by aperture and focus distance (FACTS 10) ===== */
  (function () {
    var AP = ['f/2', 'f/2.8', 'f/4', 'f/5.6', 'f/8', 'f/11'];
    var HYP = [13.9, 10.0, 7.0, 5.0, 3.5, 2.6];
    var D = [1.5, 2, 3, 5];
    var INF = Infinity;
    /* [near, far] for focus at 1.5, 2, 3, 5 m. Straight from the FACTS 10 table. */
    var T = [
      [[1.4, 1.7], [1.8, 2.3], [2.5, 3.8], [3.7, 7.8]],
      [[1.3, 1.8], [1.7, 2.5], [2.3, 4.3], [3.3, 10.0]],
      [[1.2, 1.9], [1.6, 2.8], [2.1, 5.2], [2.9, 17.5]],
      [[1.2, 2.1], [1.4, 3.3], [1.9, 7.5], [2.5, INF]],
      [[1.1, 2.6], [1.3, 4.6], [1.6, 20.7], [2.1, INF]],
      [[0.9, 3.6], [1.1, 9.1], [1.4, INF], [1.7, INF]]
    ];
    /* the two hyperfocal rows that FACTS or the manual page 12 give with a near limit */
    var HYPZONE = { 3: [2.5, INF], 4: [1.8, INF] };
    var TICKS = [0, 1, 2, 3, 5, 10, 20];
    var FRAC = [0, 0.08, 0.17, 0.27, 0.42, 0.64, 0.86];
    var X0 = 44, X1 = 334;
    function pos(d) {
      if (d === INF) return X1;
      if (d >= 20) return X0 + (X1 - X0) * (0.86 + 0.14 * Math.min(1, (d - 20) / 20));
      for (var i = 1; i < TICKS.length; i++) if (d <= TICKS[i]) return X0 + (X1 - X0) * (FRAC[i - 1] + (FRAC[i] - FRAC[i - 1]) * (d - TICKS[i - 1]) / (TICKS[i] - TICKS[i - 1]));
      return X1;
    }
    function m(d) { return d === INF ? 'infinity' : (Math.round(d * 10) / 10 + '').replace(/\.0$/, '') + ' m'; }

    /* new look: the street from the side. Doors stand at 1 to 20 m; the solid part is sharp. Only distances of the table can be chosen. */
    function streetZone(root, opt) {
      var sh = shell(root, 'zone'), WD = 390, GY = 176, DOOR = [[1, 40, 132, 46], [2, 101, 114, 42], [3, 156, 100, 38], [5, 222, 82, 32], [10, 296, 62, 24], [20, 352, 46, 18]];
      var ai = opt.aperture != null ? Math.max(0, AP.indexOf(opt.aperture)) : 4, di = Math.max(0, D.indexOf(opt.distance == null ? 3 : opt.distance));
      function px(d) {
        if (d > 20) return WD;
        if (d <= 1) return DOOR[0][1] * d;
        for (var i = 1; i < DOOR.length; i++) if (d <= DOOR[i][0]) return DOOR[i - 1][1] + (DOOR[i][1] - DOOR[i - 1][1]) * (d - DOOR[i - 1][0]) / (DOOR[i][0] - DOOR[i - 1][0]);
      }
      function door(o) { var x = o[1] - o[3] / 2, r = o[3] / 2; return 'M' + x + ' ' + GY + ' V' + (GY - o[2] + r) + ' a' + r + ' ' + r + ' 0 0 1 ' + o[3] + ' 0 V' + GY + ' Z'; }
      function leaf(o) { var x = o[1], k = o[3] / 9, y = GY - o[2] * 0.42; return 'M' + x + ' ' + (GY - o[2]) + ' V' + GY + ' M' + (x - k) + ' ' + y + ' v' + k + ' M' + (x + k) + ' ' + y + ' v' + k; } /* the join and the two handles: you see them only on a sharp door */
      var T1 = tasks(sh, [{ id: 'habit', text: 'Set f/8 and 3 m: the 3 m habit' }, { id: 'dark', text: 'Switch to f/2 at 3 m: watch the sharp part shrink' }, { id: 'crowd', text: 'Set f/8 at 1.5 m for a tight crowd' }], opt.onDone);
      var cid = 'wlz' + Math.random().toString(36).slice(2, 8), cut = sv('rect', { x: 0, y: 0, width: 1, height: GY }), band = sv('rect', { class: 'w-zone-sharp', x: 0, y: 0, width: 1, height: GY });
      var focus = sv('g', { class: 'w-zone-focus' }, [sv('line', { x1: 0, y1: 0, x2: 0, y2: GY }), sv('rect', { x: -11, y: GY - 11, width: 22, height: 22 })]);
      var svg = sv('svg', { viewBox: '0 0 ' + WD + ' 218', class: 'w-light-svg w-zone', role: 'img', 'aria-label': 'A street seen from the side, with doors from 1 to 20 metres away. The solid part is sharp.' }, [
        sv('defs', null, sv('clipPath', { id: cid }, cut)),
        sv('g', { class: 'w-zone-soft' }, DOOR.map(function (o) { return sv('g', null, [-4.5, -3, -1.5, 0, 1.5, 3, 4.5].map(function (e) { return sv('path', { d: door([o[0], o[1], o[2] + e, o[3] + 2 * e]) }); })); })), band, /* soft edge: seven pale layers */
        sv('g', { class: 'w-zone-in', 'clip-path': 'url(#' + cid + ')' }, DOOR.map(function (o) { return sv('g', null, [sv('path', { d: door(o) }), sv('path', { class: 'w-zone-leaf', d: leaf(o), 'stroke-width': Math.max(1, o[3] / 18) })]); })),
        sv('line', { class: 'w-zone-ground', x1: 0, y1: GY, x2: WD, y2: GY }), focus].concat(DOOR.map(function (o) { return sv('text', { class: 'w-light-t', x: o[1], y: 210, 'text-anchor': 'middle', text: o[0] === 20 ? '20 m' : o[0] }); })));
      var out = h('p', { class: 'w-zone-out' }), note = h('p', { class: 'w-light-note' });
      var dc = chips(sh, D.map(function (d) { return { label: m(d) }; }), di, function (i) { di = i; draw(); }, 'Focus distance', 'four');
      var ac = chips(sh, AP.map(function (a) { return { label: a }; }), ai, function (i) { ai = i; draw(); }, 'Aperture', 'six');
      function drag(e) {
        var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * WD, best = 0;
        D.forEach(function (d, i) { if (Math.abs(px(d) - x) < Math.abs(px(D[best]) - x)) best = i; });
        if (best !== di) { di = best; draw(); }
      }
      var from = null, on = false; /* a thumb must go sideways first: a scroll, or the phone's own swipe back from the edge, changes nothing */
      sh.on(svg, 'pointerdown', function (e) { from = e.isPrimary && (e.pointerType === 'mouse' || e.clientX > 24) ? e.clientX : null; on = false; });
      sh.on(svg, 'pointermove', function (e) { if (from === null || !e.isPrimary) return; on = on || Math.abs(e.clientX - from) > 8; if (on) drag(e); });
      sh.on(svg, 'pointerup', function (e) { if (from !== null && !on) drag(e); from = null; });
      sh.on(svg, 'pointercancel', function () { from = null; });
      sh.on(svg, 'pointerleave', function () { from = null; });
      function draw() {
        var z = T[ai][di], a = px(z[0]), b = px(z[1]), habit = ai === 4 && di === 2;
        [cut, band].forEach(function (r) { r.setAttribute('x', a); r.setAttribute('width', b - a); });
        focus.setAttribute('transform', 'translate(' + px(D[di]) + ' 0)'); dc.set(di); ac.set(ai);
        out.textContent = habit ? 'About 1.6 m to 18 m or more' : m(z[0]) + (z[1] === INF ? ' to as far as you see' : ' to ' + m(z[1]));
        note.textContent = 'At ' + m(D[di]) + ' the photo is about ' + Math.round(1.02 * D[di] * 10) / 10 + ' m wide and ' + Math.round(0.68 * D[di] * 10) / 10 + ' m high.';
        sh.say(AP[ai] + ', focus at ' + m(D[di]) + '. Sharp: ' + out.textContent + '.');
        if (habit) T1.done('habit');
        if (ai === 0 && di === 2) T1.done('dark');
        if (ai === 4 && di === 0) T1.done('crowd');
      }
      sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, out, dc.el, ac.el, T1.el, note]));
      draw();
      return { destroy: sh.destroy };
    }

    W.lightZone = {
      mount: function (root, opt) {
        opt = opt || {};
        if (document.documentElement.getAttribute('data-look') === 'v2' && (opt.distance == null || D.indexOf(opt.distance) >= 0)) return streetZone(root, opt);
        var sh = shell(root, 'zone');
        var ai = opt.aperture != null ? Math.max(0, AP.indexOf(opt.aperture)) : 4;
        var di = opt.distance === 3.5 ? 'hyp' : (D.indexOf(opt.distance) >= 0 ? D.indexOf(opt.distance) : 2);
        var seen = {}, v2 = document.documentElement.getAttribute('data-look') === 'v2';
        var T1 = tasks(sh, [
          { id: 'habit', text: 'Set f/8 and 3 m: the 3 m habit' },
          { id: 'dark', text: 'Switch to f/2 at 3 m: watch the ' + (v2 ? '' : 'blue ') + 'bar shrink' },
          { id: 'crowd', text: 'Set f/8 at 1.5 m for a tight crowd' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 244', class: 'w-light-svg', role: 'img', 'aria-label': 'Top view of a street. The camera is on the left. A ' + (v2 ? '' : 'blue ') + 'bar shows which distances are sharp.' });
        /* ground and field of view */
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 70, width: 350, height: 116, rx: 10 }));
        svg.appendChild(sv('path', { class: 'w-light-fov', d: 'M26 125 L340 78 L340 172 Z' }));
        /* sharp zone: rect scaled and moved by transform only */
        var band = sv('rect', { class: 'w-light-band', x: 0, y: 70, width: 1, height: v2 ? 86 : 110 });
        band.style.transformOrigin = '0 0';
        svg.appendChild(band);
        var line = sv('line', { class: 'w-light-wline', x1: 0, y1: 62, x2: 0, y2: v2 ? 160 : 188 });
        svg.appendChild(line);
        /* camera */
        svg.appendChild(sv('g', { class: 'w-light-cam', transform: 'translate(8 112)' }, [
          sv('rect', { x: 0, y: 0, width: 24, height: 26, rx: 5 }), sv('circle', { cx: 24, cy: 13, r: 6 })]));
        /* ticks */
        [1, 2, 3, 5, 10, 20].forEach(function (d) {
          var x = pos(d);
          svg.appendChild(sv('line', { class: 'w-light-tk', x1: x, y1: 190, x2: x, y2: 196 }));
          svg.appendChild(sv('text', { class: 'w-light-t', x: x, y: 214, 'text-anchor': 'middle', text: d }));
        });
        svg.appendChild(sv('text', { class: 'w-light-t', x: X1 + 6, y: 214, 'text-anchor': 'end', text: 'far' }));
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 8, y: 238, text: 'Distance from you, in metres' }));
        /* people at 1.5, 3, 6 and 12 m */
        var folks = [1.5, 3, 6, 12].map(function (d) {
          var x = pos(d), y = d === 1.5 || d === 6 ? 98 : 116;
          var g = sv('g', { class: 'w-light-man', transform: 'translate(' + x + ' ' + y + ')' }, [
            v2 ? sv('path', { 'fill-rule': 'evenodd', d: 'M-11 9 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z M-6 9 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z' }) : sv('circle', { cx: 0, cy: 0, r: 8 }),
            v2 ? null : sv('rect', { x: -7, y: 9, width: 14, height: 18, rx: 6 })].filter(Boolean));
          svg.appendChild(g);
          var lab = sv('text', { class: 'w-light-t w-light-tag', x: x, y: v2 || d === 1.5 || d === 6 ? (v2 ? 178 : 180) : 162, 'text-anchor': 'middle', text: '' });
          svg.appendChild(lab);
          return { d: d, g: g, lab: lab };
        });
        svg.appendChild(sv('text', { class: 'w-light-t', x: 12, y: 36, text: 'Seen from above' }));
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 12, y: 56, text: v2 ? 'Line: focus. Bar: sharp.' : 'White line: focus. Blue bar: sharp.' }));

        var apc = chips(sh, AP.map(function (a) { return { label: a }; }), ai, function (i) { ai = i; draw(); }, 'Aperture', 'six');
        var dcItems = D.map(function (d) { return { label: m(d) }; }).concat([{ label: 'Hyperfocal', title: 'Hyperfocal distance' }]);
        var dc = chips(sh, dcItems, di === 'hyp' ? 4 : di, function (i) { di = i === 4 ? 'hyp' : i; draw(); }, 'Focus distance', 'five');
        var habit = h('button', { type: 'button', class: 'w-light-btn', text: 'The 3 m habit: f/8, 3 m', onclick: function () { ai = 4; di = 2; draw(); } });
        var out = h('p', { class: 'w-light-out' });
        var out2 = h('p', { class: 'w-light-note' });

        function cur() {
          if (di === 'hyp') {
            var z = HYPZONE[ai];
            return { f: HYP[ai], z: z || null, hyp: true };
          }
          return { f: D[di], z: T[ai][di], hyp: false };
        }
        function draw() {
          var c = cur();
          apc.set(ai); dc.set(di === 'hyp' ? 4 : di);
          var near, far;
          if (c.z) { near = c.z[0]; far = c.z[1]; }
          band.style.opacity = c.z ? 0.5 : 0;
          if (c.z) {
            var xa = pos(near), xb = pos(far);
            band.style.transform = 'translateX(' + xa + 'px) scaleX(' + Math.max(1, xb - xa) + ')';
          }
          motion(band, 'transform .35s cubic-bezier(.22,1,.36,1), opacity .2s');
          var lx = pos(c.f);
          line.style.transform = 'translateX(' + lx + 'px)';
          motion(line, 'transform .35s cubic-bezier(.22,1,.36,1)');
          folks.forEach(function (p) {
            var inside = c.z ? (p.d >= near && p.d <= far) : null;
            p.g.setAttribute('class', 'w-light-man ' + (inside === null ? '' : inside ? 'in' : 'out'));
            p.lab.textContent = inside === null ? '' : inside ? 'sharp' : v2 ? '' : 'soft';
          });
          dc.disable(4, false);
          if (c.hyp && !c.z) {
            out.textContent = AP[ai] + ': the hyperfocal distance is ' + m(HYP[ai]) + '. The checked near limit is only listed for f/8 and f/5.6.';
          } else if (!c.hyp && ai === 4 && di === 2) {
            out.textContent = 'f/8 focused at 3 m: sharp from about 1.6 m to 18 m or more.';
          } else {
            out.textContent = AP[ai] + ' focused at ' + m(c.f) + ': sharp from ' + m(near) + ' to ' + (far === INF ? 'far away (infinity)' : m(far)) + '.' + (c.hyp ? ' This is the hyperfocal distance.' : '');
          }
          var w = Math.round(1.02 * c.f * 10) / 10, hh = Math.round(0.68 * c.f * 10) / 10;
          out2.textContent = 'At ' + m(c.f) + ' the photo covers about ' + w + ' m by ' + hh + ' m (as wide as you are far).';
          sh.say(out.textContent);
          if (!c.hyp && ai === 4 && di === 2) T1.done('habit');
          if (!c.hyp && ai === 0 && di === 2) seen.dark = 1;
          if (seen.dark && !c.hyp && ai === 0 && di === 2) T1.done('dark');
          if (!c.hyp && ai === 4 && di === 0) T1.done('crowd');
        }
        var wrap = h('div', { class: 'w-light-card' }, [
          svg,
          h('p', { class: 'w-light-lab', text: 'Aperture (ring on the lens)' }), apc.el,
          h('p', { class: 'w-light-lab', text: 'Focus distance (press AEL/AFL on something this far)' }), dc.el,
          habit, out, out2, T1.el]);
        sh.box.appendChild(wrap);
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
