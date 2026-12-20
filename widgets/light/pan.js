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


  /* ===== pan: follow the rider, shutter dial on 30 (manual page 12) ===== */
  (function () {
    var N = 6;
    W.lightPan = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'pan');
        var k = opt.start != null ? opt.start : 1; /* -4 to 4, 0 = your turn matches the rider */
        var T1 = tasks(sh, [
          { id: 'slow', text: 'Turn too slowly: the rider smears' },
          { id: 'match', text: 'Match the rider: rider sharp, wall flying' },
          { id: 'fast', text: 'Turn too fast: the rider smears the other way' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 200', class: 'w-light-svg', role: 'img', 'aria-label': 'A scooter rider crossing a plain wall. The rider is sharp when your turn matches theirs, and the wall turns into streaks.' });
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 0, y: 0, width: 350, height: 200, rx: 8 }));
        /* wall posts: streaks scale in x when the camera moves */
        var posts = [];
        for (var i = 0; i < 7; i++) {
          var p = sv('rect', { class: 'w-light-post', x: -8 + i * 54, y: 20, width: 12, height: 120, rx: 2 });
          p.style.transformOrigin = (-2 + i * 54) + 'px 80px';
          svg.appendChild(p); posts.push(p);
        }
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 150, width: 350, height: 50 }));
        var ghosts = [];
        for (i = 0; i < N; i++) {
          var g = sv('g', { class: 'w-light-ghost', transform: 'translate(175 150)' });
          var inner = sv('g', null, [
            sv('circle', { class: 'w-light-fig', cx: -26, cy: 22, r: 12 }), sv('circle', { class: 'w-light-fig', cx: 26, cy: 22, r: 12 }),
            sv('rect', { class: 'w-light-fig', x: -26, y: 4, width: 52, height: 12, rx: 5 }), sv('rect', { class: 'w-light-fig', x: 18, y: -20, width: 6, height: 28, rx: 3 }),
            sv('rect', { class: 'w-light-fig', x: -10, y: -28, width: 16, height: 34, rx: 7 }), sv('circle', { class: 'w-light-fig', cx: -2, cy: -38, r: 8 })]);
          g.appendChild(inner); g.style.opacity = i === N - 1 ? 1 : 0.4 - i * 0.05;
          svg.appendChild(g); ghosts.push(inner);
        }
        var rr = range(sh, { label: 'How fast you turn compared with the rider', min: -4, max: 4, value: k, onInput: function (v) { k = v; draw(); } });
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });
        function draw() {
          rr.input.setAttribute('aria-valuetext', k === 0 ? 'matched' : k < 0 ? 'too slow' : 'too fast');
          rr.out.textContent = k === 0 ? 'matched' : (k < 0 ? 'too slow' : 'too fast');
          var mismatch = Math.abs(k) * 22; /* px of rider smear */
          var dir = k < 0 ? -1 : 1;       /* slow: the smear trails behind the rider; fast: it falls the other way */
          ghosts.forEach(function (g, i) {
            g.style.transform = 'translateX(' + (dir * mismatch * (N - 1 - i) / (N - 1)) + 'px)';
            motion(g, 'transform .3s cubic-bezier(.22,1,.36,1)');
          });
          var wallStreak = 1 + (4 - Math.abs(k)) * 1.6; /* the more you match, the more the wall flies */
          posts.forEach(function (p) { p.style.transform = 'scaleX(' + wallStreak.toFixed(2) + ')'; p.style.opacity = (0.95 - (4 - Math.abs(k)) * 0.14).toFixed(2); motion(p, 'transform .3s cubic-bezier(.22,1,.36,1), opacity .3s'); });
          out.textContent = k === 0 ? 'Matched: the rider is sharp and the wall is a blur of streaks. That is the picture.' : k < 0 ? 'Too slow: you fall behind and the rider smears.' : 'Too fast: you run ahead and the rider smears.';
          out2.textContent = 'Shutter dial on 30. Turn your hips, not your hands. One good photo in ten is normal. Pan on a wide road, never in a medina lane. Afterwards: ND off, shutter dial on A.';
          sh.say(out.textContent);
          if (k <= -2) T1.done('slow');
          if (k === 0) T1.done('match');
          if (k >= 2) T1.done('fast');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, rr.el, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
