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


  /* ===== sun: f/2 in the sun, the ND filter and the two shutters (FACTS 12, manual page 12) ===== */
  (function () {
    var LADDER = ['1/250', '1/500', '1/1000', '1/2000', '1/4000', '1/8000', '1/16000'];
    var LIM = { 2: 3, 8: 4 }; /* last mechanical step: 1/2000 at f/2, 1/4000 at f/4.5 and smaller openings */

    W.lightSun = {
      mount: function (root, opt) {
        opt = opt || {};
        var sh = shell(root, 'sun');
        var ap = opt.aperture === 2 ? 2 : 8, nd = false;
        var T1 = tasks(sh, [
          { id: 'f8', text: 'In full sun at f/8: the metal shutter copes' },
          { id: 'f2', text: 'Open to f/2 with the ND filter off: see the speed jump' },
          { id: 'nd', text: 'Turn ND on at f/2: back to the metal shutter' }
        ], opt.onDone);

        var svg = sv('svg', { viewBox: '0 0 350 150', class: 'w-light-svg', role: 'img', 'aria-label': 'A ladder of shutter speeds from 1/250 to 1/16000. A marker shows where full sun puts the speed. The metal shutter works up to its limit.' });
        var cw = 350 / LADDER.length;
        svg.appendChild(sv('rect', { class: 'w-light-ground', x: 0, y: 40, width: 350, height: 56, rx: 8 }));
        var mech = sv('rect', { class: 'w-light-mech', x: 0, y: 40, width: 1, height: 56 });
        mech.style.transformOrigin = '0 0';
        svg.appendChild(mech);
        var ele = sv('rect', { class: 'w-light-elec', x: 0, y: 40, width: 1, height: 56 });
        ele.style.transformOrigin = '0 0';
        svg.appendChild(ele);
        LADDER.forEach(function (l, i) {
          svg.appendChild(sv('line', { class: 'w-light-tk', x1: i * cw, y1: 40, x2: i * cw, y2: 96 }));
          svg.appendChild(sv('text', { class: 'w-light-t w-light-ladder', x: i * cw + cw / 2, y: 118, 'text-anchor': 'middle', text: l.replace('1/', '') }));
        });
        svg.appendChild(sv('text', { class: 'w-light-t mute', x: 4, y: 140, text: 'Shutter 1/... of a second' }));
        svg.appendChild(sv('text', { class: 'w-light-t', x: 8, y: 24, text: 'Metal shutter' }));
        svg.appendChild(sv('text', { class: 'w-light-t', x: 342, y: 24, 'text-anchor': 'end', text: 'Electronic' }));
        var mark = sv('g', { class: 'w-light-mark' }, [sv('circle', { cx: 0, cy: 68, r: 19 }), sv('text', { x: 0, y: 74, 'text-anchor': 'middle', text: 'sun' })]);
        svg.appendChild(mark);

        var apc = chips(sh, [{ label: 'f/8' }, { label: 'f/2' }], ap === 8 ? 0 : 1, function (i) { ap = i === 0 ? 8 : 2; if (ap === 8) nd = false; draw(); }, 'Aperture', 'two');
        var ndb = h('button', { type: 'button', class: 'w-light-btn', 'aria-pressed': 'false', text: 'ND filter: off', onclick: function () { if (ap === 2) { nd = !nd; draw(); } } });
        var out = h('p', { class: 'w-light-out' }), out2 = h('p', { class: 'w-light-note' }), cons = h('ul', { class: 'w-light-list' });

        function draw() {
          apc.set(ap === 8 ? 0 : 1);
          ndb.setAttribute('aria-pressed', nd ? 'true' : 'false');
          ndb.textContent = 'ND filter: ' + (nd ? 'on' : 'off');
          ndb.disabled = ap === 8;
          var idx = ap === 8 ? 2 : (nd ? 2 : 6);
          var lim = LIM[ap];
          mark.style.transform = 'translateX(' + (idx * cw + cw / 2) + 'px)';
          motion(mark, 'transform .4s cubic-bezier(.22,1,.36,1)');
          mech.style.transform = 'scaleX(' + ((lim + 1) * cw) + ')';
          ele.style.transform = 'translateX(' + ((lim + 1) * cw) + 'px) scaleX(' + (350 - (lim + 1) * cw) + ')';
          var mechOn = idx <= lim;
          out.textContent = 'Full sun, ' + (ap === 8 ? 'f/8' : 'f/2') + ', ISO 250' + (nd ? ', ND on' : '') + ': about 1/' + LADDER[idx].slice(2) + '. ' + (mechOn ? 'The metal shutter does this.' : 'Too fast for the metal shutter: the camera switches to the electronic one.');
          out2.textContent = 'Limit of the metal shutter at ' + (ap === 8 ? 'f/8' : 'f/2') + ': 1/' + LADDER[lim].slice(2) + (ap === 8 ? ' (it reaches 1/4000 from f/4.5)' : '') + '. ' + (ap === 8 ? 'ND is not needed at f/8.' : 'The ND filter takes away 4 stops.');
          cons.textContent = '';
          if (!mechOn) ['Silent.', 'Fast movement can lean.', 'Some lamps make stripes.', 'The flash does not fire.'].forEach(function (t) { cons.appendChild(h('li', { text: t })); });
          sh.say(out.textContent);
          if (ap === 8) T1.done('f8');
          if (ap === 2 && !nd) T1.done('f2');
          if (ap === 2 && nd) T1.done('nd');
        }
        sh.box.appendChild(h('div', { class: 'w-light-card' }, [
          svg,
          h('p', { class: 'w-light-lab', text: 'Aperture' }), apc.el,
          h('p', { class: 'w-light-lab', text: 'ND filter: turn and hold the viewfinder selector' }), ndb,
          out, out2, cons, T1.el]));
        draw();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
