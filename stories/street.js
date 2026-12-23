/*
 * X100VI Pocket: street stories, the shared kit (loaded by pocket-stories.js before a story with street: true).
 * One real photograph per story. Until the photo is taken, plain marks show where people walk; the photo itself is the reward.
 * A real person is never moved or changed: the empty stage is the photo with the person left out, the cut-out goes back where it was.
 *   camera(fit, k, w, h)      the photo at the height of the stage, with layer(), pose() and lines
 *   life(fit, k, at, values)  the A LIFE plate under the photo, in the last step
 *   finish(end, def, ctx)     your turn (time, frame, talk or pick), the same exercise in Morocco and in London, the master's lesson, the next story
 */
(function () {
  'use strict';
  var PS = window.PocketStories, EASE = 'cubic-bezier(0.45, 0, 0.2, 1)', H = 570, PLACE = 'pocket.masters.place';

  // someone on the move is a plain upright mark, 44 cm wide and 1.70 m high, with footfalls: no drawn people in this app
  // centimetres, foot at 0,0, drawn at `px` pixels per centimetre (draw large, scale down: stays sharp)
  function mark(k, parent, px, cls) {
    var box = k.mk('div', 'sx-who ' + (cls || ''), parent), out = { box: box };
    function part(d) { var s = k.svg([-46, -190, 92, 194], '<path d="' + d + '"/>', 'sx-fig', box); k.css(s, { left: -46 * px + 'px', top: -190 * px + 'px', width: 92 * px + 'px', height: 194 * px + 'px' }); return s; }
    part('M-22 -10L-22 -148A22 22 0 0 1 22 -148L22 -10Z'); out.a = part('M-24 -4L-3 -4L-3 1L-24 1Z'); out.b = part('M3 -4L24 -4L24 1L3 1Z');
    // one footfall after the other between t0 and t1
    out.walk = function (add, t0, t1, n) { [out.a, out.b].forEach(function (e, side) { var fr = [], i; for (i = 0; i <= n; i++) fr.push([t0 + (t1 - t0) * i / n, { opacity: (i + side) % 2 ? 0 : 1 }, 'step-end']); add(e, fr); }); };
    return out;
  }

  function camera(fit, k, w, h, cls) {
    var Q = H / h, BW = w * Q, cam = k.mk('div', 'sx-cam ' + (cls || ''), fit);
    k.css(cam, { width: BW + 'px', height: H + 'px' });
    var C = { el: cam, Q: Q, w: BW,
      // a picture over the whole photo, or over a box of it [x, y, w, h] in photo pixels
      layer: function (src, box, frames) { var i = k.mk('img', 'sx-l', cam), b = box || [0, 0, w, h]; i.alt = ''; i.decoding = 'async'; i.src = k.base + 'img/' + src; k.css(i, { left: b[0] * Q + 'px', top: b[1] * Q + 'px', width: b[2] * Q + 'px', height: b[3] * Q + 'px' }); if (frames) k.add(i, frames); return i; },
      // point (x, y) of the photo, zoom s, placed at (tx, ty) of the 390 x 570 stage; the photo always covers the stage once s is 1 or more
      pose: function (x, y, s, tx, ty) {
        var X = (tx == null ? 195 : tx) - x * Q * s, Y = (ty == null ? 285 : ty) - y * Q * s;
        if (s >= 1) { X = Math.min(0, Math.max(390 - BW * s, X)); Y = Math.min(0, Math.max(H - H * s, Y)); }
        return { transform: 'translate3d(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')' };
      },
      whole: function (y) { return { transform: 'translate3d(0px,' + y + 'px,0) scale(' + (390 / BW).toFixed(4) + ')' }; },
      // a straight line between two points of the photo; it is drawn from the first to the second
      line: function (x0, y0, x1, y1, cls) { var dx = (x1 - x0) * Q, dy = (y1 - y0) * Q, o = k.mk('div', 'sx-line ' + (cls || ''), cam), i = k.mk('i', '', o); k.css(o, { left: x0 * Q + 'px', top: y0 * Q + 'px', width: Math.hypot(dx, dy) + 'px', transform: 'rotate(' + (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) + 'deg)' }); return i; },
      ring: function (x, y, rw, rh, cls) { var r = k.mk('i', 'sx-ring ' + (cls || ''), cam); k.css(r, { left: (x - rw / 2) * Q + 'px', top: (y - rh / 2) * Q + 'px', width: rw * Q + 'px', height: rh * Q + 'px' }); return r; }
    };
    return C;
  }

  // a teapot that pours, drawn for this app; the tip of the spout is 0,0. set(add, [[t, height 0 to 1, easing], ...]) lifts it by `rise` px and pulls the stream with it
  var POT = ['M74 2C58 14 56 52 78 76L142 76C164 52 162 14 146 2Z', 'M84 74L136 74L143 87L77 87Z', 'M79 1C83 -19 97 -29 107 -35L113 -35C123 -29 137 -19 141 1Z', 'M106 -34C99 -43 106 -51 110 -59C114 -51 121 -43 114 -34Z', 'M66 60C40 58 41 27 22 13C16 8 8 5 0 5L-2 -3C10 -7 25 -5 35 4C53 19 50 30 66 32Z', 'M150 10C176 1 201 17 199 40C197 65 172 73 150 66L152 56C168 60 187 56 188 40C189 25 171 14 153 19Z'];
  function pour(k, parent, x, y, rise) {
    var g = k.mk('div', 'sx-pour', parent), jet = k.mk('i', 'sx-jet', g), pot, tilt; k.css(g, { left: x + 'px', top: y + 'px' });
    k.css(jet, { height: rise + 'px', top: -rise - 16 + 'px' });
    pot = k.mk('div', 'sx-pot', g); tilt = k.svg([-20, -80, 660, 440], POT.map(function (d) { return '<path d="' + d + '"/>'; }).join(''), 'sx-fig', pot);
    k.svg([-40, -70, 80, 90], '<path class="sx-tea" d="M-17 -36L17 -36L13 -4L-13 -4Z"/><path class="sx-glass" d="M-21 -62L-14 -2L14 -2L21 -62"/>', 'sx-cup', g); k.mk('i', 'sx-tray', g);
    function up(h) { return Math.max(0.001, 0.2 + 0.8 * h); }
    return { el: g, pot: pot, set: function (add, f) { add(pot, f.map(function (q) { return [q[0], { transform: 'translate3d(0px,' + (-16 - rise * up(q[1])).toFixed(1) + 'px,0) rotate(-31deg)' }, q[2]]; })); add(jet, f.map(function (q) { return [q[0], { transform: 'scaleY(' + up(q[1]).toFixed(4) + ')' }, q[2]]; })); } };
  }

  function op(a) { return { opacity: a }; }
  function life(fit, k, at, values) {
    var plate = k.mk('div', 'ps-f-plate', fit);
    ['A', 'L', 'I', 'F', 'E'].forEach(function (l, i) {
      var c = k.mk('span', 'ps-f-cell', plate); k.badge(l, c); k.mk('b', 'ps-f-v', c, values[i]);
      k.add(c, [[at + i * 0.07, { opacity: 0, transform: 'translateY(22px)' }, EASE], [at + 0.18 + i * 0.07, { opacity: 1, transform: 'translateY(0px)' }]]);
    });
    return plate;
  }

  // ---------------------------------------------------------------- your turn
  // you watch the picture, press the shutter and read the answer: all three have to fit above the tabs, so on a short screen the whole scene gets smaller
  function room(k, find, row, H) {
    var wide = 0, LINE = 70; // the answer: two lines and the space above them (.sx-say)
    function fit() {
      var tabs = document.querySelector('.tabs'), z = Math.max(0.5, Math.min(1, (window.innerHeight - (tabs ? tabs.offsetHeight : 0) - row.offsetHeight - LINE) / H));
      wide = window.innerWidth; k.css(find, { height: H * z + 'px' }); k.css(find.querySelector('.sx-fit'), { height: H + 'px', transform: z < 1 ? 'scale(' + z.toFixed(4) + ')' : 'none' });
    }
    fit(); k.on(window, 'resize', function () { if (window.innerWidth !== wide) fit(); });
  }
  // time: something moves for o.secs, you press; o.judge(t from 0 to 1) returns [kept, words]
  function timeTurn(host, k, o) {
    var mk = k.mk, find = mk('div', 'sx-finder', host), anims = [], defs = [], state = 'rest', miss = 0, calm = k.calm();
    k.css(find, { height: (o.height || 390) + 'px' }); find.setAttribute('role', 'img'); find.setAttribute('aria-label', o.alt);
    var api = { add: function (el, frames) { defs.push([el, frames.map(function (f) { var q = { offset: Math.max(0, Math.min(1, f[0])), easing: f[2] || 'linear' }; for (var n in f[1]) q[n] = f[1][n]; return q; })]); } };
    var kk = Object.assign({}, k, { add: api.add }), reveal = o.scene(find, kk), dark = mk('i', 'sx-blink', find);
    anims = defs.map(function (d) { var f = d[1]; if (f[0].offset > 0) f.unshift(Object.assign({}, f[0], { offset: 0 })); if (f[f.length - 1].offset < 1) f.push(Object.assign({}, f[f.length - 1], { offset: 1 })); var a = d[0].animate(f, { duration: o.secs * 1000, fill: 'both' }); a.pause(); a.currentTime = 0; return a; });
    var row = mk('div', 'sx-row sx-time', host), slide = null;
    if (calm) { slide = mk('input', 'sx-range', row); slide.type = 'range'; slide.min = 0; slide.max = 200; slide.value = 0; slide.setAttribute('aria-label', 'Let time pass'); }
    var b = mk('button', 'sx-shutter', row, calm ? 'Take' : 'Start'), say = mk('p', 'sx-say', host); b.type = 'button'; say.setAttribute('role', 'status');
    room(k, find, row, o.height || 390);
    function each(f) { anims.forEach(f); }
    function now() { return Math.min(1, (anims[0].currentTime || 0) / (o.secs * 1000)); }
    function label(t) { b.textContent = t; }
    function run() { reveal(false); say.textContent = ''; say.className = 'sx-say'; each(function (a) { a.currentTime = 0; a.playbackRate = Math.max(0.55, 1 - miss * 0.15); a.play(); }); state = 'run'; label('Take'); }
    function take() {
      each(function (a) { a.pause(); }); var r = o.judge(now());
      dark.classList.add('on'); setTimeout(function () { dark.classList.remove('on'); if (r[0]) reveal(true); }, 90);
      say.textContent = r[1]; say.className = 'sx-say' + (r[0] ? ' ok' : '');
      if (r[0]) { state = 'kept'; label('Again'); if (!o.got) { o.got = true; k.done(); } } else { miss++; state = 'rest'; label('Again'); }
    }
    if (slide) k.on(slide, 'input', function () { reveal(false); say.textContent = ''; each(function (a) { a.currentTime = slide.value / 200 * o.secs * 1000 * 0.999; }); });
    anims[0].onfinish = function () { if (state !== 'run') return; state = 'rest'; label('Again'); say.textContent = o.gone || 'They have gone. Someone else will come.'; };
    k.on(b, 'click', function () { if (calm) take(); else if (state === 'run') take(); else run(); });
    host.sxTurn = { seek: function (t) { reveal(false); each(function (a) { a.pause(); a.currentTime = t * o.secs * 1000; }); state = 'run'; label('Take'); }, press: take };
  }

  // frame: tap the photo to move a small frame over it; the bar shows what is inside; you keep your own crop
  function frameTurn(host, k, o) {
    var mk = k.mk, find = mk('div', 'sx-finder sx-tapper', host), W = find.clientWidth || 390, HH = W * o.h / o.w, x = o.at[0], y = o.at[1], fw = o.fw, fh = fw * (o.ratio || 1.25);
    k.css(find, { height: HH + 'px' }); find.tabIndex = 0; find.setAttribute('role', 'application'); find.setAttribute('aria-label', o.alt + ' Tap the photo, or use the arrow keys, to move the frame.');
    var img = mk('img', 'sx-whole', find); img.src = k.base + 'img/' + o.src; img.alt = ''; k.css(img, { width: W + 'px' });
    var fr = mk('div', 'sx-frame', find), dark = mk('i', 'sx-blink', find), bar = o.map ? mk('div', 'sx-bar', host) : null, parts = (o.parts || []).map(function (p) { var i = mk('i', p.cls, bar); i.setAttribute('aria-hidden', 'true'); return i; });
    k.css(fr, { width: fw * W + 'px', height: fh * W + 'px' });
    var row = mk('div', 'sx-row', host), b = mk('button', 'sx-shutter', row, 'Take'), say = mk('p', 'sx-say', host), kept = false; b.type = 'button'; say.setAttribute('role', 'status');
    function clamp(v, a, c) { return Math.max(a, Math.min(c, v)); }
    function share() { // count the cells of the colour map inside the frame; without a map: the frame itself, in parts of the photo
      if (!o.map) { var q = fh * W / HH; return [x - fw / 2, y - q / 2, x + fw / 2, y + q / 2]; }
      var M = o.map, R = M.length, C = M[0].length, n = [0, 0, 0, 0], t = 0, hf = fh * W / HH, r, c;
      for (r = Math.round((y - hf / 2) * R); r < Math.round((y + hf / 2) * R); r++) for (c = Math.round((x - fw / 2) * C); c < Math.round((x + fw / 2) * C); c++) if (M[r] && M[r][c] != null) { n[+M[r][c]]++; t++; }
      return n.map(function (v) { return v / t; });
    }
    function draw() {
      x = clamp(x, fw / 2, 1 - fw / 2); y = clamp(y, fh * W / HH / 2, 1 - fh * W / HH / 2);
      k.css(fr, { transform: 'translate3d(' + ((x - fw / 2) * W).toFixed(1) + 'px,' + (y * HH - fh * W / 2).toFixed(1) + 'px,0)' });
      var s = share(), left = 0; (o.map ? o.parts : []).forEach(function (p, i) { var v = p.of.reduce(function (a, j) { return a + s[j]; }, 0); k.css(parts[i], { transform: 'translateX(' + (left * 100).toFixed(1) + '%) scaleX(' + Math.max(0.0001, v).toFixed(4) + ')' }); left += v; });
      return s;
    }
    // kept: the whole crop, as large as the finder allows, and nothing of the photo outside it
    function open(yes) {
      var X = (x - fw / 2) * W, Y = y * HH - fh * W / 2, s = Math.min(1 / fw, HH / (fh * W)); kept = yes; find.classList.toggle('kept', yes);
      k.css(img, { clipPath: yes ? 'inset(' + [Y, W - X - fw * W, HH - Y - fh * W, X].map(function (v) { return Math.max(0, v).toFixed(1) + 'px'; }).join(' ') + ')' : 'none',
        transform: yes ? 'translate3d(' + ((W - fw * W * s) / 2 - X * s).toFixed(1) + 'px,' + ((HH - fh * W * s) / 2 - Y * s).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')' : 'none' });
      b.textContent = yes ? 'Again' : 'Take';
    }
    k.on(find, 'click', function (e) { if (kept) return; var r = find.getBoundingClientRect(); x = (e.clientX - r.left) / r.width; y = (e.clientY - r.top) / r.height; say.textContent = ''; draw(); });
    k.on(find, 'keydown', function (e) { var d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key]; if (!d || kept) return; e.preventDefault(); x += d[0]; y += d[1]; say.textContent = ''; draw(); });
    k.on(b, 'click', function () {
      if (kept) { open(false); say.textContent = ''; say.className = 'sx-say'; return; }
      var r = o.judge(share()); dark.classList.add('on'); setTimeout(function () { dark.classList.remove('on'); if (r[0]) open(true); }, 90);
      say.textContent = r[1]; say.className = 'sx-say' + (r[0] ? ' ok' : ''); if (r[0] && !o.got) { o.got = true; k.done(); }
    });
    say.textContent = 'Tap the photo to move the frame.';
    host.sxTurn = { move: function (a, c) { x = a; y = c; return draw(); }, press: function () { b.click(); } };
    draw();
  }

  // talk: you say the words, they answer; the shutter works after a yes
  // o.words [text, meaning]; o.stalls [{ at: transform, says: 'no' | 'yes' }]; o.reply { hello, no, yes }; o.near: transform of the kept photo
  function talkTurn(host, k, o) {
    var mk = k.mk, find = mk('div', 'sx-finder', host), cam; k.css(find, { height: (o.height || 340) + 'px' }); find.setAttribute('role', 'img'); find.setAttribute('aria-label', o.alt);
    cam = o.scene(find, k); var mine = mk('b', 'sx-word sx-mine', find), theirs = mk('b', 'sx-word sx-theirs', find), dark = mk('i', 'sx-blink', find);
    var row = mk('div', 'sx-talk', host), list = mk('div', 'sx-words', row), b = mk('button', 'sx-shutter', row, 'Take'), say = mk('p', 'sx-say', host), at = 0, st = 0, kept = false, wait = 0; b.type = 'button'; say.setAttribute('role', 'status');
    function tell(t, ok) { say.textContent = t; say.className = 'sx-say' + (ok ? ' ok' : ''); }
    function speak(e, t) { e.textContent = t; e.classList.toggle('on', !!t); }
    function stall(i) { at = i; st = 0; kept = false; k.css(cam, o.stalls[i].at); speak(mine, ''); speak(theirs, ''); b.textContent = 'Take'; }
    function answer(t) { speak(theirs, ''); clearTimeout(wait); wait = setTimeout(function () { speak(theirs, t); }, k.calm() ? 0 : 420); }
    function word(i) {
      if (kept) { stall(0); tell(''); }
      var no = o.stalls[at].says === 'no';
      if (i === 0) { if (st) return tell('You have said hello.'); st = 1; speak(mine, o.words[0][0]); answer(o.reply.hello); return tell(''); }
      if (i === 1) { if (!st) return tell('Too fast. Say hello first.'); if (st === 2) return tell(no ? 'You asked, and it is a no.' : 'You have your yes. Take the photo.'); st = 2; speak(mine, o.words[1][0]); answer(no ? o.reply.no : o.reply.yes); return tell(''); }
      if (st < 2) return tell('For what? Ask first.');
      if (!no) return tell('You have your yes. Take the photo.');
      stall(at + 1); tell('Good. Now the next stall.');
    }
    o.order.forEach(function (i) { var w = mk('button', '', list, o.words[i][0]); w.type = 'button'; w.setAttribute('aria-label', o.words[i][0] + ', ' + o.words[i][1]); k.on(w, 'click', function () { word(i); }); });
    k.on(b, 'click', function () {
      if (kept) { stall(0); return tell(''); }
      if (st < 2) return tell(st ? 'You have only said hello. Ask.' : 'Camera down. Say hello first.');
      if (o.stalls[at].says === 'no') return tell('They said no. Thank them and walk on.');
      dark.classList.add('on'); clearTimeout(wait); setTimeout(function () { dark.classList.remove('on'); k.css(cam, o.near); speak(mine, ''); speak(theirs, ''); }, 90);
      kept = true; b.textContent = 'Again'; tell(o.keep, true); if (!o.got) { o.got = true; k.done(); }
    });
    host.sxTurn = { say: word, press: function () { b.click(); } };
    room(k, find, row, o.height || 340); stall(0);
  }

  // one part [x, y, w] of a photo (w0 wide) in a box tw x th; the image keeps its own shape
  function crop(k, box, src, w0, h0, at, tw) { var i = k.mk('img', 'sx-l', box), q = tw / at[2]; i.src = k.base + 'img/' + src; i.alt = ''; i.decoding = 'async'; k.css(i, { left: -at[0] * q + 'px', top: -at[1] * q + 'px', width: w0 * q + 'px', height: h0 * q + 'px' }); return i; }

  // pick: small photos side by side. One keeper: circle it. With o.order: tap them in order, 0 to n - 1; afterwards they lie in that order
  // o.tiles [{ src, w, h, at: [x, y, w], alt, say, ok }]; o.cols; o.judge(picks) returns [kept, words]
  function pickTurn(host, k, o) {
    var mk = k.mk, G = 6, find = mk('div', 'sx-finder sx-pick', host), W = find.clientWidth || 390, tw = (W - G * (o.cols + 1)) / o.cols, th = tw / 1.5, picks = [], kept = false, big = null;
    k.css(find, { height: Math.ceil(o.tiles.length / o.cols) * (th + G) + G + 'px' }); find.setAttribute('role', 'group'); find.setAttribute('aria-label', o.alt);
    function slot(i) { return { translate: (G + i % o.cols * (tw + G)).toFixed(1) + 'px ' + (G + Math.floor(i / o.cols) * (th + G)).toFixed(1) + 'px' }; /* not transform: design.css clears that on a pressed button under Reduce Motion, and the tap misses */ }
    var bs = o.tiles.map(function (t, i) { var b = mk('button', 'sx-tile', find); b.type = 'button'; b.setAttribute('aria-label', t.alt); k.css(b, { width: tw + 'px', height: th + 'px' }); k.css(b, slot(i)); crop(k, b, t.src, t.w, t.h, t.at, tw); b.sxN = mk('b', '', b); k.on(b, 'click', function () { tap(i); }); return b; });
    if (!o.order) { big = mk('div', 'sx-big', find); }
    var dark = mk('i', 'sx-blink', find), row = mk('div', 'sx-row', host), b = mk('button', 'sx-shutter', row, 'Keep'), say = mk('p', 'sx-say', host); b.type = 'button'; say.setAttribute('role', 'status');
    function tell(t, ok) { say.textContent = t; say.className = 'sx-say' + (ok ? ' ok' : ''); }
    function draw() { bs.forEach(function (e, i) { var n = picks.indexOf(i); e.classList.toggle('on', n >= 0); e.setAttribute('aria-pressed', String(n >= 0)); e.sxN.textContent = o.order && n >= 0 ? n + 1 : ''; e.disabled = kept; }); }
    function tap(i) { var n = picks.indexOf(i); picks = n >= 0 ? picks.slice(0, n) : o.order ? picks.concat(i) : [i]; tell(''); draw(); }
    function again() { kept = false; picks = []; find.classList.remove('kept'); bs.forEach(function (e, i) { k.css(e, slot(i)); }); b.textContent = 'Keep'; tell(''); draw(); }
    function press() {
      if (kept) return again();
      var r = o.judge(picks); dark.classList.add('on'); tell(r[1], r[0]);
      if (r[0]) { kept = true; b.textContent = 'Again'; if (!o.got) { o.got = true; k.done(); } }
      setTimeout(function () { dark.classList.remove('on'); if (!r[0]) return; draw(); find.classList.add('kept'); if (big) { var t = o.tiles[picks[0]]; big.textContent = ''; crop(k, big, t.src, t.w, t.h, t.at, W); } else picks.forEach(function (i, n) { k.css(bs[i], slot(n)); }); }, 90);
    }
    k.on(b, 'click', press); draw(); tell(o.hint);
    host.sxTurn = { pick: tap, press: press };
  }

  // ---------------------------------------------------------------- after the story
  function finish(end, def, k) {
    var mk = k.mk, e = def.end, on = k.on; end.classList.add('sx-end');
    mk('h2', '', end, e.task);
    var turn = mk('div', 'sx-turn', end); (e.pick ? pickTurn : e.talk ? talkTurn : e.frame ? frameTurn : timeTurn)(turn, k, e.pick || e.talk || e.frame || e.time);
    // the same exercise, here or at home
    var out = mk('section', 'sx-out', end), seg = mk('div', 'sx-seg', out), p = mk('p', 'sx-do', out), place = 'Morocco', bs = [];
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Where are you?');
    try { place = localStorage.getItem(PLACE) === 'London' ? 'London' : 'Morocco'; } catch (x) { /* private mode */ }
    function show() { p.textContent = e.out[place]; bs.forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === place); }); }
    ['Morocco', 'London'].forEach(function (n) { var b = mk('button', '', seg, n); b.type = 'button'; bs.push(b); on(b, 'click', function () { place = n; try { localStorage.setItem(PLACE, n); } catch (x) { /* private mode */ } show(); }); });
    show();
    var a = mk('a', 'btn primary full ps-go', end, e.lesson); a.href = '#/lesson/' + k.lesson;
    if (k.next) { var n = mk('a', 'sx-next', end), i = mk('img', '', n); i.src = k.next.still; i.alt = ''; i.loading = 'lazy'; mk('span', '', n, k.next.title); n.href = k.next.href; }
    mk('p', 'ps-small', end, e.credit);
  }

  PS.street = { mark: mark, pour: pour, camera: camera, crop: crop, life: life, finish: finish, op: op, EASE: EASE };
})();
