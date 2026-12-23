/*
 * Story 2: Light falls.
 * A square at the end of the day. Three tapes of numbers under fixed index lines, one place = one stop of light on all three,
 * so every stop the sun takes away has to appear on one of them: first the shutter, then (at the ISO mode's stop) the ISO.
 * Facts: FACTS 12 (full sun, f/8, ISO 250: about 1/1000; one stop = half the light; DR200 needs ISO 250), 4 (AUTO1 1/250, AUTO2 1/125,
 * AUTO3 1/500, max 12800, order of events), 11 (walking pace: 5.6 mm at 1/250, 11.2 mm at 1/125), 9 (dark, people still: f/2, AUTO2, S),
 * 7 (LIVE VIEW HIGHLIGHT ALERT); pages/03 (f/8 to f/2 is four stops; blinking wall or face: -1/3, then -2/3; a blinking lamp is fine).
 */
(function () {
  'use strict';
  var GROUND = 262, STEP = 84;

  function skyline() {
    var s = '<path class="ps-l-mtn" d="M-170 204L-96 160L-52 178L4 128L44 156L92 118L150 168L196 140L236 166L292 132L344 172L392 146L452 180L560 150V270H-170Z"/>';
    s += '<path class="ps-l-snow" d="M4 128L22 141L8 146L-8 143L-14 141ZM92 118L112 135L98 141L84 136L72 134ZM292 132L310 146L296 150L280 146L274 144ZM196 140L208 149L196 153L186 147Z"/>';
    // low houses and the wall with its gate
    s += '<path class="ps-l-wall2" d="M212 262V176H246V166H300V262Z"/><path class="ps-l-hole" d="M224 196h10v18h-10zM258 186h12v20h-12zM258 224h12v16h-12z"/>';
    s += '<path class="ps-l-wall" d="M-170 262V206' + (function () { var t = '', x; for (x = -170; x < 220; x += 16) t += 'H' + (x + 9) + 'V212H' + (x + 16) + 'V206'; return t; })() + 'V262Z"/>';
    s += '<path class="ps-l-hole" d="M132 262V236A18 20 0 0 1 168 236V262Z"/>';
    // the minaret
    s += '<path class="ps-l-tower" d="M50 262V76H102V262Z"/><path class="ps-l-tower" d="M62 76V46H90V76ZM66 46A10 11 0 0 1 86 46Z"/><path class="ps-l-line" d="M76 34V18"/><circle class="ps-l-dot" cx="76" cy="30" r="3.4"/><circle class="ps-l-dot" cx="76" cy="23" r="2.4"/>';
    s += '<path class="ps-l-lit" d="M102 76V262H92V76ZM90 46V76H85V46Z"/><path class="ps-l-hole" d="M70 108A6 7 0 0 1 82 108V130H70ZM70 158A6 7 0 0 1 82 158V182H70ZM72 56h8v12h-8z"/><path class="ps-l-line" d="M50 92H102M50 144H102M50 198H102"/>';
    // ground
    s += '<path class="ps-l-ground" d="M-170 262H560V480H-170Z"/><path class="ps-l-pave" d="M-170 276H560M-170 296H560M-170 324H560M195 262L195 480M150 262L60 480M240 262L330 480M100 262L-60 480M290 262L450 480"/>';
    return s;
  }
  var PALM = '<path class="ps-l-trunk" d="M-3 0L-2 -118H3L4 0Z"/><path class="ps-l-leaf" d="M0 -118C-14 -140 -34 -140 -46 -122C-34 -128 -18 -126 0 -116C-20 -120 -36 -112 -40 -96C-28 -108 -14 -112 1 -114C14 -112 28 -108 40 -94C36 -112 22 -120 2 -116C18 -126 34 -128 46 -120C34 -140 14 -140 0 -118ZM0 -118C-6 -136 -2 -150 8 -156C6 -146 8 -132 2 -117Z"/>';
  var STALL = '<path class="ps-l-stall" d="M282 262V196H372V262Z"/><path class="ps-l-awn" d="M272 196L286 168H370L384 196Z"/><path class="ps-l-awnl" d="M300 196L308 168M328 196V168M356 196L348 168"/><path class="ps-l-cnt" d="M278 262V236H378V262Z"/><path class="ps-l-goods" d="M286 236A9 9 0 0 1 304 236ZM308 236A9 9 0 0 1 326 236ZM332 236A9 9 0 0 1 350 236ZM354 236A8 8 0 0 1 370 236Z"/>';
  // a cat, side on, feet at 0,0, one unit = one pixel; two pairs of legs that swing against each other
  var CAT = '<path d="M-30 -38C-18 -43 4 -42 17 -43C24 -46 27 -53 29 -59L30 -70L37 -63L43 -63L49 -70L51 -58C56 -53 55 -46 48 -43C42 -41 39 -38 36 -33C33 -25 28 -21 20 -20C4 -16 -14 -16 -24 -19C-34 -22 -37 -32 -30 -38Z"/><path d="M-29 -35C-43 -41 -49 -54 -45 -74C-44 -81 -37 -80 -38 -73C-41 -57 -36 -48 -24 -41Z"/>';
  var LEGS = ['<path d="M-32 -30L-18 -24L-25 -13L-24 -3L-20 0H-29L-31 -13ZM20 -28L32 -30L28 -13L28 -3L32 0H23L22 -13Z"/>', '<path d="M-24 -26L-12 -22L-18 -12L-17 -3L-13 0H-22L-24 -12ZM12 -24L24 -26L20 -12L20 -3L24 0H15L14 -12Z"/>'];
  function lamps() {
    return '<path class="ps-l-glowwall" d="M282 236V196H372V236Z"/><path class="ps-l-goodson" d="M286 236A9 9 0 0 1 304 236ZM308 236A9 9 0 0 1 326 236ZM332 236A9 9 0 0 1 350 236ZM354 236A8 8 0 0 1 370 236Z"/><path class="ps-l-pool" d="M278 262H378L420 330H214Z"/>'
      + '<path class="ps-l-bulb" d="M322 198h12l3 14h-18z"/><path class="ps-l-win" d="M224 196h10v18h-10zM258 186h12v20h-12zM72 56h8v12h-8z"/><path class="ps-l-towerlit" d="M50 262V76H102V262Z"/><path class="ps-l-towerlit" d="M62 76V46H90V76Z"/>';
  }

  function build(view, k) {
    var mk = k.mk, css = k.css, add = k.add, E = k.EASE, BOX = [-115, 0, 620, 480];
    function crop(b, inner, cls, parent) { var s = k.svg(b, inner, cls, parent); css(s, { position: 'absolute', left: b[0] + 'px', top: b[1] + 'px', width: b[2] + 'px', height: b[3] + 'px', maxWidth: 'none' }); return s; }
    var fit = mk('div', 'ps-fit', view), scene = mk('div', 'ps-l-scene', fit);
    function op(a) { return { opacity: a }; }
    mk('i', 'ps-l-sky', scene);
    var dusk = mk('i', 'ps-l-sky ps-l-dusk', scene); add(dusk, [[1, op(0)], [2.9, op(1)]]);
    var nightsky = mk('div', 'ps-l-sky ps-l-nsky', scene), st = '', q = 11; add(nightsky, [[3, op(0)], [4.6, op(1)]]);
    for (var i = 0; i < 46; i++) { q = (q * 7919 + 104729) % 100003; var sx = q % 620, sy = (q * 13) % 250, r = 0.7 + (q % 7) / 9; st += '<circle cx="' + sx + '" cy="' + sy + '" r="' + r.toFixed(1) + '"/>'; }
    k.svg([0, 0, 620, 300], st, 'ps-l-stars', nightsky);
    var sun = mk('i', 'ps-l-sun', scene);
    add(sun, [[0, { transform: 'translate(250px,14px)' }], [1, { transform: 'translate(274px,66px)' }], [2, { transform: 'translate(252px,122px)' }], [3, { transform: 'translate(196px,186px)' }], [3.3, { transform: 'translate(176px,212px)' }]]);
    crop(BOX, skyline(), 'ps-l-full', scene);

    // long shadows: the shapes themselves, laid on the ground, stretching as the sun drops
    function shadow(cls, x, y, inner, amp) {
      var w = mk('div', 'ps-l-sh', scene); css(w, { left: x + 'px', top: y + 'px' }); k.svg([-60, -240, 120, 240], inner, cls, w);
      return stretch(w, amp);
    }
    function stretch(w, amp) {
      add(w, [[0, { transform: 'skewX(-34deg) scaleY(' + (-0.16 * amp) + ')', opacity: 0.55 }], [1, { transform: 'skewX(-52deg) scaleY(' + (-0.24 * amp) + ')', opacity: 0.5 }], [2, { transform: 'skewX(-66deg) scaleY(' + (-0.36 * amp) + ')', opacity: 0.42 }], [2.9, { transform: 'skewX(-76deg) scaleY(' + (-0.5 * amp) + ')', opacity: 0 }]]);
      return w;
    }
    shadow('ps-l-shs', 76, GROUND, '<path d="M-26 0V-186H-14V-216H14V-186H26V0Z"/>', 1);
    shadow('ps-l-shs', 196, GROUND, PALM, 1);
    k.svg([-60, -170, 120, 172], PALM, 'ps-l-palm', scene);
    crop([268, 164, 120, 102], STALL, 'ps-l-full', scene);
    var veil = mk('i', 'ps-l-veil', scene); add(veil, [[0.6, op(0)], [2, op(0.2)], [3, op(0.52)], [5, op(0.8)]]);
    var lit = crop([46, 40, 380, 294], lamps(), 'ps-l-full ps-l-lamps', scene); add(lit, [[2.7, op(0)], [3.3, op(1)]]);

    // a cat crosses the square close by, the whole time: a dark shape on the pool of light in the end
    var walk = mk('div', 'ps-l-walk', scene), body = mk('div', 'ps-l-body', walk), DB = [-64, -104, 136, 106];
    var REST = LEGS[0] + LEGS[1] + CAT;
    var own = mk('div', 'ps-l-sh', walk); k.svg(DB, REST, 'ps-l-cat ps-l-catsh', own); stretch(own, 1.2);
    walk.appendChild(body);
    var legs = LEGS.map(function (l) { return k.svg(DB, l, 'ps-l-cat ps-l-legs', body); });
    k.svg(DB, CAT, 'ps-l-cat', body);
    var g2 = k.svg(DB, REST, 'ps-l-cat ps-l-ghost', body), g3 = k.svg(DB, REST, 'ps-l-cat ps-l-ghost', body);
    var x = function (t) { return 20 + 270 * t / 6; }, wf = [], bf = [], lf = [[], []], j;
    for (j = 0; j <= 72; j++) {
      var t = 6 * j / 72, a = x(t), u = Math.sin(a / 9);
      wf.push([t, { transform: 'translate3d(' + a.toFixed(1) + 'px,0,0)' }]); bf.push([t, { transform: 'translateY(' + (-1.4 * Math.abs(u)).toFixed(2) + 'px)' }]);
      lf[0].push([t, { transform: 'skewX(' + (13 * u).toFixed(1) + 'deg)' }]); lf[1].push([t, { transform: 'skewX(' + (-13 * u).toFixed(1) + 'deg)' }]);
    }
    add(walk, wf); add(body, bf); add(legs[0], lf[0]); add(legs[1], lf[1]);
    [[g2, -7], [g3, 7]].forEach(function (g) {
      var on = { opacity: 0.5, transform: 'translateX(' + g[1] + 'px)' }, off = { opacity: 0, transform: 'translateX(0px)' };
      add(g[0], [[4.76, off, E], [4.95, on], [5.3, on, E], [5.5, off]]);
    });

    // the wall of the stall burns out and blinks; it blinks because you scroll, and stops at -2/3
    var hot = crop([280, 194, 94, 44], '<path class="ps-l-burn" d="M282 236V196H372V236Z"/><path class="ps-l-zebra" d="M284 214L300 198M284 234L320 198M302 236L340 198M322 236L360 198M342 236L370 208M362 236L370 228"/>', 'ps-l-full ps-l-lamps', scene);
    var bl = [[5.34, op(0)]], n = 0; for (j = 5.4; j < 5.86; j += 0.04) { bl.push([j, op(n % 2 ? 0.12 : 1), 'steps(1, end)']); n++; } bl.push([5.88, op(0)]); add(hot, bl);
    var down = mk('i', 'ps-l-veil', scene); add(down, [[5.6, op(0)], [5.7, op(0.12)], [5.8, op(0.12)], [5.92, op(0.26)]]);

    // grain rises with ISO
    var grain = mk('i', 'ps-l-grain', scene);
    add(grain, [[2, op(0)], [2.9, op(0.55)], [3.4, op(0.6), E], [3.9, op(0)], [4.3, op(0)], [4.8, op(0.42)], [5, op(0.3)], [6, op(0.26)]]);

    // ---- the three tapes
    var hud = mk('div', 'ps-l-hud', fit);
    function row(name, letter, values, cls) {
      var r = mk('div', 'ps-l-row ' + (cls || ''), hud), nm = mk('span', 'ps-l-name', r);
      if (letter) k.badge(letter, nm); mk('span', '', nm, name);
      var win = mk('div', 'ps-l-win2', r), a = k.tape(win, values, STEP, 'ps-l-tape'), lens = mk('div', 'ps-l-lens', win), b = k.tape(lens, values, STEP, 'ps-l-tape2');
      return { row: r, a: a, b: b, run: function (fr) { [a, b].forEach(function (tp) { add(tp.strip, fr.map(function (f) { return [f[0], tp.at(f[1]), f[2]]; })); }); } };
    }
    var ap = row('Ring', 'A', ['f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2'], 'ps-l-ap');
    var ev = row('Dial', 'E', ['-1', '-2/3', '-1/3', '0', '+1/3'], 'ps-l-ev');
    var sh = row('Shutter', '', ['1/1000', '1/500', '1/250', '1/125', '1/60'], 'ps-l-shu');
    var iso = row('ISO', '', ['250', '500', '1000', '2000', '4000', '8000'], 'ps-l-iso');
    var iso3 = row('ISO', '', ['500', '640', '800', '1000', '1250'], 'ps-l-iso'); // last step: one place = a third of a stop, like the dial
    // the stop: a pin on the shutter tape that meets the edge of the window
    var pin = mk('i', 'ps-l-pin', sh.a.strip), p1 = mk('b', '', pin, 'AUTO1'), p2 = mk('b', '', pin, 'AUTO2'); css(pin, { left: 2.5 * STEP + 'px' });
    add(pin, [[4.58, { transform: 'translateX(0px)' }, E], [4.74, { transform: 'translateX(' + STEP + 'px)' }]]); // AUTO2: the stop moves one place on
    add(p1, [[4.65, op(1), 'steps(1, end)'], [4.66, op(0)]]); add(p2, [[4.65, op(0), 'steps(1, end)'], [4.66, op(1)]]);

    // one place = one stop. Light lost, minus what the ring gives back, is what shutter and ISO have to find.
    ap.run([[0, 0], [3.4, 0, E], [3.92, 4]]);
    sh.run([[0, 0], [0.3, 0, E], [0.94, 1], [1.3, 1, E], [1.9, 2], [4.74, 2, E], [4.95, 3]]);
    iso.run([[0, 0], [2.2, 0], [2.94, 4], [3.4, 4, E], [3.92, 0], [4.46, 0], [4.74, 3], [4.76, 3, E], [4.95, 2]]);
    iso3.run([[5.6, 3, E], [5.7, 2], [5.8, 2, E], [5.9, 1]]);
    ev.run([[0, 3], [5.6, 3, E], [5.7, 2], [5.8, 2, E], [5.9, 1]]);
    [ap, iso].forEach(function (w) { add(w.row, [[5.2, { opacity: 1, transform: 'translateY(0px)' }, E], [5.36, { opacity: 0, transform: 'translateY(-5px)' }]]); });
    [ev, iso3].forEach(function (w) { add(w.row, [[5.36, { opacity: 0, transform: 'translateY(5px)' }, E], [5.52, { opacity: 1, transform: 'translateY(0px)' }]]); });
    return { resize: k.fitter(view, fit, 548) };
  }

  window.PocketStories.stories.light = {
    alt: 'The sun goes down over a square while a cat walks across it. The shutter slows from 1/1000 to 1/250, then ISO climbs from 250 to 4000. Opening the ring to f/2 brings ISO back to 250.',
    steps: [
      { h: 'Light falls', p: 'Noon: f/8, ISO 250, about 1/1000. Scroll, and the sun goes down.' },
      { h: 'The shutter slows first', p: 'Half the light, so twice the time: 1/500. ISO stays as low as it can.' },
      { b: 'I', h: 'AUTO1 stops it at 1/250', p: 'Fast enough for people walking. The shutter meets its stop and waits there.' },
      { b: 'I', h: 'Now ISO climbs', p: '500, 1000, 2000, 4000. More grain, but sharp. It can go up to 12800.' },
      { b: 'A', h: 'Open the ring: f/2', p: 'Four stops of light back at once. ISO falls from 4000 to 250.' },
      { b: 'I', h: 'People still? AUTO2', p: 'Shutter 1/125, one stop less ISO. But at walking pace a cat now moves 11.2 mm, not 5.6 mm.' },
      { b: 'E', h: 'A wall blinks? Minus', p: 'Blinking parts have lost their detail. Turn to -1/3, then -2/3. A blinking lamp is fine.' }
    ],
    end: {
      h: 'Try it: who is moving?',
      p: [],
      ask: [ // FACTS 9, 4; pages/03
        ['Dark souk, people walking. Which mode?', ['AUTO1', 'AUTO2', 'AUTO3'], 0, 'It aims for 1/250. AUTO2 is for people who stand still.'],
        ['Light falls and the shutter is at its stop. What climbs next?', ['The f-number', 'ISO', 'Nothing'], 1, 'Up to 12800. Only then does the shutter go slower still.'],
        ['A lit face blinks on the screen. What do you turn?', ['The dial to plus', 'The ring to f/2', 'The dial to minus'], 2, 'First -1/3, then -2/3.']
      ],
      hand: [['I', 'Press the rear dial, turn to AUTO2, press again. Then go back to AUTO1.'], ['E', 'Turn the corner dial to -1/3, watch the screen, then back to 0.']],
      keep: [['I', 'AUTO1, 1/250: normal, and dark places with people moving'], ['I', 'AUTO2, 1/125: dark, people still'], ['I', 'AUTO3, 1/500: fast action in daylight']],
      go: ['Lower the light yourself', '#/lesson/lf-iso-fall'], also: ['Which mode? Four questions', '#/lesson/lf-iso-pick'],
      small: ['The numbers follow look C2, whose lowest ISO is 250. C1, C3, C5 and C7 start at ISO 500. The blinking needs LIVE VIEW HIGHLIGHT ALERT, in SET UP > SCREEN SETTING > DISP. CUSTOM SETTING.']
    },
    build: build
  };
})();
