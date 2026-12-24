/*
 * Altair: the map, offline.
 *
 *   PocketMap.mount(element, { places, missions, place, focus, onMission, isDone })
 *   PocketMap.addPhotos(fileList)
 *
 * Plain script, no build step. Works under the app's strict CSP
 * (script-src, worker-src, connect-src, img-src all 'self'):
 *   - MapLibre CSP build with a same-origin worker file, no blob workers.
 *   - Tiles: four small PMTiles archives, each fetched whole with a plain GET
 *     (no HTTP Range requests) and sliced in memory. Cached in Cache Storage,
 *     so a service worker never has to answer a Range request.
 *   - Labels: drawn on the phone from the app's own Plex Sans Condensed (MapLibre's local glyphs), no glyph files.
 *   - Photo thumbnails are drawn on <canvas>, never blob: URLs.
 * Photos are read on the device and kept in IndexedDB. Nothing is uploaded.
 */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var CACHE = 'pocket-map-' + VERSION;   // bump VERSION whenever tiles or vendor files change
  var DB_NAME = 'pocket-map';
  var STORE = 'photos';
  var VIEW_KEY = 'pocket-map-view';
  var LAYER_KEY = 'pocket-map-layers';

  var here = document.currentScript && document.currentScript.src;
  var BASE = new URL('.', here || location.href).href;
  function abs(p) { return new URL(p, BASE).href; }

  var TILE_FILES = ['tiles/overview.pmtiles', 'tiles/essaouira.pmtiles', 'tiles/marrakesh.pmtiles', 'tiles/toubkal.pmtiles', 'tiles/toubkal-contours.pmtiles'];
  var FILES = ['pocket-map.js', 'pocket-light.js', 'light-toubkal.json', 'pocket-kept.js', 'pocket-map.css', 'map-data.json', 'places.json', 'toubkal-trail.geojson',
    'vendor/maplibre-gl-csp.js', 'vendor/maplibre-gl-csp-worker.js', 'vendor/maplibre-gl.css',
    'vendor/pmtiles.js', 'vendor/exifr-lite.umd.js'].concat(TILE_FILES);

  var ATTRIBUTION = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>';

  // ---------------------------------------------------------------- loading

  var loaded = {};
  function loadScript(p) {
    if (!loaded[p]) {
      loaded[p] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = abs(p);
        s.async = true;
        s.onload = resolve;
        s.onerror = function () { delete loaded[p]; s.remove(); reject(new Error('Could not load ' + p)); };
        document.head.appendChild(s);
      });
    }
    return loaded[p];
  }
  function loadCss(p) {
    if (!loaded[p]) {
      loaded[p] = new Promise(function (resolve, reject) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = abs(p);
        l.onload = resolve;
        l.onerror = function () { delete loaded[p]; l.remove(); reject(new Error('Could not load ' + p)); };
        document.head.appendChild(l);
      });
    }
    return loaded[p];
  }

  function hasCaches() { return typeof caches !== 'undefined' && window.isSecureContext !== false; }

  // Cache first: tiles, glyphs, vendor files never change within a version.
  function cachedFetch(p) {
    var url = abs(p);
    if (!hasCaches()) return fetch(url);
    return caches.open(CACHE).then(function (c) {
      return c.match(url).then(function (hit) {
        if (hit) return hit;
        return fetch(url).then(function (r) {
          if (r.ok) c.put(url, r.clone()).catch(function () {});
          return r;
        });
      });
    }, function () { return fetch(url); });
  }
  // Network first with cache fallback: small data files that may be updated.
  function freshFetch(p) {
    var url = abs(p);
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (r.ok && hasCaches()) {
        var copy = r.clone();
        caches.open(CACHE).then(function (c) { return c.put(url, copy); }).catch(function () {});
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r;
    }).catch(function (err) {
      if (!hasCaches()) throw err;
      return caches.match(url).then(function (hit) { if (hit) return hit; throw err; });
    });
  }
  function getJson(p, fresh) {
    return (fresh ? freshFetch(p) : cachedFetch(p)).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + p);
      return r.json();
    });
  }

  function cleanOldCaches() {
    if (!hasCaches()) return;
    caches.keys().then(function (keys) {
      keys.forEach(function (k) { if (/^pocket-map-\d/.test(k) && k !== CACHE) caches.delete(k); });
    }).catch(function () {});
  }

  // ------------------------------------------------------- PMTiles, whole file

  function WholeFileSource(p) { this.p = p; this.key = abs(p); this.promise = null; }
  WholeFileSource.prototype.getKey = function () { return this.key; };
  WholeFileSource.prototype.load = function () {
    var self = this;
    if (!self.promise) {
      self.promise = cachedFetch(self.p).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + self.p);
        return r.arrayBuffer();
      }).catch(function (e) { self.promise = null; throw e; });
    }
    return self.promise;
  };
  WholeFileSource.prototype.getBytes = function (offset, length) {
    return this.load().then(function (buf) { return { data: buf.slice(offset, offset + length) }; });
  };

  var archives = null, relief = null;
  function setupArchives(data) {
    if (archives) return;
    archives = [{ id: 'overview', bounds: data.overview.bounds, minzoom: data.overview.minzoom || 0, maxzoom: data.overview.maxzoom,
      pm: new pmtiles.PMTiles(new WholeFileSource(data.overview.file)) }];
    relief = { pm: new pmtiles.PMTiles(new WholeFileSource('tiles/toubkal-contours.pmtiles')) };
    data.areas.forEach(function (p) {
      archives.push({ id: p.id, bounds: p.bounds, minzoom: 11, maxzoom: 15, pm: new pmtiles.PMTiles(new WholeFileSource(p.tiles)) });
    });
  }
  function tileLat(y, n) { var r = Math.PI - 2 * Math.PI * y / n; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(r) - Math.exp(-r))); }
  function pickArchive(z, x, y) {
    var n = Math.pow(2, z);
    var w = x / n * 360 - 180, e = (x + 1) / n * 360 - 180, s = tileLat(y + 1, n), no = tileLat(y, n);
    for (var i = 0; i < archives.length; i++) {
      var a = archives[i], b = a.bounds;
      if (z < a.minzoom || z > a.maxzoom) continue;
      if (w <= b[2] && e >= b[0] && s <= b[3] && no >= b[1]) return a;
    }
    return null;
  }

  var protocolsReady = false;
  function registerProtocols() {
    if (protocolsReady) return;
    protocolsReady = true;
    maplibregl.addProtocol('pocket', function (params, abort) {
      var m = /^pocket:\/\/(tiles|contours)\/(\d+)\/(\d+)\/(\d+)/.exec(params.url);
      if (!m) return Promise.reject(new Error('Bad tile URL'));
      var z = +m[2], x = +m[3], y = +m[4];
      var a = m[1] === 'contours' ? relief : pickArchive(z, x, y);
      if (!a) return Promise.resolve({ data: new Uint8Array(0) });
      return a.pm.getZxy(z, x, y, abort && abort.signal).then(function (r) {
        return { data: r ? new Uint8Array(r.data) : new Uint8Array(0) };
      });
    });
  }

  // ------------------------------------------------------------------ style
  //
  // The map is a print: five inks on one stock, one job each (water, built, green, sand, ink), the second pass of the drum
  // slightly out of register. From the owner's World Upside Down (src/ink-palette.ts, riso-effects.ts, riso.ts).
  // Two stocks: paper by day, black by night. Each place has its own inks; they change as you travel from one to the other.

  var STOCK = {
    day: { paper: '#F4F1EA', ink: '#121110', soft: '#4C473F', lane: '#FFFFFF', minor: '#BDB4A3', raise: '#EAE6DD', hair: 'rgba(18,17,16,.18)' },
    night: { paper: '#100F0E', ink: '#F3EFE6', soft: '#B5AEA2', lane: '#575047', minor: '#4A453F', raise: '#1A1917', hair: 'rgba(243,239,230,.16)' }
  };
  var INKS = {
    essaouira: { water: '#0074A2', built: '#FF6C2F', green: '#19975D', sand: '#F2CDCF', ghost: '#FF6C2F' },
    marrakesh: { water: '#00838A', built: '#F15060', green: '#19975D', sand: '#F2CDCF', ghost: '#F15060' },
    toubkal: { water: '#3255A4', built: '#914E72', green: '#67B346', sand: '#F2CDCF', ghost: '#3255A4' },
    all: { water: '#0074A2', built: '#FF6C2F', green: '#19975D', sand: '#F2CDCF', ghost: '#FF6C2F' }
  };
  // The new look (html data-look="v2"): one ink on the page's own paper, tints instead of colours. Red is only the person's own mark.
  var ONE = {
    day: { paper: '#F2F5F7', ink: '#0B2A8A', soft: '#3D4F8F', lane: '#FFFFFF', minor: '#B9C8E6', raise: '#E4EAF2', hair: 'rgba(11,42,138,.22)', water: '#B9C8E6', built: '#0B2A8A', green: '#5F7CC0', sand: '#D5DEEC', ghost: '#0B2A8A', path: '#3D4F8F', snow: '#FFFFFF', mark: '#C4230F' },
    night: { paper: '#0A1740', ink: '#DCE6FF', soft: '#A9B9E4', lane: '#4C609F', minor: '#33468A', raise: '#13214F', hair: 'rgba(220,230,255,.2)', water: '#5F7CC0', built: '#A9B9E4', green: '#7F92CB', sand: '#DCE6FF', ghost: '#A9B9E4', path: '#7F92CB', snow: '#22336B', mark: '#FF7A5C' }
  };
  var LANES_FROM = 13.1;
  function one(ground) { return document.documentElement.getAttribute('data-look') === 'v2' ? ONE[ground] || ONE.night : null; }
  var RELIEF = [-7.997, 31.013, -7.837, 31.197]; // where there are contours: Imlil to the summit
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, k) { // k of a over b, as an ink of that strength on that stock
    var x = rgb(a), y = rgb(b);
    return '#' + x.map(function (v, i) { return ('0' + Math.round(v * k + y[i] * (1 - k)).toString(16)).slice(-2); }).join('');
  }
  function inksFor(id, ground) {
    var v2 = one(ground), s = v2 || STOCK[ground] || STOCK.night, i = v2 || INKS[id] || INKS.all, day = ground === 'day';
    return {
      day: day, paper: s.paper, ink: s.ink, soft: s.soft, raise: s.raise, hair: s.hair, second: i.ghost,
      sea: day ? i.water : mix(i.water, s.paper, 0.42), water: day ? i.water : mix(i.water, s.paper, 0.6),
      land: s.paper, urban: mix(i.built, s.paper, day ? 0.1 : 0.12),
      park: mix(i.green, s.paper, day ? 0.42 : 0.3), parkDot: mix(i.green, s.paper, day ? 0.95 : 0.62),
      wood: mix(i.green, s.paper, day ? 0.16 : 0.14), sand: day ? mix(i.sand, s.paper, 0.55) : mix(i.sand, s.paper, 0.1), sandDot: day ? mix(i.built, s.paper, 0.45) : mix(i.sand, s.paper, 0.3),
      square: day ? '#FFFFFF' : mix(i.sand, s.paper, 0.16), rock: mix(i.built, s.paper, day ? 0.12 : 0.14), snow: v2 ? v2.snow : day ? '#FFFFFF' : '#3A3732',
      building: mix(i.built, s.paper, day ? 0.62 : 0.46), buildingLine: mix(i.built, s.paper, day ? 0.8 : 0.6), ghostK: day ? 0.24 : 0.2, waterK: i.water, builtK: i.built, greenK: i.green,
      contour: mix(i.built, s.paper, day ? 0.42 : 0.4), contourMain: mix(i.built, s.paper, day ? 0.85 : 0.75), contourText: day ? mix(i.built, s.ink, 0.75) : mix(i.built, s.ink, 0.35),
      minor: s.minor, lane: s.lane, path: v2 ? v2.path : day ? '#5E584E' : '#8F887C', major: s.ink, majorCase: s.paper, rail: s.soft,
      mark: v2 ? v2.mark : day ? '#D4200C' : '#FF5A36', label: s.ink, hood: s.soft, halo: s.paper, service: s.soft
    };
  }
  var C = inksFor('all', 'night');
  var FACE = ['Plex Cond Semibold,Plex Cond'], FACE_M = ['Plex Cond Medium,Plex Cond'];  // drawn on the phone from the app's own font: no glyph files

  var NAME = ['case',
    ['has', 'name:en'], ['get', 'name:en'],
    ['any', ['!', ['has', 'script']], ['==', ['get', 'script'], 'Latin']], ['coalesce', ['get', 'name'], ''],
    ['has', 'name:fr'], ['get', 'name:fr'],
    ['all', ['has', 'name2'], ['any', ['!', ['has', 'script2']], ['==', ['get', 'script2'], 'Latin']]], ['get', 'name2'],
    ''];
  var LANDMARKS = ['attraction', 'marketplace', 'castle', 'monument', 'city_gate', 'citywalls', 'museum', 'garden', 'park',
    'fountain', 'marina', 'peak', 'saddle', 'alpine_hut', 'camp_site', 'viewpoint', 'place_of_worship', 'tomb', 'ruins',
    'memorial', 'artwork', 'beach', 'zoo'];
  var SERVICES = ['cafe', 'restaurant', 'pharmacy', 'atm', 'toilets', 'bus_station', 'hospital', 'police', 'drinking_water'];
  var GREEN = ['park', 'garden', 'grass', 'village_green', 'recreation_ground', 'playground', 'pitch', 'golf_course', 'meadow', 'allotments', 'orchard', 'cemetery'];
  var WOOD = ['forest', 'wood', 'scrub', 'farmland', 'grassland', 'vineyard'];

  function width(a, b, c) { return ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 15, b, 18, c]; }

  // Today's edition: the date shifts the second pass, so every day is its own print and both phones make the same one.
  function edition() { var d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function rng(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shifts() {
    var r = rng(edition()), one = function () { return (r() < 0.5 ? -1 : 1) * (1.6 + r() * 1.8); };
    return { water: [one(), one()], built: [one(), one()], green: [one(), one()] };
  }

  // A 45 degree dot screen, as a pattern: two dots in a square of 8 css pixels.
  function dots(colour, r) {
    var n = 16, d = new Uint8ClampedArray(n * n * 4), c = rgb(colour);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var best = 9;
      [[4, 4], [12, 12], [4, 20], [20, 4], [-4, 12], [12, -4]].forEach(function (p) { best = Math.min(best, Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1])); });
      var i = (y * n + x) * 4, a = Math.max(0, Math.min(1, r - best + 0.5));
      d[i] = c[0] * a; d[i + 1] = c[1] * a; d[i + 2] = c[2] * a; d[i + 3] = 255 * a;
    }
    return { width: n, height: n, data: d };
  }
  function screens(map) {
    [['pm-green', C.parkDot, 2.7], ['pm-sand', C.sandDot, 1.6]].forEach(function (s) {
      var img = dots(s[1], s[2]);
      if (map.hasImage(s[0])) map.updateImage(s[0], img); else map.addImage(s[0], img, { pixelRatio: 2 });
    });
  }

  function buildStyle() {
    var S = 'pocket', off = shifts(), slow = { duration: 700, delay: 0 };
    function layer(o) { o.source = S; return o; }
    function ghost(id, of, filter, colour, minzoom) {
      var o = { id: id, type: 'fill', 'source-layer': of, paint: { 'fill-color': colour, 'fill-opacity': C.ghostK, 'fill-translate': off[id.slice(3)], 'fill-translate-anchor': 'viewport' } };
      if (filter) o.filter = filter; if (minzoom) o.minzoom = minzoom;
      return layer(o);
    }
    var poiShown = ['all', ['!=', NAME, ''], ['>=', ['zoom'], ['match', ['get', 'kind'], ['cafe', 'restaurant'], 17, ['-', ['coalesce', ['get', 'min_zoom'], 15], 0.6]]]];
    var isGreen = ['match', ['get', 'kind'], GREEN, true, false], poly = ['==', ['geometry-type'], 'Polygon'];
    var majorW = ['interpolate', ['exponential', 1.6], ['zoom'], 7, 0.6, 12, 1.5, 15, 3, 18, 9], highW = ['interpolate', ['exponential', 1.6], ['zoom'], 6, 0.9, 12, 2.2, 15, 5, 18, 14];
    function wider(w, by) { return w.map(function (v, i) { return i > 2 && i % 2 === 0 ? v + by : v; }); }
    var round = { 'line-cap': 'round', 'line-join': 'round' };
    return {
      version: 8, transition: slow,
      sources: { pocket: { type: 'vector', tiles: ['pocket://tiles/{z}/{x}/{y}'], minzoom: 0, maxzoom: 15, attribution: ATTRIBUTION },
        relief: { type: 'vector', tiles: ['pocket://contours/{z}/{x}/{y}'], minzoom: 10, maxzoom: 13, bounds: RELIEF } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': C.sea } },
        layer({ id: 'earth', type: 'fill', 'source-layer': 'earth', paint: { 'fill-color': C.land } }),
        layer({ id: 'landcover', type: 'fill', 'source-layer': 'landcover', maxzoom: 9, paint: {
          'fill-color': ['match', ['get', 'kind'], ['forest', 'scrub', 'grassland', 'farmland'], C.wood, 'barren', C.rock, 'glacier', C.snow, 'urban_area', C.urban, C.land], 'fill-opacity': 0.9 } }),
        layer({ id: 'landuse', type: 'fill', 'source-layer': 'landuse',
          filter: ['match', ['get', 'kind'], ['national_park', 'protected_area', 'nature_reserve', 'military', 'commercial', 'retail', 'industrial'], false, true],
          paint: {
            'fill-color': ['match', ['get', 'kind'], GREEN, C.park, WOOD, C.wood, ['beach', 'sand'], C.sand, ['pedestrian', 'platform'], C.square,
              ['bare_rock', 'scree'], C.rock, 'glacier', C.snow, 'residential', C.urban, C.land],
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 13, 1] } }),
        { id: 'contours', type: 'line', source: 'relief', 'source-layer': 'contours', minzoom: 11.5, filter: ['==', ['get', 'i'], 0], paint: { 'line-color': C.contour, 'line-width': ['interpolate', ['linear'], ['zoom'], 11.5, 0.3, 14, 0.8, 17, 1.2] } },
        { id: 'contours-main', type: 'line', source: 'relief', 'source-layer': 'contours', minzoom: 10, filter: ['==', ['get', 'i'], 1], paint: { 'line-color': C.contourMain, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 14, 1.5, 17, 2.2] } },
        ghost('pp-green', 'landuse', isGreen, C.greenK),
        layer({ id: 'green-screen', type: 'fill', 'source-layer': 'landuse', minzoom: 12, filter: isGreen, paint: { 'fill-pattern': 'pm-green' } }),
        layer({ id: 'sand-screen', type: 'fill', 'source-layer': 'landuse', minzoom: 11, filter: ['match', ['get', 'kind'], ['beach', 'sand'], true, false], paint: { 'fill-pattern': 'pm-sand' } }),
        ghost('pp-water', 'water', poly, C.waterK),
        layer({ id: 'water', type: 'fill', 'source-layer': 'water', filter: poly, paint: { 'fill-color': C.sea } }),
        layer({ id: 'waterway', type: 'line', 'source-layer': 'water', minzoom: 10, filter: ['==', ['geometry-type'], 'LineString'],
          paint: { 'line-color': C.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 2, 18, 4] } }),
        ghost('pp-built', 'buildings', null, C.builtK, 14),
        layer({ id: 'buildings', type: 'fill', 'source-layer': 'buildings', minzoom: 13,
          paint: { 'fill-color': C.building, 'fill-outline-color': C.buildingLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.5, 15, 1] } }),
        layer({ id: 'rail', type: 'line', 'source-layer': 'roads', minzoom: 11, filter: ['==', ['get', 'kind'], 'rail'],
          paint: { 'line-color': C.rail, 'line-width': 1, 'line-dasharray': [3, 2] } }),
        layer({ id: 'minor', type: 'line', 'source-layer': 'roads', minzoom: 12,
          filter: ['all', ['match', ['get', 'kind'], ['minor_road', 'other'], true, false], ['!=', ['get', 'kind_detail'], 'living_street']],
          layout: round, paint: { 'line-color': C.minor, 'line-width': width(0.5, 1.6, 6) } }),
        layer({ id: 'paths', type: 'line', 'source-layer': 'roads', minzoom: 11,
          filter: ['all', ['==', ['get', 'kind'], 'path'], ['!=', ['get', 'kind_detail'], 'pedestrian']],
          layout: { 'line-cap': 'butt' },
          paint: { 'line-color': C.path, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.7, 14, 1.2, 18, 2.4], 'line-dasharray': [2.2, 1.4] } }),
        layer({ id: 'lanes-case', type: 'line', 'source-layer': 'roads', minzoom: 13,
          filter: ['any', ['==', ['get', 'kind_detail'], 'pedestrian'], ['==', ['get', 'kind_detail'], 'living_street']],
          layout: round, paint: { 'line-color': C.ink, 'line-width': width(1.4, 4.2, 12) } }),
        layer({ id: 'lanes', type: 'line', 'source-layer': 'roads', minzoom: 13,
          filter: ['any', ['==', ['get', 'kind_detail'], 'pedestrian'], ['==', ['get', 'kind_detail'], 'living_street']],
          layout: round, paint: { 'line-color': C.lane, 'line-width': width(0.4, 2.2, 9) } }),
        layer({ id: 'major-case', type: 'line', 'source-layer': 'roads', minzoom: 12, filter: ['==', ['get', 'kind'], 'major_road'],
          layout: round, paint: { 'line-color': C.majorCase, 'line-width': wider(majorW, 2.4) } }),
        layer({ id: 'major', type: 'line', 'source-layer': 'roads', minzoom: 7, filter: ['==', ['get', 'kind'], 'major_road'],
          layout: round, paint: { 'line-color': C.major, 'line-width': majorW } }),
        layer({ id: 'highway', type: 'line', 'source-layer': 'roads', filter: ['==', ['get', 'kind'], 'highway'],
          layout: round, paint: { 'line-color': C.major, 'line-width': highW } }),
        { id: 'contour-labels', type: 'symbol', source: 'relief', 'source-layer': 'contours', minzoom: 12.6, filter: ['==', ['get', 'i'], 1],
          layout: { 'symbol-placement': 'line', 'text-field': ['to-string', ['get', 'e']], 'text-font': FACE_M, 'text-size': 13, 'symbol-spacing': 320, 'text-max-angle': 25, 'text-padding': 8 },
          paint: { 'text-color': C.contourText, 'text-halo-color': C.halo, 'text-halo-width': 2 } },
        layer({ id: 'road-labels', type: 'symbol', 'source-layer': 'roads', minzoom: 15,
          filter: ['all', ['match', ['get', 'kind'], ['major_road', 'minor_road', 'path', 'other'], true, false], ['!=', NAME, '']],
          layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FACE_M,
            'text-size': ['interpolate', ['linear'], ['zoom'], 15, 13, 18, 17], 'text-max-angle': 30, 'symbol-spacing': 260 },
          paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.6 } }),
        layer({ id: 'poi-dots', type: 'circle', 'source-layer': 'pois', minzoom: 13,
          filter: ['all', ['match', ['get', 'kind'], LANDMARKS.concat(SERVICES), true, false], poiShown],
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 1.6, 17, 2.8],
            'circle-color': ['match', ['get', 'kind'], SERVICES, C.service, C.label], 'circle-stroke-color': C.halo, 'circle-stroke-width': 1 } }),
        layer({ id: 'poi-labels', type: 'symbol', 'source-layer': 'pois', minzoom: 11,
          filter: ['all', ['match', ['get', 'kind'], LANDMARKS.concat(SERVICES), true, false], poiShown],
          layout: {
            'text-field': ['case', ['all', ['match', ['get', 'kind'], ['peak', 'saddle', 'alpine_hut'], true, false], ['has', 'elevation']],
              ['concat', NAME, '\n', ['to-string', ['get', 'elevation']], ' m'], NAME],
            'text-font': FACE_M, 'text-size': ['match', ['get', 'kind'], SERVICES, 14, 15],
            'text-offset': [0, 0.5], 'text-anchor': 'top', 'text-max-width': 8, 'text-optional': true,
            'symbol-sort-key': ['coalesce', ['get', 'min_zoom'], 15] },
          paint: { 'text-color': ['match', ['get', 'kind'], SERVICES, C.service, C.label], 'text-halo-color': C.halo, 'text-halo-width': 1.8 } }),
        layer({ id: 'place-labels', type: 'symbol', 'source-layer': 'places',
          filter: ['all', ['match', ['get', 'kind'], ['locality', 'neighbourhood', 'macrohood'], true, false], ['!=', NAME, ''],
            ['>=', ['zoom'], ['coalesce', ['get', 'min_zoom'], 0]]],
          layout: { 'text-field': NAME, 'text-font': FACE,
            'text-size': ['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'kind'], 'locality', 14, 13], 12, ['match', ['get', 'kind'], 'locality', 18, 15]],
            'text-max-width': 8, 'text-transform': ['match', ['get', 'kind'], 'locality', 'none', 'uppercase'],
            'text-letter-spacing': ['match', ['get', 'kind'], 'locality', 0, 0.12], 'symbol-sort-key': ['coalesce', ['get', 'min_zoom'], 10] },
          paint: { 'text-color': ['match', ['get', 'kind'], 'locality', C.label, C.hood], 'text-halo-color': C.halo, 'text-halo-width': 1.8 } })
      ]
    };
  }

  // --------------------------------------------------------------- helpers

  function h(tag, props, kids) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    });
    return el;
  }
  // Drawn as strokes, one weight, square ends: the same hand as the ring.
  var ICONS = {
    find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 21 21',
    locate: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    layers: 'M12 3 2.5 8.5 12 14l9.5-5.5zM2.5 14 12 19.5 21.5 14',
    close: 'M5 5l14 14M19 5 5 19',
    down: 'M5 9l7 7 7-7',
    back: 'M15 4l-8 8 8 8',
    next: 'M9 4l8 8-8 8',
    sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M19.4 4.6l-2.1 2.1M6.7 17.3l-2.1 2.1'
  };
  function draw(box, d, cls) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', box);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', cls);
    d.forEach(function (x) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', x[0]);
      if (x[1]) p.setAttribute('stroke-width', x[1]);
      if (x[2]) p.setAttribute('class', x[2]);
      svg.appendChild(p);
    });
    return svg;
  }
  function icon(name) { return draw('0 0 24 24', [[ICONS[name]]], 'pm-icon pm-i-' + name); }
  // The Altair ring as a compass: half a stroke, half rays, and N where north is.
  function compass() {
    var rays = '';
    for (var i = 0; i < 9; i++) { var a = (18 + i * 18) * Math.PI / 180, l = [6.5, 8.5, 7, 9.5, 7.5, 9.5, 7, 8.5, 6.5][i], s = Math.sin(a), c = -Math.cos(a); rays += 'M' + (24 + s * 9).toFixed(1) + ' ' + (28 + c * 9).toFixed(1) + 'L' + (24 + s * (9 + l * 0.75)).toFixed(1) + ' ' + (28 + c * (9 + l * 0.75)).toFixed(1); }
    return draw('0 0 48 48', [['M24 39.5A11.5 11.5 0 0 1 24 16.5', 4.5], [rays, 2], ['M20.5 11V3l7 8V3', 2]], 'pm-ring');
  }
  function fmtBytes(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB'; }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  // ------------------------------------------------------------ data model

  var data = null;            // map-data.json
  var basePlaces = [];        // places.json shipped with the module
  var places = [];            // the three areas: essaouira, marrakesh, toubkal
  var spots = [];             // points with notes (places.json, merged with the caller's places)
  var missions = [];          // normalised missions

  function loadData() {
    return Promise.all([
      getJson('map-data.json', true),
      getJson('places.json', true).catch(function () { return []; })
    ]).then(function (r) { data = r[0]; basePlaces = Array.isArray(r[1]) ? r[1] : []; return data; });
  }

  function findPlaceId(v) {
    if (v == null) return null;
    var s = String(typeof v === 'object' ? (v.id || v.name || '') : v).toLowerCase();
    for (var i = 0; i < places.length; i++) {
      var p = places[i];
      if (s === p.id || s.indexOf(p.id) >= 0 || s.indexOf(p.name.toLowerCase()) >= 0) return p.id;
    }
    if (s.indexOf('imlil') >= 0) return 'toubkal';
    if (s.indexOf('marrakech') >= 0) return 'marrakesh';
    return null;
  }
  function num(v) { var n = typeof v === 'string' ? parseFloat(v) : v; return typeof n === 'number' && isFinite(n) ? n : null; }

  function toSpot(s) {
    return { id: String(s.id), place: findPlaceId(s.city || s.area || s.id), name: s.name || s.title || String(s.id),
      lat: num(s.lat), lon: num(s.lon != null ? s.lon : s.lng), note: s.note || s.text || '', light: s.light || '',
      label: s.label != null ? String(s.label) : null };
  }
  // The caller's places (data/places.json: {id, name, city, lat, lon, light?}) override the shipped
  // places.json by id; new ids with coordinates are added. Anything else (e.g. an id->name map) is ignored.
  function mergePlaces(given) {
    places = data.areas.map(function (p) { return Object.assign({}, p); });
    var byId = {};
    spots = [];
    basePlaces.forEach(function (b) { var s = toSpot(b); byId[s.id] = s; spots.push(s); });
    (Array.isArray(given) ? given : []).forEach(function (g) {
      if (!g || g.id == null) return;
      var s = byId[String(g.id)];
      var n = toSpot(g);
      if (s) {
        if (g.name) s.name = n.name;
        if (n.lat != null && n.lon != null) { s.lat = n.lat; s.lon = n.lon; }
        if (g.note || g.text) s.note = n.note;
        if (g.light) s.light = n.light;
        if (g.label != null) s.label = n.label;
        if (n.place) s.place = n.place;
      } else if (n.lat != null && n.lon != null) { byId[n.id] = n; spots.push(n); }
    });
    spots = spots.filter(function (s) { return s.lat != null && s.lon != null && s.place; });
  }

  function normLife(life) {
    if (!life) return null;
    var keys = ['A', 'L', 'I', 'F', 'E'];
    if (Array.isArray(life)) {
      var o = {};
      life.forEach(function (v, i) {
        if (v && typeof v === 'object') o[(v.k || v.key || v.letter || keys[i])] = v.v || v.value || '';
        else o[keys[i]] = v;
      });
      life = o;
    }
    if (typeof life !== 'object') return null;
    return keys.map(function (k) { return { k: k, v: life[k] != null ? String(life[k]) : '' }; }).filter(function (x) { return x.v; });
  }

  function normMissions(list) {
    var spotIds = {};
    spots.forEach(function (s) { spotIds[s.id] = s; });
    missions = (Array.isArray(list) ? list : []).filter(function (m) { return m && typeof m === 'object'; }).map(function (m, i) {
      var digits = String(m.id != null ? m.id : '').match(/\d+/);
      var n = num(m.n != null ? m.n : m.number) || (digits ? +digits[0] : i + 1);
      var placeId = findPlaceId(m.city || m.place_id || m.placeId || m.area || m.place || m.where);
      // Most specific first: the mission's own spot, then the module's suggestion for this
      // mission number (only if it is in the same city), then the mission's place id.
      var spot = spotIds[m.spot || m.spot_id || m.spotId] || null;
      var guess = data.mission_spots && spotIds[data.mission_spots[String(n)]];
      if (!spot && guess && (!placeId || guess.place === placeId)) spot = guess;
      if (!spot && m.place != null && spotIds[m.place]) spot = spotIds[m.place];
      if (spot && !placeId) placeId = spot.place;
      var lat = num(m.lat), lon = num(m.lon != null ? m.lon : m.lng);
      if ((lat == null || lon == null) && spot) { lat = spot.lat; lon = spot.lon; }
      if ((lat == null || lon == null) && placeId) {
        var p = places.filter(function (x) { return x.id === placeId; })[0];
        if (p) { lon = p.center[0]; lat = p.center[1]; }
      }
      var pass = m.pass || m.pass_mark || m.passMark || m.nailed || (typeof m.done === 'string' ? m.done : null);
      return {
        raw: m, n: n, id: m.id != null ? m.id : n, title: m.title || m.name || ('Mission ' + n),
        placeId: placeId, spot: spot, lat: lat, lon: lon, life: normLife(m.life || m.alife || m.strip),
        goal: m.goal || m.brief || '', pass: pass || '', stretch: m.stretch || m.stretch_goal || m.stretchGoal || '',
        rules: m.rules || m.rule || '', points: num(m.points)
      };
    }).filter(function (m) { return m.lat != null && m.lon != null; });
  }

  function loadFallbackMissions() {
    return getJson('../data/missions.json', true).then(function (d) {
      return Array.isArray(d) ? d : (d.missions || []);
    }).catch(function () {
      return getJson('../data.json', true).then(function (d) { return d.challenges || []; }).catch(function () { return []; });
    });
  }

  // ---------------------------------------------------------------- photos

  var dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB is not available')); return; }
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
        req.onsuccess = function () {
          var d = req.result;
          d.onclose = d.onversionchange = function () { try { d.close(); } catch (e) { /* closed */ } dbPromise = null; };
          resolve(d);
        };
        req.onerror = function () { reject(req.error); };
      }).catch(function (e) { dbPromise = null; throw e; });
    }
    return dbPromise;
  }
  function store(mode, fn, retried) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t;
        try { t = d.transaction(STORE, mode); } catch (e) { reject(e); return; }
        var out = fn(t.objectStore(STORE));
        t.oncomplete = function () { resolve(out && 'result' in out ? out.result : undefined); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('Storage aborted (is the phone full?)')); };
      });
    }).catch(function (e) {
      // iOS closes IndexedDB connections in the background: reopen once.
      if (!retried && e && e.name === 'InvalidStateError') { dbPromise = null; return store(mode, fn, true); }
      throw e;
    });
  }
  function allPhotos() { return store('readonly', function (s) { return s.getAll(); }).then(function (r) { return r || []; }); }
  function putPhoto(rec) { return store('readwrite', function (s) { s.put(rec); }); }
  function deletePhoto(id) { return store('readwrite', function (s) { s.delete(id); }); }
  function clearPhotos() { return store('readwrite', function (s) { s.clear(); }); }

  function drawToBlob(bmp, maxW, maxH, square) {
    var sw = bmp.width, sh = bmp.height, sx = 0, sy = 0, w, hgt;
    if (square) {
      var side = Math.min(sw, sh); sx = (sw - side) / 2; sy = (sh - side) / 2; sw = sh = side; w = hgt = maxW;
    } else {
      var k = Math.min(1, maxW / sw, maxH / sh); w = Math.round(sw * k); hgt = Math.round(sh * k);
    }
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = hgt;
    cv.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, w, hgt);
    return new Promise(function (resolve, reject) {
      cv.toBlob(function (b) { if (b) resolve({ blob: b, w: w, h: hgt }); else reject(new Error('Could not encode the thumbnail')); }, 'image/jpeg', 0.82);
    });
  }

  function decode(file) {
    // Ask the browser to downscale while decoding (40 MP files); fall back to a plain decode.
    return createImageBitmap(file, { resizeWidth: 720, resizeQuality: 'medium' }).catch(function () {
      return createImageBitmap(file);
    }).catch(function () {
      return exifr.thumbnail(file).then(function (u8) {
        if (!u8) throw new Error('no thumbnail');
        return createImageBitmap(new Blob([u8], { type: 'image/jpeg' }));
      });
    });
  }

  function readPhoto(file) {
    // One parse gives DateTimeOriginal plus latitude/longitude (the lite build fails on a 'pick' list).
    var metaP = exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false })
      .catch(function () { return null; });
    return Promise.all([metaP, decode(file)]).then(function (r) {
      var meta = r[0] || {}, bmp = r[1];
      var lat = num(meta.latitude), lon = num(meta.longitude);
      if (lat === 0 && lon === 0) { lat = lon = null; }
      var when = meta.DateTimeOriginal || meta.CreateDate || null;
      var takenAt = when instanceof Date && !isNaN(when) ? when.toISOString() : (file.lastModified ? new Date(file.lastModified).toISOString() : null);
      var done = function () { if (bmp.close) bmp.close(); };
      return Promise.all([drawToBlob(bmp, 96, 96, true), drawToBlob(bmp, 720, 720, false)]).then(function (b) {
        done();
        return {
          id: [file.name, file.size, file.lastModified].join(':'),
          name: file.name, takenAt: takenAt, lat: lat, lon: lon, located: lat != null && lon != null ? 'photo' : null,
          thumb: b[0].blob, preview: b[1].blob, w: b[1].w, h: b[1].h, addedAt: Date.now()
        };
      }, function (e) { done(); throw e; });
    });
  }

  var photos = [];            // records from IndexedDB
  var bitmaps = {};           // id -> Promise<ImageBitmap> for thumbs
  function thumbBitmap(rec) {
    if (!bitmaps[rec.id]) bitmaps[rec.id] = createImageBitmap(rec.thumb).catch(function () { return null; });
    return bitmaps[rec.id];
  }
  function refreshPhotos() {
    return allPhotos().then(function (list) {
      list.sort(function (a, b) { return String(a.takenAt || '').localeCompare(String(b.takenAt || '')); });
      photos = list;
      return list;
    }).catch(function () { photos = []; return photos; });
  }

  var importing = null;
  function addPhotos(fileList, onProgress) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f && (/^image\//.test(f.type) || /\.(jpe?g|heic|heif)$/i.test(f.name || ''));
    });
    var res = { added: 0, located: 0, unlocated: 0, skipped: 0, failed: 0 };
    if (!files.length) return Promise.resolve(res);
    var run = function () {
      return loadScript('vendor/exifr-lite.umd.js').then(refreshPhotos).then(function () {
        var have = {};
        photos.forEach(function (p) { have[p.id] = true; });
        var i = 0;
        function next() {
          if (i >= files.length) return Promise.resolve();
          var f = files[i++];
          if (onProgress) onProgress(i, files.length);
          ui.toast('Reading photo ' + i + ' of ' + files.length, true);
          var id = [f.name, f.size, f.lastModified].join(':');
          if (have[id]) { res.skipped++; return next(); }
          return readPhoto(f).then(function (rec) {
            return putPhoto(rec).then(function () {
              have[id] = true;
              res.added++;
              if (rec.located) res.located++; else res.unlocated++;
            });
          }).catch(function () { res.failed++; }).then(next);
        }
        return next();
      }).then(refreshPhotos).then(function () {
        if (res.added && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
        if (active) active.renderPhotos(true);
        var msg = [];
        if (res.located) msg.push(res.located + ' on the map');
        if (res.unlocated) msg.push(res.unlocated + ' to place by hand');
        if (res.skipped) msg.push(res.skipped + ' already added');
        if (res.failed) msg.push(res.failed + ' could not be read');
        ui.toast(msg.length ? 'Photos: ' + msg.join(', ') + '.' : 'No photos added.');
        return res;
      });
    };
    importing = (importing || Promise.resolve()).then(run, run);
    return importing;
  }

  // ---------------------------------------------------------------- offline

  function offlineStatus() {
    if (!hasCaches()) return Promise.resolve({ supported: false, saved: false, missing: FILES.length, total: FILES.length });
    return caches.open(CACHE).then(function (c) {
      return Promise.all(FILES.map(function (f) { return c.match(abs(f)).then(function (r) { return !!r; }); }));
    }).then(function (have) {
      var missing = have.filter(function (x) { return !x; }).length;
      return { supported: true, saved: missing === 0, missing: missing, total: FILES.length };
    });
  }
  var saving = null;
  function saveOffline(onProgress) {
    if (!hasCaches()) return Promise.reject(new Error('This browser cannot save files for offline use.'));
    if (saving) return saving;
    var bytes = 0, done = 0;
    saving = caches.open(CACHE).then(function (c) {
      var i = 0;
      function next() {
        if (i >= FILES.length) return Promise.resolve();
        var url = abs(FILES[i++]);
        return c.match(url).then(function (hit) {
          if (hit) return hit.clone().blob().then(function (b) { bytes += b.size; });
          return fetch(url, { cache: 'no-cache' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
            var copy = r.clone();
            return copy.blob().then(function (b) { bytes += b.size; return c.put(url, r); });
          });
        }).then(function () { done++; if (onProgress) onProgress(done, FILES.length); }).then(next);
      }
      return next();
    }).then(function () {
      lsSet('pocket-map-saved', { version: VERSION, bytes: bytes });
      cleanOldCaches();
      var keep = {}; FILES.forEach(function (f) { keep[abs(f)] = 1; }); // files left over from an older map
      caches.open(CACHE).then(function (c) { return c.keys().then(function (l) { l.forEach(function (q) { if (!keep[q.url]) c.delete(q); }); }); }).catch(function () {});
      return { saved: true, bytes: bytes };
    }).then(function (r) { saving = null; return r; }, function (e) { saving = null; throw e; });
    return saving;
  }

  // --------------------------------------------------------------- the view

  var ui = { toast: function () {} };
  var active = null;
  var mountSeq = 0;           // a newer mount() or unmount() makes older pending mounts stale
  var TURNED = 'pocket-map-turned';
  var COUNTRY = 'Morocco';
  var FAR_ZOOM = 10.5;
  var LOOSE = 25;             // metres of doubt above which the position is drawn with its ring

  function still() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  // A button on the map sits inside its marker, never is it: MapLibre places a marker with transform, and a pressed button's own transform (design.css, Reduce Motion) would throw it into the corner before the tap lands.
  function held(map, btn, anchor, ll) {
    var box = h('div', { class: 'pm-held' }, [btn]), mk = new maplibregl.Marker({ element: box, anchor: anchor }).setLngLat(ll).addTo(map);
    box.removeAttribute('role'); box.removeAttribute('aria-label'); // the button inside says what it is
    return mk;
  }
  // The new look on a short phone: a lower title, the tools in one row at the foot (look/field.css says the same height).
  function short(view) { return view.full && !!one('day') && matchMedia('(max-height: 640px)').matches; }
  function pageGround() { return document.documentElement.getAttribute('data-theme') === 'day' ? 'day' : 'night'; }

  // opts.full: the whole screen above the tab bar (the app's own #map-host). opts.bare: a picture of the map, no controls.
  // Anything else is a map inside another screen (the Journal): same print, on the black stock unless opts.ground says otherwise.
  function MapView(el, opts) {
    this.el = el;
    this.opts = opts || {};
    this.bare = !!this.opts.bare;
    this.full = !this.bare && (this.opts.full != null ? !!this.opts.full : el.id === 'map-host' && !this.opts.height);
    this.ground = this.opts.ground || (this.full || this.bare || one('day') ? pageGround() : 'night');
    this.markers = { missions: [], photos: [], places: [], me: null };
    this.layers = Object.assign({ missions: true, spots: true, photos: true }, lsGet(LAYER_KEY, {}));
    this.placing = null;
    this.watchId = null;
    this.dead = false;
    this.onResize = this.fit.bind(this);
  }

  MapView.prototype.build = function () {
    var self = this;
    var el = this.el;
    var back = this.full && el.parentNode ? el.parentNode.querySelector('.back') : null; // the app's own way back, drawn on the map
    el.textContent = '';
    el.classList.add('pm-host');

    this.mapEl = h('div', { class: 'pm-map', role: 'region', 'aria-label': 'Map, works offline' });
    this.toastEl = h('div', { class: 'pm-toast', role: 'status', 'aria-live': 'polite', hidden: true });
    this.sheet = h('div', { class: 'pm-sheet', role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Details', tabindex: '-1', hidden: true });
    this.scaleEl = h('div', { class: 'pm-scale' });
    var margin = h('div', { class: 'pm-margin' }, [this.scaleEl, h('div', { class: 'pm-credit' }, [
      h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, ['© OpenStreetMap contributors']), ' ',
      h('a', { href: 'https://protomaps.com', target: '_blank', rel: 'noopener' }, ['Protomaps']), ' ',
      h('a', { class: 'pm-relief', href: 'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM', target: '_blank', rel: 'noopener' }, ['Copernicus'])
    ])]);
    var stage = [this.mapEl];

    if (this.full) {
      this.nameEl = h('span', { class: 'pm-name-t' });
      this.nameBtn = h('button', { type: 'button', class: 'pm-name', onclick: function () { self.openPlaces(); } }, [this.nameEl, icon('down')]);
      this.southBtn = h('button', { type: 'button', class: 'pm-south', hidden: true, onclick: function () { self.openSouth(); } }, ['South is up']);
      var from = back && back.textContent.replace(/\s+/g, ' ').trim(), way = back ? h('button', { type: 'button', class: 'pm-back', onclick: function () { back.click(); } }, [icon('back'), one('day') ? this.wayEl = h('span', { text: from }) : from]) : null;
      this.wayName = from;
      stage.push(h('div', { class: 'pm-top' }, [
        one('day') ? h('div', { class: 'pm-line' }, [way, h('button', { type: 'button', class: 'pm-find', onclick: function () { self.openPlaces(); } }, [icon('find'), 'Find a place'])]) : way,
        this.nameBtn, this.southBtn
      ]));
    }
    if (!this.bare) {
      this.locateBtn = h('button', { type: 'button', class: 'pm-tool', 'aria-label': 'Where am I', 'aria-pressed': 'false', onclick: function () { self.toggleLocate(); } }, [icon('locate')]);
      this.ring = compass();
      this.turnBtn = h('button', { type: 'button', class: 'pm-tool pm-turn', 'aria-label': 'Turn the map south up', 'aria-pressed': 'false', onclick: function () { self.turn(); } }, [this.ring]);
      this.sunBtn = this.full && window.PocketSun ? h('button', { type: 'button', class: 'pm-tool', 'aria-label': 'Where the light is', 'aria-pressed': 'false', onclick: function () { self.toggleLight(); } }, [icon('sun')]) : null;
      stage.push(h('div', { class: 'pm-tools' }, [this.locateBtn, this.turnBtn, this.sunBtn,
        this.full ? h('button', { type: 'button', class: 'pm-tool', 'aria-label': 'Choose what the map shows', onclick: function () { self.openLayers(); } }, [icon('layers')]) : null]));
    }
    this.fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'pm-file', tabindex: '-1', 'aria-hidden': 'true',
      onchange: function () { var f = self.fileInput.files; if (f && f.length) addPhotos(f); self.fileInput.value = ''; } });
    this.foot = h('div', { class: 'pm-low' });
    this.saveBtn = h('button', { type: 'button', class: 'pm-plate pm-keep', hidden: true, onclick: function () { self.saveOffline(true); } });
    this.placeBtn = h('button', { type: 'button', class: 'pm-plate', hidden: true, onclick: function () { self.openUnplaced(); } });
    this.banner = h('div', { class: 'pm-plate pm-banner', hidden: true });
    this.foot.appendChild(this.saveBtn); this.foot.appendChild(this.placeBtn); this.foot.appendChild(this.banner); this.foot.appendChild(this.toastEl);
    if (!this.bare) stage.push(this.foot, this.sheet);

    this.root = h('div', { class: 'pm-root pm-print' + (this.full ? ' pm-full' : '') + (this.bare ? ' pm-bare' : ''), 'data-ground': this.ground }, [
      h('div', { class: 'pm-stage' }, stage), margin, this.fileInput
    ]);
    el.appendChild(this.root);
    if (!this.full && !this.bare && one('day')) { this.saveBtn.className = 'pm-word'; el.appendChild(this.saveBtn); }
    if (this.full) document.documentElement.classList.add('pm-on');
    this.boundToast = this.toast.bind(this);
    ui.toast = this.boundToast;
    this.paintRoot();
    this.fit();
    if (this.wayEl && document.fonts) document.fonts.ready.then(function () { self.fitWay(); });
    window.addEventListener('resize', this.onResize);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(function () { if (self.map) self.map.resize(); }); this.ro.observe(this.mapEl); }
    this.keyHandler = function (e) { if (e.key === 'Escape') { if (self.placing) self.stopPlacing(); else self.closeSheet(); } };
    document.addEventListener('keydown', this.keyHandler);
    if (!this.opts.ground && (this.full || this.bare || one('day')) && window.MutationObserver) {
      this.mo = new MutationObserver(function () { var g = pageGround(); if (g !== self.ground) { self.ground = g; self.root.setAttribute('data-ground', g); self.ink(self.inkOf || 'all'); } });
      this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (this.bare) this.root.addEventListener('click', function () { if (self.opts.onOpen) self.opts.onOpen(); else location.hash = '#/map'; });
    this.dragSheet();
  };

  // The whole screen down to the tab bar; inside another screen, the height that screen asks for.
  MapView.prototype.fitWay = function () {
    var w = this.wayEl; if (!w || this.dead) return;
    w.textContent = this.wayName; w.parentNode.removeAttribute('aria-label');
    if (w.scrollWidth > w.clientWidth) { w.textContent = 'Back'; w.parentNode.setAttribute('aria-label', 'Back to ' + this.wayName); }
  };
  MapView.prototype.fit = function () {
    if (!this.root) return;
    this.fitWay();
    if (this.full) {
      var tabs = document.querySelector('.tabs');
      this.root.style.bottom = (tabs ? Math.round(tabs.getBoundingClientRect().height) : 0) + 'px';
    } else if (this.opts.height) this.root.style.height = this.opts.height;
    if (this.map) this.map.resize();
  };

  // ------------------------------------------------------------ inks

  MapView.prototype.paintRoot = function () {
    var s = this.root.style;
    [['--pm-paper', C.paper], ['--pm-ink', C.ink], ['--pm-soft', C.soft], ['--pm-raise', C.raise], ['--pm-hair', C.hair], ['--pm-second', C.second], ['--pm-sea', C.sea], ['--pm-mark', C.mark]].forEach(function (p) { s.setProperty(p[0], p[1]); });
  };
  // Change the inks in place: every paint value of the style, nothing else. The colours cross over while the map travels.
  MapView.prototype.ink = function (id) {
    var map = this.map;
    this.inkOf = id;
    C = inksFor(id, this.ground);
    this.paintRoot();
    if (this.light) this.light.ink(C);
    if (this.kept) this.kept.ink(C);
    if (!map || !map.getLayer('earth')) return;
    screens(map);
    buildStyle().layers.concat(ownLayers()).forEach(function (l) {
      if (!map.getLayer(l.id)) return;
      Object.keys(l.paint || {}).forEach(function (k) { if (!/pattern|translate/.test(k)) map.setPaintProperty(l.id, k, l.paint[k]); });
    });
  };
  // Which place the middle of the screen is in: its name and its inks follow the finger.
  MapView.prototype.follow = function () {
    var c = this.map.getCenter(), z = this.map.getZoom(), at = 'all';
    if (z >= FAR_ZOOM) places.forEach(function (p) { var b = p.bounds; if (c.lng > b[0] && c.lng < b[2] && c.lat > b[1] && c.lat < b[3]) at = p.id; });
    this.setPlace(at);
  };
  // Far out the places are names; close in, the painted name steps back and leaves the lanes to the eye.
  MapView.prototype.zoomed = function () {
    var z = this.map.getZoom();
    this.root.classList.toggle('pm-far', z < FAR_ZOOM);
    this.hills();
    this.root.classList.toggle('pm-near', z > 15.7);
  };
  // Copernicus is named wherever its heights are drawn, a licence condition: from zoom 10, any part of the relief in view.
  MapView.prototype.hills = function () {
    var b = this.map.getBounds(), on = this.map.getZoom() >= 10 && b.getWest() < RELIEF[2] && b.getEast() > RELIEF[0] && b.getSouth() < RELIEF[3] && b.getNorth() > RELIEF[1];
    this.root.classList.toggle('pm-hills', on);
    return on;
  };
  MapView.prototype.setPlace = function (id) {
    if (this.current === id && this.inkOf) return;
    this.current = id;
    var name = id === 'all' ? COUNTRY : placeName(id);
    if (this.nameEl) { this.nameEl.textContent = name; this.nameBtn.setAttribute('aria-label', name + '. Choose a place'); }
    this.root.setAttribute('data-place', id);
    this.ink(id);
    if (this.full) lsSet(VIEW_KEY, { place: id });
  };

  // ------------------------------------------------------------ start

  MapView.prototype.start = function () {
    var self = this;
    var saved = this.full ? lsGet(VIEW_KEY, null) : null;
    var first = this.opts.place ? findPlaceId(this.opts.place) || (this.opts.place === 'all' ? 'all' : null) : null;
    first = first || (saved && saved.place) || 'all';
    if (this.opts.focus && this.opts.focus.mission != null) missions.forEach(function (m) { if (String(m.n) === String(self.opts.focus.mission) && m.placeId) first = m.placeId; });
    C = inksFor(first, this.ground);
    if (one('day')) { FACE = ['Altair Narrow Semibold,Altair Narrow']; FACE_M = ['Altair Narrow Medium,Altair Narrow']; } else { FACE = ['Plex Cond Semibold,Plex Cond']; FACE_M = ['Plex Cond Medium,Plex Cond']; }
    this.inkOf = first;
    var map = this.map = new maplibregl.Map({
      container: this.mapEl,
      style: once(buildStyle()),
      center: [-8.6, 31.35], zoom: 7,
      minZoom: 5.5, maxZoom: 18.5,
      maxBounds: [[-14.5, 27.5], [-3, 35.5]],
      attributionControl: false, interactive: !this.bare,
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
      renderWorldCopies: false, fadeDuration: 120
    });
    screens(map);
    if (!this.bare) { map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); }
    this.scale = new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 64 });
    this.scaleEl.appendChild(this.scale.onAdd(map));
    if (this.opts.south) map.setBearing(180);
    this.show(first, true);
    this.turned();
    this.zoomed();
    map.on('load', function () {
      if (self.dead) return;
      self.addTrail();
      self.addSpots();
      self.addPlaceMarkers();
      self.addMissionPins();
      self.renderPhotos(true);
      self.applyLayers();
      var at = self.full && /^#\/map\/at\/(-?[\d.]+),(-?[\d.]+)(?:,([\d.]+))?(?:\/(.+))?/.exec(location.hash), spot = self.full && /^#\/map\/spot\/([\w-]+)/.exec(location.hash), said = '';
      try { said = decodeURIComponent(at && at[4] || ''); } catch (e) { /* a broken address: the mark has no name */ }
      if (at && Math.abs(at[2]) <= 85 && Math.abs(at[1]) <= 180) self.mark([+at[1], +at[2]], Math.min(18, +at[3] || 16), said);
      else if (spot) self.goSpot(spot[1]);
      else if (self.opts.focus && self.opts.focus.mission != null) self.focusMission(self.opts.focus.mission);
      else if (self.full && /^#\/map\/light/.test(location.hash)) self.toggleLight();
      else if (self.full && /^#\/map\/sounds/.test(location.hash)) { /* opened when the sounds are read */ }
      else if (self.full && /^#\/map\/south/.test(location.hash)) self.turn(true);
      else if (self.full) self.hint();
      if (self.full) self.openKept();
      self.fitWay();
      self.ready = true;
      if (self.opts.ready) self.opts.ready(map);
    });
    map.on('moveend', function () { self.follow(); self.hills(); self.layPins(); self.renderPhotos(false); });
    map.on('zoom', function () { self.zoomed(); });
    map.on('rotate', function () { if (self.ring) self.ring.style.transform = 'rotate(' + -map.getBearing() + 'deg)'; });
    map.on('dragstart', function () { self.following = false; self.endHint(false); });
    map.on('click', function (e) {
      if (self.placing) { self.placeAt(e.lngLat); return; }
      if (!self.spotClicked && !self.justPlaced) self.closeSheet();
    });
    map.on('error', function (e) {
      if (window.console) console.warn('PocketMap:', e && e.error ? (e.error.message || e.error) : e);
      if (e && e.error && /Could not load|HTTP|Failed to fetch|NetworkError/.test(String(e.error.message || e.error))) {
        self.toast('Part of the map is not on this phone yet. Open it once with a connection.');
      }
    });
    if (this.bare) return;
    this.updatePlaceButton();
    // First visit with a connection: save everything for offline in the background.
    offlineStatus().then(function (s) {
      if (s.saved || !s.supported) return;
      if (navigator.onLine && !(navigator.connection && navigator.connection.saveData)) self.saveOffline(false);
      else self.updateOfflineButton();
    });
  };

  MapView.prototype.show = function (id, instant, bearing) {
    var map = this.map;
    if (!map) return;
    var top = this.full ? 190 : 40, // the title, and a pin above the topmost mark
      right = this.bare ? 24 : 72, low = this.full ? 40 : 30, b, pad, brief = short(this);
    if (brief) { top = 158; right = 24; low = 72; }
    if (this.full && one('day') && !lsGet(TURNED, 0) && !this.southUp) low = brief ? 130 : 92; // the question about north lies at the foot: no pin opens under it
    this.setPlace(id);
    this.closeSheet();
    if (id === 'all') {
      b = places.reduce(function (acc, p) {
        return [Math.min(acc[0], p.bounds[0]), Math.min(acc[1], p.bounds[1]), Math.max(acc[2], p.bounds[2]), Math.max(acc[3], p.bounds[3])];
      }, [180, 90, -180, -90]);
      pad = { top: top + 30, bottom: 70, left: 70, right: brief ? 90 : map.getContainer().clientHeight < 640 ? 136 : 100 }; // on a short screen the names stand beside the tools, not over them
    } else {
      var p = places.filter(function (x) { return x.id === id; })[0];
      if (!p) { this.show('all', instant); return; }
      b = p.view || p.bounds;
      pad = { top: top, bottom: low, left: 20, right: right };
    }
    var box = map.getContainer().getBoundingClientRect(), small = box.height < 320 || !!this.opts.small; // Walk's map can be taller and is still the small one
    if (small) pad = one('day') && id === 'all' ? { top: 32, bottom: 32, left: 64, right: 128 } : 16; // the three names whole, clear of the buttons
    var turned = bearing == null ? map.getBearing() : bearing, moves = !instant && !still(), area = [[b[0], b[1]], [b[2], b[3]]];
    if (one('day') && small && id !== 'all') { // the lanes of a medina are drawn from zoom 13, and the contours of Toubkal end east and west of the trail: a small map never opens below the one or wider than the other
      var cam = map.cameraForBounds(area, { padding: pad, bearing: turned }), hill = id === 'toubkal', from = hill ? Math.log2(box.width * 360 / 512 / (RELIEF[2] - RELIEF[0])) + 0.02 : LANES_FROM;
      if (cam && cam.zoom < from) { map.easeTo({ center: hill ? [(RELIEF[0] + RELIEF[2]) / 2, cam.center.lat] : cam.center, zoom: from, bearing: turned, animate: moves, duration: 1400, essential: true }); return; }
    }
    map.fitBounds(area, { padding: pad, bearing: turned, animate: moves, duration: 1400, essential: true });
  };

  // ------------------------------------------------------------ turn: south up

  MapView.prototype.isSouth = function () { return Math.abs(this.map.getBearing()) > 90; };
  MapView.prototype.turn = function (to) {
    var self = this, map = this.map, south = to == null ? !this.southUp : !!to;
    this.southUp = south;
    this.endHint(true);
    this.turned();
    if (window.PocketSound) window.PocketSound.play('detent');
    if (this.markers.places.length) this.addPlaceMarkers();
    if (this.full && this.current === 'all' && map.getZoom() < FAR_ZOOM) { this.show('all', false, south ? 180 : 0); if (still()) { this.layPins(); return; } } // the country is fitted again: the title and the tools now stand over its other end
    else if (still()) { map.jumpTo({ bearing: south ? 180 : 0 }); this.layPins(); return; }
    else map.easeTo({ bearing: south ? 180 : 0, duration: 1200, essential: true, easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } });
    map.once('moveend', function () { if (!self.dead) self.layPins(); });
  };
  MapView.prototype.turned = function () {
    var south = this.southUp = this.southUp == null ? this.isSouth() : this.southUp;
    if (this.southBtn) this.southBtn.hidden = !south;
    if (this.turnBtn) { this.turnBtn.setAttribute('aria-pressed', String(south)); this.turnBtn.setAttribute('aria-label', south ? 'Turn the map north up' : 'Turn the map south up'); }
    if (this.ring) this.ring.style.transform = 'rotate(' + -this.map.getBearing() + 'deg)';
  };
  // What you kept: photos, sounds, words and walks. A file of its own too; if it fails the map is as it was.
  MapView.prototype.keptHost = function () {
    var self = this;
    return { map: this.map, h: h, icon: icon, ink: function () { return C; }, stage: this.root.querySelector('.pm-stage'), still: still,
      toast: function (t) { self.toast(t); }, dead: function () { return self.dead; },
      sheet: function (nodes, label, at, onClose) { self.openSheet(nodes, label, at, onClose); }, done: function () { self.layPins(); },
      near: function () { var p = places.filter(function (x) { return x.id === self.current; })[0]; return p ? function (e) { var b = p.bounds; return e.place.lon > b[0] && e.place.lon < b[2] && e.place.lat > b[1] && e.place.lat < b[3]; } : null; },
      laid: function (boxes) { self.keptBoxes = boxes; self.pinSig = self.townSig = ''; self.layPins(); } }; // the mission numbers and the names step aside for what you kept
  };
  MapView.prototype.openKept = function () {
    var self = this;
    return loadScript('pocket-kept.js').then(function () {
      if (self.dead) return null;
      self.kept = window.PocketKept.open(self.keptHost());
      return self.kept.load().then(function (k) {
        if (self.dead) return;
        k.show(self.layers.photos);
        if (/^#\/map\/sounds/.test(location.hash)) self.listen(true);
      });
    }).catch(function (e) { if (window.console) console.warn('PocketMap: kept', e); });
  };
  MapView.prototype.listen = function (on) {
    if (!this.kept) return;
    this.closeSheet(); this.endHint(false);
    if (on && this.light) this.light.close();
    this.kept.listen(on);
  };
  // The light: a file of its own, fetched when the sun is tapped. The map does not depend on it.
  MapView.prototype.toggleLight = function () {
    var self = this;
    if (this.light) { this.light.close(); return; }
    if (!this.sunBtn || this.lighting) return;
    this.lighting = true;
    if (this.kept) this.kept.listen(false);
    this.closeSheet(); this.endHint(false);
    this.sunBtn.setAttribute('aria-pressed', 'true');
    Promise.all([loadScript('pocket-light.js'), getJson('light-toubkal.json', false).catch(function () { return null; })]).then(function (r) {
      self.lighting = false;
      if (self.dead) return;
      self.light = window.PocketLight.open({ map: self.map, stage: self.root.querySelector('.pm-stage'), ink: C, icon: icon, skyline: r[1],
        place: function () { return self.current; }, spots: function () { return spots; },
        done: function () { self.light = null; if (self.sunBtn) { self.sunBtn.setAttribute('aria-pressed', 'false'); } } });
    }).catch(function () {
      self.lighting = false;
      self.sunBtn.setAttribute('aria-pressed', 'false');
      self.toast('The light could not load. The map works without it.');
    });
  };
  // One line, one gesture, once (World Upside Down, src/onboarding.ts).
  MapView.prototype.hint = function () {
    var self = this;
    if (lsGet(TURNED, 0) || this.southUp) return;
    this.hintEl = h('div', { class: 'pm-hint' }, [
      h('button', { type: 'button', class: 'pm-hint-t', onclick: function () { self.turn(true); } }, ['Who decided north goes on top? Turn it.']),
      h('button', { type: 'button', class: 'pm-hint-x', onclick: function () { self.endHint(true); } }, ['Skip'])
    ]);
    this.foot.appendChild(this.hintEl);
    this.layTown();
  };
  MapView.prototype.endHint = function (forGood) {
    if (forGood) lsSet(TURNED, 1);
    if (this.hintEl) { this.hintEl.remove(); this.hintEl = null; this.layTown(); }
  };
  MapView.prototype.openSouth = function () {
    this.openSheet([
      h('h2', { class: 'pm-h', text: 'South is up' }),
      h('p', { text: 'In 1154 al-Idrisi finished a world map for King Roger II of Sicily, with south at the top. That was common practice in Islamic map making.' }),
      h('p', { text: 'Walk ten minutes with the map like this. What do you notice first?' }),
      h('p', { class: 'pm-src' }, [h('a', { href: 'https://blogs.loc.gov/loc/2021/08/the-islamic-world-map-of-1154/', target: '_blank', rel: 'noopener' }, ['Library of Congress, The Islamic World Map of 1154'])])
    ], 'South is up');
  };

  // ------------------------------------------------------- spots and pins

  // Layers of our own, so ink() can repaint them with the rest.
  function ownLayers() {
    var round = { 'line-cap': 'round', 'line-join': 'round' };
    return [
      { id: 'pm-accuracy', type: 'fill', source: 'pm-accuracy', paint: { 'fill-color': C.ink, 'fill-opacity': 0.12 } },
      { id: 'pm-accuracy-line', type: 'line', source: 'pm-accuracy', paint: { 'line-color': C.ink, 'line-width': 1.5 } },
      { id: 'pm-trail-case', type: 'line', source: 'pm-trail', layout: round, paint: { 'line-color': C.paper, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 7, 17, 10] } },
      { id: 'pm-trail', type: 'line', source: 'pm-trail', layout: round, paint: { 'line-color': C.ink, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 14, 3.5, 17, 5], 'line-dasharray': [2, 1.2] } },
      { id: 'pm-trail-hit', type: 'line', source: 'pm-trail', paint: { 'line-width': 24, 'line-opacity': 0 } },
      { id: 'pm-spots-dot', type: 'circle', source: 'pm-spots', minzoom: FAR_ZOOM, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 3, 14, 5, 17, 7], 'circle-color': C.ink, 'circle-stroke-color': C.paper, 'circle-stroke-width': 2 } },
      { id: 'pm-spots-label', type: 'symbol', source: 'pm-spots', minzoom: 11.5,
        layout: { 'text-field': ['get', 'name'], 'text-font': FACE, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 16, 17, 19],
          'text-variable-anchor-offset': ['top', [0, 0.7], 'bottom', [0, -0.7], 'left', [0.7, 0], 'right', [-0.7, 0], 'top', [0, 1.9], 'bottom', [0, -1.9], 'left', [1.9, 0], 'right', [-1.9, 0], 'top', [0, 2.9], 'bottom', [0, -2.9]], // further out when a photo or a sound stands on the mark
          'text-justify': 'auto', 'text-max-width': 8, 'text-line-height': 1.05, 'text-optional': true },
        paint: { 'text-color': C.ink, 'text-halo-color': C.paper, 'text-halo-width': 2.2 } },
      { id: 'pm-pinbox', type: 'symbol', source: 'pm-spots', minzoom: FAR_ZOOM, filter: ['>', ['get', 'n'], 0],
        layout: { 'icon-image': ['match', ['get', 'n'], 1, 'pm-box-1', 2, 'pm-box-2', 'pm-box-3'], 'icon-allow-overlap': true, 'icon-padding': 1 }, paint: {} },
      { id: 'pm-townbox', type: 'symbol', source: 'pm-town', layout: { 'icon-image': ['get', 'box'], 'icon-allow-overlap': true, 'icon-padding': 1 }, paint: {} },
      { id: 'pm-spots-hit', type: 'circle', source: 'pm-spots', minzoom: FAR_ZOOM, paint: { 'circle-radius': 22, 'circle-opacity': 0 } }
    ];
  }
  function own(id) { return ownLayers().filter(function (l) { return l.id === id; })[0]; }
  function empty() { return { type: 'FeatureCollection', features: [] }; }

  // Imlil to the summit, routed along OpenStreetMap paths (see README). Drawn under the spots.
  MapView.prototype.addTrail = function () {
    var self = this, map = this.map;
    map.addSource('pm-accuracy', { type: 'geojson', data: empty() });
    map.addSource('pm-trail', { type: 'geojson', data: empty() });
    ['pm-accuracy', 'pm-accuracy-line', 'pm-trail-case', 'pm-trail', 'pm-trail-hit'].forEach(function (id) { map.addLayer(own(id), 'road-labels'); }); // lines under the names
    if (!this.bare) map.on('click', 'pm-trail-hit', function () {
      if (self.placing || self.justPlaced || self.spotClicked) return;
      self.clicked();
      self.openSheet([
        h('h2', { class: 'pm-h', text: 'Imlil to the summit' }),
        h('p', { text: 'Past Aroumd (Aremd), go only with an accredited guide, and carry your passport: local authorities require a guide for every climb and have checkpoints on the way.' }),
        h('p', { text: 'In winter, ice and avalanches are a risk even with a guide.' }),
        h('p', { text: 'The usual way up: Imlil, Aroumd, Sidi Chamharouch, the refuges, then the summit. Drawn from OpenStreetMap paths; your guide decides the route on the day.' }),
        h('p', { text: 'Shoot when the group stops, not while you climb.' })
      ], 'Imlil to the summit');
    });
    getJson('toubkal-trail.geojson', false).then(function (fc) {
      if (!self.dead && map.getSource('pm-trail')) map.getSource('pm-trail').setData(fc);
    }).catch(function () {});
  };
  MapView.prototype.clicked = function () { var self = this; this.spotClicked = true; setTimeout(function () { self.spotClicked = false; }, 0); };

  function atSpot(s) { return missions.filter(function (m) { return m.lat === s.lat && m.lon === s.lon; }); }
  // Hide basemap labels that repeat a spot's or a town's name, so a place is not labelled twice. In the style from its first frame: a filter set later shows both names until the tiles are laid again.
  function once(style) {
    var hide = (data.hide_basemap_labels || []).concat(spots.map(function (s) { return s.name; }), places.map(function (p) { return p.name; }));
    return Object.assign({}, style, { layers: style.layers.map(function (l) {
      return ['poi-labels', 'place-labels', 'poi-dots'].indexOf(l.id) < 0 ? l : Object.assign({}, l, { filter: ['all', l.filter, ['!', ['in', NAME, ['literal', hide]]], ['!', ['in', ['coalesce', ['get', 'name'], ''], ['literal', hide]]]] }); // the local name too: OpenStreetMap has an "Imlil" that is "Imlil, Atlas Mountains" in English
    }) });
  }
  function shortName(s) { // new look: the town is already written on the map, so "Essaouira port" is "Port" there; its sheet keeps the whole name
    if (s.label != null) return s.label;
    var n = one('day') ? s.name.replace(/^(Essaouira|Marrakesh) (?=.)/, '') : s.name;
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  MapView.prototype.spotData = function () {
    var on = this.layers.missions;
    return { type: 'FeatureCollection', features: spots.map(function (s) {
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, name: shortName(s), n: on ? Math.min(3, atSpot(s).length) : 0 } };
    }) };
  };
  MapView.prototype.addSpots = function () {
    var self = this, map = this.map;
    map.addSource('pm-spots', { type: 'geojson', data: this.spotData() });
    [1, 2, 3].forEach(function (n) { // clear boxes the size of the pins: labels keep out of them
      var w = 30 * n + 4, d = 34; if (!map.hasImage('pm-box-' + n)) map.addImage('pm-box-' + n, { width: w, height: d, data: new Uint8ClampedArray(w * d * 4) });
    });
    map.addSource('pm-town', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); this.townSig = '';
    ['pm-spots-dot', 'pm-spots-label', 'pm-pinbox', 'pm-townbox', 'pm-spots-hit'].forEach(function (id) { map.addLayer(own(id)); });
    if (this.bare) return;
    map.on('click', 'pm-spots-hit', function (e) {
      if (self.placing || self.justPlaced || !e.features || !e.features.length) return;
      var id = e.features[0].properties.id;
      var s = spots.filter(function (x) { return x.id === id; })[0];
      if (s) { self.clicked(); self.openSpot(s); }
    });
    map.on('mouseenter', 'pm-spots-hit', function () { map.getCanvas().classList.add('pm-pointer'); });
    map.on('mouseleave', 'pm-spots-hit', function () { map.getCanvas().classList.remove('pm-pointer'); });
  };

  MapView.prototype.addPlaceMarkers = function () {
    var self = this, south = this.southUp == null ? this.isSouth() : this.southUp;
    this.markers.places.forEach(function (mk) { mk.remove(); });
    this.markers.places = places.map(function (p) { // Toubkal is close below Marrakesh: one name under its point, one above, the other way round with south up
      var btn = h('button', { type: 'button', class: 'pm-place', 'aria-label': p.name, onclick: function (e) { e.stopPropagation(); self.show(p.id); } }, [h('span', { text: p.name })]);
      var top = !self.full && one('day') && p.id === 'toubkal' && spots.filter(function (x) { return x.id === 'toubkal-summit'; })[0]; // a small map: the name stands at the end of the trail it names, not across it
      if (top) return held(self.map, btn, south ? 'top-right' : 'bottom-left', [top.lon, top.lat]).setOffset([south ? 20 : -20, 0]);
      if (!self.full && one('day') && p.id === 'essaouira') return held(self.map, btn, south ? 'left' : 'right', [-9.7717, 31.5162]);   // a town by the sea: its name lies on the water beside the ramparts, the streets stay free
      return held(self.map, btn, p.id === 'toubkal' ? (south ? 'bottom' : 'top') : p.id === 'marrakesh' ? (south ? 'top' : 'bottom') : 'center', p.center);
    });
  };

  MapView.prototype.isDone = function (m) {
    try { return !!(this.opts.isDone && this.opts.isDone(m.raw)); } catch (e) { return false; }
  };

  // Missions at one spot are one strip of numbered squares; layPins() finds each strip a free side of its spot.
  MapView.prototype.addMissionPins = function () {
    var self = this;
    if (this.dead || !this.map) return;
    this.markers.missions.forEach(function (mk) { mk.remove(); });
    this.markers.missions = [];
    var strips = {};
    missions.forEach(function (m) { var key = m.lat.toFixed(5) + ',' + m.lon.toFixed(5); (strips[key] = strips[key] || []).push(m); });
    Object.keys(strips).forEach(function (key) {
      var list = strips[key], at = spots.filter(function (s) { return s.lat === list[0].lat && s.lon === list[0].lon; })[0];
      var box = h('div', { class: 'pm-pins', role: 'group', 'aria-label': at ? at.name : 'Missions' }, list.map(function (m) {
        var done = self.isDone(m);
        return h('button', { type: 'button', class: 'pm-pin' + (done ? ' pm-done' : ''), tabindex: self.bare ? '-1' : null,
          'aria-label': 'Mission ' + m.n + ': ' + m.title + (done ? ' (done)' : ''),
          onclick: function (e) { if (self.bare) return; e.stopPropagation(); if (!self.placing) self.openMission(m); } }, [h('span', { text: String(m.n) })]);
      }));
      var mk = new maplibregl.Marker({ element: box, anchor: 'center' }).setLngLat([list[0].lon, list[0].lat]).addTo(self.map);
      mk.pmN = list.length;
      mk.pmLat = list[0].lat;
      self.markers.missions.push(mk);
    });
    this.pinSig = '';
    this.layPins();
  };
  // A small map may keep the painted town names close in (the Walk page does): no other name goes under one, under the tools or under what you kept, and a mark a town name would cover steps back.
  MapView.prototype.layTown = function () {
    var map = this.map, list = [], off = ['match', ['get', 'id']], under = [];
    if (this.dead || !map || !map.getSource('pm-town')) return;
    var close = !this.full || !this.root.classList.contains('pm-far'), c = map.getCenter(), sig = close + '/' + map.getZoom().toFixed(1) + '/' + Math.round(map.getBearing()) + '/' + c.lng.toFixed(5) + '/' + c.lat.toFixed(5), top = this.full && this.root.querySelector('.pm-top'), T = top && top.getBoundingClientRect(), box = map.getContainer();
    if (T) sig += '/' + [T.width, T.height, box.clientWidth, box.clientHeight].map(Math.round).join('/') + this.root.classList.contains('pm-near');
    if (!this.full) sig += '/' + box.clientWidth + 'x' + box.clientHeight;
    var asked = this.full && one('day') && this.hintEl; if (asked) sig += '/asked';
    if (sig === this.townSig) return;
    this.townSig = sig;
    var o = map.getContainer().getBoundingClientRect();
    function clear(i, r, ll) { // an empty picture the size of r, at ll: names keep out of it
      var p = map.project(ll), w = Math.ceil(r.width) + 8, hh = Math.ceil(r.height) + 8, box = 'pm-town-' + w + 'x' + hh;
      if (!map.hasImage(box)) map.addImage(box, { width: w, height: hh, data: new Uint8ClampedArray(w * hh * 4) });
      list.push({ type: 'Feature', geometry: { type: 'Point', coordinates: ll.toArray() }, properties: { id: i, box: box } });
      off.push(i, ['literal', [Math.round(r.left - o.left + r.width / 2 - p.x), Math.round(r.top - o.top + r.height / 2 - p.y)]]);
    }
    if (close) this.markers.places.forEach(function (mk, i) {
      var r = mk.getElement().querySelector('span').getBoundingClientRect();
      if (!r.width) return;
      var l = r.left - o.left, t = r.top - o.top;
      spots.forEach(function (s) { var d = map.project([s.lon, s.lat]); if (d.x > l - 9 && d.x < l + r.width + 9 && d.y > t - 9 && d.y < t + r.height + 9) under.push(s.id); });
      clear(i, r, mk.getLngLat());
    });
    var tools = (one('day') || list.length && !this.full) && this.root.querySelector('.pm-tools'), q = tools && tools.getBoundingClientRect();
    if (q && q.width) clear(99, q, map.unproject([q.left - o.left + q.width / 2, q.top - o.top + q.height / 2]));
    if (one('day')) [[0, 0, o.width, 0], [0, o.height, o.width, 0], [0, 0, 0, o.height], [o.width, 0, 0, o.height]].forEach(function (e, i) { // a small map cuts no name at its edge: a name finds room inside or is not written
      clear(90 + i, { left: o.left + e[0], top: o.top + e[1], width: e[2], height: e[3] }, map.unproject([e[0] + e[2] / 2, e[1] + e[3] / 2]));
    });
    if (T && T.width) { // on the full map no name slides under the paper of the title; close in, that paper is only behind the way back (map.css)
      var near = this.root.classList.contains('pm-near'), tw = near && !one('day') ? T.width / 2 + 15 : T.width, th = near && !short(this) ? T.height - 39 : T.height;
      clear(98, { left: T.left, top: T.top, width: tw, height: th }, map.unproject([T.left - o.left + tw / 2, T.top - o.top + th / 2]));
    }
    if (asked) { var A = asked.getBoundingClientRect(); clear(97, A, map.unproject([A.left - o.left + A.width / 2, A.top - o.top + A.height / 2])); }
    (this.keptBoxes || []).forEach(function (b, i) { clear(200 + i, { left: o.left + b[0], top: o.top + b[1], width: b[2] - b[0], height: b[3] - b[1] }, map.unproject([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])); });
    if (list.length) { off.push(['literal', [0, 0]]); map.setLayoutProperty('pm-townbox', 'icon-offset', off); }
    ['pm-spots-dot', 'pm-spots-label'].forEach(function (id) { map.setFilter(id, under.length ? ['!', ['in', ['get', 'id'], ['literal', under]]] : null); });
    map.getSource('pm-town').setData({ type: 'FeatureCollection', features: list });
  };
  MapView.prototype.layPins = function () {
    var map = this.map, self = this;
    this.layTown();
    if (this.dead || !map || !map.getLayer('pm-pinbox') || !this.markers.missions.length) return;
    var sig = map.getZoom().toFixed(1) + '/' + Math.round(map.getBearing()) + '/' + this.markers.missions.length;
    if (sig === this.pinSig) return;
    this.pinSig = sig;
    var used = spots.map(function (s) { var p = map.project([s.lon, s.lat]); return [p.x - 7, p.y - 7, p.x + 7, p.y + 7]; }).concat(this.keptBoxes || []), off = ['match', ['get', 'id']];
    var sides = [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2], [2, 0], [-2, 0], [0, 2], [1, -2], [-1, -2], [1, 2], [-1, 2]];
    this.markers.missions.slice().sort(function (a, b) { return b.pmLat - a.pmLat; }).forEach(function (mk) {
      var p = map.project(mk.getLngLat()), w = mk.pmN * 30, hh = 30, best = null, least = Infinity;
      sides.some(function (s) {
        var x = p.x + Math.sign(s[0]) * (w / 2 + (Math.abs(s[0]) > 1 ? 34 : 12)), y = p.y + Math.sign(s[1]) * (hh / 2 + (Math.abs(s[1]) > 1 ? 34 : 12)), r = [x - w / 2 - 1, y - hh / 2 - 1, x + w / 2 + 1, y + hh / 2 + 1], hit = 0;
        used.forEach(function (u) { hit += Math.max(0, Math.min(r[2], u[2]) - Math.max(r[0], u[0])) * Math.max(0, Math.min(r[3], u[3]) - Math.max(r[1], u[1])); });
        if (hit < least) { least = hit; best = { r: r, d: [Math.round(x - p.x), Math.round(y - p.y)] }; }
        return hit === 0;
      });
      used.push(best.r);
      mk.setOffset(best.d);
      var ll = mk.getLngLat();
      spots.forEach(function (s) { if (s.lat === ll.lat && s.lon === ll.lng) off.push(s.id, ['literal', best.d]); });
    });
    if (off.length > 2) { off.push(['literal', [0, 0]]); map.setLayoutProperty('pm-pinbox', 'icon-offset', off); }
  };

  MapView.prototype.applyLayers = function () {
    var map = this.map, L = this.layers;
    if (!map || !map.getLayer('pm-spots-dot')) return;
    ['pm-spots-dot', 'pm-spots-label', 'pm-pinbox', 'pm-spots-hit', 'pm-trail-case', 'pm-trail', 'pm-trail-hit'].forEach(function (id) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', L.spots ? 'visible' : 'none');
    });
    map.getSource('pm-spots').setData(this.spotData());
    this.markers.missions.forEach(function (mk) { mk.getElement().hidden = !L.missions; });
    if (this.kept) this.kept.show(L.photos);
    this.renderPhotos(true);
  };

  MapView.prototype.focusMission = function (id) {
    var m = missions.filter(function (x) { return String(x.id) === String(id) || String(x.n) === String(id); })[0];
    if (!m || !this.map) return false;
    var z = Math.max(this.map.getZoom(), m.placeId === 'toubkal' ? 13.5 : 16);
    this.map[still() ? 'jumpTo' : 'flyTo']({ center: [m.lon, m.lat], zoom: z, duration: 900, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    this.openMission(m, true);
    return true;
  };

  // ----------------------------------------------------------------- sheet

  // at: the point the sheet talks about; the map moves only if the sheet would cover it.
  MapView.prototype.openSheet = function (nodes, label, at, onClose) {
    var self = this, s = this.sheet;
    clearTimeout(this.sheetTimer);
    this.endHint(false);
    if (this.sheetClosed) { var was = this.sheetClosed; this.sheetClosed = null; was(); }
    this.sheetClosed = onClose || null;
    s.textContent = '';
    this.sheet.setAttribute('aria-label', label || 'Details');
    delete this.sheet.dataset.spot;
    var close = h('button', { type: 'button', class: 'pm-close', 'aria-label': 'Close', onclick: function () { self.closeSheet(); } }, [icon('close')]);
    s.appendChild(h('div', { class: 'pm-grab', 'aria-hidden': 'true' }));
    s.appendChild(close);
    nodes.forEach(function (n) { if (n) s.appendChild(n); });
    s.hidden = false;
    s.style.transform = '';
    s.scrollTop = 0;
    void s.offsetHeight;
    s.setAttribute('data-open', '');
    s.focus({ preventScroll: true }); // a screen reader starts at the sheet; nothing is drawn around a button nobody touched
    if (at) this.clear(at);
  };
  // Keep the point the sheet talks about in sight; the map stays where it is if it already is.
  MapView.prototype.clear = function (at) {
    var map = this.map, p = map.project(at), H = map.getContainer().clientHeight, top = H - this.sheet.offsetHeight, room = short(this) ? 138 : this.full ? 170 : 50;
    if (p.y > top - 40 || p.y < room || p.x < 20 || p.x > map.getContainer().clientWidth - 20) map.panBy([p.x < 20 || p.x > map.getContainer().clientWidth - 20 ? p.x - map.getContainer().clientWidth / 2 : 0, p.y - Math.max(room + 20, (room + top) / 2)], { duration: still() ? 0 : 360, easing: function (t) { return 1 - Math.pow(1 - t, 3); } });
  };
  MapView.prototype.closeSheet = function () {
    var s = this.sheet;
    if (!s || s.hidden || !s.hasAttribute('data-open')) return;
    s.removeAttribute('data-open');
    s.style.transform = '';
    if (this.sheetClosed) { var was = this.sheetClosed; this.sheetClosed = null; was(); }
    clearTimeout(this.sheetTimer);
    this.sheetTimer = setTimeout(function () { s.hidden = true; s.textContent = ''; }, still() ? 0 : 220);
  };
  // Pull the sheet down to put it away: distance or a quick flick, like the phone's own sheets.
  MapView.prototype.dragSheet = function () {
    var self = this, s = this.sheet, from = null, at = 0, dy = 0;
    s.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || s.scrollTop > 0) { from = null; return; }
      from = e.touches[0].clientY; at = e.timeStamp; dy = 0;
    }, { passive: true });
    s.addEventListener('touchmove', function (e) {
      if (from == null) return;
      dy = e.touches[0].clientY - from;
      if (dy <= 0) { s.style.transform = ''; s.classList.remove('pm-drag'); return; }
      if (e.cancelable) e.preventDefault();
      s.classList.add('pm-drag');
      s.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    var end = function (e) {
      if (from == null) return;
      from = null;
      s.classList.remove('pm-drag');
      if (dy > 90 || (dy > 20 && dy / Math.max(1, e.timeStamp - at) > 0.4)) self.closeSheet(); else s.style.transform = '';
      dy = 0;
    };
    s.addEventListener('touchend', end);
    s.addEventListener('touchcancel', end);
  };

  function lifeStrip(life) {
    if (!life || !life.length) return null;
    return h('div', { class: 'pm-life', 'aria-label': 'A LIFE settings' }, life.map(function (x) {
      return h('span', { class: 'pm-life-item pm-life-' + x.k }, [h('b', { text: x.k }), h('span', { text: x.v })]);
    }));
  }
  function placeName(id) { var p = places.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }
  function square(m, done) { return h('span', { class: 'pm-num' + (done ? ' pm-done' : ''), 'aria-hidden': 'true', text: String(m.n) }); }

  MapView.prototype.openMission = function (m, still) {
    var self = this;
    var done = this.isDone(m);
    this.openSheet([
      h('h2', { class: 'pm-h pm-hn' }, [square(m, done), h('span', { text: m.title })]),
      m.goal ? h('p', { text: m.goal.charAt(0).toUpperCase() + m.goal.slice(1) }) : null,
      lifeStrip(m.life),
      h('button', { type: 'button', class: 'pm-btn', onclick: function () {
        var ev = new CustomEvent('pocketmap:mission', { bubbles: true, detail: { mission: m.raw, id: m.id } });
        self.el.dispatchEvent(ev);
        if (self.opts.onMission) self.opts.onMission(m.raw);
      } }, [done ? 'Done. Open it again' : 'Open mission'])
    ], 'Mission ' + m.n + (done ? ', done' : ''), still ? null : [m.lon, m.lat]);
  };

  MapView.prototype.openSpot = function (s) {
    var self = this;
    var linked = missions.filter(function (m) { return m.spot && m.spot.id === s.id; });
    var nodes = [
      h('h2', { class: 'pm-h', text: s.name }),
      s.note ? h('p', { text: s.note }) : null,
      s.light ? h('p', { class: 'pm-sun' }, [icon('sun'), h('span', { text: s.light })]) : null,
      linked.length ? h('div', { class: 'pm-rows' }, linked.map(function (m) {
        return h('button', { type: 'button', class: 'pm-row', onclick: function () { self.openMission(m); } }, [square(m, self.isDone(m)), h('span', { text: m.title }), icon('next')]);
      })) : null
    ];
    this.spotAt = [s.lon, s.lat];
    this.openSheet(nodes, s.name);
    this.sheet.dataset.spot = s.id;
    if (this.opts.onSpot) this.opts.onSpot(s, this.sheet);   // the host may add to the sheet (history of this place)
    this.clear(this.spotAt);
  };

  MapView.prototype.goSpot = function (id) {
    var self = this; var p = spots.filter(function (x) { return x.id === id; })[0]; if (!p) return; self.unmark(); self.map.jumpTo({ center: [p.lon, p.lat], zoom: Math.max(self.map.getZoom(), p.place === 'toubkal' ? 13.5 : 16) }); self.openSpot(p);
  };

  MapView.prototype.openPlaces = function () {
    var self = this;
    var find = h('div', { class: 'pf' }), names, tried = false, s = this.sheet, V = window.visualViewport;
    this.openSheet([
      h('h2', { class: 'pm-vh', text: 'Places' }), find,
      names = h('div', { class: 'pm-names' }, places.concat([{ id: 'all', name: COUNTRY }]).map(function (p) {
        return h('button', { type: 'button', 'aria-current': p.id === self.current ? 'true' : null, onclick: function () { self.show(p.id); } }, [h('span', { text: p.name })]);
      }))
    ], 'Places', null, function () { if (V) { V.removeEventListener('resize', lift); V.removeEventListener('scroll', lift); } s.classList.remove('pf-on'); s.style.bottom = s.style.maxHeight = s.style.minHeight = ''; self.moved = null; });
    // The keyboard covers the foot of the page on an iPhone: the sheet stands on it instead.
    function lift() {
      var stand = s.offsetParent; if (!stand) return; // what the sheet's bottom counts from; it ends above the foot of the page
      var up = Math.max(0, stand.getBoundingClientRect().bottom - V.offsetTop - V.height), on = window.innerHeight - V.height * V.scale > 120; // the keyboard's own height: iOS may push the page up as well
      s.style.bottom = on ? up + 'px' : ''; s.style.maxHeight = s.style.minHeight = on ? V.height - 12 + 'px' : '';
    }
    if (V) { V.addEventListener('resize', lift); V.addEventListener('scroll', lift); }
    if (!this.full) return;
    loadScript('pocket-find.js').then(function () {
      if (self.dead || !find.isConnected) return;
      var F = window.PocketFind.mount({ h: h, icon: icon, getJson: getJson, spots: spots,
        from: function () { var c = self.map.getCenter(); return self.fix ? { ll: self.fix.ll, me: true } : { ll: [c.lng, c.lat], me: false, wide: self.root.classList.contains('pm-far') }; },
        locate: function () { if (self.watchId == null && !tried) { tried = true; self.toggleLocate(); } },
        asking: function (on) { names.hidden = on; s.classList.toggle('pf-on', on); },
        spot: function (id) { self.goSpot(id); },
        go: function (ll, zoom, name) { self.closeSheet(); self.mark(ll, zoom, name); } });
      self.moved = F.draw; // the list follows the first fix, and the loss of it
      F.nodes.forEach(function (n) { find.appendChild(n); }); find.appendChild(F.list);
    }).catch(function () { /* the three names still work */ });
  };

  // One mark for what was asked for; a tap takes it away.
  MapView.prototype.mark = function (ll, zoom, name) {
    var self = this;
    this.unmark(); this.following = false;
    var el = h('button', { type: 'button', class: 'pf-mark', 'aria-label': (name || 'This place') + ': take the mark away', onclick: function (e) { e.stopPropagation(); self.unmark(); } }, [name ? h('span', { text: name }) : null]);
    this.markers.found = held(this.map, el, 'bottom', ll);
    this.map[still() ? 'jumpTo' : 'flyTo']({ center: ll, zoom: zoom, duration: 900, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  };
  MapView.prototype.unmark = function () { if (this.markers.found) { this.markers.found.remove(); this.markers.found = null; } };

  MapView.prototype.openLayers = function () {
    var self = this, n = photos.filter(function (p) { return p.lat == null || p.lon == null; }).length;
    function toggle(key, label) {
      var input = h('input', { type: 'checkbox', role: 'switch', onchange: function () {
        self.layers[key] = input.checked; lsSet(LAYER_KEY, self.layers); self.applyLayers();
      } });
      input.checked = !!self.layers[key];
      return h('label', { class: 'pm-row' }, [h('span', { text: label }), input]);
    }
    var K = this.kept, days = K ? K.days() : [];
    this.openSheet([
      h('h2', { class: 'pm-h', text: 'On the map' }),
      h('div', { class: 'pm-rows' }, [
        toggle('missions', 'Missions'), toggle('spots', 'Places'), toggle('photos', 'What we kept'),
        days.length > 1 ? h('div', { class: 'pk-days', role: 'group', 'aria-label': 'Which day' }, [{ id: null, name: 'All days' }].concat(days).map(function (d) {
          return h('button', { type: 'button', 'aria-pressed': String(K.day() === d.id), onclick: function (e) { K.day(d.id); Array.prototype.forEach.call(e.currentTarget.parentNode.children, function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); } }, [d.name]);
        })) : null,
        K && K.sounds ? h('button', { type: 'button', class: 'pm-row', onclick: function () { self.listen(true); } }, [h('span', { text: 'Listen to the map' }), icon('next')]) : null,
        h('button', { type: 'button', class: 'pm-row', onclick: function () { location.hash = '#/journal'; } }, [h('span', { text: 'Keep something' }), icon('next')]),
        n ? h('button', { type: 'button', class: 'pm-row', onclick: function () { self.openUnplaced(); } }, [h('span', { text: n + (n === 1 ? ' photo' : ' photos') + ' to place' }), icon('next')]) : null
      ])
    ], 'On the map');
  };

  // ---------------------------------------------------------------- photos

  function drawThumb(canvas, rec) {
    thumbBitmap(rec).then(function (bmp) {
      if (!bmp) return;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    });
  }
  function drawBlob(canvas, blob, maxW) {
    return createImageBitmap(blob).then(function (bmp) {
      var k = Math.min(1, maxW / bmp.width);
      canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      if (bmp.close) bmp.close();
    }).catch(function () {});
  }

  MapView.prototype.renderPhotos = function (force) {
    var self = this, map = this.map;
    if (!map || this.dead) return;
    if (this.placeBtn) this.updatePlaceButton();
    var located = photos.filter(function (p) { return p.lat != null && p.lon != null; });
    var sig = this.layers.photos ? located.map(function (p) { return p.id + p.lat + p.lon; }).join('|') + '@' + map.getZoom().toFixed(2) + map.getCenter().toArray().join() : 'off';
    if (!force && sig === this.photoSig) return;
    this.photoSig = sig;
    this.markers.photos.forEach(function (mk) { mk.remove(); });
    this.markers.photos = [];
    if (!this.layers.photos || !located.length) return;
    var size = map.getContainer().getBoundingClientRect();
    var groups = [];
    located.forEach(function (p) {
      var pt = map.project([p.lon, p.lat]);
      if (pt.x < -60 || pt.y < -60 || pt.x > size.width + 60 || pt.y > size.height + 60) return;
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i];
        if (Math.abs(g.x - pt.x) < 46 && Math.abs(g.y - pt.y) < 46) { g.items.push(p); return; }
      }
      groups.push({ x: pt.x, y: pt.y, items: [p] });
    });
    groups.forEach(function (g) {
      var lead = g.items[g.items.length - 1];
      var cv = h('canvas', { width: '96', height: '96', class: 'pm-photo-cv' });
      drawThumb(cv, lead);
      var kids = [cv];
      if (g.items.length > 1) kids.push(h('span', { class: 'pm-count', text: String(g.items.length) }));
      var btn = h('button', { type: 'button', class: 'pm-photo', 'aria-label': g.items.length > 1 ? g.items.length + ' of my photos here' : 'My photo, ' + fmtDate(lead.takenAt),
        onclick: function (e) {
          e.stopPropagation();
          if (self.placing) return;
          if (g.items.length > 1 && map.getZoom() < 17.5) {
            var b = g.items.reduce(function (a, p) { return [Math.min(a[0], p.lon), Math.min(a[1], p.lat), Math.max(a[2], p.lon), Math.max(a[3], p.lat)]; }, [180, 90, -180, -90]);
            var spanM = Math.max((b[2] - b[0]) * 111320 * Math.cos(b[1] * Math.PI / 180), (b[3] - b[1]) * 110540);
            if (spanM < 25) self.openPhotos(g.items);
            else map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 80, maxZoom: 18, duration: 700 });
          } else self.openPhotos(g.items);
        } }, kids);
      var mk = held(map, btn, 'center', [lead.lon, lead.lat]);
      self.markers.photos.push(mk);
    });
  };

  MapView.prototype.openPhotos = function (items) {
    var self = this;
    var nodes = [h('h2', { class: 'pm-h', text: items.length > 1 ? items.length + ' photos here' : 'My photo' })];
    items.slice().reverse().forEach(function (p) {
      var cv = h('canvas', { class: 'pm-preview', width: '1', height: '1', role: 'img', 'aria-label': 'Photo taken ' + (fmtDate(p.takenAt) || 'at an unknown time') });
      drawBlob(cv, p.preview, 720);
      nodes.push(h('figure', { class: 'pm-fig' }, [
        cv,
        h('figcaption', {}, [
          h('span', { text: (fmtDate(p.takenAt) || 'Date unknown') + (p.located === 'hand' ? ' · placed by hand' : '') }),
          h('span', { class: 'pm-fig-actions' }, [
            h('button', { type: 'button', class: 'pm-btn pm-small', onclick: function () { self.startPlacing(p); } }, ['Move']),
            h('button', { type: 'button', class: 'pm-btn pm-small', onclick: function () {
              deletePhoto(p.id).then(refreshPhotos).then(function () { delete bitmaps[p.id]; self.closeSheet(); self.renderPhotos(true); self.toast('Removed from the map. The photo itself is untouched.'); });
            } }, ['Remove'])
          ])
        ])
      ]));
    });
    this.openSheet(nodes, 'My photos', items[0].lat == null ? null : [items[0].lon, items[0].lat]);
  };

  MapView.prototype.updatePlaceButton = function () {
    var n = photos.filter(function (p) { return p.lat == null || p.lon == null; }).length;
    if (!this.placeBtn) return;
    this.placeBtn.hidden = !n || !this.full;
    this.placeBtn.textContent = n + (n === 1 ? ' photo' : ' photos') + ' to place';
  };

  MapView.prototype.openUnplaced = function () {
    var self = this;
    var list = photos.filter(function (p) { return p.lat == null || p.lon == null; });
    if (!list.length) return;
    var grid = h('div', { class: 'pm-grid' }, list.map(function (p) {
      var cv = h('canvas', { width: '96', height: '96' });
      drawThumb(cv, p);
      return h('button', { type: 'button', class: 'pm-grid-item', 'aria-label': 'Place photo taken ' + (fmtDate(p.takenAt) || 'at an unknown time'), onclick: function () { self.startPlacing(p); } }, [cv]);
    }));
    this.openSheet([
      h('h2', { class: 'pm-h', text: 'Where was this?' }),
      h('p', { text: 'Tap a photo, then tap the map where you took it.' }),
      grid,
      h('div', {}, [h('button', { type: 'button', class: 'pm-btn', onclick: function () {
        Promise.all(list.map(function (p) { return deletePhoto(p.id); })).then(refreshPhotos).then(function () { self.closeSheet(); self.renderPhotos(true); });
      } }, ['Take these off the list'])])
    ], 'Photos without a location');
  };

  MapView.prototype.startPlacing = function (p) {
    var self = this;
    this.placing = p;
    this.closeSheet();
    this.banner.textContent = '';
    this.banner.appendChild(h('span', { text: 'Tap where you took it.' }));
    this.banner.appendChild(h('button', { type: 'button', class: 'pm-btn pm-small', onclick: function () { self.stopPlacing(); } }, ['Cancel']));
    this.banner.hidden = false;
    this.mapEl.classList.add('pm-placing');
  };
  MapView.prototype.stopPlacing = function () {
    this.placing = null;
    this.banner.hidden = true;
    this.mapEl.classList.remove('pm-placing');
  };
  MapView.prototype.placeAt = function (ll) {
    var self = this, p = this.placing;
    this.stopPlacing();
    this.justPlaced = true;
    setTimeout(function () { self.justPlaced = false; }, 0);
    p.lat = +ll.lat.toFixed(6); p.lon = +ll.lng.toFixed(6); p.located = 'hand';
    putPhoto(p).then(refreshPhotos).then(function () { self.renderPhotos(true); self.toast('Photo placed.'); });
  };

  // -------------------------------------------------------------- locate me

  function metresBox(lon, lat, m) { // a circle of m metres as a polygon
    var ring = [], kx = 111320 * Math.cos(lat * Math.PI / 180);
    for (var i = 0; i <= 48; i++) { var a = i / 48 * 2 * Math.PI; ring.push([lon + Math.cos(a) * m / kx, lat + Math.sin(a) * m / 110540]); }
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
  }
  MapView.prototype.toggleLocate = function () {
    if (this.watchId != null) {
      // On, but looking elsewhere: come back first. A second tap puts it away.
      if (this.fix && !this.following) { this.following = true; this.goToFix(); return; }
      this.stopLocate(); return;
    }
    if (!navigator.geolocation) { this.toast('Location is not available on this device.'); return; }
    this.locateBtn.setAttribute('aria-pressed', 'true');
    this.following = true;
    this.fix = null;
    this.toast('Finding you…', true);
    this.watch();
    var self = this;
    this.wake = function () { // iPhone stops the position in the background: start it again (Derive, useGeolocation.ts)
      if (document.visibilityState === 'visible' && self.watchId != null && (!self.fix || Date.now() - self.fix.t > 15000)) { navigator.geolocation.clearWatch(self.watchId); self.watch(); }
    };
    document.addEventListener('visibilitychange', this.wake);
  };
  MapView.prototype.watch = function () {
    var self = this;
    this.watchId = navigator.geolocation.watchPosition(function (pos) { self.onFix(pos); }, function (err) {
      if (err && err.code === 3 && self.fix) return;
      self.stopLocate();
      self.toast(err && err.code === 1 ? 'Location is off for this app. Settings, Privacy, Location Services.' : 'Could not find your position. Step into the open and try again.');
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  };
  MapView.prototype.onFix = function (pos) {
    var t = pos.timestamp || Date.now(), c = pos.coords, acc = c.accuracy || 0, first = !this.fix;
    if (this.dead || (this.fix && t < this.fix.t) || (!first && Date.now() - t > 15000)) return; // out of order, or from before
    var b = [-10, 30.8, -7.4, 32]; // the edge of the tiles
    if (data && data.overview) b = data.overview.bounds;
    if (c.longitude < b[0] || c.longitude > b[2] || c.latitude < b[1] || c.latitude > b[3]) { this.stopLocate(); this.toast('You are outside this map.'); return; }
    this.fix = { t: t, ll: [c.longitude, c.latitude], acc: acc };
    var about = acc > LOOSE ? 'Within about ' + (acc < 100 ? Math.round(acc / 10) * 10 : Math.round(acc / 100) * 100) + ' m' : '';
    if (!this.markers.me) {
      this.meEl = h('div', { class: 'pm-me', role: 'img' });
      this.markers.me = new maplibregl.Marker({ element: this.meEl }).setLngLat(this.fix.ll).addTo(this.map);
    } else this.markers.me.setLngLat(this.fix.ll);
    this.meEl.setAttribute('aria-label', about ? 'You are here. ' + about : 'You are here');
    var src = this.map.getSource('pm-accuracy');
    if (src) src.setData(acc > LOOSE ? metresBox(c.longitude, c.latitude, acc) : empty());
    if (first) { this.toast(about); if (this.moved) this.moved(); }
    if (this.following) this.goToFix(!first);
  };
  MapView.prototype.goToFix = function (gently) {
    var map = this.map, z = this.fix.acc > 200 ? 14.5 : 16, p = map.project(this.fix.ll), box = map.getContainer();
    if (gently && p.x > 60 && p.y > 120 && p.x < box.clientWidth - 80 && p.y < box.clientHeight - 80) return;
    map[still() ? 'jumpTo' : 'flyTo']({ center: this.fix.ll, zoom: gently ? map.getZoom() : Math.max(map.getZoom(), z), duration: 900, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  };
  MapView.prototype.stopLocate = function () {
    if (this.watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(this.watchId);
    if (this.wake) { document.removeEventListener('visibilitychange', this.wake); this.wake = null; }
    this.watchId = null;
    this.fix = null;
    if (this.locateBtn) this.locateBtn.setAttribute('aria-pressed', 'false');
    if (this.moved && !this.dead) this.moved();
    if (this.markers.me) { this.markers.me.remove(); this.markers.me = null; }
    if (this.map && this.map.getSource && this.map.getSource('pm-accuracy')) this.map.getSource('pm-accuracy').setData(empty());
  };

  // ---------------------------------------------------------------- offline

  // Silent when all is well. A button only when something is missing from this phone.
  MapView.prototype.updateOfflineButton = function () {
    var self = this;
    offlineStatus().then(function (s) {
      if (self.dead) return;
      self.saveBtn.hidden = !s.supported || s.saved;
      self.saveBtn.disabled = false;
      self.saveBtn.textContent = 'Keep this map on the phone';
    });
  };
  MapView.prototype.saveOffline = function (byUser) {
    var self = this;
    this.saveBtn.disabled = true;
    return saveOffline(function (d, t) {
      if (!self.dead && byUser) self.saveBtn.textContent = 'Keeping the map, ' + Math.round(d / t * 100) + '%';
    }).then(function () {
      if (byUser) self.toast('The map works with no signal now.');
    }, function () {
      if (byUser) self.toast(navigator.onLine ? 'Could not keep the map. Try again on Wi-Fi.' : 'No connection. Connect once to keep the map.');
    }).then(function () { self.updateOfflineButton(); });
  };

  // ------------------------------------------------------------------- misc

  MapView.prototype.toast = function (msg, sticky) {
    var self = this;
    if (!this.toastEl) return;
    clearTimeout(this.toastTimer);
    this.toastEl.textContent = msg || '';
    this.toastEl.hidden = !msg;
    if (msg && !sticky) this.toastTimer = setTimeout(function () { self.toastEl.hidden = true; }, 1800 + msg.length * 55);
  };

  // A print of what the map shows, credit always on it. Read inside the frame that draws it, so the map needs no slower setting.
  MapView.prototype.picture = function (w, hgt) {
    var map = this.map, hills = map && this.hills();
    return new Promise(function (ok, no) {
      if (!map) { no(new Error('no map')); return; }
      // The walk and the position stay on the phone: a line can show where someone sleeps. Lane C's frames draw it with its ends cut.
      var own = ['pm-walk', 'pm-walk-case', 'pm-walk-sleep', 'pm-accuracy', 'pm-accuracy-line'].filter(function (l) { return map.getLayer(l); });
      own.forEach(function (l) { map.setLayoutProperty(l, 'visibility', 'none'); });
      map.once('render', function () {
        var s = map.getCanvas(), c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.max(w / s.width, hgt / s.height);
        c.width = w; c.height = hgt;
        x.drawImage(s, (w - s.width * k) / 2, (hgt - s.height * k) / 2, s.width * k, s.height * k);
        var f = Math.round(w / 48), t = '© OpenStreetMap contributors' + (hills ? ', Copernicus' : '');
        x.font = '500 ' + f + 'px "Plex Cond", sans-serif';
        var tw = x.measureText(t).width;
        x.fillStyle = C.paper; x.fillRect(w - tw - f * 1.6, hgt - f * 2, tw + f * 1.6, f * 2);
        x.fillStyle = C.ink; x.fillText(t, w - tw - f * 0.8, hgt - f * 0.65);
        own.forEach(function (l) { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', 'visible'); });
        ok(c);
      });
      map.triggerRepaint();
    });
  };

  MapView.prototype.destroy = function () {
    this.stopLocate();
    [this.light, this.kept].forEach(function (x) { if (x) { try { x.close(); } catch (e) { /* going anyway */ } } });
    this.dead = true;
    clearTimeout(this.toastTimer);
    clearTimeout(this.sheetTimer);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('keydown', this.keyHandler);
    if (this.ro) this.ro.disconnect();
    if (this.mo) this.mo.disconnect();
    if (this.scale) { try { this.scale.onRemove(); } catch (e) { /* gone */ } }
    if (this.map) { try { this.map.remove(); } catch (e) { /* already gone */ } }
    this.map = null;
    if (this.full) document.documentElement.classList.remove('pm-on');
    if (ui.toast === this.boundToast) ui.toast = function () {};
  };

  // ------------------------------------------------------------------- API

  function fail(el, err) {
    el.textContent = '';
    el.appendChild(h('div', { class: 'pm-error' }, [
      h('p', { text: 'The map could not start.' }),
      h('p', { class: 'pm-fine', text: navigator.onLine ? String(err && err.message || err) : 'The map files are not on this phone yet. Open the map once with a connection, then it works offline.' })
    ]));
  }

  // The labels are drawn once and kept, so the face has to be there first; without it the map still comes, in the phone's own face.
  function labelFace() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([Promise.all([document.fonts.load('600 48px "Plex Cond"'), document.fonts.load('500 48px "Plex Cond"')].concat(one('day') ? [document.fonts.load('600 48px "Altair Narrow"')] : [])), new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {});
  }

  function mount(el, opts) {
    if (!el) return Promise.reject(new Error('PocketMap.mount needs an element'));
    opts = opts || {};
    var my = ++mountSeq;
    if (active) { active.destroy(); active = null; }
    el.textContent = '';
    el.appendChild(h('p', { class: 'pm-loading', text: 'Loading the map…' }));
    loadCss('pocket-map.css').catch(function () {});
    return Promise.all([
      loadCss('vendor/maplibre-gl.css'),
      loadScript('vendor/maplibre-gl-csp.js'),
      loadScript('vendor/pmtiles.js'),
      loadData(),
      refreshPhotos(),
      labelFace()
    ]).then(function () {
      return opts.missions ? opts.missions : loadFallbackMissions();
    }).then(function (missionList) {
      if (my !== mountSeq) { var stale = new Error('Superseded by a newer mount'); stale.stale = true; throw stale; }
      if (!el.isConnected) throw new Error('Map element was removed before it loaded');
      maplibregl.setWorkerUrl(abs('vendor/maplibre-gl-csp-worker.js'));
      registerProtocols();
      setupArchives(data);
      mergePlaces(opts.places);
      normMissions(missionList);
      if (active) { active.destroy(); active = null; }
      var view = new MapView(el, opts);
      active = view;
      view.build();
      view.start();
      return handle(view);
    }).catch(function (err) {
      if (err && err.stale) return null;
      if (el.isConnected) fail(el, err);
      throw err;
    });
  }

  function handle(view) {
    return {
      map: view.map,
      show: function (id) { if (!view.dead) view.show(findPlaceId(id) || id); },
      focusMission: function (id) { return view.dead ? false : view.focusMission(id); },
      refresh: function (o) {
        if (view.dead) return;
        if (o && o.missions) normMissions(o.missions);
        if (o && o.isDone) view.opts.isDone = o.isDone;
        view.addMissionPins(); view.addPlaceMarkers(); view.applyLayers();
      },
      turn: function (south) { if (!view.dead) view.turn(south); },
      // For the Journal: its entries as the map draws them, and each person's walk. See pocket-kept.js.
      kept: function (entries, o) { return loadScript('pocket-kept.js').then(function () { if (view.dead) throw new Error('The map is gone'); return window.PocketKept.draw(view.keptHost(), entries, o); }); },
      lines: function (walks) { return loadScript('pocket-kept.js').then(function () { if (!view.dead) window.PocketKept.lines(view.keptHost(), walks); }); },
      picture: function (w, hgt) { return view.picture(w || 1080, hgt || 1350); },
      destroy: function () { view.destroy(); if (active === view) active = null; }
    };
  }

  window.PocketMap = {
    version: VERSION,
    files: FILES.map(abs),
    mount: mount,
    addPhotos: function (fileList) { return addPhotos(fileList); },
    show: function (id) { if (active) active.show(findPlaceId(id) || id); },
    focusMission: function (id) { return active ? active.focusMission(id) : false; },
    refresh: function (o) { if (active) handle(active).refresh(o); },
    unmount: function () { mountSeq++; if (active) { active.destroy(); active = null; } },
    turn: function (south) { if (active) active.turn(south); },
    picture: function (w, hgt) { return active ? active.picture(w || 1080, hgt || 1350) : Promise.reject(new Error('no map')); },
    saveOffline: function () { return saveOffline(); },
    offlineStatus: offlineStatus,
    photos: function () { return refreshPhotos().then(function (l) { return l.map(function (p) { return { id: p.id, takenAt: p.takenAt, lat: p.lat, lon: p.lon, located: p.located }; }); }); },
    clearPhotos: function () { return clearPhotos().then(refreshPhotos).then(function () { bitmaps = {}; if (active) active.renderPhotos(true); }); }
  };
})();
