/*
 * Street story 12: A day in order.
 * Photos of Essaouira by several people on different days; the story says so. Light puts them in order, not a clock: no hour is claimed.
 * Mounir Neddi (CC0): st-day-lane.webp. AbdelaliAITHMID, "A street in essaouira", CC BY-SA 4.0: st-day-arch.webp.
 * Holger Uwe Schmitt, "Ein Schmelztiegel der Kulturen" 09, 11, 14 and 17, CC BY-SA 4.0: st-day-gulls.webp, st-day-wall.webp, st-day-dusk.webp (scaled to lie on the wall photo), st-day-square.webp.
 * Settings: FACTS 9, daytime street; at night with people still.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photos: Mounir Neddi, CC0. AbdelaliAITHMID, \u201cA street in essaouira\u201d, CC BY-SA 4.0. Holger Uwe Schmitt, \u201cEin Schmelztiegel der Kulturen\u201d 09, 11, 14 and 17, CC BY-SA 4.0. Resized, 11 and 14 also cropped, same licences.';
  // the four of your turn, in the order of the light: [file, width, height, [x, y, width], what it shows]
  var DAY = [
    ['st-day-lane.webp', 1245, 1000, [60, 90, 1125], 'A bright lane with lamps on white walls'],
    ['st-day-gulls.webp', 1350, 900, [0, 0, 1350], 'Gulls with long shadows on a golden sea wall'],
    ['st-day-dusk.webp', 1500, 820, [270, 0, 1230], 'The sea wall in blue light, with the first lamps'],
    ['st-day-square.webp', 1350, 900, [0, 0, 1350], 'A square under a dark blue sky, with lit windows']
  ], MIX = [2, 0, 3, 1];

  function build(view, k) {
    var mk = k.mk, add = k.add, fit = mk('div', 'ps-fit', view);
    k.css(fit, { height: '570px' });
    // one photo over the other; each moves a little while it is there
    function photo(src, w, h, t0, t1, from, to, fade) { var lens = mk('div', 'sx-lens', fit), C = S.camera(lens, k, w, h); C.layer(src); if (t0) add(lens, [[t0, op(0), E], [t0 + (fade || 0.34), op(1)]]); add(C.el, [[t0, C.pose.apply(C, from)], [t1, C.pose.apply(C, to)]]); return C; }
    photo('st-day-lane.webp', 1245, 1000, 0, 0.8, [640, 500, 1.0], [600, 420, 1.25]);
    photo('st-day-arch.webp', 1099, 1100, 0.42, 1.8, [560, 560, 1.0], [560, 560, 1.18]);
    photo('st-day-gulls.webp', 1350, 900, 1.42, 2.8, [620, 480, 1.0], [980, 520, 1.12]);
    var W = photo('st-day-wall.webp', 1500, 820, 2.3, 3.4, [980, 410, 1.0], [980, 410, 1.0], 0.22);
    W.layer('st-day-dusk.webp', null, [[2.62, op(0), E], [2.96, op(1)]]);
    photo('st-day-square.webp', 1350, 900, 3.5, 4.4, [360, 450, 1.0], [960, 450, 1.0]);
    // the day in four
    var sheet = mk('div', 'sx-sheet sx-black', fit), tw = 189, th = 126;
    add(sheet, [[4.3, op(0), E], [4.56, op(1)]]);
    DAY.forEach(function (d, i) {
      var box = mk('div', 'sx-neg', sheet); k.css(box, { left: 4 + i % 2 * (tw + 4) + 'px', top: 72 + Math.floor(i / 2) * (th + 4) + 'px', width: tw + 'px', height: th + 'px' });
      S.crop(k, box, d[0], d[1], d[2], d[3], tw); add(box, [[4.4 + i * 0.09, op(0), E], [4.56 + i * 0.09, op(1)]]);
    });
    S.life(fit, k, 4.5, ['f/8', 'C1', 'AUTO1', 'M, 3 m', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  function judge(p) {
    if (p.length < 4) return [0, p.length ? 'Tap all four.' : 'Start with the highest sun.'];
    var o = p.map(function (i) { return MIX[i]; });
    if (o[0] !== 0) return [0, 'Where is the sun highest? Start there.'];
    if (o[1] !== 1) return [0, 'Look for the long shadows. They come next.'];
    if (o[2] !== 2) return [0, 'The darker sky comes last.'];
    return [1, 'Kept. High sun, low sun, blue, lamps.'];
  }

  window.PocketStories.stories['day-order'] = {
    alt: 'Essaouira from bright day to night: a white lane, a dark arch, gulls with long shadows, the sea wall turning from gold to blue, and a square with lit windows. At the end four of the photos lie in order.',
    steps: [
      { h: 'A day in order', p: 'Essaouira, by several photographers on different days. Only the light puts them in order.' },
      { h: 'High sun: go into the shade', p: 'The street outside is glaring. From inside the arch it becomes a stage.' },
      { h: 'Low sun: long shadows', p: 'Every gull has one now, and the wall is gold.' },
      { h: 'The same wall, later', p: 'The gold drains out, blue comes in, and the first lamps answer.' },
      { h: 'Then the lamps', p: 'The windows are brighter than the sky. The day is over.' },
      { h: 'Set it for the day', p: 'When the lamps come on, change three: A to f/2, I to AUTO2, F to S.' }
    ],
    end: {
      task: 'Tap the four in the order of the light',
      pick: { cols: 2, order: true, hint: 'Start with the highest sun.', alt: 'Four photos of Essaouira, mixed up',
        tiles: MIX.map(function (i) { var d = DAY[i]; return { src: d[0], w: d[1], h: d[2], at: d[3], alt: d[4] }; }), judge: judge },
      out: {
        Morocco: 'One day in one town. Take a wide photo in the morning, somebody walking at noon, one in the last sun, and something quiet after dark. Put the four in a row and read them aloud.',
        London: 'One Saturday on one street. Take a wide photo in the morning, somebody walking at noon, one in the last sun, and something quiet after dark. Put the four in a row and read them aloud.'
      },
      lesson: 'Forty frames to nine: put a day in order', credit: CREDIT
    },
    build: build
  };
})();
