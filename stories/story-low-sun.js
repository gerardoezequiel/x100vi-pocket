/*
 * Street story 2: Low sun, long shadow.
 * Photo: Carlo Pelagalli, "Casa sul Canale Maggiore", CC BY-SA 3.0; every st-wall*.webp is made from it and has the same licence.
 * Measured on the photo: the shadow is 446 px wide, the woman 120 px, so 3.7 times. Sun: a person of 1.7 m throws 1.7 / tan(height of the sun);
 * midday in the last days of December: Marrakesh 34.9 degrees (2.4 m), London 15.1 degrees (6.3 m).
 * Settings: FACTS 9 (strong sun f/8, C2, AUTO1, M), 7 (highlight alert), 12 (thirds of a stop); masters ms-light and ms-fanho: -1/3 when the lit part blinks.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE, ONE = [580, 838, 682, 310];
  var CREDIT = 'Photo: Carlo Pelagalli, \u201cCasa sul Canale Maggiore\u201d, CC BY-SA 3.0. Resized; also redrawn in two tones and without the person. Those pictures have the same licence. Shadow lengths are for a person of 1.7 m in late December.';

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1200);
    css(fit, { height: '570px' });
    C.layer('st-wall.webp'); C.layer('st-wall-one.webp', ONE);
    C.layer('st-wall-two.webp', null, [[0.42, op(0), E], [0.84, op(1)], [1.4, op(1), E], [1.8, op(0)]]);
    add(C.layer('st-wall-line.webp', ONE), [[1.7, op(0), E], [1.95, op(1)], [2.3, op(1), E], [2.5, op(0)]]);
    // the brightest shutters blink while the dial is on 0, and stop at -1/3
    add(C.layer('st-wall-blink.webp'), [[3.5, op(0)], [3.6, op(0), 'step-end'], [3.64, op(1), 'step-end'], [3.7, op(0), 'step-end'], [3.76, op(1), 'step-end'], [3.82, op(0), 'step-end'], [3.88, op(0)]]);
    add(mk('i', 'sx-full sx-black', C.el), [[3.8, op(0), E], [3.96, op(0.1)]]);
    add(C.el, [[0, C.pose(860, 700, 1.0)], [0.35, C.pose(860, 700, 1.0), E], [0.9, C.pose(860, 700, 1.0)], [1.3, C.pose(860, 760, 1.04), E], [1.85, C.pose(915, 985, 1.16, 195, 330)], [2.4, C.pose(915, 985, 1.2, 195, 330)], [3.46, C.pose(1080, 420, 1.12)], [3.5, C.pose(1080, 420, 1.12)], [3.9, C.pose(960, 620, 1.0)], [4.25, C.pose(960, 620, 1.0), E], [4.84, C.whole(44)], [5, C.whole(42)]]);

    // the sun goes down, the shadow grows: a side view to scale, 44 px to a metre, in the two tones of the squint
    var sky = mk('div', 'sx-sun', fit), card = mk('div', 'sx-side', sky), FX = 300, GY = 420, M = 44, i;
    add(sky, [[2.4, op(0), E], [2.62, op(1)], [3.38, op(1), E], [3.56, op(0)]]);
    var ray = mk('i', 'sx-ray', card), sh = mk('div', 'sx-lying', card), who = S.mark(k, mk('div', 'sx-stand', card), 2);
    css(who.b, op(1)); css(who.a, op(0)); css(who.box, { left: FX + 'px', top: GY + 'px', transform: 'scale(-0.22,0.22)' });
    css(sh, { left: FX + 'px', top: GY + 'px' }); var lie = S.mark(k, sh, 2); css(lie.a, op(0)); css(lie.box, { transform: 'matrix(0,0.085,0.7809,0,0,0)' }); // the same mark lying down: 356 px of height become 278 px of ground, 6.3 m
    css(ray, { left: FX + 'px', top: GY - 1.72 * M + 'px' });
    var a0 = 62, a1 = 15.1, fs = [], fr = [], n = 16;
    for (i = 0; i <= n; i++) {
      var u = i / n, t = 2.56 + 0.4 * u, a = (a0 + (a1 - a0) * u) * Math.PI / 180, L = 1.7 / Math.tan(a);
      fs.push([t, { transform: 'scaleX(' + (L * M / 278).toFixed(4) + ')' }]); fr.push([t, { transform: 'rotate(' + (-a * 180 / Math.PI).toFixed(2) + 'deg)' }]);
    }
    add(sh, fs); add(ray, fr);
    var m1 = mk('b', 'sx-m', card, '2.4 m in Marrakesh'), m2 = mk('b', 'sx-m', card, '6.3 m in London');
    css(m1, { left: '20px', top: GY + 26 + 'px' }); css(m2, { left: '20px', top: GY + 26 + 'px' });
    var ta = 2.56 + 0.4 * (a0 - 34.9) / (a0 - a1); add(m1, [[ta - 0.05, op(0)], [ta, op(1)], [ta + 0.08, op(1)], [ta + 0.12, op(0)]]); add(m2, [[2.92, op(0)], [2.97, op(1)]]);

    // the exposure dial
    var ev = mk('div', 'sx-ev', fit); k.badge('E', ev); var dr = k.drum(ev, ['0', '-1/3']); add(dr.strip, dr.frames([[3.78, 0, E], [3.92, 1]])); add(ev, [[3.5, op(0), E], [3.62, op(1)], [4.2, op(1), E], [4.36, op(0)]]);
    S.life(fit, k, 4.5, ['f/8', 'C2', 'AUTO1', 'M, 3 m', '-1/3']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn: people cross the wall; their shadow has to lie on clean wall, between the two windows (560 to 1035 px of the photo)
  var RUN = [[0, 0.52], [0.48, 1]], X0 = 250, X1 = 1780;
  function xAt(r, t) { return X0 + (X1 - X0) * (t - r[0]) / (r[1] - r[0]); }
  function scene(find, k) {
    var fit = k.mk('div', 'sx-fit', find), C = S.camera(fit, k, 1600, 1200); k.css(C.el, C.pose(800, 905, 0.88, 195, 196));
    C.layer('st-wall.webp'); var one = C.layer('st-wall-one.webp', ONE); k.css(one, op(0));
    var all = RUN.map(function (r) {
      var s = k.mk('div', 'sx-spot', C.el), Q = C.Q, sh = S.mark(k, k.mk('div', 'sx-cast', s), 1.6, 'sx-shade'), w = S.mark(k, k.mk('div', 'sx-cast', s), 1.6);
      k.css(s, { left: 0, top: 1132 * Q + 'px' }); k.css(w.box, { transform: 'scale(' + (1.66 * Q / 1.6).toFixed(3) + ')' }); k.css(sh.box, { transform: 'translate3d(' + -330 * Q + 'px,' + -14 * Q + 'px,0) scale(' + (3 * Q / 1.6).toFixed(3) + ',' + (1.5 * Q / 1.6).toFixed(3) + ')' });
      k.add(s, [[r[0], { transform: 'translate3d(' + X0 * Q + 'px,0,0)', opacity: 1 }], [r[1], { transform: 'translate3d(' + X1 * Q + 'px,0,0)', opacity: 1 }]]);
      k.add(s.firstChild, [[Math.max(0, r[0] - 0.001), op(r[0] ? 0 : 1)], [r[0], op(1)]]); k.add(s.lastChild, [[Math.max(0, r[0] - 0.001), op(r[0] ? 0 : 1)], [r[0], op(1)]]);
      sh.walk(k.add, r[0], r[1], 13); w.walk(k.add, r[0], r[1], 13); return s;
    });
    return function (yes) { k.css(one, op(yes ? 1 : 0)); all.forEach(function (s) { k.css(s, { visibility: yes ? 'hidden' : 'visible' }); }); };
  }
  function judge(t) {
    var i, best = [0, 'Nobody yet.'];
    for (i = 0; i < RUN.length; i++) {
      var r = RUN[i]; if (t < r[0] || t > r[1]) continue;
      var x = xAt(r, t) - 330; // the middle of the shadow
      if (x > 660 && x < 930) return [1, 'Kept. This is the photo.'];
      if (x > 200 && x <= 660) best = [0, x < 420 ? 'Too early. The shadow is still behind them.' : 'The first window breaks the shadow. Wait.'];
      if (x >= 930 && x < 1330) best = [0, 'Late. The second window breaks the shadow.'];
    }
    return best;
  }

  window.PocketStories.stories['low-sun'] = {
    alt: 'Low sun on an orange house wall. A woman bends down by a window, and her shadow stretches along the wall, almost four times as wide as she is.',
    steps: [
      { h: 'Low sun, long shadow', p: 'An orange wall, a woman at work. What did you see first?' },
      { h: 'Squint', p: 'Half close your eyes until only light and dark are left. The big dark shape wins.' },
      { h: 'Look at her shadow', p: 'Almost four times as wide as she is. The shadow is the picture.' },
      { h: 'The lower the sun, the longer', p: 'Midday in December, a person 1.7 m tall: 2.4 m of shadow in Marrakesh, 6.3 m in London.' },
      { b: 'E', h: 'Set it for the lit wall', p: 'White parts blink: they are too bright. Turn E down until they stop.' },
      { h: 'Ready for hard sun', p: 'Look for the lit wall. Never look at the sun through the optical finder: use the screen.' }
    ],
    end: {
      task: 'Wait until the shadow lies on clean wall',
      time: { secs: 10, height: 336, alt: 'The empty orange wall with two dark windows. One mark for each person moves past, and its long shadow slides along the wall.', scene: scene, judge: judge },
      out: {
        Morocco: 'The ramparts of Essaouira, in the last hour of sun. Stand across from one plain wall. Keep three frames where the shadow is bigger than the person.',
        London: 'The brick walls of Shoreditch, on any clear day: in December the sun is low from morning to evening. Keep three frames where the shadow is bigger than the person.'
      },
      lesson: 'Fan Ho: the light is the subject', credit: CREDIT
    },
    build: build
  };
})();
