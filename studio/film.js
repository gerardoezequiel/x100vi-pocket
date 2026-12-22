/* Altair, make studio: from pictures and one sound to a film, on the phone, with the phone's own encoders. No library, no network.
 *   PocketFilm.how()                    'codecs' (iOS 26: exact), 'recorder' (older: it plays once while it records), 'frames' (neither)
 *   PocketFilm.make(paintAt, o)         o: { W, H, fps, dur, audio: AudioBuffer | null, s0, end, peak, onProgress(0..1), signal } -> Promise<Blob>
 * paintAt(ctx, seconds) draws one moment. The sound is cut from s0, brought to one loudness and faded. */
(function (root) {
  'use strict';
  var SR = 48000, PRIME = 2112;   // Apple's AAC encoder puts 2112 silent samples first; the edit list in the file skips them

  function how() {
    if (typeof VideoEncoder === 'function' && typeof AudioEncoder === 'function' && typeof VideoFrame === 'function') return 'codecs';
    if (typeof MediaRecorder === 'function' && HTMLCanvasElement.prototype.captureStream && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/mp4')) return 'recorder';
    return 'frames';
  }
  function stop(o) { if (o.signal && o.signal.aborted) throw new DOMException('Stopped', 'AbortError'); }
  // Lets the screen breathe. A message, not a timer: browsers slow timers down to one a second when they think nobody looks.
  var bell = null, waiting = [];
  function rest() { if (!bell) { bell = new MessageChannel(); bell.port1.onmessage = function () { var w = waiting; waiting = []; w.forEach(function (r) { r(); }); }; } return new Promise(function (r) { waiting.push(r); bell.port2.postMessage(0); }); }
  // Safari gives the whole ES descriptor, Chrome only the part a file needs: that part has tag 5.
  function asc(d) { if (d[0] !== 3) return d; var i = 0, tag, n; while (i < d.length) { tag = d[i++]; n = 0; do { n = n << 7 | d[i] & 127; } while (d[i++] & 128); if (tag === 5) return d.slice(i, i + n); i += tag === 3 ? 3 : tag === 4 ? 13 : n; } return d; }

  // ------------------------------------------------------------------ the sound, cut and levelled: mono, 48 kHz
  function gain(peak) { return Math.min(4, 0.89 / Math.max(0.02, peak || 1)); }
  function shape(g, t0, dur, peak) { var v = gain(peak); g.setValueAtTime(0, t0); g.linearRampToValueAtTime(v, t0 + 0.03); g.setValueAtTime(v, t0 + Math.max(0.05, dur - 1.1)); g.linearRampToValueAtTime(0, t0 + dur); }
  function cut(o) {
    var n = Math.ceil(o.dur * SR), C = root.OfflineAudioContext || root.webkitOfflineAudioContext, ac = new C(1, n, SR), s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = o.audio; s.connect(g); g.connect(ac.destination); shape(g.gain, 0, o.dur, o.peak); s.start(0, o.s0 || 0, o.dur);
    return ac.startRendering().then(function (b) { return b.getChannelData(0); });
  }

  // ------------------------------------------------------------------ MP4: only the boxes a player needs
  function u8(n) { return [n & 255]; } function u16(n) { return [n >> 8 & 255, n & 255]; } function u32(n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }
  function str(s) { return Array.prototype.map.call(s, function (c) { return c.charCodeAt(0); }); }
  function flat(a) { var n = 0, o, at = 0; a.forEach(function (x) { n += x.length; }); o = new Uint8Array(n); a.forEach(function (x) { o.set(x, at); at += x.length; }); return o; }
  function box(t) { var b = flat(Array.prototype.slice.call(arguments, 1)); return flat([u32(b.length + 8), str(t), b]); }
  function full(t, v, fl) { return box.apply(null, [t, [v, fl >> 16 & 255, fl >> 8 & 255, fl & 255]].concat(Array.prototype.slice.call(arguments, 3))); }
  var UNIT = [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 64, 0, 0, 0];
  function zeros(n) { return new Uint8Array(n); }
  function desc(tag, body) { var n = body.length; return flat([[tag, 0x80 | n >> 21 & 127, 0x80 | n >> 14 & 127, 0x80 | n >> 7 & 127, n & 127], body]); }
  function esds(asc, rate) { return full('esds', 0, 0, desc(3, flat([u16(0), [0], desc(4, flat([[0x40, 0x15, 0, 0, 0], u32(rate), u32(rate), desc(5, asc)])), desc(6, [2])]))); }
  // t: { id, kind, scale, w, h, entry, samples: [{ size, dur, key }], chunks: [{ at, n }], skip, play (in 1/1000 s) }
  function trak(t) {
    var total = t.samples.reduce(function (a, s) { return a + s.dur; }, 0), v = t.kind === 'v', runs = [], sc = [], keys = [];
    t.samples.forEach(function (s, i) { var l = runs[runs.length - 1]; if (l && l[1] === s.dur) l[0]++; else runs.push([1, s.dur]); if (s.key) keys.push(i + 1); });
    t.chunks.forEach(function (c, i) { var l = sc[sc.length - 1]; if (!l || l[1] !== c.n) sc.push([i + 1, c.n]); });
    var list = function (a, f) { return flat([u32(a.length)].concat(a.map(f))); };
    var stbl = [full('stsd', 0, 0, u32(1), t.entry), full('stts', 0, 0, list(runs, function (r) { return flat([u32(r[0]), u32(r[1])]); })), full('stsc', 0, 0, list(sc, function (r) { return flat([u32(r[0]), u32(r[1]), u32(1)]); })),
      full('stsz', 0, 0, u32(0), list(t.samples, function (s) { return u32(s.size); })), full('stco', 0, 0, list(t.chunks, function (c) { return u32(c.at); }))];
    if (v) stbl.push(full('stss', 0, 0, list(keys, u32)));
    return box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(t.id), u32(0), u32(t.play), zeros(8), u16(0), u16(0), u16(v ? 0 : 0x100), u16(0), UNIT, u32(v ? t.w * 65536 : 0), u32(v ? t.h * 65536 : 0)),
      box('edts', full('elst', 0, 0, u32(1), u32(t.play), u32(t.skip || 0), u16(1), u16(0))),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(t.scale), u32(total), u16(0x55C4), u16(0)), full('hdlr', 0, 0, u32(0), str(v ? 'vide' : 'soun'), zeros(12), str(v ? 'Video\0' : 'Sound\0')),
        box('minf', v ? full('vmhd', 0, 1, zeros(8)) : full('smhd', 0, 0, zeros(4)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), box.apply(null, ['stbl'].concat(stbl)))));
  }
  function mp4(V, A, o) {
    // the data in turns of about one second, so that a player never has to look far ahead
    var order = [], vi = 0, ai = 0, sec = 0, tracks = [V].concat(A ? [A] : []); tracks.forEach(function (t) { t.chunks = []; });
    var take = function (t, i, until) { var n = 0, at = i; while (at < t.samples.length && t.samples[at].at < until) { n++; at++; } if (n) order.push({ t: t, from: i, n: n }); return at; };
    while (vi < V.samples.length || (A && ai < A.samples.length)) { sec++; vi = take(V, vi, sec); if (A) ai = take(A, ai, sec); if (sec > 3600) break; }
    order.forEach(function (c) { c.c = { at: 0, n: c.n }; c.t.chunks.push(c.c); });
    var ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), moov = function () { return box.apply(null, ['moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(Math.round(o.dur * 1000)), u32(65536), u16(256), zeros(10), UNIT, zeros(24), u32(3))].concat(tracks.map(trak))); };
    var at = ftyp.length + moov().length + 8, parts = [], size = 0;                 // the header's length does not depend on the numbers in it
    order.forEach(function (c) { c.c.at = at + size; for (var i = c.from; i < c.from + c.n; i++) { parts.push(c.t.samples[i].buf); size += c.t.samples[i].size; } });
    return new Blob([ftyp, moov(), flat([u32(size + 8), str('mdat')])].concat(parts), { type: 'video/mp4' });
  }

  // ------------------------------------------------------------------ 1: exact, as fast as the phone can
  async function codecs(paintAt, o) {
    var fps = o.fps || 30, n = Math.round(o.dur * fps), k = document.createElement('canvas'), c, V = [], A = [], vd = null, ad = null, bad = null, i;
    var fail = function (e) { bad = bad || e; }; k.width = o.W; k.height = o.H; c = k.getContext('2d', { alpha: false });
    var keep = function (L, scale) { return function (ch) { var b = new Uint8Array(ch.byteLength); ch.copyTo(b); L.push({ buf: b, size: b.length, at: ch.timestamp / 1e6, key: ch.type === 'key', dur: scale }); }; };
    var cfg = { width: o.W, height: o.H, bitrate: o.bitrate || 9e6, framerate: fps, avc: { format: 'avc' } }, ok = null, names = ['avc1.640028', 'avc1.4d0028', 'avc1.42E028'];
    for (i = 0; i < names.length && !ok; i++) { var r = await VideoEncoder.isConfigSupported(Object.assign({ codec: names[i] }, cfg)).catch(function () { return {}; }); if (r.supported) ok = names[i]; }
    if (!ok) throw new Error('No H.264 encoder');
    var pcm = o.audio ? await cut(o) : null, ve, ae;
    try {
      if (pcm) {
        var take = keep(A, 1024); ae = new AudioEncoder({ output: function (ch, m) { if (m && m.decoderConfig && m.decoderConfig.description) ad = new Uint8Array(m.decoderConfig.description.slice ? m.decoderConfig.description.slice(0) : m.decoderConfig.description); take(ch); }, error: fail });
        ae.configure({ codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 1, bitrate: 128000 });
        var pad = new Float32Array(pcm.length + PRIME); pad.set(pcm);                // so the last moment comes out of the encoder too
        for (i = 0; i < pad.length; i += 4800) { var part = pad.subarray(i, Math.min(pad.length, i + 4800)), d = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(i / SR * 1e6), data: new Float32Array(part) }); ae.encode(d); d.close(); }
        await ae.flush();
      }
      var take2 = keep(V, 1); ve = new VideoEncoder({ output: function (ch, m) { if (m && m.decoderConfig && m.decoderConfig.description) { var x = m.decoderConfig.description; vd = new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x.slice(0)); } take2(ch); }, error: fail });
      ve.configure(Object.assign({ codec: ok }, cfg));
      for (i = 0; i < n; i++) {
        stop(o); if (bad) throw bad; paintAt(c, i / fps); var f = new VideoFrame(k, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) });
        ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); if (i % 6 === 0) { if (o.onProgress) o.onProgress(i / n); await rest(); }
        while (ve.encodeQueueSize > 6) { stop(o); if (bad) throw bad; await rest(); }
      }
      await ve.flush(); if (bad) throw bad;
    } finally { [ve, ae].forEach(function (e) { if (e && e.state !== 'closed') try { e.close(); } catch (x) { /* already closed */ } }); }
    if (!V.length || !vd || (pcm && (!A.length || !ad))) throw new Error('The encoder gave nothing back');
    V.sort(function (a, b) { return a.at - b.at; }); A.forEach(function (s, q) { s.at = q * 1024 / SR; });
    var play = Math.round(o.dur * 1000), avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(o.W), u16(o.H), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), [255, 255], box('avcC', vd), box('colr', str('nclx'), u16(1), u16(1), u16(1), [0]));
    var mp4a = ad ? box('mp4a', zeros(6), u16(1), zeros(8), u16(1), u16(16), u32(0), u32(SR * 65536), esds(asc(ad), 128000)) : null;
    if (o.onProgress) o.onProgress(1);
    return mp4({ id: 1, kind: 'v', scale: fps, w: o.W, h: o.H, entry: avc1, samples: V, play: play }, ad ? { id: 2, kind: 'a', scale: SR, entry: mp4a, samples: A, skip: PRIME, play: play } : null, o);
  }

  // ------------------------------------------------------------------ 2: it plays once, and is recorded while it plays
  async function recorder(paintAt, o) {
    var k = document.createElement('canvas'), c, ac, src, lock = null, bits = [], rec, raf = 0; k.width = o.W; k.height = o.H; c = k.getContext('2d', { alpha: false }); paintAt(c, 0);
    var st = k.captureStream(o.fps || 30), t0;
    try { if (navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch (e) { /* it only keeps the screen on */ }
    try {
      if (o.audio) { ac = new (root.AudioContext || root.webkitAudioContext)(); await ac.resume(); var out = ac.createMediaStreamDestination(), g = ac.createGain(); var hush = ac.createConstantSource(); hush.offset.value = 0; hush.connect(out); hush.start(); src = ac.createBufferSource(); src.buffer = o.audio; src.connect(g); g.connect(out); out.stream.getAudioTracks().forEach(function (t) { st.addTrack(t); }); }
      rec = new MediaRecorder(st, { mimeType: 'video/mp4', videoBitsPerSecond: 9e6, audioBitsPerSecond: 128000 });
      return await new Promise(function (res, rej) {
        rec.ondataavailable = function (e) { if (e.data && e.data.size) bits.push(e.data); }; rec.onerror = function (e) { rej(e.error || new Error('Recording stopped')); };
        rec.onstop = function () { cancelAnimationFrame(raf); if (o.signal && o.signal.aborted) rej(new DOMException('Stopped', 'AbortError')); else if (!bits.length) rej(new Error('Nothing was recorded')); else res(new Blob(bits, { type: 'video/mp4' })); };
        // Picture and sound both run before the recorder does, on one clock: started later, the sound lands half a second early.
        var now = function () { return ac ? ac.currentTime : performance.now() / 1000; }, n = 0, halt = function () { try { rec.stop(); } catch (e) { /* stopped */ } };
        rec.onstart = function () { t0 = now() + 0.1; if (src) { shape(g.gain, t0, o.dur, o.peak); src.start(t0, o.s0 || 0, o.dur); } };
        var step = function () {
          var t = t0 == null ? 0 : now() - t0; if (document.hidden) { rej(new Error('Keep this screen open until it is done')); if (rec.state !== 'inactive') halt(); return; }
          if (o.signal && o.signal.aborted) { if (rec.state === 'inactive') rej(new DOMException('Stopped', 'AbortError')); else halt(); return; } if (t >= o.dur) { halt(); return; }
          paintAt(c, Math.max(0, t)); if (o.onProgress) o.onProgress(Math.max(0, t) / o.dur); if (++n === 4) rec.start(); raf = requestAnimationFrame(step);
        };
        step();
      });
    } finally { cancelAnimationFrame(raf); st.getTracks().forEach(function (t) { t.stop(); }); if (ac) ac.close(); if (lock) lock.release().catch(function () {}); }
  }

  function make(paintAt, o) {
    var w = o.how || how(); if (w === 'frames') return Promise.reject(new Error('No encoder'));
    if (w === 'recorder') return recorder(paintAt, o);
    return codecs(paintAt, o);
  }

  // ------------------------------------------------------------------ the same film on the screen, with sound. Returns stop().
  function play(paintNow, o) {
    var ac = null, raf = 0, t0 = 0, over = false, src;
    var end = function (whole) { if (over) return; over = true; cancelAnimationFrame(raf); if (src) try { src.stop(); } catch (e) { /* not started */ } if (ac) ac.close(); if (o.onEnd) o.onEnd(!!whole); };
    var step = function () { if (over) return; var t = ac ? ac.currentTime - t0 : performance.now() / 1000 - t0; if (t >= o.dur) { paintNow(o.dur - 0.001); end(true); return; } if (t >= 0) paintNow(t); raf = requestAnimationFrame(step); };
    if (o.audio) { ac = new (root.AudioContext || root.webkitAudioContext)(); src = ac.createBufferSource(); var g = ac.createGain(); src.buffer = o.audio; src.connect(g); g.connect(ac.destination); ac.resume().then(function () { if (over) return; t0 = ac.currentTime + 0.06; shape(g.gain, t0, o.dur, o.peak); src.start(t0, o.s0 || 0, o.dur); step(); }, end); }
    else { t0 = performance.now() / 1000; step(); }
    return end;
  }
  root.PocketFilm = { how: how, make: make, play: play };
})(window);
