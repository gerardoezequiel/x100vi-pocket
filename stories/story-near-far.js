/*
 * Street story 9: Near, middle, far.
 * Photo: Misa.stefanovic.07, "A04 - Marrakech, bazaar", CC BY-SA 4.0; every st-bazaar*.webp is made from it, same licence. st-lane.webp (your turn): Draceane, "Mesita Mulaje el Jazida a okoli, Marrakes, 2025 (13)", CC BY-SA 4.0, the person left out, same licence.
 * Measured on the photo: the man near us is 620 px high, the woman in blue 155 px; for 1.75 m and 1.6 m that puts her 3.7 times as far away.
 * st-bazaar-soft.webp: softness computed for the X100VI at f/2, focused at 3 m: 0.065 mm on the sensor for 11 m, 0.089 mm for very far (4.4 and 6 px of 1600).
 * Sharp zone: FACTS 10 (f/8 at 3 m: about 1.6 m to 18 m or more). Settings: FACTS 9. Lessons ms-layers, lf-zone.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photos: Misa.stefanovic.07, \u201cA04 - Marrakech, bazaar\u201d, CC BY-SA 4.0, resized, also with its distances cut apart and with a soft background, computed for f/2 at 3 m. Draceane, \u201cMe\u0161ita Mulaje el Jaz\u00edda a okol\u00ed, Marr\u00e1ke\u0161, 2025 (13)\u201d, CC BY-SA 4.0, resized, without the person. Those pictures have the same licence.';

  function build(view, k) {
    var mk = k.mk, add = k.add, css = k.css, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1067);
    css(fit, { height: '570px' });
    C.layer('st-bazaar.webp');
    C.layer('st-bazaar-soft.webp', null, [[1.66, op(0), E], [1.92, op(1)], [2.5, op(1), E], [2.86, op(0)]]);
    // the light goes off, and comes back one distance at a time
    var night = [[0.42, op(0), E], [0.6, op(0.86)], [1.36, op(0.86), E], [1.6, op(0)]];
    add(mk('i', 'sx-full sx-black', C.el), night);
    function lit(src, box, t) { C.layer(src, box, [[t, op(0), E], [t + 0.12, op(1)], [1.6, op(1)], [1.61, op(0)]]); }
    lit('st-bazaar-one.webp', [360, 430, 430, 637], 0.56); lit('st-bazaar-two.webp', [300, 440, 210, 280], 0.7); lit('st-bazaar-three.webp', [510, 315, 235, 200], 0.84);
    [['near', 20, 470, 1, 0.56], ['middle', 22, 184, 0.5, 0.7], ['far', 184, 128, 0.32, 0.84]].forEach(function (w) { var b = mk('b', 'sx-dist', fit, w[0]); css(b, { left: w[1] + 'px', top: w[2] + 'px', fontSize: 72 * w[3] + 'px' }); add(b, [[w[4], op(0), E], [w[4] + 0.12, op(1)], [1.36, op(1), E], [1.5, op(0)]]); });
    add(C.el, [[0, C.pose(620, 640, 1.0)], [1.4, C.pose(620, 640, 1.0), E], [1.88, C.pose(520, 560, 1.7)], [3.36, C.pose(520, 560, 1.7), E], [3.9, C.pose(440, 580, 2.3)], [4.25, C.pose(440, 580, 2.3), E], [4.84, C.whole(60)], [5, C.whole(60)]]);
    var a = mk('div', 'sx-ev', fit); k.badge('A', a); var dr = k.drum(a, ['f/2', 'f/2.8', 'f/4', 'f/5.6', 'f/8']); add(dr.strip, dr.frames([[2.46, 0, E], [2.9, 4]])); add(a, [[1.56, op(0), E], [1.7, op(1)], [3.3, op(1), E], [3.44, op(0)]]);
    S.life(fit, k, 4.5, ['f/8', 'C1', 'AUTO1', 'M, 3 m', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn: three people at three distances cross the lane; m = pixels of the photo per metre, x = where they are
  var EYE = 603, WHO = [
    { m: 430, x: [[0, 150], [1, 1480]], n: 13 },
    { m: 146, x: [[0, 1180], [0.4, 965], [0.62, 600], [1, 480]], n: 16 },
    { m: 62, x: [[0, 730], [1, 900]], n: 10 }
  ];
  function xAt(w, t) { var i, a, b; for (i = 1; i < w.x.length; i++) if (t <= w.x[i][0]) { a = w.x[i - 1]; b = w.x[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return w.x[w.x.length - 1][1]; }
  function scene(find, k) {
    var fit = k.mk('div', 'sx-fit', find), C = S.camera(fit, k, 1600, 1067), Q = C.Q, z = 0.75; k.css(C.el, { transform: 'translate3d(' + (195 - 800 * Q * z).toFixed(1) + 'px,0,0) scale(' + z + ')' });
    C.layer('st-lane.webp');
    WHO.slice().reverse().forEach(function (w) {
      var s = k.mk('div', 'sx-spot', C.el), p = S.mark(k, s, 2, 'sx-cast'), q = w.m / 100 * Q / 2, y = (EYE + 1.58 * w.m) * Q;
      k.css(p.box, { transform: 'scale(' + q + ')' }); k.add(s, w.x.map(function (f) { return [f[0], { transform: 'translate3d(' + (f[1] * Q).toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' }]; })); p.walk(k.add, 0, 1, w.n);
    });
    return function () { };
  }
  function judge(t) {
    var x = WHO.map(function (w) { return xAt(w, t); }), half = [0.24 * 430, 0.24 * 146, 0.24 * 62], air = 14;
    function free(a, b) { return Math.abs(x[a] - x[b]) > half[a] + half[b] + air; }
    if (x[0] < 290 + half[0]) return [0, 'The near one is still coming in.'];
    if (x[0] > 1310 - half[0]) return [0, 'The near one has gone. Two distances left.'];
    if (!free(0, 1)) return [0, 'The near one covers the middle. Wait.'];
    if (!free(0, 2)) return [0, 'The far one is hidden. Wait.'];
    if (!free(1, 2)) return [0, 'Middle and far stick together. Wait.'];
    return [1, 'Kept. Three distances, and air between them.'];
  }

  window.PocketStories.stories['near-far'] = {
    alt: 'A market street in Marrakesh with a couple close by, women further away and the street behind them. The three distances light up one after the other, then everything behind the couple goes soft at f/2 and sharp again at f/8.',
    steps: [
      { h: 'Near, middle, far', p: 'A market street in Marrakesh. Do not count the people. Count the distances.' },
      { h: 'Three of them', p: 'The woman in blue is almost four times as far away as the couple.' },
      { b: 'A', h: 'f/2 keeps only one', p: 'Focus on the couple, and everybody behind them goes soft.' },
      { b: 'A', h: 'f/8 keeps them all', p: 'Focus at 3 m: sharp from about 1.6\u00a0m to 18\u00a0m or more.' },
      { h: 'Now look for air', p: 'The woman in blue stands free. The one in black sticks to the green shoulder and is almost lost.' },
      { h: 'Build it from the back', p: 'Choose the far part first, then the middle. The near one will walk in.' }
    ],
    end: {
      task: 'Wait for air between all three',
      time: { secs: 13, height: 427, alt: 'An empty lane between orange walls. Three marks for people cross it, one close, one further away, one far.', scene: scene, judge: judge },
      out: {
        Morocco: 'Rahba Kedima, the square of the spice sellers in Marrakesh. Stand at the edge, with something close on one side. Keep one frame with three clear distances.',
        London: 'Leadenhall Market, or the steps at Trafalgar Square. Stay at one corner for fifteen minutes. Keep one frame with three clear distances.'
      },
      lesson: 'Layers: three stories in one frame', credit: CREDIT
    },
    build: build
  };
})();
