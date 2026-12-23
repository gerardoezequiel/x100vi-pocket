/*
 * Street story 11: Nine frames, one keeper.
 * Photo: Holger Uwe Schmitt, "Drehort für viele Filme und Serien". 10, CC BY-SA 4.0; st-angler.webp is 2000 x 1333. The nine frames are cut from it here, the last row starts with the whole photo.
 * Settings: FACTS 9, coast. Evening pass: lesson st-evening-edit (nine at once, then one).
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photo: Holger Uwe Schmitt, \u201cDrehort f\u00fcr viele Filme und Serien\u201d. 10, CC BY-SA 4.0. Resized and cropped, same licence.';
  // [x, y, width] of the photo, three by two; what it shows; what you hear when you keep it
  var N = [
    [[700, 130, 540], 'White houses behind the harbour wall', 'A postcard. Nobody is there.'],
    [[980, 80, 1020], 'Two blue fishing boats', 'Good boats. Who works here?'],
    [[0, 0, 900], 'A boat stacked with coloured crates', 'Lots of colour, and nobody.'],
    [[640, 60, 1360], 'Water, boats and the end of a rod', 'A rod, and nobody holding it.'],
    [[0, 330, 1000], 'Somebody fishing, cut at the feet', 'The feet are cut off, and so are the boats.'],
    [[160, 560, 1080], 'Somebody fishing, with only water behind', 'Who and what. But where are we?'],
    [[0, 0, 2000], 'Somebody fishing on the rocks, with boats and the white town behind', 'Kept. Who, where, and what the hands do.', 1],
    [[390, 780, 360], 'Two hands on a fishing rod', 'Strong hands. They could be anywhere.'],
    [[560, 940, 580], 'A rock', 'A rock. Everybody has one.']
  ], KEEP = 6;

  function build(view, k) {
    var mk = k.mk, add = k.add, fit = mk('div', 'ps-fit', view), A = S.camera(fit, k, 2000, 1333), Q = A.Q;
    k.css(fit, { height: '570px' }); A.layer('st-angler.webp');
    function on(i, t) { var c = N[i][0], s = 390 / (c[2] * Q); return [t, A.pose(c[0] + c[2] / 2, c[1] + c[2] / 3, Math.max(1, s))]; }
    function hold(i, t, u) { return [on(i, t), on(i, u).concat(E)]; }
    add(A.el, [[0, A.pose(480, 800, 1.0)], [0.4, A.pose(480, 800, 1.0), E]].concat(hold(0, 0.62, 0.72), hold(1, 0.9, 1.06), hold(7, 1.3, 1.44), [[1.8, A.whole(155)], [4, A.whole(155), E], [4.5, A.whole(60)], [5, A.whole(60)]]));
    add(A.el, [[1.84, op(1), E], [2.02, op(0)], [4.1, op(0), E], [4.36, op(1)]]);
    // the sheet: nine small ones, then the crosses, then the circle
    var sh = mk('div', 'sx-sheet', fit), TW = 120, TH = 80, L = 7, T = 157;
    function pose(x, y, s) { return { transform: 'translate3d(' + (195 - x * s).toFixed(1) + 'px,' + (285 - y * s).toFixed(1) + 'px,0) scale(' + s + ')' }; }
    function mid(i) { return [L + i % 3 * (TW + 8) + TW / 2, T + Math.floor(i / 3) * (TH + 8) + TH / 2]; }
    add(sh, [[1.8, pose(195, 285, 1)], [2.4, pose(195, 285, 1), E], [2.7, pose(195, mid(1)[1] + 30, 1.0)], [3.4, pose(195, 285, 1), E], [3.96, pose(mid(KEEP)[0] + 62, mid(KEEP)[1] - 20, 1.55)], [4.06, pose(mid(KEEP)[0] + 62, mid(KEEP)[1] - 20, 1.55)]]);
    add(sh, [[1.8, op(0)], [1.86, op(1)], [4.08, op(1), E], [4.3, op(0)]]);
    var n = 0;
    N.forEach(function (f, i) {
      var m = mid(i), box = mk('div', 'sx-neg', sh); k.css(box, { left: m[0] - TW / 2 + 'px', top: m[1] - TH / 2 + 'px', width: TW + 'px', height: TH + 'px' });
      S.crop(k, box, 'st-angler.webp', 2000, 1333, f[0], TW);
      add(box, [[1.8 + i * 0.03, { opacity: 0, transform: 'scale(.86)' }, E], [1.94 + i * 0.03, { opacity: 1, transform: 'scale(1)' }]]);
      if (i === KEEP) return;
      var o = mk('div', 'sx-line sx-cross', sh), l = mk('i', '', o), t = 2.5 + 0.055 * n++;
      k.css(o, { left: m[0] - TW / 2 + 8 + 'px', top: m[1] + TH / 2 - 8 + 'px', width: Math.hypot(TW - 16, TH - 16) + 'px', transform: 'rotate(' + (-Math.atan2(TH - 16, TW - 16) * 180 / Math.PI).toFixed(2) + 'deg)' });
      add(l, [[t, { opacity: 0, transform: 'scaleX(0.001)' }, E], [t + 0.02, { opacity: 1, transform: 'scaleX(0.1)' }, E], [t + 0.12, { opacity: 1, transform: 'scaleX(1)' }]]);
    });
    var c = mk('i', 'sx-circle', sh), q = mid(KEEP); k.css(c, { left: q[0] - 67 + 'px', top: q[1] - 50 + 'px', width: '134px', height: '100px' });
    add(c, [[3.5, { opacity: 0, transform: 'rotate(-8deg) scale(1.4)' }, E], [3.86, { opacity: 1, transform: 'rotate(-8deg) scale(1)' }]]);
    S.life(fit, k, 4.5, ['f/8', 'C5', 'AUTO1', 'M, 3 m', '+2/3']);
    return { resize: k.fitter(view, fit, 570) };
  }

  window.PocketStories.stories['nine-frames'] = {
    alt: 'Somebody is fishing in the harbour of Essaouira. The view tries the town, the boats and the hands. Then nine small frames lie side by side, eight are crossed out, and one is circled.',
    steps: [
      { h: 'Somebody is fishing', p: 'The harbour in Essaouira. What do you point the camera at?' },
      { h: 'Try everything', p: 'The town. The boats. The hands on the rod. Each frame asks a different question.' },
      { h: 'Lay them side by side', p: 'Nine frames, all cut from this one photo. Small like this, you see what each one is about.' },
      { h: 'Cross out the weak ones', p: 'Nobody there. No place. Feet cut off.' },
      { h: 'Circle one', p: 'Who, where, and what the hands do. That is enough. Stop there.' },
      { h: 'Set it for the coast', p: 'Then leave the camera alone and move your feet.' }
    ],
    end: {
      task: 'Keep the one that says who, where and what',
      pick: { cols: 3, hint: 'Tap one frame.', alt: 'Nine frames from one photo of the harbour',
        tiles: N.map(function (f) { return { src: 'st-angler.webp', w: 2000, h: 1333, at: f[0], alt: f[1] }; }),
        judge: function (p) { return p.length ? [N[p[0]][3] || 0, N[p[0]][2]] : [0, 'Choose one first.']; } },
      out: {
        Morocco: 'The harbour in Essaouira. One scene, nine frames: far, near, left, right, low. Ask before you go close. In the evening, look at nine at once and give one a star.',
        London: 'A market stall or a bridge over the Thames. One scene, nine frames: far, near, left, right, low. In the evening, look at nine at once and give one a star.'
      },
      lesson: 'Each evening: choose, do not delete', credit: CREDIT
    },
    build: build
  };
})();
