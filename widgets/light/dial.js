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


  /* ===== dial: the exposure compensation dial in thirds (manual page 03, FACTS 5 and 9) ===== */
  (function () {
    var LABELS = ['-2', '-1 2/3', '-1 1/3', '-1', '-2/3', '-1/3', '0', '+1/3', '+2/3', '+1', '+1 1/3', '+1 2/3', '+2'];
    function grey(v) { var n = Math.round(Math.pow(clamp(v, 0, 1), 0.6) * 255); return 'rgb(' + n + ',' + n + ',' + Math.round(n * 0.97) + ')'; }
    /* what the camera shows at dial 0 for each scene: the camera makes every scene medium bright */
    var SC = [
      { id: 'snow', name: 'Snow', base: 0.5, goal: 8, say: 'Snow is white. At 0 the camera makes it grey. Plus brings it back: +2/3.' },
      { id: 'wall', name: 'White wall', base: 0.52, goal: 8, say: 'A white wall in Essaouira is the same: +2/3, and one click back if it blinks.' },
      { id: 'night', name: 'Dark doorway', base: 0.6, goal: -1, say: 'Mostly black scene: the camera lifts it grey. Minus makes it dark again. Go one click at a time.' }
    ];

    W.lightDial = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'dial');
        var si = 0, k = 6; /* k = index into LABELS, 6 is zero */
        var T1 = tasks(sh, [
          { id: 'zero', text: 'See snow at 0: grey, not white' },
          { id: 'plus', text: 'Turn snow to +2/3: white with its texture' },
          { id: 'dark', text: 'Pick the dark doorway and turn to minus' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 200', class: 'w-light-svg', role: 'img', 'aria-label': 'A picture that gets lighter as the exposure dial turns towards plus.' });
        var bgr = sv('rect', { x: 0, y: 0, width: 350, height: 200, rx: 8, fill: '#777' });
        svg.appendChild(bgr);
        var rows = [];
        for (var i = 0; i < 6; i++) {
          var r = sv('path', { d: 'M0 ' + (40 + i * 24) + ' Q90 ' + (24 + i * 24) + ' 180 ' + (42 + i * 24) + ' T350 ' + (36 + i * 24), fill: 'none', 'stroke-width': 3, stroke: '#000', opacity: 0 });
          svg.appendChild(r); rows.push(r);
        }
        var door = sv('rect', { x: 120, y: 50, width: 110, height: 140, rx: 6, fill: '#111' });
        svg.appendChild(door);
        var blink = sv('rect', { class: 'w-light-blinkbox', x: 0, y: 0, width: 350, height: 200, rx: 8 });
        svg.appendChild(blink);
        var dialLab = sv('text', { class: 'w-light-t w-light-big', x: 340, y: 186, 'text-anchor': 'end', text: '0' });
        svg.appendChild(dialLab);

        var sc = chips(sh, SC.map(function (s) { return { label: s.name }; }), 0, function (i) { si = i; draw(); }, 'Scene', 'three');
        var r = range(sh, { label: 'Exposure dial', min: 0, max: 12, value: 6, onInput: function (v) { k = v; draw(); } });
        r.input.setAttribute('aria-valuetext', '0');
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' });

        function draw() {
          var s = SC[si], click = k - 6;
          sc.set(si);
          r.out.textContent = LABELS[k];
          r.input.setAttribute('aria-valuetext', LABELS[k] + ' stops');
          dialLab.textContent = LABELS[k];
          var v, texture;
          if (s.id === 'night') { v = clamp(s.base + 0.09 * click, 0.02, 1); } else { v = clamp(s.base + 0.14 * click, 0, 1); }
          bgr.setAttribute('fill', s.id === 'night' ? grey(v * 0.55) : grey(v));
          door.setAttribute('fill', s.id === 'night' ? grey(v * 0.12) : 'none');
          door.setAttribute('opacity', s.id === 'night' ? 1 : 0);
          rows.forEach(function (rw) {
            rw.setAttribute('opacity', s.id === 'night' ? 0 : (v > 0.94 ? 0 : 0.22));
            rw.setAttribute('stroke', v > 0.5 ? '#6b6b6b' : '#000');
          });
          var lost = s.id !== 'night' && v >= 0.94;
          blink.setAttribute('class', 'w-light-blinkbox' + (lost ? ' on' : ''));
          if (s.id === 'night') {
            out.textContent = click < 0 ? 'Darker: the doorway looks as dark as it is.' : click === 0 ? 'At 0 the camera lifts the dark doorway to grey.' : 'Plus makes it even greyer: wrong way for a dark scene.';
          } else {
            out.textContent = lost ? 'Too far: the snow has lost its texture. It would blink on the camera. One click back.' : click === 0 ? 'At 0 the ' + s.name.toLowerCase() + ' looks grey.' : click === 8 - 6 ? 'White, and the texture is still there.' : click > 0 ? 'Brighter. Look for the texture in the white.' : 'Darker: the ' + s.name.toLowerCase() + ' is turning dirty grey.';
          }
          out2.textContent = s.say + ' One click is a third of a stop.';
          sh.say('Dial ' + LABELS[k] + '. ' + out.textContent);
          if (si === 0 && k === 6) T1.done('zero');
          if (si === 0 && k === 8) T1.done('plus');
          if (si === 2 && k < 6) T1.done('dark');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [svg, h('p', { class: 'w-light-lab', text: 'Scene' }), sc.el, r.el, out, out2, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
