/*
 * Street story 4: The dark doorway.
 * Photo: Sharmeishtha, "Safdarjung Tomb - Silhoutte" (Delhi), CC BY-SA 4.0; every st-door*.webp is made from it and has the same licence.
 * st-door.webp is the photo with the person left out; st-door-one.webp puts her back in the same place. 1280 x 1920.
 * Measured on the photo: the opening is 1008 px wide where she stands (137 to 1145), she is 850 px high, so about 5.1 px to a centimetre.
 * Settings: FACTS 9 (street by day f/8, C1, AUTO1, M, 0), 12 (thirds of a stop). Lesson ms-frame: stand back in the dark, expose for the bright side, nobody touches the edge.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE, L0 = 137, R0 = 1145, FLOOR = 1692, CM = 5.1, HALF = 130;
  var CREDIT = 'Photo: Sharmeishtha, \u201cSafdarjung Tomb - Silhoutte\u201d, CC BY-SA 4.0. Resized; also brighter, and without the person. Those pictures have the same licence.';

  // the opening of the door: whoever stands behind the wall cannot be seen
  function opening(k, C) { var d = k.mk('div', 'sx-clip', C.el); k.css(d, { left: L0 * C.Q + 'px', top: 0, width: (R0 - L0) * C.Q + 'px', height: 1712 * C.Q + 'px' }); return d; }
  function at(C, x) { return { transform: 'translate3d(' + ((x - L0) * C.Q).toFixed(1) + 'px,' + (FLOOR * C.Q).toFixed(1) + 'px,0)' }; }
  function walker(k, C, inside, tall) { var s = k.mk('div', 'sx-spot', inside), p = S.mark(k, s, 1.6); k.css(p.box, { transform: 'scale(' + (CM * C.Q / 1.6 * (tall || 1)).toFixed(4) + ')' }); return { at: s, who: p }; }

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1280, 1920);
    css(fit, { height: '570px' });
    C.layer('st-door.webp');
    C.layer('st-door-bright.webp', null, [[1.4, op(0), E], [1.62, op(1)], [1.78, op(1), E], [1.95, op(0)]]);
    var w = walker(k, C, opening(k, C));
    add(w.at, [[2.46, at(C, 1420)], [2.98, at(C, 1128)], [3.12, at(C, 1118)], [3.72, at(C, 700)]]);
    w.who.walk(add, 2.46, 3.72, 11);
    add(w.who.box, [[3.74, op(1)], [3.78, op(0)]]);
    add(C.ring(1096, 1230, 330, 1010), [[2.78, { opacity: 0, transform: 'scale(1.12)' }, E], [2.96, { opacity: 1, transform: 'scale(1)' }], [3.16, { opacity: 1, transform: 'scale(1)' }, E], [3.32, { opacity: 0, transform: 'scale(1)' }]]);
    C.layer('st-door-one.webp', [500, 820, 380, 980], [[3.76, op(0)], [3.8, op(1)]]);
    add(mk('i', 'sx-full sx-black', C.el), [[3.7, op(0)], [3.76, op(1), 'step-end'], [3.84, op(1), E], [3.96, op(0)]]);
    var sm = { transform: 'translate3d(83px,24px,0) scale(0.59)' };
    add(C.el, [[0, C.pose(640, 850, 2.24)], [0.36, C.pose(640, 850, 2.16), E], [0.92, C.pose(640, 960, 1.03)], [2.4, C.pose(640, 960, 1.03), E], [2.9, C.pose(790, 1130, 1.3)], [3.2, C.pose(780, 1130, 1.3), E], [3.7, C.pose(640, 1000, 1.08)], [4.25, C.pose(640, 960, 1.03), E], [4.84, sm], [5, sm]]);
    // the exposure dial, a third of a stop at a time
    var ev = mk('div', 'sx-ev', fit); k.badge('E', ev); var dr = k.drum(ev, ['0', '-1/3', '-2/3']); add(dr.strip, dr.frames([[1.76, 0, E], [1.85, 1, E], [1.95, 2]])); add(ev, [[1.42, op(0), E], [1.56, op(1)], [2.26, op(1), E], [2.4, op(0)]]);
    S.life(fit, k, 4.5, ['f/8', 'C1', 'AUTO1', 'M, 3 m', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn: people cross the doorway; [direction, from, to, height]
  var RUN = [[1, 0, 0.36, 1], [-1, 0.33, 0.68, 0.97], [1, 0.42, 0.72, 0.93], [1, 0.7, 1, 1]], X0 = -120, X1 = 1400;
  function xAt(r, t) { var u = (t - r[1]) / (r[2] - r[1]); return r[0] > 0 ? X0 + (X1 - X0) * u : X1 - (X1 - X0) * u; }
  function scene(find, k) {
    var fit = k.mk('div', 'sx-fit', find), C = S.camera(fit, k, 1280, 1920); k.css(C.el, { transform: 'translate3d(-0.6px,-93px,0) scale(1.03)' });
    C.layer('st-door.webp'); var one = C.layer('st-door-one.webp', [500, 820, 380, 980]), inside = opening(k, C); k.css(one, op(0));
    RUN.forEach(function (r) { var w = walker(k, C, inside, r[3]); k.add(w.at, [[r[1], at(C, xAt(r, r[1]))], [r[2], at(C, xAt(r, r[2]))]]); w.who.walk(k.add, r[1], r[2], 11); });
    return function (yes) { k.css(one, op(yes ? 1 : 0)); k.css(inside, { visibility: yes ? 'hidden' : 'visible' }); };
  }
  function judge(t) {
    var seen = [], half = false;
    RUN.forEach(function (r) { if (t < r[1] || t > r[2]) return; var x = xAt(r, t); if (x < L0 - HALF * 0.7 || x > R0 + HALF * 0.7) return; seen.push(x); if (x < L0 + HALF || x > R0 - HALF) half = true; });
    if (!seen.length) return [0, 'An empty door. Wait for one person.'];
    if (half) return [0, seen.length > 1 ? 'One of them is half in the wall. Wait.' : 'Half a person. Let them come in.'];
    if (seen.length > 1) return [0, 'Two people. Wait for one.'];
    return [1, 'Kept. This is the photo.'];
  }

  window.PocketStories.stories['door-frame'] = {
    alt: 'A dark hall with a pointed stone doorway that opens on a garden. From close by there is only the garden; from further back the doorway frames it. One person stands in the opening, a dark shape with light on both sides.',
    steps: [
      { h: 'The dark doorway', p: 'A garden, a wall, some trees. Too much of everything.' },
      { h: 'Step back into the dark', p: 'The doorway cuts away the mess and leaves one place to look.' },
      { b: 'E', h: 'Set it for the bright side', p: 'Dark walls fool the camera and the garden turns white. Turn E down until the trees come back.' },
      { h: 'Look at the edges', p: 'Half a person, stuck to the edge. The eye goes straight there. Wait.' },
      { h: 'Now there is air', p: 'One person, light on both sides, and no part of them touches the frame.' },
      { h: 'Set it in the dark', p: 'You have time in there, out of everyone\u2019s way. E starts at 0, then follow the bright side.' }
    ],
    end: {
      task: 'Wait until nobody touches the edge',
      time: { secs: 13, height: 440, alt: 'The dark doorway with the garden behind it. One mark for each person comes out from behind the wall and crosses the opening.', scene: scene, judge: judge },
      out: {
        Morocco: 'Any old gate of the medina, not a guarded one. Stand inside, to one side, in the dark, 3 to 5 m from the opening. Keep three frames where nobody touches the edge.',
        London: 'The Barbican walkways. Stand under one concrete opening, 3 to 5 m back. Keep three frames where nobody touches the edge.'
      },
      lesson: 'Frame within a frame', credit: CREDIT
    },
    build: build
  };
})();
