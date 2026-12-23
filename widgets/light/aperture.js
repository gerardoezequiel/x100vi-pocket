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


  /* ===== aperture: hole size, light, background (manual page 03, FACTS 10) ===== */
  (function () {
    var AP = ['f/2', 'f/2.8', 'f/4', 'f/5.6', 'f/8', 'f/11'];
    var NUM = [2, 2.8, 4, 5.6, 8, 11];
    var LIGHT = ['16 times the light of f/8 (4 stops)', '8 times the light of f/8 (3 stops)', '4 times the light of f/8 (2 stops)', '2 times the light of f/8 (1 stop)', 'its own light: the starting point', 'half the light of f/8 (one stop less)'];
    /* sharp zone with focus at 3 m, FACTS 10 */
    var ZONE = ['2.5 to 3.8 m', '2.3 to 4.3 m', '2.1 to 5.2 m', '1.9 to 7.5 m', '1.6 to 20.7 m', '1.4 m to infinity'];
    var BG = [1, 0.85, 0.7, 0.52, 0.34, 0.24]; /* size of the soft lights behind, a drawing, not a measurement */

    W.lightAperture = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'aperture');
        var ai = opt.aperture != null ? Math.max(0, AP.indexOf(opt.aperture)) : 4;
        var seen = {};
        var T1 = tasks(sh, [
          { id: 'big', text: 'Go to f/2: the hole is big, the zone is thin' },
          { id: 'small', text: 'Go to f/8: the hole is small, the zone is deep' }
        ], opt.onDone);
        var svg = sv('svg', { viewBox: '0 0 350 190', class: 'w-light-svg', role: 'img', 'aria-label': 'On the left, the hole in the lens. On the right, ' + (document.documentElement.getAttribute('data-look') === 'v2' ? 'a clay jar' : 'a person') + ' in front of soft lights.' });
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 0, y: 0, width: 160, height: 190, rx: 8 }));
        svg.appendChild(sv('circle', { class: 'w-light-blade', cx: 80, cy: 95, r: 70 }));
        var hole = sv('circle', { class: 'w-light-hole', cx: 80, cy: 95, r: 70 });
        hole.style.transformOrigin = '80px 95px';
        svg.appendChild(hole);
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 80, y: 182, 'text-anchor': 'middle', text: 'The hole' }));
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 176, y: 0, width: 174, height: 190, rx: 8 }));
        var lights = [[200, 40], [250, 28], [318, 48], [214, 100], [330, 106], [262, 70], [300, 90]].map(function (p, i) {
          var c = sv('circle', { class: 'w-light-bokeh', cx: p[0], cy: p[1], r: 17 });
          c.style.transformOrigin = p[0] + 'px ' + p[1] + 'px';
          svg.appendChild(c); return c;
        });
        svg.appendChild(sv('g', { class: 'w-light-fig', transform: 'translate(263 150)' }, document.documentElement.getAttribute('data-look') === 'v2'
          ? [sv('path', { d: 'M-8 17 C-22 4 -18 -18 -7 -24 L-10 -31 H10 L7 -24 C18 -18 22 4 8 17 Z' })]
          : [sv('circle', { cx: 0, cy: -34, r: 9 }), sv('rect', { x: -10, y: -23, width: 20, height: 40, rx: 8 })]));
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 263, y: 182, 'text-anchor': 'middle', text: 'The background' }));

        var apc = chips(sh, AP.map(function (a) { return { label: a }; }), ai, function (i) { ai = i; draw(); }, 'Aperture', 'six');
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });
        function draw() {
          apc.set(ai);
          hole.style.transform = 'scale(' + (2 / NUM[ai]).toFixed(3) + ')';
          motion(hole, 'transform .3s cubic-bezier(.22,1,.36,1)');
          lights.forEach(function (c) { c.style.transform = 'scale(' + BG[ai] + ')'; c.style.opacity = 0.35 + 0.65 * BG[ai]; motion(c, 'transform .3s cubic-bezier(.22,1,.36,1), opacity .3s'); });
          out.textContent = ai === 4 ? 'f/8 is the starting point for the light count.' : AP[ai] + ' lets in ' + LIGHT[ai] + '.';
          out2.textContent = 'Focused at 3 m, the sharp zone is ' + ZONE[ai] + '. ' + (ai <= 1 ? 'Big hole: soft background, easy to miss focus.' : ai >= 4 ? 'Small hole: much more of the street is sharp.' : 'In between.');
          sh.say(out.textContent);
          if (ai === 0) T1.done('big');
          if (ai === 4) T1.done('small');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, h('p', { class: 'w-light-lab', text: 'Aperture (ring on the lens)' }), apc.el, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
