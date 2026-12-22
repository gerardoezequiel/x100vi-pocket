/* Altair: choose the frame. PocketWidgets.iphoneMoment.mount(el, options) -> { destroy() }.
   options.mode: "burst" (keep the one frame from a burst) or "live" (pick a new key photo in a Live Photo).
   options.keepLabel: the button's words, as Apple writes them (from the lesson).
   Eight drawn frames of someone crossing an arch, shown as a round mark; in one of them the arch frames it.
   CSP-safe, no inline styles, no motion beyond a 160 ms opacity change. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  function fill(e, a, kids) {
    var k, v;
    if (a) for (k in a) {
      v = a[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function h(t, a, k) { return fill(document.createElement(t), a, k); }
  function s(t, a, k) { return fill(document.createElementNS(NS, t), a, k); }

  var VW = 300, VH = 225, N = 8, GOOD = 4; /* frame 5 of 8 */
  var X = [14, 46, 78, 110, 150, 190, 226, 262]; /* where the person is in each frame */

  function frame(i) {
    var x = X[i], g = s('svg', { viewBox: '0 0 ' + VW + ' ' + VH, 'aria-hidden': 'true' });
    g.appendChild(s('rect', { width: VW, height: VH, fill: '#D9A86C' }));
    g.appendChild(s('rect', { width: VW, height: 22, fill: '#BFD3DE' }));
    g.appendChild(s('path', { d: 'M108 196 V104 C108 64 128 48 150 48 C172 48 192 64 192 104 V196 Z', fill: '#2B211A' }));
    g.appendChild(s('path', { d: 'M100 196 V104 C100 58 124 40 150 40 C176 40 200 58 200 104 V196', fill: 'none', stroke: '#B88648', 'stroke-width': 6 }));
    g.appendChild(s('rect', { y: 196, width: VW, height: 29, fill: '#C89A62' }));
    g.appendChild(s('path', { d: 'M0 214 H300', stroke: '#B48650', 'stroke-width': 2 }));
    var p = s('g', { transform: 'translate(' + x + ' 204)' }, [
      s('ellipse', { rx: 16, ry: 3.5, fill: '#A67C46' }),
      s('circle', { cy: -42, r: 19, fill: '#F1ECE2', stroke: '#2B211A', 'stroke-width': 3 })
    ]);
    g.appendChild(p);
    return g;
  }

  W.iphoneMoment = {
    mount: function (root, opt) {
      opt = opt || {};
      var live = opt.mode === 'live';
      var keep = opt.keepLabel || (live ? 'Make Key Photo' : 'Keep this one');
      root.textContent = '';
      var offs = [];
      function on(t, ev, fn) { t.addEventListener(ev, fn); offs.push(function () { t.removeEventListener(ev, fn); }); }
      var box = h('div', { class: 'w-iphone w-iphone-moment' });
      var big = h('div', { role: 'img', 'aria-label': 'The chosen frame' });
      var strip = h('div', { class: 'w-iphone-strip', role: 'group', 'aria-label': live ? 'The frames inside the Live Photo' : 'The frames of the burst' });
      var say = h('p', { class: 'w-iphone-say', role: 'status', 'aria-live': 'polite' });
      var start = live ? 1 : 0, cur = start, kept = -1, fired = false;
      var btns = [];
      function show(i) {
        cur = i;
        big.textContent = '';
        var f = frame(i); f.setAttribute('class', 'w-iphone-svg'); big.appendChild(f);
        btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      }
      for (var i = 0; i < N; i++) (function (i) {
        var b = h('button', { type: 'button', 'aria-label': 'Frame ' + (i + 1) + ' of ' + N, 'aria-pressed': 'false' });
        b.appendChild(frame(i));
        on(b, 'click', function () { show(i); say.textContent = ''; });
        btns.push(b); strip.appendChild(b);
      })(i);
      var keepBtn = h('button', { type: 'button', class: 'w-iphone-keep', text: keep });
      on(keepBtn, 'click', function () {
        kept = cur;
        btns.forEach(function (b, j) { b.classList.toggle('good', j === kept && kept === GOOD); });
        if (cur === GOOD) {
          say.textContent = 'Framed by the arch.';
          if (!fired && typeof opt.onDone === 'function') { fired = true; try { opt.onDone({ correct: true }); } catch (e) { /* host */ } }
        } else say.textContent = cur < GOOD ? 'Too early: the person has not reached the arch.' : 'Too late: the person is leaving the arch.';
      });
      box.appendChild(big);
      box.appendChild(strip);
      box.appendChild(h('div', { class: 'w-iphone-row' }, keepBtn));
      box.appendChild(say);
      root.appendChild(box);
      show(start);
      return { destroy: function () { offs.forEach(function (f) { f(); }); offs = []; if (box.parentNode) box.parentNode.removeChild(box); } };
    }
  };
})();
