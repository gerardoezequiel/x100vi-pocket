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


  /* ===== spot: multi or spot metering for one lit face in a dark lane (manual page 12) ===== */
  (function () {
    function grey(v) { var n = Math.round(Math.pow(clamp(v, 0, 1), 0.6) * 255); return 'rgb(' + n + ',' + n + ',' + Math.round(n * 0.97) + ')'; }
    /* true brightness of the scene regions (a drawing, not a measurement) */
    var FACE = 0.9, LANE = 0.07, WALL = 0.5;
    var PTS = [{ n: 'Face', x: 145, y: 78, v: FACE }, { n: 'Lane', x: 40, y: 150, v: LANE }, { n: 'Wall', x: 290, y: 60, v: WALL }];
    var AVG = 0.3; /* what the whole scene averages to */

    W.lightSpot = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'spot');
        var mode = 'MULTI', pt = 1, locked = null;
        var T1 = tasks(sh, [
          { id: 'multi', text: 'In MULTI, move the frame: the picture does not change' },
          { id: 'spot', text: 'Switch to SPOT and put the frame on the cheek: the face is right' },
          { id: 'lock', text: 'Half-press and hold, then move the frame: the brightness stays' },
          { id: 'back', text: 'Switch back to MULTI' }
        ], opt.onDone);
        var did = {};
        var svg = sv('svg', { viewBox: '0 0 350 210', class: 'w-light-svg', role: 'img', 'aria-label': 'A dark lane with one lit face and a wall, and a small focus frame you can move.' });
        var r1 = sv('rect', { x: 0, y: 0, width: 350, height: 210, rx: 8 });
        var wall = sv('rect', { x: 230, y: 14, width: 108, height: 110, rx: 4 });
        var face = sv('circle', { cx: 145, cy: 78, r: 34 });
        var body = sv('rect', { x: 107, y: 114, width: 76, height: 80, rx: 30 });
        svg.appendChild(r1); svg.appendChild(wall); svg.appendChild(body); svg.appendChild(face);
        var blink = sv('g', { class: 'w-light-blinkg' }, [sv('circle', { cx: 145, cy: 78, r: 34 })]);
        svg.appendChild(blink);
        /* focus frame */
        var fr = sv('g', { class: 'w-light-focus' }, [sv('rect', { x: -22, y: -22, width: 44, height: 44, rx: 3 }), sv('line', { x1: -6, y1: 0, x2: 6, y2: 0 }), sv('line', { x1: 0, y1: -6, x2: 0, y2: 6 })]);
        svg.appendChild(fr);
        var drag = false;

        var mc = chips(sh, [{ label: 'MULTI' }, { label: 'SPOT' }], 0, function (i) { mode = i ? 'SPOT' : 'MULTI'; locked = null; draw(); }, 'Metering (Quick Menu tile 12)', 'two');
        var pc = chips(sh, PTS.map(function (p) { return { label: p.n }; }), pt, function (i) { pt = i; draw(); }, 'Focus frame on', 'three');
        var lk = h('button', { type: 'button', class: 'w-light-btn', 'aria-pressed': 'false', text: 'Half-press and hold: off', onclick: function () {
          if (mode !== 'SPOT') { out2.textContent = 'The lock matters in SPOT. Switch to SPOT first.'; return; }
          locked = locked == null ? PTS[pt].v : null; draw();
        } });
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });

        function setFrame(x, y) {
          fr.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        }
        function nearest(x, y) {
          var best = 0, bd = 1e9;
          PTS.forEach(function (p, i) { var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = i; } });
          return best;
        }
        function draw() {
          mc.set(mode === 'SPOT' ? 1 : 0); pc.set(pt);
          var metered = mode === 'MULTI' ? AVG : (locked != null ? locked : PTS[pt].v);
          var gain = 0.45 / metered;
          var f = clamp(FACE * gain, 0, 1), l = clamp(LANE * gain, 0, 1), w = clamp(WALL * gain, 0, 1);
          r1.setAttribute('fill', grey(l));
          wall.setAttribute('fill', grey(w));
          face.setAttribute('fill', grey(f * 0.88));
          body.setAttribute('fill', grey(l * 1.3));
          blink.setAttribute('class', 'w-light-blinkg' + (f > 0.97 ? ' on' : ''));
          setFrame(PTS[pt].x, PTS[pt].y);
          motion(fr, 'transform .25s cubic-bezier(.22,1,.36,1)');
          fr.setAttribute('class', 'w-light-focus' + (mode === 'SPOT' ? ' spot' : ''));
          lk.setAttribute('aria-pressed', locked != null ? 'true' : 'false');
          lk.textContent = 'Half-press and hold: ' + (locked != null ? 'on' : 'off');
          var msg;
          if (mode === 'MULTI') msg = 'MULTI looks at the whole scene. The dark lane shows, and the face burns (it blinks).';
          else if (locked != null) msg = 'Locked. Move the frame and the brightness stays: reframe, then shoot.';
          else msg = pt === 0 ? 'SPOT on the cheek: the face has the right brightness. The lane goes black, and that is the picture.' : pt === 1 ? 'SPOT on the dark lane: it measures the dark and makes everything far too bright.' : 'SPOT on the wall: the wall is right, the face is a little bright and the lane is dark.';
          out.textContent = msg;
          out2.textContent = 'SPOT measures only about 2% of the frame and follows your focus frame. Face and subject detection must be off. After SPOT, go back to MULTI.';
          sh.say(msg);
          if (mode === 'MULTI' && pt !== 1) T1.done('multi');
          if (mode === 'SPOT' && pt === 0 && locked == null) T1.done('spot');
          if (mode === 'SPOT' && locked != null) did.lock = 1;
          if (did.lock && locked != null && pt !== 0) T1.done('lock');
          if (did.spotDone && mode === 'MULTI') T1.done('back');
          if (mode === 'SPOT' && pt === 0) did.spotDone = 1;
        }
        function toLocal(e) {
          var rect = svg.getBoundingClientRect();
          return [(e.clientX - rect.left) * 350 / rect.width, (e.clientY - rect.top) * 210 / rect.height];
        }
        sh.on(svg, 'pointerdown', function (e) { drag = true; var p = toLocal(e); pt = nearest(p[0], p[1]); draw(); });
        sh.on(svg, 'pointermove', function (e) { if (!drag) return; var p = toLocal(e), n = nearest(p[0], p[1]); if (n !== pt) { pt = n; draw(); } });
        sh.on(window, 'pointerup', function () { drag = false; });
        svg.classList.add('w-light-drag');
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg,
          h('p', { class: 'w-light-lab', text: 'Metering' }), mc.el,
          h('p', { class: 'w-light-lab', text: 'Focus frame on (or tap the picture)' }), pc.el, lk, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
