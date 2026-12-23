/*
 * Street story 7: Watch the hands.
 * Photo: Juan Antonio Segal, "Fishermen in Essaouira", CC BY 2.0. st-hands-near.webp is a sharper cut of the middle (400, 440, 700 x 420 of 1600 x 1067).
 * The teapot is a drawing (street.js, pour). A gesture has a peak, and it repeats: lessons ms-gesture and st-gesture. Settings: FACTS 9, street by day.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photo: Juan Antonio Segal, \u201cFishermen in Essaouira\u201d, CC BY 2.0. Resized and cropped. The teapot is drawn.';

  function build(view, k) {
    var mk = k.mk, add = k.add, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1067);
    k.css(fit, { height: '570px' });
    C.layer('st-hands.webp'); C.layer('st-hands-near.webp', [400, 440, 700, 420]);
    add(mk('i', 'sx-full sx-black', C.el), [[2.44, op(0), E], [2.8, op(0.5)], [3.4, op(0.5)], [3.7, op(0)]]);
    add(C.el, [[0, C.pose(480, 520, 1.0)], [0.36, C.pose(480, 520, 1.0), E], [0.92, C.pose(740, 640, 1.26)], [1.36, C.pose(740, 640, 1.26), E], [1.92, C.pose(935, 585, 2.7)], [2.36, C.pose(935, 585, 2.7), E], [2.9, C.pose(740, 640, 1.26)], [4.4, C.pose(740, 640, 1.26)], [4.41, C.whole(60)], [5, C.whole(60)]]);
    add(mk('b', 'sx-verb', fit, 'carry'), [[2.56, { opacity: 0, transform: 'translateX(-40px)' }, E], [2.84, { opacity: 1, transform: 'translateX(0px)' }], [3.34, { opacity: 1, transform: 'translateX(0px)' }, E], [3.5, { opacity: 0, transform: 'translateX(0px)' }]]);
    var panel = mk('div', 'sx-panel', fit), p = S.pour(k, panel, 104, 520, 330);
    add(panel, [[3.4, op(0), E], [3.58, op(1)], [4.4, op(1), E], [4.56, op(0)]]);
    p.set(add, [[3.5, 0, 'cubic-bezier(0.3, 0, 0.3, 1)'], [3.92, 1], [4.12, 1, 'cubic-bezier(0.6, 0, 0.7, 1)'], [4.4, 0.35]]);
    S.life(fit, k, 4.56, ['f/8', 'C1', 'AUTO1', 'M, 3 m', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  // your turn: the pot pours twice; [from, top reached, top left, down]
  var RUN = [[0.05, 0.25, 0.31, 0.46], [0.55, 0.74, 0.81, 0.96]], UP = 'cubic-bezier(0.3, 0, 0.3, 1)', DOWN = 'cubic-bezier(0.6, 0, 0.7, 1)';
  function scene(find, k) {
    var fit = k.mk('div', 'sx-fit', find), panel = k.mk('div', 'sx-panel', fit), p = S.pour(k, panel, 104, 372, 250), f = [[0, 0]];
    RUN.forEach(function (r) { f.push([r[0], 0, UP], [r[1], 1], [r[2], 1, DOWN], [r[3], 0]); }); f.push([1, 0]); p.set(k.add, f);
    k.css(panel, { left: '-300px', width: '990px' }); k.css(p.el, { left: '404px' });
    return function () { };
  }
  function judge(t) {
    var i, r;
    for (i = 0; i < RUN.length; i++) {
      r = RUN[i]; if (t < r[0] || t > r[3]) continue;
      if (t < r[1] - 0.045) return [0, 'Early. The pot is still going up.'];
      if (t <= r[2] + 0.03) return [1, 'Kept. It stood still for you.'];
      return [0, i ? 'Late. It is on its way down.' : 'Late. Wait: they always pour again.'];
    }
    return [0, 'Nothing yet. Watch the pot.'];
  }

  window.PocketStories.stories.hands = {
    alt: 'Two fishermen seen from behind carry a crate of fish between them. The view comes closer, from the men to the crate and to one hand. Then a drawn teapot rises high above a glass, and the stream of tea grows long.',
    steps: [
      { h: 'Watch the hands', p: 'Two men in Essaouira. You read the shirt first. Everybody does.' },
      { h: 'Come closer', p: 'No shirt number, no heads. Now you feel the weight between them.' },
      { h: 'Closer still', p: 'One hand, one crate, the fish. The whole story fits in here.' },
      { h: 'Find the verb', p: 'A photo needs a verb. If you can say it in one word, the picture works.' },
      { h: 'A gesture has a top', p: 'The pot goes up, stands still and comes down. Press while it stands still.' },
      { h: 'Set it, then watch one hand', p: 'Gestures come back. Watch the first one, and photograph the second.' }
    ],
    end: {
      task: 'Press at the top of the pour',
      time: { secs: 11, height: 400, gone: 'The glass is full. There is always another one.', alt: 'A drawn teapot pours tea into a small glass. It rises, stops and comes down, twice.', scene: scene, judge: judge },
      out: {
        Morocco: 'A tea stall or a fish seller, after a greeting and a yes. Watch one pour or one throw. Then photograph the next three. Keep two with the hand at its top.',
        London: 'Ridley Road or Borough Market. Buy something first. Watch one hand, not the crowd. Keep two photos with the hand at its top.'
      },
      lesson: 'Gesture: the hand tells the story', credit: CREDIT
    },
    build: build
  };
})();
