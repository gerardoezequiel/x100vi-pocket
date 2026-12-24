/* Altair: iPhone viewfinder practice. PocketWidgets.iphoneFinder.mount(el, options) -> { destroy() }.
   options.mode: "focus" (tap sets focus and brightness), "lock" (touch and hold, then wait for the person),
   "exposure" (a white wall: brighter until it is white, not grey).
   Plain JS, CSP-safe (no inline styles in markup, no eval), transform and opacity only, nothing loops.
   The drawing is a model of what the screen does, not a photograph; Apple's words come from the lesson's sources. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function fill(e, a, kids) {
    var k, v;
    if (a) for (k in a) {
      v = a[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }
  function h(t, a, k) { return fill(document.createElement(t), a, k); }
  function s(t, a, k) { return fill(document.createElementNS(NS, t), a, k); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ---- the viewfinder is 300 x 225 (4:3), inside a phone held sideways ---- */
  var VW = 300, VH = 225, OX = 22, OY = 14;

  /* one palette per exposure: exposed for the sun, the phone's own guess, exposed for the shade */
  var LANE = {
    dark: { sky: '#A9BDC9', sun: '#D8C6A2', win: '#6E5236', shade: '#24201C', arch: '#0B0A09', tile: '#100E0C', grd: '#BBA582', grs: '#1E1B17', robe: '#16130F' },
    mid: { sky: '#CFE0E8', sun: '#EADCC0', win: '#8F6D49', shade: '#463F37', arch: '#1C1916', tile: '#2A2520', grd: '#D4C09E', grs: '#3A332C', robe: '#3D4A5C' },
    light: { sky: '#F6F9FA', sun: '#FBF7EE', win: '#C8A784', shade: '#8E8170', arch: '#4C433A', tile: '#6F6355', grd: '#F3EADA', grs: '#7D7062', robe: '#6B86A8' }
  };

  /* the new look: the same three exposures in tones of ink */
  var INK = {
    dark: { sky: '#8FA3DB', sun: '#B9C6EC', win: '#5B74C4', shade: '#081236', arch: '#03081C', tile: '#050B25', grd: '#A3B3E3', grs: '#070F2E', robe: '#0A1538' },
    mid: { sky: '#F2F5F7', sun: '#DCE4F6', win: '#8497D6', shade: '#2B418F', arch: '#0B1B55', tile: '#152766', grd: '#C6D1EF', grs: '#20347F', robe: '#7F93D4' },
    light: { sky: '#FBFCFE', sun: '#F4F7FC', win: '#BCC8EC', shade: '#8496CE', arch: '#42579F', tile: '#6B7EBD', grd: '#E9EEFA', grs: '#7486C2', robe: '#E4EAF9' }
  };
  function v2() { return document.documentElement.getAttribute('data-look') === 'v2'; }

  function laneScene(p) {
    return s('g', null, [
      s('rect', { x: 0, y: 0, width: VW, height: VH, fill: p.sun }),
      s('rect', { x: 0, y: 0, width: VW, height: 34, fill: p.sky }),
      s('rect', { x: 34, y: 70, width: 40, height: 54, fill: p.win }),
      s('rect', { x: 102, y: 70, width: 40, height: 54, fill: p.win }),
      s('rect', { x: 170, y: 0, width: 130, height: 188, fill: p.shade }),
      s('path', { d: 'M196 188 V96 a39 39 0 0 1 78 0 V188 Z', fill: p.arch }),
      s('path', { d: 'M206 188 l10 -30 h38 l10 30 Z', fill: p.tile }),
      s('rect', { x: 0, y: 188, width: VW, height: 37, fill: p.grd }),
      s('path', { d: 'M150 188 L300 188 L300 225 L118 225 Z', fill: p.grs })
    ]);
  }
  function mark(p) {
    /* someone who walks by is a round mark, its foot at 0,0 */
    return s('g', null, [
      s('ellipse', { cx: 0, cy: 0, rx: 13, ry: 3, fill: p.grs }),
      s('circle', { cx: 0, cy: -34, r: 15, fill: p.robe, stroke: v2() ? '#0A1740' : '#2B211A', 'stroke-width': 3 })
    ]);
  }

  /* the white wall in Essaouira: its brightness follows the exposure, its texture goes when it burns out */
  function wallTone(ev) { return 0.66 + 0.4 * ev; }
  function grey(L, warm) { var n = Math.round(clamp(L, 0, 1) * 255); if (v2()) return 'rgb(' + Math.round(n - (255 - n) * 0.12) + ',' + Math.round(n - (255 - n) * 0.08) + ',' + n + ')'; return 'rgb(' + n + ',' + Math.round(n * 0.985) + ',' + Math.round(n * (warm ? 0.94 : 0.97)) + ')'; }

  function phone(svg, sh) {
    svg.appendChild(s('rect', { class: 'w-iphone-body', x: 1, y: 1, width: 398, height: 251, rx: 30 }));
    var vf = s('g', { class: 'w-iphone-vf', transform: 'translate(' + OX + ' ' + OY + ')', tabindex: 0, role: 'button' });
    vf.appendChild(s('clipPath', { id: sh.id + 'c' }, s('rect', { width: VW, height: VH, rx: 6 })));
    var clip = s('g', { 'clip-path': 'url(#' + sh.id + 'c)' });
    vf.appendChild(clip);
    vf.appendChild(s('rect', { class: 'w-iphone-vfedge', width: VW, height: VH, rx: 6 }));
    svg.appendChild(vf);
    var shut = s('g', { class: 'w-iphone-shut', role: 'button', tabindex: 0, 'aria-label': 'Shutter', transform: 'translate(363 126)' }, [
      s('circle', { r: 30, fill: 'transparent' }), s('circle', { class: 'ring', r: 24 }), s('circle', { class: 'disc', r: 18 })
    ]);
    svg.appendChild(shut);
    return { vf: vf, clip: clip, shut: shut };
  }

  function tasks(sh, items, onDone) {
    var ul = h('ul', { class: 'w-iphone-tasks', 'aria-label': 'Try this' }), map = {}, n = 0, fired = false;
    items.forEach(function (it) {
      var li = h('li', null, [h('span', { class: 'w-iphone-tick', 'aria-hidden': 'true' }), h('span', { text: it.text }), h('span', { class: 'w-iphone-sr', text: ' (not done yet)' })]);
      map[it.id] = li; ul.appendChild(li);
    });
    return {
      el: h('div', { class: 'w-iphone-try' }, ul),
      done: function (id) {
        var li = map[id];
        if (!li || li.className === 'done') return;
        li.className = 'done'; n++; li.lastChild.textContent = ' (done)';
        sh.say('Done: ' + li.children[1].textContent);
        if (n === items.length && !fired) { fired = true; if (typeof onDone === 'function') { try { onDone({ correct: true }); } catch (e) { /* host */ } } }
      },
      isDone: function (id) { return map[id] && map[id].className === 'done'; }
    };
  }

  W.iphoneFinder = {
    mount: function (root, opt) {
      opt = opt || {};
      var mode = opt.mode === 'lock' || opt.mode === 'exposure' ? opt.mode : 'focus';
      var LOCK = opt.lockLabel || 'AE/AF Lock';
      root.textContent = '';
      var offs = [], timers = [];
      function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); }
      function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
      var box = h('div', { class: 'w-iphone w-iphone-finder' });
      var live = h('p', { class: 'w-iphone-say', role: 'status', 'aria-live': 'polite' });
      var sh = { id: 'wif' + Math.random().toString(36).slice(2, 7), say: function (t) { live.textContent = t; } };
      var svg = s('svg', { class: 'w-iphone-svg', viewBox: '0 0 400 253' });
      var ph = phone(svg, sh);
      var roll = h('div', { class: 'w-iphone-roll', 'aria-label': 'Your photos' });
      box.appendChild(svg);
      root.appendChild(box);

      /* layers */
      var layers = {}, walkers = [];
      function sceneFor(key) {
        var g = s('g', { class: 'w-iphone-layer' });
        if (mode === 'exposure') return g;
        g.appendChild(laneScene((v2() ? INK : LANE)[key]));
        if (mode === 'lock') { var w = s('g', { class: 'w-iphone-walker home' }, mark((v2() ? INK : LANE)[key])); g.appendChild(s('g', { transform: 'translate(0 192)' }, w)); walkers.push(w); }
        return g;
      }
      var wall = null;
      if (mode === 'exposure') {
        wall = { g: s('g') };
        wall.face = s('rect', { width: VW, height: VH });
        wall.tex = s('g', { class: 'w-iphone-layer', fill: 'none', stroke: v2() ? '#3D55B0' : '#8E8676', 'stroke-width': v2() ? 2.4 : 1.2, 'stroke-linecap': 'round' }, [
          s('path', { d: 'M18 40 q14 6 22 18 M60 150 q10 -8 26 -6 M250 30 q-8 12 -4 26 M226 196 q12 -6 30 2 M120 20 q4 10 16 12' }),
          s('path', { d: 'M0 206 H300 M0 212 H300', 'stroke-width': v2() ? 2.4 : 1.6 })
        ]);
        wall.door = s('g', null, [
          s('path', { d: 'M110 225 V96 a40 40 0 0 1 80 0 V225 Z', fill: v2() ? '#0B2A8A' : '#1F5F8B' }),
          s('path', { d: 'M150 225 V58', stroke: v2() ? '#0A1740' : '#174A6C', 'stroke-width': 2 }),
          s('circle', { cx: 162, cy: 150, r: 3, fill: v2() ? '#F2F5F7' : '#D9A441' })
        ]);
        wall.g.appendChild(wall.face); wall.g.appendChild(wall.tex); wall.g.appendChild(wall.door);
        ph.clip.appendChild(wall.g);
      } else {
        layers.mid = sceneFor('mid'); layers.dark = sceneFor('dark'); layers.light = sceneFor('light');
        ph.clip.appendChild(layers.mid); ph.clip.appendChild(layers.dark); ph.clip.appendChild(layers.light);
      }
      var sq = s('rect', { class: 'w-iphone-sq', width: 44, height: 44, rx: 2 });
      var sun = s('g', { class: 'w-iphone-sun' }, [s('circle', { r: 5 }), s('path', { d: 'M0 -11 V-8 M0 8 V11 M-11 0 H-8 M8 0 H11 M-8 -8 l2 2 M6 6 l2 2 M-8 8 l2 -2 M6 -6 l2 -2', stroke: '#FFD60A', 'stroke-width': 2 })]);
      var lock = s('g', { class: 'w-iphone-lock', transform: 'translate(' + (VW / 2) + ' 20)' }, [s('rect', { x: -66, y: -14, width: 132, height: 28, rx: 4 }), s('text', { 'text-anchor': 'middle', y: 6, text: LOCK })]);
      var flash = s('rect', { class: 'w-iphone-flash', width: VW, height: VH });
      ph.clip.appendChild(sq); ph.clip.appendChild(sun); ph.clip.appendChild(lock); ph.clip.appendChild(flash);

      /* exposure state: ev = where the phone measured + your nudge */
      var meter = 0, bias = 0, locked = false, tapped = null;
      function paint() {
        var ev = clamp(meter + bias, -2, 2);
        if (mode === 'exposure') {
          var L = wallTone(ev);
          wall.face.setAttribute('fill', grey(L, true));
          wall.tex.style.opacity = v2() ? (ev > 0.8 ? '0' : '1') : String(clamp((1.02 - L) / 0.1, 0, 1)); // new look: the cracks are there for as long as the answer is right
        } else {
          var e = clamp(ev / 1.4, -1, 1);
          layers.dark.style.opacity = String(clamp(-e, 0, 1));
          layers.light.style.opacity = String(clamp(e, 0, 1));
        }
        return ev;
      }
      function zoneAt(x, y) {
        if (mode === 'exposure') return { ev: 0, name: 'the wall' };
        if (y < 34 && x < 170) return { ev: -0.9, name: 'the sky' };
        if (x >= 196 && x <= 274 && y >= 60 && y <= 188) return { ev: 1.3, name: 'the doorway' };
        if (x >= 170 && y < 188) return { ev: 0.8, name: 'the shaded wall' };
        if (y >= 188) return { ev: x > 140 ? 0.7 : -0.4, name: 'the ground' };
        return { ev: -0.5, name: 'the sunlit wall' };
      }
      function place(x, y) {
        sq.setAttribute('x', clamp(x - 22, 2, VW - 46)); sq.setAttribute('y', clamp(y - 22, 2, VH - 46));
        sun.setAttribute('transform', 'translate(' + clamp(x + 34, 12, VW - 12) + ' ' + clamp(y, 12, VH - 12) + ')');
        sq.classList.add('on'); sun.classList.add('on');
      }
      function pt(ev) {
        var r = svg.getBoundingClientRect(), k = 400 / r.width;
        return { x: (ev.clientX - r.left) * k - OX, y: (ev.clientY - r.top) * k - OY };
      }

      /* ---- tasks per mode ---- */
      var T;
      if (mode === 'focus') T = tasks(sh, [{ id: 'door', text: 'Tap the dark doorway' }, { id: 'wall', text: 'Now tap the sunlit wall' }], opt.onDone);
      else if (mode === 'lock') T = tasks(sh, [{ id: 'lock', text: 'Touch and hold the doorway until ' + LOCK + ' shows' }, { id: 'shot', text: 'Start the walk, then press the shutter when the disc is in the doorway' }], opt.onDone);
      else T = tasks(sh, [{ id: 'grey', text: 'Tap the wall' }, { id: 'white', text: 'Slide up until the wall is white and its cracks still show' }], opt.onDone);

      function tapAt(x, y, hold) {
        if (x < 0 || y < 0 || x > VW || y > VH) return;
        var z = zoneAt(x, y);
        tapped = z; place(x, y);
        if (!hold && locked) { locked = false; lock.classList.remove('on'); }
        meter = z.ev; bias = 0; if (rng) { rng.value = '0'; showVal(); }
        var ev = paint();
        if (mode === 'focus') {
          sh.say('Focus and brightness set on ' + z.name + '.');
          if (z.name === 'the doorway') T.done('door');
          else if (T.isDone('door') && (z.name === 'the sunlit wall' || z.name === 'the sky')) T.done('wall');
        } else if (mode === 'exposure') {
          sh.say('Grey, not white.');
          T.done('grey');
        } else if (hold) {
          locked = true; lock.classList.add('on');
          sh.say(LOCK + ' on ' + z.name + '. Focus and brightness stay put.');
          if (z.name === 'the doorway') { T.done('lock'); startBtn.disabled = false; }
        } else {
          sh.say('Focus set on ' + z.name + '. Touch and hold to lock it.');
        }
        return ev;
      }

      /* touch, and touch and hold (lock mode) */
      var holdT = null, downAt = null;
      on(ph.vf, 'pointerdown', function (ev) {
        if (ev.button > 0) return;
        downAt = pt(ev);
        if (mode === 'lock') holdT = later(function () { holdT = null; if (downAt) { tapAt(downAt.x, downAt.y, true); downAt = null; } }, 600);
      });
      on(ph.vf, 'pointerup', function () {
        if (holdT) { clearTimeout(holdT); holdT = null; }
        if (downAt) { tapAt(downAt.x, downAt.y, false); downAt = null; }
      });
      on(ph.vf, 'pointerleave', function () { if (holdT) { clearTimeout(holdT); holdT = null; } downAt = null; });
      on(ph.vf, 'contextmenu', function (ev) { ev.preventDefault(); });
      ph.vf.setAttribute('aria-label', mode === 'exposure' ? 'Viewfinder: a white wall with a blue door. Press Enter to tap the wall.' : 'Viewfinder: a sunlit wall on the left, a dark doorway on the right. Press Enter to tap the doorway, W for the wall' + (mode === 'lock' ? ', L to touch and hold the doorway.' : '.'));
      on(ph.vf, 'keydown', function (ev) {
        var k = ev.key;
        if (k === 'Enter' || k === ' ') { ev.preventDefault(); if (mode === 'exposure') tapAt(60, 60, false); else tapAt(235, 140, false); }
        else if (k === 'w' || k === 'W') tapAt(80, 150, false);
        else if ((k === 'l' || k === 'L') && mode === 'lock') tapAt(235, 140, true);
      });

      /* exposure slider (exposure mode) */
      var rng = null;
      function showVal() { /* no number: Apple gives no range for this control */ }
      if (mode === 'exposure') {
        var rid = sh.id + 'r';
        rng = h('input', { type: 'range', id: rid, min: -2, max: 2, step: 0.1, value: 0 });
        box.appendChild(h('div', { class: 'w-iphone-range' }, [h('div', { class: 'w-iphone-rhead' }, [h('label', { class: 'w-iphone-lab', for: rid, text: opt.exposureLabel || 'Exposure' })]), rng]));
        showVal();
        on(rng, 'input', function () {
          if (!tapped) tapAt(60, 60, false);
          bias = +rng.value; showVal();
          var ev = paint();
          if (ev >= 0.5 && ev <= 0.8) { sh.say('White, and the cracks still show.'); if (T.isDone('grey')) T.done('white'); }
          else if (ev > 0.8) sh.say('Too far: the cracks are gone. Come back a little.');
          else sh.say('Still grey.');
        });
      }

      /* the walk and the shutter (lock mode) */
      var startBtn = null, walking = false, steps = [];
      var X0 = 340, X1 = -40;
      function walkerX() {
        var w = walkers[0], m = window.getComputedStyle(w).transform;
        if (!m || m === 'none') return X0;
        var v = m.match(/matrix\(([^)]+)\)/);
        return v ? +v[1].split(',')[4] : X0;
      }
      function setWalk(x, animate) {
        walkers.forEach(function (w) { w.classList.toggle('home', !animate); w.style.transform = 'translate(' + x + 'px, 0px)'; });
      }
      function walk() {
        if (walking) return;
        walking = true; startBtn.disabled = true;
        setWalk(X0, false);
        steps.forEach(clearTimeout); steps = [];
        if (mq.matches) {
          var n = 9;
          for (var i = 1; i <= n; i++) (function (i) { steps.push(later(function () { setWalk(X0 + (X1 - X0) * i / n, false); }, i * 420)); })(i);
          steps.push(later(endWalk, (n + 1) * 420));
        } else {
          walkers[0].getBoundingClientRect();
          later(function () { setWalk(X1, true); }, 30);
          steps.push(later(endWalk, 4500));
        }
        sh.say('The disc is moving towards the doorway.');
      }
      function endWalk() { walking = false; startBtn.disabled = false; startBtn.textContent = 'Again'; }
      if (mode === 'lock') {
        setWalk(X0, false);
        startBtn = h('button', { type: 'button', text: 'Start the walk', disabled: true });
        on(startBtn, 'click', walk);
        var holdBtn = h('button', { type: 'button', text: 'Touch and hold the doorway' });
        on(holdBtn, 'click', function () { tapAt(235, 140, true); });
        box.appendChild(h('div', { class: 'w-iphone-row' }, [holdBtn, startBtn]));
      }

      function shoot() {
        if (!mq.matches) { flash.classList.add('on'); later(function () { flash.classList.remove('on'); }, 90); }
        var th = s('svg', { viewBox: '0 0 ' + VW + ' ' + VH, 'aria-hidden': 'true' });
        th.appendChild(ph.clip.cloneNode(true));
        Array.prototype.forEach.call(th.querySelectorAll('.w-iphone-sq, .w-iphone-sun, .w-iphone-lock, .w-iphone-flash'), function (n) { n.parentNode.removeChild(n); });
        if (mode === 'lock') {
          var x = walkerX();
          Array.prototype.forEach.call(th.querySelectorAll('.w-iphone-walker'), function (w) { w.classList.add('home'); w.style.transform = 'translate(' + x + 'px, 0px)'; });
          var inDoor = x >= 210 && x <= 262 && walking;
          if (inDoor) th.setAttribute('class', 'good');
          if (inDoor && locked && T.isDone('lock')) { sh.say('In the doorway, sharp and bright.'); T.done('shot'); }
          else if (!walking) sh.say(locked ? 'Start the walk first.' : 'Lock on the doorway first.');
          else sh.say(x > 262 ? 'Too early: wait for the doorway.' : x < 210 ? 'Too late: it has passed.' : 'Lock on the doorway first.');
        } else sh.say('Photo taken.');
        roll.insertBefore(th, roll.firstChild);
        while (roll.children.length > 4) roll.removeChild(roll.lastChild);
      }
      on(ph.shut, 'click', shoot);
      on(ph.shut, 'keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); shoot(); } });

      paint();
      box.appendChild(roll);
      box.appendChild(T.el);
      box.appendChild(live);
      return {
        destroy: function () {
          offs.forEach(function (f) { f(); }); timers.forEach(clearTimeout); steps.forEach(clearTimeout);
          offs = []; timers = []; steps = [];
          if (box.parentNode) box.parentNode.removeChild(box);
        }
      };
    }
  };
})();
