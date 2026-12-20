/*
 * X100VI Pocket widget: cameraTop. The shared camera model (site/camera/, PocketCamera) with a lesson goal:
 * find a control, or set the A LIFE values in order.
 *
 *   PocketWidgets.cameraTop.mount(el, {
 *     mode: 'explore' | 'simulator',             default 'explore'
 *     control: 'fn1',                            control selected at start
 *     steps: [                                   done in order; each needs a control, a state, or both
 *       { say: 'Tap Fn1.', control: 'fn1' },
 *       { say: 'Pick C4.', state: { look: 'C4' } }
 *     ],
 *     onDone: fn                                 called once with { correct: true }
 *   }) -> { destroy() }
 *
 * State keys as PocketCamera.getState() returns them: aperture ('8', '2'), look ('C1'), iso ('AUTO1'),
 * focus ('M', 'C', 'S'), exposure ('0', '+1/3', '+1'). The module loads itself from ../../camera/ if
 * the app has not loaded it yet. No changes to the camera module.
 */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  var P = 'w-cameraTop-';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var loading = null;
  function loadCamera() {
    if (window.PocketCamera) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var href = new URL('../../camera/pocket-camera.css', BASE).href;
      if (!document.querySelector('link[href="' + href + '"]') && !document.querySelector('link[href$="camera/pocket-camera.css"]')) {
        var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = href; document.head.appendChild(css);
      }
      var js = document.createElement('script'); js.src = new URL('../../camera/pocket-camera.js', BASE).href;
      js.onload = function () { res(); };
      js.onerror = function () { loading = null; rej(new Error('camera module')); };
      document.head.appendChild(js);
    });
    return loading;
  }

  function mount(root, opts) {
    opts = opts || {};
    var steps = opts.steps || [];
    var si = 0, done = false, cam = null, dead = false;
    var listeners = [], timers = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    root.classList.add(P + 'root');
    root.innerHTML = (steps.length ? '<div class="' + P + 'goal" aria-live="polite"></div>' : '') +
      '<div class="' + P + 'cam"><p class="' + P + 'wait">Loading the camera\u2026</p></div>';
    var goalEl = root.querySelector('.' + P + 'goal');
    var host = root.querySelector('.' + P + 'cam');

    function selected() {
      var e = host.querySelector('.pc-hls .pc-hl.pc-on');
      return e ? e.getAttribute('data-for') : null;
    }
    function met(step) {
      if (step.control && selected() !== step.control) return false;
      if (step.state) {
        var s = cam.getState();
        for (var k in step.state) if (String(s[k]) !== String(step.state[k])) return false;
      }
      return true;
    }
    function show(msg) {
      if (!goalEl) return;
      if (done) {
        goalEl.className = P + 'goal ' + P + 'good';
        goalEl.innerHTML = '<p><b>Done.</b> ' + esc(opts.doneText || 'Now do it on your own camera.') + '</p>';
        return;
      }
      var st = steps[si];
      goalEl.className = P + 'goal';
      goalEl.innerHTML = '<ol class="' + P + 'dots" aria-hidden="true">' + steps.map(function (s, i) {
        return '<li class="' + (i < si ? P + 'ok' : (i === si ? P + 'now' : '')) + '"></li>';
      }).join('') + '</ol>' +
        '<p class="' + P + 'say">' + (steps.length > 1 ? '<span>' + (si + 1) + ' of ' + steps.length + '</span> ' : '') + esc(st.say) + '</p>' +
        (msg ? '<p class="' + P + 'fb">' + esc(msg) + '</p>' : '');
    }
    function check() {
      if (done || !cam || !steps.length) return;
      var advanced = false;
      while (si < steps.length && met(steps[si])) { si++; advanced = true; }
      if (si >= steps.length) {
        done = true; show();
        if (typeof opts.onDone === 'function') opts.onDone({ correct: true });
      } else if (advanced) show('Yes.');
    }
    function soon() { timers.push(setTimeout(check, 60)); }

    loadCamera().then(function () {
      if (dead) return;
      host.innerHTML = '';
      cam = window.PocketCamera.mount(host, { mode: opts.mode === 'simulator' ? 'simulator' : 'explore', switcher: false });
      if (opts.control) {
        var b = host.querySelector('.pc-hit[data-ctl="' + opts.control + '"]');
        if (b) b.click();
      }
      ['click', 'pointerup', 'keyup', 'change'].forEach(function (ev) { on(host, ev, soon); });
      show();
      check();
    }, function () {
      host.innerHTML = '<p class="' + P + 'wait">The camera could not load. Open the Camera tab once while online, then come back.</p>';
    });

    return {
      destroy: function () {
        dead = true;
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        timers.forEach(clearTimeout);
        if (cam) { cam.destroy(); cam = null; }
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.cameraTop = { mount: mount };
})();
