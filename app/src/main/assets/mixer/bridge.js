/*
 * bridge.js - menyinkronkan state UI (AM.ST) ke mesin native lewat window.AndroidEngine,
 * dan membaca balik meter, mute, dan solo dari mesin.
 *
 * Format kunci state: "JENIS|channel|..." misalnya FADER|Mic 1, SEND|Mic 1|Echo, INS|Master|Limiter.
 */
window.AM = window.AM || {};
AM.noDenoiseGraph = true;

(function () {
  var Engine = window.AndroidEngine;
  var app = window.AM;

  if (!Engine) {
    app.meterFn = null;
    return;
  }

  // ---------------------------------------------------------------- tabel nama

  /** Nomor channel di mesin. */
  var CHANNEL = {
    'Mic 1': 0, 'Mic 2': 1, Browser: 2, Player: 3, Master: 4, Echo: 5, Reverb: 6, Harm: 7,
    Chorus: 8, Guest: 9, Pad: 10, 'SG Link': 11, Phaser: 12, Flanger: 13, 'Guest 2': 14
  };

  /** Urutan channel pada string meter dari mesin (sama dengan urutan CHANNEL). */
  var METER_ORDER = Object.keys(CHANNEL);

  /** Nomor mic fisik. */
  var MIC = { 'Mic 1': 0, 'Mic 2': 1 };

  /** Nomor bus send. */
  var BUS = { Echo: 0, Reverb: 1, Harm: 2, Chorus: 3, Phaser: 4, Flanger: 5 };

  /** Singkatan efek aux di UI -> nama efek di mesin. */
  var AUX_FX = {
    ECHO: 'Echo', REV: 'Reverb', HARM: 'Harm', CHO: 'Chorus', PHA: 'Phaser', FLA: 'Flanger'
  };

  /** Urutan insert pada channel strip. */
  var STRIP_ORDER = ['Denoise', 'Expander', 'EQ', 'De-Esser', 'Comp', 'Limiter'];

  /** Singkatan plug-in di UI -> nama plug-in di mesin. */
  var PLUGIN_NAME = {
    DIST: 'Distortion', TRANS: 'Transposer', Mega: 'Megaphone', Feed: 'Feedback Killer',
    Trem: 'Tremolo', Tune: 'Pitch Corrector', Pan: 'AutoPan', Hum: 'Hum Remover', EQ: 'EQ',
    WIDE: 'Stereo Wider', DUCK: 'Ducking', MB: 'Multiband', BASS: 'Bass Booster', LIM: 'Limiter'
  };

  var STRIP_SUFFIX = ' 7'; // channel non-mic memakai insert "Nama 7@Channel"

  function isMic(channel) { return /^Mic /.test(channel); }

  // ---------------------------------------------------------------- status insert

  /** Insert strip pada Mic aktif bila tidak di-bypass dan slot/Vocal menyalakannya. */
  function micInsertActive(insertKey, channel) {
    var insert = insertKey.split('@')[0];
    var inSlot = app.slotIdx && app.slotIdx(channel, insert) >= 0;
    return !app.byp(insertKey) &&
      !!app.g('INS|' + channel + '|' + (inSlot ? insert : 'Vocal'), 1);
  }

  /** Insert strip pada channel non-mic aktif bila "Channel Strip" menyala. */
  function stripInsertActive(insertKey) {
    var channel = insertKey.split('@')[1];
    return !app.byp(insertKey) && !!app.g('INS|' + channel + '|Channel Strip', 0);
  }

  /** Daftar kunci insert strip untuk satu channel non-mic. */
  function stripKeys(channel) {
    return STRIP_ORDER.map(function (name) { return name + STRIP_SUFFIX + '@' + channel; });
  }

  function syncMicStrip(channel) {
    STRIP_ORDER.forEach(function (name) {
      var key = name + '@' + channel;
      Engine.setInsertOn(key, !!micInsertActive(key, channel));
    });
  }

  // ---------------------------------------------------------------- dorong state ke mesin

  function pushInsert(channel, plugin, value) {
    if (plugin === 'Channel Strip' && !isMic(channel)) {
      stripKeys(channel).forEach(function (key) { Engine.setInsertOn(key, stripInsertActive(key)); });
    } else if (plugin === 'Vocal') {
      if (isMic(channel)) syncMicStrip(channel);
    } else if (STRIP_ORDER.indexOf(plugin) >= 0 && isMic(channel)) {
      var key = plugin + '@' + channel;
      Engine.setInsertOn(key, !!micInsertActive(key, channel));
    } else if (AUX_FX[plugin]) {
      Engine.setInsertOn(AUX_FX[plugin], !!value);
    } else {
      Engine.setInsertOn((PLUGIN_NAME[plugin] || plugin) + '@' + channel, !!value);
    }
  }

  function pushSlot(channel, value) {
    if (!Engine.addInsert) return;
    if (value === 'Channel Strip' && !isMic(channel)) {
      STRIP_ORDER.forEach(function (name) { Engine.addInsert(CHANNEL[channel], name + STRIP_SUFFIX); });
    } else if (value && value !== '-' && value !== 'Channel Strip' && value !== 'Meter Suite') {
      Engine.addInsert(CHANNEL[channel], String(value));
    }
  }

  function pushOrder(channel, value) {
    if (!Engine.setInsertOrder) return;
    var names = String(value || '').split(',').map(function (name) {
      if (name === 'Channel Strip' && !isMic(channel)) {
        return STRIP_ORDER.map(function (s) { return s + STRIP_SUFFIX; }).join(',');
      }
      return AUX_FX[name] || PLUGIN_NAME[name] || name;
    });
    Engine.setInsertOrder(CHANNEL[channel], names.join(','));
  }

  function pushInput(channel, value) {
    if (channel === 'Guest' || channel === 'Guest 2') {
      var setter = channel === 'Guest' ? Engine.setGuestInput : Engine.setGuest2Input;
      var empty = value === undefined || value === null || value === '';
      if (setter) setter.call(Engine, empty ? -1 : (+value | 0));
    } else if (MIC[channel] !== undefined && Engine.setMicSource) {
      Engine.setMicSource(MIC[channel], +value | 0);
    }
  }

  function pushFader(channel, value) {
    Engine.setFader(CHANNEL[channel], value);
    if (channel === 'Browser') {
      Engine.browserFaderChanged(value);
    } else if (channel === 'Player' && Engine.playerFaderChanged) {
      Engine.playerFaderChanged(value);
    } else if (channel === 'Pad' && Engine.padFaderChanged) {
      Engine.padFaderChanged(value);
    }
  }

  function pushSend(kind, source, bus, value) {
    var src = CHANNEL[source];
    var busIdx = BUS[bus];
    if (src === undefined || src === 4 || busIdx === undefined) return;
    if (kind === 'SEND') {
      Engine.setSendDb(src, busIdx, +value);
    } else if (kind === 'SPRE' && Engine.setSendPre) {
      Engine.setSendPre(src, busIdx, !!value);
    } else if (kind === 'SMUTE' && Engine.setSendMute) {
      Engine.setSendMute(src, busIdx, !!value);
    }
  }

  /** Terjemahkan satu entri state ("KUNCI|..." = nilai) menjadi panggilan ke mesin. */
  function pushState(key, value) {
    var p = key.split('|');
    var kind = p[0];
    var channel = p[1];

    switch (kind) {
      case 'GAIN':
        if (Engine.setGain) Engine.setGain(CHANNEL[channel], value === undefined ? 0 : +value);
        break;
      case 'FADER':
        pushFader(channel, value);
        break;
      case 'MUTE':
        Engine.setMute(CHANNEL[channel], !!value);
        break;
      case 'SET':
        if (channel === 'live') {
          if (Engine.setFadeMs) Engine.setFadeMs(+app.ST['SET|fadems'] || 20);
          if (Engine.setLiveFx) Engine.setLiveFx(!!+value);
        }
        break;
      case 'INPUT':
        pushInput(channel, value);
        break;
      case 'ORD':
        pushOrder(channel, value);
        break;
      case 'PAN':
        if (Engine.setPan) Engine.setPan(CHANNEL[channel], +value || 0);
        break;
      case 'SPM':
      case 'SPL':
      case 'SPR':
        if (Engine.setStereoPan) {
          Engine.setStereoPan(CHANNEL[channel],
            app.g('SPM|' + channel, 0) ? 1 : 0,
            +app.g('SPL|' + channel, -100),
            +app.g('SPR|' + channel, 100));
        }
        break;
      case 'HARMKEY':
        if (Engine.setHarmKey) Engine.setHarmKey(value === undefined ? 12 : value | 0);
        break;
      case 'DUCKKEY':
        if (Engine.setDuckKey) Engine.setDuckKey(CHANNEL[channel], value | 0);
        break;
      case 'SEND':
      case 'SPRE':
      case 'SMUTE':
        pushSend(kind, channel, p[2], value);
        break;
      case 'INS':
        pushInsert(channel, p[2], value);
        break;
      case 'SLOT':
        pushSlot(channel, value);
        break;
    }
  }

  // ---------------------------------------------------------------- API untuk modul lain

  /** Transposer: dipanggil dari dock harmoni. */
  app.dockKeySet = function (channel, semitones, enable) {
    app.set('Transposer@' + channel, 'Transpose', semitones);
    if (enable) {
      var key = 'INS|' + channel + '|TRANS';
      app.p(key, 1);
      if (app.repaintIns) app.repaintIns(key);
    }
  };

  /** Slot plug-in berubah: beri tahu mesin plug-in mana yang hilang/ada. */
  app.slotState = function (channel, plugin, removed) {
    if (!Engine.setInsertRemoved) return;
    if (isMic(channel) && (plugin === 'Vocal' || STRIP_ORDER.indexOf(plugin) >= 0)) {
      STRIP_ORDER.forEach(function (name) {
        var key = name + '@' + channel;
        var inSlot = app.slotIdx && app.slotIdx(channel, name) >= 0;
        var vocal = app.slotIdx && app.slotIdx(channel, 'Vocal') >= 0;
        Engine.setInsertRemoved(key, !(inSlot || vocal));
        Engine.setInsertOn(key, !!micInsertActive(key, channel));
      });
    } else {
      Engine.setInsertRemoved(AUX_FX[plugin] || (PLUGIN_NAME[plugin] || plugin) + '@' + channel, !!removed);
    }
  };

  /** Kirim daftar insert di dock ke mesin (hanya bila berubah). */
  app.dockInsList = function () {
    if (!Engine.setDockInserts) return;
    var items = [];
    (app.__insList || []).forEach(function (entry) {
      var channel = entry[0], plugin = entry[1], slot = entry[2];
      if (plugin === 'Vocal' || plugin === 'Channel Strip' ||
          slot === 'padduck' || slot === 'Meter Suite' || slot === 'strip') {
        return;
      }
      var engineKey, label;
      if (AUX_FX[plugin]) {
        engineKey = AUX_FX[plugin];
        var title = app.PL && app.PL[slot] && app.PL[slot].title || slot;
        label = title + ' (efek aux)';
      } else if (STRIP_ORDER.indexOf(plugin) >= 0 && isMic(channel)) {
        engineKey = plugin + '@' + channel;
        label = (PLUGIN_NAME[plugin] || plugin) + ' ' + channel;
      } else {
        engineKey = (PLUGIN_NAME[plugin] || plugin) + '@' + channel;
        label = (PLUGIN_NAME[plugin] || plugin) + ' ' + channel;
      }
      items.push([label, engineKey, 'INS|' + channel + '|' + plugin]);
    });
    var json = JSON.stringify(items);
    if (json !== app.__insSent) {
      app.__insSent = json;
      try { Engine.setDockInserts(json); } catch (e) {}
    }
  };
  app.dockInsList();

  /** Nyalakan/matikan insert dari dock. */
  app.dockInsert = function (key, on) {
    if (key.indexOf('INS|') === 0) {
      var p = key.split('|');
      if (app.slotIdx && app.slotIdx(p[1], p[2]) < 0) {
        if (app.say) app.say(p[1] + ': plug-in tidak ada di slot');
        return;
      }
      app.p(key, on === undefined ? (app.g(key, 1) ? 0 : 1) : on);
      if (app.repaintIns) app.repaintIns(key);
    } else {
      app.setByp(key, on === undefined ? !app.byp(key) : !on);
    }
  };

  /** Titik masuk dari modul state: jenis 'set' | 'p' | 'byp'. */
  app.hook = function (type, a, b, c) {
    if (type === 'set') {
      Engine.setParam(a, b, +c);
    } else if (type === 'p') {
      pushState(a, b);
    } else if (type === 'byp') {
      var name = a.split('@')[0];
      var channel = a.split('@')[1];
      if (STRIP_ORDER.indexOf(name) >= 0) {
        Engine.setInsertOn(a, !!micInsertActive(a, channel));
      } else if (/ 7$/.test(name) && STRIP_ORDER.indexOf(name.slice(0, -2)) >= 0) {
        Engine.setInsertOn(a, stripInsertActive(a));
      }
    }
  };

  /** Kirim ulang semua gain (misal setelah kalibrasi). */
  app.regain = function () {
    Object.keys(app.ST).forEach(function (key) {
      if (key.indexOf('GAIN|') === 0) pushState(key, app.ST[key]);
    });
  };

  // ---------------------------------------------------------------- sinkron awal

  var synced = false;

  /** Dorong seluruh state tersimpan ke mesin. Dipanggil sekali setelah UI siap. */
  app.syncAll = function () {
    var migrated = false;

    // Versi lama menyimpan level efek sebagai SEND|Master|X (0-100); pindahkan ke FADER|X dalam dB.
    ['Echo', 'Reverb', 'Harm', 'Chorus'].forEach(function (name) {
      var legacy = app.ST['SEND|Master|' + name];
      if (legacy === undefined) return;
      if (app.ST['FADER|' + name] === undefined) {
        var level = Math.max(legacy, 0) / 100;
        app.ST['FADER|' + name] = level <= 0.001 ? -60 : Math.round(20 * Math.log10(level) * 10) / 10;
      }
      delete app.ST['SEND|Master|' + name];
      migrated = true;
    });
    if (migrated) app.save();

    Object.keys(app.ST).forEach(function (key) {
      if (key.indexOf('SLOT|') === 0) pushState(key, app.ST[key]);
    });

    var SYNCED_KINDS = /^(GAIN|FADER|SEND|SMUTE|SPRE|INS|MUTE|INPUT|DUCKKEY|HARMKEY|PAN|SPM|SPL|SPR|ORD)$/;
    var PARAM_OWNERS = /^(Echo|Reverb|Harm|Chorus|Phaser|Flanger|Tempo)$/;
    Object.keys(app.ST).forEach(function (key) {
      var bar = key.indexOf('|');
      var kind = key.slice(0, bar);
      if (SYNCED_KINDS.test(kind)) {
        pushState(key, app.ST[key]);
      } else if (PARAM_OWNERS.test(kind) || kind.indexOf('@') > 0) {
        Engine.setParam(kind, key.slice(bar + 1), +app.ST[key]);
      }
    });

    // Pertama kali: mode ringan mematikan Denoise, Expander, De-Esser pada kedua mic.
    if (app.ST['SET|light'] === undefined) {
      app.ST['SET|light'] = 1;
      ['Mic 1', 'Mic 2'].forEach(function (mic) {
        ['Denoise', 'Expander', 'De-Esser'].forEach(function (name) { app.BYP[name + '@' + mic] = true; });
      });
      app.save();
    }

    ['Mic 1', 'Mic 2'].forEach(syncMicStrip);
    if (Engine.setLiveFx) Engine.setLiveFx(!!+app.ST['SET|live']);
    synced = true;
  };

  // ---------------------------------------------------------------- baca balik dari mesin

  var meterCache = {};

  setInterval(function () {
    if (window.__gpkHidden) return;
    var raw = Engine.meters();
    if (!raw) return;
    var values = raw.split(',');
    METER_ORDER.forEach(function (name, i) {
      meterCache[name] = [+values[i * 2], +values[i * 2 + 1]];
    });
  }, 120);

  /** Level meter dalam dB. side: 0 kiri, 1 kanan, kosong = yang terbesar. */
  app.meterFn = function (channel, side) {
    var m = meterCache[channel];
    if (m === undefined) return -100;
    return side === undefined ? Math.max(m[0], m[1]) : m[side];
  };

  setInterval(function () {
    if (window.__gpkHidden) return;
    var raw = Engine.harmony();
    if (!raw) { app.harmInfo = null; return; }
    var v = raw.split(',').map(Number);
    app.harmInfo = {
      root: v[0], minor: v[1] === 1, auto: v[2] === 1, conf: v[3], chord: v[4], q: v[5],
      music: v[6] === 1, voiced: v[7] === 1, midi: v[8], note: v[9],
      targets: [v[10], v[11], v[12], v[13]], chroma: v.slice(14, 26)
    };
  }, 150);

  function pollList(name, apply) {
    setInterval(function () {
      if (!synced || !apply || window.__gpkHidden || !Engine[name]) return;
      var raw = Engine[name]();
      if (raw) apply(raw.split(',').map(Number));
    }, 400);
  }
  pollList('sendMutes', function (v) { if (app.syncSendMutes) app.syncSendMutes(v); });
  pollList('mutes', function (v) { if (app.syncMutes) app.syncMutes(v); });

  // ---------------------------------------------------------------- dipanggil dari native

  window.onBrowserFader = function (db) {
    if (window.__mixer) window.__mixer.setBrowser(db);
  };

  window.onAppFader = function (channel, db) {
    if (window.__mixer && window.__mixer.setFader) window.__mixer.setFader(channel, db);
  };
}());
