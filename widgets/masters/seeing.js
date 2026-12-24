/* X100VI Pocket: masters course, the viewfinder. Original drawings only.
   Plain JS, no build step, no inline styles, CSP-safe. CSS: masters.css (named by do.css in the lesson).
   window.PocketWidgets.mastersSeeing  one drawn scene: move, wait, take the photo, learn why it works
   window.PocketWidgets.mastersName    name the idea in each drawn frame
   window.PocketWidgets.mastersStand   where would you stand: two plans
   More scenes can be added by later files: window.PocketMasters.scenes.<id> = {...} */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', W = (window.PocketWidgets = window.PocketWidgets || {});
  var M = (window.PocketMasters = window.PocketMasters || {}), S = (M.scenes = M.scenes || {});
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var uid = 0;
  /* paper-cut palette: tones first; colour only where the picture needs it */
  var P = { paper: '#E9E1D0', sun: '#EFDDB2', wall: '#CDB48C', mid: '#9A8B73', shade: '#4A423A', deep: '#332D27', dark: '#1E1B18', night: '#141210', sky: '#BFD0D6', blue: '#2F6A9B', red: '#A63A2A', ochre: '#D9862F' };

  function fill(e, a, kids) {
    var k, v;
    if (a) for (k in a) {
      v = a[k]; if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function h(t, a, k) { return fill(document.createElement(t), a, k); }
  function v(t, a, k) { return fill(document.createElementNS(NS, t), a, k); }
  function rect(x, y, w, hh, f, o) { return v('rect', Object.assign({ x: x, y: y, width: w, height: hh, fill: f }, o || {})); }
  function path(d, f, o) { return v('path', Object.assign({ d: d, fill: f }, o || {})); }
  function circ(x, y, r, f, o) { return v('circle', Object.assign({ cx: x, cy: y, r: r, fill: f }, o || {})); }
  function set(e, a) { for (var k in a) e.setAttribute(k, a[k]); return e; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) {
    function p(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
    var a = p(c1), b = p(c2);
    return '#' + a.map(function (x, i) { return ('0' + Math.round(lerp(x, b[i], clamp(t, 0, 1))).toString(16)).slice(-2); }).join('');
  }
  function store(k, val) { try { if (val === undefined) return localStorage.getItem('pocket.masters.' + k); localStorage.setItem('pocket.masters.' + k, val); } catch (e) { /* private mode */ } return null; }

  /* ---------- figures: feet at 0,0, about 100 units tall, facing right ---------- */
  var F = {
    walk: [['M-3 -44 L-17 -4 L-21 -1 L-10 0 L4 -36 Z'], ['M-2 -44 L10 -20 L15 -3 L25 -1 L25 0 L11 0 L3 -18 L-9 -40 Z'], ['M-8 -80 Q0 -86 8 -80 Q11 -62 12 -38 Q0 -33 -13 -38 Q-12 -62 -8 -80 Z'], ['M-6 -78 Q-15 -66 -14 -50 L-10 -48 Q-7 -60 -2 -70 Z'], ['M5 -78 Q13 -66 16 -50 L12 -47 Q5 -58 1 -70 Z'], ['M-3 -87 L5 -87 L5 -79 L-3 -79 Z'], ['o', 1.5, -91.5, 7.2]],
    hood: [['M-9 -76 Q-16 -40 -18 -4 Q-6 0 2 -1 Q12 -1 19 -5 Q15 -44 9 -76 Q0 -82 -9 -76 Z'], ['M-10 -74 Q-13 -90 -7 -98 Q-9 -103 -12 -105 Q3 -106 8 -96 Q12 -86 9 -74 Q0 -70 -10 -74 Z'], ['M8 -5 L18 -2 L20 0 L8 0 Z M-14 -5 L-4 -2 L-4 0 L-14 0 Z']],
    stand: [['M-9 -48 L-7 0 L-1 0 L0 -40 L1 0 L7 0 L9 -48 Z'], ['M-12 -78 Q0 -86 12 -78 Q15 -62 14 -42 L10 -41 L9 -46 L-9 -46 L-10 -41 L-14 -42 Q-15 -62 -12 -78 Z'], ['M-3.6 -88 L3.6 -88 L4 -79 L-4 -79 Z'], ['o', 0, -92, 7.4]],
    brolly: [['M-30 -92 Q-26 -116 4 -118 Q32 -116 36 -92 Q28 -97 22 -92 Q12 -98 3 -92 Q-8 -98 -15 -92 Q-22 -97 -30 -92 Z'], ['l', 'M3 -118 L3 -122 M3 -94 L6 -62', 2], ['M-3 -44 L-17 -4 L-21 -1 L-10 0 L4 -36 Z'], ['M-2 -44 L10 -20 L15 -3 L25 -1 L25 0 L11 0 L3 -18 L-9 -40 Z'], ['M-8 -78 Q0 -84 8 -78 Q11 -60 12 -36 Q0 -31 -13 -36 Q-12 -60 -8 -78 Z'], ['M4 -76 L9 -60 L4 -56 L0 -68 Z'], ['o', 0, -87, 7]],
    bike: [['ring', -26, -18, 17], ['ring', 28, -18, 17], ['l', 'M-26 -18 L-12 -46 L18 -46 L2 -18 L-26 -18 M-12 -46 L2 -18 M28 -18 L18 -52 L24 -56 M-18 -49 L-6 -49', 2.6], ['M-14 -52 Q-6 -78 9 -83 L15 -74 Q4 -66 -2 -50 Z'], ['M8 -80 L24 -58 L21 -55 L6 -70 Z'], ['M-12 -54 L8 -40 L2 -16 L8 -14 L-3 -13 L1 -37 L-12 -46 Z'], ['M8 -84 L12 -88 L17 -80 L13 -75 Z'], ['o', 15.5, -88, 7.2]],
    cat: [['M-10 0 Q-13 -16 -4 -22 L-6 -32 L-1 -28 L4 -32 L6 -22 Q9 -10 8 0 Z'], ['l', 'M-9 -1 Q-22 -2 -20 -14', 3]],
    bird: [['M0 0 Q-8 -10 -20 -9 Q-10 -4 -5 3 Q0 7 6 4 L13 6 L8 1 Q14 -8 24 -12 Q10 -13 3 -3 Z']],
    bags: [['M-9 -46 L-8 0 L-1 0 L0 -40 L1 0 L8 0 L9 -46 Z'], ['M-11 -76 Q0 -82 11 -76 Q15 -58 17 -34 L12 -33 L9 -44 L-9 -44 L-12 -33 L-17 -34 Q-15 -58 -11 -76 Z'], ['M-24 -26 L-10 -26 L-8 -6 L-26 -6 Z M10 -26 L24 -26 L26 -6 L8 -6 Z'], ['l', 'M-17 -35 L-21 -26 M-15 -35 L-12 -26 M17 -35 L21 -26 M15 -35 L12 -26', 1.4], ['M-3 -83 L4 -83 L4 -75 L-3 -75 Z'], ['o', 1, -87, 7.4]]
  };
  function fig(name, colour) {
    return v('g', null, F[name].map(function (p) {
      if (p[0] === 'o') return circ(p[1], p[2], p[3], colour);
      if (p[0] === 'ring') return circ(p[1], p[2], p[3], 'none', { stroke: colour, 'stroke-width': 2.6 });
      if (p[0] === 'l') return path(p[1], 'none', { stroke: colour, 'stroke-width': p[2], 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      return path(p[0], colour);
    }));
  }
  function at(e, x, y, s, flip) { e.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (flip ? -s : s).toFixed(3) + ' ' + s.toFixed(3) + ')'); return e; }
  /* a figure with legs and arms that open: used by the silhouette */
  function jointed(colour) {
    var l1 = path('M-5 -46 L5 -46 L4 -4 L12 -1 L12 0 L-4 0 Z', colour), l2 = path('M-5 -46 L5 -46 L4 -4 L12 -1 L12 0 L-4 0 Z', colour);
    var a1 = path('M-3 -78 L3 -78 L3 -44 L-3 -44 Z', colour), a2 = path('M-3 -78 L3 -78 L3 -44 L-3 -44 Z', colour);
    var body = path('M-9 -80 Q0 -86 9 -80 L9 -42 Q0 -38 -9 -42 Z M-3.4 -88 L3.4 -88 L3.4 -79 L-3.4 -79 Z', colour), head = circ(1, -92, 7.3, colour);
    var parts = [l1, l2, a1, a2, body, head];
    return { g: v('g', null, parts),
      pose: function (a) { set(l1, { transform: 'rotate(' + (-a) + ' 0 -46)' }); set(l2, { transform: 'rotate(' + a + ' 0 -46)' }); set(a1, { transform: 'rotate(' + a * 1.1 + ' 0 -76)' }); set(a2, { transform: 'rotate(' + (-a * 1.1) + ' 0 -76)' }); },
      tint: function (c) { parts.forEach(function (p) { p.setAttribute('fill', c); }); } };
  }
  /* overlay marks: white line with a dark edge, numbered like the list under the picture */
  function line(d, dash) { return v('g', null, [path(d, 'none', { stroke: '#000', 'stroke-opacity': 0.55, 'stroke-width': 4.5, 'stroke-linecap': 'round' }), path(d, 'none', { stroke: '#F3EFE6', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-dasharray': dash || null })]); }
  function num(n, x, y) {
    if (document.documentElement.getAttribute('data-look') === 'v2') return v('g', { class: 'w-ms-sq' }, [rect(x - 12, y - 12, 24, 24, null, { rx: 2 }), v('text', { x: x, y: y + 6, 'text-anchor': 'middle', class: 'w-ms-n', text: String(n) })]); // the ink squares of the map's photo spots
    return v('g', null, [circ(x, y, 11, '#FFFDFA', { stroke: '#000', 'stroke-opacity': 0.5 }), v('text', { x: x, y: y + 5, 'text-anchor': 'middle', class: 'w-ms-n', text: String(n) })]);
  }
  function ring(x, y, r) { return line('M' + (x - r) + ' ' + y + ' A' + r + ' ' + r + ' 0 1 0 ' + (x + r) + ' ' + y + ' A' + r + ' ' + r + ' 0 1 0 ' + (x - r) + ' ' + y + ' Z'); }
  M.kit = { h: h, v: v, rect: rect, path: path, circ: circ, set: set, at: at, fig: fig, jointed: jointed, line: line, num: num, ring: ring, lerp: lerp, clamp: clamp, mix: mix, P: P, F: F, store: store };

  /* ================= scenes, 360 x 240. build(id) returns {els, draw(vals), marks()} ================= */
  S.light = {
    name: 'Light and shadow', alt: 'A dark lane with one bright patch of sun. A cat walks through it.',
    task: 'One patch of sun, one cat coming. Slide to wait, then take the photo.',
    controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.06, n: 60, play: 5000 }], best: [0.45],
    x: function (t) { return -20 + 400 * t; },
    lit: function (t) { var x = this.x(t); return x < 95 ? -1 : x > 183 ? 1 : 0; }, // the head against the two edges of the sun at its height: not in yet, gone, lit
    // a cat that walks to the right: feet at 0,0, the tail up
    cat: function (coat, far, mark) {
      var leg = 'M-5 -26 L5 -26 Q4.4 -12 3 -4 Q8 -3.6 8 0 L-3 0 Q-3.6 -12 -5 -26 Z', legs = [[-24, far], [18, far], [-29, coat], [23, coat]].map(function (a) { return [a[0], path(leg, a[1])]; });
      var tail = path('M-31 -35 C-43 -40 -42 -54 -38 -62 C-36 -67 -38 -71 -42 -71', 'none', { stroke: coat, 'stroke-width': 5.4, 'stroke-linecap': 'round' });
      var body = path('M-35 -30 Q-35 -43 -22 -42 Q-4 -38 12 -43 Q20 -47 28 -53 L40 -43 Q35 -34 31 -27 Q26 -18 12 -20 Q-6 -17 -17 -20 Q-34 -17 -35 -30 Z', coat);
      return { g: v('g', null, [legs[0][1], legs[1][1], tail, body, mark ? path('M-22 -41.6 L-20 -31 L-17 -41 Z M-11 -39.8 L-9.4 -30 L-6 -39.4 Z M0 -39.8 L1.6 -30 L5 -41 Z', mark) : null, legs[2][1], legs[3][1]]),
        step: function (a) { [a, -a, -a, a].forEach(function (d, i) { set(legs[i][1], { transform: 'translate(' + legs[i][0] + ' 0) rotate(' + d.toFixed(1) + ' 0 -26)' }); }); } };
    },
    head: 'M24 -52 Q23.6 -60 27 -72 L33.6 -65 Q37 -66 40 -65 L46 -72 Q48.4 -62 47.6 -57 Q50.6 -53.6 49.8 -50 Q47.6 -43.6 39 -42.6 Q29 -42 25.6 -47 Q24 -49 24 -52 Z',
    build: function (id) {
      var C = document.documentElement.getAttribute('data-look') === 'v2' ? { coat: '#071A5C', far: '#051347', lit: '#5B7BE0', mark: '#0B2A8A', cast: '#A9B9DF', eye: '#071A5C', wall: '#1F3F9E', floor: '#17358F', door: '#0B2A8A', beam: '#DCE4F4', roof: '#0A2378', sun: '#F2F5F7' } : { coat: '#151210', far: '#100D0B', lit: '#C2571F', mark: '#8E3D15', cast: '#86704A', eye: '#1C1310', wall: '#3A332C', floor: '#2C2621', door: '#2A241F', beam: '#D9BC82', roof: '#1C1815', sun: P.sun };
      var me = this, sunny = 'M150 0 L252 0 L212 196 L236 240 L88 240 L110 196 Z', edge = path(sunny), clip = v('clipPath', { id: id }, [path(sunny)]), coat = v('clipPath', { id: id + '-coat' }, [edge]);
      var dark = me.cat(C.coat, C.far), sun = me.cat(C.lit, C.mark, C.mark), shade = me.cat(C.cast, C.cast), head = path(me.head, C.coat), face = v('g', null, [path('M32 -63.4 L34.6 -57 L37 -63.6 Z', C.mark), circ(43, -55.4, 1.7, C.eye)]);
      var cast = v('g', null, [shade.g, path(me.head, C.cast)]), front = v('g', null, [head, face]);
      return { els: [v('defs', null, [clip, coat]), rect(0, 0, 360, 240, C.wall), rect(0, 196, 360, 44, C.floor), path('M34 196 V112 Q34 88 58 88 Q82 88 82 112 V196 Z', C.door), rect(278, 92, 46, 60, C.door), path('M301 92 V152 M278 122 H324', 'none', { stroke: C.wall, 'stroke-width': 3 }),
          path('M150 0 L252 0 L212 196 L110 196 Z', C.beam), path('M110 196 L212 196 L236 240 L88 240 Z', C.sun), path('M0 0 H360 V14 H0 Z', C.roof), dark.g, v('g', { 'clip-path': 'url(#' + id + ')' }, [cast]), v('g', { 'clip-path': 'url(#' + id + '-coat)' }, [sun.g]), front],
        draw: function (q) {
          var x = me.x(q[0]), a = 19 * Math.sin(x / 9), l = me.lit(q[0]), on = l === 0;
          [dark, sun, shade].forEach(function (c) { c.step(a); }); [dark.g, sun.g, front].forEach(function (e) { at(e, x, 216, 0.88); });
          set(cast, { transform: 'matrix(0.88 0 -0.51 -0.28 ' + x.toFixed(1) + ' 216)' }); // the same cat, laid on the ground away from the sun
          set(head, { fill: on ? C.lit : C.coat }); set(face, { opacity: on ? 1 : 0 }); [sun.g, cast].forEach(function (e) { set(e, { opacity: l < 0 ? 0 : 1 }); }); // the head is what decides: dark or lit, never half, and no light or shadow before it
          set(edge, { transform: 'translate(' + (l > 0 ? Math.min(0, x - 201.7) : 0).toFixed(1) + ' 0)' }); // as the head goes dark the neck and shoulder go with it, along the slant of the sun
        },
        marks: function (q) { return [line('M150 2 L252 2 L212 196 L236 238 L88 238 L110 196 Z', '4 4'), num(1, 226, 40), num(2, me.x(q[0]) + 24, 122), num(3, 312, 178)]; } };
    },
    judge: function (q) { var l = this.lit(q[0]); return l < 0 ? [0, 'Too early. The cat\u2019s face is still in the shade.'] : l > 0 ? [0, 'Too late. The cat\u2019s face is back in the shade.'] : [1, 'Kept. The light chose your subject.']; },
    why: ['The eye goes to the brightest shape first.', 'The cat is inside that shape, so you see it first.', 'The shade hides everything you do not need.']
  };

  S.ground = {
    name: 'Figure and ground', alt: 'A man in a dark coat in front of a pale wall with a dark door and a lamp post.',
    task: 'His head gets lost in the dark door. Step to one side until it stands on plain wall.',
    controls: [{ label: 'Step sideways', a: 'Left', b: 'Right', start: 0.5, n: 60 }], best: [0.19],
    d: function (t) { return -90 + 180 * t; },
    build: function () {
      var me = this, back = v('g', null, [rect(-120, 0, 600, 200, '#D8C7A4'), rect(-120, 200, 600, 4, '#A89470'), path('M150 200 V84 Q150 56 180 56 Q210 56 210 84 V200 Z', '#2B2520'), rect(271, 26, 7, 176, '#2B2520'), path('M261 26 H288 L283 12 H266 Z', '#2B2520'), rect(70, 0, 8, 200, '#8F7E60'), rect(-40, 70, 56, 74, '#8F7E60'), rect(330, 60, 60, 78, '#8F7E60')]);
      return { els: [rect(0, 0, 360, 240, '#B9A683'), back, at(fig('stand', P.dark), 180, 232, 1.35)],
        draw: function (q) { set(back, { transform: 'translate(' + me.d(q[0]).toFixed(1) + ' 0)' }); },
        marks: function (q) { return [ring(180, 108, 22), num(1, 180, 70), num(2, 180 + me.d(q[0]), 176), num(3, 180, 178)]; } };
    },
    judge: function (q) {
      var d = this.d(q[0]);
      if (Math.abs(180 - (274 + d)) < 16) return [0, 'A lamp post grows out of his head. One more step.'];
      if (Math.abs(180 - (74 + d)) < 16) return [0, 'The drainpipe grows out of his head. One step back.'];
      if (180 > 150 + d - 13 && 180 < 210 + d + 13) return [0, 'Dark hair on a dark door: the head is gone.'];
      return [1, 'Kept. One step made him readable.'];
    },
    why: ['Dark head on pale wall: the outline is complete.', 'The door still tells us where he is, but beside him.', 'Figure means the subject, ground means what is behind it. They need different tones.']
  };

  S.frame = {
    name: 'Frame within a frame', alt: 'A dark arch with a sunny harbour behind it. A blue boat crosses the water.',
    task: 'You stand too close to see the arch. Step back until you see its edges, then wait for the boat.',
    controls: [{ label: 'Step back', a: 'Close', b: 'Far', start: 0, n: 40 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0.08, n: 60, play: 5000 }], best: [0.6, 0.5],
    // How large the arch is. It jumps across each limit, so the picture never looks right while the answer says no; the way up to the jump is squeezed, so the slider never stands still.
    s: function (t) { var s = 2.7 * Math.pow(0.235, t); return s < 0.78 ? s * 0.88 : s < 1.214 || s > 1.6 ? s : 1.37 + (s - 1.214) * 0.23 / 0.386; },
    // Where the boat is and how much air it has at each end; a boat about to touch the edge is still cut by it.
    boat: function (t, s) {
      var b = s < 0.76 ? 1.161 * s : 0.6 + 0.4 * s, x = (-150 + 300 * t) * b, room = 74 * s - 33 * b, off = Math.abs(x) - room, air = 8 + 2.5 * s;
      if (off > -air && off < 30) x = (x < 0 ? -1 : 1) * (room + 7 + (off + air) * 23 / (30 + air));
      return { x: 180 + x, b: b, side: Math.abs(x) <= room ? 0 : x < 0 ? -1 : 1 };
    },
    build: function () {
      var me = this, wall = path('M-900 -900 H900 V900 H-900 Z M-74 90 V-34 Q-74 -104 0 -112 Q74 -104 74 -34 V90 Z', '#1C1815', { 'fill-rule': 'evenodd' }), rim = path('M-74 90 V-34 Q-74 -104 0 -112 Q74 -104 74 -34 V90', 'none', { stroke: '#3A332C', 'stroke-width': 5 });
      // the gate stands on the ground: a floor, the light of the opening on it, and the sill between that light and the quay
      var floor = v('g', null, [rect(-900, 90, 1800, 900, '#2C2621'), path('M-74 90 H74 L184 290 H-184 Z', '#86704A'), rect(-76.5, 87.5, 153, 5, '#3A332C')]);
      var teeth = 'M-400 12 V-10'; for (var i = -400; i < 400; i += 16) teeth += ' H' + (i + 9) + ' V-4 H' + (i + 16) + ' V-10'; teeth += ' V12 Z';
      var a = v('g', null, [wall, rim, floor]), far = v('g', null, [rect(-400, -300, 800, 312, P.sun), path(teeth, '#D9BC82'), rect(-400, 12, 800, 60, P.sun), path('M-120 24 H-84 M-52 19 H-30 M30 22 H70 M96 30 H130 M-96 50 H-60 M44 52 H86', 'none', { stroke: '#D9BC82', 'stroke-width': 2, 'stroke-linecap': 'round' }), rect(-400, 62, 800, 260, '#D9BC82'), rect(-400, 62, 800, 3.5, '#86704A')]);
      // the boat: water line at 0, bow to the right, nobody on it, the only blue thing in the picture
      var boat = v('g', null, [path('M-24 3 H20', 'none', { stroke: '#D9BC82', 'stroke-width': 3, 'stroke-linecap': 'round' }), path('M8 -10 V-43 M8 -41 L31 -17 M8 -41 L-30 -12', 'none', { stroke: '#163E70', 'stroke-width': 1.6, 'stroke-linecap': 'round' }), rect(-20, -25, 17, 17, '#2A6DB0'), rect(-22, -27.5, 21, 3.5, '#163E70'), rect(-10.5, -21, 5, 6, '#0F2C50'),
        path('M-32 -13 Q-16 -8 2 -9 Q19 -11 33 -20 Q30 -6 22 1 H-26 Q-32 -4 -32 -13 Z', '#1F5B9E'), path('M-31.4 -8.6 Q-14 -4 3 -5 Q18 -6.6 30.6 -13.4', 'none', { stroke: P.sun, 'stroke-width': 1.8 })]);
      return { els: [far, boat, a], draw: function (q) { var s = me.s(q[0]), o = me.boat(q[1], s); at(a, 180, 142, s); at(far, 180, 142, o.b); at(boat, o.x, 142 + 40 * o.b + 0.8 * Math.sin(q[1] * 40), o.b); },
        marks: function (q) { var s = me.s(q[0]), o = me.boat(q[1], s), w = 74 * s, t = 142 - 112 * s, k = 142 - 34 * s, f = Math.min(238, 142 + 90 * s); return [line('M' + (180 - w) + ' ' + f + ' V' + k + ' Q' + (180 - w) + ' ' + (142 - 104 * s) + ' 180 ' + t + ' Q' + (180 + w) + ' ' + (142 - 104 * s) + ' ' + (180 + w) + ' ' + k + ' V' + f, '4 4'), num(1, 180 + w, k), num(2, o.x - 6 * o.b, 142 - 20 * o.b), num(3, 34, 150)]; } };
    },
    judge: function (q) {
      var s = this.s(q[0]), side = this.boat(q[1], s).side;
      if (142 - 112 * s < 0) return [0, 'You cannot see the whole arch yet, so nothing frames the boat. Step back.'];
      if (s < 0.76) return [0, 'Now it is a keyhole: the boat is too small. Come a little closer.'];
      return side < 0 ? [0, 'Too early. The boat is still behind the wall.'] : side > 0 ? [0, 'Too late. The boat is behind the wall again.'] : [1, 'Kept. Clean edges, one boat inside.'];
    },
    why: ['You can see the edges of the arch, so it works as a frame.', 'The boat is inside, not touching the edge.', 'The dark wall hides the harbour around it, so there is only one place to look.']
  };

  S.lines = {
    name: 'Leading lines', alt: 'A lane with walls and paving lines that run to one far point. A palm stands to one side.',
    task: 'All the lines run to one point, and nothing is there. Step sideways until they end on the palm.',
    controls: [{ label: 'Step sideways', a: 'Left', b: 'Right', start: 0.08, n: 60 }], best: [0.6875],
    // How far the trunk stands from the far point, in the picture. Near the point the steps get small; at each limit the trunk jumps clear of it, so no step looks right and says no.
    off: function (t) { var d = (2.2 - 3.2 * t) * 40, a = Math.abs(d); return (d < 0 ? -1 : 1) * (a < 8.6 ? a * 0.35 : a < 34 ? 12 + (a - 8.6) * 22 / 25.4 : a); },
    palm: function () {
      var g = [path('M2 -1 L37 7.6 L36 10.6 L-1 2 Z M35 9 Q37 3.6 47 3 Q43 5.4 41 7.6 Q50 5.4 60 9.4 Q50 8.8 43 10 Q51 11.4 55 16.4 Q46 13.4 39 11.6 Q36 14.6 27 15 Q32 12.4 35 9 Z', '#86704A'), path('M-3.6 0 Q-2.6 -60 -2 -118 H2 Q2.6 -60 3.6 0 Z', '#151210')];
      [[-29, 9, -15, -15], [29, 9, 15, -15], [-26, -5, -13, -19], [26, -5, 13, -19], [-15, -15, -9, -15], [15, -15, 9, -15], [-20, 20, -15, -5], [20, 20, 15, -5]].forEach(function (f) { // a leaf: out to its tip and back a little lower
        g.push(path('M0 -118 Q' + f[2] + ' ' + (f[3] - 118) + ' ' + f[0] + ' ' + (f[1] - 118) + ' Q' + f[2] * 0.72 + ' ' + (f[3] * 0.45 - 117) + ' 0 -114 Z', '#151210'));
      });
      g.push(path('M-2.6 -115 Q-7.5 -131 1.5 -141 Q7.5 -128 2.6 -115 Z', '#151210')); // the young leaf, upright
      return v('g', null, g);
    },
    build: function () {
      var me = this, g = v('g'), palm = me.palm();
      return { els: [rect(0, 0, 360, 240, '#EFDDB2'), g, palm], draw: function (q) {
          var x = me.off(q[0]), c = 0.6 - x / 40;
          function to(X, Y) { return (180 + (X - c) * 400).toFixed(1) + ' ' + (96 - Y * 400).toFixed(1); }
          function face(X, a, b, f) { g.appendChild(path('M180 96 L' + to(X, a) + ' L' + to(X, b) + ' Z', f)); }
          g.textContent = '';
          g.appendChild(path('M180 96 L' + to(-3, -1.5) + ' L' + to(3, -1.5) + ' Z', '#D9BC82'));
          [-1.8, -0.6, 0.6, 1.8].forEach(function (X) { g.appendChild(path('M180 96 L' + to(X, -1.5), 'none', { stroke: '#86704A', 'stroke-width': 2 })); });
          face(-3, 2.6, -1.5, '#86704A'); face(3, 2.6, -1.5, '#B9975C'); face(-3, 2.6, 2.34, '#D9BC82'); face(3, 2.6, 2.34, '#F7EDCF');
          at(palm, 180 + x, 156, 1);
        }, marks: function (q) {
          var x = me.off(q[0]), c = 0.6 - x / 40, last = function (X, Y) { return Math.min((X > c ? 174 : -174) / (X - c), Y > 0 ? 90 / Y : -138 / Y); }, p = function (X, Y, s) { return [180 + (X - c) * s, 96 - Y * s]; }; // along the lines as they stand in this photo
          var run = [[-1.8, -1.5], [1.8, -1.5], [-3, 2.34], [3, 2.25]].map(function (l) { return 'M' + p(l[0], l[1], last(l[0], l[1])) + ' L' + p(l[0], l[1], 13); }).join(' '), one = p(-1.8, -1.5, last(-1.8, -1.5) * 0.78), three = p(3, 0.7, last(3, 0.7) * 0.84);
          return [line(run, '4 4'), num(1, one[0], one[1]), num(2, 180 + x - 18, 148), num(3, three[0], three[1])];
        } };
    },
    judge: function (q) { var x = this.off(q[0]); return Math.abs(x) < 6 ? [1, 'Kept. Every line now ends on the palm.'] : [0, x > 0 ? 'The lines end in an empty lane. Keep going right.' : 'You stepped past. Go back a little to the left.']; },
    why: ['Paving and walls pull the eye along.', 'The palm stands where the lines meet, so the eye arrives and stays.', 'You moved, not the palm: one step changes where the lines end.']
  };

  S.silhouette = {
    name: 'Silhouette', alt: 'A person walks along a wall by the sea in front of a bright evening sky.',
    task: 'Turn the exposure dial down until the person becomes a dark shape, then wait until the legs are apart.',
    controls: [{ label: 'Exposure dial', a: '+1', b: '-2', start: 1 / 3, n: 9 }, { label: 'Wait for the step', a: 'Earlier', b: 'Later', start: 0, n: 60, play: 4000 }], best: [7 / 9, 0.375],
    ev: function (t) { return Math.round(3 - 9 * t); }, a: function (t) { return Math.abs(Math.sin(t * Math.PI * 4)) * 25; },
    evText: function (n) { var a = Math.abs(n), w = Math.floor(a / 3), f = ['', '1/3', '2/3'][a % 3]; return n === 0 ? '0' : (n > 0 ? '+' : '-') + (w || '') + (w && f ? ' ' : '') + f; },
    build: function () {
      var me = this, sky = rect(0, 0, 360, 170, '#fff'), sea = rect(0, 150, 360, 34, '#888'), sun = circ(248, 128, 17, '#fff'), wall = rect(0, 182, 360, 58, '#000'), p = jointed('#000'), det = v('g', null, [path('M-4 -78 L0 -70 L4 -78 M0 -70 V-44', 'none', { stroke: '#E9E1D0', 'stroke-width': 1.6 }), circ(4, -92, 1.2, '#1E1B18')]);
      var who = v('g', null, [p.g, det]);
      return { els: [sky, sea, sun, wall, who], draw: function (q) {
          var e = me.ev(q[0]) / 3, d = clamp((1 - e) / 3, 0, 1), t = clamp((1 - e) / 2, 0, 1); /* t: 0 at +1, 1 at -1 */
          set(sky, { fill: e > -0.4 ? mix('#FBF8F0', '#E3D9C4', t) : mix('#E6BE84', '#A0523A', clamp((-e - 0.33) / 1.67, 0, 1)) }); set(sun, { fill: mix('#FFFFFF', '#FFE9B8', d) });
          set(sea, { fill: mix('#E4E2DA', '#4C4A4C', d) }); set(wall, { fill: mix('#B3A48A', '#0E0C0B', clamp(t * 1.02, 0, 1)) });
          p.tint(mix('#9C7F63', '#0E0C0B', clamp(t * 1.02, 0, 1))); set(det, { opacity: clamp(1 - t * 1.05, 0, 1).toFixed(2) });
          var a = me.a(q[1]); p.pose(a); at(who, 96 + 100 * q[1], 183 - 0.1 * a, 1.2);
        }, marks: function (q) { var x = 96 + 100 * q[1]; return [ring(x + 1, 73, 20), num(1, x + 36, 60), num(2, x, 206), num(3, 312, 50)]; } };
    },
    valueText: function (q, i) { return i === 0 ? this.evText(this.ev(q[0])) : null; },
    judge: function (q) { if (this.ev(q[0]) > -3) return [0, 'Dial at ' + this.evText(this.ev(q[0])) + '. The coat still shows: go to -1 or lower.']; if (this.a(q[1]) < 15) return [0, 'The legs are one block. Wait until they open.']; return [1, 'Kept. A shape you can read without a face.']; },
    why: ['The head is clear of everything, with bright sky around it.', 'Legs and arms are apart, so the shape says: walking.', 'The dial at -1 or lower keeps colour in the sky and turns the person into a dark shape.']
  };

  S.colour = {
    name: 'Colour contrast', alt: 'A blue wall. Different people pass, and a red bin stands at the edge of the frame.',
    task: 'One wall, one accent. Pick who walks by, and get the red bin out of the frame.',
    controls: [{ label: 'Who walks by', a: 'First', b: 'Fourth', start: 0, n: 3 }, { label: 'Turn a little left', a: 'Bin in', b: 'Bin out', start: 0, n: 30 }], best: [2 / 3, 1],
    who: function (t) { return Math.round(t * 3); },
    build: function () {
      var me = this, set4 = [fig('walk', '#3C78A8'), fig('hood', '#4E7F46'), fig('hood', P.ochre), fig('walk', '#6F7F8A')];
      set4[1].appendChild(path('M-17 -20 L18 -20 L17 -30 L-16 -30 Z', '#E3C33B')); set4[1].appendChild(path('M-13 -48 L13 -48 L12 -58 L-12 -58 Z', '#C4412F'));
      var bin = v('g', null, [path('M300 160 H336 L332 214 H304 Z', '#C4412F'), rect(296, 152, 44, 10, '#8E2B1E')]);
      return { els: [rect(0, 0, 360, 240, P.blue), rect(0, 0, 360, 26, '#EDE7DA'), rect(0, 206, 360, 34, '#D8CFBE'), rect(52, 72, 54, 134, '#245682'), rect(60, 82, 38, 52, '#1D486E'), rect(60, 142, 38, 56, '#1D486E')].concat(set4, [bin]),
        draw: function (q) { var n = me.who(q[0]); set4.forEach(function (f, i) { set(f, { opacity: i === n ? 1 : 0 }); at(f, 196 + 14 * q[1], 220, 1.25); }); set(bin, { transform: 'translate(' + (q[1] * 74).toFixed(1) + ' 0)' }); },
        marks: function (q) { return [ring(210, 154, 64), num(1, 284, 112), num(2, 30, 120), num(3, 340, 186)]; } };
    },
    valueText: function (q, i) { return i === 0 ? ['Blue coat', 'Stripes', 'Orange robe', 'Grey coat'][this.who(q[0])] : (q[1] > 0.87 ? 'Bin out' : 'Bin in'); },
    judge: function (q) {
      var n = this.who(q[0]);
      if (n === 0) return [0, 'Blue on blue: the coat melts into the wall.'];
      if (n === 1) return [0, 'Red, yellow, green and blue all shout. The eye has nowhere to rest.'];
      if (n === 3) return [0, 'Grey on blue is calm, but nothing calls you.'];
      if (q[1] < 0.87) return [0, 'Good robe, but the red bin at the edge pulls the eye away.'];
      return [1, 'Kept. One wall colour, one accent.'];
    },
    why: ['Orange and blue sit opposite each other on the colour wheel, so each looks stronger.', 'The wall is one large quiet colour.', 'The edge is clean. A bright thing at the edge always wins.']
  };

  S.space = {
    name: 'Negative space', alt: 'A gull walks along a very large empty beach.',
    task: 'Make the empty beach the subject. Step back, then aim so the gull has room to walk into.',
    controls: [{ label: 'Step back', a: 'Close', b: 'Far', start: 0, n: 40 }, { label: 'Aim', a: 'Left', b: 'Right', start: 0.45, n: 40 }], best: [0.9, 0.75],
    // The gull's height and place in the picture. Both jump across each limit, so no step looks right and says no.
    hh: function (t) { var n = t * 40; return n < 28.5 ? 200 * Math.pow(0.34, n / 28) : 52 - 12 * (n - 29) / 11; },
    x: function (t) { var n = t * 40; return n < 13.5 ? 330 - 98 * n / 13 : n < 21.5 ? 194 - 30 * (n - 14) / 7 : n < 34.5 ? 104 - 50 * (n - 22) / 12 : 14 - 2 * (n - 35); },
    foot: function (t) { return 246 - 36 * t; },
    gull: function () {
      return v('g', null, [
        path('M-18 -2 L26 -2 L58 6 Q84 6 104 14 Q78 19 46 13 Z', '#86704A'),
        path('M-8 -36 L-12 -18 L-17 -1 L-7 -1 M10 -36 L16 -19 L14 -1 L25 -1', 'none', { stroke: '#C2571F', 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
        path('M44 -92 L62 -87 Q65 -82 60 -79 L42 -79 Z', '#C2571F'),
        path('M-70 -45 Q-44 -60 -14 -68 Q10 -72 18 -86 Q24 -100 35 -99 Q48 -97 47 -84 Q45 -74 40 -66 Q38 -44 22 -35 Q4 -27 -20 -33 L-68 -37 Z', '#FFFDF6'),
        path('M14 -66 Q26 -56 14 -47 Q-10 -38 -46 -45 L-60 -50 Q-20 -72 14 -66 Z', '#7C8286'),
        path('M-34 -57 L-80 -47 Q-58 -40 -32 -43 Q-40 -50 -34 -57 Z', '#151210'), circ(37, -88, 2.4, '#151210')]);
    },
    build: function () {
      var me = this, sea = rect(0, 0, 360, 4, '#1F5B9E'), sand = rect(0, 0, 360, 260, '#B9975C'), gull = me.gull();
      return { els: [rect(0, 0, 360, 240, '#EFDDB2'), sea, sand, gull], draw: function (q) {
          var hh = me.hh(q[0]), y = me.foot(q[0]), far = y - hh * 1.2; // the eye stays low, so the sea line rises out of the picture when you are close
          set(sea, { y: (far - 3.5).toFixed(1) }); set(sand, { y: far.toFixed(1) }); at(gull, me.x(q[1]), y, hh / 100);
        }, marks: function (q) {
          var hh = me.hh(q[0]), y = me.foot(q[0]), x = me.x(q[1]);
          return [line('M' + (x + hh * 0.6 + 12).toFixed(0) + ' ' + (y - hh * 0.5).toFixed(0) + ' H334 m-10 -8 l10 8 l-10 8', '4 4'), num(1, 220, 66), num(2, x + hh * 0.1, y - hh - 16), num(3, 250, y - hh * 0.5)];
        } };
    },
    judge: function (q) {
      var x = this.x(q[1]);
      if (this.hh(q[0]) > 60) return [0, 'The gull is still too big: this is a portrait of a bird. Step back.'];
      if (x < 30) return [0, 'Too close to the edge: the picture cuts its tail. Aim left.'];
      if (x > 130) return [0, x > 210 ? 'It is walking out of the picture. Leave the empty part in front of it. Aim right.' : 'Nearly. Give it more room in front. Aim right.'];
      return [1, 'Kept. The empty beach does the talking.'];
    },
    why: ['The empty part is the biggest shape. It gives calm, distance or loneliness.', 'The gull is small but alone, so you find it at once.', 'There is more room in front than behind, so it has somewhere to go.']
  };

  S.reflection = {
    name: 'Reflection', alt: 'A puddle on a square with a person and a tower standing behind it.',
    task: 'The puddle only shows shoes. Crouch until it holds the whole person.',
    controls: [{ label: 'Lower the camera', a: 'Standing', b: 'At the water', start: 0, n: 40 }], best: [0.92],
    build: function (id) {
      var el = v('ellipse', { cx: 180, cy: 188, rx: 40, ry: 8 }), clip = v('clipPath', { id: id }, [el]), rim = v('ellipse', { fill: 'none', stroke: '#6E6250', 'stroke-width': 3 });
      function world(k) { return [rect(0, 0, 360, 132, k ? '#A9BBC2' : P.sky), path('M56 132 V40 H92 V132 Z M50 40 H98 V32 H50 Z M64 32 V14 H84 V32 Z M70 14 L74 4 L78 14 Z', k ? '#7F6146' : '#9C7754'), rect(112, 92, 248, 40, k ? '#A68A62' : '#C9AC7C'), at(fig('brolly', k ? '#2B2622' : P.dark), 214, 132, 0.84)]; }
      return { els: [v('defs', null, [clip])].concat(world(0), [rect(0, 131, 360, 109, '#A79878'), v('g', { 'clip-path': 'url(#' + id + ')' }, [v('g', { transform: 'translate(0 264) scale(1 -1)' }, world(1)), rect(0, 132, 360, 108, '#22303A', { opacity: 0.16 })]), rim]),
        draw: function (q) { var t = q[0], a = { cx: lerp(206, 190, t).toFixed(1), cy: lerp(160, 184, t).toFixed(1), rx: lerp(34, 176, t).toFixed(1), ry: lerp(9, 54, t).toFixed(1) }; set(el, a); set(rim, a); },
        marks: function (q) { return [line('M8 132 H352', '4 4'), num(1, 300, 132), num(2, 250, 88), num(3, 252, 190)]; } };
    },
    judge: function (q) { return q[0] < 0.4 ? [0, 'Only shoes and paving in the water. Bend your knees.'] : q[0] < 0.8 ? [0, 'Half a person. Lower still: hold the camera just above the water.'] : [1, 'Kept. Two worlds, one frame.']; },
    why: ['The line between the two worlds is level.', 'The real person is whole.', 'The person in the water is whole too. Turn the photo upside down and it still works.']
  };

  S.gesture = {
    name: 'Gesture', alt: 'A person pours tea from a pot into a glass on a table, lifting the pot high.',
    task: 'Watch the hand, not the face. Press when the pour is at its highest.',
    controls: [{ label: 'The pour', a: 'Start', b: 'End', start: 0, n: 80, play: 4500 }], best: [0.6],
    up: function (t) { return t < 0.25 ? 0 : t < 0.55 ? (t - 0.25) / 0.3 : t < 0.68 ? 1 : t < 0.9 ? 1 - (t - 0.68) / 0.22 : 0; },
    build: function () {
      var me = this, arm = path('', 'none', { stroke: '#6B2F24', 'stroke-width': 17, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), hand = circ(0, 0, 7, '#8C5F45'), stream = rect(236, 0, 2.4, 10, '#F0C878');
      var pot = v('g', null, [path('M-17 14 Q-20 -6 0 -9 Q20 -6 17 14 Z M-6 -9 L0 -20 L6 -9 Z M14 0 L34 8 L32 13 L15 9 Z', '#C9C3B6'), path('M-15 -4 Q-34 -2 -20 12', 'none', { stroke: '#C9C3B6', 'stroke-width': 4 })]);
      return { els: [rect(0, 0, 360, 240, '#2A231E'), rect(196, 0, 90, 192, '#372E27'), path('M52 240 Q46 128 92 116 Q138 120 140 240 Z', '#7F382B'), path('M84 100 H104 V122 H84 Z', '#8C5F45'), circ(97, 84, 21, '#8C5F45'), path('M75 78 Q76 56 97 56 Q118 58 118 76 Z', '#E4DAC6'), arm, stream, pot, hand, rect(0, 204, 360, 36, '#4B3A2C'), path('M228 176 H246 L243 204 H231 Z', '#E9E1D0', { opacity: 0.75 }), path('M230 190 H244 L242.6 204 H231.4 Z', '#D9862F')],
        draw: function (q) {
          var u = me.up(q[0]), e = u * u * (3 - 2 * u), px = 203, py = lerp(150, 40, e), hx = px - 22, hy = py + 3, sx = 112, sy = 134, ex = lerp(146, 158, e), ey = lerp(172, 104, e);
          set(arm, { d: 'M' + sx + ' ' + sy + ' L' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ' L' + hx + ' ' + hy.toFixed(1) }); set(hand, { cx: hx, cy: hy.toFixed(1) });
          set(pot, { transform: 'translate(' + px + ' ' + py.toFixed(1) + ') rotate(' + (e * 6).toFixed(1) + ')' }); var top = py + 14, on = q[0] > 0.22 && q[0] < 0.92; set(stream, { y: top.toFixed(1), height: Math.max(0, 192 - top).toFixed(1), opacity: on ? 1 : 0 });
        }, marks: function (q) { return [line('M262 60 V196 M254 70 L262 58 L270 70'), num(1, 176, 24), num(2, 290, 122), num(3, 54, 84)]; } };
    },
    judge: function (q) { var t = q[0], u = this.up(t); return u > 0.93 ? [1, 'Kept. The arm is at the top: the whole story in one line.'] : t < 0.5 ? [0, u === 0 ? 'Nothing is happening yet. A hand at rest says little.' : 'A little early. The arm is still going up.'] : [0, 'Late. The hand is on its way down.']; },
    why: ['The hand is at its peak, the still point between up and down.', 'The long stream shows how high: it draws the action.', 'You can read what is happening without the face.']
  };

  S.moment = {
    name: 'The decisive moment', alt: 'A dark wall with a round pool of light. A cyclist and a bird are coming from opposite sides.',
    task: 'A cyclist from the left, a bird from the right, a circle of light. Press when all three agree.',
    controls: [{ label: 'Time', a: 'Now', b: 'Four seconds on', start: 0, n: 100, play: 4200 }], best: [0.63],
    x: function (t) { return -46 + 448 * t; },
    build: function () {
      var me = this, bike = fig('bike', P.night), bird = fig('bird', '#D9CDB4'), man = at(fig('stand', '#171411'), 44, 214, 0.92);
      return { els: [rect(0, 0, 360, 240, '#4B4138'), rect(0, 208, 360, 32, '#2B2520'), path('M0 40 H360 M0 84 H360 M0 128 H360 M0 172 H360', 'none', { stroke: '#433A32', 'stroke-width': 2 }), circ(236, 142, 74, '#EBD7A8'), rect(162, 208, 148, 14, '#C9B27F'), man, bike, bird],
        draw: function (q) { at(bike, me.x(q[0]), 210, 1.12); at(bird, lerp(420, 60, q[0] / 0.8), lerp(24, 74, q[0]), 1.15, true); },
        marks: function (q) { return [ring(236, 142, 78), line('M50 118 L112 72 L204 104', '4 4'), num(1, 306, 84), num(2, 112, 34), num(3, 80, 176)]; } };
    },
    judge: function (q) { var x = this.x(q[0]); return x < 218 ? [0, x > 196 ? 'A hair early. You saw it, but the wheel still cuts the circle.' : 'Too early. The parts have not met.'] : x > 254 ? [0, x < 276 ? 'A hair late. Press just before you see it, not when you see it.' : 'Too late. The cyclist has left the circle.'] : [1, 'Kept. Everything meets once, then it is gone.']; },
    why: ['The cyclist is whole inside the circle.', 'The bird fills the empty corner at the same instant.', 'The standing man was there all along. He gives the scale and the waiting.']
  };

  S.layers = {
    name: 'Layers', alt: 'Three people at three distances in a street, hiding each other.',
    task: 'Three people, three distances, one mess. Step sideways until none hides another.',
    controls: [{ label: 'Step sideways', a: 'Left', b: 'Right', start: 0.27, n: 60 }], best: [0.62],
    k: function (t) { return -1 + 2 * t; }, n: function (k) { return 112 - 196 * k; }, m: function (k) { return 196 - 70 * k; }, f: function (k) { return 232 - 16 * k; },
    build: function () {
      var me = this, near = fig('stand', '#17130F'), mid = fig('hood', P.red), far = fig('walk', '#6B5B48'), bg = v('g', null, [rect(-60, 0, 170, 168, '#C2A272'), rect(110, 0, 34, 168, '#D8BE8E'), rect(262, 0, 180, 168, '#A98A5E'), rect(144, 0, 118, 168, '#EAD9B2'), path('M144 40 H262 V60 H144 Z', '#C98B4B'), rect(20, 92, 40, 76, '#7E6440'), rect(300, 84, 44, 84, '#735936')]);
      return { els: [rect(0, 0, 360, 240, '#D9C49A'), bg, far, mid, near], draw: function (q) { var k = me.k(q[0]); set(bg, { transform: 'translate(' + (-10 * k).toFixed(1) + ' 0)' }); at(near, me.n(k), 262, 1.95); at(mid, me.m(k), 206, 1.08); at(far, me.f(k), 178, 0.56); },
        marks: function (q) { var k = me.k(q[0]), n = me.n(k), m = me.m(k), f = me.f(k); return [line('M' + n + ' 84 L' + m + ' 118 L' + f + ' 128', '4 4'), num(1, n, 170), num(2, m, 164), num(3, f + 24, 150)]; } };
    },
    judge: function (q) {
      var k = this.k(q[0]), n = this.n(k), m = this.m(k), f = this.f(k);
      if (n < 26) return [0, 'You lost the near person at the edge. Half a step back.'];
      if (n > 330) return [0, 'The near person has gone, and depth went with them.'];
      if (Math.abs(n - m) < 54) return [0, 'The near person hides the middle one.'];
      if (n > m && n - f < 48) return [0, 'The near person hides the far one.'];
      if (f - m < 34) return [0, 'The middle person covers the far one.'];
      return [1, 'Kept. Three people, three distances, three clear shapes.'];
    },
    why: ['Near: large and dark, it opens the picture.', 'Middle: the colour, the first thing you look at.', 'Far: small and alone in its own gap. Air between shapes keeps depth readable.']
  };

  S.juxtaposition = {
    name: 'Juxtaposition', alt: 'A wall with painted white wings. A tired man with shopping bags walks past.',
    task: 'The wings are on the wall. The tired man is walking. Wait until they belong to each other.',
    controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.05, n: 80, play: 5200 }], best: [0.55],
    x: function (t) { return -30 + 400 * t; },
    build: function () {
      var me = this, wing = 'M0 0 Q18 -40 62 -46 Q98 -48 108 -28 Q98 -30 92 -26 Q104 -18 100 -6 Q90 -12 82 -8 Q90 2 84 12 Q74 4 66 8 Q72 18 64 26 Q56 16 48 18 Q50 28 42 32 Q20 30 0 16 Z', man = fig('bags', P.dark);
      var ln = 'M14 0 Q40 -28 88 -30 M14 8 Q44 -10 82 -10 M14 14 Q40 4 64 6';
      function w(sx) { return v('g', { transform: 'translate(' + (190 + sx * 12) + ' 122) scale(' + sx + ' 1)' }, [path(wing, '#F1EBDD'), path(ln, 'none', { stroke: '#BFC7BE', 'stroke-width': 3, 'stroke-linecap': 'round' })]); }
      return { els: [rect(0, 0, 360, 240, '#7E9A92'), rect(0, 208, 360, 32, '#B7AC98'), rect(0, 204, 360, 5, '#5F776F'), w(1), w(-1), man], draw: function (q) { at(man, me.x(q[0]), 226, 1.32); },
        marks: function (q) { return [line('M84 84 Q190 40 296 84', '4 4'), num(1, 84, 112), num(2, 190, 168), num(3, 190, 58)]; } };
    },
    judge: function (q) { var x = this.x(q[0]); return x < 176 ? [0, x > 150 ? 'So close. One wing only: he looks as if he drags it.' : 'A man and a mural. Two photos, not one.'] : x > 204 ? [0, 'Past it. The wings are on their own again.'] : [1, 'Kept. Now it is a story: an angel doing the shopping.']; },
    why: ['One thing says: free, light, magic.', 'The other says: tired, heavy, Tuesday.', 'They touch in one frame, and the viewer makes the joke. Never explain it.']
  };

  S.geometry = {
    name: 'Geometry', alt: 'A round window, a diagonal staircase and a cat. A person climbs the stairs.',
    task: 'A circle, a diagonal, a cat. Something is missing on the right. Wait for the person to finish the shape.',
    controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.04, n: 60, play: 5000 }], best: [0.74],
    pos: function (t) { var i = t * 9; return [44 + 32 * i, 224 - 17 * i]; },
    build: function () {
      var me = this, d = 'M20 240 V224', i; for (i = 0; i < 11; i++) d += ' H' + (60 + 32 * i) + ' V' + (207 - 17 * i); d += ' V240 Z';
      var who = fig('walk', P.dark);
      return { els: [rect(0, 0, 360, 240, '#E4D6B6'), path('M0 0 H360 L0 176 Z', '#EFE5CC'), circ(78, 70, 40, '#33404A'), circ(78, 70, 40, 'none', { stroke: '#B9A683', 'stroke-width': 7 }), path('M78 32 V108 M40 70 H116', 'none', { stroke: '#B9A683', 'stroke-width': 4 }), path(d, '#8F5C3E'), at(fig('cat', P.dark), 226, 240, 1.15), rect(0, 238, 360, 2, '#5F3C28'), who],
        draw: function (q) { var p = me.pos(q[0]); at(who, p[0], p[1] + 0.5, 0.74); },
        marks: function (q) { var p = me.pos(q[0]); return [line('M78 70 L' + p[0] + ' ' + (p[1] - 40) + ' L226 214 Z'), num(1, 78, 70), num(2, p[0] + 26, p[1] - 52), num(3, 256, 216)]; } };
    },
    judge: function (q) { var t = q[0]; return t < 0.62 ? [0, t < 0.35 ? 'Everything heavy is on the left. The right side is asleep.' : 'Getting there. The person is still under the circle, not answering it.'] : t > 0.86 ? [0, 'The head is about to leave through the top corner.'] : [1, 'Kept. Circle, person, cat: a triangle the eye can walk around.']; },
    why: ['The circle is the heavy shape on the left.', 'The person balances it on the right, high on the diagonal.', 'The cat closes the triangle. Three points keep the eye inside the frame.']
  };

  /* ================= stage: one svg that can draw any scene ================= */
  function stage(sc, cls) {
    var cur = sc.best, id = 'wms' + (++uid), b = sc.build(id), over = v('g', { class: 'w-ms-over' });
    var svg = v('svg', { viewBox: '0 0 360 240', class: 'w-ms-svg ' + (cls || ''), role: 'img', 'aria-label': 'Drawing: ' + sc.alt }, b.els.concat([over]));
    return { svg: svg, draw: function (q) { cur = q; b.draw(q); }, marks: function (on) { over.textContent = ''; if (on) b.marks(cur).forEach(function (m) { over.appendChild(m); }); svg.classList.toggle('is-marked', !!on); } };
  }
  M.stage = stage;
  /* the camera's bright frame lines: corner ticks and the focus square, shared with the stories and the Journal */
  function finder() {
    var d = 'M22 28 V14 H36 M324 14 H338 V28 M338 212 V226 H324 M36 226 H22 V212 M173 113 H187 V127 H173 Z';
    return v('g', { class: 'w-ms-finder' }, [path(d, 'none', { stroke: '#000', 'stroke-opacity': 0.4, 'stroke-width': 4 }), path(d, 'none', { stroke: '#F3EFE6', 'stroke-opacity': 0.9, 'stroke-width': 1.7 })]);
  }
  function snap(svg) { /* a still copy for the contact sheet, with its own ids */
    var c = svg.cloneNode(true), n = '-c' + (++uid);
    c.querySelectorAll('[id]').forEach(function (e) { e.id += n; }); c.querySelectorAll('[clip-path]').forEach(function (e) { e.setAttribute('clip-path', e.getAttribute('clip-path').replace(')', n + ')')); });
    c.querySelectorAll('.w-ms-over, .w-ms-finder').forEach(function (o) { o.remove(); }); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('class', 'w-ms-svg'); return c;
  }

  /* ================= shared blocks: the real picture, and the exercise outside ================= */
  function looks(list) {
    if (!list || !list.length) return null;
    return h('details', { class: 'qa w-ms-fold' }, [h('summary', { text: list.length > 1 ? 'The real pictures' : 'The real picture' }), // the same fold, in the same place, as in masters.js
      h('ul', { class: 'w-ms-links' }, list.map(function (l) {
        return h('li', null, [h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, [h('b', { text: l.by }), h('span', { text: l.title + (l.year ? ', ' + l.year : '') }), h('small', { text: l.where + '. Opens on the web, needs a connection.' })]), l.note ? h('p', { class: 'w-ms-note', text: l.note }) : null]);
      }))]);
  }
  var MANNERS = 'In Morocco: ask before any close photo of a person, never children, a no is final, no police, military sites or palaces, camera down at prayer.';
  function field(f, id, off) {
    if (!f) return null;
    var places = Object.keys(f), cur = store('place'); if (places.indexOf(cur) < 0) cur = places[0];
    var seg = h('div', { class: 'w-ms-seg', role: 'group', 'aria-label': 'Where are you?' }), body = h('div', { class: 'w-ms-field' }), btns = {};
    var v2 = document.documentElement.getAttribute('data-look') === 'v2';
    function show(p) {
      cur = p; store('place', p); places.forEach(function (x) { btns[x].setAttribute('aria-pressed', x === p ? 'true' : 'false'); });
      var d = f[p], key = 'field.' + id + '.' + p, got = store(key) === '1';
      var t = h('button', { type: 'button', class: 'w-ms-got', 'aria-pressed': got ? 'true' : 'false' }, [h('span', { class: 'w-ms-box', 'aria-hidden': 'true' }), h('span', { text: 'Got it: ' + d.pass })]);
      t.addEventListener('click', function () { got = !got; store(key, got ? '1' : '0'); t.setAttribute('aria-pressed', got ? 'true' : 'false'); });
      body.textContent = ''; fill(body, null, [h('p', { class: 'w-ms-where', text: d.where }), h('p', { text: d.text })].concat(p === 'Morocco' && !v2 ? [h('p', { class: 'w-ms-manners', text: MANNERS })] : [], t));
    }
    places.forEach(function (p) { var b = btns[p] = h('button', { type: 'button', text: p }); b.addEventListener('click', function () { show(p); }); seg.appendChild(b); });
    show(cur);
    // New look: the scene is open and Now outside is a fold; how to treat people is never folded away, whichever town is chosen.
    if (v2) return fill(document.createDocumentFragment(), null, [f.Morocco && h('p', { class: 'w-ms-manners', text: MANNERS }), h('details', { class: 'qa w-ms-fold w-ms-out' }, [h('summary', { text: 'Now outside' }), seg, body])]);
    return h('section', { class: 'w-ms-out' }, [h('h3', { class: 'w-ms-h', text: 'Now outside' }), seg, body]);
  }
  M.looks = looks; M.field = field;

  /* ================= mastersSeeing ================= */
  W.mastersSeeing = { mount: function (el, o) {
    o = o || {}; var sc = S[o.scene]; if (!sc) throw new Error('masters: no scene ' + o.scene);
    var q = sc.controls.map(function (c) { return c.start; }), st = stage(sc), kept = false, shots = 0, keeps = 0, raf = 0, timer = 0, dead = false;
    st.svg.insertBefore(finder(), st.svg.querySelector('.w-ms-over'));
    var tally = h('p', { class: 'w-ms-tally' }, [h('span', { text: 'Taken ' }), h('b', { text: '0' }), h('span', { text: 'Kept ' }), h('b', { text: '0' })]);
    var frame = h('div', { class: 'w-ms-frame' }, [st.svg]), say = h('p', { class: 'w-ms-say', role: 'status', 'aria-live': 'polite', text: '' });
    var press = h('button', { type: 'button', class: 'w-ms-press', text: 'Take the photo' }), sheet = h('ol', { class: 'w-ms-sheet', 'aria-label': 'Your contact sheet' }), why = h('div', { class: 'w-ms-why' }); why.hidden = true; sheet.hidden = true;
    var inputs = sc.controls.map(function (c, i) {
      var id = 'wmsr' + (++uid), inp = h('input', { type: 'range', id: id, min: 0, max: c.n, step: 1, value: Math.round(c.start * c.n) }), out = h('span', { class: 'w-ms-val' });
      function txt() { var t = sc.valueText && sc.valueText(q, i); out.textContent = t || ''; inp.setAttribute('aria-valuetext', t || Math.round(q[i] * 100) + ' per cent, from ' + c.a + ' to ' + c.b); }
      inp.addEventListener('input', function () { stop(); q[i] = +inp.value / c.n; clean(); st.draw(q); txt(); });
      var row = h('div', { class: 'w-ms-range' }, [h('div', { class: 'w-ms-rh' }, [h('label', { for: id, text: c.label }), out]), inp, h('div', { class: 'w-ms-ends', 'aria-hidden': 'true' }, [h('span', { text: c.a }), h('span', { text: c.b })])]);
      var api = { row: row, inp: inp, txt: txt, c: c };
      if (c.play && !mq.matches) {
        var pb = h('button', { type: 'button', class: 'w-ms-play', text: 'Let it run' });
        pb.addEventListener('click', function () { if (raf) { stop(); return; } run(i, api, pb); });
        api.pb = pb; row.appendChild(pb);
      }
      return api;
    });
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; inputs.forEach(function (a) { if (a.pb) a.pb.textContent = 'Let it run'; }); }
    function run(i, api, pb) {
      stop(); clean(); say.textContent = ''; var t0 = 0, from = q[i] > 0.9 ? 0 : q[i]; pb.textContent = 'Stop';
      function step(t) { if (dead) return; if (!t0) t0 = t; var x = from + (t - t0) / api.c.play; q[i] = clamp(x, 0, 1); api.inp.value = q[i] * api.c.n; st.draw(q); if (x < 1) raf = requestAnimationFrame(step); else { stop(); api.txt(); say.textContent = 'It is over. Let it run again and press earlier.'; } }
      raf = requestAnimationFrame(step);
    }
    function clean() { st.marks(false); }
    press.addEventListener('click', function () {
      stop(); inputs.forEach(function (a) { a.txt(); }); var r = sc.judge(q); shots++; if (r[0]) keeps++; tally.children[1].textContent = shots; tally.children[3].textContent = keeps;
      frame.classList.add('is-shut'); clearTimeout(timer); timer = setTimeout(function () { frame.classList.remove('is-shut'); }, 90);
      sheet.hidden = false; var li = h('li', { class: r[0] ? 'ok' : 'no' }, [snap(st.svg), h('span', { text: r[0] ? 'Keep' : 'No' })]); sheet.appendChild(li); while (sheet.children.length > 4) sheet.removeChild(sheet.firstChild);
      say.textContent = r[1]; say.className = 'w-ms-say ' + (r[0] ? 'ok' : 'no');
      if (r[0]) { st.marks(true); why.hidden = false; if (!kept) { kept = true; press.textContent = 'Take another'; if (typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } } }
    });
    fill(why, null, [h('h3', { class: 'w-ms-h', text: 'Why it works' }), h('ol', { class: 'w-ms-whyl' }, sc.why.map(function (t) { return h('li', { text: t }); }))]);
    var root = h('div', { class: 'w-ms' }, [h('p', { class: 'w-ms-task', text: o.task || sc.task }), frame, tally].concat(inputs.map(function (a) { return a.row; }), [press, say, sheet, why, field(o.field, o.id || o.scene), looks(o.look)]));
    el.appendChild(root); st.draw(q); inputs.forEach(function (a) { a.txt(); });
    return { destroy: function () { dead = true; stop(); clearTimeout(timer); if (root.parentNode) root.parentNode.removeChild(root); } };
  } };

  /* ================= mastersName: say the word ================= */
  W.mastersName = { mount: function (el, o) {
    o = o || {}; var ids = (o.scenes || Object.keys(S)).slice(), pass = o.pass || Math.ceil(ids.length * 0.75), i = 0, right = 0, first = true, timer = 0;
    function mixUp(a) { for (var n = a.length - 1; n > 0; n--) { var k = Math.floor(Math.random() * (n + 1)), t = a[n]; a[n] = a[k]; a[k] = t; } return a; }
    var root = h('div', { class: 'w-ms' }); el.appendChild(root);
    function round() {
      root.textContent = ''; first = true; var sc = S[ids[i]], st = stage(sc); st.draw(sc.best); st.svg.setAttribute('aria-label', 'Drawing: ' + sc.alt);
      var opts = mixUp([ids[i]].concat(mixUp(ids.filter(function (x) { return x !== ids[i]; })).slice(0, 3))), say = h('p', { class: 'w-ms-say', role: 'status', 'aria-live': 'polite' });
      var next = h('button', { type: 'button', class: 'w-ms-press', text: i + 1 < ids.length ? 'Next frame' : 'See your score' }); next.hidden = true; next.addEventListener('click', function () { i++; if (i < ids.length) round(); else end(); });
      var grid = h('div', { class: 'w-ms-opts', role: 'group', 'aria-label': 'Which idea is it?' }, opts.map(function (x) {
        var b = h('button', { type: 'button', text: S[x].name });
        b.addEventListener('click', function () {
          if (x === ids[i]) { if (first) right++; b.className = 'ok'; say.className = 'w-ms-say ok'; say.textContent = sc.why[0]; st.marks(true); next.hidden = false; grid.querySelectorAll('button').forEach(function (y) { y.disabled = true; }); }
          else { first = false; b.className = 'no'; b.disabled = true; say.className = 'w-ms-say no'; say.textContent = 'Not this one. Look again.'; }
        }); return b; }));
      fill(root, null, [h('p', { class: 'w-ms-task', text: 'Frame ' + (i + 1) + ' of ' + ids.length + '. Which idea makes it work?' }), h('div', { class: 'w-ms-frame' }, [st.svg]), grid, say, next]);
    }
    function end() {
      var ok = right >= pass; root.textContent = '';
      var again = h('button', { type: 'button', class: 'w-ms-press', text: 'Play again' }); again.addEventListener('click', function () { i = 0; right = 0; mixUp(ids); round(); });
      fill(root, null, [h('p', { class: 'w-ms-score', text: right + ' of ' + ids.length }), h('p', { class: 'w-ms-say ' + (ok ? 'ok' : ''), role: 'status', text: ok ? 'You have the words. Now use one per walk: say it, then look for it.' : 'You need ' + pass + ' at the first try. Play once more; the order changes.' }), again]);
      if (ok && typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } }
    }
    mixUp(ids); round();
    return { destroy: function () { clearTimeout(timer); if (root.parentNode) root.parentNode.removeChild(root); } };
  } };

  /* ================= mastersStand: where would you stand? ================= */
  var PLAN = {
    Morocco: { alt: 'Plan of a covered lane that opens on a small square. The sun comes from the lower left. One side of the lane is in shade. People walk along the lane and across the square.',
      task: 'Marrakesh, 16:00. Where do you stand?',
      spots: [['A', 96, 60, 0, 'In the middle of the lane. Everyone walks around you, and you are the thing they look at.'], ['B', 196, 132, 1, 'Yes. In the shade, at the corner, facing the sunny square. People step out of the dark into the light, and a plain wall is behind them.'], ['C', 306, 196, 0, 'In the full sun, looking back into the lane. Flat light on the wall, and everyone comes at you as a dark shape with a hard edge.'], ['D', 316, 56, 0, 'Behind the stalls. You see backs, and three poles in every picture.']],
      art: function () { return [rect(0, 0, 360, 240, '#CDB48C'), rect(0, 40, 222, 40, '#5A5046'), rect(180, 40, 42, 122, '#5A5046'), rect(222, 40, 138, 200, P.sun), path('M222 40 V240 H236 L292 40 Z', '#8E7E66', { opacity: 0.0 }), rect(340, 40, 20, 200, '#CDB48C'), rect(296, 40, 44, 34, '#7E9A92'), rect(296, 84, 44, 22, '#7E9A92'), path('M20 60 H70 M58 52 L70 60 L58 68 M208 96 V120 M200 110 L208 122 L216 110 M236 150 H292 M280 142 L292 150 L280 158', 'none', { stroke: '#FFFDFA', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), circ(248, 222, 9, '#D9862F'), path('M262 208 L282 188 M272 188 H282 V198', 'none', { stroke: '#D9862F', 'stroke-width': 3, 'stroke-linecap': 'round' })]; } },
    London: { alt: 'Plan of a London crossing with a bus stop. Low winter sun comes along the street from the left. A plain hoarding stands on the far side.',
      task: 'London, a December afternoon. The sun is low, along the street. Where do you stand?',
      spots: [['A', 62, 178, 0, 'With your back to the sun. Faces are lit but flat, and your own long shadow lies in every frame.'], ['B', 180, 120, 0, 'On the crossing. You have ten seconds, and you are watching the traffic, not the people.'], ['C', 180, 196, 1, 'Yes. On the pavement opposite the plain hoarding. The sun comes from the side, people cross in front of it, and the bus stop brings a new cast every few minutes.'], ['D', 312, 72, 0, 'Under the shop awning, among the signs. Every head has a letter growing out of it.']],
      art: function () { return [rect(0, 0, 360, 240, '#A79E90'), rect(0, 0, 360, 52, '#7B6A5A'), rect(0, 188, 360, 52, '#BDB4A5'), rect(0, 52, 360, 34, '#BDB4A5'), rect(0, 86, 360, 72, '#5B5A5C'), rect(0, 158, 360, 60, '#BDB4A5'), rect(0, 218, 360, 22, '#7B6A5A'), rect(100, 40, 150, 12, '#EFE5CC'), rect(262, 40, 98, 12, '#A63A2A'), v('g', null, [152, 166, 180, 194, 208].map(function (x) { return rect(x - 4, 86, 8, 72, '#EDE7DA'); })), rect(212, 164, 52, 10, '#A63A2A'), path('M0 122 H140 M220 122 H360', 'none', { stroke: '#EDE7DA', 'stroke-width': 2, 'stroke-dasharray': '10 8' }), path('M106 70 H150 M138 62 L150 70 L138 78 M252 70 H208 M220 62 L208 70 L220 78', 'none', { stroke: '#332D27', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), circ(16, 122, 9, '#D9862F'), path('M32 122 H62 M52 114 L62 122 L52 130', 'none', { stroke: '#D9862F', 'stroke-width': 3, 'stroke-linecap': 'round' })]; } }
  };
  W.mastersStand = { mount: function (el, o) {
    o = o || {}; var won = {}, root = h('div', { class: 'w-ms' }), seg = h('div', { class: 'w-ms-seg', role: 'group', 'aria-label': 'Which plan?' }), body = h('div'), btns = {};
    function show(p) {
      Object.keys(PLAN).forEach(function (x) { btns[x].setAttribute('aria-pressed', x === p ? 'true' : 'false'); });
      var d = PLAN[p], say = h('p', { class: 'w-ms-say', role: 'status', 'aria-live': 'polite' });
      var svg = v('svg', { viewBox: '0 0 360 240', class: 'w-ms-svg', role: 'img', 'aria-label': 'Plan: ' + d.alt }, d.art().concat(d.spots.map(function (s) { return v('g', { class: 'w-ms-spot', 'data-s': s[0] }, [circ(s[1], s[2], 14, '#FFFDFA', { stroke: '#1E1B18', 'stroke-width': 2 }), v('text', { x: s[1], y: s[2] + 6, 'text-anchor': 'middle', class: 'w-ms-n big', text: s[0] })]); })));
      var row = h('div', { class: 'w-ms-four', role: 'group', 'aria-label': 'Stand at' }, d.spots.map(function (s) {
        var b = h('button', { type: 'button', text: s[0] });
        b.addEventListener('click', function () {
          row.querySelectorAll('button').forEach(function (x) { x.className = ''; }); b.className = s[3] ? 'ok' : 'no'; say.className = 'w-ms-say ' + (s[3] ? 'ok' : 'no'); say.textContent = s[4];
          svg.querySelectorAll('.w-ms-spot').forEach(function (g) { g.classList.toggle('is-on', g.getAttribute('data-s') === s[0]); });
          if (s[3]) { won[p] = 1; if (Object.keys(PLAN).every(function (x) { return won[x]; }) && typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } }
        }); return b; }));
      body.textContent = ''; fill(body, null, [h('p', { class: 'w-ms-task', text: d.task }), h('div', { class: 'w-ms-frame' }, [svg]), h('p', { class: 'w-ms-note', text: 'Orange: where the sun comes from. Arrows: how people walk. Dark: shade.' }), row, say]);
    }
    Object.keys(PLAN).forEach(function (p) { var b = btns[p] = h('button', { type: 'button', text: p }); b.addEventListener('click', function () { show(p); }); seg.appendChild(b); });
    fill(root, null, [seg, body, field(o.field, o.id || 'stand')]); el.appendChild(root); show('Morocco');
    return { destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); } };
  } };
})();
