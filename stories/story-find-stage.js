/*
 * Street story 1: Find the stage.
 * Photo: d26b73, "Along the line", CC BY 2.0. st-tunnel.webp is the photo with the one near person left out; st-tunnel-one.webp puts them back.
 * The camera of the photo sits low: the horizon is 0.37 m up when the person (123 px) is 1.70 m, so 1 m = 72 px where they stand.
 * Settings: FACTS 9 (street by day f/8, AUTO1, M, 0; black and white C4). Lesson ms-hcb; exercises follow ms-stand and ms-hcb.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE, VX = 607, VY = 634, LINES = [[157, 1063, 571, 650], [1443, 1063, 640, 652], [1429, 13, 636, 600], [14, 6, 570, 600], [493, 6, 588, 545]];
  var CREDIT = 'Photo: d26b73, \u201cAlong the line\u201d, CC BY 2.0. Resized; in the empty tunnel the person is left out.';

  // a mark at `m` pixels of the photo per metre, x metres right of the lines' end
  function spot(C, x, m) { return { transform: 'translate3d(' + (x * m * C.Q).toFixed(2) + 'px,' + (0.37 * m * C.Q).toFixed(2) + 'px,0) scale(' + (m * C.Q / 220).toFixed(4) + ')' }; }
  function walker(k, C) { var s = k.mk('div', 'sx-spot', C.el); k.css(s, { left: VX * C.Q + 'px', top: VY * C.Q + 'px' }); var p = S.mark(k, s, 2.2); return { at: s, who: p }; }
  function away(C, x, a, b, t0, t1) { var o = [], n = 14, i; for (i = 0; i <= n; i++) { var u = i / n, m = 1 / (1 / a + (1 / b - 1 / a) * u); o.push([t0 + (t1 - t0) * u, spot(C, x, m)]); } return o; }
  function size(a, b, t0, t1, t) { if (t < t0 || t > t1) return 0; var u = (t - t0) / (t1 - t0); return 1 / (1 / a + (1 / b - 1 / a) * u); }

  function build(view, k) {
    var add = k.add, fit = k.mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1067);
    k.css(fit, { height: '570px' });
    C.layer('st-tunnel.webp');
    LINES.forEach(function (l, i) { add(C.line(l[0], l[1], l[2], l[3]), [[0.5 + i * 0.05, { transform: 'scaleX(0)', opacity: 1 }, E], [0.86 + i * 0.03, { transform: 'scaleX(1)', opacity: 1 }], [1.4, { transform: 'scaleX(1)', opacity: 1 }], [1.6, { transform: 'scaleX(1)', opacity: 0.55 }], [3.5, { transform: 'scaleX(1)', opacity: 0.55 }, E], [3.8, { transform: 'scaleX(1)', opacity: 0 }]]); });
    var w = walker(k, C);
    add(w.at, [[1.4, spot(C, 1.5, 620)]].concat(away(C, 1.1, 440, 300, 1.72, 2.12), away(C, 1.07, 300, 72, 2.2, 3.1)));
    w.who.walk(add, 1.4, 3.1, 14);
    add(w.who.box, [[1.42, op(0)], [1.6, op(1)], [3.76, op(1)], [3.8, op(0)]]);
    C.layer('st-tunnel-one.webp', [640, 520, 90, 160], [[3.76, op(0)], [3.8, op(1)]]);
    add(k.mk('i', 'sx-full sx-black', C.el), [[3.7, op(0)], [3.76, op(1), 'step-end'], [3.84, op(1), E], [3.96, op(0)]]);
    add(C.el, [[0, C.pose(VX, 560, 1.02, 195, 300)], [0.4, C.pose(VX, 560, 1.0, 195, 300), E], [1, C.pose(VX, VY, 1.0, 195, 330)], [1.3, C.pose(VX, VY, 1.0, 195, 330), E], [1.8, C.pose(810, VY, 1.0, 195, 330)], [2.24, C.pose(800, VY, 1.0, 195, 330), E], [2.9, C.pose(655, 610, 1.35, 195, 320)], [3.3, C.pose(660, 606, 1.5, 195, 315), E], [3.9, C.pose(670, 600, 1.9, 195, 310)], [4.25, C.pose(670, 600, 1.8, 195, 310), E], [4.84, C.whole(72)], [5, C.whole(70)]]);
    S.life(fit, k, 4.5, ['f/8', 'C4', 'AUTO1', 'M, 3 m', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn: one person walks away from you, then two more come; the stage is ready for a moment each time
  var P1 = [430, 38, 0.02, 0.48], P2 = [430, 38, 0.54, 1];
  function scene(find, k) {
    var fit = k.mk('div', 'sx-fit', find), C = S.camera(fit, k, 1600, 1067); k.css(C.el, C.pose(690, 600, 1.45, 195, 236));
    C.layer('st-tunnel.webp');
    var one = C.layer('st-tunnel-one.webp', [640, 520, 90, 160]), all = [[P1, 1.02], [P2, 1.1]].map(function (d) { var w = walker(k, C), q = d[0]; k.add(w.at, away(C, d[1], q[0], q[1], q[2], q[3])); w.who.walk(k.add, q[2], q[3], 16); k.add(w.who.box, [[q[2] - 0.02, op(0)], [q[2] + 0.01, op(1)], [q[3] - 0.03, op(1)], [q[3], op(0)]]); return w; });
    k.css(one, op(0));
    return function (yes) { k.css(one, op(yes ? 1 : 0)); all.forEach(function (w) { k.css(w.at, { visibility: yes ? 'hidden' : 'visible' }); }); };
  }
  function judge(t) {
    var a = size(P1[0], P1[1], P1[2], P1[3], t), b = size(P2[0], P2[1], P2[2], P2[3], t), m = Math.max(a, b);
    if (m > 170) return [0, 'Too close. They hide the stage.'];
    if (m > 104) return [0, 'Nearly. Let them get smaller.'];
    if (m >= 46) return [1, 'Kept. This is the photo.'];
    return [0, m ? 'Too far now. Someone else will come.' : 'The stage is empty. Wait for one person.'];
  }

  window.PocketStories.stories['find-stage'] = {
    alt: 'A black and white tunnel. Every line of it runs to one bright point at the far end. A person walks away from the camera until they stand small at that point, and there the photo is taken.',
    steps: [
      { h: 'Find the stage', p: 'A tunnel, hard light, nobody there. Most people walk on.' },
      { h: 'Every line ends in one place', p: 'The picture is already built. It has one empty spot.' },
      { h: 'Now let someone in', p: 'Too close: they hide the stage. Do not follow them, and do not move.' },
      { h: 'Wait until they are small', p: 'The same person. Now every line points at them.' },
      { h: 'One photo', p: 'They came to the picture. You only chose the place.' },
      { h: 'Set it before they come', p: 'Then the camera is ready and you can look at the street.' }
    ],
    end: {
      task: 'Wait for one person where the lines meet',
      time: { secs: 11, height: 390, alt: 'The empty tunnel. One mark for each person moves away from you, towards the point where all lines meet.', scene: scene, judge: judge },
      out: {
        Morocco: 'Any lane in the Essaouira medina that ends in light. Feet still for fifteen minutes. Keep one frame with one person at the end of it.',
        London: 'The tunnel at Leake Street, or any underpass with daylight behind it. Feet still for fifteen minutes. Keep one frame with one person at the end of it.'
      },
      lesson: 'Cartier-Bresson: build, then wait', credit: CREDIT
    },
    build: build
  };
})();
