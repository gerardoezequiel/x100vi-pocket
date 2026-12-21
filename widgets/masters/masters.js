/* X100VI Pocket: masters course, part 2: the photographers. Original drawings only: each shows an idea, never a copy of a famous picture.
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
          marks: function (q) { var p = me.pos(q[0]); return [ring(84, 74, 50), ring(p[0], p[1], 30), line('M214 2 L66 238', '6 6'), num(1, 84, 74), num(2, p[0] + 36, p[1] - 20), num(3, 196, 60)]; } };
      },
      judge: function (q) { var t = q[0]; return t < 0.34 ? [0, 'The stage is still empty on that side. He would keep waiting.'] : t < 0.52 ? [0, 'Close. The umbrella is drifting along the top edge; let it come down into the light.'] : t > 0.72 ? [0, t > 0.84 ? 'Gone. The umbrella is in the shadow or out of the frame.' : 'Late. It touches the shadow line, and two shapes become one.'] : [1, 'Kept. The second circle answers the first.']; },
      why: ['The fountain was always there: a heavy circle in the dark corner.', 'The umbrella repeats the circle, small, in the opposite corner, in full light.', 'The diagonal keeps them apart. He built this first and pressed last.']
    });

    /* Fan Ho: a tall lane, a wedge of light, and a hard crop */
    own('fanho', {
      name: 'Wait, then crop hard', alt: 'A tall lane between dark walls. A beam of light falls across it. One small person walks through.',
      task: 'Wait until the small person is in the beam. Then crop away everything the light does not touch.',
      controls: [{ label: 'Wait', a: 'Earlier', b: 'Later', start: 0.05, n: 60, play: 5000 }, { label: 'Crop', a: 'Whole frame', b: 'Thin strip', start: 0, n: 40 }], best: [0.5, 0.8],
      x: function (t) { return 60 + 240 * t; }, w: function (t) { return 180 - 156 * t; },
      build: function (id) {
        var me = this, beam = 'M150 0 L186 0 L232 240 L120 240 Z', clip = v('clipPath', { id: id }, [path(beam)]), dark = fig('walk', '#0D0B0A'), lit = fig('walk', '#0D0B0A'), sh = path('M-6 0 L8 0 L34 40 L14 40 Z', '#8D7D5E');
        var l = rect(-200, 0, 200, 240, '#000', { opacity: 0.86 }), r = rect(360, 0, 200, 240, '#000', { opacity: 0.86 }), e1 = rect(0, 0, 2, 240, '#FFFDFA'), e2 = rect(0, 0, 2, 240, '#FFFDFA');
        return { els: [v('defs', null, [clip]), rect(0, 0, 360, 240, '#241F1B'), path('M0 0 H126 L104 188 L0 226 Z', '#191512'), path('M360 0 H214 L252 188 L360 226 Z', '#1E1915'), rect(24, 40, 44, 74, '#2C2621'), rect(292, 30, 40, 84, '#2C2621'), rect(20, 140, 50, 60, '#2C2621'), path(beam, '#E9D9AE'), path('M156 0 L180 0 L200 190 L148 190 Z', '#F5E9C6', { opacity: 0.6 }), dark, v('g', { 'clip-path': 'url(#' + id + ')' }, [sh, lit]), l, r, e1, e2],
          draw: function (q) { var x = me.x(q[0]), w = me.w(q[1]), c = 178; at(dark, x, 204, 0.5); at(lit, x, 204, 0.5); at(sh, x, 204, 0.62); set(l, { x: c - w - 200 }); set(r, { x: c + w }); set(e1, { x: c - w - 1, opacity: w < 175 ? 1 : 0 }); set(e2, { x: c + w - 1, opacity: w < 175 ? 1 : 0 }); },
          marks: function (q) { var x = me.x(q[0]); return [ring(x, 180, 34), num(1, 170, 40), num(2, x, 128), num(3, clamp(178 - me.w(q[1]) - 18, 14, 160), 90)]; } };
      },
      judge: function (q) { var x = this.x(q[0]), w = this.w(q[1]); if (x < 158) return [0, 'Too early. The person is still in the dark.']; if (x > 202) return [0, 'The beam is empty again. Wait for the next one.']; if (w > 92) return [0, 'Good moment. But the dark walls and windows add nothing. Crop them away.']; if (w < 32) return [0, 'Too thin: the light has no shape left.']; return [1, 'Kept. A tall strip, one beam, one person.']; },
      why: ['The beam is the subject. It was there before anyone came.', 'The person is tiny, so the light looks huge.', 'The crop throws away two thirds of the frame. Your 40 megapixels allow it.']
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
          marks: function (q) { var h = lerp(82, 186, q[0]), s = lerp(1.15, 2.05, q[1]), y = h + lerp(s * 93, s * 52, q[0]); return [ring(236, y - 92 * s, 11 * s), line('M6 ' + h + ' H354', '6 6'), num(1, 236 + 11 * s + 16, clamp(y - 92 * s, 16, 200)), num(2, 30, h), num(3, 150, 212)]; } };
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
          marks: function () { return [line('M124 92 L214 84 L226 62', '6 6'), num(1, 124, 70), num(2, 206, 60), num(3, 330, 60)]; } };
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
          marks: function (q) { var o = me.off(q[0]); return [line('M' + (12 + o) + ' 146 H' + (348 + o)), num(1, 180 + o, 28), num(2, 43 + o, 74), num(3, 319 + o, 74)]; } };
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
  }

  W.mastersMaster = { mount: function (el, o) {
    var inner = null, dead = false, root = document.createElement('div'); root.className = 'w-ms-host'; el.appendChild(root);
    need().then(function () {
      if (dead) return; o = o || {}; var K = window.PocketMasters.kit, h = K.h, M = window.PocketMasters;
      if (o.who) root.appendChild(h('div', { class: 'w-ms' }, [h('dl', { class: 'w-ms-who' }, o.who.map(function (r) { return h('div', null, [h('dt', { text: r[0] }), h('dd', { text: r[1] })]); }))]));
      var mid = h('div'); root.appendChild(mid); inner = W.mastersSeeing.mount(mid, { scene: o.scene, id: o.id, onDone: o.onDone });
      var works = o.works && h('section', { class: 'w-ms-look' }, [h('h3', { class: 'w-ms-h', text: 'The real pictures' }), h('ul', { class: 'w-ms-links' }, o.works.map(function (w) {
        return h('li', null, [h('a', { href: w.url, target: '_blank', rel: 'noopener noreferrer' }, [h('b', { text: w.title + (w.year ? ', ' + w.year : '') }), h('span', { text: 'Open at ' + w.where }), h('small', { text: 'Their page, needs internet.' })]), h('p', { class: 'w-ms-note', text: w.see }), h('p', { class: 'w-ms-note', text: 'Settings: ' + (w.settings || 'not recorded.') })]);
      }))]);
      var tryit = o.tryit && h('section', null, [h('h3', { class: 'w-ms-h', text: 'On your X100VI' }), h('ul', { class: 'w-ms-try' }, o.tryit.map(function (t) { return h('li', { text: t }); }))]);
      var care = o.care && h('section', { class: 'w-ms-care' }, [h('h3', { class: 'w-ms-h', text: 'Leave this behind' }), h('p', { text: o.care })]);
      var quote = o.quote && h('figure', { class: 'w-ms-quote' }, [h('blockquote', { text: o.quote.text }), h('figcaption', { text: o.quote.source })]);
      root.appendChild(h('div', { class: 'w-ms' }, [works, quote, tryit, M.field(o.field, o.id), care]));
    }).catch(function () { if (!dead) { root.textContent = 'This part did not load. Go back and open the lesson again.'; } });
    return { destroy: function () { dead = true; if (inner) inner.destroy(); if (root.parentNode) root.parentNode.removeChild(root); } };
  } };
  W.mastersMaster.ready = need;
})();
