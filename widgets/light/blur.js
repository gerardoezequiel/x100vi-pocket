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


  /* ===== blur: movement during one photo (FACTS 11) ===== */
  (function () {
    var S = [
      ['1/15', 93.3, 53.3], ['1/30', 46.7, 26.7], ['1/60', 23.3, 13.3], ['1/125', 11.2, 6.4],
      ['1/250', 5.6, 3.2], ['1/500', 2.8, 1.6], ['1/1000', 1.4, 0.8], ['1/2000', 0.7, 0.4]
    ];
    var PXM = 350 / 3.06; /* the picture is 3.06 m wide at 3 m: width = 1.02 x distance */
    var ISO = { AUTO2: 3, AUTO1: 4, AUTO3: 5 }; /* slowest shutter each mode aims for (FACTS 4) */
    var N = 7;

    function person(g, c) {
      g.appendChild(sv('circle', { cx: 0, cy: -46, r: 9, class: c }));
      g.appendChild(sv('rect', { x: -9, y: -35, width: 18, height: 34, rx: 8, class: c }));
      g.appendChild(sv('rect', { x: -9, y: -4, width: 7, height: 34, rx: 3, class: c }));
      g.appendChild(sv('rect', { x: 2, y: -4, width: 7, height: 34, rx: 3, class: c }));
    }
    function scooter(g, c) {
      g.appendChild(sv('circle', { cx: -26, cy: 22, r: 11, class: c }));
      g.appendChild(sv('circle', { cx: 26, cy: 22, r: 11, class: c }));
      g.appendChild(sv('rect', { x: -26, y: 4, width: 52, height: 12, rx: 5, class: c }));
      g.appendChild(sv('rect', { x: 18, y: -20, width: 6, height: 28, rx: 3, class: c }));
      g.appendChild(sv('rect', { x: -10, y: -28, width: 16, height: 34, rx: 7, class: c }));
      g.appendChild(sv('circle', { cx: -2, cy: -38, r: 8, class: c }));
    }
    function ghosts(parent, draw, x, y) {
      var list = [];
      for (var i = 0; i < N; i++) {
        var g = sv('g', { class: 'w-light-ghost', transform: 'translate(' + x + ' ' + y + ')' });
        var inner = sv('g', null);
        draw(inner, 'w-light-fig');
        g.appendChild(inner);
        g.style.opacity = i === N - 1 ? 1 : 0.42 - i * 0.04;
        parent.appendChild(g); list.push(inner);
      }
      return list;
    }
    function smear(list, px) {
      list.forEach(function (g, i) {
        g.style.transform = 'translateX(' + (-px * (N - 1 - i) / (N - 1)) + 'px)';
        motion(g, 'transform .3s cubic-bezier(.22,1,.36,1)');
      });
    }

    W.lightBlur = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'blur');
        var si = opt.shutter != null ? Math.max(0, S.map(function (r) { return r[0]; }).indexOf(opt.shutter)) : 1;
        var seen = {};
        var T1 = tasks(sh, [
          { id: 'slow', text: 'Pick 1/30 and see the scooter smear' },
          { id: 'walk', text: 'Pick 1/250: the walker is sharp enough' },
          { id: 'fast', text: 'Pick 1/500: the scooter is sharp enough' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 190', class: 'w-light-svg', role: 'img', 'aria-label': 'A walker and a scooter moving right, drawn with the smear they make in one photo.' });
        svg.appendChild(sv('rect', { class: 'w-light-frame', x: 0, y: 0, width: 350, height: 190, rx: 8 }));
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 148, width: 350, height: 42 }));
        var wk = ghosts(svg, person, 100, 116);
        var sc = ghosts(svg, scooter, 245, 110);
        svg.appendChild(sv('text', { class: 'w-light-t', x: 100, y: 176, 'text-anchor': 'middle', text: 'Walker' }));
        svg.appendChild(sv('text', { class: 'w-light-t', x: 245, y: 176, 'text-anchor': 'middle', text: 'Scooter' }));
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 10, y: 22, text: 'Both move right, at 3 m from you' }));

        var sc1 = chips(sh, S.map(function (r) { return { label: r[0], title: 'Shutter ' + r[0] }; }), si, function (i) { si = i; draw(); }, 'Shutter speed', 'four');
        var out = h('p', { class: 'w-light-out' });
        var vw = h('ul', { class: 'w-light-verdict' });
        var jump = chips(sh, [{ label: 'AUTO2' }, { label: 'AUTO1' }, { label: 'AUTO3' }], -1, function (i) {
          si = ISO[['AUTO2', 'AUTO1', 'AUTO3'][i]]; draw();
        }, 'Jump to the slowest shutter an ISO mode aims for', 'three');

        function row(txt, ok) { return h('li', { class: ok ? 'ok' : 'no' }, [h('span', { class: 'w-light-badge', 'aria-hidden': 'true', text: ok ? 'ok' : 'blur' }), h('span', { text: txt })]); }
        function draw() {
          var r = S[si];
          sc1.set(si);
          smear(wk, r[1] / 1000 * PXM);
          smear(sc, r[2] / 100 * PXM);
          out.textContent = 'At ' + r[0] + ', a walker moves ' + r[1] + ' mm and a scooter ' + r[2] + ' cm during one photo.';
          vw.textContent = '';
          vw.appendChild(row('Standing: 1/125 or faster', si >= 3));
          vw.appendChild(row('Walking: 1/250 or faster', si >= 4));
          vw.appendChild(row('Fast: 1/500 or faster', si >= 5));
          sh.say(out.textContent);
          if (si === 1) seen.slow = 1;
          if (si === 1) T1.done('slow');
          if (si === 4) T1.done('walk');
          if (si === 5) T1.done('fast');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [
          svg,
          h('p', { class: 'w-light-lab', text: 'Shutter speed (seconds)' }), sc1.el,
          out, vw,
          h('p', { class: 'w-light-lab', text: 'Your ISO mode picks the slowest shutter it aims for' }), jump.el,
          h('p', { class: 'w-light-note', text: 'AUTO2 aims for 1/125, AUTO1 for 1/250 and AUTO3 for 1/500.' }),
          T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
