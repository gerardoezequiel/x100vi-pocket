/*
 * Street story 6: Ask first.
 * Photo: the souk photo by the Commons user named in CREDIT, CC BY-SA 4.0. st-market.webp starts below the shoulders: the seller's face is not in the app.
 * Words, spelling and sound: data/phrases.json (peace, one-photo, no-thanks, yes, thanks), Darija. Order and manners: lessons st-pe-phrases and st-mo-portraits.
 * Settings: FACTS 9, one person by day: f/4, C1, AUTO1, C with Fn2, 0.
 */
(function () {
  'use strict';
  var S = window.PocketStories.street, op = S.op, E = S.EASE;
  var CREDIT = 'Photo: \u0645\u0635\u0637\u0641\u0649 \u0645\u0644\u0648, \u201cA Moroccan traditional market called Souk\u201d, CC BY-SA 4.0. Cropped and resized, same licence. The face of the seller is left out.';

  function word(k, fit, cls, text, sound, frames) { var d = k.mk('div', 'sx-word on ' + cls, fit); k.mk('b', '', d, text); k.mk('span', '', d, sound); var y = cls.indexOf('mine') > 0 ? 18 : -18; k.add(d, [[frames[0], { opacity: 0, transform: 'translateY(' + y + 'px)' }, E], [frames[1], { opacity: 1, transform: 'translateY(0px)' }], [frames[2], { opacity: 1, transform: 'translateY(0px)' }, E], [frames[3], { opacity: 0, transform: 'translateY(0px)' }]]); return d; }

  function build(view, k) {
    var mk = k.mk, add = k.add, fit = mk('div', 'ps-fit', view), C = S.camera(fit, k, 1600, 1140);
    k.css(fit, { height: '570px' });
    C.layer('st-market.webp');
    add(C.el, [[0, C.pose(560, 900, 1.42)], [0.36, C.pose(560, 900, 1.42), E], [0.92, C.pose(900, 420, 1.04)], [2.36, C.pose(960, 420, 1.1), E], [2.9, C.pose(960, 420, 1.1)], [3.36, C.pose(960, 420, 1.1), E], [3.9, C.pose(1030, 400, 2.0)], [4.25, C.pose(1030, 400, 1.9), E], [4.84, C.whole(48)], [5, C.whole(46)]]);
    add(mk('i', 'sx-full sx-black', C.el), [[2.5, op(0), E], [2.82, op(0.84)], [3.36, op(0.84), E], [3.6, op(0)]]);
    word(k, fit, 'sx-mine', 'Salamu alaykum', 'sa-laa-mu a-lay-kum', [0.6, 0.8, 1.38, 1.54]);
    word(k, fit, 'sx-theirs', 'Wa alaykum salam', 'wa a-lay-kum sa-laam', [0.82, 0.98, 1.38, 1.54]);
    word(k, fit, 'sx-mine', 'Mumkin tswira?', 'mum-kin t-swee-ra', [1.6, 1.8, 2.4, 2.56]);
    word(k, fit, 'sx-theirs', 'La, shukran', 'la, shook-ran', [2.62, 2.84, 3.36, 3.5]);
    word(k, fit, 'sx-theirs', 'Iyeh', 'ee-yeh', [3.62, 3.84, 4.24, 4.4]);
    S.life(fit, k, 4.5, ['f/4', 'C1', 'AUTO1', 'C, Fn2', '0']);
    return { resize: k.fitter(view, fit, 570) };
  }

  function look(x, y, s) { return { transform: 'translate3d(' + (195 - x * 0.5 * s).toFixed(1) + 'px,' + (170 - y * 0.5 * s).toFixed(1) + 'px,0) scale(' + s + ')' }; }
  function scene(find, k) { var C = S.camera(k.mk('div', 'sx-fit', find), k, 1600, 1140, 'sx-slide'); C.layer('st-market.webp'); return C.el; }

  window.PocketStories.stories['ask-first'] = {
    alt: 'A vegetable stall on the ground: beans, carrots and figs, and the arm of a seller at work. Words appear in Darija: a greeting and its answer, the question for a photo, a no, and a yes.',
    steps: [
      { h: 'Ask first', p: 'You want this photo. Keep the camera down: the first thing they see is you.' },
      { h: 'Say hello', p: 'Peace be with you. Wait for the answer. Buy something if you can.' },
      { h: 'Then ask', p: 'A photo? Point at the camera and wait where you are. In the Atlas villages say yat tswira.' },
      { h: 'No is an answer', p: 'They say no. Say shukran, smile and walk on. Do not ask twice.' },
      { h: 'Yes can be small', p: 'The hands, not the face? The hands are enough. They show the work.' },
      { h: 'Set it before you speak', p: 'Then nobody waits for your camera. Take one, show it to them, and say shukran.' }
    ],
    end: {
      task: 'Get a yes, or take a no',
      talk: {
        height: 340, alt: 'Two market stalls. At the first one you see figs and beans, at the second one hands among the beans.', scene: scene, near: look(1030, 392, 1.95), keep: 'Kept. Now show them the photo.',
        words: [['Salamu alaykum', 'hello'], ['Mumkin tswira?', 'may I take a photo?'], ['Shukran', 'thank you']], order: [1, 2, 0], reply: { hello: 'Wa alaykum salam', no: 'La, shukran', yes: 'Iyeh' },
        stalls: [{ at: look(330, 850, 1.2), says: 'no' }, { at: look(1040, 430, 1.2), says: 'yes' }]
      },
      out: {
        Morocco: 'Rahba Kedima in Marrakesh, or the fish stalls in Essaouira. Greet and ask three grown-ups today. One yes is a good day. Show them the photo.',
        London: 'Ridley Road or Borough Market. Buy something first, then ask three traders. One yes is a good day. Show them the photo.'
      },
      lesson: 'Ask first: phrases and consent', credit: CREDIT
    },
    build: build
  };
})();
