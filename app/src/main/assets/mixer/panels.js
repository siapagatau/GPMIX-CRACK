/* panels.js - panel pendamping: Setelan (bahasa, filter iklan, pembaruan), Scene, Rekam,
   Manual, dan layar pertama kali dibuka. Titik masuk: AM.mountSettings, AM.mountScenes,
   AM.mountRecorder, AM.mountManual. */
(function() {
  var app = window.AM, engine = window.AndroidEngine, text = "gpmixmobile_scenes";
  function compute(value) {
    return JSON.parse(JSON.stringify(value || {}));
  }
  function compute2() {
    try {
      return JSON.parse(localStorage.getItem(text) || '{}') || {};
    } catch (err) {
      return {};
    }
  }
  function sync(items) {
    try {
      localStorage.setItem(text, JSON.stringify(items));
    } catch (err) {} try {
      if (engine && engine.presetPut && engine.presetList) {
        var data = JSON.parse(engine.presetList('Scenes'));
        Object.keys(items).forEach(function(idx) {
          engine.presetPut("Scenes", idx, JSON.stringify({
            format: "gpmix-mobile-scene",
            version: 1,
            app: engine.appVersion ? engine.appVersion(): '',
            name: idx,
            ST: items[idx].ST || {},
            BYP: items[idx].BYP || {},
            DOCK: items[idx].DOCK
          }));
        });
        data.forEach(function(idx) {
          if (items[idx] === undefined && engine.presetDelete) {
            engine.presetDelete("Scenes", idx);
          }
        });
      }
    } catch (err) {}
  }
  function computeINPUT(items) {
    return items.indexOf("INPUT|") === 0 || items.indexOf("SET|") === 0 && items !== "SET|light";
  }
  var text2 = "<style>.sp .ok{color:#40c040}.sp .warn{color:#e0b040}.sp .seg{display:flex;background:#101014;border-radius:8px;padding:2px}.sp .seg span{flex:1;text-align:center;padding:9px 0;border-radius:6px;font-size:12px;cursor:pointer;color:#909098}.sp .seg span.on{background:#4a4a50;color:#fff}.sp .r{background:#333338;border:1px solid #151517;border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:13px}.sp small{display:block;color:#909098;font-size:11px;margin-top:2px;line-height:1.4}.sp .row2{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:40px}.sp .btn{height:36px;padding:0 12px;border-radius:4px;background:#4a4a50;border:1px solid #70a0e0;color:#fff;font-size:12px;cursor:pointer}.sp .btn.q{border-color:#151517}.sp .btn.d{border-color:#e04040}.sp input[type=text]{flex:1;height:36px;background:#101014;border:1px solid #5a5a62;border-radius:4px;color:#fff;padding:0 10px;font-size:13px;min-width:0}.sp .cur{color:#40c040}.sp .sw{width:42px;height:24px;border-radius:12px;background:#101014;border:1px solid #5a5a62;position:relative;cursor:pointer;flex:none}.sp .sw i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#909098}.sp .sw.on{background:#2d4a2d;border-color:#40c040}.sp .sw.on i{left:20px;background:#40c040}.sp pre{white-space:pre-wrap;font:11px/1.45 ui-monospace,monospace;color:#d8d8dc;background:#101014;border-radius:6px;padding:8px;margin:6px 0 0}</style>";
  app.FACTORY_SCENE = {
    name: "Bawaan pabrik",
    ST: {},
    BYP: {},
    DOCK: ",,,,,,,,,,,,,,,"
  };
  app.applyScene = function(options, text4) {
    var state2 = {};
    Object.keys(app.ST).forEach(function(idx) {
      if (computeINPUT(idx)) {
        state2[idx] = app.ST[idx];
      }
    });
    if (engine && engine.sceneReset) {
      engine.sceneReset();
    }
    app.ST = compute(options === app.FACTORY_SCENE && app.factoryST ? app.factoryST() : options.ST);
    Object.keys(state2).forEach(function(idx) {
      app.ST[idx] = state2[idx];
    });
    app.ST["SET|sendDb"] = 1;
    app.ST["SET|scene"] = text4;
    app.BYP = compute(options.BYP);
    app.save();
    try {
      if (typeof options.DOCK === "string" && options.DOCK && engine && engine.setDockLayout) {
        engine.setDockLayout(options.DOCK);
      }
    } catch (err) {} if (app.mhClear) {
      app.mhClear();
    }
    if (window.build) {
      window.build();
    } else {
      if (app.syncAll) {
        app.syncAll();
      }
    }
    if (engine && engine.sceneApplied) {
      engine.sceneApplied();
    }
    app.say('Scene ' + text4 + (" dimuat"));
  };
  try {
    if (app._fresh && app.BUILTIN_SCENES && app.BUILTIN_SCENES[0]) {
      var item = app.BUILTIN_SCENES[0], state = {};
      Object.keys(item.ST || {}).forEach(function(idx) {
        if (!computeINPUT(idx)) {
          state[idx] = item.ST[idx];
        }
      });
      Object.keys(state).forEach(function(idx) {
        app.ST[idx] = state[idx];
      });
      app.BYP = compute(item.BYP);
      app.ST["SET|sendDb"] = 1;
      app.ST["SET|scene"] = item.name;
      app.ST["SET|live"] = 1;
      app.save();
      try {
        if (engine && engine.setLiveFx) {
          engine.setLiveFx(true);
        }
        if (typeof item.DOCK === "string" && item.DOCK && engine && engine.setDockLayout) {
          engine.setDockLayout(item.DOCK);
        }
      } catch (err) {}
    }
  } catch (err) {} app.dockChanged = function() {
    try {
      var stateItem = app.ST["SET|scene"] || '';
      if (!stateItem || !engine || !engine.dockLayout) {
        return;
      }
      var text4 = String(engine.dockLayout() || '');
      if (!text4) {
        return;
      }
      var items = compute2();
      if (items[stateItem]) {
        if (items[stateItem].DOCK === text4) {
          return;
        }
        items[stateItem].DOCK = text4;
      } else {
        var options = null;
        (app.BUILTIN_SCENES || []).forEach(function(item2) {
          if (item2.name === stateItem) {
            options = item2;
          }
        });
        if (!options) {
          return;
        }
        items[stateItem] = {
          ST: compute(options.ST),
          BYP: compute(options.BYP),
          DOCK: text4
        };
      }
      sync(items);
    } catch (err) {}
  };
  function dockLayout() {
    var state2 = {};
    Object.keys(app.ST).forEach(function(idx) {
      if (!computeINPUT(idx)) {
        state2[idx] = app.ST[idx];
      }
    });
    var state3 = {
      ST: compute(state2),
      BYP: compute(app.BYP)
    };
    try {
      if (engine && engine.dockLayout) {
        var text4 = String(engine.dockLayout() || '');
        if (text4) {
          state3.DOCK = text4;
        }
      }
    } catch (err) {} return state3;
  }
  app.mountScenes = function(el) {
    function buildSET() {
      var temp = compute2(), stateItem = app.ST["SET|scene"] || '', text4 = text2 + ("<div class=\"body sp\" style=\"padding:10px;overflow:auto\">");
      text4 += "<div class=\"r\">Scene menyimpan semua setelan mixer: fader, mute, send, insert, parameter efek dan susunan tombol Control. Input mic, setelan audio dan bahasa tidak ikut." + (stateItem ? "<small>Terakhir dimuat: <b class=\"cur\" data-noi18n>" + escapeHtml(stateItem) + ("</b></small>") : '') + "</div>";
      text4 += "<div class=\"r\"><b>Scene bawaan</b>";
      (app.BUILTIN_SCENES || []).concat([app.FACTORY_SCENE]).forEach(function(options, index) {
        text4 += "<div class=\"row2\"><span>" + escapeHtml(options.name) + (options === app.FACTORY_SCENE ? "<small>Mixer kosong: tanpa plug-in dan send</small>" : String(options.notes || '').indexOf("phone") >= 0 ? "<small>Dari scene HP</small>" : "<small>Setelan awal GP Mix</small>") + ("</span><button class=\"btn\" data-b=\"") + index + ("\" title=\"Muat scene ") + escapeHtml(options.name) + ("\">Muat</button></div>");
      });
      text4 += "</div><div class=\"r\"><b>Scene saya</b>";
      var sortResult = Object.keys(temp).sort();
      if (!sortResult.length) {
        text4 += "<small>Belum ada. Simpan setelan sekarang di bawah.</small>";
      }
      sortResult.forEach(function(item2) {
        text4 += "<div class=\"row2\"><span data-noi18n>" + escapeHtml(item2) + ("</span><span style=\"display:flex;gap:6px\"><button class=\"btn\" data-l=\"") + escapeHtml(item2) + ("\" title=\"Muat scene ini\">Muat</button><button class=\"btn q\" data-o=\"") + escapeHtml(item2) + ("\" title=\"Timpa scene ini dengan setelan sekarang\">Timpa</button><button class=\"btn d\" data-x=\"") + escapeHtml(item2) + ("\" title=\"Hapus scene ini (ketuk dua kali)\">Hapus</button></span></div>");
      });
      text4 += "</div><div class=\"r\"><b>Ekspor / impor</b><small>Ekspor menyimpan scene sebagai file .gpmscene untuk dikirim atau dipakai di HP lain. Impor mengambil file scene ke daftar Scene saya.</small><div class=\"row2\" style=\"margin-top:6px\"><select id=\"sxs\" aria-label=\"Scene yang diekspor\" title=\"Pilih scene yang diekspor\" style=\"flex:1;min-width:0;height:36px;font-size:13px;background:#101014;color:#fff;border:1px solid #5a5a62;border-radius:4px\"></select><button class=\"btn\" id=\"sxe\" title=\"Simpan scene ini sebagai file\">Ekspor</button></div><div class=\"row2\"><span></span><button class=\"btn q\" id=\"sxi\" title=\"Ambil file scene (.gpmscene) dari HP\">Impor file...</button></div></div>";
      text4 += "<div class=\"r\"><b>Simpan setelan sekarang</b><div class=\"row2\" style=\"margin-top:6px\"><input type=\"text\" id=\"scn\" maxlength=\"40\" placeholder=\"Nama scene\" aria-label=\"Nama scene baru\" data-noi18n-value><button class=\"btn\" id=\"scs\" title=\"Simpan semua setelan mixer sekarang sebagai scene\">Simpan</button></div><small id=\"scm\"></small></div></div>";
      el.innerHTML = text4;
      var combined = (app.BUILTIN_SCENES || []).concat([app.FACTORY_SCENE]);
      el.querySelectorAll("[data-b]").forEach(function(bEl) {
        bEl.onclick = function() {
          var item2 = combined[+bEl.dataset.b], item3 = item2 !== app.FACTORY_SCENE ? compute2()[item2.name] : null;
          app.applyScene(item3 || item2, item2.name);
        };
      });
      el.querySelectorAll("[data-l]").forEach(function(lEl) {
        lEl.onclick = function() {
          var l = lEl.dataset.l;
          app.applyScene(compute2()[l], l);
        };
      });
      el.querySelectorAll("[data-o]").forEach(function(oEl) {
        oEl.onclick = function() {
          var items = compute2();
          items[oEl.dataset.o] = dockLayout();
          sync(items);
          app.say('Scene ' + oEl.dataset.o + (" ditimpa"));
          render("Scene \"" + oEl.dataset.o + ("\" ditimpa dengan setelan sekarang."));
        };
      });
      el.querySelectorAll("[data-x]").forEach(function(xEl) {
        var flag = false;
        xEl.onclick = function() {
          if (!flag) {
            flag = true;
            xEl.textContent = 'Yakin?';
            app.say("Ketuk lagi untuk menghapus");
            setTimeout(function() {
              flag = false;
              if (document.body.contains(xEl)) {
                xEl.textContent = "Hapus";
              }
            }, 3000);
            return;
          }
          var items = compute2();
          delete items[xEl.dataset.x];
          sync(items);
          app.say("Scene dihapus");
          buildSET();
        };
      });
      var sxsEl = el.querySelector("#sxs"), optionEl = document.createElement("option");
      optionEl.value = '';
      optionEl.textContent = app.tr("Setelan sekarang");
      sxsEl.appendChild(optionEl);
      sortResult.forEach(function(item2) {
        var optionEl2 = document.createElement('option');
        optionEl2.value = item2;
        optionEl2.textContent = item2;
        sxsEl.appendChild(optionEl2);
      });
      el.querySelector("#sxe").onclick = function() {
        var value = sxsEl.value, options = value ? compute2()[value] : dockLayout(), tr = value || app.tr("Setelan sekarang");
        if (!options || !engine || !engine.sceneExport) {
          return;
        }
        engine.sceneExport(tr, JSON.stringify({
          format: "gpmix-mobile-scene",
          version: 1,
          app: engine.appVersion ? engine.appVersion(): '',
          name: tr,
          ST: options.ST || {},
          BYP: options.BYP || {},
          DOCK: options.DOCK
        }));
      };
      el.querySelector('#sxi').onclick = function() {
        if (engine && engine.sceneImport) {
          engine.sceneImport();
        }
      };
      var scnEl = el.querySelector("#scn");
      el.querySelector("#scs").onclick = function() {
        var trimmed = (scnEl.value || '').trim();
        if (!trimmed) {
          render("Ketik nama scene dulu.");
          scnEl.focus();
          return;
        }
        var items = compute2();
        items[trimmed] = dockLayout();
        sync(items);
        app.ST["SET|scene"] = trimmed;
        app.save();
        app.say("Scene " + trimmed + (" disimpan"));
        buildSET();
      };
    }
    function render(value) {
      var scmEl = el.querySelector("#scm");
      if (scmEl) {
        scmEl.textContent = value;
      }
    }
    app.__scRender = function() {
      if (document.body.contains(el) && el.querySelector("[data-b]")) {
        buildSET();
      }
    };
    buildSET();
  };
  app.sceneImported = function(json) {
    var data = null;
    try {
      data = JSON.parse(json);
    } catch (err) {} if (!data || data.format !== "gpmix-mobile-scene" || typeof data.ST !== 'object') {
      app.say("File ini bukan scene GPMix Mobile");
      if (window.AndroidEngine && AndroidEngine.toast) {
        AndroidEngine.toast("File ini bukan scene GPMix Mobile");
      }
      return;
    }
    var state2 = {};
    Object.keys(data.ST).forEach(function(idx) {
      if (!computeINPUT(idx)) {
        state2[idx] = data.ST[idx];
      }
    });
    var items = compute2(), part = String(data.name || "Impor").slice(0, 36), part2 = part, value = 2;
    while (items[part2]) {
      part2 = part + ' (' + value+++')';
    }
    items[part2] = {
      ST: state2,
      BYP: data.BYP && typeof data.BYP === "object" ? data.BYP: {}
    };
    if (typeof data.DOCK === "string" && data.DOCK.length <= 2000) {
      items[part2].DOCK = data.DOCK;
    }
    sync(items);
    app.say("Scene " + part2 + (" diimpor"));
    if (app.__scRender) {
      app.__scRender();
    }
  };
  function escapeHtml(text4) {
    return String(text4).replace(/[&<>"]/g, function(idx) {
      return {
        '&': '&amp;',
        '<': "&lt;",
        '>': "&gt;",
        '\x22': "&quot;"
      }[idx];
    });
  }
  var text3 = "GPMix Mobile memakai komponen pihak ketiga berikut:\n\n- Oboe (Google), Apache License 2.0. https://github.com/google/oboe\n- AndroidX (Core, AppCompat, WebKit), Apache License 2.0. https://developer.android.com/jetpack/androidx\n- Kotlin standard library (JetBrains), Apache License 2.0.\n- EasyList dan EasyPrivacy (https://easylist.to), lisensi ganda GNU GPLv3 dan Creative Commons BY-SA 3.0. Dipakai apa adanya sebagai data; kredit: tim EasyList.\n- Peter Lowe's Ad and tracking server list (https://pgl.yoyo.org/adservers/), gratis dipakai dengan atribusi.\n- libsgl dan libsglink (PT Segan Sistem Digital): lisensi dan SG Link. Dilisensikan ke PT Gassanov Pro Audio khusus untuk produk GP Mix. libsglink berisi komponen pihak ketiga (pemberitahuan lengkap di bawah).\n- AndroidX Credentials, Apache License 2.0. Google Identity (googleid) dan Google Play services auth, Android Software Development Kit License (https://developer.android.com/studio/terms).\n\nEfek audio, mesin filter iklan dan driver USB adalah kode milik pengembang GPMix.\n\nApache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\nGNU GPLv3: https://www.gnu.org/licenses/gpl-3.0.html\nCC BY-SA 3.0: https://creativecommons.org/licenses/by-sa/3.0/";
  app.mountSettings = function(el) {
    var text4 = text2 + ("<div class=\"body sp\" style=\"padding:10px;overflow:auto\">");
    text4 += "<div class=\"r\" data-noi18n><div class=\"row2\"><span>Language / Bahasa</span><div class=\"seg\" id=\"lng\" role=\"radiogroup\" aria-label=\"Language / Bahasa\" style=\"min-width:200px\"><span role=\"radio\" tabindex=\"0\" data-l=\"en\" title=\"English\">English</span><span role=\"radio\" tabindex=\"0\" data-l=\"id\" title=\"Bahasa Indonesia\">Indonesia</span></div></div></div>";
    text4 += "<div class=\"r\"><b>Buffer Browser</b><small>Perbesar bila suara YouTube putus. Makin besar buffer, suara makin telat dari gambar dan dari tombol play / pause.</small><div class=\"seg\" id=\"bbuf\" role=\"radiogroup\" aria-label=\"Buffer Browser\" style=\"margin-top:8px\"><span role=\"radio\" tabindex=\"0\" data-b=\"0\" title=\"Buffer otomatis, paling kecil telatnya\">Normal</span><span role=\"radio\" tabindex=\"0\" data-b=\"1500\" title=\"Buffer tetap 1,5 detik\">1,5 s</span><span role=\"radio\" tabindex=\"0\" data-b=\"3000\" title=\"Buffer tetap 3 detik\">3 s</span></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Fader sebagai knob<small>Knob menggantikan fader geser di mixer. Geser naik atau turun.</small></span><div class=\"sw\" id=\"fkn\" role=\"switch\" tabindex=\"0\" aria-label=\"Fader sebagai knob\" title=\"Tampilkan fader sebagai knob\"><i></i></div></div></div>";
    text4 += "<div class=\"r\"><b>Filter iklan</b><small>Daftar EasyList, EasyPrivacy dan Peter Lowe diperbarui otomatis seminggu sekali. Kalau unduhan gagal, daftar bawaan app tetap dipakai.</small><div class=\"row2\"><span>Perbarui otomatis</span><div class=\"sw\" id=\"fau\" role=\"switch\" tabindex=\"0\" aria-label=\"Perbarui filter iklan otomatis\" title=\"Perbarui daftar filter iklan otomatis seminggu sekali\"><i></i></div></div><div class=\"row2\"><small id=\"fst\" style=\"margin:0\"></small><button class=\"btn\" id=\"fup\" title=\"Unduh daftar filter iklan terbaru sekarang\">Perbarui sekarang</button></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Manual<small>Buku panduan lengkap di dalam app</small></span><button class=\"btn\" id=\"mnb\" title=\"Buka manual\">Buka</button></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Layar pertama kali<small>Tampilkan lagi panduan awal</small></span><button class=\"btn\" id=\"frs\" title=\"Tampilkan lagi layar pertama kali\">Tampilkan</button></div></div>";
    text4 += "<div class=\"r\"><b>Log crash</b><small>Kalau app tertutup tiba-tiba, laporannya disimpan di HP. Kirim ke pembuat app lewat WhatsApp atau email.</small><div class=\"row2\"><small id=\"cri\" style=\"margin:0\" aria-live=\"polite\"></small><span><button class=\"btn d\" id=\"crc\" title=\"Hapus semua laporan crash (ketuk dua kali)\">Hapus</button> <button class=\"btn\" id=\"crs\" title=\"Kirim laporan crash dan log audio lewat menu Bagikan\">Kirim log</button></span></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Kembalikan mixer ke bawaan pabrik<small>Mixer jadi kosong: semua plug-in dan send dilepas, fader kembali ke awal. Input mic dan setelan audio tetap.</small></span><button class=\"btn d\" id=\"rst\" title=\"Kembalikan mixer ke bawaan pabrik (ketuk dua kali)\">Reset</button></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Lisensi open-source</span><button class=\"btn q\" id=\"lic\" title=\"Tampilkan lisensi komponen pihak ketiga\">Tampilkan</button></div><pre id=\"lict\" style=\"display:none\"></pre></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Versi app<small data-noi18n id=\"ver\"></small></span><button class=\"btn\" id=\"upc\" title=\"Cek apakah ada versi baru\">Cek pembaruan</button></div><div class=\"row2\" style=\"margin-top:6px\"><small id=\"ups\" role=\"status\" aria-live=\"polite\" style=\"margin:0\"></small><button class=\"btn pri\" id=\"upd\" style=\"display:none\" title=\"Unduh versi baru lewat browser\">Unduh</button></div></div></div>";
    el.innerHTML = text4;
    [].forEach.call(el.querySelectorAll("#lng span"), function(onEl) {
      var lang = engine && engine.getLang ? engine.getLang() : app.lang || 'en';
      onEl.classList.toggle('on', onEl.dataset.l === lang);
      onEl.setAttribute("aria-checked", onEl.dataset.l === lang ? "true" : "false");
      var setLang = function() {
        if (engine && engine.setLang && onEl.dataset.l !== lang) {
          engine.setLang(onEl.dataset.l);
        }
      };
      onEl.onclick = setLang;
      onEl.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          setLang();
        }
      };
    });
    (function() {
      var labelEls = el.querySelectorAll("#bbuf span"), browserBuf = engine && engine.getBrowserBuf ? engine.getBrowserBuf() : 0;
      function toggle() {
        [].forEach.call(labelEls, function(onEl) {
          var isB = +onEl.dataset.b === browserBuf;
          onEl.classList.toggle('on', isB);
          onEl.setAttribute("aria-checked", isB ? "true" : "false");
        });
      }
      [].forEach.call(labelEls, function(el2) {
        var setBrowserBuf = function() {
          var b = +el2.dataset.b;
          if (b === browserBuf) {
            return;
          }
          browserBuf = b;
          if (engine && engine.setBrowserBuf) {
            engine.setBrowserBuf(b);
          }
          toggle();
          app.say("Buffer Browser diganti");
        };
        el2.onclick = setBrowserBuf;
        el2.onkeydown = function(ev) {
          if (ev.key == ' ' || ev.key == "Enter") {
            ev.preventDefault(), setBrowserBuf();
          }
        };
      });
      toggle();
    }
    ());
    (function() {
      var fknEl = el.querySelector("#fkn"), flag3 = false;
      try {
        flag3 = localStorage.getItem("gpmix_faderknob") == '1';
      } catch (err) {} fknEl.classList.toggle('on', flag3);
      fknEl.setAttribute("aria-checked", flag3 ? "true" : "false");
      var run = function() {
        try {
          localStorage.setItem("gpmix_faderknob", flag3 ? '0' : '1');
        } catch (err) {
          return;
        }
        app.say("Fader sebagai knob " + (flag3 ? "mati" : "nyala"));
        if (window.build) {
          window.build();
          app.openPanel("Setelan", "Bahasa, filter iklan, lisensi", app.mountSettings);
        }
      };
      fknEl.onclick = run;
      fknEl.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          run();
        }
      };
    }
    ());
    var fauEl = el.querySelector('#fau'), fstEl = el.querySelector("#fst"), rswEl = el.querySelector("#rsw");
    if (rswEl && engine && engine.remoteSet) {
      var remoteSet = function() {
        var isContains = !rswEl.classList.contains('on');
        engine.remoteSet(isContains);
        rswEl.classList.toggle('on', isContains);
        rswEl.setAttribute("aria-checked", isContains ? "true" : "false");
        el.querySelector("#rbox").style.display = isContains ? "block" : "none";
        app.say("Remote " + (isContains ? "nyala" : "mati"));
      };
      rswEl.onclick = remoteSet;
      rswEl.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == 'Enter') {
          ev.preventDefault();
          remoteSet();
        }
      };
      el.querySelector("#rfg").onclick = function() {
        engine.remoteForget();
        app.say("Semua komputer diputus");
      };
    }
    function tick() {
      if (!document.body.contains(rswEl)) {
        return;
      }
      if (engine && engine.remoteInfo) {
        var state2 = {};
        try {
          state2 = JSON.parse(engine.remoteInfo());
        } catch (err) {} rswEl.classList.toggle('on', !!state2.on);
        rswEl.setAttribute("aria-checked", state2.on ? "true" : "false");
        el.querySelector('#rbox').style.display = state2.on ? "block" : "none";
        if (state2.on) {
          var text5 = String(state2.code || '');
          el.querySelector("#rcode").textContent = text5.slice(0, 3) + ' ' + text5.slice(3);
          el.querySelector("#rcode").setAttribute("aria-label", "Kode pasangan " + text5.split('').join(' '));
          el.querySelector("#rnet").textContent = "Alamat HP: " + state2.ip + " port " + state2.port;
          el.querySelector("#rcl").textContent = state2.clients && state2.clients.length ? "Tersambung: " + state2.clients.join(', ') : "Belum ada komputer tersambung.";
        }
      }
      setTimeout(tick, 1000);
    }
    tick();
    function filterStatus() {
      if (!document.body.contains(fstEl)) {
        return;
      }
      var state2 = {
        auto: true,
        last: 0,
        running: false,
        msg: ''
      };
      try {
        if (engine && engine.filterStatus) {
          state2 = JSON.parse(engine.filterStatus());
        }
      } catch (err) {} fauEl.classList.toggle('on', !!state2.auto);
      fauEl.setAttribute("aria-checked", state2.auto ? "true" : "false");
      fstEl.textContent = (state2.running ? "Sedang memperbarui..." : state2.last ? "Terakhir diperbarui: " + new Date(state2.last).toLocaleDateString() : "Memakai daftar bawaan app") ;
      setTimeout(filterStatus, 1000);
    }
    fauEl.onclick = function() {
      var isContains = !fauEl.classList.contains('on');
      if (engine && engine.setFilterAuto) {
        engine.setFilterAuto(isContains);
      }
      app.say("Perbarui otomatis " + (isContains ? "nyala" : "mati"));
    };
    fauEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        fauEl.onclick();
      }
    };
    el.querySelector("#fup").onclick = function() {
      if (engine && engine.filterUpdateNow) {
        engine.filterUpdateNow();
      }
      app.say("Memperbarui filter iklan");
    };
    el.querySelector("#frs").onclick = function() {
      app.openFirstRun();
    };
    var criEl = el.querySelector('#cri'), crcEl = el.querySelector("#crc"), flag = false;
    function crashInfo() {
      criEl.textContent = engine && engine.crashInfo ? engine.crashInfo() : '-';
    }
    crashInfo();
    el.querySelector("#crs").onclick = function() {
      if (engine && engine.crashShare) {
        engine.crashShare();
      }
    };
    crcEl.onclick = function() {
      if (!flag) {
        flag = true;
        crcEl.textContent = app.tr("Yakin?");
        app.say("Ketuk lagi untuk menghapus");
        setTimeout(function() {
          flag = false;
          if (document.body.contains(crcEl)) {
            crcEl.textContent = app.tr("Hapus");
          }
        }, 3000);
        return;
      }
      flag = false;
      crcEl.textContent = app.tr("Hapus");
      if (engine && engine.crashClear) {
        engine.crashClear();
      }
      crashInfo();
      app.say("Laporan crash dihapus");
    };
    var rstEl = el.querySelector("#rst"), flag2 = false;
    rstEl.onclick = function() {
      if (!flag2) {
        flag2 = true;
        rstEl.textContent = "Yakin?";
        app.say("Ketuk lagi untuk reset");
        setTimeout(function() {
          flag2 = false;
          if (document.body.contains(rstEl)) {
            rstEl.textContent = "Reset";
          }
        }, 3000);
        return;
      }
      app.applyScene(app.FACTORY_SCENE, app.FACTORY_SCENE.name);
    };
    var licEl = el.querySelector("#lic"), lictEl = el.querySelector("#lict");
    lictEl.textContent = text3;
    licEl.onclick = function() {
      var isDisplay = lictEl.style.display == "none";
      lictEl.style.display = isDisplay ? "block" : "none";
      licEl.textContent = isDisplay ? "Tutup" : "Tampilkan";
    };
    el.querySelector("#ver").textContent = "GPMix Mobile " + (engine && engine.appVersion ? engine.appVersion() : '-');
    (function() {
      var upsEl = el.querySelector("#ups"), updEl = el.querySelector('#upd'), upcEl = el.querySelector("#upc"), flag3 = false;
      function updateStatus() {
        if (!document.body.contains(upsEl)) {
          return;
        }
        var state2 = {};
        try {
          state2 = JSON.parse(engine.updateStatus());
        } catch (err) {} var tr = '';
        updEl.style.display = "none";
        upsEl.className = '';
        if (state2.running) {
          tr = app.tr("Memeriksa...");
        } else {
          if (flag3 && state2.state == "latest") {
            tr = app.tr("Versi Anda sudah yang terbaru.");
            upsEl.className = 'ok';
          } else {
            if (state2.state == "new") {
              tr = app.tr("Versi") + ' ' + state2.name + ' ' + app.tr("tersedia.");
              upsEl.className = "warn";
              updEl.style.display = '';
            } else {
              if (flag3 && state2.state == "fail") {
                tr = app.tr("Tidak bisa cek sekarang. Periksa internet lalu coba lagi.");
                upsEl.className = "warn";
              }
            }
          }
        }
        if (upsEl.textContent !== tr) {
          upsEl.textContent = tr;
        }
        if (!state2.running && flag3 && state2.state != "idle") {
          flag3 = false;
        }
        setTimeout(updateStatus, state2.running ? 500 : 1500);
      }
      if (engine && engine.updateStatus) {
        upcEl.onclick = function() {
          flag3 = true;
          engine.updateCheckNow();
          app.say("Memeriksa versi baru");
          setTimeout(updateStatus, 200);
        };
        updEl.onclick = function() {
          engine.updateOpen();
        };
        updateStatus();
      } else {
        upcEl.style.display = "none";
      }
    }
    ());
    el.querySelector("#mnb").onclick = function() {
      app.openPanel("Manual", "Buku panduan", app.mountManual);
    };
    filterStatus();
  };
  app.mountManual = function(el) {
    var text4 = (engine && engine.getLang ? engine.getLang() : app.lang || 'en') == 'id' ? 'id' : 'en', MANUALItem = (app.MANUAL || {})[text4] || '', compute3 = function(value) {
      return app.tr ? app.tr(value) : value;
    }, escapeHtml2 = function(text5) {
      return String(text5).replace(/[&<>"]/g, function(idx) {
        return {
          '&': "&amp;",
          '<': "&lt;",
          '>': "&gt;",
          '\x22': "&quot;"
        }[idx];
      });
    };
    el.innerHTML = "<style>.mnl{font-size:14px;line-height:1.55;color:#e6e6ea;padding:4px 14px 30px;overflow-wrap:anywhere}.mnl figure{margin:12px 0}.mnl figure svg{width:100%;height:auto;display:block}.mnl figcaption{font-size:12px;color:#909098;text-align:center;margin-top:4px}.mnl h1{font-size:19px;margin:14px 0 6px;color:#fff}.mnl h2{font-size:16px;margin:22px 0 6px;color:#9ec1ff;border-bottom:1px solid #444;padding-bottom:3px}.mnl h3{font-size:14px;margin:14px 0 4px;color:#fff}.mnl p{margin:6px 0}.mnl ul,.mnl ol{margin:6px 0;padding-left:22px}.mnl li{margin:3px 0}.mnl code{background:#1a1a1e;padding:0 4px;border-radius:3px;font-size:12px}.mnl .tw{overflow-x:auto;margin:8px 0}.mnl table{border-collapse:collapse;font-size:12.5px;min-width:100%}.mnl th,.mnl td{border:1px solid #4a4a50;padding:5px 7px;text-align:left;vertical-align:top}.mnl th{background:#3a3a3f}.mnl-bar{position:sticky;top:0;z-index:2;background:#2d2d31;padding:8px 14px;border-bottom:1px solid #151517}.mnl-bar select{width:100%;height:38px;font-size:14px;background:#1a1a1e;color:#fff;border:1px solid #151517;border-radius:6px;padding:0 8px}</style><div style=\"flex:1;overflow:auto\" id=\"mnsc\"><div class=\"mnl-bar\"><select id=\"mns\" aria-label=\"" + escapeHtml2(compute3("Pilih bab")) + ("\" title=\"") + escapeHtml2(compute3("Pilih bab")) + ("\"></select></div><div class=\"mnl\" id=\"mnc\" data-noi18n tabindex=\"0\"></div></div>");
    var mncEl = el.querySelector("#mnc"), mnscEl = el.querySelector("#mnsc"), mnsEl = el.querySelector("#mns");
    mncEl.innerHTML = MANUALItem;
    var optionEl = document.createElement("option");
    optionEl.value = '';
    optionEl.textContent = compute3("Pilih bab");
    mnsEl.appendChild(optionEl);
    [].forEach.call(mncEl.querySelectorAll('h2'), function(el2) {
      var optionEl2 = document.createElement("option");
      optionEl2.value = el2.id;
      optionEl2.textContent = el2.textContent;
      mnsEl.appendChild(optionEl2);
    });
    mnsEl.onchange = function() {
      var value = mnsEl.value && mncEl.querySelector('#' + mnsEl.value);
      if (value) {
        mnscEl.scrollTop = value.offsetTop - 52;
        value.setAttribute("tabindex", '-1');
        if (value.focus) {
          value.focus({
            preventScroll: true
          });
        }
      }
      mnsEl.value = '';
    };
  };
  app.openFirstRun = function() {
    var items = [["Selamat datang di GPMix Mobile", "Browser untuk YouTube dan musik, dengan mixer lengkap untuk 2 mic. Mixer tersembunyi di ikon setup di pojok kanan atas; di bawah layar ada slider volume musik dan tombol mute."], ["Audio interface", "Hubungkan interface USB 2 in / 2 out. Input 1 dan 2 dipakai untuk Mic 1 dan Mic 2, output 1/2 untuk Master. Untuk latensi terendah nyalakan USB langsung di panel Audio dan izinkan akses USB. Tanpa interface, mic HP dipakai."], ["Siap dipakai", "Buka YouTube di browser. Scene Default bisa dimuat dari tombol Scene di mixer. Panduan ini bisa dibuka lagi dari Setelan."]], index = 0, flag = false, flag2 = false, count = items.length + 1;
    app.openPanel("Pertama kali", "Panduan singkat", function(el) {
      function sync2() {
        if (engine && engine.firstRunDone) {
          engine.firstRunDone();
        }
        var ovClEl = document.querySelector(".ov .cl");
        if (ovClEl) {
          ovClEl.click();
        }
        if (engine && engine.closeMixer) {
          engine.closeMixer();
        }
      }
      function build() {
        app.mountManual(el);
        var boxEl = document.createElement("div");
        boxEl.className = "row2";
        boxEl.style.cssText = "padding:8px;position:sticky;top:0;background:#26262a;z-index:2";
        boxEl.innerHTML = "<button class=\"btn\" id=\"frm\" title=\"Kembali ke panduan\">Kembali ke panduan</button>";
        el.insertBefore(boxEl, el.firstChild);
        boxEl.querySelector("#frm").onclick = function() {
          flag = true;
          render2();
          app.say("Kembali ke panduan");
        };
        var frmEl = boxEl.querySelector("#frm");
        if (frmEl && frmEl.focus) {
          frmEl.focus();
        }
      }
      function render() {
        el.innerHTML = text2 + ("<div class=\"body sp\" style=\"padding:14px;overflow:auto\" role=\"alertdialog\" aria-labelledby=\"fgt\" aria-describedby=\"fgd\"><div class=\"r\" style=\"padding:16px\"><small>Langkah ") + count + " dari " + count + ("</small><h3 id=\"fgt\" style=\"margin:6px 0 8px;font-weight:500;color:#fff\">Baca manual dulu</h3><div id=\"fgd\" style=\"line-height:1.5\">GPMix Mobile bukan pemutar biasa. Supaya suara, mixer, dan lisensi berjalan benar, baca manualnya sebelum mulai. Hanya beberapa menit.<ul style=\"margin:8px 0 0;padding-left:18px\"><li>Cara menyambung audio interface</li><li>Mic, Channel 3, Pad, dan Master</li><li>Rekam, Remote, dan SG Link</li><li>Lisensi dan masa coba</li></ul></div></div>") + ("<div class=\"r\"><label class=\"row2\" style=\"min-height:44px;gap:10px\"><input type=\"checkbox\" id=\"frc\"") + (flag ? '' : " disabled") + (flag2 ? " checked" : '') + (" style=\"width:22px;height:22px;flex:none\"><span style=\"flex:1\">Saya sudah membaca manual</span></label>") + (flag ? '' : "<small id=\"frh\" role=\"status\">Buka manual dulu untuk bisa mencentang.</small>") + "</div>" + ("<div class=\"row2\"><button class=\"btn q\" id=\"frb\" title=\"Langkah sebelumnya\">Kembali</button><button class=\"btn\" id=\"frmn\" title=\"Buka manual\">Buka Manual</button></div>") + ("<div class=\"row2\"><button class=\"btn\" id=\"frn\" ") + (flag && flag2 ? '' : "disabled aria-disabled=\"true\" ") + ("title=\"Selesai dan mulai memakai app\" style=\"width:100%;height:44px\">Mulai pakai</button></div></div>");
        el.querySelector("#frb").onclick = function() {
          index = items.length - 1;
          render2();
        };
        el.querySelector("#frmn").onclick = function() {
          build();
        };
        el.querySelector("#frc").onchange = function() {
          flag2 = this.checked;
          render();
        };
        el.querySelector("#frn").onclick = function() {
          if (flag && flag2) {
            sync2();
          }
        };
        var el2 = el.querySelector(flag ? "#frc" : "#frmn");
        if (el2 && el2.focus) {
          el2.focus();
        }
      }
      function render2() {
        if (index >= items.length) {
          render();
          return;
        }
        el.innerHTML = text2 + ("<div class=\"body sp\" style=\"padding:14px;overflow:auto\"><div class=\"r\" style=\"padding:16px\"><small>Langkah ") + (index + 1) + " dari " + count + ("</small><h3 style=\"margin:6px 0 8px;font-weight:500;color:#fff\">") + items[index][0] + ("</h3><div style=\"line-height:1.5\">") + items[index][1] + ("</div></div><div class=\"row2\"><button class=\"btn q\" id=\"frb\" ") + (index ? '' : "disabled") + (" title=\"Langkah sebelumnya\">Kembali</button><button class=\"btn\" id=\"frn\" title=\"Langkah berikutnya\">Lanjut</button></div></div>");
        el.querySelector("#frb").onclick = function() {
          if (index > 0) {
            index--;
            render2();
          }
        };
        el.querySelector("#frn").onclick = function() {
          index++;
          render2();
          app.say(index >= items.length ? "Baca manual dulu" : items[index][0]);
        };
        var frnEl = el.querySelector("#frn");
        if (frnEl && frnEl.focus) {
          frnEl.focus();
        }
      }
      render2();
    });
  };
  var names = ['Master', "Mic 1", "Mic 2", "Guest", "Browser", "Player", "Pad", "Guest 2"];
  function recStatus() {
    try {
      return engine && engine.recStatus ? JSON.parse(engine.recStatus()) : {
        on: false
      };
    } catch (err) {
      return {
        on: false
      };
    }
  }
  function formatTime(value) {
    value = Math.max(0, Math.floor(value || 0));
    var floored = Math.floor(value / 3600), floored2 = Math.floor(value / 60) % 60, value2 = value % 60;
    return (floored ? floored + ':' + (floored2 < 10 ? '0' : '') : '') + floored2 + ':' + (value2 < 10 ? '0' : '') + value2;
  }
  app.mountRecorder = function(el) {
    var text4 = text2 + ("<div class=\"body sp\" style=\"padding:10px;overflow:auto\">");
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Sumber<small>Yang direkam, sesudah fadernya (channel yang di-mute terekam sunyi)</small></span><select id=\"rsrc\" aria-label=\"Sumber rekaman\" title=\"Pilih sumber rekaman\" style=\"height:36px;min-width:120px;font-size:13px;background:#101014;color:#fff;border:1px solid #5a5a62;border-radius:4px\"></select></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span>Folder simpan<small id=\"rfold\" data-noi18n></small></span><button class=\"btn q\" id=\"rpick\" title=\"Pilih folder untuk menyimpan rekaman\" aria-label=\"Pilih folder rekaman\">Pilih folder</button><button class=\"btn q\" id=\"rstd\" title=\"Kembali ke folder standar (Music/GPMix Mobile)\" style=\"display:none\">Standar</button></div><div class=\"row2\" style=\"margin-top:6px\"><span>Tanya folder tiap rekam<small>Saat Mulai rekam, pilih foldernya dulu (hanya untuk rekaman itu)</small></span><div class=\"sw\" id=\"rask\" role=\"switch\" tabindex=\"0\" aria-label=\"Tanya folder tiap rekam\" title=\"Tanya folder tiap kali mulai merekam\"><i></i></div></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><span><b data-noi18n id=\"rtime\" style=\"font-size:22px\">0:00</b><small id=\"rstat\">Siap merekam</small></span><button class=\"btn\" id=\"rgo\" title=\"Mulai / berhenti merekam\" style=\"min-width:120px\">Mulai rekam</button></div></div>";
    text4 += "<div class=\"r\"><div class=\"row2\"><small id=\"rlast\" style=\"margin:0\">Belum ada rekaman</small><button class=\"btn q\" id=\"rply\" title=\"Putar rekaman terakhir di Media\" style=\"display:none\">Putar</button><button class=\"btn q\" id=\"rdel\" title=\"Hapus rekaman terakhir dari HP (bisa diurungkan)\" style=\"display:none\">Hapus</button><button class=\"btn q\" id=\"rrm\" title=\"Keluarkan rekaman terakhir dari daftar, file tetap di HP\" style=\"display:none\">Keluarkan</button></div><div id=\"rundo\"></div><small>File WAV 24 bit stereo, sekitar 16 MB per menit. Rekaman tetap berjalan saat mixer ditutup.</small></div></div>";
    text4 += "<div class=\"r\" id=\"rhist\" style=\"display:none\"><small style=\"margin:0 0 4px\">Rekaman sebelumnya</small><div id=\"rhl\"></div></div>";
    el.innerHTML = text4;
    var rfoldEl = el.querySelector('#rfold'), rpickEl = el.querySelector("#rpick"), rstdEl = el.querySelector("#rstd"), raskEl = el.querySelector("#rask"), flag = false, temp = null;
    function recFolder() {
      var state2 = {};
      try {
        if (engine && engine.recFolder) {
          state2 = JSON.parse(engine.recFolder());
        }
      } catch (err) {} rfoldEl.textContent = state2.name || '';
      rstdEl.style.display = state2.custom ? '' : 'none';
      flag = !!state2.ask;
      raskEl.classList.toggle('on', flag);
      raskEl.setAttribute("aria-checked", flag ? "true" : "false");
    }
    app.recFolderDone = function(value) {
      recFolder();
      var callback = temp;
      temp = null;
      if (callback && value) {
        callback();
      } else {
        if (callback) {
          app.say("Folder tidak dipilih, rekaman tidak dimulai");
        }
      }
    };
    rpickEl.onclick = function() {
      if (engine && engine.recPickFolder) {
        temp = null;
        engine.recPickFolder(false);
      }
    };
    rstdEl.onclick = function() {
      if (engine && engine.recClearFolder) {
        engine.recClearFolder();
        recFolder();
        app.say("Folder rekaman standar");
      }
    };
    (function() {
      function recSetAsk() {
        if (!engine || !engine.recSetAsk) {
          return;
        }
        flag = !flag;
        engine.recSetAsk(flag);
        recFolder();
        app.say("Tanya folder tiap rekam " + (flag ? "nyala" : "mati"));
      }
      raskEl.onclick = recSetAsk;
      raskEl.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          recSetAsk();
        }
      };
    }
    ());
    recFolder();
    var rplyEl = el.querySelector("#rply");
    rplyEl.onclick = function() {
      if (engine && engine.recPlayLast && engine.recPlayLast()) {
        app.say("Memutar rekaman di Media");
      }
    };
    var rdelEl = el.querySelector("#rdel"), rrmEl = el.querySelector("#rrm"), rundoEl = el.querySelector("#rundo");
    function build(value, value2, delay) {
      if (!engine || !engine.recTrash || !value) {
        return;
      }
      if (!engine.recTrash(value, !!delay)) {
        app.say(app.tr("Tidak bisa sekarang"));
        return;
      }
      var boxEl = document.createElement("div");
      boxEl.className = "row2";
      boxEl.style.cssText = "margin:3px 0";
      var noteEl = document.createElement("small");
      noteEl.style.margin = '0';
      noteEl.textContent = app.tr(delay ? "Dihapus: " : "Dikeluarkan dari daftar: ") + value2;
      var buttonEl = document.createElement("button");
      buttonEl.className = "btn";
      buttonEl.textContent = app.tr("Urungkan");
      buttonEl.title = app.tr("Kembalikan rekaman ini");
      buttonEl.setAttribute("aria-label", app.tr("Urungkan") + ' ' + value2);
      var timer = setTimeout(function() {
        if (boxEl.parentNode) {
          boxEl.parentNode.removeChild(boxEl);
        }
      }, delay ? 12000 : 10000);
      buttonEl.onclick = function() {
        clearTimeout(timer);
        if (engine.recUndo(value)) {
          app.say(app.tr("Rekaman dikembalikan"));
        }
        if (boxEl.parentNode) {
          boxEl.parentNode.removeChild(boxEl);
        }
        recHistory();
      };
      boxEl.appendChild(noteEl);
      boxEl.appendChild(buttonEl);
      rundoEl.appendChild(boxEl);
      app.say(app.tr(delay ? "Rekaman dihapus. Ketuk Urungkan dalam 12 detik untuk mengembalikan" : "Rekaman dikeluarkan dari daftar. File tetap di HP"));
      recHistory();
    }
    rdelEl.onclick = function() {
      var last = recStatus().last || {};
      build(last.uri, last.name || '', true);
    };
    rrmEl.onclick = function() {
      var last = recStatus().last || {};
      build(last.uri, last.name || '', false);
    };
    var rhistEl = el.querySelector("#rhist"), rhlEl = el.querySelector('#rhl');
    function recHistory() {
      if (!engine || !engine.recHistory) {
        return;
      }
      var items = [];
      try {
        items = JSON.parse(engine.recHistory());
      } catch (err) {} rhlEl.innerHTML = '';
      rhistEl.style.display = items.length ? '' : "none";
      items.forEach(function(options) {
        var boxEl = document.createElement("div");
        boxEl.className = "row2";
        boxEl.style.cssText = "margin:2px 0";
        var noteEl = document.createElement("small");
        noteEl.style.margin = '0';
        noteEl.textContent = options.n || '';
        var buttonEl = document.createElement("button");
        buttonEl.className = "btn q";
        buttonEl.textContent = app.tr("Hapus");
        buttonEl.title = "Hapus rekaman ini dari HP (bisa diurungkan)";
        buttonEl.setAttribute("aria-label", "Hapus rekaman " + (options.n || ''));
        buttonEl.onclick = function() {
          build(options.u, options.n || '', true);
        };
        var buttonEl2 = document.createElement('button');
        buttonEl2.className = "btn q";
        buttonEl2.textContent = app.tr("Keluarkan");
        buttonEl2.title = "Keluarkan dari daftar, file tetap di HP";
        buttonEl2.setAttribute("aria-label", "Keluarkan rekaman " + (options.n || '') + (" dari daftar"));
        buttonEl2.onclick = function() {
          build(options.u, options.n || '', false);
        };
        var labelEl = document.createElement("span");
        labelEl.style.cssText = "display:flex;gap:6px";
        labelEl.appendChild(buttonEl);
        labelEl.appendChild(buttonEl2);
        boxEl.appendChild(noteEl);
        boxEl.appendChild(labelEl);
        rhlEl.appendChild(boxEl);
      });
    }
    recHistory();
    var rsrcEl = el.querySelector("#rsrc"), rgoEl = el.querySelector("#rgo"), rtimeEl = el.querySelector("#rtime"), rstatEl = el.querySelector("#rstat"), rlastEl = el.querySelector("#rlast");
    names.forEach(function(item2, index) {
      var optionEl = document.createElement("option");
      optionEl.value = String(index);
      optionEl.textContent = app.dispName ? app.dispName(item2) : item2;
      rsrcEl.appendChild(optionEl);
    });
    rsrcEl.value = String(app.ST["SET|recSrc"] | 0);
    rsrcEl.onchange = function() {
      app.ST["SET|recSrc"] = +rsrcEl.value;
      if (app.save) {
        app.save();
      }
      app.say("Sumber rekaman " + rsrcEl.options[rsrcEl.selectedIndex].textContent);
    };
    var on = null;
    function tick() {
      if (!document.body.contains(rgoEl)) {
        return;
      }
      var options = recStatus();
      if (options.on !== on) {
        on = options.on;
        rgoEl.textContent = app.tr(options.on ? "Berhenti" : "Mulai rekam");
        rgoEl.className = 'btn' + (options.on ? ' d' : '');
        rgoEl.setAttribute("aria-pressed", options.on ? "true" : "false");
        rsrcEl.disabled = !!options.on;
      }
      rtimeEl.textContent = formatTime(options.on ? options.secs : 0);
      rstatEl.textContent = app.tr(options.on ? "Merekam " + (app.dispName ? app.dispName(names[options.src | 0]) : names[options.src | 0]) + (options.dropped > 0 ? " (penyimpanan lambat: ada bagian yang hilang)" : '') : "Siap merekam");
      var last = options.last || {};
      rlastEl.textContent = last.name ? app.tr("Tersimpan: ") + last.name + ' (' + formatTime(last.secs) + app.tr(") di ") + last.where + (last.full ? app.tr(" (batas 4 GB)") : '') + (last.err ? app.tr(" (gagal menulis file)") : '') + (last.dropped > 0 ? " · " + (last.dropped | 0) + ' ' + app.tr("frame hilang") : '') : last.err ? app.tr("Rekaman gagal: penyimpanan penuh atau tidak bisa ditulis") : app.tr("Belum ada rekaman");
      rplyEl.style.display = last.name && !options.on ? '' : "none";
      rrmEl.style.display = last.name && !options.on ? '' : "none";
      rdelEl.style.display = last.name && !options.on ? '' : "none";
      setTimeout(tick, 500);
    }
    rgoEl.onclick = function() {
      if (!engine || !engine.recStart) {
        return;
      }
      var temp2 = recStatus();
      if (temp2.on) {
        var state2 = {};
        try {
          state2 = JSON.parse(engine.recStop());
        } catch (err) {} app.say(state2.name ? "Rekaman disimpan" : "Rekaman dihentikan");
      } else {
        var recStart = function() {
          var recStart = engine.recStart(+rsrcEl.value);
          if (recStart) {
            app.say(recStart);
            rstatEl.textContent = app.tr(recStart);
          } else {
            app.say("Merekam " + (app.dispName ? app.dispName(names[+rsrcEl.value]) : names[+rsrcEl.value]));
          }
          on = null;
          tick();
        };
        if (flag && engine.recPickFolder) {
          temp = recStart;
          engine.recPickFolder(true);
          return;
        }
        recStart();
        return;
      }
      on = null;
      tick();
    };
    tick();
  };
  setInterval(function() {
    if (window.__gpkHidden || !engine || !engine.recStatus) {
      return;
    }
    var rekamEl = document.querySelector("button[data-k=\"Rekam\"]");
    if (!rekamEl) {
      return;
    }
    var options = recStatus();
    if (app.mountSettingsTabs) {
      rekamEl.dataset.rec = options.on ? '1' : '';
      rekamEl.style.display = options.on ? '' : "none";
    }
    if (options.on) {
      rekamEl.textContent = '● ' + formatTime(options.secs);
      rekamEl.style.background = "#a02828";
      rekamEl.setAttribute("aria-label", app.tr("Merekam") + ' ' + formatTime(options.secs));
    } else {
      if (rekamEl.style.background) {
        rekamEl.textContent = app.tr("Rekam");
        rekamEl.style.background = "#4a4a50";
        rekamEl.setAttribute("aria-label", app.tr("Rekam: Rekam ke file WAV, pilih sumbernya"));
      }
    }
  }, 1000);
}
());
(function() {
  var mountSettings = AM.mountSettings, mountPlayer = AM.mountPlayer, mountRecorder = AM.mountRecorder, state = {
    set: 0
  }, value = 0;
  function build(el, value2, idx, items) {
    el.innerHTML = '';
    var boxEl = document.createElement("div"), boxEl2 = document.createElement("div");
    boxEl.setAttribute("role", "tablist");
    boxEl.setAttribute("aria-label", AM.tr(value2));
    boxEl.style.cssText = "flex:none;display:flex;gap:6px;padding:8px 10px 0";
    boxEl2.style.cssText = "flex:none";
    el.appendChild(boxEl);
    el.appendChild(boxEl2);
    var mapped = items.map(function(item, index) {
      var buttonEl = document.createElement("button");
      buttonEl.type = "button";
      buttonEl.textContent = item[0];
      return buttonEl.title = item[2], buttonEl.setAttribute("role", "tab"), buttonEl.style.cssText = "flex:1;height:34px;border:1px solid #151517;border-radius:4px;font-size:14px;cursor:pointer", buttonEl.onclick = function() {
        build2(index);
        AM.say(item[0]);
      }, boxEl.appendChild(buttonEl), buttonEl;
    });
    boxEl.onkeydown = function(ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") {
        return;
      }
      ev.preventDefault();
      var index = 1 - state[idx];
      build2(index);
      mapped[index].focus();
    };
    function build2(key) {
      state[idx] = key;
      mapped.forEach(function(el2, index) {
        var flag = index === key;
        el2.setAttribute("aria-selected", flag ? "true" : "false");
        el2.tabIndex = flag ? 0 : -1;
        el2.style.background = flag ? "#70a0e0" : "#4a4a50";
        el2.style.color = flag ? "#101014" : "#fff";
      });
      var boxEl3 = document.createElement("div");
      boxEl3.setAttribute("role", "tabpanel");
      boxEl3.style.cssText = "display:flex;flex-direction:column";
      boxEl2.innerHTML = '';
      boxEl2.appendChild(boxEl3);
      items[key][1](boxEl3);
      if (AM.applyLang) {
        AM.applyLang(el);
      }
    }
    build2(state[idx]);
  }
  AM.mountSettingsTabs = function(value2) {
    build(value2, "Setelan", "set", [["Umum", mountSettings, "Setelan umum"], ["Audio", AM.mountAudio, "Pengaturan dan status audio"]]);
  };
  AM.mountSettings = AM.mountSettingsTabs;
  var text = "<style>.md{display:flex;flex-direction:column;gap:8px}.md .top{margin:0}.md .top .r{margin:0}.md .tp{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.md .tp button{height:40px;width:auto;margin:0;padding:0;border-radius:7px;border:1px solid #151517;color:#fff;font-size:15px;cursor:pointer;background:linear-gradient(#707078,#55555c 48%,#4c4c52 52%,#3a3a40);box-shadow:inset 0 1px 0 #ffffff26}.md .tp button:active{background:#38383e;box-shadow:inset 0 3px 6px #0009}.md .tp .pp{background:linear-gradient(#55c455,#36a336 52%,#25702a);font-size:17px}.md .tp #rgo{font-size:0;min-width:0;background:linear-gradient(#f06a6a,#e04040 52%,#9c2c2c)}.md .tp #rgo:before{content:\"\";display:inline-block;width:15px;height:15px;border-radius:50%;background:#fff;vertical-align:middle}.md .tp #rgo[aria-pressed=true]{box-shadow:inset 0 3px 6px #0009,0 0 0 2px #e04040}.md .tp #rgo[aria-pressed=true]:before{border-radius:2px}.md .tg2{display:flex;gap:4px}.md .tg2 .btn{flex:1;height:30px;margin:0;font-size:11px;background:#4a4a50;color:#909098;border:1px solid #151517}.md .tg2 .btn.on{background:#70a0e0;color:#101014}.md .lcd{background:linear-gradient(#101014,#1c1c20);border:1px solid #151517;border-radius:5px;padding:6px 10px}.md .lcd .l1{display:flex;align-items:baseline;gap:10px}.md .lcd .big{font-size:22px;font-weight:700;color:#fff;font-variant-numeric:tabular-nums}.md .lcd #rtime{font-size:13px!important;color:#909098;margin-left:auto}.md .lcd #rstat{font-size:10px;color:#909098}.md .lcd .tt{font-size:13px;color:#70a0e0}.md .lcd .ts{margin:0}.md .lcd .seek{height:26px}.md .art{height:84px;margin:0}.md .lt{display:flex;gap:6px}.md .lt button{flex:1;height:32px;border-radius:4px;border:1px solid #151517;font-size:13px;cursor:pointer}</style>";
  AM.mountPlayer = function(el) {
    mountPlayer(el);
    var pl7El = el.querySelector(".pl7");
    if (!pl7El || !mountRecorder) {
      return;
    }
    var compute = function(value2) {
      return pl7El.querySelector(value2);
    }, build2 = function(value2) {
      var divEl = document.createElement("div");
      if (value2) {
        divEl.className = value2;
      }
      return divEl;
    }, el2 = build2();
    pl7El.appendChild(el2);
    mountRecorder(el2);
    var bodyEl = el2.querySelector(".body");
    if (!bodyEl) {
      return;
    }
    var compute2 = function(value2) {
      var el15 = el2.querySelector(value2);
      return el15 ? el15.closest('.r') : null;
    }, el3 = compute2("#rsrc"), temp = compute2("#rpick"), temp2 = compute2("#rlast"), rhistEl = el2.querySelector("#rhist"), el4 = build2('md');
    el4.insertAdjacentHTML("beforeend", text);
    var el5 = build2("top sp");
    if (el3) {
      el5.appendChild(el3);
    }
    el4.appendChild(el5);
    var engine = window.AndroidEngine, playerState = function() {
      try {
        return JSON.parse(engine.playerState());
      } catch (err) {
        return {};
      }
    }, temp3 = compute("#psk"), build3 = function(value2, value3, value4) {
      var buttonEl = document.createElement("button");
      return buttonEl.type = "button", buttonEl.innerHTML = value3, buttonEl.title = value2, buttonEl.setAttribute("aria-label", value2), buttonEl.onclick = value4, buttonEl;
    }, run = function(value2) {
      temp3.dispatchEvent(new KeyboardEvent("keydown",  {
        key: value2,
        bubbles: true
      }));
    }, rgoEl = el2.querySelector("#rgo"), el6 = build2('tp');
    [compute("#ppv"), build3("Mundur 5 detik", "&#9194;&#65038;", function() {
      run("ArrowLeft");
    }), build3("Berhenti", "&#9209;&#65038;", function() {
      if (!engine || !engine.playerCmd) {
        return;
      }
      if (playerState().playing) {
        engine.playerCmd("toggle", 0);
      }
      engine.playerCmd("seek", 0);
    }), compute("#ppp"), rgoEl, build3("Maju 5 detik", "&#9193;&#65038;", function() {
      run("ArrowRight");
    }), compute("#pnx")].forEach(function(item) {
      if (item) {
        item.classList.remove("btn");
        el6.appendChild(item);
      }
    });
    if (rgoEl) {
      rgoEl.style.minWidth = '0';
      rgoEl.title = "Mulai / berhenti merekam";
      var run2 = function() {
        var text2 = rgoEl.getAttribute("aria-pressed") === "true" ? "Berhenti merekam" : "Mulai rekam";
        rgoEl.setAttribute("aria-label", AM.tr ? AM.tr(text2) : text2);
      };
      new MutationObserver(run2).observe(rgoEl,  {
        attributes: true,
        attributeFilter: ["aria-pressed"],
        childList: true
      });
      run2();
    }
    el4.appendChild(el6);
    var el7 = build2("tg2");
    ["#o_repeat", "#o_shuffle", "#o_fade"].forEach(function(value2) {
      var el15 = compute(value2);
      if (el15) {
        el7.appendChild(el15);
      }
    });
    el4.appendChild(el7);
    var el8 = build2("lcd sp"), el9 = build2('l1'), bigEl = compute("#ppo");
    if (bigEl) {
      bigEl.className = "big";
      el9.appendChild(bigEl);
    }
    var rtimeEl = el2.querySelector("#rtime"), rstatEl = el2.querySelector("#rstat");
    if (rstatEl) {
      el9.appendChild(rstatEl);
    }
    if (rtimeEl) {
      el9.appendChild(rtimeEl);
    }
    el8.appendChild(el9);
    [compute("#ptt"), compute("#pts"), compute(".seek")].forEach(function(item) {
      if (item) {
        el8.appendChild(item);
      }
    });
    el4.appendChild(el8);
    var el10 = compute(".lyw");
    if (el10) {
      el4.appendChild(el10);
    }
    var el11 = compute(".art");
    if (el11) {
      el4.appendChild(el11);
    }
    var el12 = build2('lt'), el13 = build2(), el14 = build2('sp');
    el12.setAttribute("role", "tablist");
    var mapped = ["Daftar putar", "Rekaman"].map(function(value2, index) {
      var buttonEl = document.createElement("button");
      buttonEl.type = "button";
      buttonEl.textContent = value2;
      buttonEl.setAttribute("role", "tab");
      return buttonEl.title = value2, buttonEl.onclick = function() {
        render(index);
        AM.say(value2);
      }, el12.appendChild(buttonEl), buttonEl;
    });
    function render(display) {
      value = display;
      mapped.forEach(function(el15, index) {
        var flag = index === display;
        el15.setAttribute("aria-selected", flag ? 'true' : "false");
        el15.style.background = flag ? "#70a0e0" : "#4a4a50";
        el15.style.color = flag ? "#101014" : "#fff";
      });
      el13.style.display = display ? "none" : '';
      el14.style.display = display ? '' : 'none';
    }
    [compute("#pls"), compute("#pad"), compute("#pfd"), compute(".tip")].forEach(function(item) {
      if (item) {
        el13.appendChild(item);
      }
    });
    [temp2, rhistEl, temp].forEach(function(item) {
      if (item) {
        el14.appendChild(item);
      }
    });
    el4.appendChild(el12);
    el4.appendChild(el13);
    el4.appendChild(el14);
    [].slice.call(pl7El.children).forEach(function(el15) {
      if (el15.tagName !== "STYLE") {
        el15.style.display = "none";
      }
    });
    pl7El.appendChild(el4);
    render(value);
    if (AM.applyLang) {
      AM.applyLang(el4);
    }
  };
  AM.openRecTab = function() {
    value = 1;
    if (AM.openPlayer) {
      AM.openPlayer();
    }
  };
}
());
(function() {
  var callback = null, timerId = 0;
  function compute(el) {
    return !!el && (el.tagName == "INPUT" && /^(text|search|number|email|password|tel|url)$/.test(el.type) || el.tagName == "TEXTAREA");
  }
  function build(el) {
    if (el.closest("#gpk-ask")) {
      return null;
    }
    var innerHeight = window.innerHeight, parentNode, options;
    for (parentNode = el.parentNode; parentNode && parentNode !== document.body; parentNode = parentNode.parentNode) {
      options = getComputedStyle(parentNode);
      if (parentNode.parentNode === document.body && parentNode.id !== 'app' && options.position == "fixed" && options.display == 'flex' && parentNode.firstElementChild) {
        var parentNode3 = parentNode, first = parentNode.firstElementChild, ovEl = [parentNode3.style.alignItems, parentNode3.style.paddingTop, first.style.maxHeight];
        return parentNode3.style.alignItems = "flex-start", parentNode3.style.paddingTop = "24px", first.style.maxHeight = "48vh", function() {
          parentNode3.style.alignItems = ovEl[0];
          parentNode3.style.paddingTop = ovEl[1];
          first.style.maxHeight = ovEl[2];
        };
      }
    }
    var topVal = el.getBoundingClientRect().top;
    if (topVal < innerHeight * 0.36) {
      return null;
    }
    var ovEl = el.closest(".ov"), items = [], el2;
    for (el2 = el.parentNode; ovEl && el2 && el2 !== ovEl; el2 = el2.parentNode) {
      if (/(auto|scroll)/.test(getComputedStyle(el2).overflowY)) {
        items.push(el2);
      }
    }
    if (items.length) {
      var boxEl = document.createElement("div");
      return boxEl.setAttribute("aria-hidden", "true"), boxEl.style.cssText = "flex:none;height:" + Math.round(innerHeight * 0.6) + 'px', items[0].appendChild(boxEl), items.forEach(function(el3) {
        var value = el.getBoundingClientRect().top - Math.max(el3.getBoundingClientRect().top + 12, innerHeight * 0.24);
        if (value > 0) {
          el3.scrollTop += value;
        }
      }), function() {
        if (boxEl.parentNode) {
          boxEl.parentNode.removeChild(boxEl);
        }
      };
    }
    if (ovEl) {
      var items2 = [ovEl.style.transform, ovEl.style.transition];
      return ovEl.style.transition = "none", ovEl.style.transform = "translateY(-" + Math.round(topVal - innerHeight * 0.24) + "px)", function() {
        ovEl.style.transform = items2[0];
        ovEl.style.transition = items2[1];
      };
    }
    return null;
  }
  document.addEventListener("focusin", function(ev) {
    if (!compute(ev.target)) {
      return;
    }
    clearTimeout(timerId);
    if (callback) {
      callback();
      callback = null;
    }
    callback = build(ev.target);
  });
  document.addEventListener("focusout", function(ev) {
    if (compute(ev.target) && callback) {
      clearTimeout(timerId);
      timerId = setTimeout(function() {
        if (callback) {
          callback();
          callback = null;
        }
      }, 300);
    }
  });
}
());
(function() {
  if (!window.MutationObserver) {
    return;
  }
  var styleEl = document.createElement("style");
  styleEl.textContent = ".gpk-dlg{padding-bottom:var(--gpkcover,0px)!important;box-sizing:border-box}.gpk-dlg>*{max-height:calc(100vh - var(--gpkcover,0px) - 24px)!important;overflow:auto}";
  document.head.appendChild(styleEl);
  new MutationObserver(function(items) {
    items.forEach(function(item) {
      [].forEach.call(item.addedNodes, function(gpkDlgEl) {
        if (gpkDlgEl.nodeType == 1 && gpkDlgEl.id !== "app" && gpkDlgEl.id !== "gpk-ask" && gpkDlgEl.style.position == "fixed" && parseFloat(gpkDlgEl.style.bottom) === 0) {
          gpkDlgEl.classList.add("gpk-dlg");
        }
      });
    });
  }).observe(document.body,  {
    childList: true
  });
}
());
(function() {
  var styleEl = document.createElement("style");
  styleEl.textContent = ".ov{bottom:var(--gpkcover,0px)!important;transition:none!important;box-shadow:none!important}";
  document.head.appendChild(styleEl);
}
());
