/* PocketFind: ask the map for a place by name, or for the nearest water, toilet, cash machine or pharmacy. Offline.
 * Reads map/find.json once (find_data.py, from OpenStreetMap). Keeps nothing, sends nothing. */
(function (root) {
  'use strict';
  if (root.PocketFind) return;
  var NEAR = [['water', 'Water'], ['toilets', 'Toilets'], ['cash', 'Cash'], ['pharmacy', 'Pharmacy']];
  var WORDS = { // ASK, below: the same words as plain() writes them
    water: 'water,drinking water,agua,eau,eau potable', toilets: 'toilet,toilets,toilette,toilettes,wc,bathroom,restroom,loo,aseos', cash: 'cash,cash machine,atm,bank,banque,banco,money,distributeur,cajero', pharmacy: 'pharmacy,chemist,pharmacie,farmacia',
    hospital: 'hospital,hospitals,h\u00f4pital,h\u00f4pitaux,clinic,clinique,doctor,doctors,m\u00e9decin,medico,emergency,emergencies,emergency room,urgence,urgences,urgencias,ambulance,ambulancia,samu,sos,fire,fire brigade,pompiers,bomberos',
    police: 'police,police station,policia,gendarmerie,gendarmes,commissariat,comisaria' };
  var TITLE = { hospital: 'Hospital', police: 'Police' }; // asked for by the word only; the four above have a button
  // Morocco, read 22 December 2026: GOV.UK, Getting help (150, 190, 177); the health ministry's leaflet for visitors, 2016 (190, 177, 150 for fire, 112 from a mobile) and first aid guide, 2006 (150, 177, 112).
  // Older numbers (19, 15) and 141 are in print too, so 112 is the way out. By the kind asked for; nobody dials these to test them.
  var FIRE = ['Ambulance and fire', '150'], TOWN = ['Police, in towns', '190'], LAND = ['Royal Gendarmerie, outside towns', '177'], MOBILE = ['Police or gendarmerie, from a mobile', '112'];
  var CALL = { hospital: [FIRE, TOWN, LAND, MOBILE], police: [TOWN, LAND, MOBILE, FIRE] };
  // The other word for it, as plain() writes it.
  var SAME = { plage: 'beach', playa: 'beach', train: 'railway', gare: 'station', aeroport: 'airport', musee: 'museum', muse: 'museum', palais: 'palace', jardin: 'garden', island: 'ile', isla: 'ile', aremd: 'arumd', armed: 'arumd', marakesh: 'marakech', marakech: 'marakesh', jebel: 'jbel', suk: 'market', market: 'suk' };
  var CITY = ['Essaouira', 'Marrakesh', 'Toubkal', ''], ZOOM = [16.6, 15.6, 16.6, 13], FAR = 30000, SLOW = 6000, SOON = 2000;

  // Moroccan names are written many ways: Souq and Souk, Jemaa and Djemaa, el and al.
  function plain(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019'`\u02bf\u02be-]/g, ' ').replace(/\bdj/g, 'j').replace(/ou/g, 'u').replace(/q/g, 'k').replace(/\bcasba/g, 'kasba').replace(/\b(el|al|es|ad|ez|the|and|of)\b/g, ' ').replace(/(.)\1/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function metres(a, b) { return Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110540); }
  function far(m) { return m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m < 9500 ? (m / 1000).toFixed(1) : Math.round(m / 1000)) + ' km'; }

  var ASK = {}; Object.keys(WORDS).forEach(function (k) { WORDS[k].split(',').forEach(function (w) { ASK[plain(w)] = k; }); });

  // All words asked for must begin a word of the name. A town by its whole name first, then what is within 30 km; in each, whole names first, then spots before streets before towns, then the nearest.
  function search(all, q, from, wide) { // wide: the whole country is on the screen, so its middle says nothing
    var words = plain(q).split(' ').filter(Boolean); if (!words.length) return [];
    var whole = words.join(' ');
    return all.filter(function (p) { return words.every(function (w) { return [w, SAME[w], w.length > 4 && w.replace(/(ies|es|y|s)$/, '')].some(function (x) { return x && (' ' + p.key).indexOf(' ' + x) >= 0; }); }); }).map(function (p) {
      var m = metres(from, p.ll), same = p.key === whole;
      return { p: p, m: m, r: (wide || m < FAR || (same && p.kind === 3) ? 0 : 100) + (same ? 0 : p.key.indexOf(whole) === 0 ? 1 : 2) * 10 + p.kind };
    }).sort(function (a, b) { return a.r - b.r || a.m - b.m; }).filter(function (x, i, l) { // one name, one place: a square, its quarter and its village are the same answer
      return !l.slice(0, i).some(function (y) { return y.p.key === x.p.key && metres(y.p.ll, x.p.ll) < (x.p.kind === 3 ? 2500 : 500); });
    });
  }

  // host: h, icon, getJson, spots, from() -> { ll, me }, locate(), go(ll, zoom, name), spot(id)
  function mount(host) {
    var h = host.h, all = null, near = null, asked = '', wait = null, shut = false, once = false, later = 0; // shut: the list failed, or has not answered in SLOW; once: one more try by itself is left
    var input = h('input', { type: 'search', class: 'pf-in', placeholder: 'Find a place', 'aria-label': 'Find a place', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', maxlength: '60' });
    var list = h('div', { class: 'pm-rows pf-list' }), say = h('p', { class: 'pm-vh', role: 'status' });
    var quick = h('div', { class: 'pf-near', role: 'group', 'aria-label': 'Nearest' }, NEAR.map(function (n) { return h('button', { type: 'button', 'aria-pressed': 'false', onclick: function () { input.value = ''; asked = asked === n[0] ? '' : n[0]; again(); draw(); if (asked) host.locate(); } }, [n[1]]); }));
    function read(d) {
      if (all) return;
      var mine = host.spots.map(function (s) { return { name: s.name, ll: [s.lon, s.lat], kind: 0, id: s.id, key: plain(s.name), city: s.city || '' }; }), have = {};
      mine.forEach(function (s) { have[s.key] = 1; });
      all = mine.concat(d.names.filter(function (n) { return !(n[3] === 0 && have[plain(n[0])]); }).map(function (n) { return { name: n[0], ll: [n[2] / 1e5, n[1] / 1e5], kind: n[3], key: plain(n[0]), city: CITY[n[4]] }; }));
      near = d.near;
    }
    function meant() { return input.isConnected !== false && !!(input.value.trim() || asked); }
    function open() {
      var end = function () { clearTimeout(t); if (wait === mine) wait = null; }, tell = function () { if (meant()) draw(); }, miss = function () { shut = true; tell(); if (once && meant()) { once = false; later = setTimeout(function () { if (!all && !wait && meant()) open(); }, SOON); } };
      var t = setTimeout(function () { end(); if (!all) miss(); }, SLOW), mine = {}; wait = mine;
      host.getJson('find.json', false).then(read).then(function () { end(); shut = false; tell(); }, function () { var now = wait === mine; end(); if (now && !all) miss(); });
    }
    function again() { clearTimeout(later); once = true; if (!all && !wait && meant()) open(); }
    function row(name, note, ll, zoom, id) {
      return h('button', { type: 'button', class: 'pm-row', onclick: function () { input.blur(); if (id) host.spot(id); else host.go(ll, zoom, name); } }, [h('span', { text: name }), note ? h('span', { class: 'pf-far', text: note }) : null]);
    }
    function draw() {
      var q = input.value.trim(), at = host.from(), found = all && q ? search(all, q, at.ll, at.wide) : [], kind = asked || ASK[plain(q)] || (all && !found.length && plain(q).split(' ').map(function (w) { return ASK[w]; }).filter(Boolean)[0]) || '', rows = [], none = '', calls = [];
      Array.prototype.forEach.call(quick.children, function (b, i) { b.setAttribute('aria-pressed', String(NEAR[i][0] === kind)); });
      host.asking(!!(q || kind));
      if (!q && !kind) { list.textContent = ''; say.textContent = ''; return; }
      if (TITLE[kind]) calls = CALL[kind].map(function (c) { return h('a', { class: 'pm-row', href: 'tel:' + c[1] }, [h('span', { text: c[0] }), h('span', { class: 'pf-far', text: c[1] })]); }).concat(h('p', { class: 'pf-from', text: '150, 190 and 177 are from GOV.UK, 112 from Morocco\u2019s health ministry, checked 22 December 2026. If one does not answer, call 112.' }));
      if (!all) { list.textContent = ''; calls.forEach(function (c) { list.appendChild(c); }); say.textContent = ''; if (shut) list.appendChild(h('p', { class: 'pf-none', text: 'The list of places did not open. The map still works.' })); return; }
      if (kind) {
        var label = TITLE[kind] || NEAR.filter(function (n) { return n[0] === kind; })[0][1];
        rows = (near[kind] || []).map(function (n) { return { n: n, ll: [n[1] / 1e5, n[0] / 1e5] }; }).map(function (n) { n.m = metres(at.ll, n.ll); return n; }).filter(function (n) { return TITLE[kind] || n.m < FAR; }).sort(function (a, b) { return a.m - b.m; }).slice(0, 6)
          .map(function (n) { return row(n.n[2] || label, far(n.m), n.ll, 17, null); });
        none = 'None on the map within 30 km.';
      } else {
        rows = found.slice(0, 12).map(function (x) { return row(x.p.name, at.me && x.m < FAR ? far(x.m) : x.p.city, x.p.ll, ZOOM[x.p.kind], x.p.id); });
        none = 'Nothing by that name on this map.';
      }
      list.textContent = '';
      calls.forEach(function (c) { list.appendChild(c); });
      var note = (calls.length ? ['The places below are from OpenStreetMap, not checked.'] : []).concat(kind && rows.length && !at.me ? ['Distances from the middle of the map.'] : []); // until the phone knows where it is
      if (note.length) list.appendChild(h('p', { class: 'pf-from', text: note.join(' ') }));
      if (rows.length) rows.forEach(function (r) { list.appendChild(r); }); else list.appendChild(h('p', { class: 'pf-none', text: none }));
      say.textContent = (calls.length ? 'Four numbers to call. ' : '') + (rows.length ? rows.length + ' found' + (at.me ? ', distance from you' : '') : none);
    }
    input.addEventListener('input', function () { asked = ''; again(); draw(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = list.querySelector('button'); if (b) b.click(); else input.blur(); } });
    open();
    return { draw: draw, nodes: [h('div', { class: 'pf-box' }, [input, host.icon('find')]), quick, say], list: list };
  }
  root.PocketFind = { mount: mount, search: search, plain: plain, metres: metres };
})(window);
