/* PocketPlace: offline place names for a position. No network, no dependencies.
 * Names come from derive/places/*.json, made from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0).
 *
 *   PocketPlace.near(lat, lon, accuracyInMetres) -> Promise of null or
 *     { line, share, name, street, mark, area, city, sure }
 *   line   for this phone only: may name the street
 *   share  for anything that leaves the phone: landmark, area or city, never a street
 *   sure   false when the fix is too loose to name a street
 */
(function (root) {
  'use strict';
  var SCRIPT = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
  var BASE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : '';
  // [south, west, north, east], the same boxes as in the files. The city packs come first, the towns last.
  var PACKS = [
    { id: 'essaouira', bbox: [31.480, -9.800, 31.535, -9.735] },
    { id: 'marrakesh', bbox: [31.595, -8.050, 31.665, -7.950] },
    { id: 'toubkal', bbox: [31.030, -7.980, 31.175, -7.860] },
    { id: 'towns', bbox: [30.8, -10.0, 32.0, -7.4] }
  ];
  var LAT_M = 111320, STREET_M = 22, NEAR_M = 110, LOOSE = 40, VAGUE = 250;
  var loaded = {};

  function get(id) {
    if (!loaded[id]) {
      loaded[id] = fetch(BASE + 'places/' + id + '.json').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(unpack).catch(function (e) { delete loaded[id]; throw e; });
    }
    return loaded[id];
  }
  function line(a) {
    var out = new Float64Array(a.length), la = 0, lo = 0;
    for (var i = 0; i < a.length; i += 2) { la += a[i]; lo += a[i + 1]; out[i] = la / 1e5; out[i + 1] = lo / 1e5; }
    return out;
  }
  function unpack(d) {
    if (d.streets) d.streets = d.streets.map(function (s) { return { name: s[0], lines: s.slice(1).map(line) }; });
    if (d.zone) d.zone = { name: d.zone[0], ring: line(d.zone[1]) };
    if (d.trail) d.trail = line(d.trail);
    return d;
  }

  function metres(aLat, aLon, bLat, bLon) {
    var x = (bLon - aLon) * LAT_M * Math.cos((aLat + bLat) * Math.PI / 360), y = (bLat - aLat) * LAT_M;
    return Math.sqrt(x * x + y * y);
  }
  // Distance to a line, and how far along it the closest point is.
  function toLine(lat, lon, a) {
    var k = LAT_M * Math.cos(lat * Math.PI / 180), best = Infinity, at = 0, run = 0;
    for (var i = 0; i + 3 < a.length; i += 2) {
      var x1 = (a[i + 1] - lon) * k, y1 = (a[i] - lat) * LAT_M, x2 = (a[i + 3] - lon) * k, y2 = (a[i + 2] - lat) * LAT_M;
      var dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, len = Math.sqrt(L);
      var u = L ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / L)) : 0;
      var px = x1 + u * dx, py = y1 + u * dy, d = Math.sqrt(px * px + py * py);
      if (d < best) { best = d; at = run + u * len; }
      run += len;
    }
    return { d: best, at: at };
  }
  function inside(lat, lon, a) {
    var hit = false;
    for (var i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      if ((a[i] > lat) !== (a[j] > lat) && lon < (a[j + 1] - a[i + 1]) * (lat - a[i]) / (a[j] - a[i]) + a[i + 1]) hit = !hit;
    }
    return hit;
  }

  function lookCity(d, lat, lon, acc) {
    var city = d.city, k, m, s;
    // Landmark: inside its own size, or within a short walk of its edge.
    var mark = null, far = Infinity;
    for (k = 0; k < d.marks.length; k++) {
      m = d.marks[k]; s = metres(lat, lon, m[1], m[2]) - m[3];
      if (s < far) { far = s; mark = m; }
    }
    var at = mark && far <= Math.min(12, acc) ? mark[0] : null;
    var near = !at && mark && far <= (d.trail ? 600 : NEAR_M) + (acc > LOOSE ? acc : 0) ? mark[0] : null;
    // Quarter: the closest one that reaches here, measured against its own size.
    var area = null, share = 1;
    for (k = 0; k < d.quarters.length; k++) {
      m = d.quarters[k]; s = metres(lat, lon, m[1], m[2]) / m[3];
      if (s < share) { share = s; area = m[0]; }
    }
    var zone = d.zone && inside(lat, lon, d.zone.ring) ? d.zone.name : null;
    var where = area ? area + ', ' + city : zone ? city + ' ' + zone : city;

    if (d.trail) return trail(d, lat, lon, acc, at, near);
    if (acc > VAGUE) return out(city, city, { area: null, city: city, sure: false });

    var street = null, sd = Infinity;
    if (acc <= LOOSE) {
      var reach = Math.max(STREET_M, Math.min(acc, 30));
      d.streets.forEach(function (st) {
        st.lines.forEach(function (l) { var r = toLine(lat, lon, l).d; if (r < sd) { sd = r; if (r <= reach) street = st.name; } });
      });
    }
    var own = at && at.indexOf(city) >= 0; // "Essaouira beach" needs no ", Essaouira"
    var text = at ? (own ? at : at + ', ' + where)
      : street ? street + ', ' + (near ? 'near ' + near : where)
        : near ? 'Near ' + near + ', ' + city : where;
    return out(text, at ? (own ? at : at + ', ' + city) : where, { street: street, mark: at || near, area: area || (zone ? 'Medina' : null), city: city, sure: acc <= LOOSE });
  }

  // On a mountain there are no streets: say which two marks you are between.
  function trail(d, lat, lon, acc, at, near) {
    var city = d.city, extra = { mark: at || near, area: null, city: city, sure: acc <= LOOSE };
    if (at) return out(at, at, extra);
    var here = toLine(lat, lon, d.trail);
    if (here.d <= Math.max(120, Math.min(acc, VAGUE))) {
      var stops = d.marks.map(function (m) { var r = toLine(m[1], m[2], d.trail); return { name: m[0], at: r.at, off: r.d }; })
        .filter(function (x) { return x.off < 260; }).sort(function (a, b) { return a.at - b.at; });
      for (var i = 1; i < stops.length; i++) {
        if (here.at >= stops[i - 1].at && here.at <= stops[i].at) {
          var t = 'Between ' + the(stops[i - 1].name) + ' and ' + the(stops[i].name);
          return out(t, t, extra);
        }
      }
    }
    if (near) return out('Near ' + near, 'Near ' + near, extra);
    return out('High Atlas, Toubkal area', 'High Atlas, Toubkal area', extra);
  }

  function the(n) { return /^Toubkal refuges/.test(n) ? 'the ' + n : n; }

  var WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function lookTowns(d, lat, lon) {
    var best = null, bs = Infinity, bd = 0;
    d.towns.forEach(function (t) {
      var m = metres(lat, lon, t[1], t[2]), s = m / [1, 1.6, 4, 8][t[3]]; // a town counts from further away than a hamlet
      if (s < bs) { bs = s; bd = m; best = t; }
    });
    if (!best || bd > 40000) return null;
    var size = [350, 700, 1800, 4500][best[3]];
    if (bd <= size) return out(best[0], best[0], { city: best[0], sure: true });
    if (bd < 2500) return out('Near ' + best[0], 'Near ' + best[0], { city: best[0], sure: true });
    var x = (lon - best[2]) * Math.cos(lat * Math.PI / 180), y = lat - best[1];
    var w = WINDS[Math.round(((Math.atan2(x, y) * 180 / Math.PI + 360) % 360) / 45) % 8];
    var t = Math.round(bd / 1000) + ' km ' + w + ' of ' + best[0];
    return out(t, t, { city: best[0], sure: true });
  }

  function out(text, share, x) {
    return { line: text, share: share, name: x.mark && text.indexOf(x.mark) === 0 ? x.mark : x.street || text.split(', ')[0], street: x.street || null, mark: x.mark || null, area: x.area || null, city: x.city || null, sure: !!x.sure };
  }
  function look(d, lat, lon, acc) { return d.towns ? lookTowns(d, lat, lon) : lookCity(d, lat, lon, acc); }

  function near(lat, lon, acc) {
    lat = Number(lat); lon = Number(lon); acc = Number(acc) >= 0 ? Number(acc) : 15;
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return Promise.resolve(null);
    var p = PACKS.filter(function (x) { var b = x.bbox; return lat >= b[0] && lon >= b[1] && lat <= b[2] && lon <= b[3]; })[0];
    if (!p) return Promise.resolve(null);
    return get(p.id).then(function (d) { return look(d, lat, lon, acc); }, function () { return null; });
  }

  var api = { near: near, metres: metres, credit: '© OpenStreetMap contributors, ODbL 1.0', _look: look, _unpack: unpack };
  root.PocketPlace = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
