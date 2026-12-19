/*
 * youtube_keepalive.js - membuat YouTube mengira halaman selalu terlihat, supaya video/audio
 * tidak dijeda saat layar mati atau app di latar belakang.
 */
(function () {
  'use strict';
  if (window.__gpkKeepAlive) {
    return;
  }
  window.__gpkKeepAlive = 1;
  try {
    if (typeof Document === 'undefined') {
      return;
    }
    var proto = Document.prototype;

    function fixed(name, value) {
      try {
        Object.defineProperty(proto, name, {
          configurable: true,
          get: function () { return value; }
        });
      } catch (err) {}
    }

    fixed('hidden', false);
    fixed('webkitHidden', false);
    fixed('visibilityState', 'visible');
    fixed('webkitVisibilityState', 'visible');
    try {
      proto.hasFocus = function () { return true; };
    } catch (err) {}

    // Tahan event yang memberi tahu halaman bahwa ia disembunyikan.
    function swallow(ev) {
      try { ev.stopImmediatePropagation(); } catch (err) {}
    }
    ['visibilitychange', 'webkitvisibilitychange'].forEach(function (name) {
      window.addEventListener(name, swallow, true);
      document.addEventListener(name, swallow, true);
    });
  } catch (err) {}
}());
