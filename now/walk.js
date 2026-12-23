/* Walk: the map, and four ways to go out. PocketWalk.mount(el, opts): opts {place, map(host) -> may return a cleanup, done, total}. Returns {destroy}
   Look and Listen open an invitation of that sense for this place and light (now/pocket-now.js). Get lost opens the derive; after dark and in the
   mountain it is not offered, and Make takes its place. Missions shows how many are done. Reads PocketNow.data; stores nothing. Styles: now/walk.css. */
(function (root) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ways(place, ms) { // pure: the four tiles for a place and a moment
    var N = root.PocketNow, D = N.data, at = (D.places[place] || {}).at || [null, null], lt = N.light(ms, at[0], at[1]), day = N.dayNumber(ms), by = {}, i, x;
    for (i = 0; i < 4; i++) { x = N.pick(D, { place: place, light: lt, day: day, step: i }); if (x && !by[x.sense]) by[x.sense] = x; }
    var t = function (s) { return by[s] && { sense: s, word: D.words[s], line: by[s].line, href: '#/invite/' + by[s].id }; };
    return { light: lt, tiles: [t('look'), t('listen'), by.lose ? { sense: 'lose', word: D.words.lose, line: 'One card at a time. It decides the turns.', href: '#/derive' } : t('make')].filter(Boolean) };
  }
  function mount(el, o) {
    var alive = true, off = null, w = ways(o.place, Date.now());
    el.innerHTML = '<h1>Walk</h1><div class="w-walk-map maphost" id="w-walk-map"></div><div class="w-walk" data-light="' + w.light + '">' +
      w.tiles.map(function (t) { return '<a class="w-walk-way" data-way="' + t.sense + '" href="' + esc(t.href) + '"><b>' + esc(t.word) + '</b><span>' + esc(t.line) + '</span></a>'; }).join('') +
      '<a class="w-walk-way" data-way="missions" href="#/trip"><b>Missions</b><span>' + (o.done || document.documentElement.getAttribute('data-look') !== 'v2' ? o.done + ' of ' + o.total + ' done' : '') + '</span></a></div>';
    el.querySelector('#w-walk-map').addEventListener('click', function (e) { // a place's label opens the full map, where its missions have room
      var town = e.target.closest('.pm-place'); if (town) { e.stopPropagation(); town = /essaouira|marrakesh|toubkal/.exec((town.getAttribute('aria-label') || '').toLowerCase()); location.hash = '#/map' + (town ? '/' + town[0] : ''); }
    }, true);
    Promise.resolve(o.map(el.querySelector('#w-walk-map'))).then(function (c) { if (typeof c === 'function') { if (alive) off = c; else c(); } }).catch(function () { /* the app says so in the frame */ });
    return { destroy: function () { alive = false; if (off) off(); } };
  }
  root.PocketWalk = { ok: true, ways: ways, mount: mount };
})(typeof window === 'undefined' ? globalThis : window);
