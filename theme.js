/* X100VI Pocket: choose the ground before first paint. Night (default), Day (sun), Auto (follows the iPhone's appearance).
   Load synchronously in <head>, before the stylesheets. Exposes window.PocketTheme.get() and .set('night' | 'day' | 'auto'). */
(function () {
  var KEY = 'x100vi-theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function read() {
    var v = 'night';
    try { v = localStorage.getItem(KEY) || 'night'; } catch (e) { /* private mode: stay on night */ }
    return v === 'day' || v === 'auto' ? v : 'night';
  }
  function apply(pref) {
    var ground = pref === 'auto' ? (mq && mq.matches ? 'day' : 'night') : pref;
    root.setAttribute('data-theme', ground);
    root.setAttribute('data-theme-pref', pref);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', ground === 'day' ? '#F4F1EA' : '#100F0E');
    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute('content', ground === 'day' ? 'light' : 'dark');
  }
  apply(read());
  if (mq) {
    var onChange = function () { if (read() === 'auto') apply('auto'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
  window.PocketTheme = {
    get: read,
    set: function (pref) {
      if (pref !== 'night' && pref !== 'day' && pref !== 'auto') return;
      try { localStorage.setItem(KEY, pref); } catch (e) { /* not saved, still applied */ }
      apply(pref);
    },
  };
})();
