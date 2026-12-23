/* The first run: where are you, what is in your hand, then out. Four taps, no typing, no permissions; the Journal asks for a name when a day is first shared.
   PocketHello.fresh()          Promise<boolean>: true only on a phone with nothing saved. Any doubt or error is false: a phone with data never sees this
   PocketHello.hand()           'new' | 'known' | 'phone' | null (never asked: treat as 'new')
   PocketHello.mount(el, opts)  opts {step, plate, onPlace(name), base}. Returns {destroy}
   Storage: localStorage now:hello ({hand, at}). Direction: EXPERIENCE.md 4. Styles: now/hello.css and now/now.css. */
(function (root) {
  'use strict';
  var PLACES = ['Essaouira', 'Marrakesh', 'Toubkal', 'London', 'Elsewhere'];
  var HANDS = [['new', 'An X100VI, new to me'], ['known', 'An X100VI I know well'], ['phone', 'Just this phone']];
  var MARK = '<svg class="w-hello-mark" viewBox="33 22 154 156" aria-hidden="true"><path class="w-hello-lens" d="M100 156A56 56 0 0 1 100 44"/><path class="w-hello-rays" d="M105.5 55.3L109.9 19.3M116.9 58.3L134.1 15.9M127.2 64.1L161.0 19.5M135.6 72.5L174.5 42.4M141.5 82.7L178.2 67.4M144.6 94.1L188.7 88.3M144.6 105.9L197.4 112.9M141.5 117.3L180.7 133.6M135.6 127.5L164.8 150.2M127.2 135.9L155.7 173.4M116.9 141.7L131.6 177.8M105.5 144.7L109.6 178.0"/></svg>'; // a1/altair-mark.svg
  /* the new look only: a plan for the first two cards, a street in section for the last two. The old look keeps the mark */
  function art() { return MARK + '<div class="w-hello-plan" aria-hidden="true"></div>'; }
  function read() { try { return JSON.parse(root.localStorage.getItem('now:hello')); } catch (e) { return null; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function fresh() {
    try {
      var ls = root.localStorage, i, P = root.PocketProgress;
      for (i = 0; i < ls.length; i++) if (ls.key(i) !== 'x100vi-theme') return Promise.resolve(false);
      if (!P || !P.synced || !root.indexedDB || !root.indexedDB.databases) return Promise.resolve(false);
      return Promise.all([P.synced, root.indexedDB.databases()]).then(function (r) {
        if (!P.info.ok || !P.info.first || P.info.restored) return false;
        return !r[1].some(function (d) { return /^pocket-(journal|map)/.test(d.name); });
      }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function mount(el, o) {
    var step = Math.min(4, Math.max(1, Number(o.step) || 1)), hand = (read() || {}).hand, leave = function (h) { root.location.replace(h); }, go = function (n) { leave(o.base + '/' + n); }; // one step in the phone's history for all four cards
    if (step === 4 && !hand) step = 3; // a direct link to the last card: ask first
    var lt = root.PocketNow ? root.PocketNow.light(Date.now()) : 'day';
    var row = function (v, t) { return '<button type="button" class="w-hello-pick" data-v="' + esc(v) + '">' + esc(t) + '</button>'; };
    var top = (step > 1 ? '<a class="back" href="' + o.base + '/' + (step - 1) + '">Back</a>' : '<span></span>') + '<a class="w-hello-skip" href="#/today">Skip</a>';
    var body = step === 1
      ? art() + '<h1 class="w-now-word"><span>Altair</span></h1><p class="w-hello-line">Learn to read a city, walk it and make something from it.</p><p class="w-now-meta">Works with no signal. What you keep stays on this phone.</p><button type="button" class="w-hello-go" data-v="2">Start</button>'
      : step === 2
        ? art() + '<h1>Where are you?</h1><div class="w-hello-list">' + PLACES.map(function (p) { return row(p, p); }).join('') + '</div>'
        : step === 3
          ? art() + '<h1>What is in your hand?</h1><div class="w-hello-list">' + HANDS.map(function (h) { return row(h[0], h[1]); }).join('') + '</div>'
          : hand === 'phone'
            ? art() + '<h1>One photo, one sound and one line make a whole day.</h1><button type="button" class="w-hello-go" data-v="out">Go out</button>'
            : art() + '<h1>Five letters, then walk out</h1><div class="instrument w-hello-plate">' + (o.plate || '') + '</div>' + (hand === 'new' // someone who has just met the five letters needs to see them first
              ? '<button type="button" class="w-hello-go" data-v="show">Show me where they are</button><button type="button" class="w-hello-more" data-v="out">They are set</button>'
              : '<button type="button" class="w-hello-go" data-v="out">They are set</button>');
    el.innerHTML = '<section class="w-now w-hello w-hello-' + step + '" data-light="' + lt + '"><div class="w-hello-top">' + top + '</div>' + body + '</section>';
    root.document.documentElement.classList.add('w-hello-on');
    el.querySelectorAll('button[data-v]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-v');
        if (step === 1) go(2);
        else if (step === 2) { if (o.onPlace) o.onPlace(v); go(3); }
        else if (step === 3) { try { root.localStorage.setItem('now:hello', JSON.stringify({ hand: v, at: Date.now() })); } catch (e) { /* not saved: the app works the same */ } go(4); }
        else if (v === 'show') root.location.hash = '#/lesson/cam-six'; // Back returns to this card, where They are set is waiting
        else leave('#/today');
      });
    });
    el.querySelectorAll('.back, .w-hello-skip').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); leave(a.getAttribute('href')); }); });
    return { destroy: function () { root.document.documentElement.classList.remove('w-hello-on'); } };
  }
  root.PocketHello = { ok: true, fresh: fresh, hand: function () { return (read() || {}).hand || null; }, mount: mount };
})(typeof window === 'undefined' ? globalThis : window);
