/*
 * Street story 5: Dark shapes.
 * Photos: Toubkal4167, "Tizi n Toubkal(1)", CC BY-SA 4.0 (every st-ridge*.webp is made from it, same licence); d26b73, "AfterRainStopped", CC BY 2.0 (st-puddle.webp).
 * In your turn you frame the real people of the ridge photo: st-ridge-near.webp is its middle, 910 x 610 from 490, 110. The two hikers take x 1015 to 1355, the group at the summit 520 to 945.
 * Settings: FACTS 9 (street by day f/8, C1, AUTO1, M), lessons ms-silhouette and st-silhouette (E -1 or lower), ms-reflection (E 0).
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photos: Toubkal4167, \u201cTizi n Toubkal(1)\u201d, CC BY-SA 4.0, resized, also brighter and cropped, same licence. d26b73, \u201cAfterRainStopped\u201d, CC BY 2.0, resized.';

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, fit = mk('div', 'ps-fit', view), A = S.camera(fit, k, 1600, 936);
    css(fit, { height: '570px' });
    A.layer('st-ridge.webp');
    A.layer('st-ridge-bright.webp', null, [[0, op(1)], [0.46, op(1), E], [0.94, op(0)]]);
    add(A.el, [[0, A.pose(1190, 470, 1.12)], [0.4, A.pose(1190, 470, 1.12), E], [1, A.pose(1185, 440, 1.0)], [1.36, A.pose(1185, 440, 1.0), E], [1.86, A.pose(940, 420, 0.72, 195, 292)], [2.36, A.pose(940, 420, 0.72, 195, 292)], [4.3, A.whole(60)], [5, A.whole(60)]]);
    // the puddle: first the street, then the water, then the whole photo turned over
    var over = mk('div', 'sx-over', fit), B = S.camera(over, k, 1600, 1600);
    B.layer('st-puddle.webp');
    add(over, [[2.42, { opacity: 0, transform: 'rotate(0deg)' }, E], [2.62, { opacity: 1, transform: 'rotate(0deg)' }], [3.36, { opacity: 1, transform: 'rotate(0deg)' }, E], [3.92, { opacity: 1, transform: 'rotate(180deg)' }], [4.26, { opacity: 1, transform: 'rotate(180deg)' }, E], [4.46, { opacity: 0, transform: 'rotate(180deg)' }]]);
    add(B.el, [[2.42, B.pose(700, 380, 2.05)], [2.62, B.pose(700, 380, 2.05), E], [2.98, B.pose(690, 800, 1.0)], [4.4, B.pose(690, 800, 1.0)]]);
    var ev = mk('div', 'sx-ev', fit); k.badge('E', ev); var dr = k.drum(ev, ['0', '-1/3', '-2/3', '-1']); add(dr.strip, dr.frames([[0.5, 0, E], [0.92, 3]])); add(ev, [[0.2, op(0), E], [0.36, op(1)], [1.3, op(1), E], [1.44, op(0)]]);
    S.life(fit, k, 4.5, ['f/8', 'C1', 'AUTO1', 'M, 3 m', '-1']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn, in parts of the near cut: the group at the summit and the two hikers with their poles
  var GROUP = [0.033, 0.5], WALK = [[0.577, 0.736], [0.775, 0.951]], TOP = 0.303, FEET = 0.844;
  function judge(f) {
    function share(p) { return Math.max(0, Math.min(f[2], p[1]) - Math.max(f[0], p[0])) / (p[1] - p[0]); }
    var both = share(WALK[0]) === 1 && share(WALK[1]) === 1, tall = f[1] <= TOP && f[3] >= FEET;
    if (both && tall) return [1, 'Kept. Two people, and light between every leg and pole.'];
    if (both) return [0, 'Heads and boots, please. Give them room.'];
    if (share(GROUP) > 0.4) return [0, 'One dark lump. How many people is that?'];
    return [0, 'Somebody is cut in half. Move a little.'];
  }

  window.PocketStories.stories['dark-shapes'] = {
    alt: 'Two hikers on a snowy ridge turn into black shapes as the exposure goes down. Then two people stride past a wide puddle that mirrors them, and the photo turns upside down.',
    steps: [
      { h: 'Dark shapes', p: 'Two hikers with the bright sky behind them. Packs, shorts, socks: you look at their things.' },
      { b: 'E', h: 'Turn it down', p: 'They go black and the sky gets its blue back. Now you look at the walk.' },
      { h: 'A lump, or two people?', p: 'At the summit everybody sticks together. The two hikers have light between legs, arms and poles.' },
      { h: 'Now get low', p: 'Hold the camera a hand above the water. The street doubles.' },
      { h: 'Turn it upside down', p: 'It still makes sense. That is how you know a good puddle.' },
      { h: 'Set it for shapes', p: 'E goes to -1 or lower. For a puddle leave it at 0. Nobody can say who it is, and that is kind.' }
    ],
    end: {
      task: 'Frame the shapes you can count',
      frame: { src: 'st-ridge-near.webp', w: 910, h: 610, fw: 0.47, ratio: 1.25, at: [0.26, 0.5], alt: 'A snowy ridge: a crowd at the summit pyramid on the left, two hikers with poles on the right, with a frame on the photo.', judge: judge },
      out: {
        Morocco: 'The sea wall in Essaouira, from half an hour before sunset. Get low, with people between you and the sky. Keep three shapes with clear legs. Never look at the sun through the optical finder: use the screen.',
        London: 'The South Bank at sunset, about four o\u2019clock in December. After rain, use the puddles. Keep three shapes with clear legs. Never look at the sun through the optical finder: use the screen.'
      },
      lesson: 'Silhouette: a story without a face', credit: CREDIT
    },
    build: build
  };
})();
