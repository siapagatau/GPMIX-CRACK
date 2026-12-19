// LIST 510: microphone for web pages (voice search, e.g. the YouTube mic button). The WebView's own capture follows the USB interface and hears
// nothing, so audio-only getUserMedia is answered with the phone's built-in microphone, read by the app (BrowserService.gpkRequest /__gpk_mic).
// Any failure before the first sound: the original getUserMedia is used. Video requests are never touched.
(function () {
  if (window.__gpkMic || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  window.__gpkMic = 1;
  var orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices), base = location.origin, RATE = 48000;
  function wantsAudioOnly(c) { return c && c.audio && !c.video; }
  function fake() {
    return fetch(base + '/__gpk_mic?go=1', { cache: 'no-store' }).then(function (r) {
      if (!r.ok || String(r.headers.get('content-type')).indexOf('octet-stream') < 0) throw new Error('mic');
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC({ sampleRate: RATE }), dest = ac.createMediaStreamDestination();
      var next = 0, dead = false, timer = 0;
      function play(buf) {
        var n = buf.byteLength >> 1; if (n < 1) return;
        var s = new Int16Array(buf, 0, n), ab = ac.createBuffer(1, n, RATE), d = ab.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = s[i] / 32768;
        var src = ac.createBufferSource(); src.buffer = ab; src.connect(dest);
        var t = ac.currentTime; if (next < t + 0.02) next = t + 0.08; if (next > t + 0.6) next = t + 0.08;
        src.start(next); next += ab.duration;
      }
      function poll() {
        if (dead) return;
        fetch(base + '/__gpk_mic?go=1', { cache: 'no-store' }).then(function (r) { return r.ok ? r.arrayBuffer() : null; })
          .then(function (b) { if (b && !dead) play(b); }, function () {})
          .then(function () { if (!dead) timer = setTimeout(poll, 60); });
      }
      function stop() { if (dead) return; dead = true; clearTimeout(timer); try { fetch(base + '/__gpk_mic?stop=1', { cache: 'no-store' }); } catch (e) {} try { ac.close(); } catch (e) {} }
      var st = dest.stream;
      st.getAudioTracks().forEach(function (t) { var o = t.stop.bind(t); t.stop = function () { o(); if (!st.getAudioTracks().some(function (x) { return x.readyState === 'live'; })) stop(); }; });
      ac.resume(); poll();
      window.addEventListener('pagehide', stop);
      return st;
    });
  }
  navigator.mediaDevices.getUserMedia = function (c) {
    if (!wantsAudioOnly(c)) return orig(c);
    return fake().catch(function () { return orig(c); });
  };
})();
