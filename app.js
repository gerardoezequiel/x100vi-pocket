'use strict';
/* X100VI Pocket: one page, hash routing, all content from data/*.json. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('xp:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('xp:' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } if (k === 'city' && window.PocketTheme) window.PocketTheme.follow(); }
  };
  const view = $('#view');
  const LETTERS = ['A', 'L', 'I', 'F', 'E'];
  const oneName = (t) => t.replace(/use the daytime street settings/g, 'use the settings for a normal day').replace(/Daytime street/g, 'Normal day'); // the light's name in Pick the settings
  const readJSON = (r) => (lookPref() === 'v2' ? r.text().then((t) => JSON.parse(oneName(t))) : r.json());
  const CITIES = ['Essaouira', 'Marrakesh', 'Toubkal'];
  const DECKS = [['all', 'All'], ['2', 'Codes'], ['3', 'Buttons'], ['4', 'ISO modes'], ['5', 'Zone focus'], ['6', 'Exposure'], ['7', 'Pictures'], ['8', 'Light'], ['9', 'People'], ['10', 'Fixes']];
  const POINTS = { bingo: 2, line: 10, drill: 5 };
  const lessonPoints = (id) => 1 + (((COURSE.byId[id] || {}).level) || 1); // 2, 3 or 4 by level: a mission outside (10) always counts more than reading
  const FILES = ['settings', 'starting-points', 'looks', 'missions', 'drills', 'tips', 'lessons', 'fixes', 'photos', 'meta', 'derive'];
  let D = null;
  let timer = null; // one running interval at most (quiz, find it)
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

  // ------------------------------------------------------------ helpers
  const slotOf = (t) => { const m = String(t || '').match(/C\d/); return m ? m[0] : ''; };
  const lookBySlot = (slot) => D.looks.looks.find((l) => l.slot === slot);
  const startRow = (name) => D.starts.rows.find((r) => r.situation === name || r.situation === oneName(name));
  const thing = (letter) => D.settings.alife.rows.find((x) => x.letter === letter) || { thing: letter, control: '', values: '' };
  function splitParen(t) {
    const m = String(t).match(/^([^(]*?)\s*\(([^)]*)\)(.*)$/);
    return m ? { main: m[1].trim(), note: (m[2] + m[3]).trim() } : { main: String(t), note: '' };
  }
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
  const badge = (letter, sm) => `<span class="b ${esc(letter)}${sm ? ' sm' : ''}" aria-hidden="true">${esc(letter)}</span>`;
  function strip(life, label) {
    const cells = LETTERS.map((L) => `<div>${badge(L)}<span class="v">${lookPref() === 'v2' ? esc(life[L]).replace(/(\d) m\b/g, '$1\u00a0m').replace(/ \((\d)\)$/, '<sup>$1</sup>') : esc(life[L])}</span></div>`).join('');
    const aria = LETTERS.map((L) => `${thing(L).thing} ${life[L]}`).join(', ');
    return `<div class="strip" role="img" aria-label="${esc((label ? label + ': ' : '') + aria)}">${cells}</div>`;
  }
  function photo(id, cls) {
    const p = D.photos.photos[id];
    return p ? `<img class="ph ${cls || ''}" src="${esc(p.img)}" alt="${esc(p.alt)}" loading="lazy" decoding="async">` : '';
  }
  const dayKey = (d) => { d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const ticks = () => Object.assign({ ch: {}, st: {}, dr: {}, bingo: {}, ls: {}, dv: {} }, store.get('ticks', {}));
  function setTick(kind, id, on) {
    const t = ticks(); t[kind] = t[kind] || {};
    if (on) t[kind][id] = true; else delete t[kind][id];
    store.set('ticks', t);
    if (on) activity();
  }
  // success pulse on the element that was just ticked (CSS handles reduced motion)
  function pop(sel) { const e = $(sel); if (e && e.getAttribute('aria-pressed') === 'true') { e.classList.add('pop'); e.addEventListener('animationend', () => e.classList.remove('pop'), { once: true }); } }
  const notes = () => store.get('notes', {});
  function activity() { const d = store.get('days', {}); d[dayKey()] = true; store.set('days', d); }
  function streak() {
    const d = store.get('days', {});
    const day = new Date();
    if (!d[dayKey(day)]) day.setDate(day.getDate() - 1);
    let n = 0;
    while (d[dayKey(day)]) { n++; day.setDate(day.getDate() - 1); }
    return n;
  }
  function bingoLines(on) {
    const has = (r, c) => !!on[r * 5 + c] || !!(D.missions.bingo[r * 5 + c] || {}).free;
    let n = 0;
    for (let i = 0; i < 5; i++) {
      let row = true, col = true;
      for (let j = 0; j < 5; j++) { row = row && has(i, j); col = col && has(j, i); }
      n += (row ? 1 : 0) + (col ? 1 : 0);
    }
    let d1 = true, d2 = true;
    for (let i = 0; i < 5; i++) { d1 = d1 && has(i, i); d2 = d2 && has(i, 4 - i); }
    return n + (d1 ? 1 : 0) + (d2 ? 1 : 0);
  }
  function points() {
    const t = ticks();
    let p = 0;
    D.missions.missions.forEach((m) => { if (t.ch[m.n]) p += m.points; if (t.st[m.n]) p += m.stretch_points; });
    p += Object.keys(t.dr).length * POINTS.drill;
    p += Object.keys(t.bingo).filter((k) => D.missions.bingo[k] && !D.missions.bingo[k].free).length * POINTS.bingo;
    p += bingoLines(t.bingo) * POINTS.line;
    Object.keys(t.ls).forEach((id) => { p += lessonPoints(id); });
    p += Object.keys(t.dv).length * (D.derive ? D.derive.points : 0);
    return p;
  }
  const scoreLine = () => { const s = streak(); if (!points() && !s) return ''; return `<span class="pill">${points()} points</span> <span class="pill">${s} day${s === 1 ? '' : 's'} streak</span>`; };
  const hasRoll = () => !!(window.PocketRoll && window.PocketRoll.ok);
  const scoreRow = () => { if (hasRoll()) return ''; const t = scoreLine(); return t ? `<p class="scores">${t}</p>` : ''; }; // nothing before the first thing is done

  // ------------------------------------------------------------ Today
  const cityMissions = (city) => D.missions.missions.filter((c) => c.city === city);
  const cityTips = (city) => D.tips.tips.filter((t) => !t.cities.length || t.cities.indexOf(city) >= 0);
  function todayState(city) {
    const all = store.get('today', {});
    let st = all[city];
    const chs = cityMissions(city), tips = cityTips(city);
    if (!st || st.day !== dayKey() || (chs.length && st.ch >= chs.length) || (tips.length && st.tip >= tips.length)) { // a place may have no missions yet
      const t = ticks().ch;
      let ch = chs.findIndex((c) => !t[c.n]);
      if (ch < 0) ch = Math.floor(Math.random() * chs.length);
      st = { day: dayKey(), ch, tip: Math.floor(Math.random() * tips.length) };
      all[city] = st; store.set('today', all);
    }
    return st;
  }
  function another(city) {
    const all = store.get('today', {});
    const st = todayState(city);
    const n = cityMissions(city).length, m = cityTips(city).length;
    st.ch = n ? (st.ch + 1) % n : 0;
    st.tip = m > 1 ? (st.tip + 1 + Math.floor(Math.random() * (m - 1))) % m : 0;
    all[city] = st; store.set('today', all);
  }
  const seriesLink = (c) => { // "start the Wind series in the Journal" opens that series there
    const n = c.stretch_ref && c.stretch_ref.theme, t = n && D.meta.journal ? ((D.missions.series || {}).themes || []).find((x) => x.n === n) : null;
    return t ? `<a class="btn full" href="#/journal/projects/${n}">Series: ${esc(t.name)}</a>` : '';
  };
  function missionCard(c, headingId) {
    const t = ticks();
    const done = !!t.ch[c.n], sdone = !!t.st[c.n];
    return `<h2 id="${headingId}">${esc(c.title)}</h2>
      <p class="eyebrow">Mission ${c.n}. ${esc(c.place_name)}</p>
      ${strip(c.life, 'Settings for this mission')}
      <p><span class="lbl">Goal:</span> ${esc(c.goal)}</p>
      <p><span class="lbl">Rules:</span> ${esc(c.rules)}</p>
      <p class="pass"><span class="lbl">You nailed it when:</span> ${esc(c.pass)}</p>
      <div class="actionbar">${D.meta.map ? `<a class="btn full" href="#/map/${c.n}">Show on map</a>` : ''}<button type="button" class="full${done ? '' : ' primary'}" data-tick="ch" data-id="${c.n}" aria-pressed="${done}" aria-label="${done ? 'Done. Tap to undo' : 'Mark as done'}">${done ? 'Done' : 'Mark as done'}</button></div>
      <p class="stretch mt"><span class="lbl">Stretch:</span> ${esc(c.stretch)}</p>${seriesLink(c)}
      <button type="button" class="full" data-tick="st" data-id="${c.n}" aria-pressed="${sdone}">${sdone ? 'Stretch done. Tap to undo' : 'Stretch done'}</button>`;
  }
  function bindTicks(rerender) {
    $$('[data-tick]').forEach((b) => b.addEventListener('click', () => {
      setTick(b.dataset.tick, b.dataset.id, b.getAttribute('aria-pressed') !== 'true');
      rerender();
      pop(`[data-tick="${b.dataset.tick}"][data-id="${b.dataset.id}"]`);
    }));
  }
  const GET_READY = ['cam-six', 'cam-before-leaving', 'cam-before-leaving-fe', 'lf-zone']; // the first day: buttons work, camera ready, focus set
  // F and E were part of cam-before-leaving until 21 December: a phone that finished the old three keeps Get ready finished
  const readyDone = (id) => isDone(id) || (id === 'cam-before-leaving-fe' && isDone('cam-before-leaving') && isDone('lf-zone'));
  function firstDay() {
    const ls = GET_READY.map((id) => COURSE.byId[id]).filter(Boolean), n = ls.filter((l) => readyDone(l.id)).length;
    if (n === ls.length || hand() === 'phone' || hand() === 'known') return '';
    const l = ls.find((x) => !readyDone(x.id)); // one row: the next of the four
    return `<ul class="links" id="get-ready"><li><a href="#/lesson/${esc(l.id)}"><span>Get ready, ${n + 1} of ${ls.length}: ${esc(l.title)}${l.minutes ? `<br><small class="mute">${esc(l.minutes)} min</small>` : ''}</span></a></li></ul>`;
  }
  function dueToday() {
    const due = dueCards();
    if (!due.length) return '';
    return `<section class="card" id="due"><h2>${due.length} card${due.length === 1 ? '' : 's'} due today</h2><ul class="plain">${due.slice(0, 3).map((c) => `<li>${esc(c.q)}</li>`).join('')}</ul>
      <a class="btn full" href="#/learn/cards/due">Answer ${due.length === 1 ? 'it' : 'them'}</a></section>`;
  }
  // Today's light, worked out on the phone for the chosen place (pocket-sun.js); positions from map/places.json.
  const SUN = { Essaouira: [31.5142, -9.7724], Marrakesh: [31.62583, -7.98892], Toubkal: [31.13576, -7.91866] };
  function lightLine() {
    const city = store.get('city', 'Marrakesh'), l = window.PocketSun && SUN[city] ? window.PocketSun.next(Date.now(), SUN[city][0], SUN[city][1]) : null;
    return l ? `<b>${esc(l.now)}.</b> ${esc(l.line)}${city === 'Toubkal' ? ' Behind a ridge the sun goes earlier.' : ''}` : '';
  }
  document.addEventListener('visibilitychange', () => { const e = $('#light'); if (e && !nowOn && document.visibilityState === 'visible') e.innerHTML = lightLine(); });
  function evening() {
    const h = new Date().getHours();
    return D.meta.journal && (h >= 18 || h < 3) ? '<ul class="links" id="evening"><li><a href="#/journal"><span>This evening: keep one photo, write one sentence<br><small class="mute">In your Journal</small></span></a></li></ul>' : '';
  }
  const noMission = (city) => `<h2 id="m-title">${esc(city)}: no missions here yet</h2><a class="btn primary full" href="#/derive">Get lost</a>`;
  // The invitation for this place, day and light (now/pocket-now.js). If it cannot load, Today keeps the city buttons and the light line.
  let nowOn = null;
  const hasNow = () => !!(window.PocketNow && window.PocketNow.ok);
  let rollOn = null, helloOn = null, walkOn = null;
  function renderWalk() { // the map, and four ways to go out (now/walk.js)
    if (!window.PocketWalk || !hasNow()) { location.replace('#/map'); return; }
    const t = ticks(), M = D.missions.missions, city = store.get('city', 'Marrakesh');
    walkOn = window.PocketWalk.mount(view, { place: city, done: M.filter((m) => t.ch[m.n]).length, total: M.length, map: (host) => {
      if (!D.meta.map) { host.remove(); return null; }
      host.innerHTML = '<p class="mute">Loading the map…</p>';
      return loadMap().then(() => {
        if (!host.isConnected) return;
        host.innerHTML = '';
        window.PocketMap.mount(host, { missions: M, isDone: (m) => !!ticks().ch[m.n], onMission: (m) => { location.hash = '#/trip/ch-' + m.n; }, place: CITIES.includes(city) ? city.toLowerCase() : 'all', height: '284px', small: true });
      }).catch(() => { if (host.isConnected) host.innerHTML = '<p>The map could not start. Everything else works without it.</p>'; });
    } });
  }
  const hand = () => (window.PocketHello ? window.PocketHello.hand() : null); // what they hold: 'new', 'known', 'phone' or never asked
  function renderHello(n) {
    if (!window.PocketHello) { location.replace('#/today'); return; }
    const r = startRow('Daytime street');
    helloOn = window.PocketHello.mount(view, { step: n, base: '#/hello', plate: r ? strip({ ...r, F: 'M, 3 m' }) : '', onPlace: (p) => store.set('city', p) });
  }
  // The Journal's frames need its script; it is on the phone already, and without it the roll shows the rest
  const loadJournal = () => (window.PocketJournal || !D.meta.journal ? Promise.resolve() : new Promise((res) => { const s = document.createElement('script'); s.src = 'journal/pocket-journal.js'; s.onload = s.onerror = res; document.head.appendChild(s); }));
  function renderRoll(n, up) { // the contact sheet, and under it the same things day by day
    if (!hasRoll()) { location.replace('#/journey'); return; }
    const at = location.hash, b = up || back('#/today', 'Today');
    view.innerHTML = `<div id="roll-sheet">${b}<h1>Roll</h1></div><div id="jy"></div>`;
    loadJournal().then(() => { if (location.hash === at) rollOn = window.PocketRoll.mount($('#roll-sheet'), { roll: n, back: b, deed, ready: () => journeyDays(() => {}) }); });
  }
  function nowOff() {
    if (rollOn) { rollOn.destroy(); rollOn = null; }
    if (helloOn) { helloOn.destroy(); helloOn = null; }
    if (walkOn) { walkOn.destroy(); walkOn = null; } if (nowOn) { try { nowOn.destroy(); } catch (e) { /* gone */ } nowOn = null; } }
  function renderInvite(id) {
    if (!hasNow()) { location.replace('#/today'); return; }
    nowOn = window.PocketNow.screen(view, id, { place: store.get('city', 'Marrakesh'), back: back('#/today', 'Today'), journal: !!D.meta.journal });
  }
  // Today (altair-16): the invitation, the roll, one row that follows the day. Without the invitation module the older Today below stands in.
  const dueNote = () => { const n = dueCards().length; return n ? `${n} card${n === 1 ? '' : 's'} due` : ''; };
  function dayRow(kept) {
    const h = new Date().getHours(), s = pathLeft()[0], row = (href, a, b) => `<ul class="links" id="day-row"><li><a href="${esc(href)}"><span>${esc(a)}${b ? `<br><small class="mute">${esc(b)}</small>` : ''}</span></a></li></ul>`;
    if (kept && (h >= 18 || h < 3)) return row('#/journal', 'This evening: keep one photo, write one sentence');
    if (kept) return row(`#/make/${dayKey()}`, 'Finish today’s piece');
    return s ? row(s.href, `Next: ${s.title}`, s.minutes ? `${s.minutes} min` : '') : row('#/learn/all', 'Look something up', dueNote());
  }
  // The day that is being lived: until 03:00 the evening before still counts, with what was kept after midnight.
  function dayKeys() { const d = new Date(), y = new Date(d); if (d.getHours() >= 3) return [dayKey(d)]; y.setDate(y.getDate() - 1); return [dayKey(y), dayKey(d)]; }
  // Its entries of this phone's person; and whether one of them can become a piece: the rule of the Journal's Make.
  const mineToday = () => (window.PocketJournal && window.PocketJournal.read ? window.PocketJournal.read().then((r) => { const t = dayKeys(); return r.entries.filter((e) => t.includes(e.day) && (!e.author || !!(r.me && e.author === r.me.id))); }) : Promise.resolve([]));
  const canMake = (l) => l.some((e) => e.kind !== 'words' && !e.onlyMe);
  const ROW_WAIT = 1000; // ms for the Journal to answer; then the row is filled with what is known
  // The evening row asks one question about the day being lived (prompts.js). Without the engine, or when it knows nothing, the row stays as it is.
  function askEvening(list) { // a note under a photograph counts as words
    const h = new Date().getHours(), P = window.PocketPrompts; if (!P || !canMake(list) || (h < 18 && h >= 3)) return Promise.resolve(null);
    return P.load().then((d) => P.context({ town: SUN[store.get('city', 'Marrakesh')], day: list.concat(list.filter((e) => e.kind !== 'words' && e.text).map((e) => ({ ...e, kind: 'words' }))).map((e) => ({ id: e.id, ms: e.at, kind: e.kind })) }).then((c) => P.pick(d, c, 'evening', 0)));
  }
  function putQuestion(day, q) {
    const a = $('#day-row a', day); if (!q || !a) return;
    a.firstElementChild.textContent = q.text; a.href = q.media === 'sound' ? '#/journal/new/sound' : '#/journal/new/words';
    a.addEventListener('click', () => { window.PocketAsk = { id: q.id, text: q.text }; }); // the next screen asks the same question
  }
  // The new look: their last photograph of today shares the plate with the plan. One marked "only me" is never shown here.
  function dayPhoto(list, day) {
    const e = list.filter((x) => x.kind === 'photo' && !x.onlyMe).sort((a, b) => b.at - a.at)[0];
    if (!e || document.documentElement.getAttribute('data-look') !== 'v2' || !window.createImageBitmap) return;
    window.PocketJournal.media(e.id, 'main').then((m) => (m ? createImageBitmap(new Blob([m.buf], { type: m.mime || 'image/jpeg' })) : null)).then((bmp) => {
      if (!bmp) return; if (!day.isConnected || !nowOn || !nowOn.photo) { bmp.close(); return; }
      const k = Math.min(1, 1200 / bmp.width), c = document.createElement('canvas'), a = document.createElement('a');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
      a.className = 'w-now-pic'; a.href = `#/journal/e/${e.id}`; a.setAttribute('aria-label', 'Your last photograph today'); a.appendChild(c); nowOn.photo(a);
    }).catch(() => { /* it cannot be read: the plan stands alone */ });
  }
  function renderThree() {
    const city = store.get('city', 'Marrakesh');
    view.innerHTML = `<div class="top"><h1>Today</h1><span class="pill" id="offline">Checking offline</span></div>
      <div id="now-host"></div>${hasRoll() ? '<div id="roll-host"></div>' : ''}<div id="day-host"></div>`;
    const roll = $('#roll-host'), day = $('#day-host'); let best = dayRow(false);
    const fill = () => { if (day.firstChild || !day.isConnected) return false; day.innerHTML = best; return true; }; // once: the row never changes under a finger
    setTimeout(fill, ROW_WAIT);
    if (roll) rollOn = window.PocketRoll.strip(roll);
    loadJournal().then(() => {
      if (!day.isConnected) return [];
      if (roll && window.PocketJournal && window.PocketJournal.frames) { if (rollOn) rollOn.destroy(); rollOn = window.PocketRoll.strip(roll); }
      return mineToday();
    }).then((l) => { best = dayRow(canMake(l)); dayPhoto(l, day); return askEvening(l); }).catch(() => { /* the Journal cannot be read: the row keeps the path */ }).then((q) => { if (fill()) putQuestion(day, q); });
    nowOn = window.PocketNow.mount($('#now-host'), { saved: () => unsaved, place: city, onPlace: (p) => { store.set('city', p); renderToday(); $('#place').focus({ preventScroll: true }); } });
    checkOffline();
  }
  function renderToday() {
    nowOff();
    if (hasNow()) { renderThree(); return; }
    const city = store.get('city', 'Marrakesh');
    const st = todayState(city);
    const c = cityMissions(city)[st.ch];
    const tip = cityTips(city)[st.tip];
    const look = c ? lookBySlot(slotOf(c.life.L)) : null, pic = (D.photos.city_photo || {})[city];
    view.innerHTML = `
      <div class="top"><h1>Today</h1><span class="pill" id="offline">Checking offline</span></div>
      ${scoreRow()}
      ${hasNow() ? '<div id="now-host"></div>' : ''}
      ${hasRoll() ? '<div id="roll-host"></div>' : ''}
      ${firstDay()}
      ${hasNow() ? '' : `<div class="seg" role="group" aria-label="Where are you today?">
        ${CITIES.map((x) => `<button type="button" data-city="${x}" aria-pressed="${x === city}">${x}</button>`).join('')}
      </div>
      <p id="light">${lightLine()}</p>`}
      ${pic ? `<figure>${photo(pic, 'wide')}</figure>` : ''}
      ${c || !hasNow() ? `<section class="card" aria-labelledby="m-title">${c ? missionCard(c, 'm-title') : noMission(city)}</section>` : ''}
      ${evening()}
      ${look ? `<section class="card">
        <h2>The look to use</h2>
        <ul class="looklist"><li><a href="#/looks/${look.slot.toLowerCase()}">
          <img src="${esc(look.img)}" alt="" width="76" height="96"><span><b>${esc(look.slot)} ${esc(lookName(look.name))}</b><br><span class="mute">${esc(look.best_for)}</span></span>
        </a></li></ul>
        <p class="note mt">Press Fn1, pick ${esc(look.slot)}, press MENU/OK.</p>
      </section>` : ''}
      ${dueToday()}
      ${renderTip(tip)}
      <button type="button" class="full" id="another">${c ? 'Another mission' : 'Another tip'}</button>
      <a class="btn full mt" href="#/trip">All missions, drills and bingo</a>
      <a class="btn full mt" href="#/derive">Get lost</a>
      <p class="note mt">${esc(D.starts.pocket_notes[2] || '')}</p>`;
    $$('[data-city]').forEach((b) => b.addEventListener('click', () => { store.set('city', b.dataset.city); renderToday(); }));
    if (hasRoll()) { const h = $('#roll-host'); rollOn = window.PocketRoll.strip(h); if (!window.PocketJournal) loadJournal().then(() => { if (h.isConnected && window.PocketJournal && window.PocketJournal.frames) { if (rollOn) rollOn.destroy(); rollOn = window.PocketRoll.strip(h); } }); }
    if (hasNow()) nowOn = window.PocketNow.mount($('#now-host'), { saved: () => unsaved, place: city, onPlace: (p) => { store.set('city', p); renderToday(); $('#place').focus({ preventScroll: true }); } });
    $('#another').addEventListener('click', () => { another(city); renderToday(); const m = $('#m-title'); if (m) m.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0); });
    bindTicks(renderToday);
    checkOffline();
  }
  function tipCaption(t) { const l = D.lessons.lessons.find((x) => x.id === t.id); return l && l.captions ? l.captions[t.photo] || '' : ''; }
  function renderTip(t) {
    if (!t) return '';
    const read = t.read ? `<ul class="plain">${t.read.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="key${t.opinion ? ' opinion' : ''}">${esc(t.key)}</p>`;
    return `<section class="card">
      <h2>${esc(t.title)}</h2>
      <p class="eyebrow">Tip</p>
      ${t.photo ? `<figure>${photo(t.photo)}${tipCaption(t) ? `<figcaption>${esc(tipCaption(t))}</figcaption>` : ''}</figure>` : ''}
      ${read}
      ${t.why ? `<p>${esc(t.why)}</p>` : ''}
      ${t.life ? strip(t.life, 'Settings for this tip') : ''}
      ${t.watch ? `<p><span class="lbl">Watch:</span> ${esc(t.watch)}</p>` : ''}
      ${t.do ? `<p class="note">${t.do_title ? esc(t.do_title) + '. ' : ''}${esc(t.do)}</p>` : ''}
      <a class="btn full" href="#/lesson/${esc(COURSE.byId[t.lesson] ? t.lesson : t.id)}">Open the lesson</a>
    </section>`;
  }

  // ------------------------------------------------------------ Pick
  const LIGHT = [['day', 'Normal day'], ['sun', 'Strong sun'], ['snow', 'Snow'], ['coast', 'Coast'], ['souk', 'Souk, dim'], ['night', 'Night or dark']];
  const MOVE = [['still', 'Still'], ['walk', 'Walking'], ['fast', 'Fast']];
  const PEOPLE = [['street', 'Street, crowd'], ['one', 'One person']];
  const LIGHT_ROW = { day: 'Daytime street', sun: 'Strong sun', snow: 'Snow', coast: 'Coast' };
  function pickRows(p) {
    const dark = p.light === 'souk' || p.light === 'night';
    if (p.people === 'one') return { main: 'One person', also: null, dark };
    if (dark) {
      if (p.move === 'still') return { main: p.light === 'souk' ? 'Souk, people still' : 'Night, people still', also: null, dark };
      return { main: 'Dark, people moving', also: null, dark };
    }
    if (p.move === 'fast') return { main: 'Fast, daylight', also: p.light === 'day' ? null : LIGHT_ROW[p.light], dark };
    return { main: LIGHT_ROW[p.light], also: null, dark };
  }
  function focusText(mode) {
    const s = thing('F').values.split('. ').find((x) => x.trim().charAt(0) === mode);
    return s ? s.trim().replace(/\.$/, '') + '.' : '';
  }
  function renderPick() {
    const p = store.get('pick', {});
    const q = (key, title, opts) => `<h2>${title}</h2><div class="choices" role="group" aria-label="${esc(title)}">${opts.map(([v, l]) => `<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${p[key] === v}">${esc(l)}</button>`).join('')}</div>`;
    let html = `${back('#/camera', 'Camera')}<h1${lookPref() === 'v2' ? ' class="sr"' : ''}>Pick the settings</h1>`;
    const v2 = lookPref() === 'v2';
    html += v2 ? lightBands(p) : q('light', 'What is the light?', LIGHT);
    if (p.light && !v2) html += q('move', 'How do people move?', MOVE);
    if (p.light && p.move && !v2) html += q('people', 'Who is in the photo?', PEOPLE);
    if (p.light && p.move && p.people) html += pickResult(p);
    html += '<ul class="links mt"><li><a href="#/pocket"><span>All ' + (lookPref() === 'v2' ? '' : 'nine ') + 'starting points</span></a></li></ul>';
    view.innerHTML = html;
    $$('[data-k]').forEach((b) => b.addEventListener('click', () => {
      const n = Object.assign({}, p); n[b.dataset.k] = b.dataset.v;
      if (v2 && p[b.dataset.k]) delete n[b.dataset.k]; // a tap on what you chose asks it again
      if (b.dataset.k === 'light') { delete n.move; delete n.people; }
      if (b.dataset.k === 'move') delete n.people;
      store.set('pick', n); renderPick();
      const r = $('#result') || $$('.choices').pop();
      if (v2 && !$('#result')) { window.scrollTo(0, 0); const f = $('.lit h2, main h2'); if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); } } else if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));
    const again = $('#pick-again');
    if (again) again.addEventListener('click', () => { store.set('pick', {}); renderPick(); window.scrollTo(0, 0); });
  }
  function pickResult(p) {
    const r = pickRows(p);
    const row = startRow(r.main);
    if (!row) return '<p>Starting point not found.</p>';
    const life = {}, nt = {};
    LETTERS.forEach((L) => { const s = splitParen(row[L]); life[L] = s.main; nt[L] = s.note; });
    if (r.main === 'One person') { life.A = r.dark ? 'f/2' : 'f/4'; nt.A = lookPref() === 'v2' ? '' : row.A; }
    const look = lookBySlot(slotOf(life.L));
    const iso = D.settings.iso.find((x) => x.mode === life.I);
    const also = r.also ? startRow(r.also) : null;
    const li = (L, val, body) => lookPref() === 'v2' ? `<li><details class="more got"><summary>${badge(L)}<span class="mute">${esc(thing(L).thing)}</span><b class="val">${esc(val.replace(', with ', ', '))}</b></summary>${body}</details></li>` : `<li>${badge(L)}<div><span class="mute">${esc(thing(L).thing)}</span><br><span class="val">${esc(val)}</span><br>${body}</div></li>`;
    return `<section class="card" id="result" tabindex="-1">
      <h2>${esc(rowName(r.main))}</h2>
      ${lookPref() === 'v2' ? '' : strip(life, rowName(r.main))}
      <ul class="alist">
        ${li('A', life.A, `<span class="note">${nt.A ? esc(/^f\//.test(nt.A) ? nt.A : cap(nt.A)) + '. ' : ''}${esc(thing('A').control)}.</span>`)}
        ${li('L', life.L + (look && lookPref() !== 'v2' ? ' ' + lookName(look.name) : ''), `<span class="note">${look ? esc(look.best_for) + '. ' : ''}${nt.L ? 'Or: ' + esc(nt.L) + '. ' : ''}Fn1.</span>`)}
        ${li('I', life.I, `<span class="note">${iso ? `Slowest shutter it aims for: ${esc(iso.slowest)}. Use: ${esc(iso.use)}. ` : ''}${esc(thing('I').control)}.</span>`)}
        ${li('F', life.F, `<span class="note">${esc(focusText(life.F.trim().charAt(0)))} ${esc(thing('F').control)}.</span>`)}
        ${li('E', life.E, `<span class="note">${nt.E ? esc(nt.E) + '. ' : ''}${esc(thing('E').control)}.</span>`)}
      </ul>
      ${look ? `<a class="btn full" href="#/looks/${look.slot.toLowerCase()}">Open look ${esc(look.slot)} ${esc(lookName(look.name))}</a>` : ''}
      ${also ? `<p class="lbl mt">Also read the ${esc(also.situation)} row: look ${esc(splitParen(also.L).main)}, exposure dial ${esc(splitParen(also.E).main)}.</p>${lookPref() === 'v2' ? '' : strip(Object.fromEntries(LETTERS.map((L) => [L, splitParen(also[L]).main])), also.situation)}` : ''}
      <p class="note">${esc(D.starts.bw.split('. ')[0])}. ${esc(D.settings.alife.leave_alone)}</p>
      <button type="button" class="full" id="pick-again">Start again</button>
    </section>`;
  }
  // the six lights from bright to dark; a starting point stands in the tone of its light
  const TONES = ['snow', 'sun', 'coast', 'day', 'souk', 'night'];
  const ROW_TONE = { 'Snow': 'snow', 'Strong sun': 'sun', 'Coast': 'coast', 'Daytime street': 'day', 'Fast, daylight': 'day', 'Souk, people still': 'souk', 'Night, people still': 'night', 'Dark, people moving': 'night' };
  const rowName = (x) => (lookPref() === 'v2' ? oneName(x) : x); // one name for one light, here and in Pick the settings
  function lightBands(p) { // six bands; then the page keeps the tone of the light you chose, and the answers are tall rows in it
    const one = (k, opts, v, cls) => `<button type="button" class="${cls}" data-k="${k}" data-v="${v}" aria-pressed="${p[k] === v}">${esc(opts.find((x) => x[0] === v)[1])}</button>`;
    if (!p.light) return `<h2>What is the light?</h2><div class="bands" role="group" aria-label="What is the light?">${TONES.map((v) => one('light', LIGHT, v, `tone t-${v}`)).join('')}</div>`;
    const ask = (k, title, opts) => `<h2>${title}</h2><div class="lit-rows" role="group" aria-label="${esc(title)}">${opts.map(([v]) => one(k, opts, v, 'lit-row')).join('')}</div>`;
    const next = !p.move ? ask('move', 'How do people move?', MOVE) : !p.people ? ask('people', 'Who is in the photo?', PEOPLE) : '';
    return `<div class="lit bands tone t-${p.light}${next ? '' : ' done'}">${one('light', LIGHT, p.light, 'lit-got')}${p.move ? one('move', MOVE, p.move, 'lit-got') : ''}${next ? '' : one('people', PEOPLE, p.people, 'lit-got')}${next}</div>`;
  }
  function startsBands() {
    const rows = [], notes = [];
    D.starts.rows.forEach((r, i) => {
      const life = {}, two = r.A.match(/^(f\/[\d.]+) by day, (f\/[\d.]+) in the dark$/);
      LETTERS.forEach((L) => {
        const s = splitParen(r[L]); life[L] = s.main.replace(', with ', ', ');
        if (s.note) notes.push([r.situation, s.note.replace(/^(C\d): (.+)$/, `${L} $2 with $1`)]);
      });
      if (two) rows.push({ i, tone: 'day', name: `${r.situation}, by day`, life: Object.assign({}, life, { A: two[1] }) }, { tone: 'night', name: `${r.situation}, in the dark`, life: Object.assign({}, life, { A: two[2] }) });
      else rows.push({ i, tone: ROW_TONE[r.situation] || 'day', name: rowName(r.situation), life });
    });
    const ordered = TONES.flatMap((v) => rows.filter((r) => r.tone === v));
    return `<div class="starts bands"><div class="starts-abc" aria-hidden="true">${LETTERS.map((L) => `<span>${L}</span>`).join('')}</div>
      <ul class="startlist">${ordered.map((r) => `<li class="tone t-${r.tone}"${r.i === undefined ? '' : ` data-at="row-${r.i}"`}><p class="lbl">${esc(r.name)}</p>${strip(r.life, r.name)}</li>`).join('')}</ul></div>
      <ul class="startnotes">${notes.map(([who, x]) => `<li><b>${esc(who)}:</b> ${esc(x)}</li>`).join('')}</ul>`;
  }
  function startsTable() {
    if (lookPref() === 'v2') return startsBands();
    const fn = [];
    const rows = D.starts.rows.map((r, i) => {
      const life = {};
      LETTERS.forEach((L) => {
        const s = splitParen(r[L]);
        const two = s.main.match(/^(f\/[\d.]+) by day, (f\/[\d.]+) in the dark$/);
        if (two) { fn.push(`${r.situation}, ${L}: ${s.main}`); life[L] = `${two[1]} or ${two[2]} (${fn.length})`; return; }
        life[L] = s.main;
        if (s.note) { fn.push(`${r.situation}, ${L}: ${s.note}`); life[L] += ` (${fn.length})`; }
      });
      return `<li data-at="row-${i}"><p class="lbl">${esc(r.situation)}</p>${strip(life, r.situation)}</li>`;
    }).join('');
    const list = `<ul class="startlist">${rows}</ul>`;
    return `${list}<p class="lbl">Notes</p><ol class="note fn">${fn.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
  }

  // ------------------------------------------------------------ Looks
  function renderLooksOne() { // one photograph, seven looks: they lie on each other, one is shown
    const all = D.looks.looks, at = Math.max(0, all.findIndex((l) => l.slot === store.get('looksAt', 'C1')));
    view.innerHTML = `${D.meta.camera ? back('#/camera', 'Camera') : ''}<h1 class="sr">The seven looks</h1>
      <div class="lk"><div class="lk-ph" id="lk-ph">${all.map((l) => `<img src="${esc(l.img)}" alt="A grey stone church under a cloudy sky, developed with look ${esc(l.slot)}." width="667" height="1000" draggable="false">`).join('')}</div>
      <div class="lk-row" role="group" aria-label="Look">${all.map((l, i) => `<button type="button" data-lk="${i}" aria-label="${esc(l.slot)} ${esc(lookName(l.name))}">${esc(l.slot)}</button>`).join('')}</div></div>
      <div aria-live="polite"><h2 id="lk-name"></h2><p id="lk-for"></p></div>
      <p class="note">One RAW file, developed in the camera with each look.</p>
      <a class="btn full" id="lk-open"></a>
      ${D.learn && D.learn.recipes ? '<a class="btn full" id="to-recipes" href="#/recipes">Recipes for the seven slots</a>' : ''}
      <p class="note">To change the look on the camera: Fn1, pick, MENU/OK.</p>`;
    const imgs = $$('#lk-ph img'), btns = $$('[data-lk]'), box = $('#lk-ph');
    let now = -1;
    const set = (i) => {
      if (i === now) return;
      now = i; const l = all[i];
      imgs.forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-hidden', String(k !== i)); });
      btns.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
      $('#lk-name').textContent = lookName(l.name); $('#lk-for').textContent = `${l.best_for}.`;
      const a = $('#lk-open'); a.href = `#/looks/${l.slot.toLowerCase()}`; a.textContent = `What is stored in ${l.slot}`;
      store.set('looksAt', l.slot);
    };
    const slide = (e) => { const r = box.getBoundingClientRect(); set(Math.max(0, Math.min(6, Math.floor((e.clientX - r.left) / r.width * 7)))); };
    // a thumb must go sideways first: a scroll, or the phone's own swipe back from the edge, changes nothing
    let from = null, on = false;
    box.addEventListener('pointerdown', (e) => { from = e.isPrimary && (e.pointerType === 'mouse' || e.clientX > 24) ? e.clientX : null; on = false; });
    box.addEventListener('pointermove', (e) => { if (from === null || !e.isPrimary) return; on = on || Math.abs(e.clientX - from) > 8; if (on) slide(e); });
    box.addEventListener('pointerup', (e) => { if (from !== null && !on) slide(e); from = null; });
    ['pointercancel', 'pointerleave'].forEach((n) => box.addEventListener(n, () => { from = null; }));
    btns.forEach((b) => b.addEventListener('click', () => set(Number(b.dataset.lk))));
    set(at);
  }
  function renderLooks() {
    if (lookPref() === 'v2') { renderLooksOne(); return; }
    view.innerHTML = `${D.meta.camera ? back('#/camera', 'Camera') : ''}<h1>The seven looks</h1>
      ${lookPref() === 'v2' ? '<p>Press Fn1, pick a look, press MENU/OK.</p>' : `<p>${esc(thing('L').control)}: press it, pick a look, press MENU/OK.</p>
      <p class="opinion">${esc(D.looks.opinion.replace('Opinion given to the user: ', 'Opinion: '))}</p>`}
      ${(lookPref() === 'v2' ? [['For most photos', D.looks.looks.filter((l) => l.role === 'Main look')], ['When the light suits', D.looks.looks.filter((l) => l.role !== 'Main look')]] : [['', D.looks.looks]]).map(([head, some]) => `${head ? `<h2>${head}</h2>` : ''}<ul class="looklist${head ? ' looks2' : ''}">${some.map((l) => `<li><a href="#/looks/${l.slot.toLowerCase()}">
        <img src="${esc(l.img)}" alt="" width="76" height="96" loading="lazy">
        <span><b>${esc(l.slot)} ${esc(lookName(l.name))}</b><br><span class="tag${l.role === 'Main look' ? ' main' : ''}">${esc(l.role)}</span><br><span class="mute">${esc(l.best_for)}</span></span>
      </a></li>`).join('')}</ul>`).join('')}
      ${D.learn && D.learn.recipes ? '<a class="btn full mt" id="to-recipes" href="#/recipes">Recipes for the seven slots</a>' : ''}
      ${lookPref() === 'v2' ? '' : `<p class="note">${esc(D.looks.sample_credit)}</p>`}`;
  }
  function renderLook(slot) {
    const all = D.looks.looks;
    const l = lookBySlot(slot.toUpperCase());
    if (!l) { location.hash = '#/looks'; return; }
    const rows = D.starts.rows.filter((r) => r.L.indexOf(l.slot) >= 0);
    const ms = D.missions.missions.filter((c) => slotOf(c.life.L) === l.slot);
    const i = all.indexOf(l);
    const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];
    const c6 = l.slot === 'C6' ? ' Daylight here, so it turns blue: wrong light on purpose. It is made for lamps at night.' : '';
    view.innerHTML = `${back('#/looks', 'All looks')}
      <h1>${esc(l.slot)} ${esc(lookName(l.name))}</h1>
      <p><span class="tag${l.role === 'Main look' ? ' main' : ''}">${esc(l.role)}</span></p>
      <figure><img class="lookimg" src="${esc(l.img)}" alt="A grey stone church under a cloudy sky, developed in the camera with look ${esc(l.slot)}." width="667" height="1000">
        <figcaption>Sample: one plain cloudy scene, developed in your camera with this look. It shows tint and contrast, not dynamic range.${c6}</figcaption></figure>
      <section class="card">
        <h2>When to use it</h2>
        <p class="key">${esc(l.best_for)}</p>
        <p><span class="lbl">Exposure dial:</span> start with the value in your starting row (Pick).</p>
        <p class="note">Recipe author's start, not your starting point: ${esc(l.dial_start)}.</p>
        ${rows.length ? `<p class="lbl">Starting points that use it</p><ul class="plain">${rows.map((r) => `<li>${esc(r.situation)}: ${esc(r.L)}</li>`).join('')}</ul>` : ''}
        ${ms.length ? `<p class="lbl">Missions that use it</p><ul class="plain">${ms.map((c) => `<li>${c.n} ${esc(c.title)} (${esc(c.city)})</li>`).join('')}</ul>` : ''}
      </section>
      <section class="card">
        <h2>Stored in ${esc(l.slot)}</h2>
        <table><tbody>${l.values.map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</tbody></table>
        <p class="note mt">${esc(D.looks.same)}</p>
        <p class="note">${esc(D.looks.shadow_sign.join(' ').replace(/^.*?(Positive shadow)/, '$1'))}</p>
      </section>
      <div class="row"><a class="btn" href="#/looks/${prev.slot.toLowerCase()}">${esc(prev.slot)}</a><a class="btn" href="#/looks/${next.slot.toLowerCase()}">${esc(next.slot)}</a></div>`;
  }

  // ------------------------------------------------------------ Trip (missions, drills, bingo)
  function renderTrip(at) { // at: "ch-3" or "dr-c" opens that one
    if (/^(ch|dr)-\w+$/.test(at || '')) { const o = store.get('open', {}); o[at] = true; store.set('open', o); store.set('tripTab', at.slice(0, 2)); }
    const tab = store.get('tripTab', 'ch');
    const t = ticks();
    const M = D.missions;
    const nB = Object.keys(t.bingo).filter((k) => M.bingo[k] && !M.bingo[k].free).length;
    const nC = Object.keys(t.ch).length, nD = Object.keys(t.dr).length;
    const done = [nC && `${nC} of ${M.missions.length} missions`, nD && `${nD} of ${M.eye_drills.length} eye drills`, nB && `${nB} bingo ${nB === 1 ? 'square' : 'squares'}`].filter(Boolean);
    let body = '';
    if (tab === 'ch') {
      const ci = M.intro;
      body = '';
      const here = store.get('city', ''); // the chosen town first
      CITIES.filter((c) => c === here).concat(CITIES.filter((c) => c !== here)).forEach((city) => {
        body += `<h2>${city}</h2>`;
        cityMissions(city).forEach((c) => {
          body += item('ch', c.n, `<span class="n">${c.n}</span>${esc(c.title)}${t.st[c.n] ? ' <span class="star">plus stretch</span>' : ''}`, `<p class="note">${esc(c.place_name)}</p>${strip(c.life, c.title)}
            <p><span class="lbl">Goal:</span> ${esc(c.goal)}</p><p><span class="lbl">Rules:</span> ${esc(c.rules)}</p><p class="pass"><span class="lbl">You nailed it when:</span> ${esc(c.pass)}</p>
            <p class="stretch mt"><span class="lbl">Stretch:</span> ${esc(c.stretch)}</p>${seriesLink(c)}
            <button type="button" class="full" data-tick="st" data-id="${c.n}" aria-pressed="${!!t.st[c.n]}">${t.st[c.n] ? 'Stretch done. Tap to undo' : 'Stretch done'}</button>`);
        });
      });
      body += `<details class="card"><summary class="lbl">How it works</summary><ul class="plain">${ci.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p class="key">${esc(ci.key)}</p><p class="note">${esc(ci.try)}</p></details>`;
    } else if (tab === 'dr') {
      body = `<p class="note">${esc(M.intro.try)}</p><h2>Without the camera</h2>`;
      M.eye_drills.forEach((d, i) => {
        if (i === 5) body += '<h2>With the camera</h2>';
        body += item('dr', d.id, `<span class="n">${esc(d.id)}</span>${esc(d.title)}`, `<p>${esc(d.text)}</p><p><span class="lbl">Time:</span> ${esc(d.time)}</p><p class="pass"><span class="lbl">Done when:</span> ${esc(d.done)}</p>${d.series ? `<p class="note">${esc(d.series)}</p>` : ''}`);
      });
    } else {
      body = `<p class="key">Lines made: ${bingoLines(t.bingo)}</p><div class="bingo">${M.bingo.map((b, i) => `<button type="button" data-bingo="${i}" aria-pressed="${b.free || !!t.bingo[i]}" class="${b.free ? 'free' : ''}"${b.free ? ' disabled' : ''}>${b.free ? '' : `<span class="bn">${b.n}</span>`}${esc(b.text)}</button>`).join('')}</div>
        ${M.bingo_rules.map((r) => `<p class="note">${esc(r)}</p>`).join('')}
`;
    }
    view.innerHTML = `${back('#/walk', 'Walk')}<h1>Trip missions</h1>
      ${scoreRow()}
      ${done.length ? `<p class="mute" id="trip-done">${done.join(', ')}.</p>` : ''}
      <div class="seg" role="group" aria-label="Show">
        ${[['ch', 'Missions'], ['dr', 'Drills'], ['bingo', 'Bingo']].map(([k, l]) => `<button type="button" data-trip="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}
      </div>${body}
      <hr><button type="button" class="full" id="trip-reset">Clear all ticks and notes</button>
      <p class="note">Ticks and notes stay on this phone only.</p>`;
    $$('[data-trip]').forEach((b) => b.addEventListener('click', () => { store.set('tripTab', b.dataset.trip); renderTrip(); }));
    $$('.tick').forEach((b) => b.addEventListener('click', () => { setTick(b.dataset.kind, b.dataset.id, b.getAttribute('aria-pressed') !== 'true'); renderTrip(); pop(`.tick[data-kind="${b.dataset.kind}"][data-id="${b.dataset.id}"]`); }));
    bindTicks(renderTrip);
    $$('.open').forEach((b) => b.addEventListener('click', () => {
      const o = store.get('open', {}); const k = b.dataset.key; o[k] = !o[k]; store.set('open', o);
      b.setAttribute('aria-expanded', String(!!o[k])); document.getElementById('body-' + k).hidden = !o[k];
    }));
    $$('textarea[data-note]').forEach((ta) => {
      const save = () => { const n = notes(); if (ta.value.trim()) n[ta.dataset.note] = ta.value; else delete n[ta.dataset.note]; store.set('notes', n); };
      let tmr; ta.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(save, 300); }); ta.addEventListener('blur', save);
    });
    $$('[data-bingo]').forEach((b) => b.addEventListener('click', () => { setTick('bingo', b.dataset.bingo, b.getAttribute('aria-pressed') !== 'true'); renderTrip(); pop(`[data-bingo="${b.dataset.bingo}"]`); }));
    $('#trip-reset').addEventListener('click', () => {
      if (window.confirm('Clear every tick, bingo square and note?')) { store.set('ticks', {}); store.set('notes', {}); store.set('days', {}); renderTrip(); }
    });
  }
  function item(kind, id, title, inner) {
    const on = !!(ticks()[kind] || {})[id];
    const key = `${kind}-${id}`;
    const open = !!store.get('open', {})[key];
    const plain = title.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return `<div class="item${on ? ' done' : ''}" data-at="${esc(key)}">
      <div class="ihead">
        <button type="button" class="tick" data-kind="${kind}" data-id="${esc(id)}" aria-pressed="${on}" aria-label="Done: ${esc(plain)}"><span class="box"></span></button>
        <button type="button" class="open" data-key="${key}" aria-expanded="${open}" aria-controls="body-${key}">${title}</button>
      </div>
      <div class="ibody" id="body-${key}"${open ? '' : ' hidden'}>${inner}
        <label class="lbl" for="note-${key}">Note</label>
        <textarea id="note-${key}" data-note="${key}" rows="2" placeholder="Where, which frame, what to try next">${esc(notes()[key] || '')}</textarea>
      </div>
    </div>`;
  }

  // ------------------------------------------------------------ Learn: cards (Leitner), find it, quiz, lessons
  let cardRound = null, findRound = null, quizRound = null;
  const LEARN_NAME = { lessons: 'All lessons', cards: 'Cards', find: 'Find it on the camera', quiz: 'Quiz' };
  function learnShell(tab, inner) {
    const find = tab === 'hub' || tab === 'lessons';
    const all = location.hash === '#/learn/all', left = pathLeft().length > 0; // with the path finished #/learn is this same list: no Back between the two
    const up = LEARN_NAME[tab] ? back('#/learn/all', 'Look something up') : all && (left || backTo('#/learn', 'Learn').href !== '#/learn') ? back('#/learn', 'Learn') : '';
    view.innerHTML = `${up}<h1>${LEARN_NAME[tab] || (all ? 'Look something up' : 'Learn')}</h1>${find ? finder() : ''}${inner}`;
    if (find) bindFinder();
  }
  const deckCards = (deck) => (deck === 'due' ? dueCards() : D.drills.flashcards.filter((c) => deck === 'all' || String(c.sheet) === deck));
  // A card comes back 1, 3, 7, 16 or 35 days after its box; a miss comes back tomorrow. Cards answered before this existed count as due.
  const WAIT = [1, 1, 3, 7, 16, 35];
  function setBox(id, b, days) {
    const bx = store.get('boxes', {}), due = store.get('due', {}), d = new Date();
    d.setDate(d.getDate() + days); bx[id] = b; due[id] = dayKey(d); store.set('boxes', bx); store.set('due', due);
  }
  function dueCards() {
    const bx = store.get('boxes', {}), due = store.get('due', {}), now = dayKey();
    return D.drills.flashcards.filter((c) => bx[c.id] && (!due[c.id] || due[c.id] <= now));
  }
  function newCardRound(deck) {
    const box = store.get('boxes', {});
    const cards = shuffle(deckCards(deck)).sort((a, b) => (box[a.id] || 0) - (box[b.id] || 0)).slice(0, 15);
    cardRound = { deck, queue: cards.map((c) => c.id), shown: false, knew: 0, again: 0 };
  }
  // the cards about one control: its place on the camera drawing, as in Six presses
  const LIT = { 'cs-buttons-1': ['top', 739, 158], 'cs-buttons-2': ['front', 302, 159], 'cs-buttons-3': ['back', 649, 148], 'cs-buttons-4': ['back', 529, 147], 'cs-buttons-5': ['front', 302, 124], 'cs-buttons-8': ['back', 769, 219] };
  function drawLit(id) {
    const el = $('#c-draw'), W = window.PocketWidgets, V = W && W.cameraBody && W.cameraBody.views, at = LIT[id];
    if (!at) return;
    if (!V) { if (D.meta.tour && !(W && W.cameraBody)) loadOnce('js', 'widgets/camera/camera-body.js').then(() => { if (window.PocketWidgets && window.PocketWidgets.cameraBody) drawLit(id); }).catch(() => { /* the words stand alone */ }); return; }
    if (el && cardRound.queue[0] === id) el.innerHTML = `<svg viewBox="${V[at[0]].vb.join(' ')}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${V[at[0]].art}<circle class="w-buttonTest-halo" cx="${at[1]}" cy="${at[2]}" r="38" /><circle class="w-buttonTest-lit" cx="${at[1]}" cy="${at[2]}" r="25" /></svg>`;
  }
  function renderCards() {
    const isDue = location.hash === '#/learn/cards/due', deck = isDue ? 'due' : store.get('deck', 'all');
    if (!cardRound || cardRound.deck !== deck) newCardRound(deck);
    const box = store.get('boxes', {});
    const all = deckCards(deck);
    const learnt = all.filter((c) => (box[c.id] || 0) >= 3).length;
    const set = `<label class="pickword"><span>${esc(isDue ? 'Due today' : (DECKS.find(([k]) => k === deck) || DECKS[0])[1])}</span><select id="c-deck" aria-label="Deck">${isDue ? '<option value="" selected>Due today</option>' : ''}${DECKS.map(([k, l]) => `<option value="${k}"${k === deck ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`; // on the count's line, in sight without scrolling
    let card;
    if (!cardRound.queue.length) {
      card = isDue
        ? `<section class="card flash"><h2>${cardRound.knew || cardRound.again ? 'Done for today' : 'Nothing is due today'}</h2><p>${cardRound.knew || cardRound.again ? `Know it: ${cardRound.knew}. Again: ${cardRound.again}. ` : ''}Cards come back on the day you are about to forget them.</p>
        <a class="btn primary full" href="#/learn/cards">More cards</a></section>`
        : `<section class="card flash"><h2>Round done</h2><p>Know it: ${cardRound.knew}. Again: ${cardRound.again}.</p><p class="mute">Learnt in this deck: ${learnt} of ${all.length}.</p>
        <button type="button" class="primary full" id="c-next">Next round</button></section>`;
    } else {
      const c = D.drills.flashcards.find((x) => x.id === cardRound.queue[0]);
      const b = box[c.id] || 0;
      const bar = `<div class="drillbar">${cardRound.shown
        ? '<button type="button" class="again" id="c-again">Again</button><button type="button" class="know" id="c-know">Know it</button>'
        : '<button type="button" class="primary span2" id="c-show">Show answer</button>'}</div>`;
      card = lookPref() === 'v2' ? `<section class="card flash cardpage${cardRound.shown ? ' rev' : ''}" id="c-page">
        ${c.letter ? `<p class="cardletter">${badge(c.letter)}</p>` : ''}<p class="q" tabindex="-1">${esc(c.q)}</p>
        ${cardRound.shown ? `<p class="a${/^1 [A-Z]{2}/.test(c.a) ? ' steps' : ''}" tabindex="-1">${/^1 [A-Z]{2}/.test(c.a) ? esc(c.a).replace(/ (?=\d [A-Z]{2})/g, '<br>').replace(/(\d) /g, '$1 ') : esc(c.a)}</p>${c.hook ? `<p class="h">${esc(c.hook)}</p>` : ''}${LIT[c.id] ? '<div class="w-buttonTest-stage carddraw" id="c-draw"></div>' : ''}` : ''}
        <div class="cardfoot"><p class="mute cardleft">${cardRound.queue.length} left</p>${set}</div>
      </section>${bar}` : `<section class="card flash${cardRound.shown ? ' rev' : ''}">
        <p class="q">${c.letter ? badge(c.letter) + ' ' : ''}${esc(c.q)}</p>
        ${cardRound.shown ? `<p class="a">${esc(c.a)}</p>${c.hook ? `<p class="h">${esc(c.hook)}</p>` : ''}` : ''}
        <p class="boxes" role="img" aria-label="Box ${b} of 5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= b ? 'on' : ''}"></span>`).join('')}</p>
        <p class="mute src">${esc(c.sheet_title)}</p>
      </section>
      <p class="mute">${cardRound.queue.length} left in this round.${isDue ? '' : ` Learnt: ${learnt} of ${all.length}.`}</p>
      ${bar}`;
    }
    learnShell('cards', `${lookPref() === 'v2' ? `${card}${cardRound.queue.length ? '' : set}` : `<div class="chips" role="group" aria-label="Deck">${DECKS.map(([k, l]) => `<button type="button" data-deck="${k}" aria-pressed="${k === deck}">${esc(l)}</button>`).join('')}</div>${card}`}
      ${deck === '2' ? `<p class="note">${esc(D.drills.code_legend)}</p>` : ''}
      ${lookPref() === 'v2' ? '' : `<p class="note">Know it moves a card up a box; Again sends it back to box 1, and it comes back soon. Low boxes come first.</p>
      <p class="note">${esc(D.drills.plan)}</p>`}`);
    const toDeck = (d) => { store.set('deck', d); newCardRound(d); if (isDue) location.hash = '#/learn/cards'; else renderCards(); };
    $$('[data-deck]').forEach((b) => b.addEventListener('click', () => toDeck(b.dataset.deck)));
    const pick = document.getElementById('c-deck'); if (pick) pick.addEventListener('change', () => { toDeck(pick.value); const again = document.getElementById('c-deck'); if (again) again.focus({ preventScroll: true }); });
    const on = (id, f) => { const e = document.getElementById(id); if (e) e.addEventListener('click', f); };
    const turned = (s) => { const e = lookPref() === 'v2' && view.querySelector(s); if (e) e.focus({ preventScroll: true }); }; // VoiceOver goes on from the new words
    const show = () => { cardRound.shown = true; renderCards(); turned('.cardpage .a'); };
    on('c-show', show);
    if (lookPref() === 'v2' && cardRound.queue.length) drawLit(cardRound.queue[0]);
    if (!cardRound.shown) on('c-page', (e) => { if (e.target.closest('.cardfoot') || String(getSelection())) return; show(); });
    on('c-know', () => { const id = cardRound.queue.shift(), b = Math.min(5, (store.get('boxes', {})[id] || 0) + 1); setBox(id, b, WAIT[b]); cardRound.knew++; cardRound.shown = false; if (!cardRound.queue.length) activity(); renderCards(); turned('.cardpage .q'); });
    on('c-again', () => { const id = cardRound.queue.shift(); setBox(id, 1, 1); cardRound.queue.splice(Math.min(3, cardRound.queue.length), 0, id); cardRound.again++; cardRound.shown = false; renderCards(); turned('.cardpage .q'); });
    on('c-next', () => { newCardRound(deck); renderCards(); });
  }
  function renderFind() {
    const best = store.get('findBest', null), wrong = `<p class="note">If a button does the wrong thing: ${esc(D.drills.find_it_fail)}</p>`;
    if (!findRound) {
      if (lookPref() === 'v2') learnShell('find', `<p>Camera in hand. Touch what the app names.</p>
        ${best ? `<p class="mute">Best: ${best.score} of ${best.of} in ${best.secs} s.</p>` : ''}
        <button type="button" class="primary full" id="f-start">Start</button>${D.meta.camera ? '<a class="btn full mt" href="#/camera/drill">Use the drawn camera</a>' : ''}`);
      else learnShell('find', `<section class="card"><p>Camera in hand. The app names a control; touch it, then tap Found it and check. Eleven controls, against the clock.</p>
        ${best ? `<p class="mute">Best: ${best.score} of ${best.of} in ${best.secs} s.</p>` : ''}
        <button type="button" class="primary full" id="f-start">Start</button>${D.meta.camera ? '<a class="btn full mt" href="#/camera/drill">No camera to hand? Drill on the virtual one</a>' : ''}</section>
        <p class="note">${esc(D.drills.find_it.length ? 'If a button does the wrong thing: ' + D.drills.find_it_fail : '')}</p>`);
      $('#f-start').addEventListener('click', () => { findRound = { queue: shuffle(D.drills.find_it.map((f) => f.id)), shown: false, right: 0, start: Date.now(), of: D.drills.find_it.length }; renderFind(); });
      return;
    }
    const secs = () => Math.round((Date.now() - findRound.start) / 1000);
    if (!findRound.queue.length) {
      stopTimer();
      const s = secs();
      const b = store.get('findBest', null);
      if (!b || findRound.right > b.score || (findRound.right === b.score && s < b.secs)) store.set('findBest', { score: findRound.right, of: findRound.of, secs: s });
      activity();
      learnShell('find', `<section class="card flash"><h2>${findRound.right} of ${findRound.of} in ${s} s</h2><p class="mute">Not sure about one? Try the button test in Fix it.</p>
        <button type="button" class="primary full" id="f-again">Play again</button></section>${lookPref() === 'v2' && findRound.right < findRound.of ? wrong : ''}`);
      $('#f-again').addEventListener('click', () => { findRound = null; renderFind(); });
      return;
    }
    const f = D.drills.find_it.find((x) => x.id === findRound.queue[0]);
    learnShell('find', `<p class="mute"><span id="clock">${secs()} s</span>. ${findRound.queue.length} to go.</p>
      <section class="card flash${findRound.shown ? ' rev' : ''}"><p class="sr">Find and touch</p><p class="q">${f.letter ? badge(f.letter) + ' ' : ''}${esc(f.find)}</p>
      ${findRound.shown ? `<p class="a">${esc(f.where)}</p><p>${esc(f.check)}</p>` : ''}</section>
      <div class="drillbar">${findRound.shown
        ? '<button type="button" class="again" id="f-no">Not sure</button><button type="button" class="know" id="f-yes">Got it</button>'
        : '<button type="button" class="primary span2" id="f-show">Found it</button>'}</div>${lookPref() === 'v2' && findRound.unsure && !findRound.shown ? wrong : ''}`);
    stopTimer();
    timer = setInterval(() => { const c = $('#clock'); if (c) c.textContent = secs() + ' s'; else stopTimer(); }, 1000);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    on('f-show', () => { findRound.shown = true; renderFind(); });
    on('f-yes', () => { findRound.queue.shift(); findRound.right++; findRound.shown = false; findRound.unsure = false; renderFind(); });
    on('f-no', () => { findRound.queue.shift(); findRound.shown = false; findRound.unsure = true; renderFind(); });
  }
  const QUIZ_SECS = 180;
  function renderQuiz() {
    const best = store.get('quizBest', null);
    if (!quizRound) {
      learnShell('quiz', `<section class="card"><h2>Three minutes before you land</h2><p>Questions from the manual and the A LIFE codes. Say the answer out loud, then check. Mark yourself honestly.</p>
        ${best ? `<p class="mute">Best: ${best} right.</p>` : ''}<button type="button" class="primary full" id="q-start">${lookPref() === 'v2' ? 'Start' : 'Start, 3:00'}</button></section>`);
      $('#q-start').addEventListener('click', () => { quizRound = { queue: shuffle(D.drills.quiz.map((q) => q.id)), shown: false, right: 0, wrong: [], end: Date.now() + QUIZ_SECS * 1000 }; renderQuiz(); });
      return;
    }
    const left = () => Math.max(0, Math.round((quizRound.end - Date.now()) / 1000));
    const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!quizRound.queue.length || left() === 0) {
      stopTimer();
      const b = store.get('quizBest', 0);
      if (quizRound.right > b) store.set('quizBest', quizRound.right);
      activity();
      const wrong = quizRound.wrong.map((id) => D.drills.quiz.find((q) => q.id === id));
      learnShell('quiz', `<section class="card"><h2>${quizRound.right} right${left() === 0 ? ', time is up' : ''}</h2>
        ${wrong.length ? `<p class="lbl">Look at these again</p><ul class="plain">${wrong.map((q) => `<li>${esc(q.q)} <b>${esc(q.a)}</b></li>`).join('')}</ul>` : '<p>No misses.</p>'}
        <button type="button" class="primary full" id="q-again">Play again</button></section>`);
      $('#q-again').addEventListener('click', () => { quizRound = null; renderQuiz(); });
      return;
    }
    const q = D.drills.quiz.find((x) => x.id === quizRound.queue[0]);
    const v2 = lookPref() === 'v2';
    const said = (s) => `${Math.floor(s / 60)} min ${s % 60} s left`; // the line has no digits: VoiceOver reads the time when asked
    learnShell('quiz', `${v2 ? `<div class="quizline" id="clock" role="timer"><i></i></div>
      <section class="card flash cardpage quizpage${quizRound.shown ? ' rev' : ''}" id="q-page"><p class="q" tabindex="-1">${esc(q.q)}</p>${quizRound.shown ? `<p class="a" tabindex="-1">${esc(q.a)}</p>` : ''}<div class="cardfoot"><p class="mute cardleft">${quizRound.right} right</p></div></section>` : `<p class="mute"><span id="clock">${mmss(left())}</span> left. ${quizRound.right} right so far.</p>
      <section class="card flash${quizRound.shown ? ' rev' : ''}"><p class="q">${esc(q.q)}</p>${quizRound.shown ? `<p class="a">${esc(q.a)}</p>` : ''}</section>`}
      <div class="drillbar">${quizRound.shown
        ? '<button type="button" class="again" id="q-no">Wrong</button><button type="button" class="know" id="q-yes">Right</button>'
        : '<button type="button" class="primary span2" id="q-show">Show answer</button>'}</div>`);
    stopTimer();
    timer = setInterval(() => { const c = $('#clock'); if (!c) { stopTimer(); return; } if (v2) draw(c); else c.textContent = mmss(left()); if (left() === 0) renderQuiz(); }, 1000);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    const draw = (c) => { c.setAttribute('aria-label', said(left())); c.firstElementChild.style.transform = `scaleX(${left() / QUIZ_SECS})`; }; // set here: the page allows no style attribute
    if (v2) draw($('#clock'));
    const turned = (s) => { const e = v2 && view.querySelector(s); if (e) e.focus({ preventScroll: true }); }; // VoiceOver goes on from the new words
    const show = () => { quizRound.shown = true; renderQuiz(); turned('.quizpage .a'); };
    on('q-show', show);
    if (!quizRound.shown) on('q-page', () => { if (!String(getSelection())) show(); });
    on('q-yes', () => { quizRound.queue.shift(); quizRound.right++; quizRound.shown = false; renderQuiz(); turned('.quizpage .q'); });
    on('q-no', () => { quizRound.wrong.push(quizRound.queue.shift()); quizRound.shown = false; renderQuiz(); turned('.quizpage .q'); });
  }
  // ------------------------------------------------------------ Learn: course model, hub, player
  const LEVELS = { 1: 'Start', 2: 'Confident', 3: 'Expert' };
  const levelName = (n) => `Level ${n}, ${LEVELS[n] || ''}`.replace(/, $/, '');
  let COURSE = { chapters: [], order: [], byId: {} };
  // The four scroll stories (stories/pocket-stories.js has the same list; this one is needed before that file loads)
  const STORIES = [
    { id: 'camera', title: 'Your camera in 60 seconds', line: 'Five controls, five letters. The camera turns to each one.', minutes: 1, lessons: ['cam-tour-controls'], say: 'controls dial ring a life' },
    { id: 'light', title: 'Light falls', line: 'Lower the sun and watch the shutter, then ISO.', minutes: 2, lessons: ['lf-iso-fall'], say: 'sunset shutter iso auto1 auto2 exposure' },
    { id: 'zone', title: 'The 3 metre zone', line: 'Five poles, from 1 m to 10 m. Which are sharp?', minutes: 2, lessons: ['lf-zone', 'lf-see-3m'], say: 'focus distance sharp f/8 zone' },
    { id: 'photo', title: 'Read a street photo', line: 'One photo from Marrakesh, opened in layers.', minutes: 1, lessons: ['st-read-medina'], say: 'layers moment colour medina' },
    { id: 'find-stage', title: 'Find the stage', line: 'Choose the place first. Then let people walk into it.', minutes: 2, lessons: ['ms-hcb', 'st-stage'], street: true, say: 'street stage wait lines background composition' },
    { id: 'low-sun', title: 'Low sun, long shadow', line: 'The shadow can be the picture.', minutes: 2, lessons: ['ms-fanho', 'ms-light'], street: true, say: 'street light shadow squint exposure sun' },
    { id: 'two-colours', title: 'Two colours', line: 'Why a crowded harbour can look calm.', minutes: 2, lessons: ['ms-colour'], street: true, say: 'street colour blue orange harbour wheel' },
    { id: 'door-frame', title: 'The dark doorway', line: 'Step back until the wall draws the frame.', minutes: 2, lessons: ['ms-frame', 'st-frame'], street: true, say: 'street frame arch door edge composition' },
    { id: 'dark-shapes', title: 'Dark shapes', line: 'No face, no name, and you still know the walk.', minutes: 2, lessons: ['ms-silhouette', 'ms-reflection', 'st-silhouette'], street: true, say: 'street silhouette reflection puddle exposure shape' },
    { id: 'ask-first', title: 'Ask first', line: 'Three phrases, and a no that counts.', minutes: 2, lessons: ['st-pe-phrases', 'st-mo-portraits', 'lang-darija'], street: true, say: 'street consent permission portrait darija phrases salam shukran' },
    { id: 'hands', title: 'Watch the hands', line: 'Every gesture has a top. Press there.', minutes: 2, lessons: ['ms-gesture', 'st-gesture'], street: true, say: 'street gesture hands moment verb tea' },
    { id: 'two-ideas', title: 'Two ideas', line: 'Hide one half, and the photo stops working.', minutes: 2, lessons: ['ms-juxtaposition', 'st-contrast'], street: true, say: 'street juxtaposition contrast scale snow toubkal' },
    { id: 'near-far', title: 'Near, middle, far', line: 'Three distances, and air between them.', minutes: 2, lessons: ['ms-layers', 'st-layers'], street: true, say: 'street layers depth focus zone aperture' },
    { id: 'night', title: 'Find the lamp first', line: 'Night is mostly black. Look for the part that is not.', minutes: 2, lessons: ['st-read-night', 'ms-parke'], street: true, say: 'street night lamp black dark square london shape' },
    { id: 'nine-frames', title: 'Nine frames, one keeper', line: 'One scene, nine tries, one circle.', minutes: 2, lessons: ['st-evening-edit'], street: true, say: 'street contact sheet choose edit keeper harbour' },
    { id: 'day-order', title: 'A day in order', line: 'No clock. Only the light.', minutes: 2, lessons: ['st-sequence'], street: true, say: 'street sequence series order day light dusk essaouira' },
  ];
  const storyList = () => (D.meta.stories ? STORIES : []);
  const STREET = STORIES.filter((x) => x.street);
  const storiesSeen = () => { try { return JSON.parse(localStorage.getItem('pocket-stories-seen')) || {}; } catch (e) { return {}; } };
  const storyCover = (id) => (lookPref() === 'v2' && ['camera', 'light', 'photo', 'street', 'zone'].includes(id) ? `look/plates/still-${id}.svg` : `stories/img/still-${id === 'street' ? 'two-colours' : id}.webp`);
  const storyRow = (href, still, title, done, minutes) => `<li><a href="${href}"><img src="${storyCover(still)}" alt="" width="112" height="75" loading="lazy">
        <span>${done ? '<span class="donemark">Done</span> ' : ''}<b>${esc(title)}</b>${minutes ? `<br><span class="mute">${minutes}\u00a0min</span>` : ''}</span></a></li>`;
  function storyRows() {
    const seen = storiesSeen();
    return storyList().length ? `<h2>Stories</h2>
      <ul class="looklist stories">${STORIES.filter((x) => !x.street).map((x) => storyRow(`#/story/${x.id}`, x.id, x.title, seen[x.id], x.minutes)).join('')}${storyRow('#/learn/street', 'street', 'Street stories', STREET.every((x) => seen[x.id]))}</ul>` : '';
  }
  function renderStreet() { // the way back is the screen of Learn that opened it, else Learn: after a story opened by its address, the screen before this one is that story, and backTo would make a loop
    if (!storyList().length) { renderPath(); return; }
    const seen = storiesSeen(), was = trail[here - 1], up = was && ['#/learn', '#/learn/all', '#/more'].includes(was.hash) ? was : null;
    view.innerHTML = `<a class="back" href="${up ? up.hash : '#/learn'}"${up ? ' data-go="-1"' : ''}>${esc((up && up.name) || 'Learn')}</a><h1>Street stories</h1>
      <ul class="looklist stories">${STREET.map((x) => storyRow(`#/story/${x.id}`, x.id, x.title, seen[x.id])).join('')}</ul>`;
  }
  function buildCourse(idx, files) {
    const hidden = new Set();
    (idx.files || []).forEach((f) => (f.replaces || []).forEach((n) => hidden.add(n)));
    const legacy = [];
    D.lessons.lessons.forEach((l) => {
      let c = legacy.find((x) => x.title === l.chapter);
      if (!c) { c = { id: 'lg-' + legacy.length, title: l.chapter, intro: '', lo: 9, hi: 0, lessons: [] }; legacy.push(c); }
      c.lo = Math.min(c.lo, l.level); c.hi = Math.max(c.hi, l.level);
      c.lessons.push({ id: l.id, title: l.title, level: l.level, legacy: true, raw: l });
    });
    const groups = files.map((f, i) => ({ replaces: (idx.files[i] || {}).replaces || [], chapters: (f.chapters || []).map((ch) => {
      const ls = (ch.lessons || []).map((l) => ({ id: l.id, title: l.title, level: l.level, minutes: l.minutes, raw: l, chapter: ch.title }));
      return { id: ch.id, title: ch.title, intro: ch.intro || '', lo: Number(ch.level) || 1, hi: Number(ch.level) || 1, lessons: ls, step: Number(ch.step) || 0, badge: ch.badge || null, set: ch.lens ? 'Six ways to look' : ch.set || '' };
    }), done: false }));
    const out = [];
    const emit = (g) => { // a file that replaces nothing follows the file listed before it
      if (g.done) return;
      g.done = true; g.chapters.forEach((c) => out.push(c));
      const after = groups[groups.indexOf(g) + 1];
      if (after && !after.replaces.length) emit(after);
    };
    legacy.forEach((c) => {
      if (!hidden.has(c.title)) { out.push(c); return; }
      const g = groups.find((x) => !x.done && x.replaces.indexOf(c.title) >= 0);
      if (g) emit(g);
    });
    groups.forEach(emit);
    if (out.some((c) => c.step)) out.sort((x, y) => (x.step || 1e3) - (y.step || 1e3)); // chapter "step": one learning path across the lesson files
    const order = [], byId = {};
    out.forEach((c) => c.lessons.forEach((l) => { if (!byId[l.id]) { l.chapterTitle = c.title; byId[l.id] = l; order.push(l); } }));
    legacy.forEach((c) => c.lessons.forEach((l) => { if (!byId[l.id]) { l.chapterTitle = c.title; byId[l.id] = l; } })); // hidden from the hub, still reachable by link
    COURSE = { chapters: out.filter((c) => c.lessons.length), order, byId };
  }
  const isDone = (id) => !!ticks().ls[id];
  const nextLesson = () => COURSE.order.find((l) => !isDone(l.id));
  const lessonIdea = (l) => (l.legacy ? (l.raw.key || l.raw.quick || '') : (l.raw.idea || ''));
  const chapterDone = (c) => c.lessons.every((l) => isDone(l.id));
  const BMARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/></svg>';
  // The course by level, with how many of its chapters are done
  function levelGroups(nx) { // one closed group for each level; the one with the next lesson is open, and in it that chapter
    const open = (c) => !!nx && c.lessons.indexOf(nx) >= 0, groups = [];
    COURSE.chapters.forEach((c) => { const g = groups[groups.length - 1]; if (g && g[0].set === c.set && (c.set || g[0].lo === c.lo)) g.push(c); else groups.push([c]); });
    return groups.map((g) => {
      const n = g.filter(chapterDone).length, t = `${n} of ${g.length} chapters done`;
      return `<details class="lvls"${g.some(open) ? ' open' : ''}><summary><h2 class="lvl">${esc(g[0].set || levelName(g[0].lo))}</h2><span class="lvl-meta"><span>${n ? t : ''}</span><progress class="segs n${g.length}" max="${g.length}" value="${n}" aria-label="${t}"></progress></span></summary>
        ${g.map((c) => chapterBlock(c, open(c))).join('')}</details>`;
    }).join('');
  }
  function chapterBlock(c, open) { // the badge is worked out from the ticks each time, so undoing a lesson takes it back
    const n = c.lessons.filter((l) => isDone(l.id)).length, on = n === c.lessons.length, b = c.badge;
    const lv = c.lo === c.hi ? '' : `${esc(levelName(c.lo))} to ${c.hi}. `; // one level: the heading above says it
    return `<details class="chap"${open ? ' open' : ''}><summary>${b ? `<span class="bdg${on ? '' : ' off'}" role="img" aria-label="${on ? 'Badge earned' : 'Badge not yet earned'}: ${esc(b.name)}">${BMARK}</span>` : ''}<span class="ct"><b>${esc(c.title)}</b><span class="mute">${lv}${n ? `${n} of ${c.lessons.length} done` : ''}${b && on ? '. Badge earned' : ''}</span></span><progress class="segs n${c.lessons.length}" max="${c.lessons.length}" value="${n}" aria-label="${n} of ${c.lessons.length} lessons done"></progress></summary>
      ${b ? `<div class="bdg-row"><span class="bdg${on ? '' : ' off'}" aria-hidden="true">${BMARK}</span><p><b>${esc(b.name)}</b>${on ? `Earned. ${esc(b.line)}` : `Finish all ${c.lessons.length} lessons to earn it. ${esc(b.line)}`}</p></div>` : ''}
      ${c.intro ? `<p class="mute">${esc(c.intro)}</p>` : ''}
      <ul class="links">${c.lessons.map((l) => `<li><a href="#/lesson/${esc(l.id)}"><span>${isDone(l.id) ? '<span class="donemark">Done</span> ' : ''}${esc(l.title)}</span></a></li>`).join('')}</ul></details>`;
  }
  function hubWhere(nx) { // where the reader is, by chapter; empty when nothing in either chapter is done
    const cs = COURSE.chapters, i = nx ? cs.findIndex((c) => c.lessons.indexOf(nx) >= 0) : -1;
    if (i < 0) return '';
    const got = (c) => c.lessons.filter((l) => isDone(l.id)).length;
    const c = got(cs[i]) || !i ? cs[i] : cs[i - 1], n = got(c);
    return n ? `${esc(c.title)}, ${n === c.lessons.length ? `all ${n}` : `${n} of ${c.lessons.length}`} done.` : ''; // titles hold colons: a comma here
  }
  // The path (altair-15): six words, four steps each. Every step is a lesson of the course, read from the same ticks; nothing new is stored.
  const PATH = [
    ['Ready', ['st-mo-not-photograph', 'cam-before-leaving', 'cam-before-leaving-fe', 'lf-zone']],
    ['Light', ['st-tt-light-first', 'st-light-patch', 'lf-dial', 'ms-light']],
    ['Wait', ['st-stage', 'st-background', 'ms-moment', 'ms-hcb']],
    ['Listen', ['ll-sound-still', 'll-listen-far', 'll-sound-distance', 'll-ordinary-sentence']],
    ['Near', ['st-pe-phrases', 'll-see-breaths', 'st-gesture', 'lens:ethnographer']],
    ['Tell', ['st-evening-edit', 'ms-colour', 'st-sequence', 'make']],
  ];
  const PATH_PHONE = {'cam-before-leaving': 'ip-clean', 'cam-before-leaving-fe': 'ip-hold', 'lf-zone': 'ip-exposure', 'lf-dial': 'ip-focus'};
  let pathSkip = 0;
  function pathStep(id) {
    if (id === 'make') { let ok = false; try { ok = !!(localStorage.getItem('ps-ok') || localStorage.getItem('ps-edit')); } catch (e) { /* storage off: not made yet */ } return D.meta.journal ? { id, title: 'Make something from today', minutes: 0, href: '#/make', done: ok } : null; }
    if (id === 'lens:ethnographer') { // the ethnographer's lesson of the town chosen on Today
      const town = store.get('city', 'Marrakesh').toLowerCase(), ls = COURSE.order.filter((l) => l.raw.lens === 'ethnographer'), l = ls.find((x) => x.raw.place === town); // none for this town: the word has three steps
      return l ? { id: l.id, title: l.title, minutes: l.minutes, href: `#/lesson/${l.id}`, done: ls.some((x) => isDone(x.id)) } : null;
    }
    const alt = PATH_PHONE[id], l = COURSE.byId[hand() === 'phone' && alt ? alt : id];
    return l ? { id: l.id, title: l.title, minutes: l.minutes, href: `#/lesson/${l.id}`, done: isDone(l.id) || !!(alt && isDone(id)) } : null;
  }
  const pathWords = () => PATH.map(([word, ids]) => ({ word, steps: ids.map(pathStep).filter(Boolean) }));
  const pathLeft = () => pathWords().flatMap((w) => w.steps.filter((s) => !s.done).map((s) => ({ ...s, word: w })));
  // After a lesson of the path comes the next step not done. Any other lesson: null, and the course goes on as before.
  const pathNext = (id) => (pathWords().some((w) => w.steps.some((s) => s.id === id)) ? pathLeft().find((s) => s.id !== id) : null) || null;
  function pathWord(w) { // a word on its scale bar, one length for each step
    const n = w.steps.filter((x) => x.done).length;
    return `<span class="a-word" role="img" aria-label="${esc(w.word)}, ${n} of ${w.steps.length} steps done"><b aria-hidden="true">${esc(w.word)}</b><span class="a-scale" aria-hidden="true">${w.steps.map((x, k) => (k < n ? '<i data-done></i>' : '<i></i>')).join('')}</span></span>`;
  }
  const pathHref = (w) => `#/learn/w-${w.word.toLowerCase()}`;
  function renderPath() {
    const left = pathLeft(); if (!left.length) { renderHub(); return; }
    const s = left[pathSkip % left.length];
    view.innerHTML = `<h1>Learn</h1>
      <section class="next pw-next" aria-labelledby="next-t"><h2 id="next-t">${esc(s.title)}</h2>
        <a class="btn primary full" id="next-lesson" href="${esc(s.href)}">Start${s.minutes ? `, ${esc(s.minutes)} min` : ''}</a>
        ${left.length > 1 ? '<button type="button" class="full mt" id="path-other">Another</button>' : ''}</section>
      <ul class="pw-list">${pathWords().map((w) => `<li><a href="${pathHref(w)}"${w.word === s.word.word ? ' aria-current="step"' : ''}>${pathWord(w)}</a></li>`).join('')}</ul>
      <ul class="links"><li><a id="learn-all" href="#/learn/all"><span>Look something up${dueNote() ? `<br><small class="mute">${dueNote()}</small>` : ''}</span></a></li></ul>`;
    const b = $('#path-other'); if (b) b.addEventListener('click', () => { pathSkip += 1; renderPath(); $('#path-other').focus({ preventScroll: true }); });
  }
  function renderPathWord(p) {
    const w = pathWords().find((x) => x.word.toLowerCase() === p.slice(2)); if (!w) { renderPath(); return; }
    view.innerHTML = `${back('#/learn', 'Learn')}<h1>${esc(w.word)}</h1><p class="pw-one">${pathWord(w)}</p>
      <ul class="links">${w.steps.map((s) => `<li><a href="${esc(s.href)}"><span>${s.done ? '<span class="donemark">Done</span> ' : ''}${esc(s.title)}</span></a></li>`).join('')}</ul>`;
  }
  function renderHub() {
    const total = COURSE.order.length, done = COURSE.order.filter((l) => isDone(l.id)).length;
    const nx = nextLesson();
    const due = dueCards().length;
    const nextCard = nx
      ? `<section class="next" aria-labelledby="next-t"><h2 id="next-t">${esc(nx.title)}</h2>
          ${nx.minutes ? `<p class="mute">${esc(nx.minutes)} min</p>` : ''}
          ${lessonIdea(nx) ? `<p class="idea-sm">${esc(lessonIdea(nx))}</p>` : ''}
          <a class="btn primary full" id="next-lesson" href="#/lesson/${esc(nx.id)}">${done ? 'Continue' : 'Start'}</a></section>`
      : '<section class="next"><h2>All lessons done</h2><a class="btn primary full" href="#/learn/cards">Practise with cards</a></section>';
    learnShell('hub', `<ul class="links" id="hub-read">
        <li><a href="#/learn/cards"><span>Cards${due ? `<br><small class="mute">${due} due today</small>` : ''}</span></a></li>
        <li><a href="#/learn/find"><span>Find it on the camera</span></a></li>
        <li><a href="#/learn/quiz"><span>Quiz</span></a></li>
        <li><a href="#/learn/lessons"><span>All lessons</span></a></li>
        <li><a href="#/inspiration"><span>Inspiration</span></a></li>
        <li><a href="#/library"><span>My library</span></a></li>
      </ul>${scoreRow()}
      ${done || points() ? `<p class="mute" id="hub-progress" data-done="${done}">${hubWhere(nx)}${hubWhere(nx) ? ' ' : ''}<a href="#/roll">Your roll</a></p>` : ''}
      ${pathLeft().length ? '' : nextCard}
      ${storyRows()}
      ${lookPref() === 'v2' ? '' : levelGroups(nx)}`); // new look: the course stands once, in All lessons
  }
  // Your journey: one dated line for each thing done, from pocket-progress.js
  function deed(id) {
    const i = id.indexOf(':'), kind = id.slice(0, i), ref = id.slice(i + 1), M = D.missions;
    const m = (kind === 'ch' || kind === 'st') && M.missions.find((x) => String(x.n) === ref);
    if (m) return { kind: kind === 'ch' ? 'Mission' : 'Stretch goal', many: kind === 'ch' ? 'missions' : 'stretch goals', title: m.title, sub: m.place_name, href: `#/trip/ch-${m.n}` };
    if (kind === 'ls' && COURSE.byId[ref]) return { kind: 'Lesson', many: 'lessons', title: COURSE.byId[ref].title, sub: COURSE.byId[ref].chapterTitle || '', href: `#/lesson/${ref}` };
    if (kind === 'dr') { const d = M.eye_drills.find((x) => x.id === ref); if (d) return { kind: 'Eye drill', many: 'eye drills', title: d.title, sub: '', href: `#/trip/dr-${ref}` }; }
    if (kind === 'bingo' && M.bingo[ref]) return { kind: 'Bingo square', many: 'bingo squares', title: M.bingo[ref].text, sub: '', href: '#/trip' };
    if (kind === 'dv') return { kind: 'Got lost', many: 'walks with no destination', title: 'A walk with no destination', sub: '', href: '#/derive' };
    if (kind === 'qs') { const p = ref.split('/'), q = D.quests && D.quests.quests.find((x) => x.id === p[0]), s = q && q.stops.find((x) => x.id === p[1]); if (s) return { kind: 'Quest', many: 'quest stops', title: s.name, sub: q.title, href: `#/quests/${ref}` }; }
    if (kind === 'story') { const s = STORIES.find((x) => x.id === ref); if (s) return { kind: 'Story', many: 'stories', title: s.title, sub: '', href: `#/story/${ref}` }; }
    return null;
  }
  function journeyDays(none) { // newest day first; what is in the Journal has its own days there
    const host = $('#jy'), P = window.PocketProgress; if (!host) return;
    const all = hasRoll() ? window.PocketRoll.frames().then((a) => a.filter((x) => !/^pj:/.test(x.id)).reverse()) : P ? P.journey() : Promise.resolve([]);
    all.then((list) => {
      if (!host.isConnected) return;
      const days = [];
      list.forEach((x) => {
        const d = x.kind === 'iv' ? { kind: 'Invitation', many: 'invitations', title: x.title, sub: '', href: x.href } : deed(x.id); if (!d) return;
        const key = x.at ? dayKey(new Date(x.at)) : '';
        let g = days.find((y) => y.key === key); if (!g) days.push(g = { key, at: x.at, rows: [] });
        g.rows.push(d);
      });
      if (!days.length) { none(); return; }
      host.innerHTML = days.map((g) => {
        const n = {}; g.rows.forEach((d) => { (n[d.many] = n[d.many] || { one: d.kind.toLowerCase(), k: 0 }).k++; });
        return `<h2>${g.key ? esc(new Date(g.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })) : 'Earlier'}</h2><p class="mute">${Object.keys(n).map((k) => `${n[k].k} ${n[k].k === 1 ? n[k].one : k}`).join(', ')}</p>
          <ul class="links">${g.rows.map((d) => `<li><a href="${esc(d.href)}"><span>${esc(d.title)}<br><small class="mute">${esc(d.kind)}${d.sub ? `. ${esc(d.sub)}` : ''}</small></span></a></li>`).join('')}</ul>`;
      }).join('');
    }).catch(() => { if (host.isConnected) none(); });
  }
  function renderJourney() {
    if (hasRoll()) { renderRoll(0, back('#/journal', 'Journal')); return; }
    view.innerHTML = `${back('#/journal', 'Journal')}<h1>Your journey</h1>${scoreRow()}<div id="jy"></div>
      ${D.meta.journal ? '<ul class="links mt"><li><a href="#/journal"><span>Journal</span></a></li></ul>' : ''}`;
    journeyDays(() => { $('#jy').innerHTML = `<section class="card"><h2>Nothing yet</h2><p>Finish a lesson or a mission and it is written here, with its date.</p>${nextLesson() ? `<a class="btn primary full" href="#/lesson/${esc(nextLesson().id)}">Start with a lesson</a>` : ''}</section>`; });
  }
  function renderLessons() {
    const n = COURSE.order.filter((l) => isDone(l.id)).length;
    learnShell('lessons', `${n ? `<p class="mute">${n} of ${COURSE.order.length} done</p>` : ''}
      ${lookPref() === 'v2' ? levelGroups(nextLesson()) : COURSE.chapters.map((c) => `<h2>${esc(c.title)}</h2><ul class="links">${c.lessons.map((l) => `<li><a href="#/lesson/${esc(l.id)}"><span>${isDone(l.id) ? '<span class="donemark">Done</span> ' : ''}${esc(l.title)}</span></a></li>`).join('')}</ul>`).join('')}`);
  }
  // One thing to do outside that uses the lesson's idea (now/try.json). Nothing, when it does not suit the chosen place or season.
  function outside(id) {
    const city = store.get('city', 'Marrakesh'), n = hasNow() && window.PocketNow.next ? window.PocketNow.next(id, city) : null;
    const m = n && n.mission && D.missions.missions.find((x) => x.n === n.mission && x.city === city);
    const to = m ? { href: `#/trip/ch-${m.n}`, line: m.title } : n && n.href ? n : null;
    return to ? `<h2>Go and try it</h2><ul class="links" id="l-out"><li><a href="${esc(to.href)}"><span>${esc(to.line)}</span></a></li></ul>` : '';
  }
  // The lesson's action bar. Not done yet: "Skip" and "Done, next lesson" (marks it, then moves on). Done: "Done" (tap to undo) and "Next lesson".
  function lessonBar(l) {
    const i = COURSE.order.indexOf(l), next = pathNext(l.id) || (i >= 0 ? COURSE.order[i + 1] : null);
    const href = next ? esc(next.href || `#/lesson/${next.id}`) : '#/learn';
    return `<div class="actionbar" data-next="${esc(next ? next.title : '')}"><a class="btn full" id="l-skip" href="${href}">Skip</a><button type="button" class="full" id="l-done"></button><a class="btn primary full" id="l-next" href="${href}"></a></div>`;
  }
  function bindLessonBar(id) {
    const btn = $('#l-done'), go = $('#l-next'), skip = $('#l-skip'), title = $('.actionbar').dataset.next;
    const paint = () => {
      const on = isDone(id);
      btn.hidden = !on; skip.hidden = on;
      btn.setAttribute('aria-pressed', on); btn.textContent = 'Done'; btn.setAttribute('aria-label', 'Done. Tap to undo');
      skip.setAttribute('aria-label', title ? `Skip to the next lesson: ${title}` : 'Skip, back to the course');
      const to = title ? 'next lesson' : 'back to the course';
      go.textContent = on ? cap(to) : `Done, ${to}`;
      go.setAttribute('aria-label', `${on ? cap(to) : `Mark as done, ${to}`}${title ? `: ${title}` : ''}`);
    };
    const markDone = () => { if (!isDone(id)) { setTick('ls', id, true); paint(); pop('#l-done'); } };
    btn.addEventListener('click', () => { setTick('ls', id, false); paint(); go.focus({ preventScroll: true }); });
    go.addEventListener('click', () => { if (!isDone(id)) setTick('ls', id, true); }); // the link then opens the next lesson
    paint();
    return markDone;
  }
  function renderLesson(id) {
    const item = COURSE.byId[id];
    if (!item) { location.hash = '#/learn'; return; }
    if (!item.legacy) { renderNewLesson(item); return; }
    const l = item.raw;
    const act = l.do || (l.steps.length ? '' : l.try);
    const ask = l.ask ? l.ask.split(' Answers: ') : null;
    view.innerHTML = `${back('#/learn', 'Learn')}
      <h1>${esc(l.title)}</h1>
      <p class="meta">${esc(l.chapter)}. ${esc(levelName(l.level))}. Manual page ${esc(l.page)}</p>
      ${l.photos.length ? `<div class="${l.photos.length > 1 ? 'grid3' : ''}">${l.photos.map((p) => `<figure>${photo(p)}${l.photos.length > 1 && l.captions[p] ? `<figcaption>${esc(l.captions[p])}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      ${l.quick ? `<section class="card"><p>${esc(l.quick)}</p></section>` : ''}
      ${l.key ? `<p class="key">${esc(l.key)}</p>` : ''}
      ${libRow(l.id)}
      ${l.read.length ? `<ul class="plain">${l.read.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${l.body.map((b) => `<p>${esc(b)}</p>`).join('')}
      ${l.life ? strip(l.life, 'Settings') : ''}
      ${l.table.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Table, scrolls sideways"><table class="plain-t">${l.table.map((r, ri) => `<tr>${r.map((c) => ri === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}
      ${l.steps.length ? `<section class="card action"><h3>Do this</h3><ol class="steps">${l.steps.map((s) => `<li>${s.b ? badge(s.b, true) + ' ' : ''}${esc(s.text)}</li>`).join('')}</ol>${l.try ? `<p class="note">${esc(l.try)}</p>` : ''}</section>` : ''}
      ${act ? `<section class="card action"><h3>Do this</h3><p>${esc(act)}</p></section>` : ''}
      ${l.watch ? `<p><span class="lbl">Watch:</span> ${esc(l.watch)}</p>` : ''}
      ${ask ? `<details class="card"><summary class="lbl">Check yourself</summary><p>${esc(ask[0])}</p>${ask[1] ? `<p class="note">Answers: ${esc(ask[1])}</p>` : ''}</details>` : ''}
      <p class="note">More in the PDF manual, page ${esc(l.page)}: "${esc(l.title)}".</p>
      ${lessonBar(item)}`;
    bindLessonBar(l.id);
  }

  // new-format lessons (LESSON-FORMAT.md)
  const assets = {};
  const safePath = (p) => typeof p === 'string' && /^(widgets|img|camera|journal|stories|studio|derive|zine)\/[\w./-]+$/.test(p) && p.indexOf('..') < 0;
  function loadOnce(kind, url) {
    if (assets[url]) return assets[url];
    assets[url] = new Promise((res, rej) => {
      if (!safePath(url)) { rej(new Error('path')); return; }
      let el;
      if (kind === 'css') { el = document.createElement('link'); el.rel = 'stylesheet'; el.href = url; }
      else { el = document.createElement('script'); el.src = url; }
      el.onload = () => res();
      el.onerror = () => { delete assets[url]; rej(new Error(url)); };
      document.head.appendChild(el);
    });
    return assets[url];
  }
  let widget = null;
  function unmountDo() { if (widget) { try { if (widget.destroy) widget.destroy(); } catch (e) { /* gone */ } widget = null; } }
  const related = (l) => {
    const to = (l.see_also || []).map((id) => COURSE.byId[id]).filter(Boolean);
    return to.length ? `<h2>Related lessons</h2><ul class="links" id="l-related">${to.map((x) => `<li><a href="#/lesson/${esc(x.id)}"><span>${isDone(x.id) ? '<span class="donemark">Done</span> ' : ''}${esc(x.title)}</span></a></li>`).join('')}</ul>` : '';
  };
  // "In your library": the user's own files linked to this lesson. widgets/library keeps this list in localStorage; the files stay in IndexedDB.
  function libRow(id) {
    let by = {};
    try { by = (JSON.parse(localStorage.getItem('pocket-library-links')) || {}).by || {}; } catch (e) { /* none yet */ }
    const fs = Array.isArray(by[id]) ? by[id].filter((f) => Array.isArray(f) && /^[\w-]+$/.test(f[0] || '')) : [];
    return fs.length ? `<ul class="links" id="l-lib">${fs.map((f) => `<li><a href="#/library/f/${esc(f[0])}"><span>${esc(f[1])}<br><small class="mute">In your library. ${f[2] === 'video' ? 'Video' : f[2] === 'photo' ? 'Photo' : 'PDF'}</small></span></a></li>`).join('')}</ul>` : '';
  }
  const CALM = 'This practice could not start. The idea and the steps above still work: try it on your camera, then tap Done.';
  function renderNewLesson(item) {
    const l = item.raw, d = l.do || {};
    const town = l.place ? l.place[0].toUpperCase() + l.place.slice(1) : '';
    const meta = l.lens && l.where ? [item.chapterTitle, `${l.minutes} min`].concat(l.where.includes(town) ? [] : [town], [l.where]) : [item.chapterTitle, levelName(l.level)].concat(l.minutes ? [`${l.minutes} min`] : []).concat((l.places || []).length ? [l.places.join(', ')] : []);
    const ph = l.photo && D.photos.photos[l.photo];
    const heads = { widget: 'Try it', camera: 'Find it on the camera', quiz: 'Question', reveal: 'Think first', steps: 'Do this on your camera' };
    const shot = ph ? `<figure>${photo(l.photo)}${ph.author ? `<figcaption>Photo: ${esc(ph.author)}${ph.licence ? `, ${esc(ph.licence)}` : ''}</figcaption>` : ''}</figure>` : '', toolFirst = lookPref() === 'v2' && d.type === 'widget', modelFirst = toolFirst && { 'ip-which': 'Which iPhone?', 'ip-lenses': 'What does each lens see?', 'cam-six': 'Six presses', 'lf-zone': 'What is sharp?', 'st-pe-phrases': 'What will you say?' }[l.id];
    const lead = `<p class="idea">${l.letter ? badge(l.letter) : ''}<span>${esc(l.idea)}</span></p>
      ${storyList().filter((x) => x.lessons.indexOf(l.id) >= 0).map((x) => `<a class="btn full" id="l-story" href="#/story/${x.id}">See it move: ${esc(x.title)}</a>`).join('')}`;
    view.innerHTML = `${back('#/learn', 'Learn')}
      <h1${modelFirst ? ' class="sr"' : ''}>${esc(l.title)}</h1>
      ${lookPref() === 'v2' ? '' : `<p class="meta">${esc(meta.join('. '))}</p>`}
      ${modelFirst ? '' : lead}
      ${libRow(l.id)}
      ${figureOf(l) ? `<figure id="l-fig"><img class="ph" src="${esc(figureOf(l).src)}" alt="${esc(figureOf(l).alt)}" loading="lazy" decoding="async"></figure>` : ''}
      ${toolFirst ? '' : shot}
      ${l.life && !(l.lens && window.PocketHello && window.PocketHello.hand && window.PocketHello.hand() === 'phone') ? `<p class="lbl">Set your camera</p>${strip(l.life, 'Settings for this lesson')}` : ''}
      <section class="card action" id="l-do"><h2>${esc(l.lens ? 'Do this' : modelFirst || d.head || heads[d.type] || 'Do this')}</h2><div id="l-do-body"></div></section>
      ${modelFirst ? lead : ''}
      ${l.care ? `<p class="stretch care"><span class="lbl">Take care:</span> ${esc(l.care)}</p>` : ''}
      <p class="pass"><span class="lbl">You should see:</span> ${esc(seenIn(l))}</p>
      <p class="stretch"><span class="lbl">If it goes wrong:</span> ${esc(l.mistake)}</p>
      ${toolFirst ? shot : ''}
      ${l.lens && l.art ? `<p class="lens-art"><span class="lbl">On the wall:</span> ${esc(l.art)}</p>` : ''}
      ${l.lens && l.rule ? `<p class="lens-rule"><span class="lbl">Break a rule:</span> ${esc(l.rule.was)} ${esc(l.rule.now)}</p>` : ''}
      ${outside(l.id)}
      <details class="more"><summary>More detail</summary>
        ${(l.body || []).map((b) => `<p>${esc(b)}</p>`).join('')}
        ${(l.check || []).length ? `<h2>Check yourself</h2>${l.check.map((c) => `<details class="qa"><summary>${esc(c.q)}</summary><p>${esc(c.a)}</p></details>`).join('')}` : ''}
        ${related(l)}
        ${l.manual_page ? `<p class="note">Manual page ${esc(l.manual_page)}</p>` : ''}
      </details>
      ${lookPref() === 'v2' ? `<p class="meta">${esc(meta.join('. '))}</p>` : ''}${lessonBar(item)}`;
    const fig = $('#l-fig img');
    if (fig) fig.addEventListener('error', () => { const f = $('#l-fig'); if (f) f.remove(); });
    const markDone = bindLessonBar(l.id);
    const host = $('#l-do-body');
    const calm = () => { if (host.isConnected) { host.innerHTML = `<p class="mute">${CALM}</p>`; } };
    if (d.type === 'quiz') doQuiz(host, d, markDone);
    else if (d.type === 'reveal') doReveal(host, d, markDone);
    else if (d.type === 'steps') doSteps(host, d, markDone);
    else if (d.type === 'camera') doCamera(host, d, markDone, calm);
    else if (d.type === 'widget') doWidget(host, d, markDone, CALM);
    else calm();
  }
  function doQuiz(host, d, markDone) {
    const ch = d.choices || [];
    host.innerHTML = `<p class="lead" id="qq">${esc(d.q)}</p><div class="opts" role="group" aria-labelledby="qq">${ch.map((c, i) => `<button type="button" data-i="${i}">${esc(c)}</button>`).join('')}</div><div id="q-fb" role="status" aria-live="polite"></div>`;
    const fb = $('#q-fb', host);
    $$('.opts button', host).forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i), right = i === d.answer;
      b.classList.add(right ? 'right' : 'wrong');
      if (!right) { b.classList.add('nudge'); b.addEventListener('animationend', () => b.classList.remove('nudge'), { once: true }); }
      b.setAttribute('aria-disabled', 'true');
      fb.innerHTML = `<p class="${right ? 'fbok' : 'fbno'}"><b>${right ? 'Right.' : 'Not this one. Try another.'}</b>${d.why ? ` ${esc(d.why)}` : ''}</p>`;
      if (right) { $$('.opts button', host).forEach((x) => { x.disabled = true; }); markDone(); }
    }));
  }
  function doReveal(host, d, markDone) {
    host.innerHTML = `<p class="lead">${esc(d.prompt || '')}</p><button type="button" class="primary full" id="rv-show" aria-expanded="false">Show the answer</button><div id="rv-a" hidden><p class="key">${esc(d.answer)}</p></div>`;
    $('#rv-show', host).addEventListener('click', (e) => { $('#rv-a', host).hidden = false; e.currentTarget.hidden = true; markDone(); });
  }
  function doSteps(host, d, markDone) {
    const st = d.steps || [];
    host.innerHTML = `<ol class="stepl">${st.map((s, i) => `<li><button type="button" class="stepbtn" data-s="${i}" aria-pressed="false"><span class="box" aria-hidden="true"></span>${s.b ? badge(s.b, true) : ''}<span>${esc(s.text)}</span></button></li>`).join('')}</ol>`;
    $$('.stepbtn', host).forEach((b) => b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      if ($$('.stepbtn', host).every((x) => x.getAttribute('aria-pressed') === 'true')) markDone();
    }));
  }
  function doCamera(host, d, markDone, calm) {
    if (!D.meta.camera) { calm(); return; }
    host.innerHTML = `${d.prompt ? `<p class="lead">${esc(d.prompt)}</p>` : ''}<div id="cam-host" class="camhost"><p class="mute">Loading the camera…</p></div>`;
    const ch = $('#cam-host', host);
    loadCamera().then(() => {
      if (!ch.isConnected) return;
      ch.innerHTML = '';
      cam = window.PocketCamera.mount(ch, { mode: d.mode || 'explore', switcher: false, onAnswer: (a) => { if (a && a.correct) markDone(); } });
    }).catch(() => { if (ch.isConnected) ch.innerHTML = `<p class="mute">${CALM}</p>`; });
  }
  function doWidget(host, d, markDone, sorry) {
    host.innerHTML = '<div id="w-host" class="whost"><p class="mute">Loading…</p></div>';
    const wh = $('#w-host', host);
    Promise.all([d.css ? loadOnce('css', d.css).catch(() => null) : null, loadOnce('js', d.script)]).then(() => {
      if (!wh.isConnected) return;
      const w = window.PocketWidgets && window.PocketWidgets[d.widget];
      if (!w || !w.mount) throw new Error('widget');
      wh.innerHTML = '';
      widget = w.mount(wh, Object.assign({}, d.options || {}, { onDone: (r) => { if (!r || r.correct !== false) markDone(); } })) || null;
    }).catch(() => { unmountDo(); if (wh.isConnected) wh.innerHTML = `<p class="mute">${esc(sorry)}</p>`; });
  }

  // recipes (only when learn-index names a file)
  function recipeSets(R) {
    const byId = {};
    (Array.isArray(R.recipes) ? R.recipes : []).forEach((r) => { byId[r.id] = r; });
    return (R.sets || []).map((s) => ({
      id: s.id || '',
      name: s.title || s.name || '', note: s.theme || s.note || '', on: !!s.on_camera, badge: s.badge || (s.on_camera ? 'On your camera' : ''),
      items: (s.recipes || (s.slots || []).map((x) => Object.assign({ slot: x.slot, role: x.role }, byId[x.recipe] || {}))).filter((r) => r && (r.name || r.title)),
    }));
  }
  function recipeCard(r, on) {
    const vals = (r.values || []).map((v) => `<tr><td class="k">${esc(v[0])}</td><td><b>${esc(v[1])}</b>${v[2] === true ? ' <span class="mute">(tweaked)</span>' : ''}</td></tr>`).join('');
    const when = r.when || r.role || r.why || '';
    const dial = r.dial_start || r.dial || '';
    const src = r.source_url || r.source || '';
    return `<details class="rc"><summary><span class="ct"><b>${r.slot ? esc(r.slot) + ' ' : ''}${esc(r.name || r.title)}</b>${when ? `<span class="mute">${esc(when)}</span>` : ''}</span></summary>
      ${r.sample && on ? `<img class="ph rcimg" src="${esc(r.sample)}" alt="" loading="lazy" width="400" height="600">` : ''}
      ${r.why && r.why !== when ? `<p>${esc(r.why)}</p>` : ''}
      ${vals ? `<table><tbody>${vals}</tbody></table>` : ''}
      ${dial ? `<p class="note mt">Recipe author's start for the exposure dial: ${esc(dial)}. Yours is in Pick.</p>` : ''}
      ${r.author ? `<p class="note">By ${esc(r.author)}</p>` : ''}
      ${/^https:\/\//.test(src) ? `<p class="note">Source: <a href="${esc(src)}" rel="noreferrer noopener" target="_blank">${esc(src.replace(/^https:\/\/(www\.)?/, '').split('/')[0])}</a></p>` : ''}
    </details>`;
  }
  // The recipes widget (cards with a sample photo, how to load, compare, Fast entry); the plain list only if it cannot start.
  // #/recipes/fast, /compare, /send and /practice go to that section, #/recipes/set-2 opens that set.
  function renderRecipes(at) {
    const R = D.learn && D.learn.recipes;
    if (!R) { location.hash = '#/looks'; return; }
    view.innerHTML = `${back('#/looks', 'Looks')}<h1>Recipes</h1><div id="rc-host"><p class="mute">Loading the recipes…</p></div>`;
    const host = $('#rc-host');
    Promise.all([loadOnce('css', 'widgets/recipes/recipes.css'), loadOnce('js', 'widgets/recipes/recipes.js')]).then(() => {
      if (!host.isConnected) return;
      const w = window.PocketWidgets && window.PocketWidgets.recipes;
      if (!w || !w.mount) throw new Error('recipes');
      host.innerHTML = '';
      const o = {};  // it reads data/recipes.json itself (its inline data option fails before it is built)
      if (/^(fast|compare|send|practice)$/.test(at || '')) o.section = at; else if (/^set-\d$/.test(at || '')) o.set = at;
      widget = w.mount(host, o) || null;
    }).catch(() => { if (host.isConnected) recipeList(host, R); });
  }
  function recipeList(host, R) {
    const sets = recipeSets(R);
    host.innerHTML = `
      ${R.about ? `<p class="mute">${esc(R.about)}</p>` : R.note ? `<p class="mute">${esc(R.note)}</p>` : ''}
      ${sets.map((s) => `<h2>${esc(s.name)}</h2>
        <p class="${s.on ? 'tag main' : 'tag'}">${s.on ? esc(s.badge || 'On your camera') : 'Not on your camera'}</p>
        ${s.note ? `<p class="mute">${esc(s.note)}</p>` : ''}
        ${s.items.map((r) => recipeCard(r, s.on)).join('')}`).join('')}`;
  }

  // ------------------------------------------------------------ More: map, fix, pocket, travel, about
  // The Index names every feature, in five groups: help, outside, the camera, looking and learning, what you kept, the app itself
  const INDEX = [
    [['#/emergency', 'Emergency numbers']],
    [['#/map', 'Map', () => D.meta.map], ['#/places', 'Places'], ['#/trip', 'Trip missions'], ['#/quests', 'Quests', () => D.quests], ['#/derive', 'Get lost'], ['#/line', 'The line']],
    [['#/pocket', 'Pocket card'], ['#/fix', 'Fix it'], ['#/looks', 'The seven looks'], ['#/recipes', 'Recipes']],
    [['#/learn/street', 'Street stories'], ['#/inspiration', 'Inspiration'], ['#/library', 'My library']],
    [['#/roll', 'Your roll'], ['#/make', 'Make something', () => D.meta.journal], ['#/zine', 'Make a zine', () => D.meta.journal]],
    [['#/travel', 'Flight and battery'], ['#/about', 'About, sources and photo credits'], ['#/hello', 'Start again: place and camera']],
  ];
  // The same four numbers, words and sources as the map's search (map/pocket-find.js); test_numbers.mjs compares them
  const CALLS = [['Ambulance and fire', '150'], ['Police, in towns', '190'], ['Royal Gendarmerie, outside towns', '177'], ['Police or gendarmerie, from a mobile', '112']];
  function renderEmergency() {
    view.innerHTML = `${back('#/more', 'Index')}<h1>Emergency numbers in Morocco</h1>
      <ul class="links em">${CALLS.map((c) => `<li><a href="tel:${c[1]}"><span>${c[0]}</span><b>${c[1]}</b></a></li>`).join('')}</ul>
      <p>If one does not answer, call 112.</p>
      ${D.meta.map ? '<ul class="links"><li><a href="#/map"><span>Map<br><small class="mute">Search hospital or police</small></span></a></li></ul>' : ''}
      <p class="note">150, 190 and 177 are from GOV.UK, 112 from Morocco\u2019s health ministry, checked 22 December 2026.</p>`;
  }
  function renderMore() {
    view.innerHTML = `<div class="top"><h1>Index</h1><span class="pill" id="offline">Checking offline</span></div>
      <div class="seg" role="group" aria-label="Look">${[['v1', 'Old look'], ['v2', 'New look']].map(([k, l]) => `<button type="button" data-setlook="${k}" aria-pressed="${lookPref() === k}">${l}</button>`).join('')}</div>
      ${finder()}${INDEX.map((g) => `<ul class="links ix">${g.filter((r) => !r[2] || r[2]()).map((r) => `<li><a href="${r[0]}">${r[1]}</a></li>`).join('')}</ul>`).join('')}
      <h2>Display</h2>
      <div class="seg" role="group" aria-label="Display">${(lookPref() === 'v2' ? [['sun', 'By the sun'], ['day', 'Day'], ['night', 'Night']].concat(groundPref() === 'auto' ? [['auto', 'Auto']] : []) : [['night', 'Night'], ['day', 'Day'], ['auto', 'Auto']]).map(([k, l]) => `<button type="button" data-ground="${k}" aria-pressed="${groundPref() === k}">${l}</button>`).join('')}</div>
      ${lookPref() === 'v2' ? '' : '<p class="note">Night for souks and evenings. Day for hard sun and snow. Auto follows the iPhone.</p>'}
      <p class="note">The PDF manual is the master copy. This app is a pocket companion.</p>`;
    bindFinder(); checkOffline();
    $$('[data-setlook]').forEach((b) => b.addEventListener('click', () => { window.PocketTheme.setLook(b.dataset.setlook); renderMore(); const now = $(`[data-setlook="${b.dataset.setlook}"]`); if (now) now.focus({ preventScroll: true }); }));
    $$('[data-ground]').forEach((b) => b.addEventListener('click', () => {
      const go = () => { if (window.PocketTheme) window.PocketTheme.set(b.dataset.ground); renderMore(); };
      const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !still) { try { const vt = document.startViewTransition(go); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((x) => x.catch(() => {})); return; } catch (e) { /* fall through */ } }
      go();
    }));
  }
  function lookPref() { return document.documentElement.getAttribute('data-look') === 'v2' ? 'v2' : 'v1'; }
  const PLATES = { 'st-stage': { src: 'look/plates/stage.svg', alt: 'A doorway in a plain wall. In front of it a place on the ground is marked, and empty.' }, 'st-background': { src: 'look/plates/background.svg', alt: 'From above. In the first place the camera, the head and a pole at the wall stand in one line. One step to the side, the line behind the head meets plain wall.' }, 'st-contrast': { src: 'look/plates/contrast.svg', alt: 'A big dark door, and one small orange on its step.' } };
  const SEEN = [['After Convert, a third appears and the first two stay as they were. Converting with DR400 brings the clouds back.', 'Choose a look: a third appears and the first two stay as they were.'], ['A green square for each press', 'A solid dot for each press'], ['A red one shows the row to fix', 'A struck one shows the row to fix'], ['shows the blue bar', 'shows in solid ink'], ['The blue bar, what is sharp,', 'The solid part, what is sharp,'],
    ['The person at 1.5 m is sharp and the one at 3 m turns soft.', 'A door at 2 m is sharp and the one at 3 m turns soft.'],
    ['Only the person at 3 m is sharp.', 'Only the door at 3 m is sharp.'],
    ['the person in the arch can be seen', 'the jar in the arch can be seen']];
  function seenIn(l) { return lookPref() === 'v2' ? SEEN.reduce((t, [a, b]) => t.replace(a, b), l.success) : l.success; }
  function figureOf(l) { // the new look draws no people: a plate without a figure, or the lesson's photograph alone
    const own = l.figure && safePath(l.figure) ? { src: l.figure, alt: l.figure_alt || '' } : null;
    return lookPref() === 'v2' && own && l.figure.indexOf('/con-comp-') > 0 ? PLATES[l.id] || null : own;
  }
  function lookName(n) { return lookPref() === 'v2' ? n.toLowerCase().replace(/(^|[\s-])[a-z]/g, (m) => m.toUpperCase()).replace('Tmax', 'T-Max') : n; }
  function groundPref() { return window.PocketTheme ? window.PocketTheme.get() : 'night'; }
  function shutterLine() { const l = D.settings.also_stored.find((x) => /SHUTTER TYPE/.test(x)) || ''; const m = l.match(/(SHOOTING SETTING): (SHUTTER TYPE [A-Z +]+?);/); return m ? `${m[1]} > SHUTTER TYPE. Stored in every look: ${m[2].replace('SHUTTER TYPE ', '')}` : 'SHOOTING SETTING > SHUTTER TYPE'; }
  function renderFix() {
    view.innerHTML = `${back('#/camera', 'Camera')}<h1>Fix it</h1>
      <section class="card"><p class="key">${esc(D.fixes.key)}</p></section>
      ${D.fixes.rows.map((t, i) => `<section class="card fix" data-at="fix-${i}"><h2>${esc(t.see)}</h2><p>${esc(t.do)}</p>${/SHUTTER TYPE/.test(t.do) ? `<p class="note">Menu: ${esc(shutterLine())}.</p>` : ''}</section>`).join('')}
      <h2>Buttons do not do what they should?</h2><p>${esc(D.settings.button_test)}</p>`;
  }
  function renderPocket() {
    const s = D.settings, ft = s.focus.table, strip_txt = (x) => x.replace(/\s*\([^)]*\.txt\)/g, '');
    const part = (name, inner) => (lookPref() === 'v2' ? fold(name, inner) : `<h2>${name}</h2>${inner}`);
    view.innerHTML = `${back('#/more', 'Index')}<h1>Pocket card</h1>
      ${lookPref() === 'v2' ? '' : '<h2>Starting points</h2>'}${startsTable()}
      ${D.starts.pocket_notes.map((n) => `<p>${esc(n)}</p>`).join('')}
      ${part('The five controls', `<ul class="alist">${s.alife.rows.map((r) => `<li>${badge(r.letter)}<div><b>${esc(r.thing)}</b><br>${esc(r.control)}<br><span class="note">${esc(r.values)}</span></div></li>`).join('')}</ul>
      <p class="note">${esc(s.alife.leave_alone)} ${esc(s.alife.before_leaving)}</p>`)}
      ${part('ISO modes', `<table><thead><tr><th>Mode</th><th>Use</th><th>Slowest shutter it aims for</th></tr></thead><tbody>${s.iso.map((r) => `<tr><td><b>${esc(r.mode)}</b></td><td>${esc(r.use)}</td><td>${esc(r.slowest)}</td></tr>`).join('')}</tbody></table>
      <p class="note mt">ISO ${esc(s.iso[0].default)} to ${esc(s.iso[0].max)} in all three. ${esc(strip_txt(s.iso_notes.join(' ')))}</p>`)}
      ${part('Sharp zone', `<p class="note">${esc(s.focus.title)}. Swipe the table sideways for more columns.</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Table, scrolls sideways"><table><thead><tr>${Object.keys(ft[0]).map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${ft.map((r) => `<tr>${Object.values(r).map((v, i) => i ? `<td>${esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${s.focus.notes.map((n) => `<p class="note">${esc(strip_txt(n))}</p>`).join('')}`)}`;
  }
  function renderTravel() {
    const tr = D.settings.travel;
    const fw = tr.camera[2] || '';
    if (lookPref() === 'v2') {
      const lines = (a) => `<ul class="plain">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      view.innerHTML = `${back('#/more', 'Index')}<h1>Flight and battery</h1>
      <table><tbody>${[['Plane', 'AIRPLANE MODE ON before boarding.'], ['Battery', '450 photos with the optical finder, 320 with the screen, 310 with the electronic finder. Fewer in the cold.'],
        ['Charge', 'Camera off, about 5 hours, certified adapter of 7.5 W or more.'], ['Save it', 'Bluetooth off when you do not need location. No hand warmer against a battery.'],
        ['Firmware', 'Do not update before or during the trip. It cannot be undone.']].map(([k, v]) => `<tr><td class="k">${k}</td><td>${v}</td></tr>`).join('')}</tbody></table>
      ${fold('More detail', lines([...tr.care, tr.camera[1]].filter(Boolean)))}`;
      return;
    }
    view.innerHTML = `${back('#/more', 'Index')}<h1>Flight and battery</h1>
      <ul class="plain">${tr.care.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h2>Firmware</h2><ul class="plain">${fw ? `<li><b>${esc(cap(fw))}</b></li>` : ''}<li>${esc(tr.camera[1] || '')}</li></ul>`;
  }
  const fold = (name, inner) => `<details class="chap"><summary><span>${name}</span></summary>${inner}</details>`;
  function renderAbout() {
    const ph = Object.values(D.photos.photos).filter((p) => !p.sample);
    view.innerHTML = `${back('#/more', 'Index')}<h1>About Altair</h1>
      <p class="lead">A field kit for reading a city. Learn to look, walk, make something from it.</p>
      <p>A star. Its name comes from the Arabic for "the flying eagle", and sailors find their way by it. In late December it stands in the west, half an hour after sunset.</p>
      <section class="card"><p class="key">The PDFs are the master.</p><p>If the app and the X100VI street manual differ, follow the PDF.</p></section>
      <h2>Offline on iPhone</h2>
      <ol class="plain"><li>Open this page in Safari while online.</li><li>Share, then Add to Home Screen.</li><li>Open it once from the Home Screen icon while still online. The Index shows "Ready offline" when every file is saved.</li></ol>
      <p class="note">Ticks, notes and card boxes stay on this phone. Nothing is sent anywhere. The Home Screen icon and Safari keep separate copies, so use one of them.</p>
      <p class="pass"><b>Never remove the icon from the Home Screen.</b> The iPhone deletes your Journal with it. Export first.</p>
      ${fold('Where the facts come from', `<ul class="plain">${D.meta.sources.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p class="note">${esc(D.meta.disclaimer)}</p>`)}
      <details class="chap"><summary><span>Photo credits</span></summary>
      <ul class="plain credits">${ph.map((p) => `<li><b>${esc(p.title)}</b> by ${esc(p.author)}. <a href="${esc(p.licence_url)}" rel="noopener noreferrer" target="_blank">${esc(p.licence)}</a>. <a href="${esc(p.source)}" rel="noopener noreferrer" target="_blank">Source</a>. ${esc(p.changes)}.</li>`).join('')}
        ${'<li><b>Mesita Mulaje el Jazida a okoli, Marrakes, 2025 (13)</b> by Draceane. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. In the story "Read a street photo": resized, and redrawn as lines, as a light map, and with the person cut out. The version with the person left out is also in the two iPhone lessons about lenses, with the frames of the lenses drawn on it. Those pictures have the same licence.</li>' + (storyList().length ? '<li>In the street stories, <b>Along the line</b> by d26b73 (CC BY 2.0) is also shown without the person, <b>Casa sul Canale Maggiore</b> by Carlo Pelagalli (CC BY-SA 3.0) also without the person and in two tones, and <b>Drehort für viele Filme und Serien, 06</b> by Holger Uwe Schmitt (CC BY-SA 4.0) also split into its colours. Pictures made from the last two have the same licence as the photo. <b>Tizi n Toubkal(1)</b> by Toubkal4167 (CC BY-SA 4.0) is also shown brighter and cropped, <b>A04 - Marrakech, bazaar</b> by Misa.stefanovic.07 (CC BY-SA 4.0) also with its distances cut apart and with a soft background, and the photo by Draceane also without the person. All of these keep the licence of their photo.</li><li><b>Safdarjung Tomb - Silhoutte</b> by Sharmeishtha. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:Safdarjung_Tomb_-_Silhoutte.jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "The dark doorway": resized, also brighter and without the person. Those pictures have the same licence.</li><li><b>A Moroccan traditional market called Souk</b> by مصطفى ملو. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:%22A_Moroccan_traditional_market_called_%22Souk.jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "Ask first": resized, and cropped so that the seller cannot be recognised. Same licence.</li><li><b>Food Court Jamaa el Fna (17615333556)</b> by Benh LIEU SONG. <a href="https://creativecommons.org/licenses/by-sa/2.0" rel="noopener noreferrer" target="_blank">CC BY-SA 2.0</a>. <a href="https://commons.wikimedia.org/wiki/File:Food_Court_Jamaa_el_Fna_(17615333556).jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "Find the lamp first": resized, also cropped and reduced to its lit parts. Those pictures have the same licence.</li><li><b>A man walking at night - London, England - Black and white street photography (30945945326)</b> by Giuseppe Milo. <a href="https://creativecommons.org/licenses/by/2.0" rel="noopener noreferrer" target="_blank">CC BY 2.0</a>. <a href="https://commons.wikimedia.org/wiki/File:A_man_walking_at_night_-_London,_England_-_Black_and_white_street_photography_(30945945326).jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "Find the lamp first": resized.</li><li><b>"Drehort für viele Filme und Serien". 10</b> by Holger Uwe Schmitt. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:%22Drehort_f%C3%BCr_viele_Filme_und_Serien%22._10.jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "Nine frames, one keeper": resized and cropped. Same licence.</li><li><b>A street in essaouira</b> by AbdelaliAITHMID. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:A_street_in_essaouira.jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "A day in order": resized. Same licence.</li><li><b>Artistic blacksmithing Essaouira (ancienne Mogador) 7</b> by Mounir Neddi. <a href="https://creativecommons.org/publicdomain/zero/1.0" rel="noopener noreferrer" target="_blank">CC0</a>. <a href="https://commons.wikimedia.org/wiki/File:Artistic_blacksmithing_Essaouira_(ancienne_Mogador)_7.jpg" rel="noopener noreferrer" target="_blank">Source</a>. In the story "A day in order": resized.</li><li><b>"Ein Schmelztiegel der Kulturen" 09, 11, 14, 17</b> by Holger Uwe Schmitt. <a href="https://creativecommons.org/licenses/by-sa/4.0" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:%22Ein_Schmelztiegel_der_Kulturen%22._09.jpg" rel="noopener noreferrer" target="_blank">Source 09</a>, <a href="https://commons.wikimedia.org/wiki/File:%22Ein_Schmelztiegel_der_Kulturen%22._11.jpg" rel="noopener noreferrer" target="_blank">Source 11</a>, <a href="https://commons.wikimedia.org/wiki/File:%22Ein_Schmelztiegel_der_Kulturen%22._14.jpg" rel="noopener noreferrer" target="_blank">Source 14</a>, <a href="https://commons.wikimedia.org/wiki/File:%22Ein_Schmelztiegel_der_Kulturen%22._17.jpg" rel="noopener noreferrer" target="_blank">Source 17</a>. In the story "A day in order": resized, 11 and 14 also cropped. Same licence.</li>' : '')}
        <li>${esc(D.looks.sample_credit)}</li></ul></details>
      <details class="chap"><summary><span>Maps, letters and code</span></summary>
      ${D.meta.map_credits ? `<h3>Map</h3><p class="note">${esc(D.meta.map_credits)}</p>` : ''}
      <h3>My library</h3><p class="note">PDFs are drawn by <a href="https://mozilla.github.io/pdf.js/" rel="noopener noreferrer" target="_blank">pdf.js</a> (Mozilla, Apache-2.0).</p>
      <h3>Place names</h3><p class="note">© OpenStreetMap contributors, Open Database Licence 1.0.</p>
      <h3>Tifinagh letters</h3><p class="note">The Amazigh letters in the phrases use Noto Sans Tifinagh, under the SIL Open Font Licence 1.1. The licence text is in widgets/phrases/fonts/OFL.txt.</p>
      <div id="look-type"><h3>New look letters</h3><p class="note">Altair Text and Altair Narrow are made from Brygada 1918 and Science Gothic, under the SIL Open Font Licence 1.1. The licence texts are in fonts/OFL-brygada1918.txt and fonts/OFL-ScienceGothic.txt.</p></div>
      <h3>Light times</h3><p class="note">Sunrise, golden light and sunset are calculated on your phone, not taken from the manual. The method follows SunCalc (BSD-2-Clause, Volodymyr Agafonkin); the licence text is in LICENSE-suncalc.txt.</p></details>
      <p class="note">Build ${esc(D.meta.build || '')}.</p>`;
  }
  let mapLoading = null;
  function loadMap() {
    if (window.PocketMap) return Promise.resolve();
    if (mapLoading) return mapLoading;
    mapLoading = new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'map/pocket-map.css'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = 'map/pocket-map.js'; js.onload = () => res(); js.onerror = () => { mapLoading = null; rej(new Error('map')); };
      document.head.appendChild(js);
    });
    return mapLoading;
  }
  function renderMap(arg) {
    view.innerHTML = `${back('#/walk', 'Walk')}<h1>Map</h1><div id="map-host" class="maphost"><p class="mute">Loading the map…</p></div>`;
    const host = $('#map-host');
    loadMap().then(() => {
      if (!document.body.contains(host)) return;
      host.innerHTML = '';
      const t = ticks();
      const opts = {
        missions: D.missions.missions,
        isDone: (m) => !!t.ch[m.n],
        onMission: (m) => { location.hash = '#/trip/ch-' + m.n; },
      };
      const town = CITIES.find((c) => c.toLowerCase() === arg) || store.get('city', 'Marrakesh');
      if (arg && /^\d+$/.test(arg)) opts.focus = { mission: Number(arg) };
      else opts.place = CITIES.includes(town) ? town.toLowerCase() : 'all';
      window.PocketMap.mount(host, opts);
    }).catch(() => { host.innerHTML = '<p>The map could not start. Everything else works without it.</p>'; });
  }

  // Places (widgets/places): #/places, #/places/culture, /claims, /field, #/places/<card id>
  const placesReady = () => Promise.all([loadOnce('css', 'widgets/places/places.css'), loadOnce('js', 'widgets/places/places.js')]);
  let placesTown = ''; // the town whose list was open last; a card leads back to its own town
  function renderPlaces(at) {
    const mine = trail[here], speak = moved; // not on the first screen of a visit, as in doRoute
    if (!returning && !(trail[here - 1] && kindOf(trail[here - 1].hash) === 'places')) placesTown = ''; // a new visit starts in the town chosen on Today
    const tab = /^(culture|claims|field)$/.test(at || '') ? at : '';
    view.innerHTML = `${at && !tab ? '' : back('#/more', 'Index') + '<h1>Places</h1>'}<div id="pl-host"><p class="mute">Opening the places\u2026</p></div>`;
    const host = $('#pl-host');
    placesReady().then(() => {
      if (!host.isConnected) return;
      host.innerHTML = '';
      const o = { city: placesTown || String(store.get('city', 'Essaouira')).toLowerCase(), go: (id, town) => { placesTown = town || ''; location.hash = '#/places' + (id ? '/' + id : ''); },
        onReady: () => { const h = $('#pl-host h1'); if (h && mine) { mine.name = h.textContent; document.title = h.textContent + ' | Altair'; if (speak && document.activeElement === document.body) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } } }; // a card's title comes with its data
      if (tab) o.view = tab; else if (at) { o.card = at; o.h1 = true; }
      widget = window.PocketWidgets.places.mount(host, o) || null;
    }).catch(() => { if (host.isConnected) host.innerHTML = '<p class="mute">The places could not start. Everything else works without them.</p>'; });
  }

  // Quests (widgets/quests): #/quests, #/quests/<quest>, #/quests/<quest>/<stop>
  function renderQuests(id, at) {
    const q = D.quests && id ? D.quests.quests.find((x) => x.id === id) : null, s = q && at ? q.stops.find((x) => x.id === at) : null;
    if ((id && !q) || (at && !s)) { location.replace(q ? '#/quests/' + q.id : '#/quests'); return; }
    // one step up, from a stop to its quest: back() skips every screen of the same kind. Opened from the roll or the map, back leads there
    const was = here > 0 ? trail[here - 1] : null, inside = !was || /^#\/quests/.test(was.hash);
    const up = (href, name) => (inside ? `<a class="back" href="${esc(href)}"${was && was.hash === href ? ' data-go="-1"' : ''}>${esc(name)}</a>` : back(href, name));
    view.innerHTML = `${s ? up('#/quests/' + q.id, q.title) : q ? up('#/quests', 'Quests') : was && inside ? '<a class="back" href="#/more">Index</a>' : back('#/more', 'Index')}<h1>${esc(s ? s.line : q ? q.title : 'Quests')}</h1><div id="qs-host"></div>`;
    const host = $('#qs-host');
    if (s && s.keep === 'photo') loadJournal(); // Photo opens the camera straight from the tap
    loadOnce('js', 'widgets/quests/quests.js').then(() => {
      if (!host.isConnected) return;
      window.PocketQuests.use(D.quests);
      widget = window.PocketWidgets.quests.mount(host, { quest: id, stop: at, city: store.get('city', 'Marrakesh'), tick: (ref, on) => setTick('qs', ref, on), strip, journal: !!D.meta.journal, phone: hand() === 'phone' });
    }).catch(() => { if (host.isConnected) host.innerHTML = '<p>The quests could not start. Everything else works without them.</p>'; });
  }

  // ------------------------------------------------------------ Camera (module in camera/)
  let cam = null, camLoading = null;
  function loadCamera() {
    if (window.PocketCamera) return Promise.resolve();
    if (camLoading) return camLoading;
    camLoading = new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'camera/pocket-camera.css'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = 'camera/pocket-camera.js'; js.onload = () => res(); js.onerror = () => { camLoading = null; rej(new Error('camera')); };
      document.head.appendChild(js);
    });
    return camLoading;
  }
  const CAM_MODES = [['explore', 'Explore'], ['drill', 'Drill'], ['simulator', 'Simulator']];
  // the Camera tab: the Camera tour first (controls, screen, settings), then looks and recipes, then the top-plate model
  const CAM_ROW = { explore: 'Explore the top plate', drill: 'Find the control, eight at a time', simulator: 'Change A LIFE, watch the photo' };
  const TOUR = ['controls', 'screen', 'settings'];
  const startAgain = () => { const t = (D.starts.pocket_notes[2] || '').replace(/^Lost\?\s*/, ''); return t ? `<p class="note" id="start-again">Start again: ${esc(t.charAt(0).toLowerCase() + t.slice(1))}</p>` : ''; };
  function renderCameraHome(layer, open) { // #/camera, and #/tour/<layer>/<item> for a direct link
    view.innerHTML = `<h1>Your camera</h1><a class="btn primary full" id="to-pick" href="#/pick">Pick the settings</a><ul class="links mt"><li><a id="to-fix" href="#/fix"><span>Fix it</span></a></li></ul>${startAgain()}
      <h2 class="w-now-vh">Camera tour</h2>
      <div id="tour-host" class="instrument tourhost"><p class="mute">Loading the camera tour…</p></div>
      ${finder()}
      <h2>Looks and recipes</h2>
      <ul class="links"><li><a href="#/looks"><span>The seven looks</span></a></li>
        ${D.learn && D.learn.recipes ? '<li><a href="#/recipes"><span>Recipes</span></a></li>' : ''}</ul>
      <h2>Practise on the model</h2>
      <ul class="links">${CAM_MODES.map(([k, l]) => `<li><a href="#/camera/${k}"><span>${CAM_ROW[k]}</span></a></li>`).join('')}</ul>`;
    bindFinder();
    const th = $('#tour-host');
    Promise.all([loadOnce('css', 'widgets/camera/camera-tour.css').catch(() => null), loadOnce('js', 'widgets/camera/camera-tour.js')]).then(() => {
      if (!th.isConnected) return;
      const w = window.PocketWidgets && window.PocketWidgets.cameraTour;
      if (!w || !w.mount) throw new Error('tour');
      th.innerHTML = '';
      widget = w.mount(th, { layer: TOUR.indexOf(layer) >= 0 ? layer : 'controls', open: open || null, onDone: () => activity() }) || null;
    }).catch(() => { if (th.isConnected) th.innerHTML = '<p class="mute">The tour could not start. The model below works without it.</p>'; });
  }
  function renderCamera(mode) {
    if (!mode) { renderCameraHome(); return; }
    if (!CAM_MODES.some(([k]) => k === mode)) mode = 'explore';
    view.innerHTML = `${back('#/camera', 'Camera')}<h1>Practise on the model</h1>
      <div class="seg" role="group" aria-label="Camera mode">${CAM_MODES.map(([k, l]) => `<a class="btn" href="#/camera/${k}" aria-current="${k === mode ? 'true' : 'false'}">${l}</a>`).join('')}</div>
      <h2 class="w-now-vh">${CAM_MODES.find(([k]) => k === mode)[1]}</h2>
      <div id="cam-host" class="camhost"><p class="mute">Loading the camera…</p></div>`;
    const host = $('#cam-host');
    loadCamera().then(() => {
      if (!document.body.contains(host)) return;
      host.innerHTML = '';
      cam = window.PocketCamera.mount(host, { mode, switcher: false, onAnswer: (a) => { if (a && a.correct) activity(); } });
    }).catch(() => { host.innerHTML = '<p>The camera could not start. Everything else works without it.</p>'; });
  }

  // Journal (journal/) and scroll stories (stories/): own modules, loaded when first opened
  let story = null;
  function openModule(src, css, name, mount) {
    view.innerHTML = `<h1>${name}</h1><p class="mute" id="mod-wait">Loading…</p>`;
    const at = location.hash, here = () => location.hash === at;
    Promise.all([css ? loadOnce('css', css) : null, loadOnce('js', src)]).then(() => { if (here()) { view.innerHTML = ''; mount(); } })
      .catch(() => { if (here()) view.innerHTML = `<h1>${name}</h1><p>This part could not start. Close the app and open it again. Everything else works without it.</p>`; });
  }
  function questFrom() { // the quest stop, or Make for its Arrange, that opened this screen of the Journal, or null
    const was = here > 0 ? trail[here - 1] : null, m = was && /^#\/quests\/([^/]+)\/([^/]+)$/.exec(was.hash);
    if (was && /^#\/make(\/|$)/.test(was.hash) && /^#\/journal\/frame\//.test(location.hash)) return { href: was.hash, name: 'Make', go: -1 };
    const q = m && D.quests ? D.quests.quests.find((x) => x.id === m[1]) : null, s = q ? q.stops.find((x) => x.id === m[2]) : null;
    return s ? { href: was.hash, name: s.name.length > 22 ? 'Back' : s.name, go: -1 } : null;
  }
  function renderJournal() {
    const from = questFrom();
    const go = () => window.PocketJournal.mount(view, { from, path: location.hash.replace(/^#\/journal\/?/, ''), base: '#/journal', missions: D.missions.missions, looks: D.looks.looks, prompts: 'prompts/prompts.js' });
    if (window.PocketJournal) go(); else openModule('journal/pocket-journal.js', '', 'Journal', go);
    const n = (location.hash.match(/^#\/journal\/projects\/(\d+)$/) || [])[1]; // from a mission: land on its series
    if (n) { let k = 0; const at = location.hash, find = () => { const e = view.querySelector(`[data-series="${n}"]`); if (location.hash !== at) return; if (e) { const fold = e.closest('details'); if (fold) fold.open = true; e.scrollIntoView({ block: 'center' }); e.focus({ preventScroll: true }); } else if (k++ < 50) setTimeout(find, 100); }; setTimeout(find, 60); }
  }
  let studio = null; // the make studio (studio/): reads the Journal, writes nothing in it
  function renderMake(p) { openModule('studio/studio.js', '', 'Make something', () => { studio = window.PocketStudio.mount(view, { path: p || '', base: '#/make', sun: window.PocketSun }); }); }
  function renderZine() { openModule('zine/pocket-zine.js', '', 'Make a zine', () => { window.PocketZine.mount(view, { path: location.hash.replace(/^#\/zine\/?/, ''), base: '#/zine' }); }); }
  function renderStory(id) {
    const x = STORIES.find((s) => s.id === id) || STORIES[0], b = x.street ? backTo('#/learn/street', 'Street stories') : backTo('#/learn', 'Learn');
    openModule('stories/pocket-stories.js', 'stories/pocket-stories.css', x.title, () => { story = window.PocketStories.mount(view, { story: x.id, back: b.href, backName: b.name.length > 22 ? 'Back' : b.name, go: b.go, onDone: () => activity() }); });
  }

  // My library (widgets/library): the user's own files, kept in IndexedDB on this phone and never uploaded; loaded when first opened
  function renderLibrary(sub) {
    const b = sub ? backTo('#/library', 'My library') : backTo('#/learn', 'Learn');
    const go = () => window.PocketLibrary.mount(view, { path: location.hash.replace(/^#\/library\/?/, ''), base: '#/library', back: { href: b.href, name: b.name.length > 22 ? 'Back' : b.name, go: b.go },
      lessons: COURSE.order.map((l) => ({ id: l.id, title: l.title, chapter: l.chapterTitle || '' })) });
    if (window.PocketLibrary) go(); else openModule('widgets/library/library.js', 'widgets/library/library.css', 'My library', go);
  }

  // Inspiration (widgets/inspiration): the masters' links by idea, photographer and place
  function renderInspiration() {
    const b = backTo('#/learn', 'Learn');
    const go = () => window.PocketInspiration.mount(view, { path: location.hash.replace(/^#\/inspiration\/?/, ''), base: '#/inspiration', back: { href: b.href, name: b.name.length > 22 ? 'Back' : b.name, go: b.go }, load: loadOnce, isDone });
    if (window.PocketInspiration) go(); else openModule('widgets/inspiration/inspiration.js', 'widgets/inspiration/inspiration.css', 'Inspiration', go);
  }

  // ------------------------------------------------------------ Get lost, and The line: the walk as one stroke (derive/)
  let line = null;
  const lineUp = () => (TAB_OF.derive === 'walk' ? back('#/walk', 'Walk') : back('#/today', 'Today'));
  function renderDerive() { // one card at a time, chosen from the walk
    const V = D.derive, city = store.get('city', '');
    const o = { place: city, at: SUN[city] || null, back: lineUp(), moves: V.moves, rules: V.rules, safety: V.safety, kept: () => loadJournal().then(mineToday), onDone: (id) => { setTick('dv', String(id), true); } };
    loadJournal(); // Photo opens the camera straight from the tap
    openModule('derive/pocket-line.js', '', 'Get lost', () => openModule('derive/pocket-lost.js', '', 'Get lost', () => { line = window.PocketLost.mount(view, o); }));
  }
  function renderLine(id) {
    const up = lineUp(), plain = (h, n) => `<a class="back" href="${h}">${n}</a>`;
    const o = { path: id || '', at: SUN[store.get('city', 'Marrakesh')] || null, base: '#/line', back: id ? plain('#/line', 'The line') : /#\/line\//.test(up) ? plain('#/derive', 'Get lost') : up };
    openModule('derive/pocket-line.js', '', 'The line', () => { line = window.PocketLine.mount(view, o); });
  }

  // ------------------------------------------------------------ one search for everything (Learn, Camera, More)
  // Everyday words on the left; the words the manual uses on the right (an underscore joins a phrase).
  const SAY = {
    blurry: 'blurred sharp shutter', blur: 'blurred sharp', unsharp: 'sharp blurred', shaky: 'blurred shutter', dark: 'night souk dim', night: 'dark', bright: 'exposure sun', overexposed: 'bright exposure', underexposed: 'dark exposure', grainy: 'grain iso', noisy: 'grain iso', noise: 'grain iso sound',
    silent: 'silence quiet sound electronic', quiet: 'silence sound electronic', discreet: 'quiet electronic', loud: 'sound', beep: 'sound', portrait: 'person people face', portraits: 'person people face', person: 'people face', people: 'person', faces: 'face', kids: 'child ask', children: 'child ask', kid: 'child ask', police: 'not_to_photograph', soldiers: 'not_to_photograph', mosque: 'not_to_photograph', permission: 'ask', consent: 'ask',
    sunny: 'sun', sunset: 'sun light', sunrise: 'sun light', beach: 'coast', sea: 'coast', mountain: 'snow toubkal', mountains: 'snow toubkal', market: 'souk', medina: 'souk street', square: 'jemaa', sand: 'care weather', dust: 'care weather', rain: 'care weather', wet: 'care weather',
    battery: 'charge', charge: 'battery', charging: 'battery usb', power: 'battery off', plane: 'flight airplane', airport: 'flight', wifi: 'bluetooth connection', phone: 'bluetooth connection', gps: 'bluetooth location', zoom: 'tele-conv crop', crop: 'tele-conv image size', selfie: 'self-timer', timer: 'self-timer',
    colour: 'color film look', colours: 'color film look', color: 'colour film look', filter: 'look film nd', film: 'look simulation', simulation: 'film look', bw: 'black_and_white acros', monochrome: 'black_and_white acros', moving: 'people blurred af-c', movement: 'moving people shutter', action: 'fast', fast: 'auto3 moving', stripes: 'flicker', yellow: 'white balance', orange: 'white balance', green: 'white balance',
    locked: 'lock', stuck: 'lock', frozen: 'lock', save: 'raw backup', storage: 'card', memory: 'card', reset: 'custom look', depth: 'zone aperture', bokeh: 'f/2 aperture', background: 'aperture f/2', manual: 'focus aperture', distance: 'zone focus', flashlight: 'flash', video: 'movie',
  };
  const SKIP = /^(a|an|the|my|is|are|it|its|to|too|of|in|on|at|how|do|does|i|what|when|why|and|or|for|with|photo|photos|picture|pictures|camera)$/;
  const plainText = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // One of these words, whole, anywhere in what was typed, and the emergency numbers come first (search)
  const URGENT = new Set('emergency emergencies urgent urgence urgences urgencias sos help rescue avalanche ambulance ambulances hospital hospitals hopital hopitaux clinic doctor doctors medecin medico samu injured injury hurt accident accidents fire pompiers bomberos police policia gendarme gendarmes gendarmerie stolen theft thief thieves robbed robbery attacked attack 112 150 177 190'.split(' '));
  const SCREENS = [
    ['Emergency numbers', 'The four to call in Morocco', '#/emergency', ''],
    ['Pick the settings', 'Three taps: light, movement, people', '#/pick', 'starting point which settings'], ['Fix it', 'Something looks wrong', '#/fix', 'problem wrong help broken'], ['Pocket card', 'Starting points, ISO modes, sharp zone', '#/pocket', 'table'],
    ['Flight and battery', 'Care on the plane and in the cold', '#/travel', 'battery charge firmware airplane'], ['The seven looks', 'C1 to C7', '#/looks', 'film simulation recipe colour'], ['Recipes', 'Sample photos, and how to load each one', '#/recipes', 'film simulation fujistyle'], ['Fast entry on the camera', 'Only the lines that change, slot by slot', '#/recipes/fast', 'recipe load type custom setting slot c1 c7'], ['Compare two recipes', 'Side by side, with what differs', '#/recipes/compare', 'recipe difference film simulation'], ['Trip missions', 'Missions in every place, drills and bingo', '#/trip', 'ideas challenge'],
    ['Make a zine', 'Eight pages from your day, to print and fold', '#/zine', 'print pdf fold paper booklet share export pack'], ['Make something', 'Posts, a film, posters from your Journal', '#/make', 'share social instagram story reel video post poster print pdf export square carousel contact sheet colours island'], ['Your roll', 'What you did, day by day', '#/journey', 'progress journey history diary done badges points streak frames contact sheet'], ['Get lost', 'One card at a time. It decides the turns', '#/derive', 'derive drift ideas walk bored random'], ['The line', 'Your walk, drawn as one stroke', '#/line', 'draw trace track gpx route walk record organic maps'], ['Map', 'Missions, spots and your photos', '#/map', 'where place offline pharmacy chemist toilets toilet wc water cash atm bank'], ['Cards', 'Questions that come back', '#/learn/cards', 'practise remember'], ['Quiz', 'Three minutes', '#/learn/quiz', 'test'], ['Display: Night, Day or Auto', 'For hard sun or dark souks', '#/more', 'glare bright theme mode'],
    ['Inspiration', 'The masters\' real pictures and films, by idea, photographer and place', '#/inspiration', 'masters photographers museum films videos watch examples ideas styles spots places'],
    ['My library', 'Your own course PDFs and videos, kept on this phone', '#/library', 'course workbook pdf video files own import notes offline'],
  ];
  let index = null, indexFull = false;
  function buildIndex() {
    const out = [], W = window.PocketWidgets || {};
    const add = (kind, title, line, href, text, w) => out.push({ kind, title, line, href, w: w || 0, a: plainText(title), b: plainText(line), c: plainText(text) });
    D.fixes.rows.forEach((f, i) => add('Fix it', f.see, f.do, `#/fix/fix-${i}`, 'problem wrong', 5));
    D.starts.rows.forEach((s, i) => add('Starting point', s.situation, LETTERS.map((L) => s[L]).join(', '), `#/pocket/row-${i}`, 'settings', 4));
    COURSE.order.forEach((l) => add('Lesson', l.title, lessonIdea(l), `#/lesson/${l.id}`, [l.chapterTitle, (l.raw.body || []).join(' '), l.raw.success, l.raw.mistake].join(' '), GET_READY.indexOf(l.id) >= 0 ? 4.5 : 3)); // the first-day lessons lead among equals
    D.looks.looks.forEach((l) => add('Look', `${l.slot} ${l.name}`, l.best_for, `#/looks/${l.slot.toLowerCase()}`, l.values.map((v) => v.join(' ')).join(' '), 3));
    D.missions.missions.forEach((m) => add('Mission', `${m.n} ${m.title}`, cap(m.goal), `#/trip/ch-${m.n}`, [m.city, m.place_name, m.rules].join(' '), 1));
    D.missions.eye_drills.forEach((d) => add('Drill', d.title, d.text, `#/trip/dr-${d.id}`, '', 0));
    storyList().forEach((x) => add('Story', x.title, x.line, `#/story/${x.id}`, `story ${x.say}`, 2));
    SCREENS.forEach((s) => { if (s[2] !== '#/map' || D.meta.map) add('Screen', s[0], s[1], s[2], s[3], 2); });
    if (D.learn && D.learn.recipes) recipeSets(D.learn.recipes).forEach((s) => s.items.forEach((x) => { if (!s.on) add('Recipe', x.name || x.title, x.when || x.role || x.why || '', /^set-\d$/.test(s.id) ? `#/recipes/${s.id}` : '#/recipes', s.name, 0); }));
    [['cameraBody', 'controls', 'Control', 3], ['cameraScreen', 'screen', 'On the screen', 1], ['menuMap', 'settings', 'Setting', 1]].forEach(([w, layer, kind, k]) => {
      if (W[w] && W[w].list) W[w].list().forEach((x) => add(kind, x.name, x.line, `#/tour/${layer}/${x.id}`, `${x.path || ''} ${x.text || ''}`, x.leave ? k - 3 : k));
    });
    index = out; indexFull = !!(W.cameraBody && W.cameraScreen && W.menuMap);
  }
  // Points for one word in one entry: whole word before start of a word, title before line before text.
  function wordScore(x, w) {
    const hit = (s, whole, part) => { const i = (' ' + s.replace(/[^a-z0-9/+.-]+/g, ' ') + ' ').indexOf(' ' + w); return i < 0 ? 0 : (' ' + s.replace(/[^a-z0-9/+.-]+/g, ' ') + ' ').charAt(i + 1 + w.length) === ' ' ? whole : part; };
    return Math.max(hit(x.a, 14, 10), hit(x.b, 7, 5), hit(x.c, 3, 2));
  }
  const near = (title, w) => { const i = title.indexOf(w); return i < 0 ? 0 : 1 / (1 + i / 10); };
  function search(q) {
    if (!index) buildIndex();
    const all = plainText(q).split(/[^a-z0-9/+.-]+/).filter(Boolean), some = all.filter((w) => !SKIP.test(w)), words = some.length ? some : all;
    if (!words.length) return [];
    const first = all.some((w) => URGENT.has(w)) ? index.filter((x) => x.href === '#/emergency') : [];
    const ways = words.map((w) => {
      const stem = w.length > 4 ? w.replace(/(ing|ies|ed|es|s|y)$/, '') : w;
      return [[w, 1]].concat(stem !== w ? [[stem, 0.8]] : [], (SAY[w] || '').split(' ').filter(Boolean).map((s, i) => [s.replace(/_/g, ' '), i ? 0.5 : 0.7]));
    });
    const phrase = all.length > 1 ? all.join(' ') : ''; // "black and white" as it stands beats the three words apart
    const scored = index.map((x) => { const each = ways.map((v) => Math.max(...v.map(([w, k]) => wordScore(x, w) * k))); return { x, n: each.filter(Boolean).length, s: each.reduce((a, b) => a + b, 0) + x.w + (phrase ? wordScore(x, phrase) * 2 : 0) + near(x.a, words[0]) }; }).filter((r) => r.n);
    const most = Math.max(0, ...scored.map((r) => r.n));
    return first.concat(scored.filter((r) => r.n === most && !first.includes(r.x)).sort((a, b) => b.s - a.s).map((r) => r.x));
  }
  const finder = () => `<div class="finder" role="search"><label class="sr" for="find-in">Search the whole app</label><input id="find-in" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search: blurry, souk, ISO" value="${esc((trail[here] || {}).q)}"><p class="mute" id="find-n" role="status"></p><ul class="links" id="find-out"></ul></div>`;
  function bindFinder() {
    const inp = $('#find-in'), out = $('#find-out'), n = $('#find-n');
    const paint = () => {
      const q = inp.value.trim(); if (trail[here]) trail[here].q = q;
      view.classList.toggle('searching', !!q);
      const hits = q ? search(q) : [];
      n.textContent = !q ? '' : hits.length > 20 ? `The best 20 of ${hits.length}` : `${hits.length} found${hits.length ? '' : '. Try one word, such as sharp, night or battery.'}`;
      out.innerHTML = hits.slice(0, 20).map((x) => `<li><a href="${esc(x.href)}"><span>${esc(x.title)}<br><small class="mute">${esc(x.kind)}. ${esc(x.line.length > 90 ? x.line.slice(0, 88).replace(/\s+\S*$/, '') + '…' : x.line)}</small></span></a></li>`).join('');
    };
    const full = () => { // the camera's controls, screen marks and settings live in the tour's own files
      if (indexFull) return;
      Promise.all(['camera-body', 'camera-screen', 'menu-map'].map((f) => (D.meta.tour && !(window.PocketWidgets || {})[{ 'camera-body': 'cameraBody', 'camera-screen': 'cameraScreen', 'menu-map': 'menuMap' }[f]] ? loadOnce('js', `widgets/camera/${f}.js`).catch(() => null) : null)))
        .then(() => { buildIndex(); if (inp.isConnected && inp.value.trim()) paint(); });
    };
    inp.addEventListener('focus', full, { once: true });
    inp.addEventListener('input', paint);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
    if (inp.value) { paint(); full(); }
  }

  // ------------------------------------------------------------ where the reader came from
  // One record per history entry of this visit: address, name, scroll position, open sections, search words.
  // Going back returns to that place; a back link is named after the screen it leads to.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const trail = []; let here = -1, returning = null, stamp = 0;
  const kindOf = (hash) => { const x = hash.replace(/^#\/?/, '').split('/'); if (x[0] === 'learn' && x[1] === 'all') return 'learn/all'; return x[0] + (x[1] && x[0] !== 'places' && x[0] !== 'inspiration' ? '/' : ''); }; // Places is one screen: its way back leaves it
  function keepPlace() { const t = trail[here]; if (t) { t.y = window.scrollY; t.open = $$('details', view).map((d) => d.open); } }
  function enterPlace() {
    const k = history.state && history.state.k, at = k ? trail.findIndex((t) => t.k === k) : -1;
    if (at >= 0) { here = at; returning = trail[at]; return; }
    returning = null;
    trail.length = k ? 0 : here + 1; // a known mark that is not in the list comes from before a reload
    trail.push({ k: k || `${Date.now().toString(36)}-${stamp++}`, hash: location.hash || '#/today', name: '', y: 0, open: null, q: '' });
    here = trail.length - 1;
    if (!k) history.replaceState({ k: trail[here].k }, '');
  }
  function backTo(href, name) { // skips screens of the same kind: from the fifth lesson, back leads to the course
    const now = kindOf(location.hash), below = (k) => { const n = k.replace(/\/.*/, ''); return now === 'learn/all' && k !== 'learn' && (TAB_OF[n] || n) === 'learn'; }; // Look something up never leads back into what was opened from it
    for (let i = here - 1; i >= 0; i--) if (kindOf(trail[i].hash) !== now && !below(kindOf(trail[i].hash))) return { href: trail[i].hash, name: trail[i].name || SHORT[kindOf(trail[i].hash).replace(/\/.*/, '')] || (trail[i].hash === href ? name : 'Back'), go: i - here };
    return { href, name, go: 0 };
  }
  function back(href, name) { const b = backTo(href, name); return `<a class="back" href="${esc(b.href)}"${b.go ? ` data-go="${b.go}"` : ''}>${esc(lookPref() === 'v2' && b.name.length > 30 ? b.name.split(': ')[0] : b.name)}</a>`; }
  view.addEventListener('click', (e) => { const a = e.target.closest('a.back[data-go], a.ps-back[data-go]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); history.go(Number(a.dataset.go)); } });
  function scrollBack(y) { // a map or a tour may still be loading: try until the screen is long enough, or the reader moves
    const end = Date.now() + 1500, at = here; let moved = false;
    const stop = () => { moved = true; };
    ['touchstart', 'wheel', 'keydown'].forEach((n) => window.addEventListener(n, stop, { once: true, passive: true }));
    const go = () => { if (moved || at !== here) return; window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && Date.now() < end) requestAnimationFrame(go); };
    go();
  }

  // ------------------------------------------------------------ offline status, router
  let unsaved = ''; // the offline status in words while the phone is not ready; empty once it is
  async function checkOffline() {
    await readOffline();
    const el = $('#offline'), line = $('#w-now-save'); if (!el) return;
    unsaved = el.classList.contains('ok') ? '' : el.textContent;
    if (line) line.textContent = unsaved;
  }
  async function readOffline() {
    const el = $('#offline');
    if (!el) return;
    if (!('serviceWorker' in navigator) || !window.caches) { el.textContent = 'No offline support'; return; }
    try {
      const looks = D.looks.looks;
      const a = await caches.match('data/meta.json'), b = await caches.match(looks[looks.length - 1].img);
      const ready = !!(a && b && navigator.serviceWorker.controller);
      el.textContent = ready ? 'Ready offline' : 'Saving for offline';
      el.classList.toggle('ok', ready);
    } catch (e) { el.textContent = 'Offline unknown'; }
  }
  const ROUTES = {
    library: renderLibrary,
    inspiration: renderInspiration,
    today: renderToday, pick: renderPick, looks: renderLooks, trip: renderTrip, more: renderMore, fix: renderFix,
    pocket: renderPocket, travel: renderTravel, emergency: renderEmergency, about: renderAbout, map: renderMap, derive: renderDerive, camera: renderCamera,
    learn: (p) => ({ find: renderFind, quiz: renderQuiz, lessons: renderLessons, cards: renderCards, street: renderStreet, all: renderHub }[p] || (/^w-/.test(p || '') ? () => renderPathWord(p) : renderPath))(),
    invite: renderInvite, roll: renderRoll, hello: renderHello, walk: renderWalk, recipes: renderRecipes, journey: renderJourney, tour: renderCameraHome, journal: renderJournal, make: renderMake, zine: renderZine, story: renderStory, quests: renderQuests, places: renderPlaces,
  };
  const TAB_OF = { zine: 'journal', inspiration: 'learn', library: 'learn', quests: 'walk', places: 'walk', make: 'journal', invite: 'today', roll: 'today', hello: 'today', pick: 'camera', story: 'learn', journey: 'journal', fix: 'camera', pocket: 'camera', travel: 'more', emergency: 'more', about: 'more', map: 'walk', derive: 'walk', trip: 'walk', lesson: 'learn', tour: 'camera', looks: 'camera', recipes: 'camera' };
  function tabTick() { // one index tick that glides to the current tab (design.css draws it); without this each tab keeps its own
    const tabs = $('.tabs'), cur = $('.tabs a[aria-current="page"]');
    if (!tabs) return;
    if (!cur || !cur.offsetWidth) { tabs.style.removeProperty('--tick-x'); return; }
    tabs.style.setProperty('--tick-x', (cur.offsetLeft + cur.offsetWidth / 2) + 'px');
    if (!tabs.dataset.ticked) requestAnimationFrame(() => { tabs.dataset.ticked = '1'; });
  }
  window.addEventListener('resize', tabTick);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(tabTick, () => {});
  function doRoute() {
    unmountDo(); nowOff();
    if (studio) { try { studio.destroy(); } catch (e) { /* gone */ } studio = null; }
    if (story) { try { story.destroy(); } catch (e) { /* gone */ } story = null; }
    if (line) { try { line.destroy(); } catch (e) { /* gone */ } line = null; }
    if (window.PocketZine && !/^#\/zine/.test(location.hash)) { try { window.PocketZine.unmount(); } catch (e) { /* already gone */ } }
    if (window.PocketJournal && !/^#\/journal/.test(location.hash)) { try { window.PocketJournal.unmount(); } catch (e) { /* already gone */ } }
    if (cam) { try { cam.destroy(); } catch (e) { /* gone */ } cam = null; }
    if (window.PocketLibrary && !/^#\/library/.test(location.hash)) { try { window.PocketLibrary.unmount(); } catch (e) { /* already gone */ } }
    if (window.PocketMap && window.PocketMap.unmount && !/^#\/map/.test(location.hash)) { try { window.PocketMap.unmount(); } catch (e) { /* already gone */ } }
    stopTimer();
    if (location.hash !== '#/learn/find') findRound = null;
    if (location.hash !== '#/learn/quiz') quizRound = null;
    const parts = (location.hash.replace(/^#\/?/, '') || 'today').split('/');
    let name = parts[0];
    view.classList.remove('searching');
    if (name === 'lesson') { renderLesson(parts[1]); }
    else if (name === 'recipes' && !(D.learn && D.learn.recipes)) { location.hash = '#/looks'; return; }
    else if (name === 'looks' && parts[1]) { renderLook(parts[1]); }
    else { if (!ROUTES[name] || (name === 'map' && !D.meta.map) || (name === 'camera' && !D.meta.camera) || (name === 'tour' && !D.meta.tour) || (name === 'journal' && !D.meta.journal) || (name === 'make' && !D.meta.journal) || (name === 'zine' && !D.meta.journal) || (name === 'story' && !D.meta.stories)) name = 'today'; ROUTES[name](parts[1], parts[2]); }
    const tab = TAB_OF[name] || name;
    $$('.tabs a').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    tabTick();
    const h = $('h1', view);
    $('#idx').hidden = !(['today', 'walk', 'journal', 'learn', 'camera'].includes(name) && !parts[1]); // one word, top right, on every tab's first screen
    if (window.PocketNews) window.PocketNews.at(!$('#idx').hidden, !!(window.PocketJournal && window.PocketJournal.recording && window.PocketJournal.recording()));
    document.title = (h ? h.textContent + ' | ' : '') + 'Altair';
    if (trail[here]) trail[here].name = ((!parts[1] || name === 'invite') && SHORT[name]) || (h ? h.textContent : '');
    const was = returning; returning = null;
    const spot = !was && parts[1] ? view.querySelector(`[data-at="${CSS.escape(parts[1])}"]`) : null;
    if (was) { const ds = $$('details', view); if (was.open && was.open.length === ds.length) ds.forEach((d, i) => { d.open = was.open[i]; }); scrollBack(was.y); }
    else if (spot) spot.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    const to = spot || h;
    if (moved && to) { to.tabIndex = -1; to.focus({ preventScroll: true }); } // a screen reader announces the new screen
    moved = true;
  }
  let moved = false;
  const SHORT = { inspiration: 'Inspiration', library: 'My library', invite: 'Invitation', roll: 'Roll', walk: 'Walk', today: 'Today', pick: 'Pick', camera: 'Camera', tour: 'Camera', learn: 'Learn', journal: 'Journal', more: 'Index', emergency: 'Emergency numbers', looks: 'Looks', trip: 'Trip missions', map: 'Map' };
  ROUTES.line = renderLine; TAB_OF.line = TAB_OF.derive; SHORT.line = 'The line'; SHORT.derive = 'Get lost';
  // screen change: View Transitions where supported, a plain fade-and-rise otherwise; none when motion is reduced
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let routed = false;
  function route() {
    const first = !routed; routed = true;
    keepPlace(); enterPlace();
    if (first || calm.matches) { doRoute(); return; }
    if (document.startViewTransition) { try { const vt = document.startViewTransition(doRoute); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((x) => x.catch(() => {})); return; } catch (e) { /* fall through */ } }
    doRoute();
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  }

  let wantReload = false;
  function offerUpdate(w) {
    if (!w || !navigator.serviceWorker.controller || $('#update')) return;
    const bar = document.createElement('div');
    bar.id = 'update'; bar.className = 'update'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>A newer version is ready.</span><button type="button" class="primary">Update</button>';
    bar.querySelector('button').addEventListener('click', () => { wantReload = true; w.postMessage({ type: 'skip' }); });
    document.body.appendChild(bar);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      if (reg.waiting) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offerUpdate(w); });
      });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    // a first save that broke off leaves nothing registered: go on when the line is back, without waiting for the next opening
    const goOn = () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then((r) => { if (!r) return navigator.serviceWorker.register('sw.js'); }).catch(() => {}); };
    window.addEventListener('online', goOn); document.addEventListener('visibilitychange', goOn);
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'cached') checkOffline(); });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload) { wantReload = false; location.reload(); } else checkOffline(); });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const getJSON = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return readJSON(r); });
  const getPath = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p); return readJSON(r); });
  // learn-index.json lists the lesson files and the recipes file; only listed files are fetched
  function loadLearn() {
    return getJSON('learn-index').catch(() => ({ files: [], recipes: null })).then((idx) => {
      idx = idx && typeof idx === 'object' ? idx : {};
      const list = (Array.isArray(idx.files) ? idx.files : []).filter((f) => f && /^data\/[\w.-]+\.json$/.test(f.path || ''));
      return Promise.all(list.map((f) => getPath(f.path).catch(() => null))).then((files) => {
        const ok = list.map((f, i) => ({ f, d: files[i] })).filter((x) => x.d && Array.isArray(x.d.chapters));
        buildCourse({ files: ok.map((x) => x.f) }, ok.map((x) => x.d));
        const rp = typeof idx.recipes === 'string' && /^data\/[\w.-]+\.json$/.test(idx.recipes) ? idx.recipes : null;
        return rp ? getPath(rp).catch(() => null) : null;
      }).then((recipes) => { D.learn = { recipes: recipes && Array.isArray(recipes.sets) ? recipes : null }; });
    });
  }
  const kept = window.PocketProgress ? window.PocketProgress.ready : null; // progress put back from IndexedDB before the first screen
  Promise.all(FILES.map(getJSON).concat(kept)).then((arr) => {
    D = {};
    FILES.forEach((f, i) => { D[f === 'starting-points' ? 'starts' : f] = arr[i]; });
    D.places = null; return Promise.resolve(window.PocketNow && window.PocketNow.ready).then(loadLearn).then(() => getJSON('quests').catch(() => null)).then((q) => { D.quests = q && Array.isArray(q.quests) ? q : null; }); // ready never fails: without the invitations Today works as before
  }).then(() => {
    window.addEventListener('hashchange', route);
    const start = /^(#\/?(today)?)?$/.test(location.hash) && window.PocketHello ? Promise.race([window.PocketHello.fresh(), new Promise((r) => setTimeout(r, 800, false))]) : Promise.resolve(false); // a slow database never holds the app back
    return start.then((first) => { document.documentElement.classList.remove('w-hello-wait'); if (first) { history.replaceState(history.state, '', '#/hello'); } route(); }); // only a phone with nothing saved
  }).catch(() => { document.documentElement.classList.remove('w-hello-wait'); view.innerHTML = '<h1>Could not load</h1><p>Open the page once while online. The PDF manual is the master copy.</p>'; });
})();
