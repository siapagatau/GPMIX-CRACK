/*
 * browser_kb.js - memberi tahu app saat fokus masuk/keluar dari kolom teks di halaman web
 * ("kb:1" = papan ketik perlu muncul, "kb:0" = tidak perlu). Dipakai agar tombol-tombol
 * mixer tidak tertutup papan ketik.
 */
(function () {
  if (window.__gpkKb) {
    return;
  }
  window.__gpkKb = 1;

  var TEXT_INPUT_TYPES = ['text', 'search', 'url', 'email', 'tel', 'password', 'number', ''];

  /** Apakah elemen ini kolom yang bisa diketik? */
  function isEditable(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    var tag = el.tagName;
    if (tag === 'TEXTAREA') {
      return !el.readOnly && !el.disabled;
    }
    if (tag === 'INPUT') {
      var type = (el.type || 'text').toLowerCase();
      return TEXT_INPUT_TYPES.indexOf(type) >= 0 && !el.readOnly && !el.disabled;
    }
    return !!el.isContentEditable;
  }

  /** Elemen yang sedang fokus, termasuk di dalam shadow DOM. */
  function focusedElement() {
    var el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  }

  function notify(message) {
    try {
      if (window.gpk) {
        gpk.postMessage(message);
      }
    } catch (err) {}
  }

  document.addEventListener('focusin', function (ev) {
    var target = ev.composedPath && ev.composedPath()[0] || ev.target;
    if (isEditable(target) || isEditable(focusedElement())) {
      notify('kb:1');
    }
  }, true);

  document.addEventListener('focusout', function () {
    setTimeout(function () {
      if (!isEditable(focusedElement())) {
        notify('kb:0');
      }
    }, 80);
  }, true);
}());
