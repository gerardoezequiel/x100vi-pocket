/* bingo: 5 x 5 card, 24 items plus free centre. window.PocketWidgets.bingo */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  // CSS lives in bingo.css (the page CSP forbids injected style elements); the lesson names it in do.css.
  function style() { /* styles come from bingo.css */ }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  var LINES = [];
  (function () { var i, j, r, c; for (i = 0; i < 5; i++) { r = []; c = []; for (j = 0; j < 5; j++) { r.push(i * 5 + j); c.push(j * 5 + i); } LINES.push(r, c); }
    LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]); })();
  function mount(el, o) {
    o = o || {}; style();
    var items = (o.items || []).slice(0, 24), free = o.free || 'Free', key = 'pocket.street.bingo.' + (o.id || 'x');
    var cells = items.slice(0, 12).concat([free], items.slice(12)); /* centre is index 12 */
    var ticks = []; try { ticks = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
    if (ticks.indexOf(12) < 0) ticks.push(12);
    var root = mk('div', 'bingo'), grid = mk('div', 'bingo-grid'), status = mk('p', 'bingo-status'), btns = [];
    status.setAttribute('aria-live', 'polite'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Bingo card');
    function lines() { return LINES.filter(function (l) { return l.every(function (i) { return ticks.indexOf(i) > -1; }); }); }
    function refresh() {
      var ls = lines(), inLine = {};
      ls.forEach(function (l) { l.forEach(function (i) { inLine[i] = 1; }); });
      btns.forEach(function (b, i) { b.setAttribute('aria-pressed', ticks.indexOf(i) > -1 ? 'true' : 'false'); b.classList.toggle('is-line', !!inLine[i]); });
      var n = ticks.length - 1;
      status.textContent = (n >= 24 ? 'Full card. ' : ls.length ? 'Line! ' + ls.length + (ls.length === 1 ? ' line. ' : ' lines. ') : '') + n + ' of 24 ticked.';
      status.classList.toggle('is-win', ls.length > 0);
      if (ls.length && typeof o.onDone === 'function') o.onDone({ correct: true });
      try { localStorage.setItem(key, JSON.stringify(ticks)); } catch (e) {}
    }
    cells.forEach(function (t, i) {
      var b = mk('button', 'bingo-cell', t); b.type = 'button';
      b.addEventListener('click', function () {
        if (i === 12) return;
        var p = ticks.indexOf(i); if (p > -1) ticks.splice(p, 1); else ticks.push(i);
        refresh();
      });
      btns.push(b); grid.appendChild(b);
    });
    var reset = mk('button', 'bingo-reset', 'Clear card'); reset.type = 'button';
    reset.addEventListener('click', function () { ticks = [12]; refresh(); });
    root.appendChild(grid); root.appendChild(status); root.appendChild(reset); el.appendChild(root); refresh();
    return { destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); } };
  }
  W.bingo = { mount: mount };
})();
