/* alife-timer: timed A LIFE drill. window.PocketWidgets.alifeTimer */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var L = ['a', 'l', 'i', 'f', 'e'], NAME = { a: 'A  Aperture', l: 'L  Look', i: 'I  ISO mode', f: 'F  Focus', e: 'E  Exposure dial' };
  var VAR = { a: 'A', l: 'L', i: 'I', f: 'F', e: 'E' };
  // CSS lives in alife-timer.css (the page CSP forbids injected style elements); the lesson names it in do.css.
  function style() { /* styles come from alife-timer.css */ }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function norm(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function mount(el, o) {
    o = o || {}; style();
    var cards = o.cards || [], secs = o.seconds || 10, pass = o.pass || 8, total = o.count || Math.min(10, cards.length);
    var key = 'pocket.street.alifetimer.' + (o.id || 'x');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var root = mk('div', 'alifetimer'); el.appendChild(root);
    var timer = null, raf = 0, destroyed = false, idx = 0, score = 0, deck = [], t0 = 0, picks = {}, locked = false;
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (timer) clearTimeout(timer); timer = null; }
    function pool(k, right) {
      var seen = {}, out = [];
      cards.forEach(function (x) { var v = x.answer[k]; if (!seen[norm(v)]) { seen[norm(v)] = 1; out.push(v); } });
      if (!seen[norm(right)]) out.push(right);
      return out.sort(function (a, b) { return String(a) < String(b) ? -1 : 1; });
    }
    function best() { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
    function start() {
      deck = cards.slice().sort(function () { return Math.random() - 0.5; }).slice(0, total);
      idx = 0; score = 0; next();
    }
    function next() {
      stop(); root.textContent = ''; picks = {}; locked = false;
      if (idx >= deck.length) return finish();
      var c = deck[idx];
      root.appendChild(mk('div', 'alifetimer-meta', 'Card ' + (idx + 1) + ' of ' + deck.length));
      var meta = root.lastChild; meta.appendChild(mk('span', null, 'Score ' + score));
      var bar = mk('div', 'alifetimer-bar'), fill = mk('div', 'alifetimer-fill'); bar.appendChild(fill);
      bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Time left');
      root.appendChild(bar);
      root.appendChild(mk('p', 'alifetimer-sit', c.situation));
      var rows = {};
      L.forEach(function (k) {
        var row = mk('div', 'alifetimer-row'); row.appendChild(mk('span', 'alifetimer-lab', NAME[k]));
        var opts = mk('div', 'alifetimer-opts'); rows[k] = opts;
        var vals = (c.options && c.options[k]) || pool(k, c.answer[k]);
        vals.forEach(function (v) {
          var b = mk('button', 'alifetimer-opt', v); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
          b.addEventListener('click', function () {
            if (locked) return; picks[k] = v;
            Array.prototype.forEach.call(opts.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          });
          opts.appendChild(b);
        });
        row.appendChild(opts); root.appendChild(row);
      });
      var btns = mk('div', 'alifetimer-btns'), check = mk('button', 'primary', 'Check'), show = mk('button', null, 'Show answer');
      check.type = show.type = 'button'; btns.appendChild(show); btns.appendChild(check); root.appendChild(btns);
      var ans = mk('div', 'alifetimer-ans'); ans.hidden = true; root.appendChild(ans);
      function reveal(timedOut, viaShow) {
        if (locked) return; locked = true; stop();
        var right = !timedOut && !viaShow && L.every(function (k) { return norm(picks[k]) === norm(c.answer[k]); });
        if (right) score++;
        L.forEach(function (k) {
          Array.prototype.forEach.call(rows[k].children, function (b) {
            b.disabled = true;
            if (norm(b.textContent) === norm(c.answer[k])) b.classList.add('is-right');
            else if (b.getAttribute('aria-pressed') === 'true') b.classList.add('is-wrong');
          });
        });
        ans.hidden = false;
        ans.textContent = (right ? 'Right. ' : timedOut ? 'Time up. ' : viaShow ? 'Answer: ' : 'Not quite. ') + L.map(function (k) { return k.toUpperCase() + ' ' + c.answer[k]; }).join('  ') + (c.why ? '. ' + c.why : '');
        btns.textContent = '';
        var nb = mk('button', 'primary', idx + 1 >= deck.length ? 'See score' : 'Next card'); nb.type = 'button';
        nb.addEventListener('click', function () { idx++; next(); }); btns.appendChild(nb);
        meta.lastChild.textContent = 'Score ' + score;
      }
      check.addEventListener('click', function () { reveal(false, false); });
      show.addEventListener('click', function () { reveal(false, true); });
      t0 = performance.now();
      function tick(now) {
        if (locked || destroyed) return;
        var left = Math.max(0, secs - (now - t0) / 1000);
        if (reduce) { left = Math.ceil(left); }
        fill.style.transform = reduce ? 'none' : 'scaleX(' + (left / secs) + ')';
        if (reduce) fill.style.width = (left / secs * 100) + '%';
        fill.classList.toggle('is-low', left < 3);
        bar.setAttribute('aria-valuenow', String(Math.ceil(left)));
        if (left <= 0) return reveal(true, false);
        if (reduce) { timer = setTimeout(function () { tick(performance.now()); }, 1000); } else raf = requestAnimationFrame(tick);
      }
      tick(performance.now());
    }
    function finish() {
      root.textContent = '';
      var ok = score >= pass, b = best();
      if (ok && typeof o.onDone === 'function') o.onDone({ correct: true, score: score });
      if (!b || score > b.score) { try { localStorage.setItem(key, JSON.stringify({ score: score, total: deck.length })); } catch (e) {} b = { score: score, total: deck.length }; }
      var r = mk('div', 'alifetimer-result' + (ok ? ' is-pass' : ''));
      r.appendChild(mk('span', null, ok ? 'Passed' : 'Not yet'));
      r.appendChild(mk('b', null, score + ' of ' + deck.length));
      r.appendChild(mk('span', 'alifetimer-best', 'Pass mark ' + pass + '. Best ' + b.score + ' of ' + b.total + '.'));
      root.appendChild(r);
      var btns = mk('div', 'alifetimer-btns'), again = mk('button', 'primary', 'Try again'); again.type = 'button';
      again.addEventListener('click', start); btns.appendChild(again); root.appendChild(btns);
    }
    start();
    return { destroy: function () { destroyed = true; stop(); if (root.parentNode) root.parentNode.removeChild(root); } };
  }
  W.alifeTimer = { mount: mount };
})();
