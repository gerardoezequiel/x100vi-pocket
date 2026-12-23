/* X100VI Pocket: choose the ground before first paint. Night (default), Day (sun), Auto (follows the iPhone's appearance).
   Load synchronously in <head>, before the stylesheets. Exposes window.PocketTheme.get() and .set('night' | 'day' | 'auto'). */
(function () {
  var KEY = 'x100vi-theme', LOOK = 'x100vi-look';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function read() {
    var v = 'night';
    try { v = localStorage.getItem(KEY) || 'night'; } catch (e) { /* private mode: stay on night */ }
    return v === 'day' || v === 'auto' ? v : 'night';
  }
  /* The new look (look/look.css): off unless this phone chose it. */
  function look() {
    try { return localStorage.getItem(LOOK) === 'v2' ? 'v2' : 'v1'; } catch (e) { return 'v1'; }
  }
  function applyLook(v) { if (v === 'v2') root.setAttribute('data-look', 'v2'); else root.removeAttribute('data-look'); }
  function apply(pref) {
    var ground = pref === 'auto' ? (mq && mq.matches ? 'day' : 'night') : pref;
    root.setAttribute('data-theme', ground);
    root.setAttribute('data-theme-pref', pref);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', root.getAttribute('data-look') === 'v2' ? (ground === 'day' ? '#F2F5F7' : '#0A1740') : (ground === 'day' ? '#F4F1EA' : '#100F0E'));
    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute('content', ground === 'day' ? 'light' : 'dark');
  }
  applyLook(look());
  apply(read());
  try { if (!localStorage.length && /^(#\/?(today)?)?$/.test(location.hash)) root.classList.add('w-hello-wait'); } catch (e) { /* no storage: no first run */ } // app.js takes it off before the first screen
  if (mq) {
    var onChange = function () { if (read() === 'auto') apply('auto'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
  /* Opening: the camera's top plate wakes, lifts away and shows Today. At most once per launch (sessionStorage), only on the
     start route, never under reduced motion, never under automation unless ?intro=1. It never takes a click: pointer-events none
     (design.css), a tap anywhere ends it early, and a timer removes it at 1.6 s whatever happens. Styling and motion: design.css. */
  (function opening() {
    var FLAG = 'x100vi-opened', LIFE = ['A', 'L', 'I', 'F', 'E'];
    try {
      var q = location.search || '';
      if (/[?&]intro=0\b/.test(q)) return;
      var forced = /[?&]intro=1\b/.test(q);
      if (!forced && navigator.webdriver) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var h = location.hash;
      if (h && h !== '#' && h !== '#/' && h !== '#/today') return;
      if (!forced && sessionStorage.getItem(FLAG)) return;
      sessionStorage.setItem(FLAG, '1');
    } catch (e) { return; }
    var box = document.createElement('div');
    box.className = 'pk-open';
    box.setAttribute('aria-hidden', 'true');
    var plate = document.createElement('div');
    plate.className = 'pk-plate';
    var name = document.createElement('div');
    name.className = 'pk-name';
    name.textContent = 'ALTAIR';
    var life = document.createElement('div');
    life.className = 'pk-life';
    LIFE.forEach(function (c, i) {
      var b = document.createElement('span');
      b.className = 'pk-b pk-' + c;
      b.textContent = c;
      b.style.setProperty('--i', String(i));
      life.appendChild(b);
    });
    plate.appendChild(name);
    plate.appendChild(life);
    box.appendChild(plate);
    var done = false;
    function end() {
      if (done) return;
      done = true;
      document.removeEventListener('pointerdown', skip, true);
      document.removeEventListener('keydown', skip, true);
      if (box.parentNode) box.parentNode.removeChild(box);
    }
    function skip() {
      if (done) return;
      box.classList.add('pk-skip');
      setTimeout(end, 200);
    }
    plate.addEventListener('animationend', function (e) { if (e.animationName === 'pk-lift') end(); });
    document.addEventListener('pointerdown', skip, { capture: true, passive: true });
    document.addEventListener('keydown', skip, { capture: true, passive: true });
    setTimeout(end, 1600);
    document.documentElement.appendChild(box);
  })();

  window.PocketTheme = {
    get: read,
    look: look,
    setLook: function (v) {
      if (v !== 'v1' && v !== 'v2') return;
      try { if (v === 'v2') localStorage.setItem(LOOK, v); else localStorage.removeItem(LOOK); } catch (e) { /* not saved, still applied */ }
      applyLook(v); apply(read());
    },
    set: function (pref) {
      if (pref !== 'night' && pref !== 'day' && pref !== 'auto') return;
      try { localStorage.setItem(KEY, pref); } catch (e) { /* not saved, still applied */ }
      apply(pref);
    },
  };
})();
