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


  /* ===== quiz: short questions, one at a time, answers from the manual pages ===== */
  (function () {
    var SETS = {
      aperture: [
        { q: 'Which lets in more light, f/2 or f/8?', c: ['f/2', 'f/8'], a: 0, why: 'f/2 lets in 16 times more light: four stops.' },
        { q: 'You want much more of the street sharp, near and far. Which aperture?', c: ['f/2', 'f/8'], a: 1, why: 'The small hole (f/8) gives a deep sharp zone.' },
        { q: 'A dark souk, people standing still. Which aperture?', c: ['f/8', 'f/2'], a: 1, why: 'f/2 in the dark: most light. The sharp zone is thin, so focus every time.' }
      ],
      shutter: [
        { q: 'People are walking past. Which is the slowest shutter you should aim for?', c: ['1/60', '1/125', '1/250'], a: 2, why: 'Walking: 1/250. Standing: 1/125. Fast: 1/500.' },
        { q: 'At 1/30, how far does a scooter move during one photo?', c: ['About 3 cm', 'About 27 cm', 'About 53 cm'], a: 1, why: 'At 1/30 it moves about 26.7 cm. At 1/15 it is 53.3 cm.' },
        { q: 'Does the stabiliser stop a walker blurring?', c: ['Yes', 'No, it steadies your hands only'], a: 1, why: 'The stabiliser steadies your hands, not walkers.' }
      ],
      iso: [
        { q: 'Night market, people walking. Which ISO mode?', c: ['AUTO1', 'AUTO2', 'AUTO3'], a: 0, why: 'AUTO1 aims for 1/250: good for people who move.' },
        { q: 'A singer on a chair at night. Which mode?', c: ['AUTO1', 'AUTO2', 'AUTO3'], a: 1, why: 'AUTO2 aims for 1/125. A still person lets the shutter go slower, so less grain.' },
        { q: 'Beach football at noon. Which mode?', c: ['AUTO1', 'AUTO2', 'AUTO3'], a: 2, why: 'AUTO3 aims for 1/500: fast action in daylight.' },
        { q: 'As the light falls, what does the camera change first?', c: ['The ISO climbs', 'The shutter slows down'], a: 1, why: 'First the shutter slows to its aim. Then ISO climbs.' }
      ],
      exposure: [
        { q: 'Snow looks grey. Plus or minus?', c: ['Plus', 'Minus'], a: 0, why: 'Mostly white scene: plus. Snow: +2/3.' },
        { q: 'A mostly black scene looks too bright. Plus or minus?', c: ['Plus', 'Minus'], a: 1, why: 'Mostly black scene: minus.' },
        { q: 'You left +2/3 on after the snow. What is the problem?', c: ['Everything comes out too bright', 'Nothing, it is fine'], a: 0, why: 'Go back to 0 after snow.' }
      ],
      histogram: [
        { q: 'A lit face blinks. What do you do?', c: ['Turn plus', '-1/3, then -2/3', 'Nothing'], a: 1, why: 'A blinking wall or face: -1/3, then -2/3.' },
        { q: 'The sun itself blinks. What do you do?', c: ['Fix it with minus', 'Nothing, that is fine'], a: 1, why: 'A blinking lamp or the sun itself is fine.' },
        { q: 'On the histogram, what is on the left?', c: ['Black', 'White'], a: 0, why: 'The hill goes from black on the left to white on the right.' }
      ],
      zone: [
        { q: 'f/8 focused at 3 m: how far does the sharp zone reach?', c: ['2.5 to 3.8 m', 'About 1.6 m to 18 m or more', '0.9 to 3.6 m'], a: 1, why: 'Say "about 1.6 m to 18 m or more". That is the 3 m habit.' },
        { q: 'You stand 3 m from someone. About how wide is your photo?', c: ['About 3 m', 'About 1 m', 'About 10 m'], a: 0, why: 'The picture is about as wide as you are far: about 3.1 m by 2.0 m.' },
        { q: 'A tight crowd, people 1 to 2 m away. Where do you focus?', c: ['At 1.5 m', 'At 10 m'], a: 0, why: 'f/8 at 1.5 m: sharp from about 1.1 m to 2.6 m.' },
        { q: 'Nothing is sharp after a coffee break. Why?', c: ['The camera slept: press AEL/AFL again', 'The battery is flat'], a: 0, why: 'After sleep or switch off, press AEL/AFL again and check the ISO mode.' }
      ],
      sun: [
        { q: 'f/2 at noon, you want a soft background. What do you switch on?', c: ['The flash', 'The ND filter'], a: 1, why: 'The ND filter takes away 4 stops, so about 1/16000 becomes about 1/1000.' },
        { q: 'Which shutter reaches 1/16000?', c: ['The metal shutter', 'The electronic shutter'], a: 1, why: 'The metal one stops at 1/2000 at f/2 and 1/4000 from f/4.5.' },
        { q: 'What is a cost of the electronic shutter?', c: ['It is loud', 'Fast things can lean', 'It cannot take pictures'], a: 1, why: 'It is silent, but fast things can lean, some lamps make stripes and the flash does not fire.' }
      ],
      spot: [
        { q: 'One lit face in a dark lane. Which metering gets the face right?', c: ['MULTI', 'SPOT on the face'], a: 1, why: 'SPOT: what you focus on gets the right brightness.' },
        { q: 'You forgot to go back to MULTI. What happens?', c: ['Nothing', 'Your next photos jump between too dark and too bright'], a: 1, why: 'Go back to MULTI after SPOT.' },
        { q: 'The lazy way to do the same job?', c: ['Stay in MULTI and turn the dial to -1', 'Switch the camera off'], a: 0, why: 'MULTI with the dial at -1 is the lazy way.' }
      ],
      pan: [
        { q: 'Which shutter speed for panning?', c: ['Shutter dial on 30', 'Shutter dial on 4000'], a: 0, why: 'Shutter dial on 30. Turn your hips, not your hands.' },
        { q: 'Where do you pan?', c: ['A narrow medina lane', 'A wide road'], a: 1, why: 'Pan on a wide road, never in a medina lane.' },
        { q: 'After panning, what do you put back?', c: ['ND on, dial on 30', 'ND off, dial on A'], a: 1, why: 'Afterwards: ND off, dial on A.' }
      ]
    };

    W.lightQuiz = {
      sets: SETS,
      mount: function (root, opt) {
        opt = opt || {};
        var qs = opt.questions || SETS[opt.set] || SETS.aperture;
        var sh = shell(root, 'quiz');
        var i = 0, score = 0, answered = false;
        var card = h('div', { class: 'w-light-card' });
        sh.box.appendChild(card);
        function show() {
          card.textContent = '';
          answered = false;
          var q = qs[i];
          card.appendChild(h('p', { class: 'w-light-lab', text: 'Question ' + (i + 1) + ' of ' + qs.length }));
          card.appendChild(h('p', { class: 'w-light-q', text: q.q }));
          var list = h('div', { class: 'w-light-answers', role: 'group', 'aria-label': 'Answers' });
          var fb = h('p', { class: 'w-light-out', role: 'status' });
          var btns = q.c.map(function (txt, n) {
            var b = h('button', { type: 'button', text: txt });
            sh.on(b, 'click', function () {
              if (answered) return; answered = true;
              var ok = n === q.a; if (ok) score++;
              b.className = ok ? 'right' : 'wrong'; btns[q.a].className = 'right';
              btns.forEach(function (x) { x.disabled = true; });
              fb.textContent = (ok ? 'Right. ' : 'Not quite. ') + q.why;
              var next = h('button', { type: 'button', class: 'w-light-btn w-light-primary', text: i + 1 < qs.length ? 'Next question' : 'See your score' });
              sh.on(next, 'click', function () { i++; if (i < qs.length) show(); else done(); });
              card.appendChild(next); next.focus();
            });
            list.appendChild(b); return b;
          });
          card.appendChild(list); card.appendChild(fb);
          var dots = h('div', { class: 'w-light-dots2', 'aria-hidden': 'true' });
          qs.forEach(function (_, n) { dots.appendChild(h('span', { class: n < i ? 'on' : '' })); });
          card.appendChild(dots);
        }
        function done() {
          card.textContent = '';
          card.appendChild(h('p', { class: 'w-light-q', text: 'You got ' + score + ' of ' + qs.length + '.' }));
          card.appendChild(h('p', { class: 'w-light-win', text: score === qs.length ? 'All right. Move on.' : 'Read the answers again, then try once more.' }));
          var again = h('button', { type: 'button', class: 'w-light-btn', text: 'Try again' });
          sh.on(again, 'click', function () { i = 0; score = 0; show(); });
          card.appendChild(again);
          sh.say('You got ' + score + ' of ' + qs.length);
          if (typeof opt.onDone === 'function') { try { opt.onDone({ correct: score === qs.length, score: score, total: qs.length }); } catch (e) { /* ignore */ } }
        }
        show();
        return { destroy: sh.destroy };
      }
    };
  })();
})();
