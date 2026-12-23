/* What changed, once. PocketNews.at(first, busy): call after every screen; first = a tab's first screen, busy = a recording is running.
   Only a phone that had data before this version sees it. Close, or going anywhere, ends it for good.
   Storage: localStorage now:news ({at}). A new phone gets the key silently, but only after something else is saved,
   so that PocketHello.fresh() still offers the first run until then. Styles: now/news.css. */
(function (root) {
  'use strict';
  var KEY = 'now:news', box = null, done = false, old, known;
  function keys() { var n = 0, i, k; for (i = 0; i < root.localStorage.length; i++) { k = root.localStorage.key(i); if (k !== 'x100vi-theme' && k !== KEY) n++; } return n; }
  function seen() { return done || root.localStorage.getItem(KEY) !== null; }
  function end() { done = true; if (box) { box.remove(); box = null; } try { root.localStorage.setItem(KEY, JSON.stringify({ at: Date.now() })); } catch (e) { /* not saved: shown again next time */ } }
  try { old = keys() > 0 || undefined; } catch (e) { done = true; } // before the app writes anything
  known = old || done ? Promise.resolve() : new Promise(function (r) { root.document.addEventListener('DOMContentLoaded', r); }).then(function () { return root.PocketProgress && root.PocketProgress.synced; }).then(function () { // pocket-progress.js loads after this file
    var i = root.PocketProgress && root.PocketProgress.info; old = !!(i && i.restored); // localStorage was wiped, the copy in IndexedDB was not
  }).catch(function () { done = true; });
  function quiet() { try { if (old === false && !seen() && keys()) end(); } catch (e) { done = true; } }
  root.addEventListener('pagehide', function () { known.then(quiet); });
  root.document.addEventListener('visibilitychange', function () { if (root.document.hidden) quiet(); });
  function show() {
    box = root.document.createElement('section');
    box.className = 'w-news'; box.setAttribute('aria-labelledby', 'w-news-h');
    box.innerHTML = '<h2 id="w-news-h">Five tabs now</h2><p><b>Walk:</b> the map and the missions</p><p><b>Camera:</b> Pick and Fix it</p><p><b>Index,</b> top right: everything else</p><button type="button" class="primary">Close</button>';
    box.querySelector('button').addEventListener('click', function () { end(); var h = root.document.querySelector('#view h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } });
    root.document.body.insertBefore(box, root.document.querySelector('.tabs')); // read just before the tabs
  }
  function at(first, busy) {
    if (box) { end(); return; } // they went somewhere
    var hash = root.location.hash;
    known.then(function () {
      if (!old) { quiet(); return; }
      if (first && !busy && !box && !seen() && hash === root.location.hash && !root.document.getElementById('update')) show();
    }).catch(function () { /* the app works without it */ });
  }
  root.PocketNews = { ok: true, at: at };
})(window);
