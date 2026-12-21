/*
 * Story 4: Read a street photo.
 * One photo opened in the order you should look at a street: the stage, the light, the moment, the colour, then A LIFE.
 * Photo: Draceane, "Mesita Mulaje el Jazida a okoli, Marrakes, 2025 (13)", Wikimedia Commons, CC BY-SA 4.0. The line drawing, the light
 * map and the cut-out in img/medina-*.webp are made from it and carry the same licence.
 * Lesson: pages/10c-read-photo.html#read-medina; settings FACTS 9 (strong sun: f/8, C2, AUTO1, M, 0). One difference from the page, checked
 * on the photo: the direct sun is on the LEFT wall (its top and far end); the right wall and the lane are in open shade.
 */
(function () {
  'use strict';
  var BW = 855, BH = 570, Q = BW / 1600; // the photo at the height of the stage; source pixels to stage pixels

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, E = k.EASE;
    var fit = mk('div', 'ps-fit ps-f-fit', view), cam = mk('div', 'ps-f-cam', fit);
    function layer(src, cls, frames) { var i = mk('img', 'ps-f-l ' + (cls || ''), cam); i.alt = ''; i.decoding = 'async'; i.src = k.base + 'img/' + src; if (frames) add(i, frames); return i; }
    function op(a) { return { opacity: a }; }
    layer('medina.webp', '', [[0.1, op(1), E], [0.62, op(0)], [3.36, op(0), E], [3.86, op(1)]]);
    layer('medina-light.webp', '', [[1.36, op(0), E], [1.8, op(1)], [2.3, op(1), E], [2.7, op(0.42)], [3.4, op(0.42), E], [3.8, op(0)]]);
    layer('medina-lines.webp', '', [[0.2, op(0), E], [0.72, op(1)], [1.4, op(1), E], [1.8, op(0.34)], [2.7, op(0.22)], [3.4, op(0.22), E], [3.7, op(0)]]);
    // the two edges of the lane, and the arch they lead to
    function edge(x0, y0, x1, y1, t) {
      var dx = (x1 - x0) * Q, dy = (y1 - y0) * Q, w = mk('div', 'ps-f-edge', cam), l = mk('i', '', w);
      css(w, { left: x0 * Q + 'px', top: y0 * Q + 'px', width: Math.hypot(dx, dy) + 'px', transform: 'rotate(' + (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) + 'deg)' });
      add(l, [[t, { transform: 'scaleX(0)', opacity: 1 }, E], [t + 0.3, { transform: 'scaleX(1)', opacity: 1 }], [1.34, { transform: 'scaleX(1)', opacity: 1 }, E], [1.56, { transform: 'scaleX(1)', opacity: 0 }]]);
    }
    edge(0, 957, 690, 664, 0.6); edge(1600, 937, 905, 668, 0.6);
    var arch = mk('i', 'ps-f-arch', cam); css(arch, { left: 700 * Q + 'px', top: 368 * Q + 'px', width: 190 * Q + 'px', height: 296 * Q + 'px' });
    add(arch, [[0.82, { opacity: 0, transform: 'scale(1.35)' }, E], [1, { opacity: 1, transform: 'scale(1)' }], [1.34, { opacity: 1, transform: 'scale(1)' }, E], [1.56, { opacity: 0, transform: 'scale(1)' }]]);
    // the one person: she steps into the stage in the third look
    var her = { left: 556 * Q + 'px', top: 574 * Q + 'px', width: 176 * Q + 'px', height: 268 * Q + 'px' };
    css(layer('medina-her.webp', 'ps-f-her', [[2.36, op(0), E], [2.72, op(1)]]), her);
    css(layer('medina-her-line.webp', 'ps-f-her', [[2.5, op(0), E], [2.84, op(1)], [3.5, op(1), E], [3.8, op(0)]]), her);

    // the camera over the photo: point of the photo (source pixels), zoom, where it sits on the stage; always fully covered once zoomed
    function pose(x, y, s, tx, ty) {
      var X = tx - x * Q * s, Y = ty - y * Q * s;
      if (s >= 1) { X = Math.min(0, Math.max(390 - BW * s, X)); Y = Math.min(0, Math.max(BH - BH * s, Y)); }
      return { transform: 'translate3d(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px,0) scale(' + s + ')' };
    }
    var S0 = 390 / BW, whole = function (y) { return { transform: 'translate3d(0px,' + y + 'px,0) scale(' + S0.toFixed(4) + ')' }; };
    add(cam, [
      [0, whole(164)], [0.12, whole(161), E],
      [0.8, pose(795, 620, 1.0, 195, 300)], [1.26, pose(795, 600, 1.1, 195, 300), E],
      [1.8, pose(500, 260, 1.22, 215, 230)], [2.24, pose(430, 220, 1.3, 215, 230), E],
      [2.8, pose(645, 700, 1.72, 178, 288)], [3.2, pose(645, 706, 1.86, 178, 288), E],
      [3.86, pose(690, 640, 1.16, 170, 300)], [4.24, pose(700, 640, 1.0, 180, 300), E],
      [4.84, whole(72)], [5, whole(70)]
    ]);

    // the three colours that do the work, taken from the photo
    var chips = mk('div', 'ps-f-chips', fit);
    [['ps-f-c1', 'coat'], ['ps-f-c2', 'walls'], ['ps-f-c3', 'stones']].forEach(function (c, i) {
      var d = mk('span', 'ps-f-chip', chips); mk('i', c[0], d); mk('b', '', d, c[1]);
      add(d, [[3.66 + i * 0.09, { opacity: 0, transform: 'translateY(16px)' }, E], [3.86 + i * 0.09, { opacity: 1, transform: 'translateY(0px)' }], [4.24, { opacity: 1, transform: 'translateY(0px)' }, E], [4.46, { opacity: 0, transform: 'translateY(0px)' }]]);
    });
    // A LIFE, one letter after the other
    var plate = mk('div', 'ps-f-plate', fit);
    [['A', 'f/8'], ['L', 'C2'], ['I', 'AUTO1'], ['F', 'M, 3 m'], ['E', '0']].forEach(function (v, i) {
      var c = mk('span', 'ps-f-cell', plate); k.badge(v[0], c); mk('b', 'ps-f-v', c, v[1]);
      add(c, [[4.5 + i * 0.07, { opacity: 0, transform: 'translateY(22px)' }, E], [4.68 + i * 0.07, { opacity: 1, transform: 'translateY(0px)' }]]);
    });
    return { resize: k.fitter(view, fit, 570) };
  }

  window.PocketStories.stories.photo = {
    alt: 'A photo of a lane between tall orange walls in Marrakesh is opened in layers: first the lines of the empty lane, then the sunlight, then a woman in a dark red coat walking away, then the colours.',
    steps: [
      { h: 'Read a street photo', p: 'A lane in Marrakesh. Four looks, in the order you need them on the street.' },
      { h: 'First, the stage', p: 'Two walls lead to an arch. Nobody is in it yet. You choose this part before anyone comes.' },
      { h: 'Second, the light', p: 'The sun lands only on the top and far end of the left wall. The lane is in soft shade.' },
      { h: 'Third, the moment', p: 'One person, mid-step, left of centre, the coat swinging out. This is what you wait for.' },
      { h: 'Fourth, why it works', p: 'Dark red against orange walls and pale stones. Your eye finds her at once.' },
      { h: 'Now set it: A LIFE', p: 'Strong sun. The stage is ready and so is the camera, so you only have to wait.' }
    ],
    end: {
      h: 'Try it: you are in the lane',
      p: [],
      ask: [ // pages/10c; FACTS 5, 9
        ['What do you choose first?', ['The person', 'The stage', 'The moment'], 1, 'Stage, then light. Then you wait for the moment.'],
        ['Someone walks past, right in front of a lamp post. What do you do?', ['Press now', 'Wait'], 1, 'Wait until the person is clear of the post.'],
        ['Strong sun, in colour. Which look?', ['C2', 'C6', 'C7'], 0, 'C2, with f/8, AUTO1, M and the dial on 0.']
      ],
      hand: [['', 'Set f/8, C2, AUTO1, M, 0.'], ['', 'Take five frames of one sunlit lane, a different person each time.'], ['', 'You pass with two frames where nobody touches a wall or pole.']],
      go: ['Find the four looks yourself', '#/lesson/st-read-medina'], also: ['Next photo: the night square', '#/lesson/st-read-night'],
      small: ['Photo: Draceane, Wikimedia Commons, CC BY-SA 4.0. Resized and cropped; the line, light and cut-out versions are made from it and share its licence.']
    },
    build: build
  };
})();
