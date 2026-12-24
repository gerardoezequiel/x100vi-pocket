/*
 * Story 3: The 3 metre zone.
 * A lane in true perspective: at 3 m the picture is 3.1 m wide (FACTS 10), so 390 px = 3.1 m there and everything else follows
 * from size = 1 / distance. Survey poles, 2 m tall, stand at 1, 2, 3, 5 and 10 m; the ring turns to f/2 and back.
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

  // the poles: [metres away, metres right of the middle, when they come up, side of the number]; 2 m tall, a band every 25 cm
  var POLES = [[1, -0.33, null, 1], [2, 0.55, 0.35, -1], [3, 0, 1.3, 1], [5, -0.76, 2.3, -1], [10, 1, 2.55, 1]], HALF = 0.04;
  function pole(p) {
    var d = p[0], x = p[1], s = poly('ps-z-pole', [[x - HALF, 0, d], [x - HALF, 2, d], [x + HALF, 2, d], [x + HALF, 0, d]]), i;
    for (i = 0; i < 8; i += 2) s += poly('ps-z-dark', [[x - HALF, i / 4, d], [x - HALF, (i + 1) / 4, d], [x + HALF, (i + 1) / 4, d], [x + HALF, i / 4, d]]);
    return s;
  }
  function poleBox(p) { // where its picture sits; wide enough for the blur
    var s = F / p[0], m = 0.12 * s + 12, top = Math.max(-120, VY - s - m), bottom = Math.min(470, VY + s + m);
    return [VX + p[1] * s - HALF * s - m, top, 2 * (HALF * s + m), bottom - top];
  }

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
  function lights() { // what the lanterns do at night: flat pools of light, no glow
    var s = '';
    [[-1, 4.7, 3.1], [1, 5.6, 3.3], [-1, 9.6, 3.2]].forEach(function (l) {
      var x = l[0], d = l[1], h = l[2];
      s += poly('ps-z-pool', [[x * 1.9, h + 0.5, d * 0.86], [x * 1.9, h + 0.5, d * 1.17], [x * 1.9, 0.9, d * 1.42], [x * 1.9, 0.9, d * 0.74]]);
      s += poly('ps-z-lampon', [[x * 1.5 - 0.09, h, d], [x * 1.5 + 0.09, h, d], [x * 1.5 + 0.13, h - 0.34, d], [x * 1.5 - 0.13, h - 0.34, d]]);
    });
    return s;
  }

  var SW = 232;
  function lx(d) { return SW * Math.log(d) / Math.log(20.7); } // the scale under the picture, 1 m to 20.7 m

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, E = k.EASE;
    var soften = document.documentElement.getAttribute('data-look') === 'v2' ? '-ink.webp' : '-soft.webp'; // the blurred pictures, in the look's own tones
    var fit = mk('div', 'ps-fit', view), scene = mk('div', 'ps-z-scene', fit);
    crop(k, BOX, street(), 'ps-z-street', scene);
    var soft = mk('img', 'ps-z-street ps-z-soft', scene); soft.alt = ''; soft.src = k.base + 'img/zone-street' + soften;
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
    // its two edges, and the focus line at 3 m
    function edge(cls, tab) {
      var w = mk('div', 'ps-z-vp', scene), l = mk('i', 'ps-z-edge ' + cls, w); void l;
      if (tab) add(w, tab.map(function (f) { return [f[0], { transform: 'scale(' + (3 / f[1]).toFixed(4) + ')' }, f[2]]; }));
      return w;
    }
    function sweep(a, b, t0, t1) { var o = [], n = 8, i; for (i = 0; i <= n; i++) { var u = i / n, e = u * u * (3 - 2 * u); o.push([t0 + (t1 - t0) * u, a * Math.pow(b / a, e)]); } return o; }
    var near = sweep(1.6, 2.5, 3.5, 3.9).concat(sweep(2.5, 1.6, 5.64, 5.92)), far = sweep(20.7, 3.8, 3.5, 3.9).concat(sweep(3.8, 20.7, 5.64, 5.92));
    edge('ps-z-blue', near); edge('ps-z-blue', far);
    edge('ps-z-white', null);

    // the poles, far ones first; each is sharp only while the zone reaches it
    var GONE = { 1: null, 2: [3.68, 5.76], 3: null, 5: [3.7, 5.74], 10: [3.58, 5.84] };
    POLES.slice().reverse().forEach(function (p) {
      var d = p[0], b = poleBox(p), foot = VY + F / d, half = HALF * F / d, w = mk('div', 'ps-z-post', scene), g = GONE[d];
      css(w, { transformOrigin: (VX + p[1] * F / d) + 'px ' + foot + 'px' });
      if (d !== 1) crop(k, b, pole(p), 'ps-z-soft', w);
      if (d !== 3) {
        var im = mk('img', 'ps-z-soft', w); im.alt = ''; im.src = k.base + 'img/zone-pole-' + d + soften;
        css(im, { position: 'absolute', left: b[0] + 'px', top: b[1] + 'px', width: b[2] + 'px', height: b[3] + 'px', maxWidth: 'none' });
        if (g) { add(w.firstChild, [[g[0], { opacity: 1 }], [g[0] + 0.14, { opacity: 0 }], [g[1], { opacity: 0 }], [g[1] + 0.1, { opacity: 1 }]]); add(im, [[g[0] - 0.06, { opacity: 0 }], [g[0] + 0.06, { opacity: 1 }], [g[1] + 0.04, { opacity: 1 }], [g[1] + 0.14, { opacity: 0 }]]); }
      }
      var tag = mk('b', 'ps-z-lab', w, d + ' m'), at = VX + p[1] * F / d + p[3] * (half + 6);
      css(tag, p[3] > 0 ? { left: at + 'px' } : { right: (390 - at) + 'px' }); css(tag, { top: Math.min(400, foot - 14) + 'px' });
      if (d === 3) css(tag, { top: (foot - 29) + 'px' }); // on the focus line, clear of the photo's frame
      if (d === 10) css(tag, { left: (VX + p[1] * F / d) + 'px', top: (foot + 4) + 'px', transform: 'translateX(-50%)' }); // under its pole, clear of the one at 2 m
      if (p[2] !== null) add(w, [[p[2], { opacity: 0, transform: 'scaleY(0.2)' }, E], [p[2] + 0.12, { opacity: 1, transform: 'scaleY(0.5)' }, E], [p[2] + 0.36, { opacity: 1, transform: 'scaleY(1)' }]]);
    });
    // at f/2, a look closer at the three in the middle
    add(scene, [[4.4, { transform: 'scale(1)' }, E], [4.85, { transform: 'scale(1.28)' }], [5.25, { transform: 'scale(1.28)' }, E], [5.62, { transform: 'scale(1)' }]]);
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
    mk('span', 'ps-z-unit', sc, 'm');
    return { resize: k.fitter(view, fit, 548) };
  }

  window.PocketStories.stories.zone = {
    alt: 'A lane in perspective. Poles stand at 1, 2, 3, 5 and 10 metres. At f/8 everything from 1.6 metres to 18 metres or more is sharp, so only the first pole is soft. At f/2 only 2.5 to 3.8 metres is sharp.',
    steps: [
      { h: 'The 3 metre zone', p: 'f/8, M, focus at 3 m. The pole at 1 m is soft. Where does sharp begin?' },
      { b: 'F', h: 'Sharp from 1.6 m', p: 'The pole at 2 m is sharp. The blue street is your sharp zone.' },
      { b: 'F', h: '3 m: your focus', p: 'Four normal steps. A 2 metre pole just fits, and so does a standing adult.' },
      { b: 'A', h: 'Still sharp at 10 m', p: 'At f/8 the zone runs to 18 m or more. You never touched the focus.' },
      { b: 'A', h: 'Now turn the ring to f/2', p: 'It is dark and you need the light. The zone shrinks to 2.5 to 3.8 m.' },
      { b: 'F', h: 'Sharp only near 3 m', p: 'The poles at 2 m and 5 m are soft now. In the dark use S, and half-press for every photo.' },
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
    build: build, art: { street: street, pole: pole, poleBox: poleBox, poles: POLES }
  };
})();
