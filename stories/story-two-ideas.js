/*
 * Street story 8: Two ideas.
 * Photo: Anass ERRIHANI, "Mount Toubkal in Winter", CC BY-SA 4.0; st-snow.webp and st-snow-near.webp (640, 560, 720 x 500 of 1600 x 1067, sharper) are made from it, same licence.
 * Measured on the photo: the two walkers cover 0.13 percent of it.
 * Test and order of work: lesson ms-juxtaposition. Settings: FACTS 9, snow: f/8, C2, AUTO1, M, +2/3.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photo: Anass ERRIHANI, \u201cMount Toubkal in Winter\u201d, CC BY-SA 4.0. Resized and cropped, same licence.';

  function build(view, k) {
    var mk = k.mk, add = k.add, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1067), Q = C.Q;
    k.css(fit, { height: '570px' });
    C.layer('st-snow.webp'); C.layer('st-snow-near.webp', [640, 560, 720, 500]);
    add(C.ring(878, 892, 210, 140, 'sx-dark'), [[3.7, { opacity: 0, transform: 'scale(1.3)' }, E], [3.94, { opacity: 1, transform: 'scale(1)' }], [4.24, { opacity: 1, transform: 'scale(1)' }, E], [4.36, { opacity: 0, transform: 'scale(1)' }]]);
    // a hand over one half: first the people, then the mountain
    var low = mk('i', 'sx-cover', C.el), high = mk('i', 'sx-cover', C.el), t0 = 742;
    k.css(low, { top: t0 * Q + 'px', height: '400px' }); k.css(high, { top: '-600px', height: 600 + t0 * Q + 'px' });
    add(low, [[1.42, { transform: 'translateY(320px)' }, E], [1.9, { transform: 'translateY(0px)' }], [2.42, { transform: 'translateY(0px)' }, E], [2.78, { transform: 'translateY(320px)' }]]);
    add(high, [[2.5, { transform: 'translateY(-420px)' }, E], [2.92, { transform: 'translateY(0px)' }], [3.36, { transform: 'translateY(0px)' }, E], [3.72, { transform: 'translateY(-420px)' }]]);
    add(C.el, [[0, C.pose(872, 885, 2.9)], [0.36, C.pose(872, 885, 2.8), E], [0.96, C.pose(900, 533, 1.0)], [4.25, C.pose(900, 533, 1.0), E], [4.84, C.whole(60)], [5, C.whole(60)]]);
    S.life(fit, k, 4.5, ['f/8', 'C2', 'AUTO1', 'M', '+2/3']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn, in parts of the near cut: the two walkers and the big stone
  var A = [0.231, 0.264], B = [0.386, 0.433], STONE = [0.725, 0.972], TOP = 0.572, FEET = 0.756;
  function judge(f) {
    function inside(p) { return f[0] <= p[0] - 0.02 && f[2] >= p[1] + 0.02; }
    function cut(p) { return (f[0] > p[0] - 0.02 && f[0] < p[1]) || (f[2] > p[0] && f[2] < p[1] + 0.02); }
    var row = f[1] <= TOP && f[3] >= FEET, some = f[3] > TOP && f[1] < FEET, two = inside(A) && inside(B) && row, s = Math.max(0, Math.min(f[2], STONE[1]) - Math.max(f[0], STONE[0])) / (STONE[1] - STONE[0]);
    if ((cut(A) || cut(B)) && some || (inside(A) || inside(B)) && some && !row) return [0, 'Too tight: somebody sticks to the edge.'];
    if (two && s >= 0.7) return [1, 'Kept. Small people, big stone.'];
    if (two) return [0, s > 0.2 ? 'Half a stone. Give it more room.' : 'Only a walk. Where is the other idea?'];
    if (s >= 0.7) return [0, 'Only a stone. It needs somebody small.'];
    return [0, 'One idea so far. It needs two.'];
  }

  window.PocketStories.stories['two-ideas'] = {
    alt: 'Two people walk across snow. The view steps back and they become tiny under the rocks of Toubkal. A dark cover hides first the people, then the mountain, and each time the photo loses its meaning.',
    steps: [
      { h: 'Two ideas', p: 'Two people on a walk. Nothing special.' },
      { h: 'Step back', p: 'They fill one thousandth of the photo, and now it is about how small we are.' },
      { h: 'Hide the people', p: 'A postcard. Cold and pretty, and nobody is there.' },
      { h: 'Hide the mountain', p: 'A walk. Nobody would stop to look.' },
      { h: 'Together they argue', p: 'Find the half that stands still first: a mountain, a poster, a statue. Then wait for the other half.' },
      { b: 'E', h: 'Set it for snow', p: 'Snow fools the camera and turns grey. E at +2/3 keeps it white.' }
    ],
    end: {
      task: 'Make a frame that needs both halves',
      frame: { src: 'st-snow-near.webp', w: 720, h: 500, fw: 0.72, ratio: 0.62, at: [0.37, 0.36], alt: 'Two small walkers on the snow and one very big stone, with a frame on the photo.', judge: judge },
      out: {
        Morocco: 'The new town in Marrakesh, Gueliz. Find a big sign or a statue first. Then wait for the person who answers it. Keep one frame that needs both.',
        London: 'Oxford Street, or a bus stop with a big poster. Wait for the person who answers the poster by accident. Keep one frame that needs both.'
      },
      lesson: 'Juxtaposition: two things that argue', credit: CREDIT
    },
    build: build
  };
})();
