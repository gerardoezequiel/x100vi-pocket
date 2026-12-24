/*
 * X100VI Pocket: scroll stories. Short pinned sequences you drive with your thumb.
 *
 *   var s = PocketStories.mount(element, { story: 'camera' | 'light' | 'zone' | 'photo', onDone: fn });
 *   s.destroy();                          before the view is replaced
 *   PocketStories.list                    [{ id, title, line, minutes, steps, lesson, still }], for a menu (still: 3:2 picture, path from the site root)
 *
 * How it moves: every moving part is a Web Animation whose clock is the page's own scroll position.
 *   1. native: a ViewTimeline on the story's track (scroll-driven animations; the browser runs them, no scroll handler);
 *   2. no scroll timelines (older Safari): an IntersectionObserver moves the picture from step to step, 320 ms each;
 *   3. prefers-reduced-motion: the same steps as stills, no movement at all.
 *   (option drive: 'script' scrubs the same animations once per frame instead of 2; off by default, for tests.)
 * The page is never hijacked: no snapping, no wheel or touch handlers, momentum stays native. Transform and opacity only.
 * CSP-safe: no inline styles in markup (CSSOM only), no external requests. Each story is its own file, loaded when opened.
 * Facts: /tmp/x100vi-manual/FACTS.md; section numbers are in the comments of each story.
 */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  var SITE = new URL('..', BASE).href;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var KEY = 'pocket-stories-seen';

  var LIST = [
    { id: 'camera', still: 'stories/img/still-camera.webp', title: 'Your camera in 60 seconds', line: 'Five controls, five letters. The camera turns to each one.', minutes: 1, steps: 8, lesson: 'cam-tour-controls', file: 'story-camera.js' },
    { id: 'light', still: 'stories/img/still-light.webp', title: 'Light falls', line: 'Lower the sun and watch the shutter, then ISO.', minutes: 2, steps: 7, lesson: 'lf-iso-fall', file: 'story-light.js' },
    { id: 'zone', still: 'stories/img/still-zone.webp', title: 'The 3 metre zone', line: 'Five poles, from 1 m to 10 m. Which are sharp?', minutes: 2, steps: 7, lesson: 'lf-zone', file: 'story-zone.js' },
    { id: 'photo', still: 'stories/img/still-photo.webp', title: 'Read a street photo', line: 'One photo from Marrakesh, opened in layers.', minutes: 1, steps: 6, lesson: 'st-read-medina', file: 'story-photo.js' },
    // street stories (fuji-x100vi-39): one real photograph each, they share street.js and street.css, and end in a photo you take
    { id: 'find-stage', still: 'stories/img/still-find-stage.webp', title: 'Find the stage', line: 'Choose the place first. Then let people walk into it.', minutes: 2, steps: 6, lesson: 'ms-hcb', file: 'story-find-stage.js', street: true },
    { id: 'low-sun', still: 'stories/img/still-low-sun.webp', title: 'Low sun, long shadow', line: 'The shadow can be the picture.', minutes: 2, steps: 6, lesson: 'ms-fanho', file: 'story-low-sun.js', street: true },
    { id: 'two-colours', still: 'stories/img/still-two-colours.webp', title: 'Two colours', line: 'Why a crowded harbour can look calm.', minutes: 2, steps: 6, lesson: 'ms-colour', file: 'story-two-colours.js', street: true },
    { id: 'door-frame', still: 'stories/img/still-door-frame.webp', title: 'The dark doorway', line: 'Step back until the wall draws the frame.', minutes: 2, steps: 6, lesson: 'ms-frame', file: 'story-door-frame.js', street: true },
    { id: 'dark-shapes', still: 'stories/img/still-dark-shapes.webp', title: 'Dark shapes', line: 'No face, no name, and you still know the walk.', minutes: 2, steps: 6, lesson: 'ms-silhouette', file: 'story-dark-shapes.js', street: true },
    { id: 'ask-first', still: 'stories/img/still-ask-first.webp', title: 'Ask first', line: 'Three phrases, and a no that counts.', minutes: 2, steps: 6, lesson: 'st-pe-phrases', file: 'story-ask-first.js', street: true },
    { id: 'hands', still: 'stories/img/still-hands.webp', title: 'Watch the hands', line: 'Every gesture has a top. Press there.', minutes: 2, steps: 6, lesson: 'ms-gesture', file: 'story-hands.js', street: true },
    { id: 'two-ideas', still: 'stories/img/still-two-ideas.webp', title: 'Two ideas', line: 'Hide one half, and the photo stops working.', minutes: 2, steps: 6, lesson: 'ms-juxtaposition', file: 'story-two-ideas.js', street: true },
    { id: 'near-far', still: 'stories/img/still-near-far.webp', title: 'Near, middle, far', line: 'Three distances, and air between them.', minutes: 2, steps: 6, lesson: 'ms-layers', file: 'story-near-far.js', street: true },
    { id: 'night', still: 'stories/img/still-night.webp', title: 'Find the lamp first', line: 'Night is mostly black. Look for the part that is not.', minutes: 2, steps: 6, lesson: 'st-read-night', file: 'story-night.js', street: true },
    { id: 'nine-frames', still: 'stories/img/still-nine-frames.webp', title: 'Nine frames, one keeper', line: 'One scene, nine tries, one circle.', minutes: 2, steps: 6, lesson: 'st-evening-edit', file: 'story-nine-frames.js', street: true },
    { id: 'day-order', still: 'stories/img/still-day-order.webp', title: 'A day in order', line: 'No clock. Only the light.', minutes: 2, steps: 6, lesson: 'st-sequence', file: 'story-day-order.js', street: true }
  ];
  function meta(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }

  // ------------------------------------------------------------------ small helpers
  function mk(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function css(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  var NS = 'http://www.w3.org/2000/svg';
  function svg(vb, inner, cls, parent) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', vb.join(' ')); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = inner;
    if (parent) parent.appendChild(s);
    return s;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function badge(l, parent) { var b = mk('b', 'ps-b ps-b-' + l, parent, l); return b; }
  function seen() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function markSeen(id) { var s = seen(); s[id] = 1; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

  // a counter that rolls like the numbers in a dial window: values stacked, one line high
  function drum(parent, values, cls) {
    var box = mk('span', 'ps-drum ' + (cls || ''), parent), strip = mk('span', 'ps-drum-s', box), n = values.length;
    values.forEach(function (v) { mk('b', '', strip, v); });
    function y(i) { return { transform: 'translateY(' + (-100 * i / n).toFixed(3) + '%)' }; }
    // stops: [[t, index], ...]; between two stops it rolls through every value
    return { box: box, strip: strip, frames: function (stops) { return stops.map(function (s) { return [s[0], y(s[1]), s[2]]; }); } };
  }
  // a tape of numbers sliding under a fixed index line, like the numerals on the aperture ring
  function tape(parent, values, step, cls) {
    var box = mk('div', 'ps-tape ' + (cls || ''), parent), strip = mk('div', 'ps-tape-s', box);
    values.forEach(function (v, i) { css(mk('b', '', strip, v), { left: i * step + 'px' }); });
    css(strip, { width: values.length * step + 'px' });
    mk('i', 'ps-tape-i', box);
    return { box: box, strip: strip, at: function (i) { return { transform: 'translate3d(' + (-i * step).toFixed(2) + 'px,0,0)' }; } };
  }
  // scale a 390 px wide drawing to the space above the caption, standing on its lower edge
  // What the words took from the picture (view.gave) comes off its top, under the header: made smaller, it would no longer reach the sides of the screen.
  function fitter(view, fit, h) {
    return function () { var s = Math.min(view.clientWidth / 390, (view.clientHeight + (view.gave || 0)) / h); fit.style.transform = 'translateX(-50%) scale(' + Math.max(0.5, Math.min(1.7, s)).toFixed(4) + ')'; fit.style.height = h + 'px'; };
  }

  // ------------------------------------------------------------------ the score: one definition, three ways to play it
  var EASE = 'cubic-bezier(0.45, 0, 0.2, 1)';

  function Player(track, steps, forced) {
    this.track = track; this.last = steps - 1; this.defs = []; this.anims = []; this.p = 0; this.step = 0; this.mode = ''; this.raf = 0; this.forced = forced || '';
    this.checks = 0;
  }
  // frames: [[t, { transform, opacity }, easing?], ...]; t is counted in steps (0 is the first checkpoint)
  Player.prototype.add = function (el, frames) {
    var last = this.last, kf = [];
    frames.forEach(function (f) {
      var k = { offset: clamp(f[0] / last, 0, 1), easing: f[2] || 'linear' };
      for (var n in f[1]) k[n] = f[1][n];
      kf.push(k);
    });
    if (kf[0].offset > 0) kf.unshift(Object.assign({}, kf[0], { offset: 0, easing: 'linear' }));
    if (kf[kf.length - 1].offset < 1) kf.push(Object.assign({}, kf[kf.length - 1], { offset: 1 }));
    this.defs.push([el, kf]);
  };
  Player.prototype.pickMode = function () {
    if (this.forced) return this.forced;
    if (mq.matches) return 'steps';
    return typeof window.ViewTimeline === 'function' ? 'native' : 'steps';
  };
  Player.prototype.play = function (mode) {
    var self = this;
    this.stop();
    this.mode = mode || this.pickMode();
    this.track.dataset.drive = this.mode;
    var opt;
    if (this.mode === 'native') {
      try {
        opt = { timeline: new window.ViewTimeline({ subject: this.track, axis: 'block' }), rangeStart: 'contain 0%', rangeEnd: 'contain 100%', fill: 'both' };
        this.anims = this.defs.map(function (d) { return d[0].animate(d[1], opt); });
        return;
      } catch (e) { this.stop(); this.mode = 'steps'; this.track.dataset.drive = 'steps'; }
    }
    this.anims = this.defs.map(function (d) { var a = d[0].animate(d[1], { duration: 1000, fill: 'both' }); a.pause(); return a; });
    self.seek(this.mode === 'steps' ? this.step / this.last : this.progress());
  };
  Player.prototype.stop = function () { this.anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* gone */ } }); this.anims = []; };
  Player.prototype.progress = function () {
    var r = this.track.getBoundingClientRect(), room = r.height - document.documentElement.clientHeight;
    return room > 0 ? clamp(-r.top / room, 0, 1) : 0;
  };
  Player.prototype.seek = function (p) { var t = p * 1000; this.p = p; for (var i = 0; i < this.anims.length; i++) this.anims[i].currentTime = t; };
  // steps: go to a checkpoint in 320 ms, or at once when motion is reduced
  Player.prototype.stepTo = function (k) {
    var self = this, from = this.p, to = k / this.last, t0 = 0;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (mq.matches || from === to) { this.seek(to); return; }
    this.raf = requestAnimationFrame(function run(t) {
      if (!t0) t0 = t;
      var u = Math.min(1, (t - t0) / 320), e = 1 - Math.pow(1 - u, 3);
      self.seek(from + (to - from) * e);
      self.raf = u < 1 ? requestAnimationFrame(run) : 0;
    });
  };
  Player.prototype.onScroll = function () {
    var self = this;
    if (this.mode === 'steps' || this.raf) return;
    if (this.mode === 'native' && this.checks >= 6) return;
    this.raf = requestAnimationFrame(function () {
      self.raf = 0;
      if (self.mode === 'script') { self.seek(self.progress()); return; }
      // native: compare the first few positions with the arithmetic; if a browser gets the range wrong, change to steps
      self.checks++;
      var a = self.anims[0], g = a && a.effect && a.effect.getComputedTiming().progress;
      if (g == null || Math.abs(g - self.progress()) > 0.06) { self.miss = (self.miss || 0) + 1; if (self.miss >= 3) self.play('steps'); }
    });
  };

  // ------------------------------------------------------------------ mount
  var loading = {};
  function loadJs(file) {
    if (!loading[file]) loading[file] = new Promise(function (res, rej) {
      var j = document.createElement('script'); j.src = BASE + file;
      j.onload = function () { res(); }; j.onerror = function () { delete loading[file]; rej(new Error(file)); };
      document.head.appendChild(j);
    });
    return loading[file];
  }
  function loadStory(m) {
    if (S.stories[m.id]) return Promise.resolve();
    return m.street ? loadJs('street.js').then(function () { return loadJs(m.file); }) : loadJs(m.file);
  }
  var cssDone = {};
  function loadCss(name) {
    if (!cssDone[name]) cssDone[name] = new Promise(function (res) {
      if (document.querySelector('link[href$="stories/' + name + '"]')) { res(); return; }
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + name; l.onload = l.onerror = function () { res(); };
      document.head.appendChild(l);
    });
    return cssDone[name];
  }

  function mount(host, o) {
    o = o || {};
    var m = meta(o.story) || LIST[0], dead = false, off = [], player = null, io = null;
    host.innerHTML = '';
    var root = mk('section', 'ps ps-' + m.id, host);
    root.setAttribute('aria-label', 'Story: ' + m.title);
    mk('p', 'ps-wait', root, 'Loading the story\u2026');
    function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); off.push([t, ev, fn, opt]); }

    Promise.all([loadCss('pocket-stories.css'), m.street ? loadCss('street.css') : 0, loadStory(m)]).then(function () { if (!dead) build(S.stories[m.id]); }).catch(function (err) {
      if (dead) return;
      if (window.console) console.error('Story ' + m.id + ':', err && err.stack || err);
      root.innerHTML = '';
      var p = mk('p', 'ps-wait', root, 'This story could not start. The lesson has the same idea: ');
      var a = mk('a', '', p, 'open the lesson'); a.href = '#/lesson/' + m.lesson;
    });

    function build(def) {
      root.innerHTML = '';
      var n = def.steps.length;
      var track = mk('div', 'ps-track', root), stage = mk('div', 'ps-stage', track);
      css(track, { height: 'calc(' + (n - 1) + ' * var(--ps-step) + 100vh)' });
      if (window.CSS && CSS.supports('height', '100svh')) css(track, { height: 'calc(' + (n - 1) + ' * var(--ps-step) + 100svh)' });
      player = new Player(track, n, o.drive);

      var bar = mk('div', 'ps-top', stage), back = mk('a', 'ps-back', bar, o.backName || 'Learn'); back.href = o.back || '#/learn'; if (o.go) back.setAttribute('data-go', o.go);
      var count = mk('span', 'ps-count', bar);
      var view = mk('div', 'ps-view', stage);
      view.setAttribute('role', 'img'); view.setAttribute('aria-label', def.alt);
      var caps = mk('div', 'ps-caps', stage);
      def.steps.forEach(function (s, i) {
        var c = mk('div', 'ps-cap', caps);
        var h = mk(i ? 'h2' : 'h1', 'ps-h', c);
        if (s.b) { badge(s.b, h).setAttribute('aria-hidden', 'true'); }
        mk('span', '', h, s.h);
        mk('p', 'ps-p', c, s.p);
        // one caption at a time: out, a short dark gap, in
        var fr = [];
        if (i) fr.push([i - 0.44, { opacity: 0, transform: 'translateY(14px)' }, EASE], [i - 0.24, { opacity: 1, transform: 'translateY(0px)' }]);
        else fr.push([0, { opacity: 1, transform: 'translateY(0px)' }]);
        if (i < n - 1) fr.push([i + 0.38, { opacity: 1, transform: 'translateY(0px)' }, EASE], [i + 0.54, { opacity: 0, transform: 'translateY(-10px)' }]);
        else fr.push([i, { opacity: 1, transform: 'translateY(0px)' }]);
        player.add(c, fr);
      });

      // the rail: checkpoints in the thumb zone; tap to travel
      var rail = mk('nav', 'ps-rail' + (def.plate ? ' ps-plate' : ''), stage), cells = [];
      rail.setAttribute('aria-label', 'Steps of this story');
      function go(i) {
        var r = track.getBoundingClientRect(), room = r.height - document.documentElement.clientHeight;
        window.scrollTo({ top: window.scrollY + r.top + room * (i / (n - 1)) + (i ? 1 : 0), behavior: mq.matches ? 'auto' : 'smooth' });
      }
      (def.plate || def.steps).forEach(function (s, i) {
        var at = def.plate ? s.at : i, b = mk('button', 'ps-cell', rail); b.type = 'button';
        b.setAttribute('aria-label', def.plate ? s.name + ': ' + s.v : 'Step ' + (i + 1) + ': ' + def.steps[i].h);
        if (def.plate) {
          var bb = badge(s.b, b), v = mk('span', 'ps-v', b, s.v);
          player.add(bb, [[at - 0.5, { opacity: 0.42, transform: 'scale(0.86)' }, EASE], [at - 0.2, { opacity: 1, transform: 'scale(1)' }]]);
          player.add(v, [[at - 0.3, { opacity: 0, transform: 'translateY(8px)' }, EASE], [at - 0.05, { opacity: 1, transform: 'translateY(0px)' }]]);
        } else {
          var f = mk('i', 'ps-fill', mk('span', 'ps-seg', b));
          if (i < n - 1) player.add(f, [[i, { transform: 'scaleX(0)' }], [i + 1, { transform: 'scaleX(1)' }]]);
          else player.add(f, [[n - 1.02, { transform: 'scaleX(0)' }], [n - 1, { transform: 'scaleX(1)' }]]);
        }
        on(b, 'click', function () { go(at); });
        cells.push([b, at, def.plate ? (def.plate[i + 1] ? def.plate[i + 1].at : 99) : i + 1]);
      });

      // the words' box holds the longest step of this story, so the picture keeps one size and no line reaches the marks
      function holdWords() {
        caps.style.height = '';
        var longest = 0, first = rail.firstChild, mark = first.querySelector('.ps-seg');
        [].forEach.call(caps.children, function (c) { longest = Math.max(longest, c.offsetTop + c.offsetHeight); });
        var clear = mark ? Math.floor((first.offsetHeight - mark.offsetHeight) / 2) : 0;   // the marks sit in the middle of a taller button
        var was = caps.offsetHeight;
        if (longest + 6 - clear > was) caps.style.height = longest + 12 - clear + 'px';   // a story that already fits does not move
        view.gave = caps.offsetHeight - was;   // see fitter(): the picture keeps its scale
      }
      function refit() { holdWords(); if (made.resize) made.resize(); if (player.mode === 'script') player.seek(player.progress()); }
      holdWords();

      // sentinels: one per step, only for state (current step, reduced motion, finished); nothing is animated from here
            function setStep(k) {
        player.step = k; stage.dataset.step = k; count.textContent = (k + 1) + ' of ' + n;
        cells.forEach(function (c) { if (k >= c[1] && k < c[2]) c[0].setAttribute('aria-current', 'step'); else c[0].removeAttribute('aria-current'); });
        if (player.mode === 'steps') player.stepTo(k);
      }
      io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) setStep(+e.target.dataset.k); }); }, { rootMargin: '-50% 0px -50% 0px' });
      def.steps.forEach(function (s, i) {
        var d = mk('i', 'ps-mark', track); d.dataset.k = i;
        css(d, { top: i ? 'calc(50vh + ' + (i - 0.5) + ' * var(--ps-step))' : '0', height: i ? (i === n - 1 ? 'calc(50vh + var(--ps-step))' : 'var(--ps-step)') : 'calc(50vh + 0.5 * var(--ps-step))' });
        io.observe(d);
      });

      var made = def.build(view, { mk: mk, css: css, svg: svg, badge: badge, add: player.add.bind(player), EASE: EASE, drum: drum, tape: tape, fitter: fitter, base: BASE, site: SITE, stage: stage, steps: n, on: on }) || {};
      ending(def);
      setStep(0);
      player.play();
      on(window, 'scroll', player.onScroll.bind(player), { passive: true });
      on(window, 'resize', refit);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead) refit(); });   // the real letters can take another line
      if (made.resize) made.resize();
      if (mq.addEventListener) on(mq, 'change', function () { player.play(); });
    }

    function ending(def) {
      var end = mk('div', 'ps-end', root), e = def.end;
      if (m.street) {
        var at = LIST.indexOf(m), after = LIST[at + 1];
        S.street.finish(end, def, { mk: mk, css: css, svg: svg, badge: badge, on: on, base: BASE, site: SITE, calm: function () { return mq.matches; }, lesson: m.lesson,
          next: after ? { href: (o.href || '#/story/') + after.id, title: after.title, still: SITE + after.still } : null,
          done: function () { markSeen(m.id); if (typeof o.onDone === 'function') o.onDone({ correct: true, story: m.id }); } });
        return;
      }
      mk('h2', '', end, e.h);
      (e.p || []).forEach(function (t) { mk('p', '', end, t); });
      ask(end, e.ask);
      if (e.hand) {
        mk('h3', '', end, 'On your camera');
        var ol = mk('ul', 'ps-keep ps-hand', end);
        e.hand.forEach(function (k) {
          var b = mk('button', 'ps-tick', mk('li', '', ol)); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
          mk('i', 'ps-box', b).setAttribute('aria-hidden', 'true'); if (k[0]) badge(k[0], b); mk('span', '', b, k[1]);
          on(b, 'click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
        });
      }
      if (e.keep) {
        mk('h3', '', end, 'Remember');
        var ul = mk('ul', 'ps-keep', end);
        e.keep.forEach(function (k) { var li = mk('li', '', ul); if (k[0]) badge(k[0], li); mk('span', '', li, k[1]); });
      }
      var a = mk('a', 'btn primary full ps-go', end, e.go[0]); a.href = e.go[1];
      if (e.also) { var b = mk('a', 'btn full ps-go', end, e.also[0]); b.href = e.also[1]; }
      var i = LIST.indexOf(m), nx = LIST[i + 1];
      var nav = mk('p', 'ps-next', end);
      var l = mk('a', '', nav, nx ? 'Next story: ' + nx.title : 'Back to Learn'); l.href = nx ? (o.href || '#/story/') + nx.id : '#/learn';
      (e.small || []).forEach(function (t) { mk('p', 'ps-small', end, t); });
    }

    // three questions from memory, one at a time; the story counts as done when all three are right
    function ask(end, qs) {
      var box = mk('div', 'ps-ask', end), at = 0;
      function show() {
        var q = qs[at]; box.innerHTML = '';
        mk('p', 'ps-n', box, 'Question ' + (at + 1) + ' of ' + qs.length);
        var h = mk('h3', '', box, q[0]); h.tabIndex = -1; if (at) h.focus({ preventScroll: true });
        var list = mk('div', 'ps-opts', box), fb = mk('p', 'ps-fb', box); fb.setAttribute('role', 'status');
        q[1].forEach(function (t, i) {
          var b = mk('button', 'ps-opt', list, t); b.type = 'button';
          b.addEventListener('click', function () {
            var right = i === q[2]; b.classList.add(right ? 'ps-right' : 'ps-wrong');
            if (!right) { b.disabled = true; fb.textContent = 'Not this one. Try another.'; return; }
            Array.prototype.forEach.call(list.children, function (x) { x.disabled = true; });
            fb.textContent = 'Right. ' + q[3];
            if (at < qs.length - 1) { var nx = mk('button', 'ps-go primary', box, 'Next question'); nx.type = 'button'; nx.addEventListener('click', function () { at++; show(); }); }
            else { mk('p', 'ps-all', box, 'All three right.'); markSeen(m.id); if (typeof o.onDone === 'function') o.onDone({ correct: true, story: m.id }); }
          });
        });
      }
      show();
    }

    return {
      destroy: function () {
        dead = true;
        off.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); off = [];
        if (io) io.disconnect();
        if (player) { if (player.raf) cancelAnimationFrame(player.raf); player.stop(); }
        if (root.parentNode) root.parentNode.removeChild(root);
      },
      get drive() { return player ? player.mode : ''; }
    };
  }

  var S = window.PocketStories = { version: '1.1.0', list: LIST, mount: mount, stories: {}, seen: seen };
})();
