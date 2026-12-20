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


  /* ===== iso: the three ISO modes as the light falls (FACTS 4, manual page 05) ===== */
  (function () {
    var MODES = ['AUTO1', 'AUTO2', 'AUTO3'];
    var SLOW = { AUTO1: '1/250', AUTO2: '1/125', AUTO3: '1/500' };
    var START = { AUTO3: 2, AUTO1: 3, AUTO2: 4 }; /* the step at which the shutter reaches its slowest aim; each mode is one stop apart */
    var LEVELS = ['Full sun', 'Bright shade', 'Shaded street', 'Dim street', 'Dark alley', 'Dark room', 'Very dark', 'Night, one lamp', 'Darkest'];
    var CLIMB = 4; /* steps the ISO needs to go from its lowest to 12800, a drawing */

    W.lightIso = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'iso');
        var mi = opt.mode ? Math.max(0, MODES.indexOf(opt.mode)) : 0, lv = 0;
        var seen = {};
        var T1 = tasks(sh, [
          { id: 'fall', text: 'Slide the light down: the shutter slows first, then ISO climbs' },
          { id: 'top', text: 'Go to the darkest step: ISO is at 12800, then the shutter slows past its aim' },
          { id: 'modes', text: 'Switch between AUTO2 and AUTO3 at the same light' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 150', class: 'w-light-svg', role: 'img', 'aria-label': 'Two bars: how slow the shutter is and how high the ISO is. Two small pictures show grain and blur.' });
        svg.appendChild(sv('text', { class: 'w-light-t', x: 0, y: 16, text: 'Shutter (longer is slower)' }));
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 24, width: 200, height: 18, rx: 9 }));
        var sb = sv('rect', { class: 'w-light-sbar', x: 0, y: 24, width: 200, height: 18, rx: 9 });
        sb.style.transformOrigin = '0 0';
        svg.appendChild(sb);
        svg.appendChild(sv('text', { class: 'w-light-t', x: 0, y: 72, text: 'ISO (longer is higher)' }));
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 80, width: 200, height: 18, rx: 9 }));
        var ib = sv('rect', { class: 'w-light-ibar', x: 0, y: 80, width: 200, height: 18, rx: 9 });
        ib.style.transformOrigin = '0 0';
        svg.appendChild(ib);
        /* two small pictures */
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 214, y: 6, width: 62, height: 90, rx: 6 }));
        var dots = sv('g', { class: 'w-light-dots' });
        for (var d = 0; d < 28; d++) dots.appendChild(sv('rect', { x: 218 + (d * 17) % 54, y: 10 + (d * 29) % 80, width: 4, height: 4 }));
        svg.appendChild(dots);
        svg.appendChild(sv('text', { class: 'w-light-t', x: 245, y: 118, 'text-anchor': 'middle', text: 'grain' }));
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 284, y: 6, width: 62, height: 90, rx: 6 }));
        var gh = [];
        for (d = 0; d < 4; d++) {
          var gg = sv('g', { class: 'w-light-ghost', transform: 'translate(315 62)' });
          var inn = sv('g', null, [sv('circle', { class: 'w-light-fig', cx: 0, cy: -24, r: 7 }), sv('rect', { class: 'w-light-fig', x: -7, y: -16, width: 14, height: 36, rx: 6 })]);
          gg.appendChild(inn); gg.style.opacity = d === 3 ? 1 : 0.35 - d * 0.07; svg.appendChild(gg); gh.push(inn);
        }
        svg.appendChild(sv('text', { class: 'w-light-t', x: 315, y: 118, 'text-anchor': 'middle', text: 'blur' }));
        var modeLine = sv('text', { class: 'w-light-t mute', x: 0, y: 142, text: '' });
        svg.appendChild(modeLine);

        var mc = chips(sh, MODES.map(function (m) { return { label: m }; }), mi, function (i) { mi = i; draw(); }, 'ISO mode (press the rear dial)', 'three');
        var rg = range(sh, { label: 'How much light there is', min: 0, max: LEVELS.length - 1, value: lv, onInput: function (v) { lv = v; draw(); } });
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });

        function draw() {
          var m = MODES[mi], slow = START[m];
          mc.set(mi);
          rg.out.textContent = LEVELS[lv];
          rg.input.setAttribute('aria-valuetext', LEVELS[lv]);
          var shutter = lv < slow ? (lv / slow) * 0.55 : 0.55; /* 0 fast, 0.55 at its slowest aim */
          var isoF = lv <= slow ? 0 : Math.min(1, (lv - slow) / CLIMB);
          var past = lv > slow + CLIMB ? Math.min(1, (lv - slow - CLIMB) / 2) : 0;
          shutter += past * 0.45;
          sb.style.transform = 'scaleX(' + Math.max(0.03, shutter).toFixed(3) + ')';
          ib.style.transform = 'scaleX(' + Math.max(0.03, isoF).toFixed(3) + ')';
          motion(sb, 'transform .3s cubic-bezier(.22,1,.36,1)'); motion(ib, 'transform .3s cubic-bezier(.22,1,.36,1)');
          dots.style.opacity = (isoF * 0.9).toFixed(2); motion(dots, 'opacity .3s');
          gh.forEach(function (g, i) { g.style.transform = 'translateX(' + (-(past * 26) * (3 - i) / 3) + 'px)'; motion(g, 'transform .3s cubic-bezier(.22,1,.36,1)'); });
          modeLine.textContent = m + ' aims for ' + SLOW[m] + ' or faster';
          var msg;
          if (lv < slow) msg = 'Bright: the camera keeps the lowest ISO and uses a fast shutter. Clean picture.';
          else if (lv === slow) msg = 'The shutter has slowed to ' + SLOW[m] + ', the slowest ' + m + ' aims for.';
          else if (past === 0 && isoF < 1) msg = 'Darker: the shutter stays at ' + SLOW[m] + ' and ISO climbs. Grain appears.';
          else if (past === 0) msg = 'ISO is at the top, 12800. Next the shutter has to go slower.';
          else msg = 'Past the top: the shutter goes slower than ' + SLOW[m] + '. Moving people blur.';
          out.textContent = msg;
          out2.textContent = 'The three modes differ only in the slowest shutter: AUTO1 1/250, AUTO2 1/125, AUTO3 1/500. Grain is better than blur.';
          sh.say(msg);
          if (lv >= slow + 2) T1.done('fall');
          if (past > 0) T1.done('top');
          if (m !== 'AUTO1') { seen[m] = lv; }
          if (seen.AUTO2 != null && seen.AUTO3 != null && seen.AUTO2 === seen.AUTO3) T1.done('modes');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, h('p', { class: 'w-light-lab', text: 'ISO mode' }), mc.el, rg.el, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
