/*
 * X100VI Pocket widget: buttonTest. The six-press button test, done on the real camera.
 *
 *   PocketWidgets.buttonTest.mount(el, { onDone: fn }) -> { destroy() }
 *   onDone({ correct: true, passed: n, failed: [keys] }) after the sixth answer.
 *
 * Steps, expected screens and the fix path: FACTS 3 (button test, 19:25 correction, factory roles) and page 02.
 * Keeps the last result in localStorage 'pocket-camera-buttontest' so the reader sees it next time.
 */
(function () {
  'use strict';
  var HERE = document.currentScript && document.currentScript.src;
  var P = 'w-buttonTest-';
  var KEY = 'pocket-camera-buttontest';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var FIX = 'SET UP > BUTTON/DIAL SETTING > FUNCTION (Fn) SETTING';
  var STEPS = [
    { k: 'fn1', at: ['top', [739, 158]], life: 'L', press: 'Press Fn1', where: 'On top, in front of the exposure dial.', see: 'The list of looks, C1 to C7.',
      confirmed: true, row: 'Fn1 button', set: 'SELECT CUSTOM SETTING', instead: 'From the factory Fn1 is FACE DETECTION ON/OFF.' },
    { k: 'fn2', at: ['front', [302, 159]], press: 'Press Fn2', where: 'On the front, in the centre of the viewfinder selector.', see: 'Face detection on; press again for off. Only on the screen or in the electronic finder.',
      confirmed: true, row: 'Fn2 button', set: 'FACE DETECTION ON/OFF', instead: 'From the factory Fn2 is CONTROL RING SETTING.' },
    { k: 'rear', at: ['back', [649, 148]], life: 'I', press: 'Press the rear dial', where: 'On the back, top right, under your thumb.', see: 'AUTO1, AUTO2, AUTO3.',
      row: 'Center of rear command dial', set: 'ISO AUTO SETTING', instead: 'A zoomed picture means it still has FOCUS CHECK, the factory role.' },
    { k: 'ael', at: ['back', [529, 147]], life: 'F', press: 'Focus switch on M, then press AEL/AFL', where: 'On the back, between DRIVE/DELETE and the rear dial.', see: 'The camera focuses.',
      row: 'AEL/AFL button', set: 'AF-ON', instead: 'No focus means it still has AE/AF LOCK, the factory role.' },
    { k: 'nd', at: ['front', [302, 124]], press: 'Turn the viewfinder selector and hold it', where: 'On the front, the lever round Fn2.', see: 'The ND sign, the dark filter for strong sun. Do it again to remove it.',
      row: 'Viewfinder selector (rotate and hold)', set: 'ND FILTER', instead: 'ND FILTER is the factory role here.' },
    { k: 'q', at: ['back', [769, 219]], press: 'Press Q', where: 'On the back, at the right edge, under your thumb.', see: 'The Quick Menu.',
      row: 'Q (quick menu) button', set: 'QUICK MENU', instead: 'QUICK MENU is the factory role here.' }
  ];

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  function mount(root, opts) {
    opts = opts || {};
    var i = 0, res = {};
    var last = load();
    var listeners = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    root.classList.add(P + 'root');
    function bar() {
      return '<ol class="' + P + 'bar" aria-label="Progress">' + STEPS.map(function (s, n) {
        var c = res[s.k] === true ? P + 'ok' : (res[s.k] === false ? P + 'no' : (n === i ? P + 'now' : ''));
        return '<li class="' + c + '"><span>' + (n + 1) + '</span></li>';
      }).join('') + '</ol>';
    }
    var v2 = document.documentElement.getAttribute('data-look') === 'v2';
    // new look: the app's own camera drawing, with one dot on the button to press
    function drawing(s) {
      var W = window.PocketWidgets, V = W.cameraBody && W.cameraBody.views && W.cameraBody.views[s.at[0]], x = s.at[1][0], y = s.at[1][1];
      return V ? '<svg viewBox="' + V.vb.join(' ') + '" role="img" aria-label="' + esc(s.where) + '">' + V.art + '<circle class="' + P + 'halo" cx="' + x + '" cy="' + y + '" r="38" /><circle class="' + P + 'lit" cx="' + x + '" cy="' + y + '" r="25" /></svg>'
        : '<p class="' + P + 'where">' + esc(s.where) + '</p>';
    }
    function dots() {
      return '<ol class="' + P + 'dots">' + STEPS.map(function (s, n) {
        var r = res[s.k];
        return '<li class="' + (r === true ? P + 'ok' : r === false ? P + 'no' : n === i ? P + 'now' : '') + '"><span class="sr">' + (n + 1) + ': ' + (r === true ? 'works' : r === false ? 'something else' : n === i ? 'now' : 'to do') + '</span></li>';
      }).join('') + '</ol>';
    }
    function render2() {
      var s = STEPS[i];
      root.innerHTML = '<div class="' + P + 'stage">' + drawing(s) + '</div>' + dots() +
        '<div class="' + P + 'card"><h3 tabindex="-1">' + esc(s.press) + '</h3>' +
          '<p class="' + P + 'see"><span class="sr">What should happen: </span>' + esc(s.see) + '</p>' +
          '<div class="' + P + 'ans"><button type="button" data-a="1" class="' + P + 'yes">I see it</button><button type="button" data-a="0" class="' + P + 'nope">Something else</button></div></div>' +
        (i === 0 && last ? '<p class="' + P + 'last">Last time: ' + last.passed + ' of 6 passed.</p>' : '');
    }
    if (v2 && HERE && !(window.PocketWidgets.cameraBody || {}).views) { // the drawing comes from the Camera page's file; without it, words say where the button is
      var sc = document.createElement('script'); sc.src = HERE.replace('button-test.js', 'camera-body.js');
      on(sc, 'load', function () { var st = root.querySelector('.' + P + 'stage'); if (st && i < STEPS.length) st.innerHTML = drawing(STEPS[i]); });
      document.head.appendChild(sc);
    }
    function render() {
      if (i >= STEPS.length) return summary();
      if (v2) return render2();
      var s = STEPS[i];
      root.innerHTML = bar() +
        '<div class="' + P + 'card ' + P + 'in">' +
          '<h3>' + (s.life ? '<span class="' + P + 'b ' + P + 'b-' + s.life + '">' + s.life + '</span>' : '') + esc(s.press) + '</h3>' +
          '<p class="' + P + 'n">Press <span class="' + P + 'num">' + (i + 1) + '/6</span> \u00b7 ' + (s.confirmed ? '<span class="' + P + 'tag">Confirmed on your camera</span>' : '<span class="' + P + 'tag ' + P + 'tag-test">Test this one</span>') + '</p>' +
          '<p class="' + P + 'where">' + esc(s.where) + '</p>' +
          '<p class="' + P + 'see"><b>What should happen</b>' + esc(s.see) + '</p>' +
          '<div class="' + P + 'ans"><button type="button" data-a="1" class="' + P + 'yes">I see it</button><button type="button" data-a="0" class="' + P + 'nope">Something else</button></div>' +
        '</div>' +
        (i === 0 && last ? '<p class="' + P + 'last">Last time: ' + last.passed + ' of 6 passed.</p>' : '');
    }
    function summary() {
      var failed = STEPS.filter(function (s) { return res[s.k] === false; });
      var passed = 6 - failed.length;
      save({ passed: passed, failed: failed.map(function (s) { return s.k; }) });
      root.innerHTML = (v2 ? dots() : bar()) +
        '<div class="' + P + 'card ' + P + 'in">' +
          '<h3' + (v2 ? ' tabindex="-1"' : '') + '>' + (failed.length ? passed + ' of 6 work as planned' : 'All six work. Your buttons are ready.') + '</h3>' +
          (failed.length ?
            '<p>To fix one: press MENU/OK, then use the focus stick:</p><p class="' + P + 'path">' + esc(FIX) + '</p>' +
            '<ul class="' + P + 'fix">' + failed.map(function (s) {
              return '<li><b>' + esc(s.row) + '</b>: ' + esc(s.set) + '. <span>' + esc(s.instead) + '</span></li>';
            }).join('') + '</ul><p>Then test that press again.</p>'
            : '<p>Only Fn1 and Fn2 were confirmed from the settings file. Now the other four are checked too.</p>') +
          '<button type="button" class="' + P + 'again" data-act="again">Test again</button>' +
        '</div>';
      if (typeof opts.onDone === 'function') opts.onDone({ correct: true, passed: passed, failed: failed.map(function (s) { return s.k; }) });
    }
    on(root, 'click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a != null) { res[STEPS[i].k] = b.dataset.a === '1'; i++; render(); var f = root.querySelector(v2 ? 'h3' : 'button'); if (f) f.focus({ preventScroll: true }); }
      if (b.dataset.act === 'again') { i = 0; res = {}; last = load(); render(); }
    });
    render();
    return {
      destroy: function () {
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.buttonTest = { mount: mount };
})();
