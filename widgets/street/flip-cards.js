/* flip-cards: flip, knew it / again, repeats misses. window.PocketWidgets.flipCards */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  // CSS lives in flip-cards.css (the page CSP forbids injected style elements); the lesson names it in do.css.
  function style() { /* styles come from flip-cards.css */ }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  // new look: each sentence in two languages. The French fills the screen, to hold up; the Darija is small, to say.
  function holdUp(el, o, own, fr) {
    var root = mk('div', 'holdup'), seen = {}, at = 0, from = null;
    var dlg = mk('dialog', 'holdup-full'), top = mk('p', 'holdup-lang', 'Fran\u00e7ais'), big = mk('p', 'holdup-big'), say = mk('p', 'holdup-say'), bar = mk('div', 'holdup-bar');
    big.lang = top.lang = 'fr';
    [big, say].forEach(function (x) { x.setAttribute('aria-live', 'polite'); }); // Next changes both: VoiceOver says them
    function button(cls, txt, fn) { var b = mk('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
    function fit() { // the largest size at which no word breaks and all of it stands above the Darija
      big.style.fontSize = '32px'; // a long sentence at the last size would push the Darija down and give too much room
      var room = say.getBoundingClientRect().top - top.getBoundingClientRect().bottom - 24, px = 160;
      do { px -= 4; big.style.fontSize = px + 'px'; } while (px > 32 && (big.scrollWidth > big.clientWidth || big.offsetHeight > room));
      dlg.scrollTop = 0;
    }
    function show(i) {
      at = i; big.textContent = fr[i].back.replace(/ ([?!])/g, '\u00a0$1').replace(/'/g, '\u2019');
      say.textContent = ''; say.appendChild(mk('span', null, 'Say it in Darija: ')); say.appendChild(mk('b', null, own[i].back));
      if (!dlg.open) dlg.showModal();
      fit(); seen[i] = 1;
      if (Object.keys(seen).length === fr.length && typeof o.onDone === 'function') o.onDone({ correct: true });
    }
    fr.forEach(function (c, i) { root.appendChild(button('holdup-row', c.front.replace(' (French)', ''), function () { from = this; show(i); })); });
    bar.appendChild(button('holdup-close', 'Close', function () { dlg.close(); }));
    bar.appendChild(button('holdup-next', 'Next', function () { show((at + 1) % fr.length); }));
    [top, big, say, bar].forEach(function (x) { dlg.appendChild(x); });
    dlg.setAttribute('aria-label', 'Hold up the phone'); root.appendChild(dlg); el.appendChild(root);
    dlg.addEventListener('close', function () { if (from) from.focus({ preventScroll: true }); }); // Safari gives a tapped button no focus to go back to
    var again = function () { if (dlg.open) fit(); };
    window.addEventListener('resize', again);
    return { destroy: function () { window.removeEventListener('resize', again); if (dlg.open) dlg.close(); if (root.parentNode) root.parentNode.removeChild(root); } };
  }
  function mount(el, o) {
    o = o || {}; style();
    var fr = (o.cards || []).filter(function (c) { return c.hint === 'French'; }), own = (o.cards || []).filter(function (c) { return c.hint === 'Darija'; });
    if (document.documentElement.getAttribute('data-look') === 'v2' && fr.length && fr.length === own.length && window.HTMLDialogElement) return holdUp(el, o, own, fr);
    var cards = o.cards || [], key = 'pocket.street.flipcards.' + (o.id || 'x');
    var queue = cards.map(function (_, i) { return i; }), known = 0, back = false, st = null;
    try { st = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (st && Array.isArray(st.queue) && st.queue.every(function (i) { return i >= 0 && i < cards.length; })) { queue = st.queue; known = st.known || 0; }
    function save() { try { localStorage.setItem(key, JSON.stringify({ queue: queue, known: known })); } catch (e) {} }
    var root = mk('div', 'flipcards'); el.appendChild(root);
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw() {
      root.textContent = '';
      if (!queue.length) {
        root.appendChild(mk('div', 'flipcards-done', 'All ' + cards.length + ' known.'));
        if (typeof o.onDone === 'function') o.onDone({ correct: true });
        var b = mk('div', 'flipcards-btns'), r = mk('button', 'primary', 'Start again'); r.type = 'button';
        r.addEventListener('click', function () { queue = cards.map(function (_, i) { return i; }); known = 0; back = false; save(); draw(); });
        b.appendChild(r); root.appendChild(b); return;
      }
      var c = cards[queue[0]];
      root.appendChild(mk('p', 'flipcards-count', known + ' known, ' + queue.length + ' to go'));
      var card = mk('button', 'flipcards-card' + (back ? ' is-back' : ''));
      card.type = 'button'; card.appendChild(mk('span', null, back ? c.back : c.front));
      if (!back && c.hint) card.appendChild(mk('span', 'flipcards-hint', 'Hint: ' + c.hint));
      if (!back) card.appendChild(mk('span', 'flipcards-hint', 'Tap to flip'));
      card.setAttribute('aria-label', (back ? 'Back: ' : 'Front: ') + (back ? c.back : c.front) + '. Tap to flip.');
      card.addEventListener('click', function () {
        if (reduce) { back = !back; return draw(); }
        card.classList.add('is-flip'); setTimeout(function () { back = !back; draw(); }, 120);
      });
      root.appendChild(card);
      var btns = mk('div', 'flipcards-btns'), again = mk('button', null, 'Again'), knew = mk('button', 'primary', 'Knew it');
      again.type = knew.type = 'button'; again.disabled = knew.disabled = !back;
      again.addEventListener('click', function () { var i = queue.shift(); queue.splice(Math.min(3, queue.length), 0, i); back = false; save(); draw(); });
      knew.addEventListener('click', function () { queue.shift(); known++; back = false; save(); draw(); });
      btns.appendChild(again); btns.appendChild(knew); root.appendChild(btns);
    }
    draw();
    return { destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); } };
  }
  W.flipCards = { mount: mount };
})();
