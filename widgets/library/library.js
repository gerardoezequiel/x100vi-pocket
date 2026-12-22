/* X100VI Pocket: My library. The user's own files (PDF workbooks, videos, photos), added from this phone and kept only on it.
 *   window.PocketLibrary.mount(view, { path, base, back, lessons })   path '' is the shelf, 'f/<id>' one file
 *   window.PocketLibrary.unmount()
 * Storage: IndexedDB 'pocket-library' on this phone (stores 'files' and 'chunks'). A file is kept as 2 MB ArrayBuffer chunks,
 * the form Safari keeps most reliably. There is no network code in this file: nothing is uploaded, synced or shared.
 * Lesson links are mirrored to localStorage 'pocket-library-links' so a lesson can say "In your library" without loading this file.
 * PDF pages are drawn by pdf.js (vendor/, Apache-2.0) on <canvas>; photos are drawn on <canvas>; videos play from a blob: URL,
 * which needs media-src blob: in the page's CSP (without it the screen says so, and the file stays safe).
 * CSP-safe: no inline styles or handlers, no eval. Motion: none of its own; the app's screen change is enough. */
(function () {
  'use strict';
  if (window.PocketLibrary) return;
  const SCRIPT = (document.currentScript && document.currentScript.src) || new URL('widgets/library/library.js', location.href).href;
  const HERE = SCRIPT.replace(/[^/]*$/, '');
  const DB_NAME = 'pocket-library', LINKS = 'pocket-library-links', CHUNK = 2 * 1024 * 1024, BATCH = 8;
  const MAXPX = 4.5e6; // pixels in one drawn page: about 18 MB of canvas memory
  const KEEP = 2;      // pages drawn either side of the one you read; the rest are let go

  // ------------------------------------------------------------------ helpers
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const pad = (n, w) => String(n).padStart(w || 2, '0');
  const uid = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : pad(Math.floor(s / 60))) + ':' + pad(s % 60); };
  const day = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const key = (id, i) => id + ':' + pad(i, 5);
  const KINDS = { pdf: ['PDF', 'PDFs'], video: ['Video', 'Videos'], photo: ['Photo', 'Photos'] };
  function kindOf(f) {
    const t = (f.type || '').toLowerCase(), n = (f.name || '').toLowerCase();
    if (t === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
    if (/^video\//.test(t) || /\.(mp4|m4v|mov)$/.test(n)) return 'video';
    if (/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(t) || /\.(jpe?g|png|webp|gif|heic|heif)$/.test(n)) return 'photo';
    return null;
  }
  function mimeOf(f, kind) {
    if (f.type) return f.type;
    const n = (f.name || '').toLowerCase();
    if (kind === 'pdf') return 'application/pdf';
    if (kind === 'video') return /\.mov$/.test(n) ? 'video/quicktime' : 'video/mp4';
    return /\.png$/.test(n) ? 'image/png' : /\.webp$/.test(n) ? 'image/webp' : /\.hei[cf]$/.test(n) ? 'image/heic' : 'image/jpeg';
  }
  const titleOf = (name) => String(name || 'Untitled').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled';

  // ------------------------------------------------------------------ storage (IndexedDB)
  let dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        if (!window.indexedDB) { rej(new Error('This browser cannot keep files.')); return; }
        const r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('chunks')) d.createObjectStore('chunks', { keyPath: 'k' });
        };
        r.onsuccess = () => {
          const d = r.result;
          d.onversionchange = () => { try { d.close(); } catch (e) { /* closed */ } dbp = null; };
          d.onclose = () => { dbp = null; };
          res(d);
        };
        r.onerror = () => rej(r.error);
      }).catch((e) => { dbp = null; throw e; });
    }
    return dbp;
  }
  function tx(stores, mode, fn, retried) {
    return db().then((d) => new Promise((res, rej) => {
      let t, out;
      try { t = d.transaction(stores, mode); } catch (e) { rej(e); return; }
      try { out = fn(t); } catch (e) { try { t.abort(); } catch (x) { /* gone */ } rej(e); return; }
      t.oncomplete = () => res(out && out.req ? out.req.result : undefined);
      t.onabort = () => rej(t.error || new Error('aborted')); // not onerror: it fires before t.error is set, and the reason (no room) would be lost
    })).catch((e) => {
      // iOS closes IndexedDB connections while the app is in the background: open it again, once.
      if (!retried && e && ['QuotaExceededError', 'DataError', 'ConstraintError', 'DataCloneError', 'AbortError'].indexOf(e.name) < 0) { dbp = null; return tx(stores, mode, fn, true); }
      throw e;
    });
  }
  const allFiles = () => tx(['files'], 'readonly', (t) => ({ req: t.objectStore('files').getAll() })).then((r) => r || []);
  const getFile = (id) => tx(['files'], 'readonly', (t) => ({ req: t.objectStore('files').get(id) }));
  const putFile = (rec) => tx(['files'], 'readwrite', (t) => { t.objectStore('files').put(JSON.parse(JSON.stringify(rec))); });
  const range = (id) => IDBKeyRange.bound(id + ':', id + ':\uffff');
  const dropChunks = (id) => tx(['chunks'], 'readwrite', (t) => { t.objectStore('chunks').delete(range(id)); });
  function removeFile(id) {
    return tx(['files', 'chunks'], 'readwrite', (t) => { t.objectStore('files').delete(id); t.objectStore('chunks').delete(range(id)); });
  }
  // The whole file as one Blob, read eight chunks at a time so the phone never holds two copies of a large video.
  async function readBlob(rec) {
    const parts = [];
    for (let i = 0; i < rec.chunks; i += BATCH) {
      const last = Math.min(rec.chunks, i + BATCH) - 1;
      const rows = await tx(['chunks'], 'readonly', (t) => ({ req: t.objectStore('chunks').getAll(IDBKeyRange.bound(key(rec.id, i), key(rec.id, last))) }));
      if (!rows || rows.length !== last - i + 1) throw new Error('missing');
      rows.forEach((r) => parts.push(new Blob([r.buf])));
    }
    return new Blob(parts, { type: rec.mime });
  }
  // An import that stopped half way (the app was closed) leaves chunks without a file: tidy them away.
  async function tidy() {
    if (busy) return;
    try {
      let known, keys; // both lists from one moment, or a file saved in between would look lost
      await tx(['files', 'chunks'], 'readonly', (t) => { known = t.objectStore('files').getAllKeys(); keys = t.objectStore('chunks').getAllKeys(); });
      if (busy) return;
      const have = new Set(known.result), lost = new Set(keys.result.map((k) => String(k).split(':')[0]).filter((id) => !have.has(id)));
      for (const id of lost) await dropChunks(id);
    } catch (e) { /* next time */ }
  }
  let persisted = null;
  async function persist() {
    try {
      if (!navigator.storage || !navigator.storage.persist) return null;
      persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    } catch (e) { /* unknown */ }
    return persisted;
  }

  // ------------------------------------------------------------------ lesson links
  // Generic subject words in a file name, and the lessons that teach them. Strong words link at once; weak ones are offered.
  const WORDS = [
    [/\bdecisive\b|\bmoments?\b/, ['ms-moment', 'ms-hcb'], 1],
    [/\bfram(e|es|ing)\b/, ['ms-frame'], 1],
    [/\bjuxtapos/, ['ms-juxtaposition'], 1],
    [/\bedit(s|ing)?\b/, ['st-evening-edit'], 1],
    [/\bseries\b|\bsequenc|\bpresent(ing|ation)?\b|\bexhibit/, ['st-ch-series-rules'], 1],
    [/\bpeople\b|\bportraits?\b|\bstrangers?\b/, ['st-mo-portraits', 'st-pe-phrases'], 1],
    [/\bgestures?\b/, ['ms-gesture'], 1], [/\breflections?\b/, ['ms-reflection'], 1], [/\bgeometry\b/, ['ms-geometry'], 1],
    [/\bsilhouettes?\b/, ['ms-silhouette'], 1], [/\blayers?\b/, ['ms-layers'], 1], [/\bcolou?rs?\b/, ['ms-colour', 'ms-sty-colour'], 1],
    [/\bflash\b/, ['ms-sty-flash'], 1],
    [/\bstreet\b|\bwalk(ing)?\b/, ['ms-move'], 0],
    [/\blight\b|\bshadows?\b/, ['ms-light'], 0], [/\blines?\b/, ['ms-lines'], 0], [/\bspace\b|\bempty\b/, ['ms-space'], 0],
    [/\bstyles?\b|\bapproach(es)?\b/, ['ms-sty-humanist', 'ms-own'], 0],
  ];
  function words(s) { return ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
  // Photographers come from the app's own lesson titles ("Martin Parr: flash at noon"), so a new master lesson is found without a change here.
  function people(lessons) {
    return lessons.filter((l) => /^ms-/.test(l.id) && /\bmasters\b/i.test(l.chapter || '') && l.title.indexOf(':') > 0)
      .map((l) => { const name = l.title.split(':')[0].trim(), w = words(name).trim().split(' '); return { id: l.id, full: ' ' + w.join(' ') + ' ', last: w[w.length - 1] }; });
  }
  function suggest(name, lessons) {
    const w = words(titleOf(name)), have = new Set(lessons.map((l) => l.id)), out = new Map();
    people(lessons).forEach((p) => { if (w.indexOf(p.full) >= 0 || (p.last.length >= 4 && w.indexOf(' ' + p.last + ' ') >= 0)) out.set(p.id, 1); });
    WORDS.forEach(([re, ids, strong]) => { if (re.test(w)) ids.forEach((id) => { if (have.has(id) && !out.has(id)) out.set(id, strong); }); });
    return Array.from(out, ([id, strong]) => ({ id, strong: !!strong }));
  }
  function writeLinks(files) {
    const by = {};
    files.forEach((f) => (f.lessons || []).forEach((id) => { (by[id] = by[id] || []).push([f.id, f.title, f.kind]); }));
    try { localStorage.setItem(LINKS, JSON.stringify({ v: 1, by })); } catch (e) { /* storage full: the lesson simply shows no link */ }
  }

  // ------------------------------------------------------------------ state
  let M = { root: null, opts: {}, gen: 0 };
  let cur = null;   // the open file: { rec, doc, task, urls, off: [] }
  let busy = null;  // an import in progress: { id, name, done, total, queue }
  const lessonsOf = () => (Array.isArray(M.opts.lessons) ? M.opts.lessons : []);
  const lessonBy = (id) => lessonsOf().find((l) => l.id === id);
  const fileHref = (id) => (M.opts.base || '#/library') + '/f/' + encodeURIComponent(id);
  function backLink(b, href, name) {
    b = b || { href, name, go: 0 };
    return `<a class="back" href="${esc(b.href || href)}"${b.go ? ` data-go="${Number(b.go)}"` : ''}>${esc(b.name || name)}</a>`;
  }

  function mount(root, opts) {
    teardown();
    M.root = root; M.opts = opts || {}; M.gen++; M.off = [];
    const path = String(M.opts.path || '').replace(/^\/+/, '');
    const m = path.match(/^f\/([\w-]+)/);
    if (m) renderFile(decodeURIComponent(m[1])); else renderShelf();
    return { destroy: unmount };
  }
  function unmount() { teardown(); if (M.off) { M.off.forEach((f) => f()); M.off = []; } M.gen++; }

  // ------------------------------------------------------------------ the shelf
  function renderShelf() {
    const g = M.gen, root = M.root;
    root.innerHTML = `${backLink(M.opts.back, '#/learn', 'Learn')}<h1>My library</h1>
      <p class="meta">Your own course files. They stay on this phone, open offline, and are never uploaded.</p>
      <div id="lib-body"><p class="mute">Opening your library…</p></div>`;
    allFiles().then((files) => { if (g === M.gen) shelf(files); tidy(); })
      .catch(() => { if (g === M.gen) $('#lib-body', root).innerHTML = '<p>This phone would not open the library. Close the app and open it again.</p>'; });
  }
  function rowMeta(f) {
    const bits = [KINDS[f.kind][0]];
    if (f.kind === 'pdf' && f.pages) bits.push(plural(f.pages, 'page'));
    if (f.kind === 'video' && f.duration) bits.push(mmss(f.duration));
    bits.push(mb(f.size));
    if (f.kind === 'pdf' && f.at > 1) bits.push('At page ' + f.at);
    if (f.kind === 'video' && f.at > 2) bits.push('At ' + mmss(f.at));
    if ((f.notes || []).length) bits.push(plural(f.notes.length, 'note'));
    return bits.join('. ');
  }
  const appName = () => document.title.split(' | ').pop() || 'Altair';
  function natural(a, b) { return a.title.localeCompare(b.title, 'en-GB', { numeric: true, sensitivity: 'base' }); }
  function shelf(files) {
    const root = M.root, body = $('#lib-body', root);
    files.sort(natural);
    const last = files.filter((f) => f.openedAt).sort((a, b) => b.openedAt - a.openedAt)[0];
    const plate = last
      ? `<section class="next lib-next" aria-labelledby="lib-next-t"><h2 id="lib-next-t">${esc(last.title)}</h2>
          <p class="mute">Where you stopped. ${esc(rowMeta(last))}</p>
          <a class="btn primary full" href="${esc(fileHref(last.id))}">${last.kind === 'pdf' ? 'Continue reading' : last.kind === 'video' ? 'Continue watching' : 'Open it again'}</a></section>`
      : files.length ? '' : `<section class="next lib-next"><p>Save your course PDFs and videos to Files on this phone first, or make them available offline in the Drive app. Then add them here.</p></section>`;
    const groups = ['pdf', 'video', 'photo'].map((k) => ({ k, list: files.filter((f) => f.kind === k) })).filter((x) => x.list.length);
    body.innerHTML = `${plate}
      <label class="btn${files.length ? '' : ' primary'} full lib-add"><input type="file" class="lib-input" multiple accept=".pdf,application/pdf,video/mp4,video/quicktime,video/*,.mp4,.mov,.m4v,image/*"><span>Add files from this phone</span></label>
      <div class="lib-prog" id="lib-prog" hidden><p class="lib-prog-t" id="lib-prog-t"></p><progress id="lib-prog-bar" max="1" value="0"></progress></div>
      <p class="note lib-say" id="lib-say" role="status" aria-live="polite"></p>
      ${groups.map((x) => `<h2>${KINDS[x.k][1]}</h2><ul class="links lib-list">${x.list.map((f) => `<li><a href="${esc(fileHref(f.id))}"><span>${esc(f.title)}<br><small class="mute">${esc(rowMeta(f))}</small></span></a></li>`).join('')}</ul>`).join('')}
      <p class="note lib-space" id="lib-space">${files.length ? `${plural(files.length, 'file')}, ${mb(files.reduce((s, f) => s + f.size, 0))} on this phone.` : ''}</p>
      <details class="lib-how"><summary class="lbl">How your library works</summary>
        <ul class="plain">
          <li>Files are copied into this app's own storage on this phone. Nothing is uploaded, synced or shared, and app updates keep them.</li>
          <li>PDFs, MP4 and MOV videos, and photos open here, offline. Each file keeps your place, your notes and its links to lessons. Try each long video once before you travel.</li>
          <li>Keep the originals in Drive or Files. If the phone runs very short of space, or Safari's website data is cleared, add them again. Your notes are only on this phone.</li>
          <li>Use the Home Screen app: Safari and the Home Screen app keep separate libraries.</li>
        </ul>
        ${files.length ? '<button type="button" class="btn full lib-wipe" id="lib-wipe">Remove every file and its notes</button>' : ''}
      </details>`;
    const inp = $('.lib-input', body);
    inp.addEventListener('click', () => { persist(); }); // a tap is the moment Safari is most willing to protect the storage
    inp.addEventListener('change', () => { const list = Array.from(inp.files || []); inp.value = ''; if (list.length) addFiles(list); });
    const wipe = $('#lib-wipe', body);
    if (wipe) twoStep(wipe, 'Tap again to remove them all', () => wipeAll());
    if (busy) progress();
    spaceLine(files);
  }
  async function spaceLine(files) {
    const el = $('#lib-space', M.root), g = M.gen;
    if (!el || !files.length) return;
    const p = persisted === null ? await persist() : persisted;
    let free = '';
    try { const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; if (e && e.quota) free = ` About ${mb(Math.max(0, e.quota - (e.usage || 0)))} more fits.`; } catch (e) { /* unknown */ }
    if (g !== M.gen || !el.isConnected) return;
    el.textContent = `${plural(files.length, 'file')}, ${mb(files.reduce((s, f) => s + f.size, 0))} on this phone. ${p ? 'Protected from clean-up.' : 'Keep the originals: the phone may clear this space if it runs short.'}${free}`;
  }
  const onShelf = () => !!(M.root && !cur && $('.lib-add', M.root) && location.hash.replace(/\/$/, '') === (M.opts.base || '#/library'));
  function say(t) { const el = $('#lib-say', M.root); if (el) el.textContent = t; }
  function progress() {
    const box = $('#lib-prog', M.root);
    if (!box) return;
    if (!busy) { box.hidden = true; return; }
    box.hidden = false;
    $('#lib-prog-t', box).textContent = `Saving ${busy.name}: ${mb(busy.done)} of ${mb(busy.total)}${busy.queue > 1 ? `. ${busy.queue - 1} more after this` : ''}`;
    const bar = $('#lib-prog-bar', box); bar.max = busy.total || 1; bar.value = busy.done;
  }
  async function addFiles(list) {
    if (busy) { say('Wait for the file being saved, then add the next ones.'); return; }
    const files = await allFiles().catch(() => []), notes = [];
    let added = 0;
    busy = { id: '', name: '', done: 0, total: 0, queue: list.length };
    for (let n = 0; n < list.length; n++) {
      const f = list[n], kind = kindOf(f);
      busy.queue = list.length - n;
      if (!kind) { notes.push(`${f.name} was not added: PDFs, videos and photos open here.`); continue; }
      if (files.some((x) => x.name === f.name && x.size === f.size)) { notes.push(`${f.name} is already in your library.`); continue; }
      const id = uid(), count = Math.max(1, Math.ceil(f.size / CHUNK));
      Object.assign(busy, { id, name: f.name, done: 0, total: f.size });
      progress();
      try {
        for (let i = 0; i < count; i++) {
          const buf = await f.slice(i * CHUNK, Math.min(f.size, (i + 1) * CHUNK)).arrayBuffer();
          await tx(['chunks'], 'readwrite', (t) => { t.objectStore('chunks').put({ k: key(id, i), buf }); });
          busy.done = Math.min(f.size, (i + 1) * CHUNK); progress();
        }
        const auto = suggest(f.name, lessonsOf()).filter((s) => s.strong).map((s) => s.id);
        const rec = { id, name: f.name, title: titleOf(f.name), kind, mime: mimeOf(f, kind), size: f.size, chunks: count, addedAt: Date.now(), openedAt: 0, at: 0, pages: 0, duration: 0, lessons: auto, notes: [] };
        await putFile(rec);
        files.push(rec); added++;
      } catch (e) {
        await dropChunks(id).catch(() => {});
        notes.push(e && e.name === 'QuotaExceededError' ? `The phone has no room for ${f.name} (${mb(f.size)}). Free some space, then add it again.` : `${f.name} could not be saved. Try again.`);
        if (e && e.name === 'QuotaExceededError') break;
      }
    }
    busy = null;
    writeLinks(files);
    if (onShelf()) {
      shelf(files);
      say([added ? `${plural(added, 'file')} added. Open one to read, take notes and link it to lessons.` : ''].concat(notes).filter(Boolean).join(' '));
    }
  }
  async function wipeAll() {
    try {
      await tx(['files', 'chunks'], 'readwrite', (t) => { t.objectStore('files').clear(); t.objectStore('chunks').clear(); });
      writeLinks([]);
      shelf([]); say('Every file and its notes were removed from this phone. The originals in Drive or Files are untouched.');
    } catch (e) { say('The phone would not remove them. Try again.'); }
  }
  // A destructive button asks twice: the first tap changes its words for four seconds.
  function twoStep(btn, ask, act) {
    const was = btn.textContent; let t = 0;
    btn.addEventListener('click', () => {
      if (btn.dataset.armed) { clearTimeout(t); delete btn.dataset.armed; btn.textContent = was; act(); return; }
      btn.dataset.armed = '1'; btn.textContent = ask;
      t = setTimeout(() => { delete btn.dataset.armed; btn.textContent = was; }, 4000);
    });
  }

  // ------------------------------------------------------------------ one file
  function renderFile(id) {
    const g = M.gen, root = M.root;
    root.innerHTML = `${backLink(M.opts.back, M.opts.base || '#/library', 'My library')}<h1>My library</h1><div id="lib-body"><p class="mute">Opening…</p></div>`;
    getFile(id).then((rec) => {
      if (g !== M.gen) return;
      if (!rec) {
        $('#lib-body', root).innerHTML = `<p>This file is no longer on this phone.</p><a class="btn full" href="${esc(M.opts.base || '#/library')}">Open My library</a>`;
        allFiles().then(writeLinks).catch(() => {});
        return;
      }
      rec.openedAt = Date.now(); putFile(rec).catch(() => {});
      cur = { rec, doc: null, task: null, urls: [], off: [], draft: '', gen: g };
      fileScreen(rec);
    }).catch(() => { if (g === M.gen) $('#lib-body', root).innerHTML = '<p>This phone would not open the library. Close the app and open it again.</p>'; });
  }
  function fileScreen(rec) {
    const root = M.root, h1 = $('h1', root);
    h1.textContent = rec.title; document.title = rec.title + ' | ' + appName();
    const meta = document.createElement('p'); meta.className = 'meta'; meta.id = 'lib-meta'; meta.textContent = rowMeta(rec);
    h1.after(meta);
    const body = $('#lib-body', root);
    body.innerHTML = `<div id="lib-view" class="lib-view lib-${rec.kind}"><p class="mute lib-wait">Opening ${esc(KINDS[rec.kind][0].toLowerCase())}…</p></div>
      <section class="lib-notes-s" aria-labelledby="lib-notes-h"><h2 id="lib-notes-h">Your notes</h2>
        <label class="lbl" for="lib-note" id="lib-note-l">A note</label>
        <textarea id="lib-note" class="lib-note" rows="3" maxlength="4000" placeholder="What to try outside, a question, a page to come back to"></textarea>
        <button type="button" class="btn full" id="lib-note-add">Keep this note</button>
        <p class="note lib-say" id="lib-note-say" role="status" aria-live="polite"></p>
        <ul class="lib-notes" id="lib-notes"></ul></section>
      <section aria-labelledby="lib-ls-h"><h2 id="lib-ls-h">Lessons</h2><div id="lib-ls"></div></section>
      <details class="lib-about"><summary class="lbl">About this file</summary><div id="lib-about"></div></details>`;
    notesUi(rec); lessonsUi(rec); aboutUi(rec);
    const v = $('#lib-view', body);
    const fail = (msg) => { if (cur && cur.rec === rec && v.isConnected) v.innerHTML = `<p class="lib-fail">${esc(msg)}</p>`; };
    if (rec.kind === 'pdf') openPdf(rec, v).catch((e) => fail(tooOld() && !(e && /^(password|missing)$/.test(e.message)) ? 'PDFs open here from iOS 18. Update the iPhone in Settings, or read this one in the Files app. Your notes and lessons below still work.' : e && e.message === 'password' ? 'This PDF is locked with a password, so it cannot open here. Remove the password in another app, then add it again.' : e && e.message === 'missing' ? 'Part of this file is missing on this phone. Remove it and add it again.' : 'This PDF could not open here. Close the app, open it again, and try once more.'));
    else if (rec.kind === 'video') { // loaded only when asked for: a video too large for the phone would close the page, and again at each reload, with its notes out of reach
      v.innerHTML = '<button type="button" class="btn primary full" id="lib-open">Open the video</button>';
      cur.play = (at) => {
        cur.play = null; v.innerHTML = '<p class="mute lib-wait">Opening video…</p>';
        openVideo(rec, v, at).catch((e) => fail(e && e.message === 'missing' ? 'Part of this video is missing on this phone. Remove it and add it again.' : 'This video could not open here. If it is long, cut it into shorter parts, or watch it in the Files app. Your notes below still work.'));
      };
      $('#lib-open', v).addEventListener('click', () => cur.play());
    }
    else openPhoto(rec, v).catch(() => fail('This photo could not be drawn here. JPEG and PNG work best.'));
    const flush = () => { if (document.visibilityState === 'hidden') keepDraft(); };
    document.addEventListener('visibilitychange', flush); cur.off.push(() => document.removeEventListener('visibilitychange', flush));
  }
  function save(rec) { return putFile(rec).catch(() => {}); }
  function setMeta(rec) { const m = $('#lib-meta', M.root); if (m) m.textContent = rowMeta(rec); }

  // ------------------------------------------------------------------ PDF (pdf.js, drawn on canvas)
  let pdfjs = null;
  // pdf.js 6.5 (legacy build) supports Safari 18 and later. An iPhone says its version as "OS 17_5"; anything else is tried.
  const tooOld = () => { const m = /\bOS (\d+)_/.exec(navigator.userAgent); return !!m && Number(m[1]) < 18; };
  function loadPdfjs() {
    if (!pdfjs) {
      pdfjs = import(HERE + 'vendor/pdf.min.js').then((lib) => { lib.GlobalWorkerOptions.workerSrc = HERE + 'vendor/pdf.worker.min.js'; return lib; })
        .catch((e) => { pdfjs = null; throw e; });
    }
    return pdfjs;
  }
  async function openPdf(rec, v) {
    const [lib, blob] = await Promise.all([loadPdfjs(), readBlob(rec)]);
    if (!cur || cur.rec !== rec) return;
    const data = new Uint8Array(await blob.arrayBuffer());
    const task = lib.getDocument({ data, useWasm: false, wasmUrl: HERE + 'vendor/', disableWorkerRendering: true, enableXfa: false, isEvalSupported: false, verbosity: 0 });
    cur.task = task;
    task.onPassword = () => { try { task.destroy(); } catch (e) { /* gone */ } };
    let doc;
    try { doc = await task.promise; } catch (e) { throw new Error(e && e.name === 'PasswordException' ? 'password' : 'pdf'); }
    if (!cur || cur.rec !== rec) { doc.destroy(); return; }
    cur.doc = doc;
    const n = doc.numPages, one = (await doc.getPage(1)).getViewport({ scale: 1 }), ratio = one.height / one.width;
    if (rec.pages !== n) { rec.pages = n; save(rec); setMeta(rec); }
    const R = cur.pdf = { n, at: Math.min(Math.max(1, rec.at || 1), n), zoom: 1, pages: [], queue: Promise.resolve() };
    v.innerHTML = `<div class="instrument lib-reader" id="lib-reader" tabindex="0" role="region" aria-label="${esc(rec.title)}, ${n} pages"><div class="lib-pages" id="lib-pages">
      ${Array.from({ length: n }, (_, i) => `<figure class="lib-pg" id="lib-p-${i + 1}" data-p="${i + 1}"><canvas width="60" height="${Math.max(1, Math.round(60 * ratio))}" role="img" aria-label="Page ${i + 1} of ${n}"></canvas><figcaption>${i + 1}</figcaption></figure>`).join('')}
      </div></div>
      <div class="lib-sheet" id="lib-jump" role="region" aria-labelledby="lib-jump-h" hidden>
        <div class="lib-sheet-top"><h2 id="lib-jump-h" tabindex="-1">Page ${R.at} of ${n}</h2><button type="button" class="btn" id="lib-close">Close</button></div>
        <label class="lbl" for="lib-pnote" id="lib-pnote-l">A note on page ${R.at}</label>
        <textarea id="lib-pnote" class="lib-note" rows="2" maxlength="4000"></textarea>
        <button type="button" class="btn full" id="lib-pnote-add">Keep this note</button>
        <p class="note" id="lib-pnote-say" role="status" aria-live="polite"></p>
        <div class="lib-go"><label class="lbl" for="lib-go-n">Go to page</label><input id="lib-go-n" type="number" inputmode="numeric" min="1" max="${n}" value="${R.at}"><button type="button" class="btn" id="lib-go">Go</button></div>
        <p class="lbl" id="lib-zoom-l">Page size</p>
        <div class="seg lib-zoom" role="group" aria-labelledby="lib-zoom-l">${[[1, 'Fit'], [1.5, '1.5x'], [2, '2x']].map(([z, l]) => `<button type="button" data-z="${z}" aria-pressed="${z === 1}">${l}</button>`).join('')}</div>
        <div id="lib-toc"></div></div>
      <div class="actionbar lib-bar"><button type="button" class="btn" id="lib-prev">Previous</button><button type="button" class="btn lib-at" id="lib-at" aria-controls="lib-jump" aria-expanded="false" aria-label="Page ${R.at} of ${n}. Note, go to page, page size">${R.at} / ${n}</button><button type="button" class="btn primary" id="lib-next">Next page</button></div>`;
    R.pages = $$('.lib-pg', v).map((fig) => ({ fig, w: 0, busy: false, failed: false }));
    const go = (p, say2) => {
      p = Math.min(n, Math.max(1, p));
      const fig = R.pages[p - 1].fig;
      window.scrollTo(0, Math.max(0, fig.getBoundingClientRect().top + window.scrollY - 12));
      R.rest = p; setAt(p);
      if (say2) { const a = $('#lib-at', v); if (a) a.focus({ preventScroll: true }); }
    };
    $('#lib-prev', v).addEventListener('click', () => go(R.at - 1, true));
    $('#lib-next', v).addEventListener('click', () => go(R.at + 1, true));
    const sheet = $('#lib-jump', v), atBtn = $('#lib-at', v);
    const sheetOpen = (on) => { // a panel above the bar: opening it never scrolls, so the page you read stays the page
      sheet.hidden = !on; atBtn.setAttribute('aria-expanded', String(on));
      if (on) { $('#lib-go-n', v).value = R.at; $('#lib-pnote-say', v).textContent = ''; $('#lib-jump-h', v).focus({ preventScroll: true }); } else if (sheet.contains(document.activeElement) || document.activeElement === document.body) atBtn.focus({ preventScroll: true });
    };
    R.sheetOpen = sheetOpen;
    atBtn.addEventListener('click', () => sheetOpen(sheet.hidden));
    $('#lib-close', v).addEventListener('click', () => sheetOpen(false));
    sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') sheetOpen(false); });
    $('#lib-pnote-add', v).addEventListener('click', () => {
      const ta = $('#lib-pnote', v);
      if (ta.value.trim()) keepNote(ta, (t) => { $('#lib-pnote-say', v).textContent = t; }); else ta.focus();
    });
    $('#lib-go', v).addEventListener('click', () => { const p = parseInt($('#lib-go-n', v).value, 10); if (p) { sheetOpen(false); go(p, true); } });
    $$('[data-z]', v).forEach((b) => b.addEventListener('click', () => {
      R.zoom = Number(b.dataset.z);
      $$('[data-z]', v).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const pages = $('#lib-pages', v); pages.classList.toggle('z15', R.zoom === 1.5); pages.classList.toggle('z2', R.zoom === 2);
      go(R.at); look(); sheetOpen(false);
    }));
    let raf = 0, saveT = 0;
    const look = () => {
      raf = 0;
      const r = $('#lib-reader', v).getBoundingClientRect(), mid = window.innerHeight / 2;
      if (sheet.hidden && r.top <= mid && r.bottom >= mid) { const p = visible(); if (p && p !== R.at) setAt(p); }
      else if (sheet.hidden && r.bottom < mid && R.at !== R.rest) setAt(R.rest); // scrolled past the pages to the notes: the place is the page you stopped on
      draw();
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(look); };
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    cur.off.push(() => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); clearTimeout(saveT); });
    function setAt(p) {
      R.at = p;
      const a = $('#lib-at', v); if (a) { a.textContent = `${p} / ${n}`; a.setAttribute('aria-label', `Page ${p} of ${n}. Note, go to page, page size`); }
      const h = $('#lib-jump-h', v), nl = $('#lib-pnote-l', v); if (h) h.textContent = `Page ${p} of ${n}`; if (nl) nl.textContent = `A note on page ${p}`;
      const pv = $('#lib-prev', v), nx = $('#lib-next', v); if (pv) pv.disabled = p <= 1; if (nx) nx.disabled = p >= n;
      noteLabel();
      clearTimeout(saveT); saveT = setTimeout(() => { R.rest = p; if (rec.at !== p) { rec.at = p; save(rec); setMeta(rec); } }, 800);
    }
    function visible() { // the page that fills most of the screen
      const H = window.innerHeight; let best = 0, most = 0;
      for (let i = 0; i < n; i++) {
        const r = R.pages[i].fig.getBoundingClientRect();
        if (r.bottom < 0) continue; if (r.top > H) break;
        const seen = Math.min(r.bottom, H) - Math.max(r.top, 0);
        if (seen > most) { most = seen; best = i + 1; }
      }
      return best;
    }
    function draw() {
      const want = Math.round($('#lib-reader', v).clientWidth * R.zoom);
      R.pages.forEach((pg, i) => { if (Math.abs(i + 1 - R.at) > KEEP + 1 && pg.w) release(pg); });
      [0, 1, -1, 2, -2].forEach((d) => { const p = R.at + d; if (p >= 1 && p <= n) { const pg = R.pages[p - 1]; if (!pg.busy && pg.w !== want && !pg.failed) paint(p, pg, want); } });
    }
    function release(pg) { // a page far away keeps only its shape
      const c = $('canvas', pg.fig), small = document.createElement('canvas');
      small.width = 60; small.height = Math.max(1, Math.round(60 * (c.height / c.width || ratio)));
      ['role', 'aria-label'].forEach((a) => small.setAttribute(a, c.getAttribute(a)));
      c.width = 0; c.height = 0; c.replaceWith(small); pg.w = 0;
    }
    function paint(p, pg, want) {
      pg.busy = true;
      R.queue = R.queue.then(async () => {
        if (!cur || cur.doc !== doc || Math.abs(p - R.at) > KEEP + 1) return;
        const page = await doc.getPage(p), base = page.getViewport({ scale: 1 });
        let scale = (want * Math.min(window.devicePixelRatio || 1, 2.5)) / base.width;
        const area = base.width * base.height * scale * scale; if (area > MAXPX) scale *= Math.sqrt(MAXPX / area);
        const vp = page.getViewport({ scale }), c = document.createElement('canvas');
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        await page.render({ canvas: c, viewport: vp }).promise;
        if (!cur || cur.doc !== doc) { c.width = 0; c.height = 0; return; }
        const old = $('canvas', pg.fig);
        ['role', 'aria-label'].forEach((a) => c.setAttribute(a, old.getAttribute(a)));
        old.width = 0; old.height = 0; old.replaceWith(c); pg.w = want;
      }).catch(() => { pg.failed = true; const cap = $('figcaption', pg.fig); if (cap) cap.textContent = `${p}. This page could not be drawn.`; })
        .then(() => { pg.busy = false; });
    }
    toc(doc, v, go);
    R.rest = R.at; setAt(R.at);
    if (R.at > 1 && window.scrollY < 80) requestAnimationFrame(() => go(R.at)); else look();
    requestAnimationFrame(look);
  }
  async function toc(doc, v, go) {
    const box = $('#lib-toc', v);
    try {
      const out = (await doc.getOutline()) || [];
      const rows = [];
      for (const o of out.slice(0, 60)) {
        let dest = o.dest;
        if (typeof dest === 'string') dest = await doc.getDestination(dest);
        if (!Array.isArray(dest) || !dest[0]) continue;
        const p = typeof dest[0] === 'number' ? dest[0] + 1 : (await doc.getPageIndex(dest[0])) + 1;
        rows.push([o.title, p]);
      }
      if (!rows.length || !box.isConnected) return;
      box.innerHTML = `<ul class="links lib-toc">${rows.map(([t, p]) => `<li><button type="button" data-p="${p}"><span>${esc(t)}<br><small class="mute">Page ${p}</small></span></button></li>`).join('')}</ul>`;
      box.insertAdjacentHTML('afterbegin', '<p class="lbl">Contents</p>');
      $$('[data-p]', box).forEach((b) => b.addEventListener('click', () => { if (cur && cur.pdf && cur.pdf.sheetOpen) cur.pdf.sheetOpen(false); go(Number(b.dataset.p), true); }));
    } catch (e) { /* no contents in this PDF */ }
  }

  // ------------------------------------------------------------------ video (blob: URL; the CSP must allow media-src blob:)
  async function openVideo(rec, v, at) {
    const blob = await readBlob(rec);
    if (!cur || cur.rec !== rec) return;
    const url = URL.createObjectURL(blob); cur.urls.push(url);
    v.innerHTML = '<div class="instrument lib-player"><video class="lib-video-el" controls playsinline preload="metadata"></video></div>';
    const vid = $('video', v);
    let blocked = false, last = 0;
    const policy = (e) => { if (/^blob/.test(e.blockedURI || '') && /media-src|default-src/.test(e.violatedDirective || e.effectiveDirective || '')) blocked = true; };
    document.addEventListener('securitypolicyviolation', policy);
    cur.off.push(() => { document.removeEventListener('securitypolicyviolation', policy); try { vid.pause(); } catch (e) { /* gone */ } if (vid.currentTime > 2) { rec.at = vid.currentTime; save(rec); } vid.removeAttribute('src'); try { vid.load(); } catch (e) { /* gone */ } });
    vid.addEventListener('loadedmetadata', () => {
      if (at != null) vid.currentTime = at; else if (rec.at > 2 && rec.at < vid.duration - 5) vid.currentTime = rec.at;
      if (isFinite(vid.duration) && Math.round(vid.duration) !== Math.round(rec.duration || 0)) { rec.duration = vid.duration; save(rec); setMeta(rec); }
    });
    vid.addEventListener('timeupdate', () => { if (!cur || cur.rec !== rec) return; noteLabel(); if (Math.abs(vid.currentTime - last) > 5) { last = vid.currentTime; rec.at = vid.currentTime; save(rec); } });
    vid.addEventListener('pause', () => { if (!cur || cur.rec !== rec) return; /* a removed file must not be saved again */ rec.at = vid.currentTime; save(rec); setMeta(rec); });
    vid.addEventListener('error', () => {
      setTimeout(() => {
        if (!v.isConnected) return;
        const p = document.createElement('p'); p.className = 'lib-fail';
        p.textContent = blocked ? 'Videos need the next update of this app to play here. Your video is safe on this phone; your notes and lesson links work now.'
          : 'This video could not open here. If it is long, cut it into shorter parts, or watch it in the Files app. Your notes below still work.';
        v.appendChild(p);
      }, 50);
    });
    vid.src = url; vid.focus({ preventScroll: true });
    cur.video = vid;
  }

  // ------------------------------------------------------------------ photo (drawn on canvas, no blob: URL needed)
  async function openPhoto(rec, v) {
    const blob = await readBlob(rec);
    if (!cur || cur.rec !== rec) return;
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', rec.title);
    v.innerHTML = '<figure class="instrument lib-photo"></figure>';
    $('figure', v).appendChild(c);
  }

  // ------------------------------------------------------------------ notes
  function where() { // where a new note belongs: the page you read or the second you watch
    if (!cur) return {};
    if (cur.pdf) return { page: cur.pdf.at };
    if (cur.video && cur.video.currentTime > 1) return { t: Math.round(cur.video.currentTime) };
    return {};
  }
  const whereText = (w) => (w.page ? `Page ${w.page}` : w.t != null ? `At ${mmss(w.t)}` : '');
  function noteLabel() { const l = $('#lib-note-l', M.root), w = where(); if (l) l.textContent = w.page ? `A note on page ${w.page}` : w.t != null ? `A note at ${mmss(w.t)}` : 'A note'; }
  const drafts = {}; // notes the phone refused while their file was being left: back in the box when it is opened again
  function keepDraft() { ['#lib-pnote', '#lib-note'].forEach((q) => { const ta = $(q, M.root); if (cur && ta) keepNote(ta); }); }
  // The box is emptied at once, so a note is never kept twice; if the phone refuses it, the words go back into the box.
  function keepNote(ta, say) {
    const text = ta.value.trim(), id = cur.rec.id;
    if (!text) return;
    ta.value = '';
    addNote(text).then((n) => { if (say && ta.isConnected) say(n.page ? `Kept with page ${n.page}.` : 'Kept.'); }, (e) => {
      if (ta.isConnected && !ta.value) ta.value = text; else drafts[id] = text;
      if (say && ta.isConnected) say(e && e.name === 'QuotaExceededError' ? 'The phone has no room for this note. Free some space, then keep it again.' : 'This note was not saved. Keep it again.');
    });
  }
  function addNote(text) {
    const rec = cur.rec, n = Object.assign({ id: 'n' + Date.now().toString(36), text, at: Date.now() }, where());
    const show = () => { if (cur && cur.rec === rec) { setMeta(rec); drawNotes(rec); } };
    rec.notes = [n].concat(rec.notes || []);
    return putFile(rec).then(() => { show(); return n; }, (e) => { rec.notes = rec.notes.filter((x) => x !== n); show(); throw e; });
  }
  function notesUi(rec) {
    const ta = $('#lib-note', M.root);
    $('#lib-note-add', M.root).addEventListener('click', () => { if (ta.value.trim()) keepNote(ta, (t) => { $('#lib-note-say', M.root).textContent = t; }); ta.focus({ preventScroll: true }); });
    if (drafts[rec.id]) { ta.value = drafts[rec.id]; delete drafts[rec.id]; }
    drawNotes(rec);
  }
  function drawNotes(rec) {
    const ul = $('#lib-notes', M.root);
    if (!ul) return;
    const list = rec.notes || [];
    ul.innerHTML = list.map((x) => `<li data-n="${esc(x.id)}"><p class="lib-note-h">${whereText(x) ? `<button type="button" class="lib-to" data-page="${x.page || ''}" data-t="${x.t != null ? x.t : ''}">${esc(whereText(x))}</button>` : ''}<span class="mute">${esc(day(x.at))}</span></p>
      <p class="lib-note-t">${esc(x.text)}</p><button type="button" class="lib-del">Delete</button></li>`).join('');
    $$('.lib-to', ul).forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.page && cur && cur.pdf) { const fig = $('#lib-p-' + b.dataset.page, M.root); if (fig) window.scrollTo(0, fig.getBoundingClientRect().top + window.scrollY - 12); }
      else if (b.dataset.t !== '' && cur && cur.video) { cur.video.currentTime = Number(b.dataset.t); cur.video.scrollIntoView({ block: 'center' }); }
      else if (b.dataset.t !== '' && cur && cur.play) { cur.play(Number(b.dataset.t)); $('#lib-view', M.root).scrollIntoView({ block: 'center' }); }
    }));
    $$('.lib-del', ul).forEach((b) => twoStep(b, 'Tap again to delete', () => {
      const id = b.closest('li').dataset.n; rec.notes = (rec.notes || []).filter((x) => x.id !== id); save(rec); setMeta(rec); drawNotes(rec);
    }));
  }

  // ------------------------------------------------------------------ lessons
  function lessonsUi(rec) {
    const box = $('#lib-ls', M.root), all = lessonsOf();
    if (!box) return;
    if (!all.length) { box.innerHTML = '<p class="note">Lessons appear here once the course has loaded.</p>'; return; }
    const linked = (rec.lessons || []).map(lessonBy).filter(Boolean);
    const sug = suggest(rec.name, all).filter((s) => (rec.lessons || []).indexOf(s.id) < 0).map((s) => lessonBy(s.id)).filter(Boolean);
    box.innerHTML = `<div id="lib-linked"></div>
      <details class="lib-pick"${linked.length ? '' : ' open'}><summary class="lbl">${linked.length ? 'Change the lessons' : 'Link lessons'}</summary>
        ${sug.length ? `<p class="lbl lib-sub">Suggested from the file name</p><ul class="lib-choices">${sug.map((l) => choice(l, false)).join('')}</ul>` : ''}
        ${linked.length ? `<p class="lbl lib-sub">Linked now</p><ul class="lib-choices">${linked.map((l) => choice(l, true)).join('')}</ul>` : ''}
        <label class="lbl lib-sub" for="lib-q">Find a lesson</label><input id="lib-q" class="lib-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="A word from its title">
        <ul class="lib-choices" id="lib-found"></ul></details>`;
    const found = $('#lib-found', box), q = $('#lib-q', box);
    const bind = (el) => $$('button[data-l]', el).forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.l, onNow = b.getAttribute('aria-pressed') !== 'true';
      rec.lessons = (rec.lessons || []).filter((x) => x !== id); if (onNow) rec.lessons.push(id);
      $$(`button[data-l="${CSS.escape(id)}"]`, box).forEach((x) => x.setAttribute('aria-pressed', String(onNow)));
      linkedUi(rec);
      save(rec).then(() => allFiles()).then(writeLinks).catch(() => {});
    }));
    q.addEventListener('input', () => {
      const w = q.value.trim().toLowerCase();
      if (w.length < 2) { found.innerHTML = ''; return; }
      const hits = all.filter((l) => (l.title + ' ' + (l.chapter || '')).toLowerCase().indexOf(w) >= 0).slice(0, 30);
      found.innerHTML = hits.length ? hits.map((l) => choice(l, (rec.lessons || []).indexOf(l.id) >= 0)).join('') : '<li class="note">No lesson has that word in its title.</li>';
      bind(found);
    });
    bind(box);
    linkedUi(rec);
  }
  function linkedUi(rec) { // the lessons this file belongs with, as rows that open them
    const el = $('#lib-linked', M.root);
    if (!el) return;
    const linked = (rec.lessons || []).map(lessonBy).filter(Boolean);
    el.innerHTML = linked.length
      ? `<ul class="links lib-linked">${linked.map((l) => `<li><a href="#/lesson/${esc(l.id)}"><span>${esc(l.title)}<br><small class="mute">${esc(l.chapter || '')}</small></span></a></li>`).join('')}</ul>
        <p class="note">Each of these lessons shows this file under "In your library".</p>`
      : '<p class="note">Link this file to the lessons it belongs with. Each lesson then shows it under "In your library".</p>';
  }
  function choice(l, onNow) { return `<li><button type="button" class="lib-choice" data-l="${esc(l.id)}" aria-pressed="${onNow}"><span class="box" aria-hidden="true"></span><span>${esc(l.title)}<br><small class="mute">${esc(l.chapter || '')}</small></span></button></li>`; }

  // ------------------------------------------------------------------ about, rename, remove
  function aboutUi(rec) {
    const box = $('#lib-about', M.root);
    if (!box) return;
    box.innerHTML = `<table class="lib-facts"><tbody>
        <tr><th scope="row">File</th><td>${esc(rec.name)}</td></tr><tr><th scope="row">Added</th><td>${esc(day(rec.addedAt))}</td></tr></tbody></table>
      <label class="lbl" for="lib-name">Name in your library</label><input id="lib-name" class="lib-q" type="text" maxlength="120" value="${esc(rec.title)}">
      <button type="button" class="btn full" id="lib-rename">Save the name</button>
      <p class="note lib-gone">Removing it here also deletes its notes. The original in Drive or Files stays.</p>
      <button type="button" class="btn full lib-remove" id="lib-remove">Remove from this phone</button>`;
    $('#lib-rename', box).addEventListener('click', () => {
      const t = $('#lib-name', box).value.trim(); if (!t) return;
      rec.title = t; save(rec).then(() => allFiles()).then(writeLinks).catch(() => {});
      const h1 = $('h1', M.root); if (h1) h1.textContent = t; document.title = t + ' | ' + appName();
    });
    twoStep($('#lib-remove', box), 'Tap again to remove it', () => {
      const id = rec.id; ['#lib-note', '#lib-pnote'].forEach((q) => { const ta = $(q, M.root); if (ta) ta.value = ''; });
      teardown();
      removeFile(id).then(() => allFiles()).then((files) => { writeLinks(files); location.hash = M.opts.base || '#/library'; })
        .catch(() => { location.hash = M.opts.base || '#/library'; });
    });
  }

  // ------------------------------------------------------------------ leaving a file
  function teardown() {
    if (!cur) return;
    const c = cur;
    try { keepDraft(); } catch (e) { /* gone */ }
    cur = null;
    c.off.forEach((f) => { try { f(); } catch (e) { /* gone */ } });
    if (c.pdf) c.pdf.pages.forEach((pg) => { const cv = pg.fig.querySelector('canvas'); if (cv) { cv.width = 0; cv.height = 0; } });
    if (c.pdf && c.rec.at !== c.pdf.at) { c.rec.at = c.pdf.at; save(c.rec); }
    try { if (c.doc) c.doc.destroy(); else if (c.task) c.task.destroy(); } catch (e) { /* gone */ }
    c.urls.forEach((u) => URL.revokeObjectURL(u));
  }

  window.PocketLibrary = { mount, unmount, version: '1.0.0', _suggest: suggest };
})();
