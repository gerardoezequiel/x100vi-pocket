/* read-photo: photo with numbered hotspots. window.PocketWidgets.readPhoto */
(function () {
  'use strict';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  // CSS lives in read-photo.css (the page CSP forbids injected style elements); the lesson names it in do.css.
  function style() { /* styles come from read-photo.css */ }
  function mk(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function mount(el, o) {
    o = o || {}; style();
    var spots = o.spots || [], key = 'pocket.street.readphoto.' + (o.id || o.src || 'x');
    var found = []; try { found = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
    var root = mk('div', 'readphoto'), stage = mk('div', 'readphoto-stage'), img = mk('img', 'readphoto-img');
    img.src = o.src || ''; img.alt = o.alt || ''; img.decoding = 'async';
    stage.appendChild(img);
    var note = mk('div', 'readphoto-note', o.prompt || 'Tap a number to see what to look at.'); note.setAttribute('aria-live', 'polite');
    var count = mk('p', 'readphoto-count'), done = mk('div', 'readphoto-done', o.doneText || 'Found all. You read the photo.'); done.hidden = true;
    var btns = [], cleanups = [];
    function save() { try { localStorage.setItem(key, JSON.stringify(found)); } catch (e) {} }
    function refresh() {
      count.textContent = 'Found ' + found.length + ' of ' + spots.length;
      done.hidden = !(spots.length && found.length >= spots.length);
      if (!done.hidden && typeof o.onDone === 'function') o.onDone({ correct: true });
    }
    spots.forEach(function (s, i) {
      var b = mk('button', 'readphoto-spot' + (found.indexOf(i) > -1 ? ' is-found' : ''), String(i + 1));
      b.type = 'button'; b.style.left = s.x + '%'; b.style.top = s.y + '%';
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Point ' + (i + 1) + ': ' + (s.label || ''));
      function on() {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); b.classList.add('is-found');
        note.textContent = '';
        var h = mk('b', null, (i + 1) + '. ' + (s.label || '')); note.appendChild(h); note.appendChild(document.createTextNode(s.text || ''));
        if (found.indexOf(i) < 0) { found.push(i); save(); }
        refresh();
      }
      b.addEventListener('click', on); cleanups.push(function () { b.removeEventListener('click', on); });
      btns.push(b); stage.appendChild(b);
    });
    root.appendChild(stage); root.appendChild(note); root.appendChild(count); root.appendChild(done);
    el.appendChild(root); refresh();
    return { destroy: function () { cleanups.forEach(function (f) { f(); }); if (root.parentNode) root.parentNode.removeChild(root); } };
  }
  W.readPhoto = { mount: mount };
})();
