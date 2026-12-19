/* Menyediakan objek "gpk" yang dipakai skrip browser_*.js untuk bicara dengan app. */
(function () {
  if (window.gpk || !window.GPNativeGpk) { return; }
  function b64(buf) {
    var s = '', u = new Uint8Array(buf);
    for (var i = 0; i < u.length; i += 8192) { s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); }
    return btoa(s);
  }
  window.gpk = {
    onmessage: null,
    postMessage: function (m) {
      try {
        if (m instanceof ArrayBuffer) { GPNativeGpk.postMessage('pcm:' + b64(m)); }
        else { GPNativeGpk.postMessage(String(m)); }
      } catch (e) {}
    }
  };
})();
