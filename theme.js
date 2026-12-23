/* X100VI Pocket: choose the ground before first paint. Night (default), Day (sun), Auto (follows the iPhone's appearance).
   Load synchronously in <head>, before the stylesheets. Exposes window.PocketTheme.get() and .set('night' | 'day' | 'auto'). */
(function () {
  var KEY = 'x100vi-theme', LOOK = 'x100vi-look';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function read() {
    var v = '';
    try { v = localStorage.getItem(KEY) || ''; } catch (e) { /* private mode: the default */ }
    return v === 'day' || v === 'auto' || v === 'night' ? v : look() === 'v2' ? 'sun' : 'night';
  }
  /* By the sun, the new look's default: the page is light while the sun of the chosen town is above -6 degrees, as in now/pocket-now.js. */
  var TOWNS = { Essaouira: [31.5142, -9.7724], Marrakesh: [31.62583, -7.98892], Toubkal: [31.13576, -7.91866] };
  function sunGround() {
    var town = 'Marrakesh', d = new Date(Date.now()), h = d.getHours() + d.getMinutes() / 60, at;
    try { town = JSON.parse(localStorage.getItem('xp:city')) || town; } catch (e) { /* no town kept: the default one */ }
    at = TOWNS[town];
    if (!at) return h < 6.5 || h >= 19 ? 'night' : 'day'; // Elsewhere has no position: the phone's clock, the hours of now/pocket-now.js
    return window.PocketSun && window.PocketSun.pos(Date.now(), at[0], at[1]).alt > -6 ? 'day' : 'night';
  }
  function follow() { if (read() === 'sun') apply('sun'); }
  /* The new look (look/look.css), unless this phone chose the old one. */
  function look() {
    try { return localStorage.getItem(LOOK) === 'v1' ? 'v1' : 'v2'; } catch (e) { return 'v2'; }
  }
  function applyLook(v) { if (v === 'v2') root.setAttribute('data-look', 'v2'); else root.removeAttribute('data-look'); }
  function apply(pref) {
    var ground = pref === 'sun' ? sunGround() : pref === 'auto' ? (mq && mq.matches ? 'day' : 'night') : pref;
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
  setInterval(follow, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') follow(); });
  /* Opening: the camera's top plate wakes, lifts away and shows Today. At most once per launch (sessionStorage), only on the
     start route, never under reduced motion, never under automation unless ?intro=1. It never takes a click: pointer-events none
     (design.css), a tap anywhere ends it early, and a timer removes it at 1.6 s whatever happens. Styling and motion: design.css. */
  (function opening() {
    var FLAG = 'x100vi-opened', LIFE = ['A', 'L', 'I', 'F', 'E'];
    if (look() === 'v2') return; // the new look opens straight on the page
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
    follow: follow,
    setLook: function (v) {
      if (v !== 'v1' && v !== 'v2') return;
      try { if (v === 'v1') localStorage.setItem(LOOK, v); else localStorage.removeItem(LOOK); } catch (e) { /* not saved, still applied */ }
      applyLook(v); apply(read());
    },
    set: function (pref) {
      if (pref !== 'night' && pref !== 'day' && pref !== 'auto' && pref !== 'sun') return;
      try { if (pref === 'sun') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pref); } catch (e) { /* not saved, still applied */ }
      apply(pref);
    },
  };
})();
