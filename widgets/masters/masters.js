/* X100VI Pocket: masters course: the photographers and the styles. Original drawings only: each shows an idea, never a copy of a famous picture.
   window.PocketWidgets.mastersMaster  who they were, one drawn scene of the signature move, links to the real pictures, how to try it.
   Needs seeing.js from the same folder and loads it when it is missing. CSS: masters.css. */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {}), here = (document.currentScript && document.currentScript.src || 'widgets/masters/masters.js').replace(/[^\/]*$/, ''), wait = null;
  function need() {
    if (window.PocketMasters && window.PocketMasters.kit) { scenes(); return Promise.resolve(); }
    if (!wait) wait = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = here + 'seeing.js'; s.onload = function () { scenes(); ok(); }; s.onerror = function () { wait = null; no(new Error('masters: seeing.js')); }; document.head.appendChild(s); });
    return wait;
  }
  var made = false;
  function scenes() {
    if (made) return; made = true;
    var M = window.PocketMasters, S = M.scenes, K = M.kit, v = K.v, rect = K.rect, path = K.path, circ = K.circ, set = K.set, at = K.at, fig = K.fig, line = K.line, num = K.num, ring = K.ring, lerp = K.lerp, clamp = K.clamp, mix = K.mix, P = K.P;
    K.F.sit = [['M-14 -26 L-12 -52 Q-6 -62 4 -58 L8 -40 L10 -28 Z'], ['M-14 -30 L16 -32 Q21 -31 20 -26 L19 -3 L27 0 L12 0 L12 -20 L-14 -20 Z'], ['M1 -62 L8 -62 L7 -54 L-1 -54 Z'], ['o', 6, -67, 7.2]];
    function own(id, sc) { sc.master = true; S[id] = sc; }
    function tint(g, c) { g.querySelectorAll('path,circle').forEach(function (e) { if (e.getAttribute('fill') !== 'none') e.setAttribute('fill', c); if (e.getAttribute('stroke')) e.setAttribute('stroke', c); }); return g; }

    /* Cartier-Bresson: the stage is ready, one shape is missing. Seen from above. */
    own('hcb', {
      name: 'Build the stage, then wait', alt: 'A square seen from a balcony: a round fountain, a sharp diagonal shadow, and a person with an umbrella who crosses.',
      task: 'You are on a balcony. The stage is built: a circle, a diagonal, a wedge of light. Wait for the shape that answers the circle.',
      controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.04, n: 70, play: 5200 }], best: [0.62],
      pos: function (t) { return [388 - 330 * t, 40 + 172 * t]; },
      build: function () {
        var me = this, br = v('g', null, [circ(5, 7, 26, '#000', { opacity: 0.28 }), circ(0, 0, 25, '#1E1B18'), path('M0 0 L0 -25 M0 0 L22 -13 M0 0 L22 13 M0 0 L0 25 M0 0 L-22 13 M0 0 L-22 -13', 'none', { stroke: '#5A5046', 'stroke-width': 1.6 }), circ(0, 0, 2.6, '#E9E1D0')]), leg = path('M-20 12 L-33 21 M-14 20 L-20 34', 'none', { stroke: '#1E1B18', 'stroke-width': 6, 'stroke-linecap': 'round' });
        var grid = ''; for (var i = -6; i < 12; i++) grid += 'M' + (i * 40) + ' 0 L' + (i * 40 + 90) + ' 240 M0 ' + (i * 30) + ' H360 ';
        return { els: [rect(0, 0, 360, 240, '#DCC9A0'), path(grid, 'none', { stroke: '#C5AF82', 'stroke-width': 1.5 }), path('M0 0 H214 L64 240 H0 Z', '#4A4138'), path('M360 150 V240 H296 Z', '#4A4138'), circ(84, 74, 46, '#8E7E66'), circ(84, 74, 37, '#5E7F8A'), circ(84, 74, 9, '#C9B892'), v('g', null, [leg, br])],
          draw: function (q) { var p = me.pos(q[0]); set(leg.parentNode, { transform: 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')' }); },
          marks: function (q) { var p = me.pos(q[0]); return [ring(84, 74, 50), ring(p[0], p[1], 30), line('M214 2 L66 238', '4 4'), num(1, 84, 74), num(2, p[0] + 36, p[1] - 20), num(3, 196, 60)]; } };
      },
      judge: function (q) { var t = q[0]; return t < 0.34 ? [0, 'The stage is still empty on that side. He would keep waiting.'] : t < 0.52 ? [0, 'Close. The umbrella is drifting along the top edge; let it come down into the light.'] : t > 0.72 ? [0, t > 0.84 ? 'Gone. The umbrella is in the shadow or out of the frame.' : 'Late. It touches the shadow line, and two shapes become one.'] : [1, 'Kept. The second circle answers the first.']; },
      why: ['The fountain was always there: a heavy circle in the dark corner.', 'The umbrella repeats the circle, small, in the opposite corner, in full light.', 'The diagonal keeps them apart. He built this first and pressed last.']
    });

    /* Fan Ho: a tall lane, a wedge of light, and a hard crop */
    own('fanho', {
      name: 'Wait, then crop hard', alt: 'A tall lane between dark walls. A beam of light falls into it. A small dog walks through.',
      task: 'Wait until the whole dog is in the beam. Then crop hard, but keep the whole beam.',
      controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.05, n: 60, play: 5000 }, { label: 'Crop', a: 'Whole frame', b: 'Thin strip', start: 0, n: 40 }], best: [0.5, 0.7],
      // Where the dog is, and half the width of the strip. Both jump across each limit, so no step looks right and says no.
      x: function (t) { var n = t * 60; return n < 24.5 ? 60 + 86 * n / 24 : n < 35.5 ? 180 + (n - 30) * 2.6 : 214 + 86 * (n - 36) / 24; },
      w: function (t) { var n = t * 40; return n < 19.5 ? 180 - 80 * n / 19 : n < 32.5 ? 86 - 38 * (n - 20) / 12 : 36 - 2 * (n - 33); },
      dog: function (c, run) {
        function leg(d) { return path(d, 'none', { stroke: c, 'stroke-width': 3.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); }
        return v('g', null, [leg('M-23 -23 C-29 -27 -31 -34 -27 -40')].concat((run ? ['M10 -16 L20 -13 L29 -7', 'M8 -15 L15 -9 L23 -3', 'M-19 -17 L-28 -11 L-37 -6', 'M-20 -18 L-32 -15 L-42 -12'] : ['M10 -16 L12 -8 L17 -1.5', 'M7 -15 L4 -8 L1 -1.5', 'M-19 -17 L-15 -9 L-12 -1.5', 'M-20 -18 L-24 -9 L-26 -1.5']).map(leg),
          path('M-24 -25 Q-8 -24 4 -27 Q9 -30 12 -37 L12.5 -44 L18 -38 Q22 -37.5 23.6 -34 L30 -32 Q31.4 -28.6 28 -27.6 L21 -27 Q18 -22 15 -18 L13 -12.5 Q2 -12 -10 -16 L-17 -12 Q-27 -14 -26 -21 Z', c)));
      },
      build: function (id) {
        var me = this, beam = 'M162 0 L198 0 L224 240 L136 240 Z', clip = v('clipPath', { id: id }, [path(beam)]), dark = me.dog('#7A6A58'), lit = me.dog('#0D0B0A'), sh = path('M-20 -2 H14 L19 6 H-24 Z', '#A8925F');
        var l = rect(-200, 0, 200, 240, '#000', { opacity: 0.86 }), r = rect(360, 0, 200, 240, '#000', { opacity: 0.86 }), e1 = rect(0, 0, 2, 240, '#FFFDFA'), e2 = rect(0, 0, 2, 240, '#FFFDFA'), WIN = '#4A3E32';
        return { els: [v('defs', null, [clip]), rect(0, 0, 360, 240, '#2B241E'), path('M0 228 L106 190 H254 L360 228 V240 H0 Z', '#3A3028'), path('M0 0 H124 L106 190 L0 228 Z', '#191512'), path('M360 0 H236 L254 190 L360 228 Z', '#1E1915'), rect(46, 34, 45, 66, WIN), rect(54, 134, 37, 46, WIN), rect(269, 48, 46, 80, WIN), path('M162 0 H198 L218.6 190 H141.4 Z', '#B9A67C'), path('M141.4 190 H218.6 L224 240 H136 Z', '#F5E9C6'), dark, v('g', { 'clip-path': 'url(#' + id + ')' }, [sh, lit]), l, r, e1, e2],
          draw: function (q) { var x = me.x(q[0]), w = me.w(q[1]); [dark, lit, sh].forEach(function (e) { at(e, x, 214, 0.68); }); set(l, { x: 180 - w - 200 }); set(r, { x: 180 + w }); set(e1, { x: 180 - w - 1, opacity: w < 175 ? 1 : 0 }); set(e2, { x: 180 + w - 1, opacity: w < 175 ? 1 : 0 }); },
          marks: function (q) { var x = me.x(q[0]); return [line('M161 4 L137 236 M199 4 L223 236', '4 4'), num(1, 180, 44), num(2, x, 164), num(3, (180 - me.w(q[1])) / 2, 116)]; } };
      },
      judge: function (q) { var x = this.x(q[0]), w = this.w(q[1]); if (x < 160) return [0, 'Too early. The dog is not all in the light yet.']; if (x > 200) return [0, 'Too late. The dog is not all in the light any more. Go earlier.']; if (w > 92) return [0, 'Good moment. But the windows add nothing. Crop them away.']; if (w < 42) return [0, 'Too thin: the crop cuts into the beam. Leave it whole.']; return [1, 'Kept. A tall strip, one beam, one small dog.']; },
      why: ['The beam is the subject. It was there before anyone came.', 'The dog is tiny, so the light looks huge.', 'The crop throws away more than half of the frame. Your 40 megapixels allow it.']
    });

    /* Vivian Maier: camera at the waist */
    own('maier', {
      name: 'Shoot from the waist', alt: 'A person on a pavement seen from two heights: from eye level the head is lost in shop signs, from the waist it stands on the sky.',
      task: 'At eye level the head is lost among signs. Lower the camera to your waist and watch the head rise.',
      controls: [{ label: 'Camera height', a: 'Eye', b: 'Waist', start: 0, n: 50 }, { label: 'Step closer', a: 'Far', b: 'Close', start: 0.1, n: 40 }], best: [0.92, 0.7],
      build: function () {
        var me = this, back = v('g', null, [rect(-60, -260, 150, 400, '#8C8272'), rect(96, -170, 84, 310, '#A79C88'), rect(300, -230, 140, 370, '#7A7164'), rect(180, 30, 120, 60, '#8C8272'), rect(-40, 22, 118, 28, '#E9E1D0'), path('M-28 36 H66', 'none', { stroke: '#5B5348', 'stroke-width': 7, 'stroke-dasharray': '14 6' }), rect(100, 40, 76, 24, '#E9E1D0'), path('M108 52 H168', 'none', { stroke: '#5B5348', 'stroke-width': 6, 'stroke-dasharray': '10 5' }), rect(306, 14, 70, 30, '#E9E1D0'), path('M180 -14 H300 V34 H180 Z', '#6B6255'), rect(188, -8, 104, 24, '#E9E1D0'), path('M196 4 H284', 'none', { stroke: '#5B5348', 'stroke-width': 8, 'stroke-dasharray': '16 6' })]), floor = rect(-20, 0, 400, 300, '#B9AE9A'), who = v('g', null, [fig('stand', '#1E1B18'), path('M-14 -98 Q0 -108 14 -98 L18 -95 L-18 -95 Z', '#1E1B18'), path('M12 -58 L21 -58 L23 -40 L11 -40 Z', '#4A4138')]);
        return { els: [rect(0, 0, 360, 240, '#DAD6CC'), back, floor, who],
          draw: function (q) { var t = q[0], h = lerp(82, 186, t), s = lerp(1.15, 2.05, q[1]); set(back, { transform: 'translate(0 ' + (h - 34 - 12 * t).toFixed(1) + ')' }); set(floor, { y: h.toFixed(1) }); at(who, 236, h + lerp(s * 93, s * 52, t), s); },
          marks: function (q) { var h = lerp(82, 186, q[0]), s = lerp(1.15, 2.05, q[1]), y = h + lerp(s * 93, s * 52, q[0]); return [ring(236, y - 92 * s, 11 * s), line('M6 ' + h + ' H354', '4 4'), num(1, 236 + 11 * s + 16, clamp(y - 92 * s, 16, 200)), num(2, 30, h), num(3, 150, 212)]; } };
      },
      valueText: function (q, i) { return i === 0 ? (q[0] < 0.3 ? 'Eye level' : q[0] < 0.75 ? 'Chest' : 'Waist') : null; },
      judge: function (q) { if (q[0] < 0.75) return [0, q[0] < 0.3 ? 'Seen from above, with letters behind the hat. An ordinary snapshot.' : 'Lower. The head is still in the shop signs.']; if (q[1] < 0.42) return [0, 'The height is right. Now two steps closer: the person should tower.']; return [1, 'Kept. A stranger looks like a monument.']; },
      why: ['The head stands on plain sky, above the signs.', 'The horizon is low, at waist height, so the person looks tall and important.', 'Your own face stays free. You can smile, and people see who is photographing them.']
    });

    /* Helen Levitt: a theatre on the steps */
    own('levitt', {
      name: 'The street as a theatre', alt: 'Three grown-ups on the steps of a house: one leans on the rail, one sits, one stands. They talk with their hands.',
      task: 'Three neighbours on the steps. Wait until all three are doing something, and nobody looks at you.',
      controls: [{ label: 'Wait', a: 'Now', b: 'A minute later', start: 0, n: 90, play: 7000 }], best: [0.7],
      act: function (t) { function up(a, b, c, d) { return t < a || t > d ? 0 : t < b ? (t - a) / (b - a) : t > c ? 1 - (t - c) / (d - c) : 1; } return [Math.max(up(0.1, 0.2, 0.3, 0.38), up(0.56, 0.64, 0.8, 0.9)), Math.max(up(0.26, 0.34, 0.44, 0.5), up(0.6, 0.66, 0.78, 0.86)), up(0.62, 0.68, 0.76, 0.84), t > 0.42 && t < 0.56 ? 1 : 0]; },
      build: function () {
        var me = this, C = '#1E1B18', a1 = path('', 'none', { stroke: C, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), a2 = path('', 'none', { stroke: '#6B4A3A', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), a3 = path('', 'none', { stroke: '#39444A', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), eye = v('g', null, [circ(261, 77, 1.5, '#F3EFE6'), circ(267, 77, 1.5, '#F3EFE6')]);
        var one = at(fig('stand', C), 78, 212, 1.12), two = tint(at(fig('sit', C), 176, 186, 1.2), '#6B4A3A'), thr = tint(at(fig('stand', C), 264, 160, 0.92), '#39444A');
        return { els: [rect(0, 0, 360, 240, '#B08A6A'), rect(0, 0, 360, 16, '#8E6C52'), rect(214, 28, 96, 132, '#3A2C24'), rect(222, 36, 38, 124, '#4B392E'), rect(264, 36, 38, 124, '#4B392E'), rect(24, 40, 62, 84, '#3A2C24'), rect(24, 80, 62, 4, '#B08A6A'), rect(196, 160, 132, 26, '#D8CBB4'), rect(140, 186, 188, 26, '#C9BBA2'), rect(84, 212, 276, 28, '#B9AA90'), rect(0, 212, 84, 28, '#9C8D76'), one, two, thr, a1, a2, a3, eye],
          draw: function (q) { var a = me.act(q[0]); function j(e, sx, sy, r, u, l1, l2) { set(e, { d: 'M' + sx + ' ' + sy + ' L' + (r[0]).toFixed(1) + ' ' + r[1].toFixed(1) + ' L' + u[0].toFixed(1) + ' ' + u[1].toFixed(1) }); }
            j(a1, 90, 126, [lerp(97, 112, a[0]), lerp(150, 124, a[0])], [lerp(94, 124, a[0]), lerp(172, 92, a[0])]); j(a2, 183, 120, [lerp(196, 204, a[1]), lerp(134, 112, a[1])], [lerp(198, 214, a[1]), lerp(150, 84, a[1])]); j(a3, 253, 92, [lerp(247, 236, a[2]), lerp(110, 84, a[2])], [lerp(250, 226, a[2]), lerp(128, 62, a[2])]); set(eye, { opacity: a[3] }); },
          marks: function () { return [line('M124 92 L214 84 L226 62', '4 4'), num(1, 124, 70), num(2, 206, 60), num(3, 330, 60)]; } };
      },
      judge: function (q) { var a = this.act(q[0]), n = (a[0] > 0.8) + (a[1] > 0.8) + (a[2] > 0.8); if (a[3]) return [0, 'One of them looks at you, and the play stops. Smile, lower the camera, wait until they forget you.']; return n === 3 ? [1, 'Kept. Three hands, one conversation.'] : [0, ['Three people standing about. No verb yet.', 'One hand is talking, two are asleep.', 'Two of three. Almost. Stay.'][n]]; },
      why: ['The hands make a line you can follow, from one person to the next.', 'Each person does something different: that is a scene, not a group photo.', 'Nobody looks at the camera. They are busy with each other.']
    });

    /* Saul Leiter: through the wet window */
    own('leiter', {
      name: 'Through things', alt: 'A fogged window with one clear streak. Outside: snow, a yellow cab and a person with a red umbrella.',
      task: 'Do not wipe the window. Move until the clear streak finds the red umbrella, then go closer and let the fog fill the rest.',
      controls: [{ label: 'Move sideways', a: 'Left', b: 'Right', start: 0.08, n: 60 }, { label: 'Step closer', a: 'Whole window', b: 'Glass fills it', start: 0, n: 40 }], best: [0.6, 0.85],
      sx: function (t) { return 60 + 240 * t; },
      build: function (id) {
        var me = this, hole = path(''), clip = v('clipPath', { id: id }, [hole]);
        function street(k) { return [rect(0, 0, 360, 240, k ? '#D9DBD6' : '#A9AFAD'), rect(0, 0, 360, 96, k ? '#6E625A' : '#8F908B'), rect(30, 20, 50, 60, k ? '#4C433D' : '#858580'), rect(250, 20, 70, 60, k ? '#4C433D' : '#858580'), path('M0 150 H96 L108 128 H172 L186 150 H196 V178 H0 Z', k ? '#E0A92E' : '#B8AD8E'), rect(0, 176, 360, 64, k ? '#EEEDE8' : '#B7BCB9'), at(tint(fig('brolly', '#1E1B18'), k ? '#2A2624' : '#8A8D8B'), 212, 206, 1.05), at(v('g', null, [path('M-30 -92 Q-26 -116 4 -118 Q32 -116 36 -92 Q28 -97 22 -92 Q12 -98 3 -92 Q-8 -98 -15 -92 Q-22 -97 -30 -92 Z', k ? '#C0291F' : '#A58A86')]), 212, 206, 1.05)]; }
        var drops = v('g', { fill: '#C9CFCC', opacity: 0.8 }); [[40, 60, 3], [88, 30, 2], [120, 108, 4], [66, 150, 3], [300, 48, 3], [330, 120, 4], [286, 190, 3], [150, 210, 3], [20, 200, 2], [250, 26, 2]].forEach(function (d) { drops.appendChild(circ(d[0], d[1], d[2], '#C9CFCC')); });
        var world = v('g', null, street(0).concat([v('g', { 'clip-path': 'url(#' + id + ')' }, street(1)), drops])), frame = path('M-40 -40 H400 V280 H-40 Z M22 18 H338 V222 H22 Z', '#2B2622', { 'fill-rule': 'evenodd' }), bar = rect(176, 18, 6, 204, '#2B2622');
        return { els: [v('defs', null, [clip]), v('g', null, [world, frame, bar])],
          draw: function (q) { var x = me.sx(q[0]), s = 1 + 0.55 * q[1]; set(hole, { d: 'M' + (x - 24) + ' 0 Q' + (x - 36) + ' 70 ' + (x - 28) + ' 130 Q' + (x - 38) + ' 190 ' + (x - 20) + ' 240 H' + (x + 20) + ' Q' + (x + 32) + ' 170 ' + (x + 24) + ' 110 Q' + (x + 34) + ' 50 ' + (x + 20) + ' 0 Z' }); set(world.parentNode, { transform: 'translate(' + (180 - 196 * s).toFixed(1) + ' ' + (120 - 124 * s).toFixed(1) + ') scale(' + s.toFixed(3) + ')' }); set(bar, { opacity: q[1] > 0.55 ? 0 : 1 }); },
          marks: function (q) { var s = 1 + 0.55 * q[1], X = function (x) { return 180 + (x - 196) * s; }, Y = function (y) { return 120 + (y - 124) * s; }; return [ring(X(215), Y(98), 30 * s), num(1, X(215), clamp(Y(98) - 30 * s - 8, 14, 220)), num(2, 40, 80), num(3, 318, 196)]; } };
      },
      judge: function (q) { var x = this.sx(q[0]); if (Math.abs(x - 214) > 14) return [0, x < 160 ? 'You found the yellow cab. Good colour, but no person. Keep moving.' : x < 214 ? 'Half an umbrella. A little further.' : 'Past it. Only snow in the streak.']; if (q[1] < 0.6) return [0, 'There is the red. But the window frame says: a photo of a window. Go closer until the frame is gone.']; return [1, 'Kept. Mostly fog, one red shape, and the viewer does the rest.']; },
      why: ['One small patch of strong colour. It needs no more room than this.', 'Most of the picture is soft and says little. That is what makes you look.', 'You see part of a person, never the whole. Leaving things out is the style.']
    });

    /* Robert Frank: one press, a passing bus */
    own('frank', {
      name: 'Feeling before polish', alt: 'A bus passes at night. Its lit windows hold different people.',
      task: 'The bus will not stop for you. Press when five whole windows, five separate lives, fill the frame.',
      controls: [{ label: 'The bus passes', a: 'Coming', b: 'Gone', start: 0, n: 100, play: 3600 }], best: [0.5],
      off: function (t) { return 400 - 800 * t; },
      build: function () {
        var me = this, bus = v('g', null, [rect(0, 36, 360, 170, '#7E2A20'), rect(0, 150, 360, 9, '#A33B2D'), rect(0, 36, 360, 10, '#5E1E17'), circ(62, 206, 24, '#0D0C0B'), circ(298, 206, 24, '#0D0C0B'), circ(62, 206, 9, '#4A4138'), circ(298, 206, 9, '#4A4138')]), i, tones = ['#F2DFA8', '#E9CF8E', '#F2DFA8', '#EAD39A', '#F2DFA8'];
        for (i = 0; i < 5; i++) { var x = 12 + i * 69; bus.appendChild(rect(x, 58, 60, 80, tones[i])); }
        function head(x, y, r, c, extra) { bus.appendChild(path('M' + (x - r * 1.9) + ' 138 Q' + (x - r * 1.7) + ' ' + (y + r * 1.3) + ' ' + x + ' ' + (y + r * 1.1) + ' Q' + (x + r * 1.7) + ' ' + (y + r * 1.3) + ' ' + (x + r * 1.9) + ' 138 Z', c)); bus.appendChild(circ(x, y, r, c)); if (extra) bus.appendChild(path(extra, c)); }
        head(40, 98, 11, '#1E1B18', 'M24 92 Q40 76 58 94 L62 96 L22 96 Z'); head(112, 104, 12, '#4B2F24'); bus.appendChild(path('M96 112 Q92 84 112 84 Q132 84 128 112 L122 112 Q124 94 112 94 Q100 94 102 112 Z', '#4B2F24')); head(174, 100, 11, '#24303A'); head(196, 106, 9, '#5A3A2C'); head(248, 108, 12, '#33261F'); bus.appendChild(path('M228 138 L236 118 L262 120 L268 138 Z', '#E9E1D0')); head(320, 96, 11, '#1E1B18'); bus.appendChild(path('M330 110 L342 78 L346 80 L338 116 Z', '#1E1B18'));
        return { els: [rect(0, 0, 360, 240, '#15120F'), rect(0, 206, 360, 34, '#2A2521'), circ(40, 24, 5, '#C99A4A'), circ(250, 20, 5, '#C99A4A'), bus], draw: function (q) { set(bus, { transform: 'translate(' + me.off(q[0]).toFixed(1) + ' 0)' }); },
          marks: function (q) { var o = me.off(q[0]); return [line('M' + (12 + o) + ' 146 H' + (348 + o)), num(1, 180 + o, 28), num(2, 40 + o, 126), num(3, 319 + o, 126)]; } };
      },
      judge: function (q) { var o = this.off(q[0]); return Math.abs(o) <= 12 ? [1, 'Kept. One press, no second chance, and it is a little rough. Good.'] : o > 0 ? [0, o > 90 ? 'Too early. The street is still empty on the left.' : 'A blink early: the last window is cut.'] : [0, o < -90 ? 'Gone. There is always another bus.' : 'A blink late: the first window is cut.']; },
      why: ['The windows cut the frame into equal parts: the picture has a beat.', 'Every window is a small portrait, and none of them knows the others.', 'Read from left to right. The order is the story, as in his book.']
    });

    /* Joel Meyerowitz: the whole street */
    own('meyerowitz', {
      name: 'Give up the hero', alt: 'A sunny street corner. Close up there is one person; further back there are four small events.',
      task: 'One nice coat fills your frame. Step back, and wait until the whole corner is alive, edge to edge.',
      controls: [{ label: 'Step back', a: 'Close', b: 'Far', start: 0, n: 40 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0, n: 60, play: 5000 }], best: [1, 0.62],
      s: function (t) { return 2.6 - 1.6 * t; },
      build: function () {
        var me = this, g = v('g'), dog = path('M-14 0 L-13 -10 Q-14 -16 -6 -16 L8 -16 L13 -22 L19 -20 L18 -14 L13 -11 L12 0 L8 0 L7 -8 L-8 -8 L-9 0 Z M-13 -14 L-22 -22 L-20 -24 L-11 -16 Z', '#1E1B18');
        var hero = at(tint(fig('walk', '#C98B2B'), '#C98B2B'), 196, 196, 0.8), bike = fig('bike', '#27435A'), a = tint(fig('walk', '#1E1B18'), '#8E2B1E'), b = fig('bags', '#33413A'), c = at(fig('stand', '#4A4138'), 332, 176, 0.56), bal = v('g', null, [circ(0, -4, 9, '#B8402F'), path('M0 5 Q3 16 0 26', 'none', { stroke: '#1E1B18', 'stroke-width': 1 })]);
        [rect(-200, -200, 760, 370, '#C7B79A'), rect(-200, 168, 760, 200, '#DCD0B8'), path('M236 -200 H560 V168 H236 Z', '#B39F7E'), path('M-200 168 L236 168 L120 240 L-200 240 Z', '#A99B83'), rect(20, 60, 74, 108, '#5A6E78'), rect(110, 60, 74, 108, '#5A6E78'), path('M12 60 H192 L200 76 H4 Z', '#2F6A9B'), rect(262, 70, 40, 98, '#6B5B48'), rect(318, 60, 60, 60, '#5A6E78'), c, b, hero, a, bike, at(v('g', null, [dog]), 232, 200, 0.9), bal].forEach(function (e) { g.appendChild(e); });
        return { els: [g], draw: function (q) { var s = me.s(q[0]), t = q[1]; at(b, -20 + 230 * t, 190, 0.72); at(a, 420 - 210 * t, 206, 0.86, true); at(bike, -160 + 355 * t, 228, 0.8); at(bal, 345 - 20 * t, 170 - 180 * t, 1); set(g, { transform: 'translate(' + (180 - 196 * s + (1 - (s - 1) / 1.6) * 16).toFixed(1) + ' ' + (120 - 148 * s + (1 - (s - 1) / 1.6) * 28).toFixed(1) + ') scale(' + s.toFixed(3) + ')' }); },
          marks: function (q) { var t = q[1]; return [num(1, 196, 88), num(2, -20 + 230 * t, 98), num(3, 345 - 20 * t, 142 - 180 * t), line('M30 222 H330 M40 214 L30 222 L40 230 M320 214 L330 222 L320 230')]; } };
      },
      judge: function (q) { var s = this.s(q[0]), t = q[1]; if (s > 1.35) return [0, 'One person in a nice coat. A portrait of a coat, not of a street. Step back.']; if (t < 0.46) return [0, 'You have the width. Now the corners are empty. Wait.']; if (t > 0.8) return [0, 'They have bunched up in the middle. Air has gone.']; return [1, 'Kept. No hero. The street is the subject.']; },
      why: ['The coat is still there, but it is one voice among several.', 'Something happens near each edge, so the eye keeps travelling.', 'Small colour events, a red balloon, a blue bicycle, are the reward for looking longer.']
    });

    /* Garry Winogrand: closer, wide, tilted */
    own('winogrand', {
      name: 'Closer, and let it tilt', alt: 'Three people walk towards you on a crowded pavement. The frame can tilt.',
      task: 'Three people come straight at you. Get close, then tilt the camera until the crowd stands up straight, not the buildings.',
      controls: [{ label: 'Get closer', a: '8 m', b: '2 m', start: 0, n: 40 }, { label: 'Tilt', a: 'Left', b: 'Right', start: 0.5, n: 40 }], best: [0.8, 0.775],
      s: function (t) { return 0.62 * Math.pow(2.75, t); }, r: function (t) { return -20 + 40 * t; },
      build: function () {
        var me = this, g = v('g'), bg = v('g', null, [rect(-300, -300, 1000, 460, '#CFC8BA'), rect(-300, -300, 220, 460, '#8F877A'), rect(-60, -300, 110, 460, '#A79E8E'), rect(250, -300, 120, 460, '#A79E8E'), rect(390, -300, 260, 460, '#857D70'), rect(-300, 150, 1000, 400, '#B7AFA0'), rect(66, -300, 7, 470, '#2B2723'), path('M66 -30 H40 V-16 H66 Z', '#2B2723'), at(fig('walk', '#6E675C'), 20, 160, 0.5), at(fig('stand', '#6E675C'), 330, 160, 0.5), at(fig('bags', '#6E675C'), 268, 160, 0.46)]), trio = v('g', null, [tint(at(fig('walk', '#1E1B18'), -52, 2, 1), '#3A342E'), at(fig('bags', '#1E1B18'), 0, 0, 1.06), tint(at(fig('walk', '#1E1B18'), 50, 3, 0.98, true), '#4F463C')]), lean = v('g', null, [trio]);
        g.appendChild(bg); g.appendChild(lean);
        return { els: [rect(0, 0, 360, 240, '#CFC8BA'), g], draw: function (q) { var s = me.s(q[0]); lean.setAttribute('transform', 'translate(182 ' + (150 + 52 * s).toFixed(1) + ') rotate(11) scale(' + s.toFixed(3) + ')'); g.setAttribute('transform', 'rotate(' + (-me.r(q[1])).toFixed(1) + ' 180 140)'); },
          marks: function (q) { var s = me.s(q[0]), y = clamp(150 - 50 * s, 26, 120); return [line('M180 232 V' + (y - 6) + ' M173 ' + (y + 4) + ' L180 ' + (y - 6) + ' L187 ' + (y + 4)), num(1, 180 + 34 * s, y + 4), num(2, 60, 40), num(3, 322, 216)]; } };
      },
      valueText: function (q, i) { return i === 1 ? (Math.abs(this.r(q[1])) < 1.5 ? 'Level' : Math.round(Math.abs(this.r(q[1]))) + ' degrees') : null; },
      judge: function (q) { var s = this.s(q[0]), r = this.r(q[1]); if (s < 1.05) return [0, 'Safe distance, dull picture. They should be about to walk into you.']; if (s > 1.62) return [0, 'Too close: feet and heads are gone.']; if (Math.abs(r - 11) > 4) return [0, Math.abs(r) < 4 ? 'Level buildings, falling people. Straighten the people instead.' : r < 0 ? 'Wrong way: now everyone is falling over.' : r < 11 ? 'More. The crowd is still leaning.' : 'Too much. A tilt needs a reason, not a storm.']; return [1, 'Kept. The street leans, the people stride.']; },
      why: ['The people run parallel to the frame edges, so they feel solid.', 'The buildings lean instead, and that gives speed.', 'The edges are busy: half-seen people say the street goes on.']
    });

    /* ---------- part 3 ---------- */
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function grain(n, c1, c2, o) { var g = v('g', { opacity: o }); seed = 7; for (var i = 0; i < n; i++) g.appendChild(circ((rnd() * 360).toFixed(0), (rnd() * 240).toFixed(0), (0.5 + rnd() * 1.1).toFixed(1), i % 2 ? c1 : c2)); return g; }

    /* Alex Webb: three panels, three stories */
    own('webb', {
      name: 'Fill every panel', alt: 'A dark arcade with three openings. Behind it, strong yellow, green and pink walls, and three people.',
      task: 'Three openings, three colours, deep shade. Step sideways and wait, until every opening holds one person.',
      controls: [{ label: 'Step sideways', a: 'Left', b: 'Right', start: 0.1, n: 60 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0, n: 60, play: 5000 }], best: [0.86, 0.5],
      p: function (q) { var d = -60 + 120 * q[0]; return [22 + d, 136 + d, 420 - 280 * q[1] + d * 0.5]; },
      build: function () {
        var me = this, a = fig('hood', '#23201D'), b = tint(fig('stand', '#23201D'), '#7A2B4A'), c = fig('bags', '#23201D'), pil = path('M0 0 H360 V240 H0 Z M14 240 V92 Q14 38 63 34 Q112 38 112 92 V240 Z M130 240 V92 Q130 38 180 34 Q230 38 230 92 V240 Z M248 240 V92 Q248 38 297 34 Q346 38 346 92 V240 Z', '#12100E', { 'fill-rule': 'evenodd' });
        return { els: [rect(0, 0, 121, 240, '#E2A53A'), rect(121, 0, 118, 240, '#2F8F86'), rect(239, 0, 121, 240, '#D9728A'), path('M0 0 H360 V60 L0 128 Z', '#000', { opacity: 0.26 }), rect(0, 194, 360, 46, '#C9A779'), rect(150, 70, 26, 60, '#1F5F59'), a, b, c, pil],
          draw: function (q) { var p = me.p(q); at(a, p[0], 210, 0.98); at(b, p[1], 206, 0.92); at(c, p[2], 212, 0.96); },
          marks: function (q) { var p = me.p(q); return [num(1, p[0], 92), num(2, p[1], 100), num(3, p[2], 92), line('M121 20 V222 M239 20 V222', '4 4')]; } };
      },
      judge: function (q) { var p = this.p(q), C = [63, 180, 297], ok = p.map(function (x, i) { return Math.abs(x - C[i]) < 30; }), n = ok.filter(Boolean).length; if (n === 3) return [1, 'Kept. Three photographs in one, and they agree.']; if (!ok[0] || !ok[1]) return [0, 'Pillars hide people. Step sideways until the first two are clear.']; return [0, p[2] > 297 ? 'Two of three. The right-hand opening is still empty. Wait.' : 'The walker has gone behind the pillar.']; },
      why: ['The first opening could be a photo alone.', 'So could the second. The dark pillars keep the stories apart.', 'The third arrives last. Webb waits for the empty panel, not for a hero.']
    });

    /* Harry Gruyaert: planes of colour at dusk */
    own('gruyaert', {
      name: 'Colour first, people second', alt: 'A seaside café at different hours: a sky, a red awning, a lit window and an empty table. A person walks past.',
      task: 'The place is good, the light is not yet. Wait for dusk, when sky and window are equally strong. Then wait for one passer-by.',
      controls: [{ label: 'Time of day', a: 'Afternoon', b: 'Night', start: 0, n: 40 }, { label: 'Passer-by', a: 'Earlier', b: 'Later', start: 0.05, n: 60, play: 5000 }], best: [0.62, 0.6],
      x: function (t) { return -20 + 400 * t; },
      build: function () {
        var me = this, sky = rect(0, 0, 360, 176, '#000'), sea = rect(0, 138, 150, 40, '#000'), wall = rect(150, 30, 210, 160, '#000'), win = rect(176, 82, 118, 94, '#000'), awn = path('M160 82 L176 54 H298 L316 82 Z', '#000'), floor = rect(0, 176, 360, 64, '#000'), glow = path('M176 176 H294 L320 240 H140 Z', '#000'), who = fig('walk', '#1A1614'), tab = v('g', null, [rect(316, 176, 34, 4, '#1A1614'), rect(331, 178, 4, 30, '#1A1614'), rect(322, 206, 22, 4, '#1A1614')]);
        function k(a, b, c, t) { return t < 0.6 ? mix(a, b, t / 0.6) : mix(b, c, (t - 0.6) / 0.4); }
        return { els: [sky, sea, wall, awn, win, path('M235 82 V176', 'none', { stroke: '#4A2A18', 'stroke-width': 4 }), floor, glow, tab, who],
          draw: function (q) { var t = q[0]; set(sky, { fill: k('#D9DAD2', '#2B5FA8', '#0B1020', t) }); set(sea, { fill: k('#B7BDB8', '#1D4A86', '#070B16', t) }); set(wall, { fill: k('#DCD3C2', '#7C6A8E', '#15131C', t) }); set(win, { fill: k('#A9A79C', '#F2A53A', '#F6C35A', t) }); set(awn, { fill: k('#C98077', '#C23A2A', '#3A1411', t) }); set(floor, { fill: k('#CFC6B4', '#54506E', '#0E0D14', t) }); set(glow, { fill: '#F2A53A', opacity: clamp((t - 0.3) / 0.5, 0, 0.55).toFixed(2) }); at(who, me.x(q[1]), 214, 1.12); },
          marks: function (q) { var x = me.x(q[1]); return [num(1, 60, 60), num(2, 330, 66), num(3, x + 34, 124), line('M150 34 V174 M176 82 H294 V174', '4 4')]; } };
      },
      judge: function (q) { var t = q[0], x = this.x(q[1]); if (t < 0.48) return [0, 'Pale and flat. Everything is there except the colour. Come back in an hour.']; if (t > 0.78) return [0, 'Too late: the sky is black, and the blue has gone.']; if (x < 190 || x > 280) return [0, 'The colours are right. Now a dark shape in front of the orange, please.']; return [1, 'Kept. Blue, orange, red, and one person to measure them by.']; },
      why: ['A large plane of blue: the sky, at its strongest for a few minutes.', 'Red and orange answer it. Three colours, no more.', 'The person is only a dark shape. The colour is the subject.']
    });

    /* Daido Moriyama: closer, harsher */
    own('moriyama', {
      name: 'Rough on purpose', alt: 'A back alley at night with bins, a sign and a cat on a wall.',
      task: 'A cat in an alley, politely photographed. Make it impolite: closer, and all the contrast you have.',
      controls: [{ label: 'Get closer', a: 'Polite', b: 'Too close', start: 0, n: 40 }, { label: 'Contrast', a: 'Soft', b: 'Hard', start: 0, n: 40 }], best: [0.75, 0.95],
      build: function () {
        var me = this, L = [], g = v('g'), dots = grain(420, '#000', '#fff', 0);
        function add(e, soft, hard) { L.push([e, soft, hard]); g.appendChild(e); return e; }
        add(rect(-300, -300, 960, 840, '#000'), '#8A8781', '#060606'); add(path('M-300 -300 H120 L150 200 L-300 420 Z', '#000'), '#77736C', '#000000'); add(path('M660 -300 H262 L238 200 L660 420 Z', '#000'), '#9A968E', '#141414'); add(path('M150 200 H238 L330 420 H20 Z', '#000'), '#B4AFA6', '#E9E9E6'); add(rect(176, 60, 36, 140, '#000'), '#C6C2B8', '#FFFFFF');
        add(rect(272, 30, 34, 90, '#000'), '#D6D1C6', '#FFFFFF'); add(path('M280 44 H298 M280 58 H298 M289 44 V72 M280 86 H298 M280 100 H298', 'none', { stroke: '#222', 'stroke-width': 4 }), 'none', 'none'); add(rect(104, 150, 66, 60, '#000'), '#5E5A54', '#000000'); add(rect(98, 142, 78, 10, '#000'), '#A6A198', '#F4F4F1');
        var cat = v('g', null, [path('M-34 0 Q-40 -26 -14 -32 L16 -34 L22 -48 L28 -41 L38 -48 L41 -33 Q44 -22 32 -18 L28 0 L20 0 L18 -12 L-12 -12 L-16 0 L-25 0 L-24 -12 L-27 0 Z', '#111'), path('M-34 -6 Q-56 -12 -50 -40', 'none', { stroke: '#111', 'stroke-width': 6, 'stroke-linecap': 'round' }), circ(27, -33, 2.4, '#fff'), circ(36, -33, 2.4, '#fff')]);
        g.appendChild(at(cat, 160, 142, 1)); var shine = path('M-20 -31 Q0 -36 16 -33', 'none', { stroke: '#fff', 'stroke-width': 2.5, transform: 'translate(160 142)' }); g.appendChild(shine);
        return { els: [g, dots], draw: function (q) { var s = 1 + 1.9 * q[0], c = q[1]; L.forEach(function (x) { if (x[1] !== 'none') set(x[0], { fill: mix(x[1], x[2], c) }); }); set(dots, { opacity: (c * 0.55).toFixed(2) }); set(shine, { opacity: c.toFixed(2) }); set(g, { transform: 'translate(180 126) rotate(' + (-11 * q[0]).toFixed(1) + ') scale(' + s.toFixed(3) + ') translate(' + lerp(-180, -172, q[0]).toFixed(1) + ' ' + lerp(-120, -112, q[0]).toFixed(1) + ')' }); },
          marks: function () { return [num(1, 60, 60), num(2, 226, 200), num(3, 330, 212)]; } };
      },
      judge: function (q) { if (q[1] < 0.75) return [0, 'Too kind. Grey is the colour of doubt; push the contrast until the shadows are holes.']; if (q[0] < 0.5) return [0, 'Hard enough, but you are still a tourist at the end of the alley. Closer.']; if (q[0] > 0.93) return [0, 'Now nobody can tell it was a cat. Half a step back.']; return [1, 'Kept. Rough, dark, alive.']; },
      why: ['Pure black with nothing in it. The missing detail is the mood.', 'Close and crooked: the picture feels like a glance, not a view.', 'Grain is not a fault. It is the texture of the night.']
    });

    /* Martin Parr: flash, close, colour */
    own('parr', {
      name: 'Flash at noon, very close', alt: 'A seaside promenade. In front, a hand holds an ice cream; behind it stands a gull.',
      task: 'An ice cream and a gull with a plan. Switch the flash on, in full daylight, and get much closer.',
      controls: [{ label: 'Flash', a: 'Off', b: 'On', start: 0, n: 1 }, { label: 'Get closer', a: '3 m', b: '1 m', start: 0, n: 40 }], best: [1, 0.8],
      build: function () {
        var me = this, bg = v('g'), fg = v('g'), sky = rect(-200, -200, 760, 330, '#000'), sea = rect(-200, 110, 760, 34, '#000'), prom = rect(-200, 142, 760, 300, '#000'), rail = path('M-200 100 H560 M-200 122 H560 M-120 100 V160 M-20 100 V160 M80 100 V160 M180 100 V160 M280 100 V160 M380 100 V160', 'none', { stroke: '#fff', 'stroke-width': 4 });
        var gull = v('g', null, [path('M-34 -34 Q-10 -52 16 -40 Q22 -60 36 -60 Q48 -58 47 -46 L62 -42 L46 -38 Q42 -18 18 -14 L-20 -18 L-52 -14 Z', '#F4F2EC'), path('M-34 -34 Q-8 -44 12 -32 Q0 -16 -20 -18 L-52 -14 Z', '#8D949A'), path('M46 -47 L62 -42 L46 -38 Z', '#E39A2D'), circ(39, -50, 2.4, '#151515'), path('M2 -15 V0 M12 -15 V0 M-4 0 H8 M8 0 H18', 'none', { stroke: '#E39A2D', 'stroke-width': 3 })]);
        var cone = v('g', null, [path('M-15 0 L15 0 L2 52 L-2 52 Z', '#C98B3C'), path('M-9 12 L10 30 M9 12 L-8 28', 'none', { stroke: '#9A6420', 'stroke-width': 2 }), circ(0, -8, 19, '#F2A9BC'), circ(2, -30, 15, '#FBF3DA'), path('M-16 0 Q-20 14 -12 16 Q-8 8 -4 2 Z', '#F2A9BC'), path('M8 -44 L14 -74', 'none', { stroke: '#5A3420', 'stroke-width': 7, 'stroke-linecap': 'round' })]), hand = v('g', null, [path('M-19 34 Q-26 24 -14 22 L18 24 Q28 30 20 38 Q26 46 16 50 Q18 60 4 60 L-8 118 L-60 118 L-26 54 Q-28 40 -19 34 Z', '#D79A78'), path('M-14 34 H18 M-12 46 H14', 'none', { stroke: '#A8694A', 'stroke-width': 2 }), path('M-30 84 L-2 92 L-8 118 L-60 118 Z', '#1E9C9A')]);
        [sky, sea, prom, rail, at(gull, 116, 196, 1)].forEach(function (e) { bg.appendChild(e); }); fg.appendChild(hand); fg.appendChild(cone); var dull = rect(0, 0, 360, 240, '#7E8288', { opacity: 0.3 });
        return { els: [bg, fg, dull], draw: function (q) { var on = q[0] > 0.5, s = 0.55 + 1.15 * q[1]; set(sky, { fill: on ? '#2C6EA6' : '#AEBCC4' }); set(sea, { fill: on ? '#1D5580' : '#8FA3AC' }); set(prom, { fill: on ? '#9E8E72' : '#BDB6A8' }); set(rail, { stroke: on ? '#BFE3E0' : '#D9DAD6' }); set(dull, { opacity: on ? 0 : 0.34 }); at(fg, lerp(226, 238, q[1]), lerp(150, 128, q[1]), s); set(bg, { transform: 'translate(' + (-30 * q[1]).toFixed(1) + ' ' + (-20 * q[1]).toFixed(1) + ') scale(' + (1 + 0.32 * q[1]).toFixed(3) + ')' }); },
          marks: function (q) { return [num(1, 300, 74), num(2, 40, 40), num(3, 96, 118), line('M176 158 L206 128', '4 4')]; } };
      },
      valueText: function (q, i) { return i === 0 ? (q[0] > 0.5 ? 'TTL' : 'Off') : null; },
      judge: function (q) { if (q[0] < 0.5) return [0, 'Grey sky, grey cone. The flash gives the colours their volume.']; if (q[1] < 0.55) return [0, 'Loud colours, but from a safe distance. Closer, until the ice cream is bigger than the gull.']; if (q[1] > 0.95) return [0, 'You have ice cream on the lens.']; return [1, 'Kept. Bright, funny, a little cruel to the ice cream.']; },
      why: ['Small everyday things, shown huge. Food and hands say more about a holiday than a view does.', 'Flash lights the front; the sky behind goes darker and richer.', 'Two characters, one plan. The joke needs both.']
    });

    /* Trent Parke: expose for the light */
    own('parke', {
      name: 'Expose for the light', alt: 'A crowd on a city corner. A narrow shaft of sun falls on one place.',
      task: 'Everyone is grey. Turn the dial down until the crowd becomes shadow, then wait for one person in the shaft of sun.',
      controls: [{ label: 'Exposure dial', a: '0', b: '-2', start: 0, n: 6 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0.05, n: 60, play: 5000 }], best: [4 / 6, 0.52],
      ev: function (t) { return Math.round(-6 * t); }, x: function (t) { return -10 + 380 * t; },
      build: function (id) {
        var me = this, clip = v('clipPath', { id: id }, [path('M166 0 L206 0 L232 240 L150 240 Z')]), bg = rect(0, 0, 360, 240, '#000'), b1 = path('M0 0 H120 V190 H0 Z', '#000'), b2 = path('M252 0 H360 V190 H252 Z', '#000'), fl = rect(0, 190, 360, 50, '#000'), shaft = path('M166 0 L206 0 L222 190 L156 190 Z', '#000'), pool = path('M156 190 H222 L232 240 H150 Z', '#fff');
        var crowd = [at(fig('walk', '#000'), 40, 216, 1.1), at(fig('stand', '#000'), 92, 224, 1.2), at(fig('bags', '#000'), 292, 222, 1.2), at(fig('walk', '#000'), 336, 212, 1.05, true), at(fig('brolly', '#000'), 262, 206, 0.9)], man = fig('walk', '#000'), lit = v('g', null, [fig('walk', '#FFFFFF'), circ(1.5, -91.5, 7.2, '#E9C9A8')]);
        return { els: [v('defs', null, [clip]), bg, b1, b2, fl, shaft, pool].concat(crowd.slice(0, 2), [man, v('g', { 'clip-path': 'url(#' + id + ')' }, [lit])], crowd.slice(2)),
          draw: function (q) { var d = clamp(-me.ev(q[0]) / 4, 0, 1), over = clamp((-me.ev(q[0]) - 4) / 2, 0, 1); set(bg, { fill: mix('#B9B6AF', '#1A1A1A', d) }); set(b1, { fill: mix('#8D8A83', '#0A0A0A', d) }); set(b2, { fill: mix('#9A968E', '#0C0C0C', d) }); set(fl, { fill: mix('#A5A198', '#121212', d) }); set(shaft, { fill: mix('#FFFFFF', '#5A5A58', d * 0.8 + over * 0.2) }); set(pool, { fill: mix('#FFFFFF', '#A9A9A4', clamp(d * 0.75 + over * 0.4, 0, 1)) });
            crowd.concat([man]).forEach(function (g, i) { tint(g, mix(['#6E6A63', '#5A564F', '#66625B', '#7A766E', '#5E5A53', '#6A665F'][i], '#000000', d)); }); at(man, me.x(q[1]), 218, 1.14); at(lit, me.x(q[1]), 218, 1.14); set(lit, { opacity: (1 - over * 0.45).toFixed(2) }); },
          marks: function (q) { var x = me.x(q[1]); return [ring(x + 1, 114, 20), num(1, x + 38, 100), num(2, 60, 60), num(3, 191, 30)]; } };
      },
      valueText: function (q, i) { return i === 0 ? S.silhouette.evText(this.ev(q[0])) : null; },
      judge: function (q) { var e = this.ev(q[0]), x = this.x(q[1]); if (e > -3) return [0, 'You can still see everybody. That is a crowd, not a picture. Lower: -1 or more.']; if (e < -5) return [0, 'Too far. Now even the sun is grey.']; if (x < 172 || x > 208) return [0, 'The dark is right. The light is empty. Wait for someone.']; return [1, 'Kept. One person appears, and a whole crowd disappears.']; },
      why: ['One lit person in white: the exposure is for them alone.', 'The crowd is still there, as black shapes. The dial did the editing.', 'The shaft of sun comes back every clear day at the same hour. So can you.']
    });

    /* Bruno Barbey: distance and respect. Nobody is drawn: a shut door takes the place of the person, and the shadow of a palm is what moves */
    own('barbey', {
      name: 'Distance is respect', alt: 'A long pink wall with one shut blue door and its brass handle. The shadow of a palm tree moves along the wall towards it.',
      task: 'A pink wall, a blue door with a brass handle, the shadow of a palm. Step back, then wait until the shadow leans over the door, but not over the handle.',
      controls: [{ label: 'Step back', a: 'Close', b: 'Far', start: 0, n: 40 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0.02, n: 60, play: 5200 }], best: [1, 0.73], late: 200,
      s: function (t) { return 3 - 2 * t; }, wx: function (t) { return 54 + 190 * (0.6 * t + 0.4 * t * t * t); }, wy: function (t) { return 128 - 8 * t; }, // the shadow goes to the right and climbs a little, faster as the sun gets lower
      crown: function () { // eleven fronds, no two alike, the crown leans a little to the right: bend, tip, length of the leaflets
        function frond(bx, by, tx, ty, hang) {
          var n = 17, out = [], rib = [], i, u, x, y, dx, dy, d, l, w, e, p = function (a, b) { return a.toFixed(1) + ' ' + b.toFixed(1); };
          for (i = 0; i <= n; i++) {
            u = i / n; x = 2 * u * (1 - u) * bx + u * u * tx; y = 2 * u * (1 - u) * by + u * u * ty;
            dx = 2 * (1 - 2 * u) * bx + 2 * u * tx; dy = 2 * (1 - 2 * u) * by + 2 * u * ty; d = Math.sqrt(dx * dx + dy * dy) || 1; dx /= d; dy /= d;
            w = 1.6 * (1 - u) + 0.1; e = 1.7 * (1 - u) + 0.35; rib.push(p(x - dy * w, y + dx * w)); rib.unshift(p(x + dy * w, y - dx * w));
            if (i < 2 || i === n) continue;
            l = hang * Math.pow(1 - u, 0.55) * Math.min(1, 0.45 + u * 1.6) + 1; // longest near the middle, a fine point at the end
            [-1, 1].forEach(function (k) { var vx = -k * dy * 0.75 + dx * 0.7, vy = k * dx * 0.75 + dy * 0.7 + 0.35, m = l * (k * dx > 0 ? 1 : 0.75) / Math.sqrt(vx * vx + vy * vy); out.push('M' + p(x - k * dx * e, y - k * dy * e) + ' L' + p(x + vx * m, y + vy * m) + ' L' + p(x + k * dx * e, y + k * dy * e) + ' Z'); });
          }
          return 'M' + rib.join(' L') + ' Z ' + out.join(' ');
        }
        return [[46, -48, 98, 6, 31], [30, -66, 76, -42, 26], [54, -18, 82, 40, 31], [34, 0, 48, 62, 32], [6, -48, 28, -76, 19], [-22, -58, -56, -54, 23], [17, 12, 22, 66, 28],
          [-46, -48, -94, -2, 31], [-52, -14, -74, 42, 31], [-28, 4, -40, 68, 28], [-8, 14, -12, 60, 24]].map(function (a) { return frond.apply(null, a); }).join(' ');
      },
      build: function () {
        var me = this, g = v('g'), tint = '#3A1420', leaves = path(me.crown(), tint), trunk = path('', tint), brass = circ(251, 173, 3.8, '#D9A83E'), shade = v('g', { opacity: 0.45 }, [trunk, leaves]); // one darkness: the group is clear, not each leaf
        var arch = function (w, top) { return 'M' + (240 - w) + ' 200 V' + (top + w) + ' A' + w + ' ' + w + ' 0 0 1 ' + (240 + w) + ' ' + (top + w) + ' V200 Z'; };
        [rect(-400, -300, 1200, 520, '#C9DCE6'), rect(-400, 38, 1200, 162, '#D2776A'), rect(-400, 200, 1200, 300, '#E3BC8C'), path('M-400 200 H800', 'none', { stroke: '#A6564B', 'stroke-width': 2 }),
          path(arch(26, 126), '#E39A8C'), path(arch(21, 131), '#1F4F9A'), path('M226.5 200 V136 M240 200 V131 M253.5 200 V136', 'none', { stroke: '#173C78', 'stroke-width': 1.2 }), rect(212, 197.5, 56, 4, '#E39A8C'), shade, brass].forEach(function (e) { g.appendChild(e); });
        return { els: [g], draw: function (q) {
          var s = me.s(q[0]), x = me.wx(q[1]), y = me.wy(q[1]), n = function (a) { return a.toFixed(1) + ' '; };
          set(brass, { r: lerp(2.9, 5, q[0]).toFixed(2), fill: x > me.late ? '#7A5640' : '#D9A83E' }); // in the light, or in the shade from the moment the shadow has reached it
          set(leaves, { transform: 'translate(' + n(x) + n(y) + ')' });
          set(trunk, { d: 'M' + n(x - 3.5) + n(y) + 'Q' + n(x - 7) + n((y + 200) / 2) + n(x - 4.5) + '200 L-70 330 L-40 330 L' + n(x + 4.5) + '200 Q' + n(x + 1) + n((y + 200) / 2) + n(x + 3.5) + n(y) + 'Z' }); // up the wall, and before it along the road to a tree we never see
          set(g, { transform: 'translate(' + n(lerp(180, 240, q[0])) + n(lerp(122, 165, q[0])) + ') scale(' + s.toFixed(3) + ') translate(-240 -165)' });
        },
          marks: function (q) { var s = me.s(q[0]), x = me.wx(q[1]), X = function (a) { return lerp(180, 240, q[0]) + s * (a - 240); }, Y = function (a) { return lerp(122, 165, q[0]) + s * (a - 165); }; return [num(1, X(240) + 26 * s + 15, Y(178)), num(2, X(x) + 20, 223), num(3, 334, 62)]; } };
      },
      judge: function (q) { var x = this.wx(q[1]); if (this.s(q[0]) > 1.6) return [0, 'You are on somebody\u2019s doorstep. Step back, across the road.']; if (x < 137) return [0, 'Pink wall, blue door: calm, but nothing meets. Wait for the shadow.']; if (x > this.late) return [0, 'The shadow has reached the handle, and the blue is going. Press earlier.']; return [1, 'Kept. Door, wall, shadow. Nobody was disturbed.']; },
      why: ['The door is shut, and you are across the road. What is behind it stays private.', 'The palm is outside the frame; only its shadow is here. That is where the heat is.', 'Pink wall, blue door, one shadow. The wall is the real subject.']
    });

    /* Matt Stuart: two things line up */
    own('stuart', {
      name: 'Line up two worlds', alt: 'A London skyline with a crane. Its hook hangs down. A person with an umbrella walks past in front.',
      task: 'A crane far away, an umbrella near you. Crouch and wait until the crane seems to lift the umbrella.',
      controls: [{ label: 'Crouch', a: 'Standing', b: 'Low', start: 0, n: 40 }, { label: 'Wait', a: 'Earlier', b: 'Later', start: 0.04, n: 80, play: 5200 }], best: [0.65, 0.56],
      x: function (t) { return -30 + 420 * t; }, y: function (t) { return 262 - 40 * t; },
      build: function () {
        var me = this, who = v('g', null, [fig('brolly', '#1E1B18'), path('M-30 -92 Q-26 -116 4 -118 Q32 -116 36 -92 Q28 -97 22 -92 Q12 -98 3 -92 Q-8 -98 -15 -92 Q-22 -97 -30 -92 Z', '#D8432F')]), far = v('g', null, [path('M0 196 V150 H34 V128 H70 V160 H96 V112 H120 V170 H150 V140 H186 V176 H240 V122 H262 V104 H284 V122 H300 V160 H360 V196 Z', '#8EA2AE'), path('M66 170 V20 M74 170 V20 M66 34 L74 50 L66 66 L74 82 L66 98 L74 114 L66 130 L74 146', 'none', { stroke: '#E0A92E', 'stroke-width': 3 }), path('M20 24 H290 M70 8 L20 24 M70 8 L290 24 M70 8 V24', 'none', { stroke: '#E0A92E', 'stroke-width': 3 }), rect(16, 24, 22, 14, '#6B7A84'), path('M210 26 V66', 'none', { stroke: '#4A4138', 'stroke-width': 2 }), path('M210 66 Q218 70 214 77 Q208 82 204 76', 'none', { stroke: '#4A4138', 'stroke-width': 3.4, 'stroke-linecap': 'round' })]);
        return { els: [rect(0, 0, 360, 240, '#D5DEE0'), far, rect(0, 192, 360, 48, '#A79E90'), rect(0, 188, 360, 6, '#8A8274'), at(fig('walk', '#6B655B'), 318, 206, 0.62), who], draw: function (q) { at(who, me.x(q[1]) - 4, me.y(q[0]), 1.28); },
          marks: function (q) { return [ring(210, 74, 16), num(1, 176, 74), num(2, 246, 40), num(3, me.x(q[1]) + 44, me.y(q[0]) - 60)]; } };
      },
      judge: function (q) { var dx = this.x(q[1]) - 209, tip = this.y(q[0]) - 1.28 * 122, dy = tip - 78; if (Math.abs(dx) > 9) return [0, dx < 0 ? 'Not under the hook yet.' : 'Past the hook. Someone else will come: this is London, there are more umbrellas.']; if (dy > 7) return [0, 'Right place, but there is a gap between hook and umbrella. Lower the camera: near things rise.']; if (dy < -9) return [0, 'Too low: the umbrella covers the hook.']; return [1, 'Kept. It lasted a tenth of a second and it will make people smile.']; },
      why: ['Hook and umbrella touch exactly. A gap of a finger would kill the joke.', 'The crane is far, the umbrella near. At f/8 both are sharp enough to be one thing.', 'Red pops out first. The second look finds the crane.']
    });

    /* ================= one corner, seven styles ================= */
    function corner(c) { /* the same place, drawn from a palette */
      var L = [rect(-200, -200, 760, 400, c.sky), rect(-200, -10, 760, 204, c.wall), rect(-200, 190, 760, 260, c.floor), path('M214 190 V84 Q214 60 240 60 Q266 60 266 84 V190 Z', c.door), rect(42, 70, 96, 74, c.win), path('M90 70 V144 M42 107 H138', 'none', { stroke: c.wall, 'stroke-width': 4 }), path('M30 70 L44 46 H138 L152 70 Z', c.awn), rect(300, 20, 5, 172, c.line), path('M292 20 H313 L309 8 H296 Z', c.line)];
      return L;
    }
    var GREY = { sky: '#D6D2C8', wall: '#BDB7AA', floor: '#A39C8E', door: '#5D574D', win: '#7C766A', awn: '#8F897B', line: '#4A453D' };
    function table(c) { return [rect(76, 178, 40, 4, c), rect(94, 180, 4, 26, c), rect(84, 204, 24, 4, c)]; }
    // The same corner with nobody in it: the umbrella left open on the ground, the cat of the light scene, the dog of the lane.
    function cat(c) { var k = S.light.cat(c, c); k.step(14); return v('g', null, [k.g, path(S.light.head, c)]); }
    function brolly(x, y, s, c, rod) { // it rests on its rim and its handle
      return at(v('g', null, [v('g', { transform: 'translate(0 -25) rotate(47)' }, [path('M0 -30 V33 Q0 38 -4.5 38 Q-8 37.6 -8 34', 'none', { stroke: rod, 'stroke-width': 2.6, 'stroke-linecap': 'round' }), path('M0 -37 V-32', 'none', { stroke: rod, 'stroke-width': 2.6 }), path('M-35 0 Q-31 -31 0 -33 Q31 -31 35 0 Q26 -6 17.5 0 Q9 -6 0 0 Q-9 -6 -17.5 0 Q-26 -6 -35 0 Z', c)])]), x, y, s);
    }
    // The running dog of provoke: short neck, head in line with the back, ears laid back.
    function runner(c) {
      function leg(d) { return path(d, 'none', { stroke: c, 'stroke-width': 3.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); }
      return v('g', null, [path('M-22 -21.5 Q-32 -20.6 -39 -22.4 Q-43 -23.4 -46 -22.4', 'none', { stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round' })].concat(['M10 -16 L20 -13 L29 -7', 'M8 -15 L15 -9 L23 -3', 'M-19 -17 L-28 -11 L-37 -6', 'M-20 -18 L-32 -15 L-42 -12'].map(leg),
        path('M-24 -23 Q-10 -24.6 3 -25.4 Q9 -26.4 13 -30 Q15 -35.4 20 -35 Q24 -34.4 25 -30.6 L29.8 -29.6 Q32 -28.8 31.3 -26 L26.6 -25.4 L28.8 -24.4 Q28.4 -21.6 25.4 -21.4 L21.6 -21 Q18 -19.8 15.6 -17 L13 -12 Q2 -12 -10 -16.4 L-17 -12 Q-27 -14 -26 -21 Z', c), path('M18.4 -34 Q12 -36.4 5.6 -32.6 Q9.4 -31.8 11.4 -29.8 Q14 -28 17 -29 Z', c)));
    }
    var ALONE = {
      plain: function () { return corner(GREY).concat(table('#4A453D'), [brolly(168, 214, 1.05, '#5C564B', '#4A453D'), at(cat('#4A453D'), 29, 214, 0.42)]); },
      colour: function () { var c = { sky: '#E9E2D2', wall: '#2C6A9C', floor: '#C9BBA2', door: '#1B4468', win: '#1B4468', awn: '#E9E2D2', line: '#1B4468' }; return corner(c).concat(table('#1B4468'), [brolly(168, 214, 1.05, '#D8432F', '#1A2E40'), at(cat('#1B4468'), 29, 214, 0.42)]); },
      provoke: function () { var c = { sky: '#fff', wall: '#D9D9D6', floor: '#000', door: '#000', win: '#000', awn: '#000', line: '#000' }, g = v('g', { transform: 'translate(180 120) rotate(-15) scale(1.9) translate(-170 -140)' }, corner(c).map(function (e, i) { if (i !== 4 && e.getAttribute('fill') === '#000') set(e, { stroke: '#000' }); return e; })); [0, 9, 19, 30].forEach(function (d, i) { g.appendChild(at(v('g', { opacity: [1, 0.5, 0.3, 0.15][i] }, [runner('#000')]), 153 - d, 194, 1.7)); }); return [g, grain(900, '#000', '#fff', 0.75)]; },
      minimal: function () { return [rect(0, 0, 360, 240, '#DAD2C2'), path('M0 0 H360 V44 L0 150 Z', '#C2B8A4'), rect(0, 214, 360, 26, '#8F8674'), at(cat('#1E1B18'), 88, 217, 0.44)]; }
    };
    var STY = {
      plain: function () { return corner(GREY).concat(table('#4A453D'), [at(tint(fig('sit', '#000'), '#4F493F'), 60, 208, 1), at(tint(fig('sit', '#000'), '#5C564B'), 134, 208, 1, true), at(tint(fig('brolly', '#000'), '#4A453D'), 226, 214, 0.95), at(tint(fig('cat', '#000'), '#4A453D'), 180, 214, 0.8)]); },
      humanist: function () { var c = { sky: '#E6E1D6', wall: '#CFC8BA', floor: '#B3AB9C', door: '#6E675C', win: '#8F887B', awn: '#9E9688', line: '#6E675C' }; return [v('g', { transform: 'translate(180 130) scale(1.5) translate(-104 -146)' }, corner(c).concat(table('#4A453D'), [at(tint(fig('sit', '#000'), '#3D3831'), 58, 208, 1.02), at(tint(fig('sit', '#000'), '#5A5348'), 136, 208, 1.02, true), path('M72 158 L88 172 M122 158 L106 172', 'none', { stroke: '#3D3831', 'stroke-width': 7, 'stroke-linecap': 'round' }), circ(92, 174, 3, '#F3EFE6'), circ(101, 174, 3, '#F3EFE6'), at(tint(fig('cat', '#000'), '#3D3831'), 166, 210, 0.8)]))]; },
      newyork: function () { var c = { sky: '#E9E9E6', wall: '#8E8B85', floor: '#5C5954', door: '#1B1A18', win: '#1F1E1C', awn: '#3B3935', line: '#111' }; return [v('g', { transform: 'translate(180 120) rotate(9) scale(1.25) translate(-186 -122)' }, corner(c)), v('g', { transform: 'rotate(4 180 140)' }, [at(tint(fig('stand', '#000'), '#55514B'), 168, 236, 1.15), at(tint(fig('bags', '#000'), '#0D0C0B'), 40, 330, 2.6), at(tint(fig('walk', '#000'), '#2B2926'), 236, 288, 1.9, true), at(tint(fig('stand', '#000'), '#161513'), 350, 336, 2.7)]), grain(130, '#000', '#fff', 0.35)]; },
      colour: ALONE.colour,
      provoke: ALONE.provoke,
      flash: function () { var c = { sky: '#07080C', wall: '#1D1F2A', floor: '#14151B', door: '#0B0C10', win: '#0B0C10', awn: '#22242F', line: '#0B0C10' }; return [v('g', { transform: 'translate(180 120) scale(1.5) translate(-190 -118)' }, corner(c)), at(fig('brolly', '#000'), 208, 322, 2.35), at(tint(fig('brolly', '#000'), '#F0C7A0'), 188, 318, 2.35), at(path('M-8 -78 Q0 -84 8 -78 Q11 -60 12 -36 Q0 -31 -13 -36 Q-12 -60 -8 -78 Z', '#2FB6A8'), 188, 318, 2.35), at(path('M-30 -92 Q-26 -116 4 -118 Q32 -116 36 -92 Q28 -97 22 -92 Q12 -98 3 -92 Q-8 -98 -15 -92 Q-22 -97 -30 -92 Z', '#FF4F6D'), 188, 318, 2.35)]; },
      minimal: ALONE.minimal,
      documentary: function () { var c = { sky: '#D9DAD6', wall: '#B59F83', floor: '#9C9183', door: '#4B3B2E', win: '#5D6A6E', awn: '#6A7F63', line: '#3F3A34' }; return [v('g', { transform: 'translate(180 132) scale(0.84) translate(-180 -130)' }, corner(c).concat([rect(208, 34, 64, 20, '#EDE6D6'), path('M214 44 H266', 'none', { stroke: '#4B3B2E', 'stroke-width': 5, 'stroke-dasharray': '9 4' }), rect(30, 166, 30, 26, '#A06A35'), rect(62, 166, 30, 26, '#8A5A2C'), rect(46, 140, 30, 26, '#B57C42'), circ(38, 164, 5, '#C6502F'), circ(48, 163, 5, '#C6502F'), circ(56, 164, 5, '#C6502F'), at(tint(fig('stand', '#000'), '#2F4A57'), 116, 208, 1), rect(98, 134, 36, 20, '#A06A35'), at(tint(fig('stand', '#000'), '#5A3B2B'), 240, 192, 0.98), at(tint(fig('bags', '#000'), '#3A3630'), 334, 216, 1.02), at(tint(fig('bike', '#000'), '#26323A'), -4, 220, 0.9), at(tint(fig('cat', '#000'), '#3A3630'), 176, 206, 0.7)]))]; }
    };
    STY.alone = ALONE.plain; M.styles = STY; M.styleNames = { humanist: 'Humanist', newyork: 'New York school', colour: 'Colour school', provoke: 'Are-bure-boke', flash: 'Flash', minimal: 'Minimalist', documentary: 'Documentary' };
    M.styleSvg = function (k, alt) { return v('svg', { viewBox: '0 0 360 240', class: 'w-ms-svg', role: 'img', 'aria-label': 'Drawing: ' + (alt || 'one street corner') }, STY[k]()); };
  }

  /* ================= mastersStyle: plain or styled, then pick the signs ================= */
  W.mastersStyle = { mount: function (el, o) {
    var dead = false, root = document.createElement('div'); root.className = 'w-ms-host'; el.appendChild(root); o = o || {};
    need().then(function () {
      if (dead) return; var M = window.PocketMasters, h = M.kit.h, frame = h('div', { class: 'w-ms-frame' }), seg = h('div', { class: 'w-ms-seg', role: 'group', 'aria-label': 'Compare' }), say = h('p', { class: 'w-ms-say', role: 'status', 'aria-live': 'polite' }), found = 0, need4 = o.signs.length, bs = {};
      function show(k) { frame.textContent = ''; frame.appendChild(M.styleSvg(k === 'plain' ? (/^(colour|provoke|minimal)$/.test(o.style) ? 'alone' : 'plain') : o.style, k === 'plain' ? 'a street corner, plainly photographed' : 'the same corner in the style: ' + M.styleNames[o.style])); Object.keys(bs).forEach(function (x) { bs[x].setAttribute('aria-pressed', x === k ? 'true' : 'false'); }); }
      [['plain', 'Plain'], ['style', M.styleNames[o.style]]].forEach(function (p) { var b = bs[p[0]] = h('button', { type: 'button', text: p[1] }); b.addEventListener('click', function () { show(p[0]); }); seg.appendChild(b); });
      var all = o.signs.map(function (t) { return [t, 1]; }).concat(o.wrong.map(function (t) { return [t, 0]; })); all.sort(function (a, b) { return (a[0].length * 7 + a[0].charCodeAt(1)) % 13 - (b[0].length * 7 + b[0].charCodeAt(1)) % 13; });
      var list = h('div', { class: 'w-ms-signs', role: 'group', 'aria-label': 'Signs of the style' }, all.map(function (x) { var b = h('button', { type: 'button', text: x[0] }); b.addEventListener('click', function () { if (b.className) return; if (x[1]) { found++; b.className = 'ok'; say.className = 'w-ms-say ok'; say.textContent = found === need4 ? 'All ' + need4 + '. Now you can recognise it.' : 'Yes. ' + (need4 - found) + ' to go.'; if (found === need4 && typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } } else { b.className = 'no'; say.className = 'w-ms-say no'; say.textContent = 'Not here. Look at the drawing again.'; } b.setAttribute('aria-disabled', 'true'); }); return b; }));
      root.appendChild(h('div', { class: 'w-ms' }, [h('p', { class: 'w-ms-task', text: 'One street corner, two ways to see it. Switch, then tap the ' + need4 + ' signs of the style.' }), seg, frame, list, say]));
      root.appendChild(h('div', { class: 'w-ms' }, extras(o))); show('style');
    }).catch(function () { if (!dead) root.textContent = 'This part did not load. Go back and open the lesson again.'; });
    return { destroy: function () { dead = true; if (root.parentNode) root.parentNode.removeChild(root); } };
  } };
  /* ================= mastersStyleQuiz: which style is it? ================= */
  W.mastersStyleQuiz = { mount: function (el, o) {
    var dead = false, root = document.createElement('div'); root.className = 'w-ms-host'; el.appendChild(root); o = o || {};
    need().then(function () {
      if (dead) return; var M = window.PocketMasters, h = M.kit.h, N = M.styleNames, ids = Object.keys(N), i = 0, right = 0, box = h('div', { class: 'w-ms' }); root.appendChild(box);
      function mixUp(a) { for (var n = a.length - 1; n > 0; n--) { var k = Math.floor(Math.random() * (n + 1)), t = a[n]; a[n] = a[k]; a[k] = t; } return a; }
      function round() {
        box.textContent = ''; var first = true, k = ids[i], say = h('p', { class: 'w-ms-say', role: 'status', 'aria-live': 'polite' }), next = h('button', { type: 'button', class: 'w-ms-press', text: i + 1 < ids.length ? 'Next frame' : 'See your score' }); next.hidden = true; next.addEventListener('click', function () { i++; if (i < ids.length) round(); else end(); });
        var svg = M.styleSvg(k, 'the street corner, style ' + (i + 1)), opts = mixUp([k].concat(mixUp(ids.filter(function (x) { return x !== k; })).slice(0, 3))), grid = h('div', { class: 'w-ms-opts', role: 'group', 'aria-label': 'Which style?' }, opts.map(function (x) { var b = h('button', { type: 'button', text: N[x], 'data-k': x === k ? '1' : '0' }); b.addEventListener('click', function () { if (x === k) { if (first) right++; b.className = 'ok'; say.className = 'w-ms-say ok'; say.textContent = o.tell[k]; next.hidden = false; grid.querySelectorAll('button').forEach(function (y) { y.disabled = true; }); } else { first = false; b.className = 'no'; b.disabled = true; say.className = 'w-ms-say no'; say.textContent = 'Not this one.'; } }); return b; }));
        [h('p', { class: 'w-ms-task', text: 'Style ' + (i + 1) + ' of ' + ids.length + '. What do you call it?' }), h('div', { class: 'w-ms-frame' }, [svg]), grid, say, next].forEach(function (e) { box.appendChild(e); });
      }
      function end() { var ok = right >= 5; box.textContent = ''; var again = h('button', { type: 'button', class: 'w-ms-press', text: 'Play again' }); again.addEventListener('click', function () { i = 0; right = 0; mixUp(ids); round(); }); [h('p', { class: 'w-ms-score', text: right + ' of ' + ids.length }), h('p', { class: 'w-ms-say ' + (ok ? 'ok' : ''), role: 'status', text: ok ? 'You can name what you see. Which one did you like best? Start there.' : 'Five is a pass. Play once more.' }), again].forEach(function (e) { box.appendChild(e); }); if (ok && typeof o.onDone === 'function') { try { o.onDone({ correct: true }); } catch (e) { /* host */ } } }
      mixUp(ids); round();
    }).catch(function () { if (!dead) root.textContent = 'This part did not load. Go back and open the lesson again.'; });
    return { destroy: function () { dead = true; if (root.parentNode) root.parentNode.removeChild(root); } };
  } };

  function facts(o) { return o.who && window.PocketMasters.kit.h('dl', { class: 'w-ms-who' }, o.who.map(function (r) { var h = window.PocketMasters.kit.h; return h('div', null, [h('dt', { text: r[0] }), h('dd', { text: r[1] })]); })); }
  function v2() { return document.documentElement.getAttribute('data-look') === 'v2'; }
  function extras(o) {
    var M = window.PocketMasters, h = M.kit.h;
    var works = o.works && h('section', { class: 'w-ms-look' }, [h('ul', { class: 'w-ms-links' }, o.works.map(function (w) {
      return h('li', null, [h('a', { href: w.url, target: '_blank', rel: 'noopener noreferrer' }, [h('b', { text: w.title + (w.year ? ', ' + w.year : '') }), h('span', { text: 'Open at ' + w.where }), h('small', { text: 'Opens on the web, needs a connection.' })]), h('p', { class: 'w-ms-note', text: w.see }), h('p', { class: 'w-ms-note', text: 'Settings: ' + (w.settings || 'not recorded.') })]);
    }))]);
    var tryit = o.tryit && h('details', { class: 'qa w-ms-fold' }, [h('summary', { text: 'A way to try it on your X100VI' }), h('p', { class: 'w-ms-note', text: 'Opinion: a starting point, not their settings.' }), h('ul', { class: 'w-ms-try' }, o.tryit.map(function (t) { return h('li', { text: t }); }))]);
    var care = o.care && h('section', { class: 'w-ms-care' }, [h('h3', { class: 'w-ms-h', text: 'Leave this behind' }), h('p', { text: o.care })]);
    var quote = o.quote && h('figure', { class: 'w-ms-quote' }, [h('blockquote', { text: o.quote.text }), h('figcaption', { text: o.quote.source })]);
    // The exercise and Now outside stay open; the way to try it, the real pictures and the quote wait behind one tap each, so no lesson page runs past 3,000 px (critic round 4, fix 8).
    var fold = (works || quote) && h('details', { class: 'qa w-ms-fold' }, [h('summary', { text: works ? 'The real pictures' : 'In their words' }), works, quote]);
    var name = (document.querySelector('main h1') || {}).textContent, who = v2() && o.who && h('details', { class: 'qa w-ms-fold' }, [h('summary', { text: name && name.indexOf(':') > 0 ? name.split(':')[0] : 'The photographer' }), facts(o)]); // the title is "Name: what to learn"
    return v2() ? [M.field(o.field, o.id), tryit, fold, who, care] : [tryit, M.field(o.field, o.id), care, fold];
  }

  W.mastersMaster = { mount: function (el, o) {
    var inner = null, dead = false, root = document.createElement('div'); root.className = 'w-ms-host'; el.appendChild(root);
    need().then(function () {
      if (dead) return; o = o || {}; var K = window.PocketMasters.kit, h = K.h, M = window.PocketMasters;
      if (o.who && !v2()) root.appendChild(h('div', { class: 'w-ms' }, [facts(o)])); // new look: a fold with their name, in extras()
      var mid = h('div'); root.appendChild(mid); inner = W.mastersSeeing.mount(mid, { scene: o.scene, id: o.id, onDone: o.onDone });
      root.appendChild(h('div', { class: 'w-ms' }, extras(o)));
    }).catch(function () { if (!dead) { root.textContent = 'This part did not load. Go back and open the lesson again.'; } });
    return { destroy: function () { dead = true; if (inner) inner.destroy(); if (root.parentNode) root.parentNode.removeChild(root); } };
  } };
  W.mastersMaster.ready = need;
})();
