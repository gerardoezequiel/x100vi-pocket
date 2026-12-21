/*
 * X100VI Pocket widget: cameraTour. Get to know the whole camera in three layers, simple first, details on tap:
 * Controls (cameraBody, every physical control), Screen (cameraScreen, shooting and playback),
 * Settings (menuMap, every photo setting with search). Progress per layer is kept on the phone.
 *
 *   PocketWidgets.cameraTour.mount(el, {
 *     layer: 'controls' | 'screen' | 'settings',   first layer (default 'controls')
 *     open: 'q'                                    the item shown at start in that layer (ids from the layer's list())
 *     onDone: fn                                   called once with { correct: true } when the first layer
 *                                                  reaches its explored goal (8 items) or a find-it round ends
 *   }) -> { destroy() }
 *
 * Loads camera-body, camera-screen and menu-map (.js and .css) from this folder; all are in offline-files.json.
 */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  var P = 'w-cameraTour-';
  var LAYERS = [
    { id: 'controls', name: 'Controls', widget: 'cameraBody', file: 'camera-body', opts: { tour: true }, open: 'control',
      intro: 'Every button, dial and door. Tap one: what it does, your setting, and what else it can do.' },
    { id: 'screen', name: 'Screen', widget: 'cameraScreen', file: 'camera-screen', opts: {}, open: 'item',
      intro: 'Everything the screen shows, while you shoot and when you look back.' },
    { id: 'settings', name: 'Settings', widget: 'menuMap', file: 'menu-map', opts: { tour: true, tab: 'iq' }, open: 'open',
      intro: 'Every photo setting, tab by tab: yours, why, and when to change it.' }
  ];
  var loaded = {};
  function load(kind, file) {
    var url = new URL(file + '.' + kind, BASE).href;
    if (loaded[url]) return loaded[url];
    loaded[url] = new Promise(function (res, rej) {
      var el;
      if (kind === 'css') {
        if (document.querySelector('link[href="' + url + '"]')) return res();
        el = document.createElement('link'); el.rel = 'stylesheet'; el.href = url;
      } else {
        el = document.createElement('script'); el.src = url;
      }
      el.onload = function () { res(); };
      el.onerror = function () { delete loaded[url]; rej(new Error(file)); };
      document.head.appendChild(el);
    });
    return loaded[url];
  }
  function seenCount(key) { try { return JSON.parse(localStorage.getItem(key) || '[]').length; } catch (e) { return 0; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function mount(root, opts) {
    opts = opts || {};
    var cur = LAYERS.filter(function (l) { return l.id === opts.layer; })[0] || LAYERS[0];
    var inner = null, dead = false, done = false;
    var listeners = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    root.classList.add(P + 'root');
    root.innerHTML = '<div class="' + P + 'seg" role="tablist" aria-label="Camera tour">' + LAYERS.map(function (l) {
      return '<button type="button" role="tab" data-layer="' + l.id + '"><span>' + l.name + '</span><b data-count="' + l.id + '">\u2013</b></button>';
    }).join('') + '</div><p class="' + P + 'intro" aria-live="polite"></p><div class="' + P + 'host"><p class="' + P + 'wait">Loading\u2026</p></div>';
    var host = root.querySelector('.' + P + 'host');
    var intro = root.querySelector('.' + P + 'intro');

    function counts() {
      if (dead) return; // a part that loads after the reader has left
      LAYERS.forEach(function (l) {
        var w = window.PocketWidgets && window.PocketWidgets[l.widget];
        var el = root.querySelector('[data-count="' + l.id + '"]');
        if (w && w.total && w.key) el.textContent = pad(seenCount(w.key)) + '/' + w.total();
      });
    }
    function show(layer) {
      cur = layer;
      root.querySelectorAll('[data-layer]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.layer === layer.id)); });
      intro.textContent = layer.intro;
      if (inner) { inner.destroy(); inner = null; }
      host.innerHTML = '<p class="' + P + 'wait">Loading\u2026</p>';
      Promise.all([load('css', layer.file), load('js', layer.file)]).then(function () {
        if (dead || cur !== layer) return;
        host.innerHTML = '';
        var o = {}; for (var k in layer.opts) o[k] = layer.opts[k];
        if (opts.open) { o[layer.open] = opts.open; opts.open = null; }
        o.onProgress = function () { counts(); };
        o.onDone = function () { if (!done) { done = true; if (typeof opts.onDone === 'function') opts.onDone({ correct: true }); } };
        inner = window.PocketWidgets[layer.widget].mount(host, o);
        counts();
      }, function () {
        if (!dead) host.innerHTML = '<p class="' + P + 'wait">This part could not load. Open the app once while online, then try again.</p>';
      });
    }
    on(root, 'click', function (e) {
      var b = e.target.closest('[data-layer]'); if (!b || !root.contains(b)) return;
      var l = LAYERS.filter(function (x) { return x.id === b.dataset.layer; })[0];
      if (l && l !== cur) show(l);
    });
    // load all three in the background so every count shows
    LAYERS.forEach(function (l) { load('js', l.file).then(counts, function () { /* shown when opened */ }); });
    show(cur);

    return {
      destroy: function () {
        dead = true;
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        if (inner) inner.destroy();
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.cameraTour = { mount: mount };
})();
