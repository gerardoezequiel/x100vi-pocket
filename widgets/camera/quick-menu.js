/*
 * X100VI Pocket widget: quickMenu. The 16-tile Quick Menu planned in FACTS 8: Q to open,
 * the focus stick to move, the rear dial to change, Q to close.
 *
 *   PocketWidgets.quickMenu.mount(el, {
 *     open: true,                      start with the menu open (default: closed, press Q)
 *     tile: 3,                         tile selected at start (1 to 16)
 *     look: 'C2',                      look picked at start (default C1)
 *     tasks: [{ say: 'The sky burns out. Fix it.', tile: 3, value: 'DR400', close: true }],
 *     onDone: fn                       called once when every task is done: { correct: true }
 *   }) -> { destroy() }
 *
 * Tiles, "normally" and "touch it when": FACTS 8 and page 08. Look values: FACTS 5. Option lists: the
 * official manual via extra/settings.json. After picking the look again FACTS 8 says to check flash, metering
 * and sound, so the undo leaves those three tiles as they are and asks the reader to check them.
 */
(function () {
  'use strict';
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var P = 'w-quickMenu-';

  function range(a, b, st) { var o = []; for (var v = a; v <= b + 1e-9; v += st) o.push((v > 0 ? '+' : '') + (Math.round(v * 10) / 10)); return o; }

  // FACTS 5: the seven looks (film simulation, dynamic range, white balance, highlight, shadow)
  var LOOKS = [
    ['C1', 'EASY REALA ACE', 'REALA ACE', 'DR400', 'AUTO', '-1', '0'],
    ['C2', 'KODACHROME 64', 'CLASSIC CHROME', 'DR200', 'DAYLIGHT', '0', '+0.5'],
    ['C3', 'APPALACHIAN NEGATIVE', 'NOSTALGIC Neg.', 'DR400', '5200K', '-1.5', '0'],
    ['C4', 'TRI-X 400', 'ACROS+R FILTER', 'DR200', 'DAYLIGHT', '+1', '+4'],
    ['C5', 'PACIFIC BLUES', 'CLASSIC Neg.', 'DR400', '5800K', '-2', '+3'],
    ['C6', 'FLUORESCENT NIGHT', 'NOSTALGIC Neg.', 'DR200', 'FLUORESCENT LIGHT-2', '-1', '-1.5'],
    ['C7', 'TMAX P3200', 'ACROS', 'DR400', '5500K', '+1', '+3']
  ];
  var FILMS = ['PROVIA/STANDARD', 'Velvia/VIVID', 'ASTIA/SOFT', 'CLASSIC CHROME', 'REALA ACE', 'PRO Neg. Hi', 'PRO Neg. Std', 'CLASSIC Neg.', 'NOSTALGIC Neg.', 'ETERNA/CINEMA', 'ETERNA BLEACH BYPASS', 'ACROS', 'ACROS+Ye FILTER', 'ACROS+R FILTER', 'ACROS+G FILTER', 'MONOCHROME', 'MONOCHROME+Ye FILTER', 'MONOCHROME+R FILTER', 'MONOCHROME+G FILTER', 'SEPIA'];
  var WBS = ['WHITE PRIORITY', 'AUTO', 'AMBIENCE PRIORITY', 'CUSTOM 1', 'CUSTOM 2', 'CUSTOM 3', 'COLOR TEMPERATURE', 'DAYLIGHT', 'SHADE', 'FLUORESCENT LIGHT-1', 'FLUORESCENT LIGHT-2', 'FLUORESCENT LIGHT-3', 'INCANDESCENT', 'UNDERWATER'];

  // FACTS 8. look: value comes from the look; keep: not stored in the look (FACTS 6)
  var T = [
    null,
    { n: 1, label: 'LOOK', name: 'SELECT CUSTOM SETTING', normal: 'Your look', when: 'You want to see which look is on', opts: LOOKS.map(function (l) { return l[0]; }) },
    { n: 2, label: 'FILM', name: 'FILM SIMULATION', normal: 'From the look', when: 'You want to try another film', opts: FILMS, look: 2 },
    { n: 3, label: 'DR', name: 'DYNAMIC RANGE', normal: 'From the look', when: 'The sky burns out: DR400', opts: ['DR AUTO', 'DR100', 'DR200', 'DR400'], look: 3 },
    { n: 4, label: 'WB', name: 'WHITE BALANCE', normal: 'From the look', when: 'Lamps give an odd colour', opts: WBS, look: 4 },
    { n: 5, label: 'FACE', name: 'FACE/EYE DETECTION SETTING', normal: 'OFF', when: 'One person: EYE AUTO', opts: ['OFF', 'EYE OFF', 'EYE AUTO', 'RIGHT EYE PRIORITY', 'LEFT EYE PRIORITY'] },
    { n: 6, label: 'SUBJ', name: 'SUBJECT DETECTION SETTING', normal: 'OFF', when: 'Cats, dogs, motorbikes', opts: ['OFF', 'ANIMAL', 'BIRD', 'AUTOMOBILE', 'MOTORCYCLE&BIKE', 'AIRPLANE', 'TRAIN'] },
    { n: 7, label: 'AF-C', name: 'AF-C CUSTOM SETTINGS', normal: 'SET 1', when: 'People crossing in front: SET 2', opts: ['SET 1', 'SET 2', 'SET 3', 'SET 4', 'SET 5', 'SET 6'] },
    { n: 8, label: 'MF', name: 'MF ASSIST', normal: 'Normal', when: 'Focusing by hand: FOCUS PEAK HIGHLIGHT', opts: ['OFF', 'FOCUS PEAK HIGHLIGHT', 'DIGITAL SPLIT IMAGE', 'DIGITAL MICROPRISM'] },
    { n: 9, label: 'HIGH', name: 'HIGHLIGHT TONE', normal: 'From the look', when: 'Harsh sun: lower', opts: range(-2, 4, 0.5), look: 5 },
    { n: 10, label: 'SHAD', name: 'SHADOW TONE', normal: 'From the look', when: 'Dark areas too black: lower', opts: range(-2, 4, 0.5), look: 6 },
    { n: 11, label: 'FLASH', name: 'FLASH FUNCTION SETTING', normal: 'OFF', when: 'Night, with permission: TTL', opts: ['OFF', 'TTL'], keep: true },
    { n: 12, label: 'METER', name: 'PHOTOMETRY', normal: 'MULTI', when: 'A lit face in the dark: SPOT', opts: ['MULTI', 'CENTER WEIGHTED', 'SPOT', 'AVERAGE'], keep: true },
    { n: 13, label: 'TIMER', name: 'SELF-TIMER', normal: 'OFF', when: 'You want to be in the photo', opts: ['OFF', '2 SEC', '10 SEC'] },
    { n: 14, label: 'SHUTTER', name: 'SHUTTER TYPE', normal: 'Both', when: 'Silence: ELECTRONIC. It can bend fast movement', opts: ['MECHANICAL + ELECTRONIC', 'MECHANICAL SHUTTER', 'ELECTRONIC SHUTTER'] },
    { n: 15, label: 'SOUND', name: 'SOUND & FLASH', normal: 'ON', when: 'Quiet places: OFF. Flash needs ON', opts: ['ON', 'OFF'], keep: true },
    { n: 16, label: 'CLAR', name: 'CLARITY', normal: '0', when: 'Never. Other values add a pause', opts: range(-5, 5, 1), def: '0' }
  ];
  var GROUPS = ['The look', 'Face and AI focus', 'The light', 'Speed and quiet'];

  function mount(root, opts) {
    opts = opts || {};
    var tasks = opts.tasks || [];
    var ti = 0, done = false;
    var open = !!opts.open;
    var cur = Math.min(16, Math.max(1, opts.tile || 1));
    var V = {};
    var look = Math.max(0, LOOKS.map(function (l) { return l[0]; }).indexOf(opts.look));
    var listeners = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    function fromLook(keepToo) {
      var L = LOOKS[look];
      for (var n = 2; n <= 16; n++) {
        var t = T[n];
        if (t.keep && !keepToo) continue;
        V[n] = t.look ? L[t.look] : (t.def || t.opts[0]);
      }
      V[1] = L[0];
    }
    fromLook(true);

    root.classList.add(P + 'root');
    root.innerHTML =
      (tasks.length ? '<div class="' + P + 'task" aria-live="polite"></div>' : '') +
      '<div class="' + P + 'scr" aria-live="polite"></div>' +
      '<div class="' + P + 'pad" role="group" aria-label="Camera controls">' +
        '<button type="button" class="' + P + 'q" data-act="q" aria-label="Q button">Q</button>' +
        '<div class="' + P + 'stick" role="group" aria-label="Focus stick">' +
          '<button type="button" data-mv="-4" aria-label="Stick up" class="' + P + 'up">&#9650;</button>' +
          '<button type="button" data-mv="-1" aria-label="Stick left" class="' + P + 'lt">&#9664;</button>' +
          '<button type="button" data-mv="1" aria-label="Stick right" class="' + P + 'rt">&#9654;</button>' +
          '<button type="button" data-mv="4" aria-label="Stick down" class="' + P + 'dn">&#9660;</button>' +
        '</div>' +
        '<div class="' + P + 'dial" role="group" aria-label="Rear dial">' +
          '<button type="button" data-dial="-1" aria-label="Turn the rear dial left">&#8634;</button>' +
          '<span>rear dial</span>' +
          '<button type="button" data-dial="1" aria-label="Turn the rear dial right">&#8635;</button>' +
        '</div>' +
      '</div>' +
      '<div class="' + P + 'card" aria-live="polite"></div>' +
      '<button type="button" class="' + P + 'fn1" data-act="fn1">Fn1: pick ' + LOOKS[look][0] + ' again (undo)</button>' +
      '<p class="' + P + 'fb" aria-live="polite"></p>' +
      '<p class="' + P + 'plan">This is the plan from the manual. Your camera shows the factory tiles until you set these.</p>';
    var scr = root.querySelector('.' + P + 'scr');
    var card = root.querySelector('.' + P + 'card');
    var taskEl = root.querySelector('.' + P + 'task');
    var fn1 = root.querySelector('.' + P + 'fn1');
    var fbEl = root.querySelector('p.' + P + 'fb');

    function notes() {
      var out = [];
      if (V[5] !== 'OFF' && V[6] !== 'OFF') out.push('Faces and subjects switch each other off.');
      if ((V[5] !== 'OFF' || V[6] !== 'OFF') && (cur === 12 || cur === 5 || cur === 6)) out.push('PHOTOMETRY has no effect while face or subject detection is on.');
      if (V[11] === 'TTL' && V[15] === 'OFF') out.push('The flash needs SOUND & FLASH ON.');
      if (V[16] !== '0') out.push('CLARITY is not 0: the camera now pauses after each photo.');
      if (V[14] === 'ELECTRONIC SHUTTER' && cur === 14) out.push('Silent, but it can bend fast movement.');
      return out;
    }

    function changed(n) {
      var t = T[n];
      return t.look ? V[n] !== LOOKS[look][t.look] : V[n] !== (t.def || t.opts[0]);
    }

    function renderScreen(anim) {
      if (!open) {
        scr.className = P + 'scr ' + P + 'live';
        scr.innerHTML = '<p class="' + P + 'big">Live view</p><p class="' + P + 'small">Press Q to open the Quick Menu.</p>';
      } else {
        scr.className = P + 'scr';
        var t = T[cur];
        var g = '';
        for (var n = 1; n <= 16; n++) {
          g += '<button type="button" class="' + P + 'tile' + (n === cur ? ' ' + P + 'cur' : '') + (n > 1 && changed(n) ? ' ' + P + 'chg' : '') + '" data-tile="' + n + '" aria-label="' + n + ' ' + esc(T[n].name) + ': ' + esc(V[n]) + '">' +
            '<i>' + n + '</i><b>' + esc(T[n].label) + '</b></button>';
        }
        scr.innerHTML = '<div class="' + P + 'top"><p class="' + P + 'tname">' + t.n + ' ' + esc(t.name) + '</p>' +
          '<p class="' + P + 'tval">' + esc(cur === 1 ? V[1] + ' ' + LOOKS[look][1] : V[cur]) + '</p></div>' +
          '<div class="' + P + 'grid">' + g + '</div>';
        if (anim && !reduced()) {
          var v = scr.querySelector('.' + P + 'tval');
          v.classList.add(P + 'tick');
        }
      }
      renderCard();
    }

    function renderCard() {
      var t = T[cur], ns = notes();
      card.innerHTML = '<h3>' + esc(t.name) + '</h3>' +
        '<p class="' + P + 'grp">Tile <span class="' + P + 'num">' + t.n + '</span> \u00b7 ' + GROUPS[Math.floor((cur - 1) / 4)] + '</p>' +
        '<dl><dt>Normally</dt><dd>' + esc(t.normal) + (t.look ? ' (' + esc(LOOKS[look][0]) + ': ' + esc(LOOKS[look][t.look]) + ')' : '') + '</dd>' +
        '<dt>Touch it when</dt><dd>' + esc(t.when) + '</dd></dl>' +
        (ns.length ? '<div class="' + P + 'notes"><p class="' + P + 'lbl">Watch out</p><ul>' + ns.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '');
      fn1.textContent = 'Fn1: pick ' + LOOKS[look][0] + ' again (undo)';
    }

    function segs(n, of) {
      var s = ''; for (var i = 0; i < of; i++) s += '<i class="' + (i < n ? P + 'ok' : (i === n ? P + 'now' : '')) + '"></i>';
      return '<div class="' + P + 'segs" aria-label="Task ' + (n + 1) + ' of ' + of + '"><span>' + s + '</span><b>' + (n + 1 < 10 ? '0' : '') + (n + 1) + '/' + (of < 10 ? '0' : '') + of + '</b></div>';
    }
    function showTask(msg, good) {
      if (!taskEl) return;
      if (done) { taskEl.className = P + 'task ' + P + 'good'; taskEl.innerHTML = '<p><b>Done.</b> ' + esc(msg || 'Now try it on your camera once the tiles are set.') + '</p>'; return; }
      var k = tasks[ti];
      taskEl.className = P + 'task' + (good ? ' ' + P + 'good' : '');
      taskEl.innerHTML = (tasks.length > 1 ? segs(ti, tasks.length) : '') +
        '<p class="' + P + 'say">' + esc(k.say) + '</p>' + (msg ? '<p class="' + P + 'fb">' + esc(msg) + '</p>' : '');
    }
    function check(action) {
      if (!tasks.length || done) return;
      var k = tasks[ti];
      var valueOk = !k.value || String(V[k.tile]).toUpperCase() === String(k.value).toUpperCase();
      var needOpen = k.open && !k.tile;
      if (needOpen && open) return next();
      if (!k.tile) { if (k.closeOnly && action === 'q' && !open) next(); return; }
      if (valueOk && cur === k.tile && (!k.close || (!open && action === 'q'))) return next();
      if (valueOk && cur === k.tile && k.close && open) showTask('Right value. Now close the menu with Q.');
      else if (cur === k.tile && !valueOk && action === 'dial') showTask('Right tile. Keep turning the rear dial.');
    }
    function next() {
      ti++;
      if (ti >= tasks.length) { done = true; showTask(); if (typeof opts.onDone === 'function') opts.onDone({ correct: true }); }
      else showTask('Yes. Next one.', true);
    }

    function move(d) {
      if (!open) return;
      var row = Math.floor((cur - 1) / 4), col = (cur - 1) % 4;
      if (d === 1) col = (col + 1) % 4; if (d === -1) col = (col + 3) % 4;
      if (d === 4) row = (row + 1) % 4; if (d === -4) row = (row + 3) % 4;
      cur = row * 4 + col + 1;
      renderScreen(false); check('move');
    }
    function dial(d) {
      if (!open) return;
      var t = T[cur];
      var o = t.opts, i = o.indexOf(V[cur]);
      if (cur === 4 && i < 0) i = o.indexOf('COLOR TEMPERATURE');
      if (cur === 1) {
        look = (look + d + 7) % 7; fromLook(false);
      } else {
        i = (i < 0 ? 0 : i + d + o.length) % o.length; V[cur] = o[i];
        // FACTS 8: faces and subjects switch each other off
        if (cur === 5 && V[5] !== 'OFF') V[6] = 'OFF';
        if (cur === 6 && V[6] !== 'OFF') V[5] = 'OFF';
      }
      renderScreen(true); check('dial');
    }

    on(root, 'click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.act === 'q') { open = !open; renderScreen(false); check('q'); return; }
      if (b.dataset.act === 'fn1') { fromLook(false); renderScreen(true); fbEl.textContent = 'The look is picked again. Now check flash, metering and sound.'; return; }
      fbEl.textContent = '';
      if (b.dataset.mv) { move(+b.dataset.mv); return; }
      if (b.dataset.dial) { dial(+b.dataset.dial); return; }
      if (b.dataset.tile) { cur = +b.dataset.tile; renderScreen(false); check('move'); }
    });
    on(root, 'keydown', function (e) {
      if (!open || !e.target.closest('.' + P + 'scr')) return;
      var m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
      if (m) { move(m); var nb = scr.querySelector('[data-tile="' + cur + '"]'); if (nb) nb.focus(); e.preventDefault(); }
    });

    renderScreen(false);
    if (tasks.length) showTask();

    return {
      destroy: function () {
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        root.innerHTML = ''; root.classList.remove(P + 'root');
      }
    };
  }

  window.PocketWidgets = window.PocketWidgets || {};
  window.PocketWidgets.quickMenu = { mount: mount };
})();
