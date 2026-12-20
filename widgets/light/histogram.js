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


  /* ===== histogram: the hill and the blinking (manual page 03) ===== */
  (function () {
    var BINS = 24;
    function hill(parts) {
      var a = [], i;
      for (i = 0; i < BINS; i++) a.push(0);
      parts.forEach(function (p) { for (i = 0; i < BINS; i++) a[i] += p[2] * Math.exp(-Math.pow((i - p[0]) / p[1], 2)); });
      return a;
    }
    function grey(v) { var n = Math.round(Math.pow(clamp(v, 0, 1), 0.6) * 255); return 'rgb(' + n + ',' + n + ',' + Math.round(n * 0.97) + ')'; }
    var SC = [
      { name: 'White wall', h: hill([[16, 3.2, 1], [6, 2.5, 0.35]]), body: 'wall',
        say: 'A white wall: the hill sits on the right. When it piles up against the right edge, detail is lost and the wall blinks. Fix: minus.' },
      { name: 'Lit face', h: hill([[5, 3, 0.7], [17, 1.8, 0.55]]), body: 'face',
        say: 'A lit face in a dark lane. The face blinks at 0. Go to -1/3, then -2/3, until it stops.' },
      { name: 'The sun', h: hill([[4, 3, 0.8], [23, 0.7, 0.3]]), body: 'sun',
        say: 'The lamp or the sun itself blinks whatever you do. That is fine. Look at what matters.' }
    ];

    W.lightHistogram = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'histogram');
        var si = 1, k = 6;
        var T1 = tasks(sh, [
          { id: 'pile', text: 'Slide the white wall to plus: the hill piles on the right and the wall blinks' },
          { id: 'fix', text: 'Lit face: turn down until the face stops blinking' },
          { id: 'sun', text: 'Check the sun: it blinks and that is fine' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 270', class: 'w-light-svg', role: 'img', 'aria-label': 'A small scene above its histogram. The histogram goes from black on the left to white on the right.' });
        /* scene */
        var base = sv('rect', { x: 0, y: 0, width: 350, height: 130, rx: 8, fill: '#444' });
        svg.appendChild(base);
        var lane = sv('rect', { x: 0, y: 60, width: 350, height: 70, rx: 0, fill: '#222' });
        svg.appendChild(lane);
        var face = sv('circle', { cx: 175, cy: 76, r: 30, fill: '#999' });
        var body = sv('rect', { x: 145, y: 104, width: 60, height: 26, rx: 12, fill: '#222' });
        var sun = sv('circle', { cx: 175, cy: 56, r: 24, fill: '#fff' });
        svg.appendChild(face); svg.appendChild(body); svg.appendChild(sun);
        var blink = sv('g', { class: 'w-light-blinkg' }, [sv('circle', { cx: 175, cy: 76, r: 30 })]);
        svg.appendChild(blink);
        var wallBlink = sv('rect', { class: 'w-light-blinkbox', x: 0, y: 0, width: 350, height: 130, rx: 8 });
        svg.appendChild(wallBlink);
        /* histogram */
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 142, width: 350, height: 100, rx: 8 }));
        var bw = 350 / BINS, bars = [];
        for (var i = 0; i < BINS; i++) {
          var b = sv('rect', { class: 'w-light-bar', x: i * bw + 1, y: 148, width: bw - 2, height: 88, rx: 1 });
          b.style.transformOrigin = '0 236px';
          svg.appendChild(b); bars.push(b);
        }
        svg.appendChild(sv('text', { class: 'w-light-t', x: 6, y: 262, text: 'black' }));
        svg.appendChild(sv('text', { class: 'w-light-t', x: 344, y: 262, 'text-anchor': 'end', text: 'white' }));

        var sc = chips(sh, SC.map(function (s) { return { label: s.name }; }), si, function (i) { si = i; draw(); }, 'Scene', 'three');
        var rg = range(sh, { label: 'Exposure dial', min: 0, max: 12, value: 6, onInput: function (v) { k = v; draw(); } });
        var LAB = ['-2', '-1 2/3', '-1 1/3', '-1', '-2/3', '-1/3', '0', '+1/3', '+2/3', '+1', '+1 1/3', '+1 2/3', '+2'];
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });

        function draw() {
          var s = SC[si], click = k - 6;
          sc.set(si); rg.out.textContent = LAB[k];
          rg.input.setAttribute('aria-valuetext', LAB[k] + ' stops');
          var shift = click, vis = [], pile = 0;
          for (var i = 0; i < BINS; i++) vis.push(0);
          for (i = 0; i < BINS; i++) {
            var j = i + shift;
            if (j >= BINS) pile += s.h[i]; else if (j >= 0) vis[j] += s.h[i]; else vis[0] += s.h[i];
          }
          vis[BINS - 1] += pile;
          var mx = 1.1;
          bars.forEach(function (b, n) {
            var v = Math.min(1, vis[n] / mx);
            b.style.transform = 'scaleY(' + Math.max(0.01, v).toFixed(3) + ')';
            motion(b, 'transform .25s cubic-bezier(.22,1,.36,1)');
            b.setAttribute('class', 'w-light-bar' + (n >= BINS - 2 && vis[n] > 0.5 ? ' hot' : ''));
          });
          var gain = Math.pow(1.22, click);
          base.setAttribute('fill', s.body === 'wall' ? grey(0.78 * gain) : grey(0.28 * gain));
          lane.setAttribute('fill', s.body === 'wall' ? 'none' : grey(0.1 * gain));
          face.setAttribute('fill', grey(0.5 * gain));
          face.setAttribute('opacity', s.body === 'face' ? 1 : 0);
          body.setAttribute('opacity', s.body === 'face' ? 1 : 0);
          sun.setAttribute('opacity', s.body === 'sun' ? 1 : 0);
          /* simple and honest rules: wall blinks from +1; face blinks above -2/3; sun always */
          var blinkWall = s.body === 'wall' && click >= 3;
          var blinkFace = s.body === 'face' && click > -2;
          var blinkSun = s.body === 'sun';
          wallBlink.setAttribute('class', 'w-light-blinkbox' + (blinkWall ? ' on' : ''));
          blink.setAttribute('class', 'w-light-blinkg' + (blinkFace || blinkSun ? ' on' : ''));
          blink.firstChild.setAttribute('cx', 175); blink.firstChild.setAttribute('cy', s.body === 'sun' ? 56 : 76);
          blink.firstChild.setAttribute('r', s.body === 'sun' ? 24 : 30);
          if (s.body === 'wall') out.textContent = blinkWall ? 'The wall blinks and the hill is pressed against the right edge. One click back.' : click === 0 ? 'The hill sits on the right: a bright wall, nothing lost yet.' : 'No blinking, no pile-up. Texture kept.';
          if (s.body === 'face') out.textContent = blinkFace ? 'The face blinks. Turn the dial down one click at a time.' : 'The face has stopped blinking. The lane stays dark, and that is fine.';
          if (s.body === 'sun') out.textContent = 'The sun blinks at any setting. Leave it alone.';
          out2.textContent = s.say;
          sh.say('Dial ' + LAB[k] + '. ' + out.textContent);
          if (s.body === 'wall' && blinkWall) T1.done('pile');
          if (s.body === 'face' && !blinkFace) T1.done('fix');
          if (s.body === 'sun') T1.done('sun');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, h('p', { class: 'w-light-lab', text: 'Scene' }), sc.el, rg.el, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
