/*
 * X100VI Pocket: offline map module.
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
 *   - Glyphs: vendored Latin ranges only, served through a custom protocol.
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

  var FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];
  var GLYPH_RANGES = ['0-255', '256-511', '8192-8447'];
  var TILE_FILES = ['tiles/overview.pmtiles', 'tiles/essaouira.pmtiles', 'tiles/marrakesh.pmtiles', 'tiles/toubkal.pmtiles'];
  var FILES = ['pocket-map.js', 'pocket-map.css', 'map-data.json', 'places.json', 'toubkal-trail.geojson',
    'vendor/maplibre-gl-csp.js', 'vendor/maplibre-gl-csp-worker.js', 'vendor/maplibre-gl.css',
    'vendor/pmtiles.js', 'vendor/exifr-lite.umd.js'].concat(TILE_FILES);
  FONTS.forEach(function (f) { GLYPH_RANGES.forEach(function (r) { FILES.push('fonts/' + f + '/' + r + '.pbf'); }); });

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

  var archives = null;
  function setupArchives(data) {
    if (archives) return;
    archives = [{ id: 'overview', bounds: data.overview.bounds, minzoom: data.overview.minzoom || 0, maxzoom: data.overview.maxzoom,
      pm: new pmtiles.PMTiles(new WholeFileSource(data.overview.file)) }];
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
      var m = /^pocket:\/\/tiles\/(\d+)\/(\d+)\/(\d+)/.exec(params.url);
      if (!m) return Promise.reject(new Error('Bad tile URL'));
      var z = +m[1], x = +m[2], y = +m[3];
      var a = pickArchive(z, x, y);
      if (!a) return Promise.resolve({ data: new Uint8Array(0) });
      return a.pm.getZxy(z, x, y, abort && abort.signal).then(function (r) {
        return { data: r ? new Uint8Array(r.data) : new Uint8Array(0) };
      });
    });
    maplibregl.addProtocol('pocketfont', function (params) {
      var m = /^pocketfont:\/\/([^/]+)\/(\d+-\d+)/.exec(params.url);
      if (!m) return Promise.resolve({ data: new ArrayBuffer(0) });
      var font = decodeURIComponent(m[1]).split(',')[0].trim();
      if (FONTS.indexOf(font) < 0) font = FONTS[0];
      if (GLYPH_RANGES.indexOf(m[2]) < 0) return Promise.resolve({ data: new ArrayBuffer(0) });
      return cachedFetch('fonts/' + font + '/' + m[2] + '.pbf').then(function (r) {
        return r.ok ? r.arrayBuffer() : new ArrayBuffer(0);
      }).then(function (b) { return { data: b }; }, function () { return { data: new ArrayBuffer(0) }; });
    });
  }

  // ------------------------------------------------------------------ style

  var C = {
    sea: '#1A1917', land: '#100F0E', park: '#1C2A21', wood: '#1C2A21', sand: '#24221F', square: '#24221F',
    rock: '#1A1917', snow: '#4A453F', building: '#1A1917', buildingLine: '#2F2C28',
    minor: '#2F2C28', major: '#4A453F', highway: '#746D62', path: '#746D62', lane: '#746D62',
    label: '#B5AEA2', strong: '#F3EFE6', halo: '#100F0E', poi: '#B5AEA2', service: '#B5AEA2', water: '#2F2C28'
  };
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

  function width(a, b, c) { return ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 15, b, 18, c]; }

  function buildStyle() {
    var S = 'pocket';
    function layer(o) { o.source = S; return o; }
    var poiShown = ['all', ['!=', NAME, ''], ['>=', ['zoom'], ['-', ['coalesce', ['get', 'min_zoom'], 15], 0.6]]];
    return {
      version: 8,
      glyphs: 'pocketfont://{fontstack}/{range}',
      sources: { pocket: { type: 'vector', tiles: ['pocket://tiles/{z}/{x}/{y}'], minzoom: 0, maxzoom: 15, attribution: ATTRIBUTION } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': C.sea } },
        layer({ id: 'earth', type: 'fill', 'source-layer': 'earth', paint: { 'fill-color': C.land } }),
        layer({ id: 'landcover', type: 'fill', 'source-layer': 'landcover', maxzoom: 9, paint: {
          'fill-color': ['match', ['get', 'kind'], ['forest', 'scrub', 'grassland', 'farmland'], C.wood, 'barren', C.rock,
            'glacier', C.snow, 'urban_area', '#1A1917', C.land], 'fill-opacity': 0.8 } }),
        layer({ id: 'landuse', type: 'fill', 'source-layer': 'landuse',
          filter: ['match', ['get', 'kind'], ['national_park', 'protected_area', 'nature_reserve', 'residential', 'military', 'commercial', 'retail', 'industrial'], false, true],
          paint: {
            'fill-color': ['match', ['get', 'kind'],
              ['park', 'garden', 'grass', 'village_green', 'recreation_ground', 'playground', 'pitch', 'golf_course', 'meadow', 'allotments', 'orchard', 'cemetery'], C.park,
              ['forest', 'wood', 'scrub', 'farmland', 'grassland', 'vineyard'], C.wood,
              ['beach', 'sand'], C.sand,
              ['pedestrian', 'platform'], C.square,
              ['bare_rock', 'scree'], C.rock,
              'glacier', C.snow,
              ['school', 'university', 'college', 'hospital'], '#1A1917',
              C.land],
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 13, 1] } }),
        layer({ id: 'water', type: 'fill', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': C.sea } }),
        layer({ id: 'waterway', type: 'line', 'source-layer': 'water', minzoom: 10, filter: ['==', ['geometry-type'], 'LineString'],
          paint: { 'line-color': C.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 2, 18, 4] } }),
        layer({ id: 'buildings', type: 'fill', 'source-layer': 'buildings', minzoom: 13,
          paint: { 'fill-color': C.building, 'fill-outline-color': C.buildingLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.3, 15, 1] } }),
        layer({ id: 'rail', type: 'line', 'source-layer': 'roads', minzoom: 11, filter: ['==', ['get', 'kind'], 'rail'],
          paint: { 'line-color': '#4A453F', 'line-width': 1, 'line-dasharray': [3, 2] } }),
        layer({ id: 'paths', type: 'line', 'source-layer': 'roads', minzoom: 11,
          filter: ['all', ['==', ['get', 'kind'], 'path'], ['!=', ['get', 'kind_detail'], 'pedestrian']],
          layout: { 'line-cap': 'butt' },
          paint: { 'line-color': C.path, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 14, 1.6, 18, 3], 'line-dasharray': [2.2, 1.4] } }),
        layer({ id: 'lanes', type: 'line', 'source-layer': 'roads', minzoom: 13,
          filter: ['any', ['==', ['get', 'kind_detail'], 'pedestrian'], ['==', ['get', 'kind_detail'], 'living_street']],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.lane, 'line-width': width(0.8, 2.6, 8) } }),
        layer({ id: 'minor', type: 'line', 'source-layer': 'roads', minzoom: 12,
          filter: ['all', ['match', ['get', 'kind'], ['minor_road', 'other'], true, false], ['!=', ['get', 'kind_detail'], 'living_street']],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.minor, 'line-width': width(0.6, 2.4, 8) } }),
        layer({ id: 'major', type: 'line', 'source-layer': 'roads', minzoom: 7, filter: ['==', ['get', 'kind'], 'major_road'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.major, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 7, 0.5, 12, 1.4, 15, 3.6, 18, 11] } }),
        layer({ id: 'highway', type: 'line', 'source-layer': 'roads', filter: ['==', ['get', 'kind'], 'highway'],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C.highway, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 6, 0.8, 12, 2, 15, 5, 18, 14] } }),
        layer({ id: 'road-labels', type: 'symbol', 'source-layer': 'roads', minzoom: 15,
          filter: ['all', ['match', ['get', 'kind'], ['major_road', 'minor_road', 'path', 'other'], true, false], ['!=', NAME, '']],
          layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 14], 'text-max-angle': 30, 'symbol-spacing': 260 },
          paint: { 'text-color': '#B5AEA2', 'text-halo-color': C.halo, 'text-halo-width': 1.6 } }),
        layer({ id: 'poi-dots', type: 'circle', 'source-layer': 'pois', minzoom: 13,
          filter: ['all', ['match', ['get', 'kind'], LANDMARKS.concat(SERVICES), true, false], poiShown],
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 1.8, 17, 3.2],
            'circle-color': ['match', ['get', 'kind'], SERVICES, C.service, C.poi], 'circle-stroke-color': C.halo, 'circle-stroke-width': 1 } }),
        layer({ id: 'poi-labels', type: 'symbol', 'source-layer': 'pois', minzoom: 11,
          filter: ['all', ['match', ['get', 'kind'], LANDMARKS.concat(SERVICES), true, false], poiShown],
          layout: {
            'text-field': ['case', ['all', ['match', ['get', 'kind'], ['peak', 'saddle', 'alpine_hut'], true, false], ['has', 'elevation']],
              ['concat', NAME, '\n', ['to-string', ['get', 'elevation']], ' m'], NAME],
            'text-font': ['match', ['get', 'kind'], SERVICES, ['literal', ['Noto Sans Regular']], ['literal', ['Noto Sans Medium']]],
            'text-size': ['match', ['get', 'kind'], SERVICES, 12, 13],
            'text-offset': [0, 0.7], 'text-anchor': 'top', 'text-max-width': 8, 'text-optional': true,
            'symbol-sort-key': ['coalesce', ['get', 'min_zoom'], 15] },
          paint: { 'text-color': ['match', ['get', 'kind'], SERVICES, C.service, C.poi], 'text-halo-color': C.halo, 'text-halo-width': 1.6 } }),
        layer({ id: 'place-labels', type: 'symbol', 'source-layer': 'places',
          filter: ['all', ['match', ['get', 'kind'], ['locality', 'neighbourhood', 'macrohood'], true, false], ['!=', NAME, ''],
            ['>=', ['zoom'], ['coalesce', ['get', 'min_zoom'], 0]]],
          layout: { 'text-field': NAME, 'text-font': ['Noto Sans Medium'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'kind'], 'locality', 12, 11], 12, ['match', ['get', 'kind'], 'locality', 16, 13]],
            'text-max-width': 8, 'text-transform': ['match', ['get', 'kind'], 'locality', 'none', 'uppercase'],
            'text-letter-spacing': ['match', ['get', 'kind'], 'locality', 0, 0.08], 'symbol-sort-key': ['coalesce', ['get', 'min_zoom'], 10] },
          paint: { 'text-color': ['match', ['get', 'kind'], 'locality', C.strong, C.label], 'text-halo-color': C.halo, 'text-halo-width': 1.8 } })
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
  var ICONS = {
    locate: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 3h-2.07A7 7 0 0 0 13 5.07V3h-2v2.07A7 7 0 0 0 5.07 11H3v2h2.07A7 7 0 0 0 11 18.93V21h2v-2.07A7 7 0 0 0 18.93 13H21v-2zm-9 6a5 5 0 1 1 0-10 5 5 0 0 1 0 10z',
    photo: 'M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    layers: 'M12 2 1 8l11 6 11-6-11-6zm-8.3 9.6L1 13l11 6 11-6-2.7-1.4L12 16.2l-8.3-4.6zm0 5L1 18l11 6 11-6-2.7-1.4L12 21.2l-8.3-4.6z',
    overview: 'M15 3 9 1 3 3v18l6-2 6 2 6-2V1l-6 2zm-6 .2 4 1.3v14.3l-4-1.3V3.2zM5 4.4l2-.7v14.1l-2 .7V4.4zm12 15.2-2 .7V5.6l2-.7v14.7z',
    close: 'M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7 10.6 10.6 5.7 15.5l1.4 1.4 4.9-4.9 4.9 4.9 1.4-1.4-4.9-4.9z'
  };
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'pm-icon');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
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
          ui.toast('Reading photo ' + i + ' of ' + files.length + '...', true);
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
        if (res.unlocated) msg.push(res.unlocated + ' without location (tap "To place")');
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
      return { saved: true, bytes: bytes };
    }).then(function (r) { saving = null; return r; }, function (e) { saving = null; throw e; });
    return saving;
  }

  // --------------------------------------------------------------- the view

  var ui = { toast: function () {} };
  var active = null;
  var mountSeq = 0;           // a newer mount() or unmount() makes older pending mounts stale

  function MapView(el, opts) {
    this.el = el;
    this.opts = opts || {};
    this.markers = { missions: [], photos: [], me: null };
    this.layers = Object.assign({ missions: true, spots: true, photos: true }, lsGet(LAYER_KEY, {}));
    this.placing = null;
    this.watchId = null;
    this.dead = false;
    this.onResize = this.fit.bind(this);
  }

  MapView.prototype.build = function () {
    var self = this;
    var el = this.el;
    el.textContent = '';
    el.classList.add('pm-host');

    this.chips = places.map(function (p) {
      return h('button', { type: 'button', class: 'pm-chip', 'data-place': p.id, 'aria-pressed': 'false', onclick: function () { self.show(p.id); } }, [p.name]);
    });

    this.mapEl = h('div', { class: 'pm-map', role: 'region', 'aria-label': 'Offline map' });
    this.sheet = h('div', { class: 'pm-sheet', role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Details', hidden: true });
    this.toastEl = h('div', { class: 'pm-toast', role: 'status', 'aria-live': 'polite', hidden: true });
    this.banner = h('div', { class: 'pm-banner', hidden: true });
    this.fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'pm-file', tabindex: '-1', 'aria-hidden': 'true',
      onchange: function () { var f = self.fileInput.files; if (f && f.length) addPhotos(f); self.fileInput.value = ''; } });

    this.layerBox = h('div', { class: 'pm-layerbox', hidden: true }, [
      this.layerToggle('missions', 'Missions'),
      this.layerToggle('spots', 'Spots, notes, trail'),
      this.layerToggle('photos', 'My photos')
    ]);
    this.locateBtn = h('button', { type: 'button', class: 'pm-fab', 'aria-label': 'Show where I am', 'aria-pressed': 'false', onclick: function () { self.toggleLocate(); } }, [icon('locate')]);
    var fabs = h('div', { class: 'pm-fabs' }, [
      h('button', { type: 'button', class: 'pm-fab', 'aria-label': 'Show all three places', onclick: function () { self.show('all'); } }, [icon('overview')]),
      this.locateBtn,
      h('button', { type: 'button', class: 'pm-fab', 'aria-label': 'Add my photos to the map', onclick: function () { self.fileInput.click(); } }, [icon('photo')]),
      h('button', { type: 'button', class: 'pm-fab', 'aria-label': 'Choose what the map shows', onclick: function () { self.layerBox.hidden = !self.layerBox.hidden; } }, [icon('layers')])
    ]);

    this.offlineBtn = h('button', { type: 'button', class: 'pm-foot-btn', onclick: function () { self.saveOffline(true); } }, ['Checking offline map...']);
    this.placeBtn = h('button', { type: 'button', class: 'pm-foot-btn', hidden: true, onclick: function () { self.openUnplaced(); } }, ['']);

    this.root = h('div', { class: 'pm-root' }, [
      h('div', { class: 'pm-bar', role: 'group', 'aria-label': 'Places' }, this.chips),
      h('div', { class: 'pm-stage' }, [this.mapEl, fabs, this.layerBox, this.banner, this.sheet, this.toastEl]),
      h('div', { class: 'pm-foot' }, [this.offlineBtn, this.placeBtn]),
      this.fileInput
    ]);
    el.appendChild(this.root);
    this.boundToast = this.toast.bind(this);
    ui.toast = this.boundToast;
    this.fit();
    window.addEventListener('resize', this.onResize);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(function () { if (self.map) self.map.resize(); }); this.ro.observe(this.mapEl); }
    this.keyHandler = function (e) { if (e.key === 'Escape') { if (self.placing) self.stopPlacing(); else self.closeSheet(); } };
    document.addEventListener('keydown', this.keyHandler);
  };

  MapView.prototype.layerToggle = function (key, label) {
    var self = this;
    var input = h('input', { type: 'checkbox', onchange: function () {
      self.layers[key] = input.checked; lsSet(LAYER_KEY, self.layers); self.applyLayers();
    } });
    input.checked = !!this.layers[key];
    return h('label', { class: 'pm-toggle' }, [input, ' ' + label]);
  };

  // Height: fill the screen down to the app's tab bar, unless the host sets --pm-height.
  MapView.prototype.fit = function () {
    if (!this.root || this.opts.height) { if (this.root && this.opts.height) this.root.style.height = this.opts.height; return; }
    var top = this.root.getBoundingClientRect().top + (window.scrollY || 0);
    var tabs = document.querySelector('.tabs');
    var tabH = tabs ? tabs.getBoundingClientRect().height : 0;
    var hgt = Math.max(380, Math.round(window.innerHeight - Math.min(top, window.innerHeight * 0.4) - tabH - 12));
    this.root.style.setProperty('--pm-auto-height', hgt + 'px');
    if (this.map) this.map.resize();
  };

  MapView.prototype.start = function () {
    var self = this;
    var saved = lsGet(VIEW_KEY, null);
    var first = this.opts.place ? findPlaceId(this.opts.place) || (this.opts.place === 'all' ? 'all' : null) : null;
    first = first || (saved && saved.place) || 'all';
    var map = this.map = new maplibregl.Map({
      container: this.mapEl,
      style: buildStyle(),
      center: [-8.6, 31.35], zoom: 7,
      minZoom: 5.5, maxZoom: 18.5,
      maxBounds: [[-14.5, 27.5], [-3, 35.5]],
      attributionControl: false,
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
      renderWorldCopies: false, fadeDuration: 120
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-left');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 90 }), 'bottom-left');
    this.show(first, true);
    map.on('load', function () {
      if (self.dead) return;
      self.addTrail();
      self.addSpots();
      self.addPlaceMarkers();
      self.addMissionPins();
      self.updateFar();
      self.renderPhotos(true);
      self.applyLayers();
      if (self.opts.focus && self.opts.focus.mission != null) self.focusMission(self.opts.focus.mission);
    });
    map.on('moveend', function () { self.renderPhotos(false); });
    map.on('zoom', function () { self.updateFar(); });
    map.on('click', function (e) {
      if (self.placing) { self.placeAt(e.lngLat); return; }
      self.layerBox.hidden = true;
    });
    map.on('error', function (e) {
      if (window.console) console.warn('PocketMap:', e && e.error ? (e.error.message || e.error) : e);
      if (e && e.error && /Could not load|HTTP|Failed to fetch|NetworkError/.test(String(e.error.message || e.error))) {
        self.toast('Some map tiles are not on this phone yet. Open the map once with a connection.');
      }
    });
    this.updateOfflineButton();
    this.updatePlaceButton();
    // First visit with a connection: save everything for offline in the background.
    offlineStatus().then(function (s) {
      if (!s.saved && s.supported && navigator.onLine && !(navigator.connection && navigator.connection.saveData)) self.saveOffline(false);
    });
  };

  MapView.prototype.show = function (id, instant) {
    if (!this.map) return;
    var b;
    if (id === 'all') {
      b = places.reduce(function (acc, p) {
        return [Math.min(acc[0], p.bounds[0]), Math.min(acc[1], p.bounds[1]), Math.max(acc[2], p.bounds[2]), Math.max(acc[3], p.bounds[3])];
      }, [180, 90, -180, -90]);
      // Room for the place markers (about 110 px wide) and the buttons on the right.
      this.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 70, bottom: 70, left: 70, right: 130 }, animate: !instant, duration: 900 });
    } else {
      var p = places.filter(function (x) { return x.id === id; })[0];
      if (!p) return this.show('all', instant);
      if (p.view) this.map.fitBounds([[p.view[0], p.view[1]], [p.view[2], p.view[3]]], { padding: { top: 40, bottom: 40, left: 24, right: 64 }, animate: !instant, duration: 1200 });
      else this.map[instant ? 'jumpTo' : 'flyTo']({ center: p.center, zoom: p.zoom, duration: 1200, essential: true });
    }
    this.current = id;
    this.chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-place') === id)); });
    lsSet(VIEW_KEY, { place: id });
  };

  // ------------------------------------------------------- spots and pins

  // Imlil to the summit, routed along OpenStreetMap paths (see README). Drawn under the spots.
  MapView.prototype.addTrail = function () {
    var self = this, map = this.map;
    map.addSource('pm-trail', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'pm-trail-case', type: 'line', source: 'pm-trail', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#100F0E', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 7, 17, 10] } });
    map.addLayer({ id: 'pm-trail', type: 'line', source: 'pm-trail', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#F3EFE6', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 14, 3.5, 17, 5], 'line-dasharray': [2, 1.2] } });
    map.addLayer({ id: 'pm-trail-hit', type: 'line', source: 'pm-trail', paint: { 'line-width': 24, 'line-opacity': 0 } });
    map.on('click', 'pm-trail-hit', function () {
      if (self.placing || self.justPlaced || self.spotClicked) return;
      self.openSheet([
        h('p', { class: 'pm-kicker', text: 'Toubkal' }),
        h('h3', { class: 'pm-title', text: 'Imlil to the summit' }),
        h('p', { text: 'The usual way up: Imlil, Aroumd, Sidi Chamharouch, the refuges, then the summit. Drawn from OpenStreetMap paths; your guide decides the route on the day.' }),
        h('p', { text: 'Past Aroumd (Aremd), go only with an accredited guide, and carry your passport: local authorities require a guide for every climb and have checkpoints on the way. We found no written decree.' }),
        h('p', { text: 'In winter, ice and avalanches are a risk even with a guide.' }),
        h('p', { class: 'pm-where', text: 'Shoot when the group stops, not while you climb.' })
      ], 'Imlil to the summit');
    });
    getJson('toubkal-trail.geojson', false).then(function (fc) {
      if (!self.dead && map.getSource('pm-trail')) map.getSource('pm-trail').setData(fc);
    }).catch(function () {});
  };

  MapView.prototype.addSpots = function () {
    var self = this, map = this.map;
    var fc = { type: 'FeatureCollection', features: spots.map(function (s) {
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { id: s.id, name: s.label != null ? s.label : s.name } };
    }) };
    map.addSource('pm-spots', { type: 'geojson', data: fc });
    // Hide basemap labels that repeat a spot's name, so a place is not labelled twice.
    var hide = (data.hide_basemap_labels || []).concat(spots.map(function (s) { return s.name; }));
    ['poi-labels', 'place-labels'].forEach(function (id) {
      var f = map.getFilter(id);
      if (f) map.setFilter(id, ['all', f, ['!', ['in', NAME, ['literal', hide]]]]);
    });
    map.addLayer({ id: 'pm-spots-dot', type: 'circle', source: 'pm-spots', minzoom: FAR_ZOOM,
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 3, 14, 6], 'circle-color': '#F3EFE6', 'circle-stroke-color': '#100F0E', 'circle-stroke-width': 2 } });
    map.addLayer({ id: 'pm-spots-label', type: 'symbol', source: 'pm-spots', minzoom: 11.5,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 14, 'text-offset': [0, 0.9], 'text-anchor': 'top',
        'text-max-width': 9, 'text-optional': true },
      paint: { 'text-color': '#F3EFE6', 'text-halo-color': '#100F0E', 'text-halo-width': 2 } });
    map.addLayer({ id: 'pm-spots-hit', type: 'circle', source: 'pm-spots', minzoom: FAR_ZOOM, paint: { 'circle-radius': 22, 'circle-opacity': 0 } });
    map.on('click', 'pm-spots-hit', function (e) {
      if (self.placing || self.justPlaced || !e.features || !e.features.length) return;
      var id = e.features[0].properties.id;
      var s = spots.filter(function (x) { return x.id === id; })[0];
      if (s) { self.openSpot(s); self.spotClicked = true; setTimeout(function () { self.spotClicked = false; }, 0); }
    });
    map.on('mouseenter', 'pm-spots-hit', function () { map.getCanvas().classList.add('pm-pointer'); });
    map.on('mouseleave', 'pm-spots-hit', function () { map.getCanvas().classList.remove('pm-pointer'); });
  };

  var FAR_ZOOM = 10.5;
  MapView.prototype.updateFar = function () {
    if (!this.map) return;
    this.root.classList.toggle('pm-far', this.map.getZoom() < FAR_ZOOM);
  };
  MapView.prototype.addPlaceMarkers = function () {
    var self = this;
    (this.markers.places || []).forEach(function (mk) { mk.remove(); });
    this.markers.places = places.map(function (p) { // Toubkal is close below Marrakesh: one label under its point, one above
      var n = missions.filter(function (m) { return m.placeId === p.id; }).length;
      var btn = h('button', { type: 'button', class: 'pm-place', 'aria-label': p.name + (n ? ', ' + n + (n === 1 ? ' mission' : ' missions') : ''), onclick: function (e) { e.stopPropagation(); self.show(p.id); } }, [
        h('b', { text: p.name }), n ? h('span', { text: n + (n === 1 ? ' mission' : ' missions') }) : null
      ]);
      return new maplibregl.Marker({ element: btn, anchor: p.id === 'toubkal' ? 'top' : p.id === 'marrakesh' ? 'bottom' : 'center' }).setLngLat(p.center).addTo(self.map);
    });
  };

  MapView.prototype.isDone = function (m) {
    try { return !!(this.opts.isDone && this.opts.isDone(m.raw)); } catch (e) { return false; }
  };

  MapView.prototype.addMissionPins = function () {
    var self = this;
    if (this.dead || !this.map) return;
    this.markers.missions.forEach(function (mk) { mk.remove(); });
    this.markers.missions = [];
    var seen = {};
    missions.forEach(function (m) {
      var key = m.lat.toFixed(5) + ',' + m.lon.toFixed(5);
      var k = seen[key] = (seen[key] || 0) + 1;
      var done = self.isDone(m);
      var btn = h('button', { type: 'button', class: 'pm-pin' + (done ? ' pm-done' : ''),
        'aria-label': 'Mission ' + m.n + ': ' + m.title + (done ? ' (done)' : ''),
        onclick: function (e) { e.stopPropagation(); if (!self.placing) self.openMission(m); } }, [h('span', { text: String(m.n) })]);
      var mk = new maplibregl.Marker({ element: btn, anchor: 'bottom', offset: [(k - 1) * 30, 3] }).setLngLat([m.lon, m.lat]).addTo(self.map);
      self.markers.missions.push(mk);
    });
  };

  MapView.prototype.applyLayers = function () {
    var map = this.map, L = this.layers;
    if (!map || !map.getLayer('pm-spots-dot')) return;
    ['pm-spots-dot', 'pm-spots-label', 'pm-spots-hit', 'pm-trail-case', 'pm-trail', 'pm-trail-hit'].forEach(function (id) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', L.spots ? 'visible' : 'none');
    });
    this.markers.missions.forEach(function (mk) { mk.getElement().hidden = !L.missions; });
    this.renderPhotos(true);
  };

  MapView.prototype.focusMission = function (id) {
    var m = missions.filter(function (x) { return String(x.id) === String(id) || String(x.n) === String(id); })[0];
    if (!m || !this.map) return false;
    if (m.placeId) this.current = m.placeId;
    this.chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-place') === m.placeId)); });
    this.map.flyTo({ center: [m.lon, m.lat], zoom: Math.max(this.map.getZoom(), m.placeId === 'toubkal' ? 13.5 : 16), duration: 900 });
    this.openMission(m);
    return true;
  };

  // ----------------------------------------------------------------- sheet

  MapView.prototype.openSheet = function (nodes, label) {
    var self = this;
    this.sheet.textContent = '';
    this.sheet.setAttribute('aria-label', label || 'Details');
    var close = h('button', { type: 'button', class: 'pm-close', 'aria-label': 'Close', onclick: function () { self.closeSheet(); } }, [icon('close')]);
    this.sheet.appendChild(close);
    nodes.forEach(function (n) { if (n) self.sheet.appendChild(n); });
    this.sheet.hidden = false;
    this.sheet.scrollTop = 0;
    this.layerBox.hidden = true;
    close.focus({ preventScroll: true });
  };
  MapView.prototype.closeSheet = function () {
    this.sheet.hidden = true;
    this.sheet.textContent = '';
  };

  function lifeStrip(life) {
    if (!life || !life.length) return null;
    return h('div', { class: 'pm-life', 'aria-label': 'A LIFE settings' }, life.map(function (x) {
      return h('span', { class: 'pm-life-item pm-life-' + x.k }, [h('b', { text: x.k }), h('span', { text: x.v })]);
    }));
  }
  function placeName(id) { var p = places.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }

  MapView.prototype.openMission = function (m) {
    var self = this;
    var done = this.isDone(m);
    var nodes = [
      h('p', { class: 'pm-kicker', text: 'Mission ' + m.n + (m.placeId ? ' · ' + placeName(m.placeId) : '') + (done ? ' · done' : '') }),
      h('h3', { class: 'pm-title', text: m.title }),
      lifeStrip(m.life),
      m.goal ? h('p', {}, [h('b', { text: 'Goal: ' }), m.goal]) : null,
      m.pass ? h('p', {}, [h('b', { text: 'Nailed it when: ' }), m.pass]) : null,
      m.stretch ? h('p', {}, [h('b', { text: 'Stretch: ' }), m.stretch]) : null,
      m.spot ? h('p', { class: 'pm-where' }, [h('b', { text: 'Try it at ' + m.spot.name + '. ' }), m.spot.note || '']) : null,
      m.spot && m.spot.light ? h('p', { class: 'pm-where' }, [h('b', { text: 'Light: ' }), m.spot.light]) : null,
      h('div', { class: 'pm-actions' }, [
        h('button', { type: 'button', class: 'pm-btn pm-primary', onclick: function () {
          var ev = new CustomEvent('pocketmap:mission', { bubbles: true, detail: { mission: m.raw, id: m.id } });
          self.el.dispatchEvent(ev);
          if (self.opts.onMission) self.opts.onMission(m.raw);
        } }, ['Open mission'])
      ])
    ];
    this.openSheet(nodes, 'Mission ' + m.n);
  };

  MapView.prototype.openSpot = function (s) {
    var self = this;
    var linked = missions.filter(function (m) { return m.spot && m.spot.id === s.id; });
    var nodes = [
      h('p', { class: 'pm-kicker', text: placeName(s.place) }),
      h('h3', { class: 'pm-title', text: s.name }),
      s.note ? h('p', { text: s.note }) : null,
      s.light ? h('p', { class: 'pm-where' }, [h('b', { text: 'Light: ' }), s.light]) : null,
      linked.length ? h('div', { class: 'pm-actions' }, linked.map(function (m) {
        return h('button', { type: 'button', class: 'pm-btn', onclick: function () { self.openMission(m); } }, ['Mission ' + m.n + ': ' + m.title]);
      })) : null
    ];
    this.openSheet(nodes, s.name);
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
    this.updatePlaceButton();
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
      var mk = new maplibregl.Marker({ element: btn, anchor: 'center' }).setLngLat([lead.lon, lead.lat]).addTo(map);
      self.markers.photos.push(mk);
    });
  };

  MapView.prototype.openPhotos = function (items) {
    var self = this;
    var nodes = [h('p', { class: 'pm-kicker', text: items.length > 1 ? items.length + ' of my photos' : 'My photo' })];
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
    nodes.push(h('p', { class: 'pm-fine', text: 'Your photos stay on this phone. Nothing is uploaded.' }));
    this.openSheet(nodes, 'My photos');
  };

  MapView.prototype.updatePlaceButton = function () {
    var n = photos.filter(function (p) { return p.lat == null || p.lon == null; }).length;
    if (!this.placeBtn) return;
    this.placeBtn.hidden = !n;
    this.placeBtn.textContent = n + ' to place';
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
      h('p', { class: 'pm-kicker', text: 'Photos without a location' }),
      h('p', { text: 'The X100VI has no GPS: location comes from the phone through the FUJIFILM XApp. Tap a photo, then tap the map where you took it.' }),
      grid,
      h('div', { class: 'pm-actions' }, [h('button', { type: 'button', class: 'pm-btn', onclick: function () {
        Promise.all(list.map(function (p) { return deletePhoto(p.id); })).then(refreshPhotos).then(function () { self.closeSheet(); self.renderPhotos(true); });
      } }, ['Forget these'])])
    ], 'Photos without a location');
  };

  MapView.prototype.startPlacing = function (p) {
    var self = this;
    this.placing = p;
    this.closeSheet();
    this.banner.textContent = '';
    this.banner.appendChild(h('span', { text: 'Tap the map where you took this photo.' }));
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

  MapView.prototype.toggleLocate = function () {
    var self = this;
    if (this.watchId != null) { this.stopLocate(); return; }
    if (!navigator.geolocation) { this.toast('Location is not available on this device.'); return; }
    var first = true;
    this.locateBtn.setAttribute('aria-pressed', 'true');
    this.toast('Finding you...', true);
    this.watchId = navigator.geolocation.watchPosition(function (pos) {
      var ll = [pos.coords.longitude, pos.coords.latitude];
      if (!self.markers.me) {
        self.markers.me = new maplibregl.Marker({ element: h('div', { class: 'pm-me', 'aria-label': 'You are here' }) }).setLngLat(ll).addTo(self.map);
      } else self.markers.me.setLngLat(ll);
      if (first) {
        first = false;
        self.toast('');
        self.map.flyTo({ center: ll, zoom: Math.max(self.map.getZoom(), 16), duration: 900 });
      }
    }, function (err) {
      self.stopLocate();
      self.toast(err && err.code === 1 ? 'Location permission is off for this site.' : 'Could not find your position.');
    }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
  };
  MapView.prototype.stopLocate = function () {
    if (this.watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    if (this.locateBtn) this.locateBtn.setAttribute('aria-pressed', 'false');
    if (this.markers.me) { this.markers.me.remove(); this.markers.me = null; }
  };

  // ---------------------------------------------------------------- offline

  MapView.prototype.updateOfflineButton = function () {
    var self = this;
    offlineStatus().then(function (s) {
      if (self.dead) return;
      var info = lsGet('pocket-map-saved', null);
      if (!s.supported) { self.offlineBtn.textContent = 'Offline saving not supported here'; self.offlineBtn.disabled = true; return; }
      self.offlineBtn.disabled = false;
      self.offlineBtn.classList.toggle('pm-ok', s.saved);
      self.offlineBtn.textContent = s.saved ? 'Saved for offline' + (info && info.bytes ? ' · ' + fmtBytes(info.bytes) : '') : 'Save map for offline';
    });
  };
  MapView.prototype.saveOffline = function (byUser) {
    var self = this;
    this.offlineBtn.disabled = true;
    return saveOffline(function (d, t) {
      if (!self.dead) self.offlineBtn.textContent = 'Saving for offline ' + Math.round(d / t * 100) + '%';
    }).then(function (r) {
      if (byUser) self.toast('Map saved: works with no signal (' + fmtBytes(r.bytes) + ').');
    }, function () {
      self.toast(navigator.onLine ? 'Could not save the map. Try again on Wi-Fi.' : 'No connection: connect once to save the map.');
    }).then(function () { self.updateOfflineButton(); });
  };

  // ------------------------------------------------------------------- misc

  MapView.prototype.toast = function (msg, sticky) {
    var self = this;
    if (!this.toastEl) return;
    clearTimeout(this.toastTimer);
    this.toastEl.textContent = msg || '';
    this.toastEl.hidden = !msg;
    if (msg && !sticky) this.toastTimer = setTimeout(function () { self.toastEl.hidden = true; }, 4200);
  };

  MapView.prototype.destroy = function () {
    this.dead = true;
    this.stopLocate();
    clearTimeout(this.toastTimer);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('keydown', this.keyHandler);
    if (this.ro) this.ro.disconnect();
    if (this.map) { try { this.map.remove(); } catch (e) { /* already gone */ } }
    this.map = null;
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

  function mount(el, opts) {
    if (!el) return Promise.reject(new Error('PocketMap.mount needs an element'));
    opts = opts || {};
    var my = ++mountSeq;
    if (active) { active.destroy(); active = null; }
    el.textContent = '';
    el.appendChild(h('p', { class: 'pm-loading', text: 'Loading the map...' }));
    loadCss('pocket-map.css').catch(function () {});
    return Promise.all([
      loadCss('vendor/maplibre-gl.css'),
      loadScript('vendor/maplibre-gl-csp.js'),
      loadScript('vendor/pmtiles.js'),
      loadData(),
      refreshPhotos()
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
        view.addMissionPins(); view.addPlaceMarkers(); view.applyLayers(); view.updateFar();
      },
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
    saveOffline: function () { return saveOffline(); },
    offlineStatus: offlineStatus,
    photos: function () { return refreshPhotos().then(function (l) { return l.map(function (p) { return { id: p.id, takenAt: p.takenAt, lat: p.lat, lon: p.lon, located: p.located }; }); }); },
    clearPhotos: function () { return clearPhotos().then(refreshPhotos).then(function () { bitmaps = {}; if (active) active.renderPhotos(true); }); }
  };
})();
