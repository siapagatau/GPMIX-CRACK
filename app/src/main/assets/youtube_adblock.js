/*
 * youtube_adblock.js - menyaring iklan YouTube di dalam WebView.
 *   1. Membuang data iklan dari respons JSON (ytInitialPlayerResponse, ytInitialData, JSON.parse,
 *      fetch, dan XMLHttpRequest ke /youtubei/v1/...).
 *   2. Menyembunyikan elemen iklan dengan CSS.
 *   3. Bila iklan video tetap muncul: klik tombol lewati, bisukan, percepat, dan loncat ke akhir;
 *      setelah iklan selesai, kecepatan dan suara dipulihkan.
 */
(function () {
  'use strict';
  if (window.__gpkYtAd) {
    return;
  }
  window.__gpkYtAd = 1;

  var AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams', 'adBreakParams'];
  var MAX_DEPTH = 8;

  /** Apakah item daftar ini berupa iklan? */
  function isAdItem(item) {
    if (!item || typeof item !== 'object') {
      return false;
    }
    if (item.adSlotRenderer || item.promotedSparklesWebRenderer || item.promotedVideoRenderer ||
        item.compactPromotedVideoRenderer || item.adBreakServiceRenderer || item.displayAdRenderer ||
        item.bannerPromoRenderer || item.statementBannerRenderer || item.mealbarPromoRenderer ||
        item.inFeedAdLayoutRenderer) {
      return true;
    }
    var rich = item.richItemRenderer;
    return !!(rich && rich.content && (rich.content.adSlotRenderer || rich.content.promotedVideoRenderer));
  }

  /** Buang iklan dari objek JSON (rekursif, mengubah objek yang sama). */
  function prune(obj, depth) {
    depth = depth || 0;
    if (!obj || typeof obj !== 'object' || depth > MAX_DEPTH) {
      return obj;
    }
    if (Array.isArray(obj)) {
      for (var i = obj.length - 1; i >= 0; i--) {
        if (isAdItem(obj[i])) {
          obj.splice(i, 1);
        } else {
          prune(obj[i], depth + 1);
        }
      }
      return obj;
    }
    AD_KEYS.forEach(function (key) {
      if (key in obj) {
        try { delete obj[key]; } catch (err) {}
      }
    });
    if (obj.playerResponse) {
      prune(obj.playerResponse, depth + 1);
    }
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] && typeof obj[k] === 'object') {
        prune(obj[k], depth + 1);
      }
    }
    return obj;
  }

  var API_URL = /\/youtubei\/v1\/(player|next|browse|search|reel\/reel_item_watch|reel\/reel_watch_sequence|get_watch)/;
  var originalParse = JSON.parse;

  // --- 1a. data awal halaman ---
  ['ytInitialPlayerResponse', 'ytInitialData'].forEach(function (name) {
    var stored;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return stored; },
        set: function (value) {
          try { stored = prune(value); } catch (err) { stored = value; }
        }
      });
    } catch (err) {}
  });

  // --- 1b. JSON.parse ---
  try {
    JSON.parse = function () {
      var result = originalParse.apply(this, arguments);
      try {
        if (result && typeof result === 'object' &&
            (result.adPlacements || result.playerAds || result.adSlots ||
             (result.playerResponse && result.playerResponse.adPlacements))) {
          prune(result);
        }
      } catch (err) {}
      return result;
    };
  } catch (err) {}

  // --- 1c. fetch ---
  try {
    var originalFetch = window.fetch;
    window.fetch = function (input) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var promise = originalFetch.apply(this, arguments);
      if (!API_URL.test(url)) {
        return promise;
      }
      return promise.then(function (response) {
        try {
          return response.clone().text().then(function (text) {
            try {
              var data = originalParse.call(JSON, text);
              prune(data);
              return new Response(JSON.stringify(data), {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers
              });
            } catch (err) {
              return response;
            }
          });
        } catch (err) {
          return response;
        }
      });
    };
  } catch (err) {}

  // --- 1d. XMLHttpRequest ---
  try {
    var originalOpen = XMLHttpRequest.prototype.open;
    var originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__gpkUrl = String(url || '');
      return originalOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      var xhr = this;
      if (API_URL.test(xhr.__gpkUrl || '')) {
        xhr.addEventListener('readystatechange', function () {
          if (xhr.readyState !== 4) {
            return;
          }
          try {
            if (xhr.responseType !== '' && xhr.responseType !== 'text') {
              return;
            }
            var data = originalParse.call(JSON, xhr.responseText);
            prune(data);
            var json = JSON.stringify(data);
            Object.defineProperty(xhr, 'responseText', { configurable: true, get: function () { return json; } });
            Object.defineProperty(xhr, 'response', { configurable: true, get: function () { return json; } });
          } catch (err) {}
        });
      }
      return originalSend.apply(this, arguments);
    };
  } catch (err) {}

  // --- 2. sembunyikan elemen iklan ---
  var HIDE_CSS = [
    '.video-ads', '.ytp-ad-module', '.ytp-ad-overlay-container', '.ytp-ad-overlay-slot',
    '.ytp-ad-image-overlay', '.ytp-ad-text-overlay', '.ytp-ad-message-container', '#player-ads',
    '#masthead-ad', '#panels ytd-ads-engagement-panel-content-renderer', 'ytd-ad-slot-renderer',
    'ad-slot-renderer', 'ytd-in-feed-ad-layout-renderer', 'ytd-promoted-sparkles-web-renderer',
    'ytd-promoted-video-renderer', 'ytd-display-ad-renderer', 'ytd-banner-promo-renderer',
    'ytd-statement-banner-renderer', 'ytd-companion-slot-renderer', 'ytd-action-companion-ad-renderer',
    'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    'ytm-promoted-sparkles-web-renderer', 'ytm-promoted-video-renderer', 'ytm-companion-ad-renderer',
    'ytm-ad-slot-renderer', 'ytm-in-feed-ad-layout-renderer', 'ytm-mealbar-promo-renderer',
    '.ad-container', '.ad-div', '.ytm-ad-slot', '.mobile-topbar-header-content .ad',
    'ytmusic-mealbar-promo-renderer', 'ytmusic-statement-banner-renderer'
  ].join(',') + '{display:none!important}';

  function injectCss() {
    try {
      var style = document.createElement('style');
      style.id = 'gpk-yt-css';
      style.textContent = HIDE_CSS;
      (document.head || document.documentElement).appendChild(style);
    } catch (err) {}
  }
  injectCss();
  document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('gpk-yt-css')) {
      injectCss();
    }
  });

  // --- 3. iklan video yang lolos ---
  var skipping = false;
  var savedRate = 1;
  var savedMuted = false;

  function adIsShowing() {
    var player = document.querySelector('.html5-video-player, #movie_player, .ytp-player-content');
    if (player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
      return true;
    }
    return !!document.querySelector('.ytp-ad-player-overlay, .ytp-ad-skip-button-container, .ytp-ad-preview-container');
  }

  function clickIfPresent(selector) {
    var el = document.querySelector(selector);
    if (el) {
      try { el.click(); } catch (err) {}
    }
  }

  function tick() {
    try {
      var video = document.querySelector('video.html5-main-video, video');
      if (adIsShowing()) {
        clickIfPresent('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, ' +
                       '.ytp-ad-skip-button-slot button, button[class*="skip-button"]');
        if (video) {
          if (!skipping) {
            savedRate = video.playbackRate || 1;
            savedMuted = video.muted;
            skipping = true;
          }
          video.muted = true;
          video.playbackRate = 16;
          if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.2) {
            try { video.currentTime = video.duration - 0.1; } catch (err) {}
          }
        }
      } else if (skipping) {
        skipping = false;
        if (video) {
          video.playbackRate = savedRate;
          video.muted = savedMuted;
        }
      }
      clickIfPresent('.ytp-ad-overlay-close-button, .ytp-ad-overlay-close-container');
    } catch (err) {}
  }
  setInterval(tick, 300);

  if (typeof module !== 'undefined') {
    module.exports = { prune: prune };
  }
}());
