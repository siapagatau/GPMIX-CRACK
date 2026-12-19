// 1.0.3 (LIST 180, experiment): PCM leaves the page WITHOUT its main thread: audio worklet -> (MessagePort) -> this Worker -> fetch that the
// app answers itself (BrowserService.gpkRequest; it never goes to the network). One request at a time (order kept); what piles up meanwhile
// goes in the next one. browser_limiter.js is put in front of this file by the app. Any failure: {fail} and the hook goes back to the old path.
(function () {
  var rate = 48000, src = 0, queue = [], busy = false, dead = false, lim = null;
  var MAXQ = 80, BATCH = 40, base = self.location.origin;
  function fail(why) { if (dead) return; dead = true; queue = []; self.postMessage({ fail: why }); }
  function req(path) {
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, 5000);
    return fetch(base + path, { cache: 'no-store', signal: ac.signal }).then(function (r) { return r.text(); })
      .then(function (x) { clearTimeout(t); if (x !== 'gpk1') throw new Error('reply'); }, function (e) { clearTimeout(t); throw e; });
  }
  function pack(batch) {
    var n = 0, k, i; for (k = 0; k < batch.length; k++) n += batch[k][0].length;
    var buf = new ArrayBuffer(8 + n * 4), dv = new DataView(buf); dv.setInt32(0, rate, true); dv.setInt32(4, src, true);
    var p = new Int16Array(buf, 8, n * 2), w = 0;
    for (k = 0; k < batch.length; k++) { var l = batch[k][0], r = batch[k][1];
      for (i = 0; i < l.length; i++) { var a = l[i], c = r[i]; a = a > 1 ? 1 : a < -1 ? -1 : a; c = c > 1 ? 1 : c < -1 ? -1 : c; p[w++] = a * 32767; p[w++] = c * 32767; } }
    var s = '', b = new Uint8Array(buf); for (i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function pump() {
    if (busy || dead || !queue.length) return;
    busy = true;
    req('/__gpk_pcm?d=' + pack(queue.splice(0, BATCH))).then(function () { busy = false; pump(); }, function () { fail('kirim'); });
  }
  function take(l, r) {
    if (dead) return;
    var o = lim.take(performance.now(), l, r, 128); if (o[0].length === 0) return;
    queue.push(o); if (queue.length > MAXQ) queue.shift();
    pump();
  }
  self.onmessage = function (e) {
    var d = e.data || {}; if (!d['in']) return;
    rate = d.rate; src = d.src; lim = new GpkLimiter(rate, 1.0);
    d['in'].onmessage = function (m) { take(m.data.l, m.data.r); };
  };
  req('/__gpk_ping').then(function () { self.postMessage({ ready: 1 }); }, function () { fail('ping'); });
})();
