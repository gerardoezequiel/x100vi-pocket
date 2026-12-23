/* X100VI Pocket: Inspiration. The masters' real pictures and films, by idea, by photographer and by place.
 *   window.PocketInspiration.mount(view, { path, base, back, load, isDone })   path: '' | 'who' | 'place' | 'watch'
 *   window.PocketInspiration.unmount()
 * Built at run time from data/lessons-masters.json (the links the masters lessons already carry, so nothing is typed twice),
 * and widgets/inspiration/inspiration.json (films). No drawings: the masters' ones show people, and this app draws none.
 * Outside links open the museum's, foundation's, agency's or photographer's own page in Safari. Nothing is embedded, copied or
 * fetched from outside by this file. Offline, the ideas, places and lessons still work; the links say they need the internet.
 * "In your library" rows come from the user's own files (widgets/library), read from localStorage 'pocket-library-links'.
 * CSP-safe: no inline styles or handlers. Motion: none of its own. */
(function () {
  'use strict';
  if (window.PocketInspiration) return;
  const SCRIPT = (document.currentScript && document.currentScript.src) || new URL('widgets/inspiration/inspiration.js', location.href).href;
  const HERE = SCRIPT.replace(/[^/]*$/, '');
  const SITE = new URL('../../', HERE).href;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '');
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const TABS = [['', 'Ideas'], ['who', 'Masters'], ['place', 'Places'], ['watch', 'Watch']];
  const PLACES = [
    ['essaouira', 'Essaouira', /essaouira|mogador|skala/i],
    ['marrakesh', 'Marrakesh', /marrakesh|marrakech|jemaa|rahba|gueliz|medersa/i],
    ['toubkal', 'Imlil and Toubkal', /imlil|toubkal|atlas|aroumd/i],
  ];

  let M = { root: null, opts: {}, gen: 0 };
  let data = null, loading = null;

  // ------------------------------------------------------------------ data, built from the masters lessons
  function getJson(u) { return fetch(u, { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function load(kind, url) {
    if (typeof M.opts.load === 'function') return M.opts.load(kind, url);
    return new Promise((res, rej) => {
      const el = kind === 'css' ? Object.assign(document.createElement('link'), { rel: 'stylesheet', href: SITE + url }) : Object.assign(document.createElement('script'), { src: SITE + url });
      el.onload = () => res(); el.onerror = () => rej(new Error(url)); document.head.appendChild(el);
    });
  }
  function build(file, films) {
    const ideas = [], styles = [], who = [], byName = {}, spots = [];
    (file.chapters || []).forEach((ch) => (ch.lessons || []).forEach((l) => {
      const d = l.do || {}, o = d.options || {};
      const base = { id: l.id, title: l.title, idea: l.idea || '', chapter: ch.title };
      if (d.widget === 'mastersSeeing') ideas.push(Object.assign(base, { name: l.title.split(':')[0], works: (o.look || []).map((w) => ({ title: w.title, year: w.year, where: w.where, by: w.by, url: safeUrl(w.url), see: w.note || '' })) }));
      if (d.widget === 'mastersStyle') styles.push(Object.assign(base, { name: l.title.replace(/^Style \d+:\s*/, ''), signs: o.signs || [], works: (o.works || []).map((w) => ({ title: w.title, year: w.year, where: w.where, url: safeUrl(w.url), see: w.see || '' })) }));
      if (d.widget === 'mastersMaster') {
        const name = l.title.split(':')[0].trim();
        const p = Object.assign(base, { name, move: l.title.split(':').slice(1).join(':').trim(), facts: o.who || [], quote: o.quote || null,
          works: (o.works || []).map((w) => ({ title: w.title, year: w.year, where: w.where, url: safeUrl(w.url), see: w.see || '' })), also: [] });
        who.push(p); byName[name.toLowerCase()] = p;
      }
      const f = o.field || {};
      Object.keys(f).forEach((k) => { const x = f[k] || {}; if (x.where) spots.push({ id: l.id, title: l.title, land: k, where: x.where, text: x.text || '', pass: x.pass || '' }); });
    }));
    // a picture named in an idea lesson, by a master, also shows under that master
    ideas.forEach((i) => i.works.forEach((w) => { const p = w.by && byName[w.by.toLowerCase()]; if (p && w.url && !p.works.concat(p.also).some((x) => x.url === w.url)) p.also.push(Object.assign({ from: i.name }, w)); }));
    who.sort((a, b) => a.name.split(' ').pop().localeCompare(b.name.split(' ').pop(), 'en-GB'));
    const watch = (Array.isArray(films && films.watch) ? films.watch : []).filter((v) => safeUrl(v.url) && v.title && v.channel);
    return { ideas, styles, who, spots, watch, films: films || {} };
  }
  function ready() {
    if (data) return Promise.resolve(data);
    if (!loading) {
      loading = Promise.all([getJson(SITE + 'data/lessons-masters.json'), getJson(HERE + 'inspiration.json').catch(() => ({ watch: [] }))])
        .then(([file, films]) => { data = build(file, films); return data; })
        .catch((e) => { loading = null; throw e; });
    }
    return loading;
  }

  // ------------------------------------------------------------------ helpers for the screens
  const isDone = (id) => { try { return !!(M.opts.isDone && M.opts.isDone(id)); } catch (e) { return false; } };
  function libFiles(id) {
    let by = {};
    try { by = (JSON.parse(localStorage.getItem('pocket-library-links')) || {}).by || {}; } catch (e) { /* none yet */ }
    return (Array.isArray(by[id]) ? by[id] : []).filter((f) => Array.isArray(f) && /^[\w-]+$/.test(f[0] || ''));
  }
  function libRows(id) {
    const fs = libFiles(id);
    return fs.length ? `<ul class="links insp-lib">${fs.map((f) => `<li><a href="#/library/f/${esc(f[0])}"><span>${esc(f[1])}<br><small class="mute">In your library</small></span></a></li>`).join('')}</ul>` : '';
  }
  function works(list, withBy) {
    if (!list.length) return '';
    return `<ul class="w-ms-links insp-works">${list.map((w) => `<li>${w.url ? `<a href="${esc(w.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(w.title)}${w.year ? `, ${esc(w.year)}` : ''}</b><span>${withBy && w.by ? `${esc(w.by)}. ` : ''}Open at ${esc(w.where || host(w.url))}</span></a>` : `<b>${esc(w.title)}</b>`}
      ${w.see ? `<p class="w-ms-note">${esc(w.see)}</p>` : ''}${w.from ? `<p class="w-ms-note">From the lesson on ${esc(w.from.toLowerCase())}.</p>` : ''}</li>`).join('')}</ul>`;
  }
  function lessonBtn(id, label) { return `<a class="btn full insp-go" href="#/lesson/${esc(id)}">${isDone(id) ? 'Done. ' : ''}${esc(label || 'Open the lesson')}</a>`; }
  function row(it, kind, sub) {
    return `<details class="insp" data-k="${kind}" data-id="${esc(it.id)}"><summary><span class="insp-t"><b>${esc(it.name)}</b><small class="mute">${esc(sub)}</small></span></summary><div class="insp-body"></div></details>`;
  }

  // ------------------------------------------------------------------ mount
  function mount(root, opts) {
    unmount();
    M.root = root; M.opts = opts || {}; const g = ++M.gen;
    const tab = (String(M.opts.path || '').match(/^(who|place|watch)\b/) || [])[1] || '';
    const b = M.opts.back || { href: '#/learn', name: 'Learn', go: 0 };
    const base = M.opts.base || '#/inspiration';
    root.innerHTML = `<a class="back" href="${esc(b.href)}"${b.go ? ` data-go="${Number(b.go)}"` : ''}>${esc(b.name)}</a><h1>Inspiration</h1>
      <p class="meta">The real pictures and films open on their owners' pages and need the internet.</p>
      <div class="seg insp-tabs" role="group" aria-label="Inspiration">${TABS.map(([k, l]) => `<a class="btn" href="${base}${k ? '/' + k : ''}" aria-current="${k === tab ? 'true' : 'false'}">${l}</a>`).join('')}</div>
      <div id="insp-body"><p class="mute">Opening…</p></div>`;
    Promise.all([ready(), load('css', 'widgets/masters/masters.css').catch(() => null)]).then(([D]) => {
      const body = $('#insp-body', root);
      if (g !== M.gen || !body) return; // another screen is open
      body.innerHTML = tab === 'who' ? whoTab(D) : tab === 'place' ? placeTab(D) : tab === 'watch' ? watchTab(D) : ideaTab(D);
      $$('details.insp', body).forEach((d) => {
        const kind = d.dataset.k, it = find(D, kind, d.dataset.id);
        if (!it) return;
        d.addEventListener('toggle', () => { if (d.open && !d.dataset.made) { d.dataset.made = '1'; fill($('.insp-body', d), it, kind); } });
      });
    }).catch(() => { const body = $('#insp-body', root); if (g === M.gen && body) body.innerHTML = '<p>Inspiration could not open. Close the app and open it again; the masters lessons in Learn work without it.</p>'; });
    return { destroy: unmount };
  }
  function unmount() { M.gen++; }
  function find(D, kind, id) { return (kind === 'idea' ? D.ideas : kind === 'style' ? D.styles : D.who).find((x) => x.id === id); }

  // ------------------------------------------------------------------ Ideas: thirteen ways of seeing, seven styles
  function ideaTab(D) {
    const told = (it) => (document.documentElement.getAttribute('data-look') === 'v2' ? (isDone(it.id) ? 'Done' : '') : `${plural(it.works.length, 'picture')}${isDone(it.id) ? '. Done' : ''}`);
    return `<h2>Ways of seeing</h2>${D.ideas.map((it) => row(it, 'idea', told(it))).join('')}
      <h2>Styles</h2>${D.styles.map((it) => row(it, 'style', told(it))).join('')}`;
  }
  // ------------------------------------------------------------------ Photographers
  function whoTab(D) {
    return `${D.who.map((p) => row(p, 'who', `${p.move.charAt(0).toUpperCase() + p.move.slice(1)}${isDone(p.id) ? '. Done' : ''}`)).join('')}`;
  }
  function fill(el, it, kind) {
    const facts = kind === 'who' && it.facts.length ? `<dl class="insp-facts">${it.facts.map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>` : '';
    const quote = kind === 'who' && it.quote ? `<figure class="w-ms-quote insp-quote"><blockquote>${esc(it.quote.text)}</blockquote><figcaption>${esc(it.quote.source)}</figcaption></figure>` : '';
    const signs = kind === 'style' && it.signs.length ? `<h3>How to recognise it</h3><ul class="plain insp-signs">${it.signs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
    const list = kind === 'who' ? it.works.concat(it.also) : it.works;
    el.innerHTML = `<p class="insp-idea">${esc(it.idea)}</p>${facts}${signs}
      <h3>The real pictures</h3>${works(list, kind === 'idea') || '<p class="note">The lesson describes the pictures; open it for the links.</p>'}${quote}
      ${libRows(it.id)}${lessonBtn(it.id, kind === 'who' ? `Try it: ${it.move}` : 'Try it on your camera')}`;
  }

  // ------------------------------------------------------------------ Places: where to try each idea, in each city
  function placeTab(D) {
    const groups = PLACES.map(([k, name, re]) => ({ k, name, list: D.spots.filter((s) => s.land === 'Morocco' && re.test(s.where)) }));
    const anywhere = D.spots.filter((s) => s.land === 'Morocco' && !PLACES.some((p) => p[2].test(s.where)));
    const london = D.spots.filter((s) => s.land === 'London');
    const block = (name, list) => list.length ? `<h2>${esc(name)}</h2><ul class="links insp-spots">${list.map((s) => `<li><a href="#/lesson/${esc(s.id)}"><span>${esc(s.where)}<br><small class="mute">${esc(s.title)}. ${esc(s.text)}</small></span></a></li>`).join('')}</ul>` : '';
    return `${groups.map((x) => block(x.name, x.list)).join('')}
      ${block('Anywhere in Morocco', anywhere)}
      ${block('London', london)}`;
  }
  // ------------------------------------------------------------------ Watch: films on the owners' own channels, as links
  function watchTab(D) {
    const by = {};
    D.watch.forEach((v) => { (by[v.who || 'Street photography'] = by[v.who || 'Street photography'] || []).push(v); });
    const names = Object.keys(by).sort((a, b) => a.split(' ').pop().localeCompare(b.split(' ').pop(), 'en-GB'));
    return D.watch.length
      ? `${names.map((n) => `<h2>${esc(n)}</h2><ul class="links insp-watch">${by[n].map((v) => `<li><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(v.title)}<br><small class="mute">${esc(v.channel)}${Number(v.minutes) > 0 ? `. ${Math.round(Number(v.minutes))} min` : ''}. ${esc(v.why || '')}</small></span></a></li>`).join('')}${by[n][0].lesson ? `<li><a class="insp-les" href="#/lesson/${esc(by[n][0].lesson)}"><span>The lesson on ${esc(n)}</span></a></li>` : ''}</ul>`).join('')}
        ${D.films.checked ? `<p class="note">Links checked ${esc(D.films.checked)}. If one has gone, search the channel named under it.</p>` : ''}`
      : '<p>The films list is on its way in a later update. The pictures are under Ideas and Masters.</p>';
  }

  window.PocketInspiration = { mount, unmount, version: '1.0.0' };
})();
