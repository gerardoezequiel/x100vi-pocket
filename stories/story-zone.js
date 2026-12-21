/*
 * Story 3: The 3 metre zone.
 * A lane in true perspective: at 3 m the picture is 3.1 m wide (FACTS 10), so 390 px = 3.1 m there and everything else follows
 * from size = 1 / distance. Someone walks from 1 m to 10 m at f/8; the ring turns to f/2; someone else walks back.
 * Facts: FACTS 10 (f/8 at 3 m: 1.6 to 20.7 m, say "18 m or more"; f/2 at 3 m: 2.5 to 3.8 m), 9 (day f/8 M; dark f/2 S), 3 (AEL/AFL),
 * pages/04 (four normal steps are about 3 m; a standing adult just fits). The blur is drawn stronger than real (said at the end).
 */
(function () {
  'use strict';
  var BOX = [-115, -120, 620, 590]; // what a phone can ever show of the scene; layers stay small
  function crop(k, b, inner, cls, parent) { var s = k.svg(b, inner, cls, parent); k.css(s, { position: 'absolute', left: b[0] + 'px', top: b[1] + 'px', width: b[2] + 'px', height: b[3] + 'px', maxWidth: 'none' }); return s; }
  var F = 378, VX = 195, VY = 170, CAM = 1.0; // px per metre at 1 m; vanishing point; camera height in metres (waist level)
  function P(x, h, d) { return [(VX + x * F / d).toFixed(1), (VY + (CAM - h) * F / d).toFixed(1)]; }
  function path(pts) { return 'M' + pts.map(function (p) { return P(p[0], p[1], p[2]).join(' '); }).join('L') + 'Z'; }
  function poly(c, pts) { return '<path class="' + c + '" d="' + path(pts) + '"/>'; }
  function line(c, a, b) { return '<path class="' + c + '" d="M' + P(a[0], a[1], a[2]).join(' ') + 'L' + P(b[0], b[1], b[2]).join(' ') + '"/>'; }

  // people, in centimetres, feet at 0,0
  var BODY = 'M-19 -137C-29 -133 -33 -120 -34 -100L-38 -62C-38 -56 -31 -54 -29 -58L-27 -82L-32 -11C-20 -5 20 -5 32 -11L27 -82L29 -58C31 -54 38 -56 38 -62L34 -100C33 -120 29 -133 19 -137C11 -140 -11 -140 -19 -137Z';
  // a djellaba with the hood down, a knitted cap; no faces drawn
  function person(kind, cls) {
    var s = '<g class="' + cls + '">';
    s += '<path class="ps-p-foot" d="M-15 -9L-4 -9L-4 -1Q-9 2 -15 -1Z"/><path class="ps-p-foot" d="M15 -9L4 -9L4 -1Q9 2 15 -1Z"/>';
    s += '<path class="ps-p-skin" d="M-5 -150L5 -150L6 -134L-6 -134Z"/><path class="ps-p-robe" d="' + BODY + '"/>';
    s += '<path class="ps-p-str" d="M-22 -131L-26 -10M-14 -134L-17 -8M14 -134L17 -8M22 -131L26 -10M-7 -134L-8 -7M7 -134L8 -7"/><path class="ps-p-seam" d="M-29 -118L-27 -82M29 -118L27 -82M-31 -17C-20 -11 20 -11 31 -17M-37 -66L-29 -63M37 -66L29 -63"/>';
    s += '<path class="ps-p-skin" d="M-11 -156Q-13 -156 -12 -151Q-11 -148 -10 -149ZM11 -156Q13 -156 12 -151Q11 -148 10 -149Z"/><ellipse class="ps-p-skin" cx="0" cy="-154" rx="10.5" ry="13"/>';
    if (kind === 'away') s += '<path class="ps-p-hair" d="M-10.5 -156L10.5 -156C10.5 -149 8 -144 5 -143L-5 -143C-8 -144 -10.5 -149 -10.5 -156Z"/><path class="ps-p-hood" d="M-17 -138C-9 -142 9 -142 17 -138C16 -126 8 -112 1 -99C-6 -112 -16 -126 -17 -138Z"/><path class="ps-p-seam" d="M0 -140L1 -99"/>';
    else s += '<path class="ps-p-hair" d="M-10 -153C-9.5 -145 -6 -140 0 -140C6 -140 9.5 -145 10 -153C6 -148 3 -147.5 0 -147.5C-3 -147.5 -6 -148 -10 -153Z"/><path class="ps-p-hood" d="M-17 -138C-12 -142 -8 -141 -6 -138C-3 -133 3 -133 6 -138C8 -141 12 -142 17 -138C13 -130 6 -126 0 -126C-6 -126 -13 -130 -17 -138Z"/><path class="ps-p-seam" d="M0 -126L0 -62"/><path class="ps-p-str" d="M-3 -118L3 -118M-3 -109L3 -109M-3 -100L3 -100M-3 -91L3 -91"/>';
    s += '<path class="ps-p-cap" d="M-11 -157C-11 -166 -6 -171 0 -171C6 -171 11 -166 11 -157Q0 -160 -11 -157Z"/><path class="ps-p-seam" d="M-11 -160.5Q0 -163.5 11 -160.5"/>';
    return s + '</g>';
  }
  function standing(kind, cls, x, d) { var p = P(x, 0, d), s = F / d / 100; return '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + s.toFixed(4) + ')">' + person(kind, cls) + '</g>'; }

  function street() {
    var s = '<rect class="ps-z-sky" x="-170" y="-330" width="730" height="560"/>', i;
    // far end: tower, wall and arch
    s += '<path class="ps-z-far" d="M206 -30L230 -30L230 -46L212 -46L212 -58L224 -58L224 -46L230 -46L230 160L206 160Z"/>';
    s += poly('ps-z-end', [[-1.95, 0, 24], [-1.95, 4.6, 24], [1.95, 4.6, 24], [1.95, 0, 24]]);
    var a = P(-1, 0, 24), b = P(-1, 2, 24), c = P(1, 2, 24), e = P(1, 0, 24);
    s += '<path class="ps-z-sky" d="M' + a + 'L' + b + 'A15.7 15.7 0 0 1 ' + c + 'L' + e + 'Z"/>';
    // ground and paving
    s += poly('ps-z-ground', [[-1.9, 0, 24], [1.9, 0, 24], [1.9, 0, 0.7], [-1.9, 0, 0.7]]);
    [1.3, 1.6, 2, 2.5, 3.2, 4, 5, 6.5, 8.5, 11, 15].forEach(function (d) { s += line('ps-z-pave', [-1.9, 0, d], [1.9, 0, d]); });
    for (i = -2; i <= 2; i++) s += line('ps-z-pave', [i * 0.63, 0, 24], [i * 0.63, 0, 0.8]);
    // left wall, in the light
    s += poly('ps-z-lit', [[-1.9, 0, 24], [-1.9, 5.2, 24], [-1.9, 5.2, 0.9], [-1.9, 0, 0.9]]);
    s += poly('ps-z-dado', [[-1.9, 0, 24], [-1.9, 1, 24], [-1.9, 1, 0.9], [-1.9, 0, 0.9]]);
    s += poly('ps-z-door', [[-1.9, 0, 5.4], [-1.9, 2.1, 5.4], [-1.9, 2.5, 5.9], [-1.9, 2.1, 6.5], [-1.9, 0, 6.5]]);
    s += poly('ps-z-door', [[-1.9, 0, 11], [-1.9, 2.1, 11], [-1.9, 2.5, 11.8], [-1.9, 2.1, 12.8], [-1.9, 0, 12.8]]);
    s += poly('ps-z-door', [[-1.9, 2.5, 4], [-1.9, 3.4, 4], [-1.9, 3.4, 4.5], [-1.9, 2.5, 4.5]]) + poly('ps-z-door', [[-1.9, 3, 8], [-1.9, 3.8, 8], [-1.9, 3.8, 8.9], [-1.9, 3, 8.9]]);
    // right wall, in shade
    s += poly('ps-z-shade', [[1.9, 0, 24], [1.9, 5.6, 24], [1.9, 5.6, 0.9], [1.9, 0, 0.9]]);
    s += poly('ps-z-dado2', [[1.9, 0, 24], [1.9, 1, 24], [1.9, 1, 0.9], [1.9, 0, 0.9]]);
    s += poly('ps-z-door', [[1.9, 0, 6.8], [1.9, 2.2, 6.8], [1.9, 2.7, 7.6], [1.9, 2.2, 8.5], [1.9, 0, 8.5]]);
    s += poly('ps-z-door', [[1.9, 2.7, 4.2], [1.9, 3.6, 4.2], [1.9, 3.6, 4.8], [1.9, 2.7, 4.8]]);
    // awning over the far shop
    s += poly('ps-z-awn', [[1.9, 3, 10], [1.0, 2.5, 10], [1.0, 2.5, 13.5], [1.9, 3, 13.5]]) + poly('ps-z-awn2', [[1.0, 2.5, 10], [1.0, 2.25, 10], [1.0, 2.25, 13.5], [1.0, 2.5, 13.5]]);
    // lanterns
    [[-1, 4.7, 3.1], [1, 5.6, 3.3], [-1, 9.6, 3.2]].forEach(function (l) { var x = l[0], d = l[1], h = l[2]; s += line('ps-z-iron', [x * 1.9, h + 0.3, d], [x * 1.5, h + 0.3, d]) + line('ps-z-iron', [x * 1.5, h + 0.3, d], [x * 1.5, h, d]) + poly('ps-z-lamp', [[x * 1.5 - 0.09, h, d], [x * 1.5 + 0.09, h, d], [x * 1.5 + 0.13, h - 0.34, d], [x * 1.5 - 0.13, h - 0.34, d]]); });
    return s;
  }
  function crowd() { return standing('toward', 'ps-p-c', -1.3, 6.2) + standing('away', 'ps-p-c', 1.05, 9.4); }
  function lights() { // what the lanterns do at night: flat pools of light, no glow
    var s = '';
    [[-1, 4.7, 3.1], [1, 5.6, 3.3], [-1, 9.6, 3.2]].forEach(function (l) {
      var x = l[0], d = l[1], h = l[2];
      s += poly('ps-z-pool', [[x * 1.9, h + 0.5, d * 0.86], [x * 1.9, h + 0.5, d * 1.17], [x * 1.9, 0.9, d * 1.42], [x * 1.9, 0.9, d * 0.74]]);
      s += poly('ps-z-lampon', [[x * 1.5 - 0.09, h, d], [x * 1.5 + 0.09, h, d], [x * 1.5 + 0.13, h - 0.34, d], [x * 1.5 - 0.13, h - 0.34, d]]);
    });
    return s;
  }

  // the walk: metres at each moment of the story
  var WALK = [[0, 1], [0.25, 1.06], [0.86, 1.6], [1.25, 1.72], [1.84, 2.95], [2.25, 3.15], [2.84, 9.4], [3.3, 10.4], [4.1, 11.4], [4.5, 12]];
  var BACK = [[4.2, 13], [4.4, 11], [4.84, 3.1], [5.2, 2.75], [5.56, 1.95], [6, 1.85]];
  function at(tab, t) {
    if (t <= tab[0][0]) return tab[0][1];
    for (var i = 1; i < tab.length; i++) if (t <= tab[i][0]) { var a = tab[i - 1], b = tab[i], u = (t - a[0]) / (b[0] - a[0]); return a[1] * Math.pow(b[1] / a[1], u); }
    return tab[tab.length - 1][1];
  }
  var SW = 232;
  function lx(d) { return SW * Math.log(d) / Math.log(20.7); } // the scale under the picture, 1 m to 20.7 m

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, E = k.EASE;
    var fit = mk('div', 'ps-fit', view), scene = mk('div', 'ps-z-scene', fit);
    crop(k, BOX, street(), 'ps-z-street', scene);
    var soft = mk('img', 'ps-z-street ps-z-soft', scene); soft.alt = ''; soft.src = k.base + 'img/zone-street-soft.webp';
    // night: the veil, then the lamps
    var night = mk('i', 'ps-z-night', scene), lamps = crop(k, [-115, -120, 620, 330], lights(), 'ps-z-lamps', scene);
    var NIGHT = [[3.45, { opacity: 0 }, E], [3.95, { opacity: 1 }], [5.6, { opacity: 1 }, E], [5.92, { opacity: 0 }]];
    add(night, NIGHT); add(lamps, NIGHT); add(soft, NIGHT);

    // the sharp zone, painted on the ground: five strips that go out one after the other
    [[1.6, 2.5, 3.74], [2.5, 3.8, 0], [3.8, 5, 3.86], [5, 10, 3.74], [10, 20.7, 3.62]].forEach(function (z) {
      var y0 = VY + F / z[1], y1 = Math.min(470, VY + F / z[0]), s = k.svg([-115, y0, 620, y1 - y0], poly('ps-z-band', [[-1.9, 0, z[1]], [1.9, 0, z[1]], [1.9, 0, z[0]], [-1.9, 0, z[0]]]), 'ps-z-strip', scene);
      css(s, { top: y0 + 'px', height: (y1 - y0) + 'px' });
      add(s, z[2] ? [[0, { opacity: 1 }], [z[2] - 0.1, { opacity: 1 }], [z[2], { opacity: 0 }], [5.7, { opacity: 0 }], [5.9, { opacity: 1 }]] : [[0, { opacity: 1 }]]);
    });
    var people = crop(k, [80, 110, 190, 135], crowd(), 'ps-z-soft', scene); add(people, [[3.45, { opacity: 1 }, E], [3.8, { opacity: 0 }], [5.68, { opacity: 0 }, E], [5.92, { opacity: 1 }]]);
    // its two edges, and the focus line at 3 m
    function edge(cls, tab, label, lab) {
      var w = mk('div', 'ps-z-vp', scene), l = mk('i', 'ps-z-edge ' + cls, w); void l;
      if (label) { var t = mk('b', 'ps-z-lab ' + (lab || ''), w, label); void t; }
      if (tab) add(w, tab.map(function (f) { return [f[0], { transform: 'scale(' + (3 / f[1]).toFixed(4) + ')' }, f[2]]; }));
      return w;
    }
    function sweep(a, b, t0, t1) { var o = [], n = 8, i; for (i = 0; i <= n; i++) { var u = i / n, e = u * u * (3 - 2 * u); o.push([t0 + (t1 - t0) * u, a * Math.pow(b / a, e)]); } return o; }
    var near = sweep(1.6, 2.5, 3.5, 3.9).concat(sweep(2.5, 1.6, 5.64, 5.92)), far = sweep(20.7, 3.8, 3.5, 3.9).concat(sweep(3.8, 20.7, 5.64, 5.92));
    edge('ps-z-blue', near); edge('ps-z-blue', far);
    edge('ps-z-white', null, '3 m');

    // the people
    function walker(kind, cls, tab, zone, t0, t1, img) {
      var vp = mk('div', 'ps-z-vp', scene), body = mk('div', 'ps-z-person', vp), i;
      k.svg([-46, -180, 92, 186], '<ellipse class="ps-p-shadow" cx="0" cy="-2" rx="36" ry="5"/>' + person(kind, cls), 'ps-z-sharp', body);
      var sharp = body.firstChild, blur = mk('img', 'ps-z-blur', body); blur.alt = ''; blur.src = k.base + 'img/' + img;
      var mv = [], sw = [], sh = [], bl = [], n = Math.round((t1 - t0) / 0.045);
      for (i = 0; i <= n; i++) {
        var t = t0 + (t1 - t0) * i / n, d = at(tab, t), z = zone(t), s;
        s = d < z[0] ? 1 - (z[0] - d) / (z[0] * 0.16) : d > z[1] ? 1 - (d - z[1]) / (z[1] * 0.16) : 1; s = Math.max(0, Math.min(1, s));
        mv.push([t, { transform: 'translate3d(0,0,0) scale(' + (1.2 / d).toFixed(4) + ')' }]);
        sw.push([t, { transform: 'rotate(' + (1.5 * Math.sin(d / 0.72 * Math.PI)).toFixed(2) + 'deg) translateY(' + (-5 * Math.abs(Math.sin(d / 0.72 * Math.PI))).toFixed(1) + 'px)' }]);
        sh.push([t, { opacity: +s.toFixed(3) }]); bl.push([t, { opacity: +Math.min(1, 2 * (1 - s)).toFixed(3) }]);
      }
      add(vp, mv); add(body, sw); add(sharp, sh); add(blur, bl);
      return vp;
    }
    var Z8 = [1.6, 20.7], Z2 = [2.5, 3.8];
    function mix(t) { var u = Math.max(0, Math.min(1, (t - 3.5) / 0.4)); u = u * u * (3 - 2 * u); return [Z8[0] * Math.pow(Z2[0] / Z8[0], u), Z8[1] * Math.pow(Z2[1] / Z8[1], u)]; }
    function mixBack(t) { var u = Math.max(0, Math.min(1, (t - 5.64) / 0.28)); u = u * u * (3 - 2 * u); return [Z2[0] * Math.pow(Z8[0] / Z2[0], u), Z2[1] * Math.pow(Z8[1] / Z2[1], u)]; }
    var w1 = walker('away', 'ps-p-a', WALK, mix, 0, 4.5, 'zone-away-soft.webp'), h1 = mk('div', 'ps-z-hide', scene);
    h1.appendChild(w1); add(h1, [[4.12, { opacity: 1 }], [4.3, { opacity: 0 }]]);
    var h2 = mk('div', 'ps-z-hide', scene); h2.appendChild(walker('toward', 'ps-p-b', BACK, mixBack, 4.2, 6, 'zone-toward-soft.webp')); add(h2, [[4.2, { opacity: 0 }], [4.36, { opacity: 1 }]]);
    // the photo's frame at 3 m
    var frame = mk('i', 'ps-z-frame', scene); add(frame, [[1.6, { opacity: 0, transform: 'scale(1.08)' }, E], [1.86, { opacity: 1, transform: 'scale(1)' }], [2.3, { opacity: 1, transform: 'scale(1)' }], [2.5, { opacity: 0, transform: 'scale(1)' }]]);

    // under the picture: the ring, and the camera's own scale (white line, blue bar)
    var hud = mk('div', 'ps-z-hud', fit), ring = mk('div', 'ps-z-ring', hud); k.badge('A', ring);
    var dr = k.drum(ring, ['f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2']);
    add(dr.strip, dr.frames([[3.45, 0], [3.95, 4], [5.6, 4], [5.92, 0]]));
    var sc = mk('div', 'ps-z-scale', hud);
    [1, 2, 3, 5, 10, 20].forEach(function (d) { var b = mk('b', 'ps-z-tick', sc, String(d)); css(b, { left: lx(d) + 'px' }); });
    mk('i', 'ps-z-axis', sc);
    var bar = mk('i', 'ps-z-bar', sc);
    function barAt(a, b) { return { transform: 'translateX(' + lx(a).toFixed(1) + 'px) scaleX(' + ((lx(b) - lx(a)) / SW).toFixed(4) + ')', opacity: 1 }; }
    add(bar, [[0, barAt(1.6, 20.7)], [3.5, barAt(1.6, 20.7), E], [3.9, barAt(2.5, 3.8)], [5.64, barAt(2.5, 3.8), E], [5.92, barAt(1.6, 20.7)]]);
    css(mk('i', 'ps-z-focus', sc), { left: lx(3) + 'px' });
    var you = mk('i', 'ps-z-you', sc), yf = [], j;
    for (j = 0; j <= 40; j++) { var t = 4.15 * j / 40; yf.push([t, { transform: 'translateX(' + lx(at(WALK, t)).toFixed(1) + 'px)' }]); }
    for (j = 0; j <= 20; j++) { var t2 = 4.24 + 1.76 * j / 20; yf.push([t2, { transform: 'translateX(' + lx(at(BACK, t2)).toFixed(1) + 'px)' }]); }
    add(you, yf);
    mk('span', 'ps-z-unit', sc, 'm');
    return { resize: k.fitter(view, fit, 548) };
  }

  window.PocketStories.stories.zone = {
    alt: 'A lane in perspective. A person walks from 1 metre to 10 metres and is sharp between 1.6 metres and 18 metres or more at f/8. At f/2 only 2.5 to 3.8 metres is sharp.',
    steps: [
      { h: 'The 3 metre zone', p: 'f/8, M, focus at 3 m. Someone is too close, and walks away. When do they turn sharp?' },
      { b: 'F', h: 'Sharp from 1.6 m', p: 'Closer than that they were soft. The blue street is your sharp zone.' },
      { b: 'F', h: '3 m: your focus', p: 'Four normal steps. A standing adult just fits, head to toe.' },
      { b: 'A', h: 'Still sharp at 10 m', p: 'At f/8 the zone runs to 18 m or more. You never touched the focus.' },
      { b: 'A', h: 'Now turn the ring to f/2', p: 'It is dark and you need the light. The zone shrinks to 2.5 to 3.8 m.' },
      { b: 'F', h: 'Sharp only near 3 m', p: 'A step closer and they are soft again. In the dark use S, and half-press for every photo.' },
      { h: 'By day: f/8, M, 3 m', p: 'Press AEL/AFL once, then just shoot. The street does the rest.' }
    ],
    end: {
      h: 'Try it: sharp or soft?',
      p: [],
      ask: [ // FACTS 10, 9
        ['f/8, focus at 3 m. Someone stands at 1 m. Sharp?', ['Yes', 'No'], 1, 'The zone starts at about 1.6 m.'],
        ['Same settings. Someone is 10 m away. Sharp?', ['Yes', 'No'], 0, 'The zone runs to 18 m or more.'],
        ['Night, f/2. How do you focus?', ['M, once at 3 m', 'S, for every photo'], 1, 'At f/2 only 2.5 m to 3.8 m is sharp.']
      ],
      hand: [['A', 'Ring on f/8.'], ['F', 'Side switch on M. Point at something about 3 m away and press AEL/AFL once.'], ['F', 'Read the screen: white line on 3, long blue bar.']],
      go: ['Open the zone tool', '#/lesson/lf-zone'], also: ['Learn to see 3 metres', '#/lesson/lf-see-3m'],
      small: ['After the camera sleeps or is switched off, press AEL/AFL again.', 'The blur is drawn stronger than real, so you can see it on a phone. Distances are for a photo seen at normal size; if you crop a lot, the zone at f/8 is only about 2.4 m to 4.1 m.']
    },
    build: build, art: { street: function () { return street() + crowd(); }, person: person }
  };
})();
