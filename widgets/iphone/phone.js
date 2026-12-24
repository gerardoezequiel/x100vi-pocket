/* Altair: which iPhone, and its lenses. Two widgets that share one list of models.
   PocketWidgets.iphoneModel   pick your model, see what it has (lenses, Night mode, Styles, ProRAW, buttons)
   PocketWidgets.iphoneLenses  the same lane through each of your lenses, with the X100VI's view drawn in
   Every value comes from Apple: tech specs pages and the iPhone User Guide (iOS 27) "supported models" lists,
   checked on 21 Dec 2026 (sources: HANDOVER-iphone and sources/A-capture.md, B-look-sound.md).
   null means Apple's pages did not settle it: the widget then says to check on the phone.
   Storage: localStorage "pocket.iphone.v1" = the chosen model id. Nothing else is stored. CSP-safe. */
(function () {
  'use strict';
  var V2 = document.documentElement.getAttribute('data-look') === 'v2', HERE = document.currentScript && document.currentScript.src;
  var NS = 'http://www.w3.org/2000/svg';
  var W = (window.PocketWidgets = window.PocketWidgets || {});
  var KEY = 'pocket.iphone.v1';

  /* uw: 13 = Ultra Wide with Apple's mm figure, true = Ultra Wide without one, false = none.
     main / crop2: mm as Apple prints them (null = not printed). tele: optical Telephoto buttons.
     l35: the zoom button of the 35 mm Main lens option. styles: 0 none, 1, 2, 3 = Apple's "Photographic Styles", "... 2", "... 3".
     raw: Apple ProRAW (Apple: iPhone 12 Pro and later Pro models). action and cc: Action button, Camera Control. */
  var M = [
    { id: 'i11', name: 'iPhone 11', uw: true, main: null, crop2: null, tele: [], l35: null, night: true, styles: 0, raw: false, macro: false, action: false, cc: false },
    { id: 'i11p', name: 'iPhone 11 Pro or Pro Max', uw: true, main: null, crop2: null, tele: [{ x: '2x' }], l35: null, night: true, styles: 0, raw: false, macro: false, action: false, cc: false },
    { id: 'se2', name: 'iPhone SE (2nd generation)', uw: false, main: null, crop2: null, tele: [], l35: null, night: false, styles: 0, raw: false, macro: false, action: false, cc: false },
    { id: 'i12', name: 'iPhone 12 or 12 mini', uw: true, main: null, crop2: null, tele: [], l35: null, night: true, styles: 0, raw: false, macro: false, action: false, cc: false },
    { id: 'i12p', name: 'iPhone 12 Pro', uw: true, main: null, crop2: null, tele: [{ x: '2x' }], l35: null, night: true, styles: 0, raw: true, macro: false, action: false, cc: false },
    { id: 'i12pm', name: 'iPhone 12 Pro Max', uw: true, main: null, crop2: null, tele: [{ x: '2.5x' }], l35: null, night: true, styles: 0, raw: true, macro: false, action: false, cc: false },
    { id: 'se3', name: 'iPhone SE (3rd generation)', uw: false, main: null, crop2: null, tele: [], l35: null, night: false, styles: 1, raw: false, macro: false, action: false, cc: false },
    { id: 'i13', name: 'iPhone 13 or 13 mini', uw: true, main: null, crop2: null, tele: [], l35: null, night: true, styles: 1, raw: false, macro: false, action: false, cc: false },
    { id: 'i13p', name: 'iPhone 13 Pro or Pro Max', uw: true, main: null, crop2: null, tele: [{ x: '3x' }], l35: null, night: true, styles: 1, raw: true, macro: true, action: false, cc: false },
    { id: 'i14', name: 'iPhone 14 or 14 Plus', uw: 13, main: 26, crop2: null, tele: [], l35: null, night: true, styles: 1, raw: false, macro: false, action: false, cc: false },
    { id: 'i14p', name: 'iPhone 14 Pro or Pro Max', uw: 13, main: 24, crop2: 48, tele: [{ x: '3x', mm: 77 }], l35: null, night: true, styles: 1, raw: true, macro: true, action: false, cc: false },
    { id: 'i15', name: 'iPhone 15 or 15 Plus', uw: 13, main: 26, crop2: 52, tele: [], l35: null, night: true, styles: 1, raw: false, macro: false, action: false, cc: false },
    { id: 'i15p', name: 'iPhone 15 Pro', uw: 13, main: 24, crop2: 48, tele: [{ x: '3x', mm: 77 }], l35: '1.5x', night: true, styles: 1, raw: true, macro: true, action: true, cc: false },
    { id: 'i15pm', name: 'iPhone 15 Pro Max', uw: 13, main: 24, crop2: 48, tele: [{ x: '5x', mm: 120 }], l35: '1.5x', night: true, styles: 1, raw: true, macro: true, action: true, cc: false },
    { id: 'i16e', name: 'iPhone 16e', uw: false, main: 26, crop2: 52, tele: [], l35: null, night: true, styles: 1, raw: false, macro: false, action: true, cc: false },
    { id: 'i16', name: 'iPhone 16 or 16 Plus', uw: 13, main: 26, crop2: 52, tele: [], l35: null, night: true, styles: 2, raw: false, macro: true, action: true, cc: true },
    { id: 'i16p', name: 'iPhone 16 Pro or Pro Max', uw: 13, main: 24, crop2: 48, tele: [{ x: '5x', mm: 120 }], l35: '1.5x', night: true, styles: 2, raw: true, macro: true, action: true, cc: true },
    { id: 'i17e', name: 'iPhone 17e', uw: false, main: 26, crop2: 52, tele: [], l35: null, night: true, styles: 1, raw: false, macro: false, action: true, cc: false },
    { id: 'i17', name: 'iPhone 17', uw: 13, main: 26, crop2: 52, tele: [], l35: null, night: true, styles: 2, raw: false, macro: true, action: true, cc: true },
    { id: 'air', name: 'iPhone Air', uw: false, main: 26, crop2: 52, tele: [], l35: '1.4x', night: true, styles: 2, raw: null, macro: false, action: true, cc: true },
    { id: 'i17p', name: 'iPhone 17 Pro or Pro Max', uw: 13, main: 24, crop2: 48, tele: [{ x: '4x', mm: 100 }, { x: '8x', mm: 200 }], l35: '1.5x', night: true, styles: 2, raw: true, macro: true, action: true, cc: true },
    { id: 'i18p', name: 'iPhone 18 Pro or Pro Max', uw: 13, main: 24, crop2: 48, tele: [{ x: '4x', mm: 100 }, { x: '8x', mm: 200 }], l35: '1.5x', night: true, styles: 3, raw: true, macro: true, action: true, cc: true },
    { id: 'duo', name: 'iPhone Duo', uw: 13, main: 26, crop2: 52, tele: [], l35: '1.4x', night: true, styles: 3, raw: null, macro: true, action: false, cc: true }
  ];
  function byId(id) { for (var i = 0; i < M.length; i++) if (M[i].id === id) return M[i]; return null; }
  function load() { try { return byId(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save(m) { try { localStorage.setItem(KEY, m.id); } catch (e) { /* private mode: works for this visit only */ } }

  /* the lenses of one model, widest first; mm only where Apple prints it */
  function lenses(m) {
    var out = [];
    if (m.uw) out.push({ x: '0.5x', z: 0.5, mm: m.uw === 13 ? 13 : null });
    out.push({ x: '1x', z: 1, mm: m.main });
    if (m.l35) out.push({ x: m.l35, z: parseFloat(m.l35), mm: 35, extra: true });
    if (m.crop2) out.push({ x: '2x', z: 2, mm: m.crop2 });
    m.tele.forEach(function (t) { out.push({ x: t.x, z: parseFloat(t.x), mm: t.mm || null }); });
    return out;
  }
  window.PocketIphone = { models: M, get: load, lenses: lenses, key: KEY };

  function fill(e, a, kids) {
    var k, v;
    if (a) for (k in a) {
      v = a[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function h(t, a, k) { return fill(document.createElement(t), a, k); }
  function s(t, a, k) { return fill(document.createElementNS(NS, t), a, k); }

  function picker(on, cur, onPick) {
    var id = 'wip' + Math.random().toString(36).slice(2, 7);
    var sel = h('select', { class: 'w-iphone-pick', id: id });
    sel.appendChild(h('option', { value: '', text: 'Choose your iPhone' }));
    M.forEach(function (m) { var o = h('option', { value: m.id, text: V2 ? m.name.replace(/^iPhone /, '') : m.name }); if (cur && cur.id === m.id) o.selected = true; sel.appendChild(o); });
    on(sel, 'change', function () { var m = byId(sel.value); if (m) { save(m); onPick(m); } });
    return h('div', null, [h('label', { class: 'w-iphone-sr', for: id, text: 'Your iPhone model' }), sel]);
  }
  function shell(root, name) {
    root.textContent = '';
    var offs = [];
    var box = h('div', { class: 'w-iphone w-iphone-' + name });
    root.appendChild(box);
    return {
      box: box,
      on: function (t, ev, fn) { t.addEventListener(ev, fn); offs.push(function () { t.removeEventListener(ev, fn); }); },
      destroy: function () { offs.forEach(function (f) { f(); }); offs = []; if (box.parentNode) box.parentNode.removeChild(box); }
    };
  }
  function yes(v, no) { return v === true ? 'Yes' : v === false ? (no || 'No') : 'Check on the phone'; }

  W.iphoneModel = {
    mount: function (root, opt) {
      opt = opt || {};
      var sh = shell(root, 'model'), fired = false;
      var out = h('div'), st = h('p', { class: 'w-iphone-sr', role: 'status', 'aria-live': 'polite' });
      var photo = V2 && HERE ? framePhoto() : null;
      function show(m) {
        out.textContent = '';
        if (!m) return;
        if (photo) photo.draw(m, null);
        var row = h('div', { class: 'w-iphone-lenses', role: 'list', 'aria-label': 'Your lenses' });
        lenses(m).forEach(function (l) { row.appendChild(h('div', { class: 'w-iphone-lens', role: 'listitem' }, [h('b', { text: l.x }), l.mm ? h('span', { text: l.mm + ' mm' }) : null])); });
        out.appendChild(row);
        var style = ['No', 'Photographic Styles', 'Photographic Styles 2', 'Photographic Styles 3'][m.styles];
        var list = h('ul', { class: 'w-iphone-has' });
        [['Night mode', yes(m.night)], ['Styles', style], ['Apple ProRAW', yes(m.raw)], ['Macro', yes(m.macro)], ['Action button', yes(m.action)], ['Camera Control', yes(m.cc)]].forEach(function (r) {
          list.appendChild(h('li', { class: r[1] === 'No' ? 'no' : '' }, [h('span', { text: r[0] }), h('span', { text: r[1] })]));
        });
        out.appendChild(list);
        st.textContent = m.name + ': ' + lenses(m).length + ' lenses.';
        if (!fired && typeof opt.onDone === 'function') { fired = true; try { opt.onDone({ correct: true }); } catch (e) { /* host */ } }
      }
      sh.box.appendChild(picker(sh.on, load(), show));
      if (photo) sh.box.appendChild(photo.el);
      sh.box.appendChild(out); sh.box.appendChild(st);
      show(load());
      return { destroy: sh.destroy };
    }
  };

  /* ---- the lane, drawn once at the widest view (13 mm); each lens is a scale of it ---- */
  var VW = 1200, VH = 900;
  /* a floor lantern standing at x,y; f is its size against the nearest one */
  function lantern(x, y, f) {
    return s('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + f + ')' }, [
      s('circle', { cy: -262, r: 18, fill: 'none', stroke: '#2B2520', 'stroke-width': 9 }),
      s('path', { d: 'M-58 -186 L0 -246 L58 -186 Z', fill: '#2B2520' }),
      s('path', { d: 'M-50 -186 H50 L62 -28 H-62 Z', fill: '#F3C566' }),
      s('path', { d: 'M-50 -186 L-62 -28 M-17 -186 L-21 -28 M17 -186 L21 -28 M50 -186 L62 -28 M-56 -108 H56', fill: 'none', stroke: '#2B2520', 'stroke-width': 9 }),
      s('path', { d: 'M-72 -28 H72 L78 0 H-78 Z', fill: '#2B2520' })
    ]);
  }

  function lane() {
    return s('g', null, [
      s('rect', { width: VW, height: VH, fill: '#C9B48E' }),
      s('path', { d: 'M0 0 H1200 L640 330 H560 Z', fill: '#BCD2DC' }),
      s('path', { d: 'M0 0 L560 330 V470 L0 900 Z', fill: '#B99868' }),
      s('path', { d: 'M1200 0 L640 330 V470 L1200 900 Z', fill: '#8F7350' }),
      s('path', { d: 'M1200 120 L640 362 V400 L1200 330 Z', fill: '#E7C98F' }),
      s('path', { d: 'M0 900 L560 470 H640 L1200 900 Z', fill: '#D8C29A' }),
      s('rect', { x: 560, y: 330, width: 80, height: 140, fill: '#F6EAD0' }),
      /* rugs on the left wall, mid distance */
      s('path', { d: 'M330 300 L420 352 V470 L330 470 Z', fill: '#8E3B2E' }),
      s('path', { d: 'M440 362 L500 396 V470 L440 470 Z', fill: '#3F5B7A' }),
      /* a lamp hanging over the lane */
      s('path', { d: 'M600 330 V372', stroke: '#3A2E24', 'stroke-width': 2 }),
      s('path', { d: 'M592 372 H608 L604 386 H596 Z', fill: '#3A2E24' }),
      /* three lanterns on the ground: far, middle, and near at the edge of the 1x view */
      lantern(606, 468, 0.11), lantern(492, 600, 0.38), lantern(860, 860, 1),
      /* the arch you stand under: only the widest lens sees it */
      s('path', { d: 'M0 0 H1200 V900 H970 V380 A370 370 0 0 0 230 380 V900 H0 Z', fill: '#2E2620' })
    ]);
  }

  /* new look: one photograph stands for the widest lens; each longer lens is its frame in the middle, at the ratio of the numbers above */
  function framePhoto() {
    var svg = s('svg', { class: 'w-iphone-svg', viewBox: '0 0 1200 900', 'aria-hidden': 'true', hidden: true });
    var el = h('div', { class: 'w-iphone-photo' }, [h('img', { src: HERE.replace(/widgets\/iphone\/phone\.js.*$/, 'stories/img/st-lane.webp'), alt: 'An empty lane between orange walls, with a gate at the far end.' }), svg]);
    function box(w, hh) { return { x: (1200 - w) / 2, y: (900 - hh) / 2, width: w, height: hh }; }
    function put(c, b) { svg.appendChild(s('rect', { class: c, x: b.x, y: b.y, width: b.width, height: b.height })); }
    return { el: el, draw: function (m, l) { // l: the lens in use, or none
      var list = lenses(m), wide = list[0];
      function part(o) { var k = o.mm && wide.mm ? wide.mm / o.mm : wide.z / o.z; return box(1200 * k, 900 * k); }
      svg.textContent = ''; svg.removeAttribute('hidden');
      if (l) { var b = part(l); svg.appendChild(s('path', { class: 'w-iphone-shade', 'fill-rule': 'evenodd', d: 'M0 0H1200V900H0ZM' + b.x + ' ' + b.y + 'v' + b.height + 'h' + b.width + 'v-' + b.height + 'Z' })); }
      list.forEach(function (o) { if (!(l && o.z === l.z) && o !== wide) put('w-iphone-fr', part(o)); });
      if (l && l.z !== wide.z) put('w-iphone-fr w-iphone-now', part(l));
      if (l && wide.mm && wide.mm < 35) { // the camera is 3:2, the phone 4:3: the same diagonal at 35 mm
        var x = box(1200 * wide.mm / 33.65, 900 * wide.mm / 37.86); put('w-iphone-cam', x);
        svg.appendChild(s('text', { class: 'w-iphone-camt', x: 600, y: x.y + x.height + 62, 'text-anchor': 'middle', text: 'X100VI' }));
      }
    } };
  }
  function framed(root, opt) {
    var sh = shell(root, 'lensview'), fired = false, seen = {}, m = load(), photo = framePhoto(), pickHost = h('div');
    var chips = h('div', { class: 'w-iphone-chips', role: 'group', 'aria-label': 'Lenses' }), say = h('p', { class: 'w-iphone-say', role: 'status', 'aria-live': 'polite' });
    [pickHost, photo.el, chips, say].forEach(function (e) { sh.box.appendChild(e); });
    function build() {
      chips.textContent = ''; say.textContent = ''; seen = {};
      if (!m) return;
      var list = lenses(m), known = list.filter(function (l) { return l.mm; }), btns = [];
      var best = known.length > 1 ? known.reduce(function (a, b) { return Math.abs(b.mm - 35) < Math.abs(a.mm - 35) ? b : a; }) : null;
      list.forEach(function (l) {
        var b = h('button', { type: 'button', 'aria-pressed': l.z === 1 ? 'true' : 'false', 'aria-label': l.x + (l.mm ? ', ' + l.mm + ' mm' : '') }, [l.x]);
        sh.on(b, 'click', function () {
          btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          photo.draw(m, l); seen[l.x] = 1;
          say.textContent = l.mm === 35 ? '35 mm: almost the same view as the X100VI.' : l === best ? 'Closest to the X100VI here.' : '';
          if (!fired && Object.keys(seen).length === list.length && typeof opt.onDone === 'function') { fired = true; try { opt.onDone({ correct: true }); } catch (e) { /* host */ } }
        });
        btns.push(b); chips.appendChild(b);
      });
      photo.draw(m, list.filter(function (l) { return l.z === 1; })[0]);
    }
    pickHost.appendChild(picker(sh.on, m, function (n) { m = n; build(); }));
    build();
    return { destroy: sh.destroy };
  }

  W.iphoneLenses = {
    mount: function (root, opt) {
      opt = opt || {};
      if (V2 && HERE) return framed(root, opt);
      var sh = shell(root, 'lensview'), fired = false, seen = {}, m = load();
      var svg = s('svg', { class: 'w-iphone-svg', viewBox: '0 0 ' + VW + ' ' + VH, role: 'img' });
      var crop = s('g', { class: 'w-iphone-crop' }, lane());
      crop.style.transformOrigin = '600px 450px';
      var xf = s('rect', { class: 'w-iphone-x' }), xt = s('text', { class: 'w-iphone-xt', 'font-size': 64, 'font-weight': 700, text: 'X100VI' });
      svg.appendChild(crop); svg.appendChild(xf); svg.appendChild(xt);
      var chips = h('div', { class: 'w-iphone-chips', role: 'group', 'aria-label': 'Lenses' });
      var say = h('p', { class: 'w-iphone-say', role: 'status', 'aria-live': 'polite' });
      var pickHost = h('div');
      sh.box.appendChild(pickHost); sh.box.appendChild(svg); sh.box.appendChild(chips); sh.box.appendChild(say);

      function view(l, list) {
        var widest = list[0], scale;
        if (l.mm && widest.mm) scale = l.mm / 13;
        else scale = (l.z / (widest.z === 0.5 ? 0.5 : 1)) * (widest.z === 0.5 ? 1 : 2);
        crop.style.transform = 'scale(' + scale + ')';
        if (l.mm && l.mm < 35) {
          var w = VW * l.mm / 33.65, hh = VH * l.mm / 37.86, /* the camera is 3:2, the phone 4:3: same diagonal at 35 mm */ x = (VW - w) / 2, y = (VH - hh) / 2;
          fill(xf, { x: x, y: y, width: w, height: hh }); fill(xt, { x: x + 20, y: y + 74 });
          xf.style.opacity = '1'; xt.style.opacity = '1';
        } else { xf.style.opacity = '0'; xt.style.opacity = '0'; }
        svg.setAttribute('aria-label', 'A medina lane through the ' + l.x + ' lens' + (l.mm && l.mm < 35 ? ', with the X100VI view marked inside it' : ''));
      }
      function build() {
        chips.textContent = ''; seen = {};
        if (!m) { svg.setAttribute('hidden', ''); return; }
        svg.removeAttribute('hidden');
        var list = lenses(m), btns = [];
        var known = list.filter(function (l) { return l.mm; });
        var best = known.length > 1 ? known.reduce(function (a, b) { return Math.abs(b.mm - 35) < Math.abs(a.mm - 35) ? b : a; }) : null;
        list.forEach(function (l, i) {
          var b = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': l.x + (l.mm ? ', ' + l.mm + ' mm' : '') }, [l.x]);
          sh.on(b, 'click', function () {
            btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
            view(l, list); seen[l.x] = 1;
            say.textContent = l.mm === 35 ? '35 mm: almost the same view as the X100VI.' : l === best ? 'Closest to the X100VI here.' : l.z === 0.5 ? 'The arch you stand under is in the photo.' : '';
            var all = Object.keys(seen).length === list.length;
            if (!fired && all && (!best || seen[best.x]) && typeof opt.onDone === 'function') { fired = true; try { opt.onDone({ correct: true }); } catch (e) { /* host */ } }
          });
          btns.push(b); chips.appendChild(b);
        });
        var one = list.filter(function (l) { return l.z === 1; })[0];
        btns[list.indexOf(one)].setAttribute('aria-pressed', 'true');
        view(one, list);
      }
      pickHost.appendChild(picker(sh.on, m, function (n) { m = n; build(); }));
      build();
      return { destroy: sh.destroy };
    }
  };
})();
