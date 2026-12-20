/* flip-cards: flip, knew it / again, repeats misses. window.PocketWidgets.flipCards */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  // CSS lives in flip-cards.css (the page CSP forbids injected style elements); the lesson names it in do.css.
  function style() { /* styles come from flip-cards.css */ }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function mount(el, o) {
    o = o || {}; style();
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
