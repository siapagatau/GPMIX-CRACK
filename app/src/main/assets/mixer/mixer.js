/* mixer.js - tampilan mixer utama.
   Membangun channel strip (fader, meter, mute, solo, pan, send, insert), dock, panel, dan memuat
   scene pabrik. Titik masuk: AM.mountMixer. */
(function() {
  var AM = window.AM;
  AM.mountMixer = function(gpkfullEl, value, options) {
    options = options || {};
    if (AM.ST["SET|sendDb"] === undefined) {
      ["Mic 1", 'Mic 2'].forEach(function(text3) {
        ["Echo", "Reverb", "Harm", "Chorus"].forEach(function(value6) {
          var text4 = "SEND|" + text3 + '|' + value6, item = AM.ST[text4];
          if (item !== undefined) {
            AM.ST[text4] = item <= 0 ? -60 : Math.max(-60, Math.round((40) * Math.log10(item / 100)));
          }
        });
      });
      AM.ST["SET|sendDb"] = 1;
      if (AM.save) {
        AM.save();
      }
    }
    var state = value ? {
      fd: 150,
      mt: 32,
      cap: 34,
      ib: 22
    } : {
      fd: 150,
      mt: 28,
      cap: 34,
      ib: 19
    }, isApp = !!(options.app && !options.remote && value), v2masterEl = null, isApp2 = !!(options.app && !options.remote);
    AM.capture = !!(isApp2 && window.AndroidEngine && AndroidEngine.appCaptureOn && AndroidEngine.appCaptureOn() === true);
    if (isApp) {
      var max = Math.max(130, Math.round((window.innerHeight || 360) - 30 - 40 - 34 - 22 - 18 - 28));
      state = {
        fd: max,
        mt: Math.round(max / 4.7),
        cap: 34,
        ib: 19
      };
      v2masterEl = document.createElement("div");
      v2masterEl.className = "v2master";
    }
    if (options.desktop) {
      var max2 = Math.max(150, Math.min(700, Math.round(options.fdH || 300)));
      state = {
        fd: max2,
        mt: Math.round(max2 / 4.7),
        cap: 34,
        ib: 26
      };
    }
    gpkfullEl.innerHTML = AM.phoneStatus + ("<div class=\"ab\"><span>&#8592;</span><span>&#8635;</span><div class=\"u\">youtube.com</div><span style=\"width:34px\"></span></div><div id=\"web\" style=\"flex:1;position:relative;overflow:hidden\"></div>");
    var webEl = gpkfullEl.querySelector("#web");
    if (options.app) {
      gpkfullEl.innerHTML = '';
      webEl = document.createElement("div");
      webEl.style.display = "none";
      gpkfullEl.appendChild(webEl);
    }
    webEl.innerHTML = "<div style=\"height:" + (value ? 150 : 200) + ("px;background:#000;display:flex;align-items:center;justify-content:center;color:#6a6a72;font-size:40px\">&#9654;</div>") + (value ? '' : "<div style=\"height:10px;background:#2a2a2e;border-radius:3px;margin:12px 14px;width:70%\"></div><div style=\"height:10px;background:#2a2a2e;border-radius:3px;margin:10px 14px;width:50%\"></div><div style=\"height:10px;background:#2a2a2e;border-radius:3px;margin:10px 14px;width:85%\"></div>") + ("<div class=\"gear\" id=\"gear\" tabindex=\"0\" role=\"button\" style=\"top:10px\" aria-label=\"Buka mixer\">&#9881;</div><div class=\"vol\" id=\"vol\" tabindex=\"0\" role=\"slider\" style=\"top:") + (value ? "60px" : "150px") + ("\" aria-label=\"Volume musik (sama dengan fader Browser)\"><span style=\"font-size:14px\">&#9835;</span><div class=\"tr\" id=\"tr\"><i id=\"fill\"></i></div><span class=\"pc\" id=\"pc\"></span></div>");
    var boxEl = document.createElement("div");
    boxEl.className = 'sh';
    boxEl.innerHTML = "<div class=\"grab\" tabindex=\"0\" role=\"button\" aria-label=\"Tutup mixer\"></div><div class=\"gr\"></div>";
    gpkfullEl.appendChild(boxEl);
    var boxEl2 = document.createElement("div");
    boxEl2.className = "pop";
    boxEl2.innerHTML = "<span class=\"pv\">0</span><div class=\"pt\"><i></i></div><span class=\"pn\"></span>";
    gpkfullEl.appendChild(boxEl2);
    var boxEl3 = document.createElement('div');
    boxEl3.className = 'ov';
    boxEl3.style.top = value ? "30px" : "110px";
    boxEl3.innerHTML = "<div class=\"hd\"><div class=\"t\"><b class=\"ot\"></b><span class=\"os\"></span></div><button class=\"by oby\">Aktif</button><button class=\"cl\" aria-label=\"Tutup editor\">&#10005;</button></div><div class=\"obody\" style=\"flex:1;overflow:auto;display:flex;flex-direction:column;min-height:0\"></div>";
    gpkfullEl.appendChild(boxEl3);
    AM.closePanel = function() {
      boxEl3.classList.remove('open');
    };
    if (!document.getElementById("gpk433")) {
      var styleEl = document.createElement("style");
      styleEl.id = "gpk433";
      styleEl.textContent = ".gpkfull>.ov{top:0!important}.gpkfull>*:not(.ov):not(style):not([aria-live]){visibility:hidden!important}";
      document.head.appendChild(styleEl);
    }
    (function() {
      var panelState = function() {
        if (options.app && !options.remote) {
          gpkfullEl.classList.toggle("gpkfull", boxEl3.classList.contains("open") && boxEl3.dataset.p === "Meter Suite");
        }
        try {
          if (window.AndroidEngine && AndroidEngine.panelState) {
            AndroidEngine.panelState(boxEl3.classList.contains("open") ? boxEl3.dataset.p || "editor" : '');
          }
        } catch (err) {}
      };
      if (window.MutationObserver) {
        new MutationObserver(panelState).observe(boxEl3,  {
          attributes: true,
          attributeFilter: ["class", "data-p"]
        });
      }
      panelState();
    }
    ());
    var obodyEl = boxEl3.querySelector(".obody"), state2 = {}, temp = null;
    function toggle(idx) {
      var item = state2[idx];
      if (item) {
        var stored = AM.g(idx, 1);
        item.classList.toggle('on', !!stored);
        item.setAttribute("aria-checked", stored ? "true" : "false");
      }
    }
    AM.repaintIns = function(value6) {
      toggle(value6);
    };
    var flag = false;
    function buildDUCKKEY(text3, options3) {
      options3 = options3 || {};
      var items5 = [["Mic 1", 0], ['Mic 2', 1], ["Guest", 9], ["Guest 2", 14], ["Pad", 10], ["SG Link", 11], ["Browser", 2], ["Player", 3]], k = options3.k || "DUCKKEY|" + text3, def = options3.def !== undefined ? options3.def : text3 == "SG Link" ? 16899 : text3 == "Mic 1" ? 2 : text3 == 'Mic 2' ? 1 : text3 == "Browser" || text3 == 'Player' ? 17923 : 3, boxEl6 = document.createElement("div"), boxEl7 = document.createElement("div"), boxEl8 = document.createElement("div"), boxEl9 = document.createElement('div');
      boxEl6.style.cssText = "flex:none;padding:8px 10px 4px";
      boxEl6.setAttribute("role", "group");
      boxEl6.setAttribute("aria-label", options3.label || "Input key " + AM.dispName(text3));
      boxEl7.textContent = options3.label || "Input key";
      boxEl7.style.cssText = "font-size:11px;color:#fff;margin-bottom:5px";
      boxEl8.style.cssText = "display:flex;flex-wrap:wrap;gap:5px";
      items5.forEach(function(item) {
        if (item[0] == text3) {
          return;
        }
        var buttonEl7 = document.createElement("button");
        buttonEl7.textContent = AM.dispName ? AM.dispName(item[0]) : item[0];
        buttonEl7.title = (options3.label ? "Pakai sebagai sumber chord dan nada: " : "Pakai sebagai input key: ") + buttonEl7.textContent + (item[0] == 'Pad' ? " (Pad juga perlu DUCK menyala di strip Pad)" : '');
        buttonEl7.setAttribute("aria-label", (options3.label || "Input key") + ' ' + item[0]);
        function render6() {
          var isG = !!(AM.g(k, def) & 1 << item[1]);
          buttonEl7.style.cssText = "height:28px;padding:0 10px;font-size:11px;border-radius:5px;cursor:pointer;border:1px solid " + (isG ? "#70a0e0" : "#151517") + (";background:") + (isG ? "#70a0e0" : "#2d2d31") + (";color:") + (isG ? "#101014" : "#909098");
          buttonEl7.setAttribute("aria-pressed", isG ? "true" : "false");
        }
        buttonEl7.onclick = function() {
          AM.p(k, AM.g(k, def) ^ 1 << item[1]);
          render6();
          AM.say((options3.label || "Input key") + ' ' + item[0] + (AM.g(k, def) & 1 << item[1] ? " nyala" : " mati"));
        };
        render6();
        boxEl8.appendChild(buttonEl7);
      });
      boxEl9.textContent = options3.hint || "Suara channel yang menyala menurunkan channel ini. Ikut disimpan di Scene.";
      boxEl9.style.cssText = "font-size:10px;color:#909098;margin-top:5px;line-height:1.4";
      boxEl6.appendChild(boxEl7);
      boxEl6.appendChild(boxEl8);
      boxEl6.appendChild(boxEl9);
      if (AM.applyLang) {
        AM.applyLang(boxEl6);
      }
      return boxEl6;
    }
    function tempo(value6, value7, text3, text4, value8, value9) {
      boxEl3.querySelector(".ot").textContent = value6;
      boxEl3.querySelector(".os").textContent = value7;
      obodyEl.innerHTML = '';
      var obyEl = boxEl3.querySelector(".oby");
      temp = value9 || null;
      if (text3 == 'strip' || text3 == 'strip7') {
        obyEl.style.display = "none";
        AM.mountStrip(obodyEl,  {
          inst: value8,
          suffix: text3 == "strip7" ? ' 7': ''
        });
      } else {
        var text5 = value8 ? text4 + '@' + value8 : text4, boxEl6 = document.createElement("div");
        boxEl6.className = "body";
        boxEl6.style.cssText = "flex:1;overflow:auto;padding:8px 10px 14px";
        if (AM.base(text4) == "Ducking" && flag && value8) {
          obodyEl.appendChild(buildDUCKKEY(value8));
        }
        if (text4 == "Harm" && !value8) {
          obodyEl.appendChild(buildDUCKKEY("Harm",  {
            k: "HARMKEY|Harm",
            def: 12,
            label: "Sumber chord dan nada",
            hint: "Harmonizer mendengarkan sumber yang menyala untuk mencari nada dan chord. Tidak ada yang menyala atau tidak ada suara: memakai suara masukannya sendiri. Ikut disimpan di Scene."
          }));
        }
        obodyEl.appendChild(boxEl6);
        AM.mountEditor(boxEl6, text5,  {
          badges: text4 == "Echo" ? [function(callback) {
            var engine = window.AndroidEngine, tempo = engine && engine.tempo ? engine.tempo() : 0;
            return callback("Base") == 1 ? engine ? tempo > 0 ? "Tempo terdeteksi: " + Math.round(tempo) + " BPM" : "Tempo belum terdeteksi" : "Tempo terdeteksi: " + (94 + Math.round(Math.random() * 4)) + " BPM" : "Waktu manual";
          }
          ]: text4 == "Harm" ? [function(callback) {
            var names10 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], harmInfo = AM.harmInfo;
            if (callback("Key Mode") != 1) {
              return "Nada manual";
            }
            if (harmInfo && harmInfo.root >= 0) {
              return "Nada " + names10[harmInfo.root] + (harmInfo.minor ? " minor" : " major") + (harmInfo.music ? AM.g("HARMKEY|Harm", 12) == 12 ? " (dari musik)" : " (dari sumber)" : " (dari suara)");
            }
            return "Mendengarkan musik untuk mencari nada...";
          }
          ]: text4 == 'Chorus' ? [function(callback) {
            return callback("Sync") == 1 ? "Tempo ikut deteksi" : "Tempo bebas";
          }
          ]: text4 == "Denoise" ? [function(callback) {
            return ["Latensi 10,7 ms", "Latensi 5,3 ms", "Latensi 2,7 ms", "Latensi 0 ms (kualitas paling rendah)"][callback("Latency")];
          }, function() {
            return "Tekan Mulai Learn di ruangan sunyi: tanpa Learn derau hanya sedikit berkurang";
          }
          ]: []
        });
        var oby2El = boxEl3.querySelector(".oby2");
        if (oby2El) {
          var parts = String(value9 || '').split('|');
          oby2El.style.display = parts[0] == "INS" && AM.slotIdx && AM.slotIdx(parts[1], parts[2]) >= 0 ? '' : "none";
        }
        if (value9) {
          obyEl.style.display = '';
          var stored = AM.g(value9, 1);
          obyEl.classList.toggle("off", !stored);
          obyEl.textContent = stored ? "Aktif" : "Bypass";
        } else {
          obyEl.style.display = "none";
        }
      }
      boxEl3.dataset.p = '';
      boxEl3.classList.add("open");
      var clEl = boxEl3.querySelector('.cl');
      if (clEl && clEl.focus) {
        clEl.focus();
      }
    }
    boxEl3.querySelector(".cl").onclick = function() {
      boxEl3.classList.remove("open");
    };
    var buttonEl = document.createElement("button");
    buttonEl.className = "by oby2";
    buttonEl.textContent = "Kosongkan";
    buttonEl.title = "Kosongkan slot ini";
    buttonEl.setAttribute("aria-label", "Kosongkan slot ini");
    buttonEl.style.cssText = "display:none;margin-left:6px";
    boxEl3.querySelector(".oby").parentNode.insertBefore(buttonEl, boxEl3.querySelector(".oby").nextSibling);
    buttonEl.onclick = function() {
      var parts = String(temp || '').split('|');
      if (parts[0] != "INS") {
        return;
      }
      boxEl3.classList.remove("open");
      AM.slotDel(parts[1], parts[2]);
    };
    boxEl3.querySelector(".oby").onclick = function() {
      if (!temp) {
        return;
      }
      var value6 = AM.g(temp, 1) ? 0 : 1;
      AM.p(temp, value6);
      toggle(temp);
      this.classList.toggle('off', !value6);
      this.textContent = value6 ? "Aktif" : "Bypass";
      AM.say(value6 ? "Insert aktif" : "Insert bypass");
    };
    var g = AM.g("FADER|Browser", -12), callback = null, volEl = webEl.querySelector("#vol"), trEl = webEl.querySelector("#tr"), fillEl = webEl.querySelector("#fill"), pcEl = webEl.querySelector("#pc"), timerId;
    function render() {
      fillEl.style.height = AM.d2p(g) * 100 + '%';
      pcEl.textContent = AM.fmtDb(g) + " dB";
      volEl.setAttribute("aria-valuetext", AM.fmtDb(g) + " dB");
    }
    function saveFADER(value6) {
      g = AM.q(value6);
      AM.p("FADER|Browser", g);
      render();
      if (callback) {
        callback();
      }
    }
    var app = options.app && !options.remote, state3 = {};
    if (app) {
      try {
        var LOCKS = AM.ST.LOCKS;
        if (!Array.isArray(LOCKS)) {
          LOCKS = JSON.parse(localStorage.getItem("gpmix_faderlock") || '[]');
          AM.ST.LOCKS = LOCKS.slice();
          if (AM.save) {
            AM.save();
          }
        } else {
          localStorage.setItem("gpmix_faderlock", JSON.stringify(LOCKS));
        }
        LOCKS.forEach(function(idx) {
          state3[idx] = 1;
        });
      } catch (err) {}
    }
    function faderLocks() {
      try {
        var engine = window.AndroidEngine;
        if (app && engine && engine.faderLocks) {
          engine.faderLocks(Object.keys(state3).join(','));
        }
      } catch (err) {}
    }
    faderLocks();
    function run(ev) {
      if (state3.Browser) {
        return;
      }
      var rect = trEl.getBoundingClientRect();
      saveFADER(AM.qf(AM.p2d((rect.bottom - ev.clientY) / rect.height)));
    }
    function toggle2() {
      volEl.classList.add("open");
      clearTimeout(timerId);
      timerId = setTimeout(function() {
        volEl.classList.remove("open");
      }, 2500);
    }
    volEl.addEventListener("pointerdown", function(ev) {
      toggle2();
      if (volEl.classList.contains("open") && ev.target.closest(".tr")) {
        run(ev);
      }
    });
    volEl.addEventListener("pointermove", function(ev) {
      if (ev.buttons && volEl.classList.contains("open")) {
        run(ev);
        toggle2();
      }
    });
    volEl.addEventListener("keydown", function(ev) {
      var item = {
        ArrowUp: 1,
        ArrowDown: -1,
        ArrowRight: 1,
        ArrowLeft: -1
      }[ev.key];
      if (!item) {
        return;
      }
      ev.preventDefault();
      toggle2();
      if (state3.Browser) {
        return;
      }
      saveFADER(AM.qf(Math.min(6, g <= -60 && item > 0 ? -59.5 : g + item * (ev.shiftKey ? 6 : 0.5))));
    });
    function toggle3() {
      boxEl.classList.add("open");
    }
    var gearEl = webEl.querySelector("#gear");
    gearEl.onclick = toggle3;
    gearEl.onkeydown = function(ev) {
      if (ev.key == "Enter" || ev.key == ' ') {
        ev.preventDefault();
        toggle3();
      }
    };
    var grabEl = boxEl.querySelector(".grab");
    grabEl.onclick = function() {
      if (options.remote) {
        return;
      }
      if (options.app && window.AndroidEngine) {
        AndroidEngine.closeMixer();
        return;
      }
      boxEl.classList.remove("open");
      boxEl3.classList.remove("open");
    };
    grabEl.onkeydown = function(ev) {
      if (ev.key == "Enter" || ev.key == ' ') {
        grabEl.onclick();
      }
    };
    var ptEl = boxEl2.querySelector(".pt"), iEl = boxEl2.querySelector('i'), pvEl = boxEl2.querySelector('.pv'), pnEl = boxEl2.querySelector(".pn"), height = -60, value2 = 12, height2 = value2 - height;
    function compute(value6) {
      if (value6 <= -59.5) {
        return "off";
      }
      var isAbs = Math.abs(value6 - Math.round(value6)) < 0.05, text3 = isAbs ? String(Math.abs(Math.round(value6))) : Math.abs(value6).toFixed(1);
      return (value6 > 0.04 ? '+' : value6 < -0.04 ? '\u2212' : '') + text3 + " dB";
    }
    var state4 = {};
    [["Mic 1", "Channel 1"], ["Mic 2", "Channel 2"], ["Guest", "Channel 3"], ["Guest 2", "Channel 4"]].forEach(function(item) {
      Object.defineProperty(state4, item[0],  {
        enumerable: true,
        get: function() {
          return AM.g("CHN2", 0) || AM.g("CHR|" + item[0], 0) ? item[1] : undefined;
        }
      });
    });
    var state5 = {
      Chorus: "Chorus",
      Echo: "Delay",
      Reverb: "Reverb",
      Harm: "Harmony",
      Phaser: "Phaser",
      Flanger: "Flanger"
    }, state6 = {
      Chorus: "Cho",
      Echo: "Delay",
      Reverb: "Rev",
      Harm: "Harm",
      Phaser: "Pha",
      Flanger: "Fla"
    }, state7 = {
      Chorus: "Chorus",
      Echo: 'Echo',
      Reverb: "Reverb",
      Harm: "Harmonizer",
      Phaser: "Phaser",
      Flanger: "Flanger"
    }, state8 = {};
    Object.keys(state5).forEach(function(idx) {
      state8[idx] = state5[idx];
    });
    Object.keys(state8).forEach(function(key) {
      var text3 = String(AM.g("NAME|" + key, '') || '');
      if (text3) {
        state5[key] = text3;
      }
    });
    var names = ["Mic 1", "Mic 2", "Guest", "Guest 2", "Browser", "Player", "Pad", "SG Link", "Master"];
    function runNAME() {
      names.forEach(function(key) {
        var text3 = String(AM.g("NAME|" + key, '') || '');
        if (text3) {
          state5[key] = text3;
        } else {
          delete state5[key];
        }
      });
    }
    runNAME();
    AM.renameChan = function(key, callback) {
      build(state5[key] || state4[key] || key, function(value6) {
        var text3 = !value6 || value6 === (state4[key] || key) ? '' : value6;
        AM.p("NAME|" + key, text3);
        if (!text3 && ["Mic 1", "Mic 2", "Guest", "Guest 2"].indexOf(key) >= 0) {
          AM.p("CHR|" + key, 1);
        }
        runNAME();
        setAuxNames();
        AM.say(key + ': ' + AM.dispName(key));
        if (callback) {
          callback();
        }
      });
    };
    AM.defaultChanName = function(text3, callback) {
      AM.p("NAME|" + text3, '');
      if (["Mic 1", "Mic 2", 'Guest', "Guest 2"].indexOf(text3) >= 0) {
        AM.p("CHR|" + text3, 1);
      }
      runNAME();
      setAuxNames();
      AM.say(text3 + ': ' + AM.dispName(text3));
      if (callback) {
        callback();
      }
    };
    AM.dispName = function(idx) {
      return state5[idx] || state4[idx] || idx;
    };
    function build(value6, callback) {
      var boxEl6 = document.createElement("div");
      boxEl6.style.cssText = "position:fixed;inset:0;z-index:1000;background:#0008;display:flex;align-items:center;justify-content:center";
      boxEl6.setAttribute("role", "dialog");
      boxEl6.setAttribute("aria-label", "Ganti nama");
      var boxEl7 = document.createElement("div");
      boxEl7.style.cssText = "background:#232326;border:1px solid #70a0e0;border-radius:10px;padding:12px;width:240px;display:flex;flex-direction:column;gap:8px";
      var inputEl = document.createElement("input");
      inputEl.type = "text";
      inputEl.maxLength = 40;
      inputEl.value = value6;
      inputEl.setAttribute("aria-label", "Nama baru");
      inputEl.setAttribute("data-noi18n", '');
      inputEl.style.cssText = "height:36px;background:#101014;color:#fff;border:1px solid #34343a;border-radius:6px;padding:0 8px;font-size:15px";
      var boxEl8 = document.createElement("div");
      boxEl8.style.cssText = "display:flex;gap:6px";
      function build4(value7, value8) {
        var buttonEl = document.createElement("button");
        buttonEl.textContent = value7;
        buttonEl.style.cssText = "flex:1;min-height:36px;border-radius:6px;border:1px solid #151517;background:#4a4a50;color:#fff;font:14px sans-serif";
        return buttonEl.onclick = value8, buttonEl;
      }
      function run9() {
        if (boxEl6.parentNode) {
          boxEl6.parentNode.removeChild(boxEl6);
        }
      }
      boxEl8.appendChild(build4("Batal", run9));
      boxEl8.appendChild(build4("Simpan", function() {
        run9();
        callback(inputEl.value.trim());
      }));
      boxEl7.appendChild(inputEl);
      boxEl7.appendChild(boxEl8);
      boxEl6.appendChild(boxEl7);
      document.body.appendChild(boxEl6);
      inputEl.focus();
      inputEl.select();
      inputEl.addEventListener("keydown", function(ev) {
        if (ev.key == "Enter") {
          ev.preventDefault();
          run9();
          callback(inputEl.value.trim());
        } else {
          if (ev.key == "Escape") {
            run9();
          }
        }
      });
    }
    function compute2() {
      return ["Mic 1", "Mic 2", "Guest", "Guest 2"].map(function(idx) {
        return state4[idx] ? '1' : '';
      }).join(',');
    }
    function setAuxNames() {
      var state20 = {};
      Object.keys(state8).forEach(function(idx) {
        state20[idx] = state5[idx];
      });
      state20.__chn = AM.g("CHN2", 0) ? '1' : '';
      ["Mic 1", "Mic 2", "Guest", "Guest 2"].forEach(function(text3) {
        state20['c:' + text3] = state4[text3] ? '1' : '';
      });
      AM._cf = compute2();
      try {
        if (window.AndroidEngine && AndroidEngine.setAuxNames) {
          AndroidEngine.setAuxNames(JSON.stringify(state20));
        }
      } catch (err) {}
    }
    AM.pushAuxNames = setAuxNames;
    setAuxNames();
    AM.syncNames = function() {
      var flag4 = false;
      try {
        var parsed = JSON.parse(localStorage.getItem("gpmix_chnames") || '{}'), flag5 = false;
        Object.keys(state8).forEach(function(key) {
          if (parsed[key]) {
            if (!AM.g("NAME|" + key, '')) {
              AM.p("NAME|" + key, parsed[key]);
            }
            delete parsed[key];
            flag5 = true;
          }
        });
        if (flag5) {
          localStorage.setItem("gpmix_chnames", JSON.stringify(parsed));
        }
      } catch (err) {} Object.keys(state8).forEach(function(idx) {
        var text3 = String(AM.g("NAME|" + idx, '') || '') || state8[idx];
        if (state5[idx] !== text3) {
          state5[idx] = text3;
          flag4 = true;
        }
      });
      runNAME();
      if (flag4 || AM._cf !== compute2()) {
        setAuxNames();
      }
    };
    AM.renameAux = function(idx, callback) {
      build(state5[idx], function(value6) {
        var text3 = value6 && value6 !== state8[idx] ? value6 : '';
        AM.p("NAME|" + idx, text3);
        state5[idx] = text3 || state8[idx];
        setAuxNames();
        AM.say(state8[idx] + ': ' + state5[idx]);
        if (callback) {
          callback();
        }
      });
    };
    function computeSSL(text3) {
      var mapped = [0, 1, 2, 3, 4, 5].map(function(value6) {
        return AM.g("SSL|" + text3 + '|' + value6, undefined);
      }), items5;
      if (mapped.every(function(item) {
        return item === undefined;
      })) {
        items5 = text3 == "Mic 1" || text3 == "Mic 2" ? names2.filter(function(idx) {
          return AM.g("SEND|" + text3 + '|' + idx, state9[idx]) > -59.5;
        }) : [];
      } else {
        items5 = mapped.map(function(text4) {
          return text4 && text4 != '-' ? text4 : '';
        });
      } while (items5.length < 6) {
        items5.push('');
      }
      return items5.slice(0, 6);
    }
    function saveSSL(text3, idx, value6) {
      var items5 = computeSSL(text3);
      items5.forEach(function(item2, index) {
        AM.p("SSL|" + text3 + '|' + index, item2 || '-');
      });
      var item = items5[idx];
      if (item) {
        AM.p("SEND|" + text3 + '|' + item, -60);
        AM.p("SMUTE|" + text3 + '|' + item, 0);
        AM.p("SPRE|" + text3 + '|' + item, 0);
      }
      AM.p("SSL|" + text3 + '|' + idx, value6 || '-');
      if (value6) {
        AM.p("SEND|" + text3 + '|' + value6, -60);
        AM.p("SMUTE|" + text3 + '|' + value6, 0);
        AM.p("SPRE|" + text3 + '|' + value6, 0);
      }
    }
    function compute3(value6, value7) {
      var value8 = 26, value9 = 13, value10 = 10.5, PI = Math.PI * 0.75, max4 = Math.max(0, Math.min(1, (value6 - height) / height2));
      function compute24(value11, value12) {
        var value13 = -PI + 2 * PI * value11, value14 = -PI + 2 * PI * value12, sine = value9 + value10 * Math.sin(value13), cosine = value9 - value10 * Math.cos(value13), sine2 = value9 + value10 * Math.sin(value14), cosine2 = value9 - value10 * Math.cos(value14);
        return 'M' + sine.toFixed(2) + ' ' + cosine.toFixed(2) + ' A' + value10 + ' ' + value10 + " 0 " + (value14 - value13 > Math.PI ? 1 : 0) + " 1 " + sine2.toFixed(2) + ' ' + cosine2.toFixed(2);
      }
      return "<svg width=\"" + value8 + ("\" height=\"") + value8 + ("\" viewBox=\"0 0 ") + value8 + ' ' + value8 + ("\" aria-hidden=\"true\"><circle cx=\"") + value9 + "\" cy=\"" + value9 + ("\" r=\"12.2\" fill=\"#1e1e22\" stroke=\"#151517\"/><path d=\"") + compute24(0, 1) + ("\" stroke=\"#35353c\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/>") + (max4 > 0.005 ? "<path d=\"" + compute24(0, max4) + ("\" stroke=\"") + (value7 ? "#aa7e50" : "#6a88b0") + ("\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/>") : '') + "</svg>";
    }
    function compute4(idx, value6, items5) {
      items5 = items5 || {};
      if (items5[idx]) {
        return false;
      }
      return items5[idx] = 1, computeSSL(idx).some(function(item) {
        return !!item && (item === value6 || compute4(item, value6, items5));
      });
    }
    function buildSPRE(el, options3) {
      var n = options3.n, isW = options3.w < 80;
      el.innerHTML = '';
      el.style.justifyContent = "flex-start";
      el.style.minHeight = '0';
      el.style.overflowY = "auto";
      el.style.alignItems = "stretch";
      el.style.padding = "0 2px";
      var items5 = computeSSL(n), value6 = -1;
      items5.forEach(function(item, index) {
        if (item) {
          value6 = index;
        }
      });
      items5.forEach(function(idx, index) {
        if (index > value6 + 1) {
          return;
        }
        var boxEl6 = document.createElement("div");
        boxEl6.style.cssText = "display:flex;align-items:center;gap:2px;height:30px;min-width:0";
        var buttonEl7 = document.createElement("button");
        buttonEl7.style.cssText = "flex:1;min-width:0;height:26px;font-size:" + (isW ? '10' : "10.5") + ("px;padding:0 3px;text-align:") + (isW ? "center" : 'left') + (";border-radius:4px;border:1px solid #151517;background:#2d2d31;color:") + (idx ? "#e8e8f0" : "#8a8a92") + (";white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer");
        var idx2 = idx && AM.g("SPRE|" + n + '|' + idx, 0);
        buttonEl7.textContent = idx ? (isW && state5[idx] === state8[idx] ? state6[idx] : state5[idx]) + (idx2 ? isW ? '·P' : " ·Pre" : '') : isW ? '—' : "None";
        buttonEl7.setAttribute("aria-label", AM.dispName(n) + " send " + (index + 1) + ': ' + (idx ? state5[idx] + (idx2 ? ", pre fader" : '') : "None") + (". Pilih tujuan send"));
        buttonEl7.title = "Pilih tujuan send (None = lepas send)";
        buttonEl7.onclick = function() {
          var state20 = {};
          items5.forEach(function(key, index2) {
            if (key && index2 != index) {
              state20[key] = 1;
            }
          });
          var items6 = [{
            t: (idx ? "      " : "✓  ") + ("None (lepas send)"),
            tip: "None",
            f: function() {
              saveSSL(n, index, '');
              AM.say(AM.dispName(n) + " send " + (index + 1) + (": dilepas"));
              buildSPRE(el, options3);
            }
          }];
          names2.slice().forEach(function(key) {
            if (!state20[key] && !(options3.aux && (key === n || compute4(key, n)))) {
              items6.push({
                t: (idx == key ? "✓  " : "      ") + state5[key],
                tip: state5[key],
                f: function() {
                  if (idx != key) {
                    saveSSL(n, index, key);
                    AM.say(AM.dispName(n) + " send " + (index + 1) + " = " + state5[key] + (" (level off, tahan knob untuk menaikkan)"));
                    buildSPRE(el, options3);
                  }
                }
              });
            }
          });
          build2("Send " + (index + 1) + " · " + AM.dispName(n), items6);
        };
        boxEl6.appendChild(buttonEl7);
        if (idx) {
          var text3 = 'SEND|' + n + '|' + idx, text5 = "SMUTE|" + n + '|' + idx, text6 = "SPRE|" + n + '|' + idx, boxEl7 = document.createElement("div");
          boxEl7.tabIndex = 0;
          boxEl7.setAttribute("role", "slider");
          boxEl7.setAttribute("aria-valuemin", height);
          boxEl7.setAttribute("aria-valuemax", value2);
          boxEl7.style.cssText = "position:relative;flex:none;width:26px;height:26px;touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent";
          var italicEl = document.createElement('i');
          italicEl.style.cssText = "position:absolute;left:-8px;right:-8px;top:-8px;bottom:-8px";
          var compute24 = function() {
            return AM.g(text3, -60);
          };
          function build4() {
            var value12 = compute24(), stored = AM.g(text5, 0);
            boxEl7.innerHTML = compute3(value12, stored);
            boxEl7.appendChild(italicEl);
            var labelEl2 = document.createElement("span");
            labelEl2.style.cssText = "position:absolute;left:0;right:0;top:8px;text-align:center;font-size:8px;line-height:10px;pointer-events:none;color:" + (stored ? "#e09040" : "#c8c8d0") + (stored ? ";text-decoration:line-through" : '');
            labelEl2.textContent = stored ? 'M' : value12 <= -59.5 ? '' : String(Math.round(value12));
            boxEl7.appendChild(labelEl2);
            boxEl7.setAttribute("aria-valuenow", Math.round(value12));
            boxEl7.setAttribute("aria-valuetext", (value12 <= -59.5 ? "off" : compute(value12)) + (stored ? ", mute" : '') + (AM.g(text6, 0) ? ", pre fader" : ''));
            boxEl7.setAttribute("aria-label", "Level send " + state5[idx] + ' ' + AM.dispName(n));
            boxEl7.title = "Tahan lalu geser = level, lepas tanpa geser = menu, ketuk = mute, ketuk 2x = ketik nilai";
          }
          build4();
          AM.__smute = AM.__smute || {};
          AM.__smute[text5] = build4;
          var value7 = 0, text4 = '', value8 = 0, value9 = 0, flag4 = false, value10 = 0, value11 = 0;
          function save(value12, value13) {
            value12 = Math.max(height, Math.min(value2, Math.round(value12 * (value13 ? 10 : 2)) / (value13 ? 10 : 2)));
            AM.p(text3, +value12.toFixed(1));
            build4();
          }
          function toggle5() {
            var rect = boxEl7.getBoundingClientRect(), rect2 = gpkfullEl.getBoundingClientRect(), max4 = Math.max(40, Math.min(rect.top - rect2.top - 60, rect2.height - 175));
            var right = rect.right - rect2.left + 10;
            if (right + 52 > rect2.width - 8) {
              right = rect.left - rect2.left - 62;
            }
            boxEl2.style.left = right + 'px';
            boxEl2.style.top = max4 + 'px';
            pnEl.textContent = state5[idx] + ' · ' + AM.dispName(n);
            render6();
            boxEl2.classList.add('on');
          }
          function render6() {
            iEl.style.height = (compute24() - height) / height2 * 100 + '%';
            pvEl.textContent = compute(compute24());
          }
          function save2() {
            var rect = boxEl7.getBoundingClientRect();
            build2(state5[idx] + ' · ' + AM.dispName(n), [{
              t: (idx2 ? '      ' : "✓  ") + ("Post fader"),
              tip: "Post fader",
              f: function() {
                AM.p(text6, 0);
                buildSPRE(el, options3);
                AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + (": post fader"));
              }
            },  {
              t: (idx2 ? "✓  " : "      ") + ("Pre fader"),
              tip: "Pre fader",
              f: function() {
                AM.p(text6, 1);
                buildSPRE(el, options3);
                AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + (": pre fader"));
              }
            },  {
              t: AM.g(text5, 0) ? "Nyalakan send": "Mute send",
              tip: "Mute send",
              f: function() {
                AM.p(text5, AM.g(text5, 0) ? 0 : 1);
                build4();
                AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + (AM.g(text5, 0) ? " mute" : " nyala"));
              }
            },  {
              t: "Ketik nilai...",
              tip: "Ketik nilai",
              f: function() {
                setTimeout(tick, 0);
              }
            },  {
              t: "Reset (off, -60 dB)",
              tip: "Reset",
              f: function() {
                AM.p(text3, -60);
                build4();
                AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + " off");
              }
            },  {
              t: "Buka editor " + state7[idx],
              tip: "Buka editor",
              f: function() {
                tempo(AM.PL[idx].title, /^(Chorus|Phaser|Flanger)$/.test(idx) ? 'Aux' : "Aux · 100% wet", 'ed', idx, null, null);
              }
            },  {
              t: "Lepas send (None)",
              tip: "Lepas send",
              f: function() {
                saveSSL(n, index, '');
                buildSPRE(el, options3);
                AM.say(AM.dispName(n) + " send " + (index + 1) + (": dilepas"));
              }
            }]);
          }
          function tick() {
            AM.askValue(boxEl7, Math.round(compute24() * 10) / 10, height, value2, 'dB', function(value12) {
              save(value12, true);
              AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + ' ' + compute(compute24()));
            });
          }
          boxEl7.addEventListener("pointerdown", function(ev) {
            try {
              boxEl7.setPointerCapture(ev.pointerId);
            } catch (err) {} value8 = ev.clientY;
            value9 = compute24();
            flag4 = false;
            text4 = "wait";
            clearTimeout(value7);
            value7 = setTimeout(function() {
              text4 = "hold";
              boxEl7.style.outline = "2px solid #e0c040";
              boxEl7.style.borderRadius = "50%";
              toggle5();
              if (navigator.vibrate) {
                try {
                  navigator.vibrate(15);
                } catch (err) {}
              }
            }, 350);
          });
          boxEl7.addEventListener("pointermove", function(ev) {
            if (text4 != 'hold') {
              return;
            }
            var clientY = value8 - ev.clientY;
            if (Math.abs(clientY) > 4) {
              flag4 = true;
            }
            if (flag4) {
              save(value9 + clientY * 0.6);
              render6();
            }
          });
          function save3(value12) {
            clearTimeout(value7);
            boxEl7.style.outline = '';
            if (text4 == "hold") {
              boxEl2.classList.remove('on');
              text4 = '';
              if (!value12) {
                if (flag4) {
                  AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + ' ' + compute(compute24()));
                } else {
                  save2();
                }
              }
              return;
            }
            if (text4 == "wait" && !value12) {
              value10++;
              clearTimeout(value11);
              if (value10 >= 2) {
                value10 = 0;
                tick();
              } else {
                value11 = setTimeout(function() {
                  if (value10 == 1) {
                    AM.p(text5, AM.g(text5, 0) ? 0 : 1);
                    build4();
                    AM.say("Send " + state5[idx] + ' ' + AM.dispName(n) + (AM.g(text5, 0) ? " mute" : " nyala"));
                  }
                  value10 = 0;
                }, 280);
              }
            }
            text4 = '';
          }
          boxEl7.addEventListener("pointerup", function() {
            save3(false);
          });
          boxEl7.addEventListener("pointercancel", function() {
            save3(true);
          });
          boxEl7.addEventListener("contextmenu", function(ev) {
            ev.preventDefault();
            clearTimeout(value7);
            if (text4 != "hold") {
              save2();
            }
          });
          boxEl7.addEventListener("keydown", function(ev) {
            var item = {
              ArrowUp: 1,
              ArrowRight: 1,
              ArrowDown: -1,
              ArrowLeft: -1
            }[ev.key];
            if (item) {
              ev.preventDefault();
              var ctrlKey = ev.ctrlKey || ev.metaKey;
              save(compute24() + item * (ctrlKey ? 0.1 : 0.5) * (ev.shiftKey ? 10 : 1), ctrlKey);
              AM.say('Send ' + state5[idx] + ' ' + AM.dispName(n) + ' ' + compute(compute24()));
            } else {
              if (ev.key == 'm' || ev.key == 'M') {
                AM.p(text5, AM.g(text5, 0) ? 0 : 1);
                build4();
              } else {
                if (ev.key == "Enter") {
                  tick();
                } else {
                  if (ev.key == "ContextMenu" || ev.shiftKey && ev.key == "F10") {
                    ev.preventDefault();
                    save2();
                  }
                }
              }
            }
          });
          boxEl6.appendChild(boxEl7);
        }
        el.appendChild(boxEl6);
      });
      if (window.__gpkFit) {
        window.__gpkFit();
      }
    }
    var names2 = ["Chorus", "Echo", "Reverb", "Harm", "Phaser", "Flanger"], state9 = {
      Chorus: -60,
      Echo: -28,
      Reverb: -18,
      Harm: -60,
      Phaser: -60,
      Flanger: -60
    }, compute5 = function(text3) {
      return text3 == "Vocal" ? "Channel Strip" : text3;
    }, items = [["Vocal", "strip"], ["Tune", "Pitch Corrector"], ["DIST", "Distortion"], ["Mega", "Megaphone"], ["Trem", "Tremolo"], ['Pan', "AutoPan"], ["Denoise", "Denoise"], ["Expander", "Expander"], ['EQ', 'EQ'], ["De-Esser", "De-Esser"], ['Comp', "Comp"], ["Limiter", "Limiter"]];
    if (!AM.ST.DEF106) {
      var isSome = !Object.keys(AM.ST).some(function(key) {
        return /^(SLOT|INS|SEND|FADER|SSL|ORD)\|/.test(key);
      });
      if (isSome) {
        ["Mic 1", "Mic 2"].forEach(function(text3) {
          for (var i = 1; i < 6; i++) {
            AM.ST["SLOT|" + text3 + '|' + i] = '-';
          }
        });
        ["Browser", "Player", "Pad", "SG Link", "Master"].forEach(function(text3) {
          for (var i = 0; i < 6; i++) {
            AM.ST["SLOT|" + text3 + '|' + i] = '-';
          }
        });
      }
      AM.ST.DEF106 = 1;
      if (AM.save) {
        AM.save();
      }
    }
    ['Mic 1', "Mic 2"].forEach(function(text3) {
      if (AM.ST["SPLIT|" + text3]) {
        return;
      }
      var names10 = ["Channel Strip", "Pitch Corrector", "Distortion", "Megaphone", "Tremolo", "AutoPan"], names11 = ["Denoise", "Expander", 'EQ', "De-Esser", "Comp", "Limiter"], items5 = [], key;
      for (key = 0; key < 6; key++) {
        var text4 = String(AM.g("SLOT|" + text3 + '|' + key, '') || '');
        if (text4 === '-') {
          continue;
        }
        if (text4 === '') {
          text4 = names10[key];
        }
        if (text4 == "Channel Strip") {
          names11.forEach(function(item) {
            items5.push(item);
          });
        } else {
          items5.push(text4);
        }
      }
      items5 = items5.slice(0, 12);
      for (key = 0; key < 12; key++) {
        AM.ST["SLOT|" + text3 + '|' + key] = items5[key] || '-';
      }
      if (!+AM.g("INS|" + text3 + "|Vocal", 1)) {
        names11.forEach(function(item) {
          AM.ST["INS|" + text3 + '|' + item] = 0;
        });
      }
      AM.ST["INS|" + text3 + "|Vocal"] = 1;
      var text5 = String(AM.g("ORD|" + text3, '') || '');
      if (text5) {
        AM.ST['ORD|' + text3] = text5.split(',').map(function(part) {
          return part == "Vocal" ? names11.join(',') : part;
        }).join(',');
      }
      AM.ST["SPLIT|" + text3] = 1;
      if (AM.save) {
        AM.save();
      }
    });
    ["Mic 1", "Mic 2"].forEach(function(text3) {
      if (AM.ST["SIX|" + text3]) {
        return;
      }
      var compute24 = function(value6) {
        for (var i = 0; i < items.length; i++) {
          if (items[i][1] == value6 || items[i][0] == value6) {
            return items[i][0];
          }
        }
        return value6;
      }, items5 = [], key, items6 = [];
      for (key = 0; key < 12; key++) {
        items5.push(String(AM.g("SLOT|" + text3 + '|' + key, '') || ''));
      }
      for (key = 6; key < 12; key++) {
        if (items5[key] && items5[key] !== '-') {
          items6.push(items5[key]);
        }
      }
      items6.forEach(function(item) {
        var index = -1;
        for (key = 0; key < 6; key++) {
          if (items5[key] === '-') {
            index = key;
            break;
          }
        }
        if (index >= 0) {
          items5[index] = item;
        } else {
          AM.ST["INS|" + text3 + '|' + compute24(item)] = 0;
        }
      });
      for (key = 0; key < 6; key++) {
        AM.ST["SLOT|" + text3 + '|' + key] = items5[key];
      }
      for (key = 6; key < 12; key++) {
        delete AM.ST["SLOT|" + text3 + '|' + key];
      }
      AM.ST["SIX|" + text3] = 1;
      if (AM.save) {
        AM.save();
      }
    });
    ["Mic 1", "Mic 2"].forEach(function(text3) {
      if (AM.ST["CSBACK|" + text3]) {
        return;
      }
      var names10 = ["Denoise", "Expander", 'EQ', "De-Esser", "Comp", "Limiter"], items5 = [], key, value6 = 0;
      for (key = 0; key < 12; key++) {
        items5.push(String(AM.g("SLOT|" + text3 + '|' + key, '') || ''));
      }
      names10.forEach(function(item) {
        if (items5.indexOf(item) >= 0) {
          value6++;
        }
      });
      if (value6 == 6) {
        var items6 = [], value7 = 0, value8 = 0;
        names10.forEach(function(item) {
          if (AM.g("INS|" + text3 + '|' + item, 1)) {
            value8 = 1;
          }
        });
        items5.forEach(function(text4) {
          if (names10.indexOf(text4) >= 0) {
            if (!value7) {
              value7 = 1;
              items6.push("Channel Strip");
            }
          } else {
            if (text4 && text4 !== '-') {
              items6.push(text4);
            }
          }
        });
        names10.forEach(function(item) {
          AM.ST['INS|' + text3 + '|' + item] = 1;
        });
        AM.ST['INS|' + text3 + "|Vocal"] = value8;
        for (key = 0; key < 6; key++) {
          AM.ST["SLOT|" + text3 + '|' + key] = items6[key] || '-';
        }
        for (key = 6; key < 12; key++) {
          delete AM.ST["SLOT|" + text3 + '|' + key];
        }
        items6.slice(6).forEach(function(item) {
          AM.ST['INS|' + text3 + '|' + item] = 0;
        });
      }
      AM.ST["CSBACK|" + text3] = 1;
      if (AM.save) {
        AM.save();
      }
    });
    if (AM.ST["SPM|Guest 2"] === undefined && AM.ST["SPM|Guest"]) {
      AM.ST["SPM|Guest 2"] = 1;
      AM.ST["SPW|Guest 2"] = 100;
      AM.ST["SPL|Guest 2"] = -100;
      AM.ST["SPR|Guest 2"] = 100;
      if (AM.save) {
        AM.save();
      }
    }
    var items2 = [{
      n: "Mic 1",
      s: 'In 1',
      db: -4,
      sends: 1,
      ins: items,
      on: [1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1],
      w: value ? 112: 98
    },  {
      n: "Mic 2",
      s: "In 2",
      db: -5.5,
      sends: 1,
      ins: items,
      on: [1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1],
      w: value ? 112: 98
    },  {
      n: "Guest",
      s: "Stereo",
      db: 0,
      guest: 1,
      ins: [],
      on: [],
      w: value ? 88: 62
    },  {
      n: "Guest 2",
      s: "Stereo",
      db: 0,
      guest: 1,
      ins: [],
      on: [],
      w: value ? 88: 62
    },  {
      n: "Browser",
      s: "Bawaan",
      db: null,
      ins: [["TRANS", "Transposer"], ['EQ', 'EQ'], ["WIDE", "Stereo Wider"], ["DUCK", "Ducking"]],
      on: [0, 1, 1, 1],
      w: value ? 88: 62
    },  {
      n: "Player",
      s: "Internal",
      db: -12,
      ins: [["TRANS", "Transposer"], ['EQ', 'EQ'], ["WIDE", "Stereo Wider"], ["DUCK", "Ducking"]],
      on: [0, 1, 1, 1],
      w: value ? 88: 62
    },  {
      n: "Pad",
      s: "Sample",
      db: 0,
      ins: [['DUCK', "padduck"]],
      on: [1],
      w: value ? 88: 62
    },  {
      n: "Chorus",
      s: "Aux",
      db: -14,
      aux: 1,
      ins: [['CHO', 'Chorus'], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: "Echo",
      s: "Aux",
      db: -10,
      aux: 1,
      ins: [["ECHO", 'Echo'], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: 'Reverb',
      s: "Aux",
      db: -8,
      aux: 1,
      ins: [["REV", "Reverb"], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: "Harm",
      s: "Aux",
      db: -10,
      aux: 1,
      ins: [["HARM", "Harm"], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: "Phaser",
      s: "Aux",
      db: -10,
      aux: 1,
      ins: [["PHA", "Phaser"], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: "Flanger",
      s: 'Aux',
      db: -10,
      aux: 1,
      ins: [["FLA", "Flanger"], ['EQ', 'EQ'], ['', ''], ['', '']],
      on: [1, 0, 0, 0],
      w: value ? 88: 62
    },  {
      n: 'Master',
      s: "Out 1/2",
      db: 0,
      ins: [['EQ', 'EQ'], ['MB', "Multiband"], ["BASS", "Bass Booster"], ["LIM", "Limiter"]],
      on: [1, 1, 1, 1],
      w: value ? 122: 72
    }];
    if (options.app && !options.remote) {
      items2.splice(items2.map(function(item) {
        return item.n;
      }).indexOf("Pad") + 1, 0,  {
        n: "SG Link",
        s: "Room",
        db: 0,
        rs: 1,
        ins: [["DUCK", "Ducking"]],
        on: [0],
        w: value ? 88: 62
      });
    }
    AM._show = null;
    var state10 = {
      'Mic 1': 'mic',
      'Mic 2': 'mic',
      Master: "mas"
    }, names3 = ['EQ', "Comp", "Limiter", "De-Esser", "Expander", "Megaphone", "Distortion", "Stereo Wider", "Multiband", "Bass Booster", "Tremolo", "AutoPan", "Phaser", "Flanger", 'Unyson', "Feedback Killer", "Hum Remover"], names4 = ['EQ', "Comp", "Limiter", "De-Esser", "Expander"], compute6 = function(value6) {
      return 6;
    }, compute7 = function(text3) {
      return String(text3).replace(/ \d+$/, '');
    }, combined = names3.concat(["Denoise", "Ducking", "Pitch Corrector", "Transposer", "Echo", "Reverb", "Harm", "Chorus", "Meter Suite", "Channel Strip"]), state11 = {
      mic: combined,
      mus: combined,
      fx: combined,
      mas: combined
    }, state12 = {
      Multiband: "sedang",
      'Feedback Killer': "sedang"
    }, compute8 = function(text3, value6) {
      var temp2 = compute7(value6);
      return state11[text3].indexOf(temp2) >= 0 && !(text3 == "mic" && names4.indexOf(temp2) >= 0 && temp2 == value6);
    }, compute9 = function(items5) {
      return items5[0] == "Vocal" ? "Channel Strip" : items5[1];
    };
    items2.forEach(function(options3) {
      var item = state10[options3.n] || (options3.n == "Browser" || options3.n == "Player" || options3.n == "SG Link" ? "mus" : 'fx');
      options3.slotT = item;
      var filtered = options3.ins.map(function(item3, idx) {
        return {
          d: item3,
          on: options3.on[idx]
        };
      }).filter(function(item3) {
        return item3.d[0];
      }), items5 = [], items6 = [], state20 = {}, item2 = state11[item];
      options3.bname = filtered.map(function(item3) {
        return compute9(item3.d);
      });
      options3.bdef = {};
      filtered.forEach(function(item3) {
        options3.bdef[compute9(item3.d)] = item3.d;
      });
      for (var i = 0; i < compute6(options3); i++) {
        var state21 = options3.ins[i] && options3.ins[i][0] ? {
          d: options3.ins[i],
          on: options3.on[i]
        } : null, stored = AM.g("SLOT|" + options3.n + '|' + i, ''), options4 = null;
        if (stored === '-') {
          options4 = null;
        } else {
          if (stored) {
            var filteredItem = filtered.filter(function(item3) {
              return compute9(item3.d) == stored;
            })[0];
            if (filteredItem) {
              options4 = {
                d: filteredItem.d,
                on: filteredItem.on
              };
            } else {
              if (compute8(item, stored)) {
                options4 = {
                  d: [stored, stored],
                  on: 1,
                  cus: 1
                };
              }
            }
          } else {
            options4 = state21;
          }
        }
        if (options4 && state20[compute9(options4.d)]) {
          options4 = null;
        }
        if (options4) {
          state20[compute9(options4.d)] = 1;
        }
        items5.push(options4 ? options4.d : ['', '']);
        items6.push(options4 ? options4.on : 0);
        if (options4 && options4.cus) {
          options3.cus = (options3.cus || 0) | 1 << i;
        }
      }
      options3.ins = items5;
      options3.on = items6;
    });
    AM.factoryST = function() {
      var state20 = {
        DEF106: 1,
        CHN2: 1
      };
      return items2.forEach(function(options3) {
        var isN = options3.n == "Mic 1" || options3.n == "Mic 2", key;
        for (key = 0; key < 6; key++) {
          state20["SLOT|" + options3.n + '|' + key] = '-';
        }
        if (options3.n != "Master") {
          for (key = 0; key < 6; key++) {
            state20["SSL|" + options3.n + '|' + key] = '-';
            state20["SEND|" + options3.n + '|' + names2[key]] = -60;
          }
        }
        Object.keys(options3.bdef || {}).forEach(function(idx) {
          var item = options3.bdef[idx][0];
          if (item && !(isN && ["Denoise", "Expander", 'EQ', "De-Esser", 'Comp', "Limiter"].indexOf(item) >= 0)) {
            state20["INS|" + options3.n + '|' + item] = 0;
          }
        });
        if (isN) {
          state20["SPLIT|" + options3.n] = 1;
          state20["SIX|" + options3.n] = 1;
          state20["CSBACK|" + options3.n] = 1;
        }
      }), state20;
    };
    AM.__insList = [];
    items2.forEach(function(options3) {
      options3.ins.forEach(function(item) {
        if (item && item[0]) {
          AM.__insList.push([options3.n, item[0], item[1]]);
        }
      });
    });
    if (AM.dockInsList) {
      AM.dockInsList();
    }
    var state13 = {
      Chorus: "CHO",
      Echo: "ECHO",
      Reverb: "REV",
      Harm: "HARM",
      Phaser: "PHA",
      Flanger: "FLA"
    }, compute10 = function(options3, items5) {
      return !!(options3.aux && items5 && items5[0] === state13[options3.n]);
    }, compute11 = function(value6, value7) {
      return value6.ins.some(function(item) {
        return item[0] && compute9(item) == value7;
      });
    }, compute12 = function(value6, value7) {
      var item = items2.filter(function(item2) {
        return item2.n == value6;
      })[0];
      if (!item) {
        return -1;
      }
      for (var i = 0; i < item.ins.length; i++) {
        if (item.ins[i][0] == value7) {
          return i;
        }
      }
      return -1;
    };
    AM.slotIdx = compute12;
    function build2(value6, items5, value7) {
      var boxEl6 = document.createElement("div"), boxEl7 = document.createElement("div"), activeElement = document.activeElement;
      boxEl6.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center";
      boxEl7.setAttribute("role", "menu");
      boxEl7.setAttribute("aria-label", value6);
      boxEl7.style.cssText = "background:#2d2d31;border:1px solid #70a0e0;border-radius:10px;padding:6px 0;width:240px;max-width:90vw;max-height:80vh;overflow:auto;color:#fff;font:14px sans-serif;box-shadow:0 6px 18px #000b";
      function run9() {
        if (boxEl6.parentNode) {
          boxEl6.parentNode.removeChild(boxEl6);
        }
        try {
          if (activeElement && activeElement.focus) {
            activeElement.focus();
          }
        } catch (err) {}
      }
      var boxEl8 = document.createElement("div");
      boxEl8.textContent = value6;
      boxEl8.style.cssText = "font-size:12px;color:#a0a0a8;padding:2px 14px 6px";
      boxEl7.appendChild(boxEl8);
      var items6 = [], el = null;
      if (items5.length >= 8) {
        el = document.createElement("input");
        el.type = "search";
        el.placeholder = "Cari plug-in";
        el.setAttribute("aria-label", "Cari plug-in");
        el.title = "Ketik nama plug-in untuk mencari";
        el.autocomplete = "off";
        el.style.cssText = "display:block;box-sizing:border-box;width:calc(100% - 20px);height:30px;margin:0 10px 6px;padding:0 10px;font:14px sans-serif;color:#fff;background:#101014;border:1px solid #5a5a62;border-radius:6px";
        el.oninput = function() {
          var lower = el.value.trim().toLowerCase();
          items6.forEach(function(el2) {
            el2.style.display = !lower || el2.textContent.toLowerCase().indexOf(lower) >= 0 ? '' : "none";
          });
          var filtered = items6.filter(function(el2) {
            return el2.style.display != "none";
          });
          if (AM.say) {
            AM.say(filtered.length + (" plug-in cocok"));
          }
        };
        el.onkeydown = function(ev) {
          if (ev.key == "ArrowDown") {
            ev.preventDefault();
            var item = items6.filter(function(el2) {
              return el2.style.display != "none";
            })[0];
            if (item) {
              item.focus();
            }
          } else {
            if (ev.key == "Enter") {
              ev.preventDefault();
              var filtered = items6.filter(function(el2) {
                return el2.style.display != "none";
              });
              if (filtered.length == 1) {
                filtered[0].click();
              }
            } else {
              if (ev.key == "Escape") {
                ev.stopPropagation();
                run9();
              }
            }
          }
        };
        boxEl7.appendChild(el);
      }
      items5.forEach(function(options3) {
        var boxEl9 = document.createElement("div");
        boxEl9.setAttribute('role', "menuitem");
        boxEl9.tabIndex = 0;
        boxEl9.textContent = options3.t;
        boxEl9.title = options3.tip || options3.t;
        boxEl9.style.cssText = "height:30px;line-height:30px;padding:0 14px;cursor:pointer;white-space:nowrap";
        boxEl9.onclick = function() {
          run9();
          options3.f();
        };
        boxEl9.onkeydown = function(ev) {
          if (ev.key == "Enter" || ev.key == ' ') {
            ev.preventDefault();
            boxEl9.click();
          } else {
            if (ev.key == "Escape") {
              ev.stopPropagation();
              run9();
            } else {
              if (ev.key == "ArrowDown") {
                ev.preventDefault();
                var item = items6.slice(items6.indexOf(boxEl9) + 1).filter(function(el2) {
                  return el2.style.display != "none";
                })[0];
                if (item) {
                  item.focus();
                }
              } else {
                if (ev.key == "ArrowUp") {
                  ev.preventDefault();
                  var pop = items6.slice(0, items6.indexOf(boxEl9)).filter(function(el2) {
                    return el2.style.display != "none";
                  }).pop();
                  if (pop) {
                    pop.focus();
                  } else {
                    if (el) {
                      el.focus();
                    }
                  }
                }
              }
            }
          }
        };
        boxEl9.onpointerenter = function() {
          boxEl9.style.background = "#4a4a50";
        };
        boxEl9.onpointerleave = function() {
          boxEl9.style.background = '';
        };
        items6.push(boxEl9);
        boxEl7.appendChild(boxEl9);
      });
      boxEl6.appendChild(boxEl7);
      boxEl6.addEventListener("click", function(ev) {
        if (ev.target === boxEl6) {
          run9();
        }
      });
      boxEl6.addEventListener("keydown", function(ev) {
        if (ev.key == "Escape") {
          ev.stopPropagation();
          run9();
        }
      });
      document.body.appendChild(boxEl6);
      var tabindexEl = boxEl7.querySelector("[tabindex]");
      if (tabindexEl) {
        tabindexEl.focus();
      }
    }
    function run2(value6, value7, value8) {
      var _mhOff = AM._mhOff;
      AM._mhOff = true;
      try {
        compute13(value6, value7, value8);
      } finally {
        AM._mhOff = _mhOff;
      }
    }
    function compute13(value6, text3, value7) {
      var grEl = document.querySelector(".gr"), scrollLeft = grEl ? grEl.scrollLeft : 0, scrollTop = grEl ? grEl.scrollTop : 0, appEl = document.getElementById("app"), scrollTop2 = appEl ? appEl.scrollTop : 0;
      if (window.build) {
        window.build();
      } else {
        if (AM.slotRedraw) {
          AM.slotRedraw();
        }
      }
      var grEl2 = document.querySelector(".gr");
      if (grEl2) {
        grEl2.scrollLeft = scrollLeft;
        grEl2.scrollTop = scrollTop;
      }
      if (appEl) {
        appEl.scrollTop = scrollTop2;
      }
      try {
        var item = value6 && [].filter.call(document.querySelectorAll('.c'), function(el2) {
          return el2.dataset.chn == value6;
        })[0];
        if (item) {
          var el = item.querySelector(".ib[data-i=\"" + text3 + '\x22]') || item.querySelector(".ib[data-e]");
          if (el && el.focus) {
            el.focus({
              preventScroll: true
            });
          }
        }
      } catch (err) {}
    }
    function saveSLOT(options3, text3, idx) {
      var idx2 = idx !== undefined && !options3.ins[idx][0] ? idx : -1;
      if (idx2 < 0) {
        for (var i = 0; i < options3.ins.length; i++) {
          if (!options3.ins[i][0]) {
            idx2 = i;
            break;
          }
        }
      }
      if (idx2 < 0) {
        return;
      }
      if (text3 == "Channel Strip" && !/^Mic /.test(options3.n) && AM.BYP["Denoise 7@" + options3.n] === undefined) {
        AM.setByp("Denoise 7@" + options3.n, true);
      }
      AM.p("SLOT|" + options3.n + '|' + idx2, text3);
      AM.p("INS|" + options3.n + '|' + compute14(options3, text3), 1);
      AM.say(AM.dispName(options3.n) + " slot " + (idx2 + 1) + ': ' + text3 + (" ditambahkan, nyala"));
      run2(options3.n, idx2);
    }
    function compute14(value6, idx) {
      return value6.bdef && value6.bdef[idx] ? value6.bdef[idx][0] : idx;
    }
    function compute15(options3) {
      var filtered = (options3.bname || []).filter(function(text3) {
        return text3 != "Channel Strip";
      }), combined2 = filtered.concat(state11[options3.slotT].filter(function(text3) {
        return filtered.indexOf(text3) < 0 && text3 != "Channel Strip";
      })), items5 = [];
      combined2.forEach(function(text3) {
        var isIndexOf = state11[options3.slotT].indexOf(text3) >= 0 && text3 != "Meter Suite", i = options3.slotT == "mic" && names4.indexOf(text3) >= 0 && filtered.indexOf(text3) < 0 || options3.n == "Pad" && text3 == "Ducking" ? 2 : 1;
        for (; i <= 6; i++) {
          var text4 = i == 1 ? text3 : text3 + ' ' + i;
          if (!compute11(options3, text4)) {
            items5.push(text4);
            break;
          }
          if (!isIndexOf) {
            break;
          }
        }
      });
      if (!compute11(options3, "Channel Strip")) {
        items5.unshift("Channel Strip");
      }
      return items5;
    }
    function run3(options3, idx) {
      var item = options3.ins[idx];
      if (!item || !item[0]) {
        return;
      }
      build2(compute9(item) + " · " + options3.n, [{
        t: "Hapus insert",
        tip: "Hapus insert " + compute9(item),
        f: function() {
          saveINS(options3, idx);
        }
      },  {
        t: "Batal",
        tip: "Batal",
        f: function() {
          run2(options3.n, idx);
        }
      }]);
    }
    function saveINS(options3, idx) {
      var item = options3.ins[idx];
      if (!item || !item[0]) {
        return;
      }
      AM.p("INS|" + options3.n + '|' + item[0], 0);
      AM.p("SLOT|" + options3.n + '|' + idx, '-');
      AM.say(AM.dispName(options3.n) + ': ' + compute9(item) + (" dikosongkan"));
      run2(options3.n, idx);
    }
    AM.slotSync = function() {
      if (!AM.slotState) {
        return;
      }
      items2.forEach(function(options3) {
        if (!options3.bdef) {
          return;
        }
        var state20 = {};
        Object.keys(options3.bdef).forEach(function(idx) {
          var item = options3.bdef[idx][0];
          if (!item || state20[item]) {
            return;
          }
          state20[item] = 1;
          AM.slotState(options3.n, item, compute12(options3.n, item) < 0);
        });
      });
    };
    var names5 = ["Echo", "Reverb", "Harm", "Chorus", "Phaser", "Flanger"], names6 = ["Mic 1", "Mic 2", "Browser", "Player", "Guest", "Pad", "SG Link", "Guest 2"], state14 = {
      0: 0,
      1: 1,
      2: 2,
      3: 3,
      9: 4,
      10: 5,
      11: 6,
      14: 7
    };
    AM.dockSendMute = function(items5, value6) {
      items5.forEach(function(item) {
        var text3 = "SMUTE|" + names6[state14[item[0]]] + '|' + names5[item[1]];
        AM.ST[text3] = value6 ? 1 : 0;
        if (AM.__smute && AM.__smute[text3]) {
          AM.__smute[text3]();
        }
      });
      if (AM.save) {
        AM.save();
      }
    };
    AM.syncSendMutes = function(items5) {
      var flag4 = false;
      for (var i = 0; i < names6.length && i * 6 < items5.length; i++) {
        for (var j = 0; j < 6; j++) {
          var text3 = "SMUTE|" + names6[i] + '|' + names5[j], value6 = items5[i * 6 + j] ? 1 : 0;
          if ((AM.ST[text3] ? 1 : 0) !== value6) {
            AM.ST[text3] = value6;
            flag4 = true;
            if (AM.__smute && AM.__smute[text3]) {
              AM.__smute[text3]();
            }
          }
        }
      }
      if (flag4 && AM.save) {
        AM.save();
      }
    };
    AM.slotDel = function(value6, value7) {
      var item = items2.filter(function(item2) {
        return item2.n == value6;
      })[0];
      if (!item) {
        return;
      }
      var value8 = compute12(value6, value7);
      if (value8 >= 0) {
        saveINS(item, value8);
      }
    };
    var text = "gpmix_chclip", names7 = ["Chorus", "Echo", "Reverb", 'Harm', "Phaser", "Flanger"];
    function compute16() {
      try {
        return JSON.parse(localStorage.getItem(text));
      } catch (err) {
        return null;
      }
    }
    function run4(value6) {
      try {
        localStorage.setItem(text, JSON.stringify(value6));
      } catch (err) {}
    }
    function compute17(value6) {
      return items2.filter(function(item) {
        return item.n == value6;
      })[0];
    }
    function compute18(value6, value7) {
      var value8, value9;
      value7 >= 99.99 ? value6 <= 0 ? (value8 = -100, value9 = 100 + 2 * value6) : (value9 = 100, value8 = -100 + 2 * value6) : (value8 = value6 - value7, value9 = value6 + value7, value8 < -100 && (value9 += -100 - value8, value8 = -100), value9 > 100 && (value8 -= value9 - 100, value9 = 100));
      return [Math.max(-100, Math.min(100, Math.round(value8 * 10) / 10)), Math.max(-100, Math.min(100, Math.round(value9 * 10) / 10))];
    }
    function build3(value6, items5, value7, callback) {
      var boxEl6 = document.createElement("div"), boxEl7 = document.createElement("div"), activeElement = document.activeElement, mapped = items5.map(function() {
        return true;
      });
      boxEl6.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center";
      boxEl7.setAttribute("role", "dialog");
      boxEl7.setAttribute("aria-label", value6);
      boxEl7.style.cssText = "background:#2d2d31;border:1px solid #70a0e0;border-radius:10px;padding:8px 0 10px;width:280px;max-width:90vw;max-height:85vh;overflow:auto;color:#fff;font:14px sans-serif;box-shadow:0 6px 18px #000b";
      function run9() {
        if (boxEl6.parentNode) {
          boxEl6.parentNode.removeChild(boxEl6);
        }
        try {
          if (activeElement && activeElement.focus) {
            activeElement.focus();
          }
        } catch (err) {}
      }
      var boxEl8 = document.createElement("div");
      boxEl8.textContent = value6;
      boxEl8.style.cssText = "font-weight:700;padding:2px 14px 8px";
      boxEl7.appendChild(boxEl8);
      items5.forEach(function(item, idx) {
        var boxEl10 = document.createElement("div");
        boxEl10.tabIndex = 0;
        boxEl10.setAttribute("role", "checkbox");
        boxEl10.style.cssText = "height:34px;line-height:34px;padding:0 14px;cursor:pointer;display:flex;gap:10px;align-items:center";
        var labelEl2 = document.createElement("span");
        labelEl2.style.cssText = "width:18px;height:18px;border:1px solid #70a0e0;border-radius:4px;display:inline-block;text-align:center;line-height:16px;font-size:14px;flex:none";
        var spanEl = document.createElement("span");
        spanEl.textContent = item;
        boxEl10.appendChild(labelEl2);
        boxEl10.appendChild(spanEl);
        function render6() {
          labelEl2.textContent = mapped[idx] ? '✓' : '';
          labelEl2.style.background = mapped[idx] ? "#70a0e0" : "transparent";
          labelEl2.style.color = "#101014";
          boxEl10.setAttribute("aria-checked", mapped[idx] ? "true" : 'false');
        }
        render6();
        boxEl10.onclick = function() {
          mapped[idx] = !mapped[idx];
          render6();
        };
        boxEl10.onkeydown = function(ev) {
          if (ev.key == ' ' || ev.key == "Enter") {
            ev.preventDefault();
            boxEl10.click();
          } else {
            if (ev.key == "Escape") {
              ev.stopPropagation();
              run9();
            }
          }
        };
        boxEl7.appendChild(boxEl10);
      });
      var boxEl9 = document.createElement("div");
      boxEl9.style.cssText = "display:flex;gap:8px;justify-content:flex-end;padding:10px 14px 0";
      function build4(value8, value9, value10) {
        var buttonEl = document.createElement("button");
        buttonEl.textContent = value8;
        buttonEl.title = value8;
        buttonEl.style.cssText = "min-width:84px;min-height:36px;border-radius:6px;border:1px solid " + (value10 ? "#70a0e0" : "#151517") + (";background:") + (value10 ? "#70a0e0" : "#4a4a50") + (";color:") + (value10 ? "#101014" : "#fff") + (";font:14px sans-serif;cursor:pointer");
        return buttonEl.onclick = value9, buttonEl;
      }
      boxEl9.appendChild(build4("Batal", run9, false));
      boxEl9.appendChild(build4(value7, function() {
        var part = mapped.slice();
        run9();
        callback(part);
      }, true));
      boxEl7.appendChild(boxEl9);
      boxEl6.appendChild(boxEl7);
      boxEl6.addEventListener("click", function(ev) {
        if (ev.target === boxEl6) {
          run9();
        }
      });
      boxEl6.addEventListener("keydown", function(ev) {
        if (ev.key == "Escape") {
          ev.stopPropagation();
          run9();
        }
      });
      document.body.appendChild(boxEl6);
      var tabindexEl = boxEl7.querySelector("[tabindex]");
      if (tabindexEl) {
        tabindexEl.focus();
      }
    }
    function computeINS(index) {
      var options3 = compute17(index), state20 = {};
      if (!options3) {
        return state20;
      }
      var items5 = [], state21 = {}, state22 = {};
      for (var i = 0; i < options3.ins.length; i++) {
        var item = options3.ins[i];
        items5.push(item && item[0] ? {
          name: compute9(item),
          on: +AM.g('INS|' + index + '|' + item[0], options3.on[i]) ? 1: 0
        } : null);
      }
      if (items5.some(Boolean)) {
        Object.keys(AM.ST).forEach(function(idx) {
          var pos = idx.indexOf('|');
          if (pos < 0) {
            return;
          }
          var part = idx.slice(0, pos), pos2 = part.lastIndexOf('@');
          if (pos2 > 0 && part.slice(pos2 + 1) == index) {
            state21[idx] = AM.ST[idx];
          }
        });
        Object.keys(AM.BYP).forEach(function(idx) {
          var pos = idx.lastIndexOf('@');
          if (pos > 0 && idx.slice(pos + 1) == index) {
            state22[idx] = AM.BYP[idx];
          }
        });
        state20.ins = {
          slots: items5,
          params: state21,
          byp: state22
        };
      }
      if (options3.db !== null && options3.db !== undefined) {
        state20.fader = +AM.g("FADER|" + index, options3.db);
      }
      state20.pan = {
        p: +AM.g("PAN|" + index, 0) || 0,
        m: AM.g("SPM|" + index, 0) ? 1: 0,
        w: +AM.g("SPW|" + index, 100)
      };
      if (options3.n != "Master" && !options3.aux) {
        state20.sl = computeSSL(index);
        state20.sends = {};
        state20.smute = {};
        state20.spre = {};
        names7.forEach(function(idx) {
          state20.sends[idx] = +AM.g("SEND|" + index + '|' + idx, state9[idx]);
          state20.smute[idx] = AM.g("SMUTE|" + index + '|' + idx, 0);
          state20.spre[idx] = AM.g("SPRE|" + index + '|' + idx, 0);
        });
      }
      if (AM.ST["COL|" + index]) {
        state20.col = AM.ST["COL|" + index];
      }
      return state20;
    }
    var state15 = {
      ins: "Insert dan parameternya",
      fader: "Fader",
      pan: "Pan (Mono / Stereo pan)",
      sends: "Send",
      col: "Warna"
    };
    function compute19(value6) {
      var items5 = computeINS(value6), keys = Object.keys(items5);
      if (!keys.length) {
        AM.say("Tidak ada yang bisa disalin");
        return;
      }
      build3("Copy " + AM.dispName(value6) + (": pilih yang disalin"), keys.map(function(key) {
        return state15[key] + (key == "ins" ? ' (' + items5.ins.slots.filter(Boolean).length + ')' : '');
      }), "Copy", function(items6) {
        var state20 = {
          src: value6
        };
        keys.forEach(function(idx, index) {
          if (items6[index]) {
            state20[idx] = items5[idx];
          }
        });
        if (Object.keys(state20).length < 2) {
          AM.say("Tidak ada yang dipilih");
          return;
        }
        run4(state20);
        AM.say("Channel " + AM.dispName(value6) + (" disalin. Buka menu channel lain: Paste"));
      });
    }
    function saveINS2(key, options3, options4) {
      var options5 = compute17(key);
      if (!options5) {
        return;
      }
      if (options4.ins && options3.ins) {
        var compute24 = function(value6) {
          return (options5.bname || []).indexOf(value6) >= 0 || compute8(options5.slotT, value6);
        }, items5 = [], state20 = {};
        options3.ins.slots.forEach(function(slot) {
          if (slot && compute24(slot.name) && !state20[slot.name]) {
            state20[slot.name] = 1;
            items5.push(slot);
          }
        });
        options5.ins.forEach(function(item3) {
          if (item3 && item3[0]) {
            AM.p('INS|' + key + '|' + item3[0], 0);
          }
        });
        var items6 = [];
        for (var i = 0; i < compute6(options5); i++) {
          var item = items5[i];
          AM.p("SLOT|" + key + '|' + i, item ? item.name : '-');
          if (item) {
            var bdefItemItem = options5.bdef && options5.bdef[item.name] ? options5.bdef[item.name][0] : item.name;
            AM.p("INS|" + key + '|' + bdefItemItem, item.on);
            if (bdefItemItem != "TRANS") {
              items6.push(bdefItemItem);
            }
          }
        }
        AM.p('ORD|' + key, items6.join(','));
        var item2 = state20["Channel Strip"], names10 = ["Denoise", "Expander", 'EQ', "De-Esser", "Comp", "Limiter"], text3 = /^Mic /.test(options3.src) ? '' : ' 7', text4 = /^Mic /.test(key) ? '' : ' 7', compute25 = function(items8) {
          var items9 = [];
          if (state20[items8]) {
            items9.push(items8);
          }
          if (item2 && items8.slice(items8.length - text3.length) == text3) {
            var part = items8.slice(0, items8.length - text3.length);
            if (names10.indexOf(part) >= 0 && items9.indexOf(part + text4) < 0) {
              items9.push(part + text4);
            }
          }
          return items9;
        };
        Object.keys(options3.ins.params).forEach(function(idx) {
          var pos = idx.indexOf('|'), part = idx.slice(0, pos), part2 = part.slice(0, part.lastIndexOf('@'));
          compute25(part2).forEach(function(item3) {
            AM.set(item3 + '@' + key, idx.slice(pos + 1), options3.ins.params[idx]);
          });
        });
        Object.keys(options3.ins.byp).forEach(function(idx) {
          var part = idx.slice(0, idx.lastIndexOf('@'));
          compute25(part).forEach(function(item3) {
            AM.setByp(item3 + '@' + key, options3.ins.byp[idx]);
          });
        });
      }
      if (options4.fader && !(state3 && state3[key]) && options3.fader !== undefined && options5.db !== null && options5.db !== undefined) {
        AM.p("FADER|" + key, options3.fader);
      }
      if (options4.pan && options3.pan) {
        AM.p("PAN|" + key, options3.pan.p);
        AM.p("SPW|" + key, options3.pan.w);
        AM.p("SPM|" + key, options3.pan.m);
        var items7 = compute18(options3.pan.p, options3.pan.w);
        AM.p("SPL|" + key, items7[0]);
        AM.p("SPR|" + key, items7[1]);
      }
      if (options4.sends && options3.sends && options3.sl && options5.n != 'Master' && !options5.aux) {
        (options3.sl || []).concat(['', '', '', '', '', '']).slice(0, 6).forEach(function(item3, index) {
          AM.p("SSL|" + key + '|' + index, item3 || '-');
        });
        names7.forEach(function(idx) {
          var isIndexOf = (options3.sl || []).indexOf(idx) >= 0;
          AM.p("SEND|" + key + '|' + idx, isIndexOf && options3.sends[idx] !== undefined ? options3.sends[idx] : -60);
          AM.p("SMUTE|" + key + '|' + idx, isIndexOf && options3.smute && options3.smute[idx] ? 1 : 0);
          AM.p("SPRE|" + key + '|' + idx, isIndexOf && options3.spre && options3.spre[idx] ? 1 : 0);
        });
      }
      if (options4.col && options3.col) {
        AM.ST["COL|" + key] = options3.col;
        if (AM.save) {
          AM.save();
        }
      }
      AM.say("Channel " + options3.src + (" ditempel ke ") + key);
      run2(key, 0);
    }
    function compute20(text3) {
      var options3 = compute16();
      if (!options3 || !options3.src) {
        return;
      }
      var filtered = Object.keys(options3).filter(function(key) {
        return key != "src";
      });
      build3("Paste ke " + text3 + (" (dari ") + options3.src + ')', filtered.map(function(text4) {
        return state15[text4] + (text4 == 'ins' ? ' (' + options3.ins.slots.filter(Boolean).length + ')' : '');
      }), "Paste", function(items5) {
        var state20 = {};
        filtered.forEach(function(idx, index) {
          if (items5[index]) {
            state20[idx] = 1;
          }
        });
        saveINS2(text3, options3, state20);
      });
    }
    AM.copyChannel = compute19;
    AM.pasteChannel = compute20;
    var flag2 = false;
    if (options.app && !options.remote) {
      try {
        flag2 = localStorage.getItem("gpmix_faderknob") == '1';
      } catch (err) {}
    }
    var fd = state.fd;
    if (flag2) {
      state.fd = 64;
      state.mt = 14;
    }
    if (isApp) {
      fd += 30;
      if (!flag2) {
        state.fd = fd - 52;
        state.mt = Math.round(state.fd / 4.7);
      }
    }
    flag = !!(options.app && !options.remote && window.AndroidEngine && AndroidEngine.setRoomSend);
    var state16 = {}, names8 = ["Mic 1", "Mic 2", "Browser", "Player", "Master", "Echo", "Reverb", "Harm", "Chorus", 'Guest', "Pad", "SG Link", "Phaser", "Flanger", "Guest 2"], state17 = {
      'Mic 1': 1,
      'Mic 2': 1
    };
    try {
      var data = JSON.parse(localStorage.getItem("gpmix_sgsend"));
      if (data && typeof data == "object") {
        state17 = data;
      }
    } catch (err) {} function setRoomSend() {
      if (flag) {
        names8.forEach(function(idx, index) {
          AndroidEngine.setRoomSend(index, !!state17[idx]);
        });
      }
    }
    function render2() {
      Object.keys(state16).forEach(function(key) {
        var el = state16[key], flag4 = !!state17[key], isMaster = !!state17.Master && key != "Master";
        el.style.background = flag4 && !isMaster ? "#70a0e0" : "#2d2d31";
        el.style.borderColor = flag4 ? "#70a0e0" : "#151517";
        el.style.color = flag4 && !isMaster ? "#101014" : "#909098";
        el.style.opacity = isMaster ? ".45" : '1';
        el.setAttribute("aria-pressed", flag4 ? "true" : 'false');
        el.title = key == "Master" ? "Kirim ke room SG Link: Master (tanpa suara room). Selama menyala, tombol SG lain tidak menambah" : "Kirim ke room SG Link: " + AM.dispName(key) + (isMaster ? " (sudah ikut lewat Master)" : '');
        if (AM.applyLang) {
          AM.applyLang(el);
        }
      });
    }
    setRoomSend();
    if (AM.syncNames) {
      AM.syncNames();
    }
    var items3 = [6, 0, -10, -20, -40, -60], items4 = [], state18 = {}, grEl = boxEl.querySelector(".gr");
    grEl.style.cssText += ";overflow-x:auto;justify-content:flex-start;padding-bottom:4px";
    if (isApp) {
      items2.forEach(function(options3) {
        options3.w = options3.sends ? 184 : options3.guest ? 86 : 128;
      });
    }
    if (isApp2) {
      var w = items2[0].w;
      items2.forEach(function(item) {
        item.w = w;
      });
    }
    if (options.desktop) {
      var max3 = Math.max(1, Math.min(2, options.wScale || 1));
      items2.forEach(function(item) {
        item.w = Math.round(item.w * max3);
      });
      grEl.style.justifyContent = "safe center";
      grEl.style.gap = "5px";
    }
    items2.forEach(function(options3) {
      var isN = options3.n == "Browser", isN2 = options3.n == "Master", flag4 = !isN2, boxEl6 = document.createElement("div");
      boxEl6.className = 'c';
      boxEl6.dataset.cn = options3.n;
      boxEl6.style.width = options3.w + 'px';
      if (options3.n == "Chorus" && options3.aux || isN2) {
        boxEl6.style.marginLeft = "10px";
      }
      if (options3.aux) {
        boxEl6.style.borderTop = "2px solid #70a0e0";
      }
      if (options3.rs) {
        boxEl6.dataset.rs = '1';
        if (!AM._inRoom) {
          boxEl6.style.display = "none";
        }
      }
      if (isN2) {
        boxEl6.style.borderTop = "2px solid #e0c040";
      }
      var joined = items3.map(function(item) {
        return "<span style=\"top:" + (100 - AM.d2p(item) * 100) + "%\">" + (item == -60 ? "inf" : item) + (value ? ' –' : '') + ("</span>");
      }).join(''), text3 = '';
      for (var i = 0; i < 2; i++) {
        text3 += "<div class=\"mt\">";
        for (var j = 0; j < state.mt; j++) {
          text3 += "<i></i>";
        }
        text3 += "</div>";
      }
      var joined2 = options3.ins.map(function(item, index) {
        return item[0] ? "<div class=\"ib\" role=\"switch\" tabindex=\"0\" aria-label=\"" + (item[0] == "Vocal" ? "Channel Strip" : item[1] == "padduck" ? "Ducking musik" : item[1]) + ' ' + AM.dispName(options3.n) + '\x22' + (item[1] == "padduck" ? " title=\"Pad menurunkan musik saat berbunyi (ketuk: nyala / mati)\"" : '') + (" style=\"height:") + state.ib + "px;" + (value ? "flex:1 1 38%;min-width:34px;" : '') + ("\" data-i=\"") + index + '\x22>' + (item[0] == "Vocal" || item[0] == "Channel Strip" ? "<span style=\"display:block;font-size:8.5px;line-height:9px;text-align:center\">Channel<br>Strip</span>" : "<span class=\"lb\">" + (options3.cus && options3.cus >> index & 1 ? compute7(item[0]) : item[1] == "padduck" ? "Ducking" : item[1] || item[0]) + ("</span>") + (state12[compute7(item[0])] && options3.cus && options3.cus >> index & 1 ? "<i class=\"cpu\" title=\"CPU " + state12[item[0]] + ("\">●</i>") : '')) + "</div>" : options3.slotT ? "<div class=\"ib emp\" role=\"button\" tabindex=\"0\" data-e=\"" + index + ("\" aria-label=\"") + AM.dispName(options3.n) + " slot " + (index + 1) + (" kosong, tambah plug-in\" title=\"Tambah plug-in ke slot ") + (index + 1) + ("\" style=\"height:") + state.ib + "px;" + (value ? "flex:1 1 38%;min-width:34px;" : '') + ("\">+</div>") : "<div class=\"ib\" style=\"height:" + state.ib + ("px;opacity:.25;") + (value ? "flex:1 1 38%;" : '') + ("\">—</div>");
      }).join('');
      boxEl6.innerHTML = "<div class=\"nm\"><b>" + (state5[options3.n] || state4[options3.n] || (options3.n == "Player" ? "Media" : options3.n == "Browser" && AM.capture ? "App" : options3.n)) + ("</b><span>") + (options3.aux ? state5[options3.n] === state7[options3.n] ? "Aux" : state7[options3.n] : options3.n == "Browser" && AM.capture ? "App lain" : options3.s) + ("</span></div>") + (value ? "<div class=\"mid\" style=\"display:flex;gap:2px;justify-content:center;padding:6px 4px 0\">" + (flag4 ? "<div class=\"sg\" style=\"width:58px;display:flex;flex-direction:column;justify-content:flex-start;overflow-y:auto;height:" + state.fd + ("px\"></div>") : '') + ("<div class=\"fd\" style=\"height:") + state.fd + ("px\"><div class=\"scl\" style=\"width:22px\">") + joined + ("</div><div class=\"trk\" tabindex=\"0\" style=\"width:28px\" role=\"slider\" aria-label=\"Fader ") + (state5[options3.n] || state4[options3.n] || (options3.n == "Player" ? "Media" : options3.n == "Browser" && AM.capture ? "App" : options3.n)) + ("\"><div class=\"cap\" style=\"height:") + state.cap + ("px\"><i></i></div></div><div class=\"mw\" style=\"width:20px\">") + text3 + ("</div></div></div><div style=\"display:flex;align-items:center;justify-content:center;padding:4px 0 2px ") + (flag4 && !options.desktop ? "54px" : '0') + ("\"><div class=\"vb\" style=\"margin:0\"></div></div><div class=\"ig\" style=\"flex-direction:row;flex-wrap:wrap;padding:2px 4px 6px\">") + joined2 + "</div>" : "<div class=\"sec\"><p class=\"st\">" + (isN2 ? 'Mix' : 'Sends') + ("</p><div class=\"sg\" style=\"display:flex;flex-direction:column;align-items:center;min-height:40px;justify-content:center\">") + (flag4 ? '' : "<span style=\"font-size:9px;color:#6a6a72;text-align:center\">" + function(value6) {
        return AM.tr ? AM.tr(value6) : value6;
      }
      (options3.aux ? "Dari send<br>semua<br>channel" : isN2 ? "Semua<br>channel<br>+ aux" : "tanpa<br>send") + ("</span>")) + ("</div></div><div class=\"sec\" style=\"padding-top:5px\"><div class=\"fd\" style=\"height:") + state.fd + ("px\"><div class=\"scl\" style=\"width:17px\">") + joined + ("</div><div class=\"trk\" tabindex=\"0\" style=\"width:24px\" role=\"slider\" aria-label=\"Fader ") + (state5[options3.n] || state4[options3.n] || (options3.n == "Player" ? "Media" : options3.n == "Browser" && AM.capture ? 'App' : options3.n)) + ("\"><div class=\"cap\" style=\"height:") + state.cap + ("px\"><i></i></div></div><div class=\"mw\" style=\"width:15px\">") + text3 + ("</div></div><div class=\"vb\"></div></div><div class=\"sec\" style=\"border:0\"><p class=\"st\">Insert</p><div class=\"ig\">") + joined2 + ("</div></div>"));
      grEl.appendChild(boxEl6);
      if (!value || isApp) {
        var nmEl = boxEl6.querySelector(".nm");
        nmEl.style.boxSizing = "border-box";
        nmEl.style.height = (isApp ? 41 : options.app && !options.remote ? 58 : 38) + 'px';
        nmEl.style.overflow = "hidden";
      }
      var igEl = boxEl6.querySelector(".ig"), compute24 = function(el) {
        return options3.ins[+el.dataset.i][0];
      }, compute25 = function() {
        return [].slice.call(igEl.querySelectorAll(".ib[data-i]")).filter(function(item) {
          return compute24(item) != "TRANS";
        });
      };
      (function() {
        var filtered = String(AM.g("ORD|" + options3.n, '')).split(',').filter(Boolean);
        if (!filtered.length || AM.g("SLOT|" + options3.n + '|0', '') !== '') {
          return;
        }
        var items5 = compute25();
        items5.sort(function(a, b) {
          var idx = filtered.indexOf(compute24(a)), pos = filtered.indexOf(compute24(b));
          return (idx < 0 ? 99 : idx) - (pos < 0 ? 99 : pos);
        });
        items5.forEach(function(item) {
          igEl.appendChild(item);
        });
        [].slice.call(igEl.querySelectorAll(".ib:not([data-i])")).forEach(function(item) {
          igEl.appendChild(item);
        });
      }
      ());
      (function() {
        if (!igEl) {
          return;
        }
        var result = [].slice.call(igEl.children), value6 = -1;
        result.forEach(function(el, index) {
          if (el.dataset.i !== undefined) {
            value6 = index;
          }
        });
        result.forEach(function(el, index) {
          if (index > value6 + 1) {
            el.style.display = "none";
          }
        });
      }
      ());
      function saveSLOT2() {
        var result = [].slice.call(igEl.querySelectorAll(".ib[data-i],.ib[data-e]"));
        result.forEach(function(el, index) {
          AM.p("SLOT|" + options3.n + '|' + index, el.dataset.i !== undefined ? compute9(options3.ins[+el.dataset.i]) : '-');
        });
        var mapped = compute25().map(compute24);
        AM.p("ORD|" + options3.n, mapped.join(','));
        AM.say("Urutan insert " + AM.dispName(options3.n) + ': ' + mapped.map(compute5).join(', '));
      }
      if (isApp) {
        (function() {
          boxEl6.dataset.n = options3.n;
          var midEl = boxEl6.querySelector(".mid"), sgEl2 = boxEl6.querySelector('.sg'), igEl = boxEl6.querySelector('.ig'), boxEl7 = document.createElement("div");
          boxEl7.className = "v2side";
          boxEl7.style.height = fd + 'px';
          if (!options3.sends) {
            boxEl7.style.width = flag4 ? "62px" : "50px";
          }
          if (sgEl2) {
            sgEl2.style.cssText = '';
            boxEl7.appendChild(sgEl2);
          }
          igEl.style.cssText = '';
          boxEl7.appendChild(igEl);
          if (!sgEl2 && !options3.ins.length) {
            boxEl7.style.display = "none";
          }
          midEl.insertBefore(boxEl7, midEl.firstChild);
          var parentNode = boxEl6.querySelector(".vb").parentNode;
          parentNode.style.padding = "4px 0 2px";
          if (options3.n == "Master") {
            boxEl6.style.marginLeft = '0';
            v2masterEl.appendChild(boxEl6);
          }
        }
        ());
      }
      (function() {
        var nmEl = boxEl6.querySelector(".nm");
        nmEl.style.position = "relative";
        var buttonEl7 = document.createElement("button"), text5 = "MUTE|" + options3.n;
        buttonEl7.textContent = 'M';
        buttonEl7.setAttribute("aria-label", "Mute " + AM.dispName(options3.n));
        buttonEl7.title = "Mute " + AM.dispName(options3.n) + (" (sama dengan tombol mute di layar browser)");
        buttonEl7.style.cssText = "position:absolute;right:2px;top:2px;width:18px;height:16px;font-size:9px;font-weight:600;padding:0;border-radius:3px;border:1px solid #151517;cursor:pointer";
        function render7() {
          var stored = AM.g(text5, 0);
          buttonEl7.style.background = stored ? "#4a2a2a" : "#2d2d31";
          buttonEl7.style.borderColor = stored ? "#e04040" : "#151517";
          buttonEl7.style.color = stored ? "#fff" : "#909098";
          buttonEl7.setAttribute("aria-pressed", stored ? "true" : "false");
        }
        buttonEl7.onclick = function(ev) {
          ev.stopPropagation();
          AM.p(text5, AM.g(text5, 0) ? 0 : 1);
          render7();
          AM.say("Mute " + AM.dispName(options3.n) + (AM.g(text5, 0) ? " nyala" : ' mati'));
        };
        nmEl.appendChild(buttonEl7);
        state18[options3.n] = render7;
        render7();
      }
      ());
      if (flag && !isApp) {
        boxEl6.querySelector(".nm").style.paddingTop = "21px";
      }
      if (flag && !options3.rs) {
        (function() {
          var nmEl = boxEl6.querySelector(".nm"), buttonEl7 = document.createElement("button");
          buttonEl7.textContent = 'SG';
          buttonEl7.setAttribute("aria-label", "Kirim SG Link " + AM.dispName(options3.n));
          buttonEl7.style.cssText = "position:absolute;left:2px;top:2px;width:20px;height:16px;font-size:8px;font-weight:700;padding:0;border-radius:3px;border:1px solid #151517;cursor:pointer";
          buttonEl7.addEventListener("pointerdown", function(ev) {
            ev.stopPropagation();
          });
          buttonEl7.onclick = function(ev) {
            ev.stopPropagation();
            state17[options3.n] = state17[options3.n] ? 0 : 1;
            try {
              localStorage.setItem("gpmix_sgsend", JSON.stringify(state17));
            } catch (err) {} setRoomSend();
            render2();
            AM.say("Kirim SG Link " + AM.dispName(options3.n) + (state17[options3.n] ? " nyala" : " mati"));
          };
          nmEl.appendChild(buttonEl7);
          state16[options3.n] = buttonEl7;
          render2();
        }
        ());
      }
      if (options3.guest) {
        (function() {
          var nmEl = boxEl6.querySelector(".nm"), spanEl = nmEl.querySelector("span"), text5 = "INPUT|" + options3.n, selectEl = document.createElement("select"), engine = window.AndroidEngine;
          function maxInputs2() {
            var maxInputs = engine && engine.maxInputs ? engine.maxInputs() : 8;
            return Math.max(1, Math.min(4, Math.floor(maxInputs / 2)));
          }
          function onFocus() {
            var stored = AM.g(text5, -1) | 0, maxInputs = engine && engine.maxInputs ? engine.maxInputs() : 8, value6 = maxInputs2(), items5 = [['-1', "Mati"]], k;
            for (k = 0; k < value6; k++) {
              items5.push([String(k), "Stereo In " + (k * 2 + 1) + '/' + (k * 2 + 2)]);
            }
            for (k = 0; k < Math.min(8, Math.max(maxInputs, 1)); k++) {
              items5.push([String(10 + k), "Mono In " + (k + 1)]);
            }
            for (k = 0; k < value6; k++) {
              items5.push([String(20 + k), "Mono In " + (k * 2 + 1) + '+' + (k * 2 + 2)]);
            }
            if (!items5.some(function(item) {
              return item[0] === String(stored);
            })) {
              items5.push([String(stored), "In ?"]);
            }
            var joined3 = items5.map(function(item) {
              return item[0];
            }).join(',');
            if (selectEl.dataset.sig !== joined3) {
              selectEl.dataset.sig = joined3;
              selectEl.innerHTML = '';
              items5.forEach(function(item) {
                var optionEl = document.createElement("option");
                optionEl.value = item[0];
                optionEl.textContent = item[1];
                selectEl.appendChild(optionEl);
              });
            }
            selectEl.value = String(stored);
            if (selectEl.value !== String(stored)) {
              selectEl.value = '-1';
            }
          }
          onFocus();
          selectEl.addEventListener("focus", onFocus);
          var timer = setInterval(function() {
            if (!document.body.contains(selectEl)) {
              clearInterval(timer);
              return;
            }
            if (!window.__gpkHidden && document.activeElement !== selectEl) {
              onFocus();
            }
          }, 2000);
          selectEl.setAttribute("aria-label", "Input " + options3.n);
          selectEl.title = 'Input ' + options3.n + (": stereo (pasangan), mono (satu input) atau mono 1+2 digabung, atau Mati");
          selectEl.style.cssText = "display:block;margin:1px auto 0;max-width:calc(100% - 22px);height:18px;font-size:10px;color:#c8c8d0;background:#1e1e22;border:1px solid #151517;border-radius:3px;padding:0 2px;cursor:pointer";
          selectEl.addEventListener("pointerdown", function(ev) {
            ev.stopPropagation();
            onFocus();
          });
          selectEl.onchange = function() {
            AM.p(text5, +selectEl.value);
            AM.say("Input " + options3.n + ' ' + selectEl.options[selectEl.selectedIndex].textContent);
          };
          nmEl.replaceChild(selectEl, spanEl);
        }
        ());
      }
      if (options3.sends) {
        (function() {
          var nmEl = boxEl6.querySelector(".nm"), spanEl = nmEl.querySelector("span"), text5 = "INPUT|" + options3.n, value6 = options3.n == "Mic 1" ? 0 : 1, selectEl = document.createElement("select");
          ["In 1", "In 2", "In 1+2"].forEach(function(value7, index) {
            var optionEl = document.createElement("option");
            optionEl.value = index;
            optionEl.textContent = value7;
            selectEl.appendChild(optionEl);
          });
          selectEl.value = String(AM.g(text5, value6));
          selectEl.setAttribute("aria-label", "Input " + AM.dispName(options3.n));
          selectEl.title = "Input untuk " + AM.dispName(options3.n) + (": In 1, In 2 atau In 1+2 (digabung). In 1+2 = suara tetap masuk ke ") + AM.dispName(options3.n) + (" walaupun interface menukar kanal");
          selectEl.style.cssText = "display:block;margin:1px auto 0;max-width:calc(100% - 22px);height:18px;font-size:10px;color:#c8c8d0;background:#1e1e22;border:1px solid #151517;border-radius:3px;padding:0 2px;cursor:pointer";
          selectEl.addEventListener("pointerdown", function(ev) {
            ev.stopPropagation();
          });
          selectEl.onchange = function() {
            AM.p(text5, +selectEl.value);
            AM.say("Input " + AM.dispName(options3.n) + ' ' + selectEl.options[selectEl.selectedIndex].textContent);
          };
          nmEl.replaceChild(selectEl, spanEl);
        }
        ());
      }
      var sgEl = boxEl6.querySelector(".sg");
      if (flag4 && sgEl) {
        buildSPRE(sgEl, options3);
      }
      boxEl6.querySelectorAll(".ib[data-i]").forEach(function(ibEl) {
        var i2 = +ibEl.dataset.i, item = options3.ins[i2], text5 = "INS|" + options3.n + '|' + item[0], timerId2, flag5;
        state2[text5] = ibEl;
        if (AM.ST[text5] === undefined) {
          AM.ST[text5] = options3.on[i2];
        }
        toggle(text5);
        var build4 = function() {
          var itemItem = item[1];
          if (itemItem == "Meter Suite") {
            if (AM.openMeter) {
              AM.openMeter(options3.n);
            }
            return;
          }
          if (itemItem == "Channel Strip") {
            tempo("Channel Strip", options3.n + (" · Insert"), "strip7", null, options3.n, text5);
            return;
          }
          if (itemItem == "padduck") {
            var padSrc = AM.padSrc || "Browser", build5 = function() {
              AM.padSrc = padSrc;
              tempo("Ducking musik", "Pad menurunkan " + padSrc, 'ed', "Ducking", padSrc, text5);
              var boxEl7 = document.createElement("div");
              boxEl7.style.cssText = "flex:none;display:flex;gap:6px;padding:8px 10px 0";
              ["Browser", 'Player'].forEach(function(value7) {
                var buttonEl7 = document.createElement("button");
                buttonEl7.textContent = value7;
                buttonEl7.setAttribute("aria-pressed", value7 == padSrc ? "true" : 'false');
                buttonEl7.style.cssText = "height:28px;padding:0 12px;font-size:11px;border-radius:5px;cursor:pointer;border:1px solid " + (value7 == padSrc ? "#70a0e0" : "#151517") + (";background:") + (value7 == padSrc ? "#70a0e0" : "#2d2d31") + (";color:") + (value7 == padSrc ? "#101014" : "#909098");
                buttonEl7.onclick = function() {
                  padSrc = value7;
                  build5();
                };
                boxEl7.appendChild(buttonEl7);
              });
              obodyEl.insertBefore(boxEl7, obodyEl.firstChild);
              if (AM.applyLang) {
                AM.applyLang(boxEl7);
              }
            };
            build5();
            return;
          }
          var temp2 = compute10(options3, item);
          tempo(itemItem == "strip" ? "Channel Strip" : AM.PL[compute7(itemItem)].title + itemItem.slice(compute7(itemItem).length), itemItem == "strip" ? options3.n + (" · Insert") : temp2 ? /^(Chorus|Phaser|Flanger)$/.test(options3.n) ? "Aux" : "Aux · 100% wet" : options3.n + (" · Insert"), itemItem == "strip" ? "strip" : 'ed', itemItem == "strip" ? null : itemItem, temp2 ? null : options3.n, text5);
        }, save2 = function() {
          AM.p(text5, AM.g(text5, 1) ? 0 : 1);
          toggle(text5);
          AM.say(compute5(item[0]) + ' ' + (AM.g(text5, 1) ? "aktif" : "bypass"));
        };
        var flag6 = false, flag7 = false, clientX, value6, pointerId, flag8 = true;
        ibEl.title = compute9(item) + (": ketuk = editor, ketuk dua kali = nyala / bypass, tahan = menu hapus") + (flag8 ? ", tahan lalu geser = pindah" : '');
        ibEl.setAttribute("aria-keyshortcuts", "Delete" + (flag8 ? " Alt+ArrowUp Alt+ArrowDown" : ''));
        function render7(outline) {
          flag6 = outline;
          ibEl.style.outline = outline ? "2px solid #e05050" : '';
          ibEl.style.position = outline ? "relative" : '';
          ibEl.style.zIndex = outline ? '2' : '';
        }
        AM.taps(ibEl,  {
          single: build4,
          double: save2
        });
        ibEl.addEventListener("pointerdown", function(ev) {
          flag5 = false;
          flag7 = false;
          clientX = ev.clientX;
          value6 = ev.clientY;
          pointerId = ev.pointerId;
          clearTimeout(timerId2);
          timerId2 = setTimeout(function() {
            flag5 = true;
            render7(true);
            try {
              ibEl.setPointerCapture(pointerId);
            } catch (err) {} if (navigator.vibrate) {
              try {
                navigator.vibrate(20);
              } catch (err) {}
            }
            AM.say(compute9(item) + (": lepas = menu hapus") + (flag8 ? ", geser = pindah" : ''));
          }, 450);
        });
        ibEl.addEventListener("pointermove", function(ev) {
          if (!flag6 || !flag8) {
            return;
          }
          if (!flag7 && Math.abs(ev.clientX - clientX) + Math.abs(ev.clientY - value6) < 10) {
            return;
          }
          flag7 = true;
          ibEl.style.outline = "2px solid #e0c040";
          var elementFromPoint = document.elementFromPoint(ev.clientX, ev.clientY);
          elementFromPoint = elementFromPoint && elementFromPoint.closest && elementFromPoint.closest(".ib[data-i],.ib[data-e]");
          if (!elementFromPoint || elementFromPoint === ibEl || elementFromPoint.parentNode !== igEl) {
            return;
          }
          var result = [].slice.call(igEl.querySelectorAll(".ib[data-i],.ib[data-e]")), idx = result.indexOf(ibEl), pos = result.indexOf(elementFromPoint), key;
          if (idx < pos) {
            for (key = idx + 1; key <= pos; key++) {
              igEl.insertBefore(result[key], ibEl);
            }
          } else {
            var nextSibling = ibEl.nextSibling;
            for (key = pos; key < idx; key++) {
              igEl.insertBefore(result[key], nextSibling);
            }
          }
        });
        ibEl.addEventListener("pointerup", function() {
          clearTimeout(timerId2);
          if (flag6) {
            render7(false);
            if (flag7) {
              saveSLOT2();
              run2(options3.n, 0);
            } else {
              run3(options3, i2);
            }
          }
        });
        ibEl.addEventListener("pointercancel", function() {
          clearTimeout(timerId2);
          if (flag6) {
            render7(false);
            if (flag7) {
              saveSLOT2();
            }
          }
        });
        ibEl.addEventListener("pointerleave", function() {
          if (!flag6) {
            clearTimeout(timerId2);
          }
        });
        ibEl.addEventListener("touchmove", function(ev) {
          if (flag6) {
            ev.preventDefault();
          }
        },  {
          passive: false
        });
        ibEl.addEventListener("contextmenu", function(ev) {
          ev.preventDefault();
        });
        ibEl.addEventListener("keydown", function(ev) {
          var stateItem = {
            ArrowUp: -1,
            ArrowLeft: -1,
            ArrowDown: 1,
            ArrowRight: 1
          }[ev.key];
          if (ev.altKey && stateItem && flag8) {
            ev.preventDefault();
            var result = [].slice.call(igEl.querySelectorAll(".ib[data-i],.ib[data-e]")), idx = result.indexOf(ibEl), idx2 = idx + stateItem;
            if (idx2 < 0 || idx2 >= result.length) {
              return;
            }
            var resultItem = result[idx2];
            igEl.insertBefore(result[idx2], stateItem > 0 ? ibEl : ibEl.nextSibling);
            saveSLOT2();
            run2(options3.n, idx2);
            return;
          }
          if (ev.key == ' ') {
            ev.preventDefault();
            save2();
          } else {
            if (ev.key == 'Enter') {
              ev.preventDefault();
              build4();
            } else {
              if (ev.key == "Delete" || ev.key == "ContextMenu" || ev.shiftKey && ev.key == "F10") {
                ev.preventDefault();
                run3(options3, i2);
              }
            }
          }
        });
      });
      boxEl6.querySelectorAll(".ib[data-e]").forEach(function(ibEl) {
        var compute27 = function() {
          var items5 = compute15(options3);
          if (!items5.length) {
            AM.say(options3.n + (": tidak ada plug-in lagi untuk ditambahkan"));
            return;
          }
          build2("Pilih plug-in untuk " + AM.dispName(options3.n) + (" · slot"), items5.map(function(text5) {
            return {
              t: text5.replace(/^Harm\b/, "Harmonizer").replace(/^padduck$/, "Ducking musik").replace(/ \d+$/, '') + (state12[compute7(text5)] ? "  (CPU " + state12[compute7(text5)] + ')' : ''),
              tip: text5,
              f: function() {
                saveSLOT(options3, text5, +ibEl.dataset.e);
              }
            };
          }));
        };
        ibEl.onclick = compute27;
        ibEl.onkeydown = function(ev) {
          if (ev.key == "Enter" || ev.key == ' ') {
            ev.preventDefault();
            compute27();
          }
        };
      });
      var trkEl = boxEl6.querySelector(".trk"), capEl = boxEl6.querySelector(".cap"), vbEl = boxEl6.querySelector(".vb"), text4 = "FADER|" + options3.n;
      function compute26() {
        return isN ? g : AM.g(text4, options3.db);
      }
      if (flag2) {
        var width = value ? 48 : 40;
        trkEl.classList.add('kn');
        trkEl.style.width = width + 'px';
        var fdSclEl = boxEl6.querySelector(".fd .scl");
        if (fdSclEl) {
          fdSclEl.style.display = "none";
        }
        trkEl.innerHTML = AM.knob(width, false);
        var svgEl = trkEl.querySelector("svg");
        svgEl.removeAttribute("role");
        svgEl.setAttribute("aria-hidden", "true");
        capEl = null;
      }
      var drawer = flag2 ? AM.drawer(trkEl.querySelector("svg"), function() {
        return AM.d2p(compute26()) * 100;
      }) : null;
      function render6() {
        if (capEl) {
          capEl.style.top = 100 - AM.d2p(compute26()) * 100 + '%';
        } else {
          drawer();
        }
        vbEl.textContent = (compute26() <= -60 ? "-inf" : compute26().toFixed(1)) + (app ? '' : " dB");
        trkEl.setAttribute("aria-valuetext", AM.fmtDb(compute26()) + " dB");
      }
      function save(value6) {
        if (state3[options3.n]) {
          return;
        }
        if (isN) {
          saveFADER(value6);
        } else {
          AM.p(text4, value6);
          render6();
        }
      }
      function run9(ev) {
        var rect = trkEl.getBoundingClientRect();
        save(AM.qf(AM.p2d((rect.bottom - ev.clientY) / rect.height)));
      }
      var clientY, d2p;
      trkEl.addEventListener("pointerdown", function(ev) {
        if (state3[options3.n]) {
          return;
        }
        trkEl.setPointerCapture(ev.pointerId);
        if (flag2) {
          clientY = ev.clientY;
          d2p = AM.d2p(compute26());
          AM.dragOn(true);
        } else {
          run9(ev);
        }
      });
      trkEl.addEventListener("pointermove", function(ev) {
        if (!trkEl.hasPointerCapture(ev.pointerId)) {
          return;
        }
        if (!flag2) {
          run9(ev);
          return;
        }
        if (Math.abs(ev.clientY - clientY) < 3 && AM.d2p(compute26()) === d2p) {
          return;
        }
        save(AM.qf(AM.p2d(Math.max(0, Math.min(1, d2p + (clientY - ev.clientY) / 180)))));
      });
      trkEl.addEventListener("pointerup", function() {
        if (flag2) {
          AM.dragOn(false);
        }
      });
      trkEl.addEventListener("pointercancel", function() {
        if (flag2) {
          AM.dragOn(false);
        }
      });
      trkEl.addEventListener("dblclick", function() {
        save(0);
      });
      trkEl.addEventListener("keydown", function(ev) {
        var item = {
          ArrowUp: 1,
          ArrowDown: -1,
          ArrowRight: 1,
          ArrowLeft: -1
        }[ev.key];
        if (!item) {
          return;
        }
        ev.preventDefault();
        var value6 = compute26();
        save(AM.qf(Math.min(6, (value6 <= -60 && item > 0 ? -60 : value6) + item * (ev.shiftKey ? 6 : 0.5))));
      });
      if (isN) {
        callback = render6;
      }
      AM.__fd = AM.__fd || {};
      AM.__fd[options3.n] = render6;
      render6();
      items4.push({
        m: boxEl6.querySelectorAll(".mt"),
        get: compute26,
        n: state.mt,
        nm: options3.n
      });
      (function() {
        var text5 = "PAN|" + options3.n, text6 = "SPW|" + options3.n, boxEl7 = document.createElement("div");
        boxEl7.className = 'k';
        boxEl7.style.cssText = "flex:none;" + (value ? "margin-right:4px" : "padding:0 0 4px");
        boxEl7.innerHTML = "<span class=\"sv\" data-noi18n style=\"color:#c8c8d0;margin-bottom:1px\"></span><div class=\"kh pan\" tabindex=\"0\" role=\"slider\" aria-label=\"Pan " + AM.dispName(options3.n) + ("\" aria-valuemin=\"-100\" aria-valuemax=\"100\">") + AM.knob(value && !options.desktop ? 26 : 30, false) + ("</div><span class=\"pm\" style=\"display:block;margin-bottom:7px\">Pan</span>");
        var khEl = boxEl7.querySelector(".kh");
        khEl.style.position = "relative";
        khEl.style.top = "-2px";
        var svEl = boxEl7.querySelector('.sv'), pmEl = boxEl7.querySelector("span.pm"), text7 = "SPM|" + options3.n, text8 = "SPL|" + options3.n, text9 = "SPR|" + options3.n;
        if (isApp) {
          boxEl7.className = "k pk";
          boxEl7.style.cssText = "flex:none";
        }
        function compute27(value6, value7, value8) {
          return Math.max(value7, Math.min(value8, value6));
        }
        function compute28() {
          return compute27(Math.round(+AM.g(text5, 0) || 0), -100, 100);
        }
        function compute29() {
          var stored = +AM.g(text6, 100);
          return isFinite(stored) ? compute27(Math.round(stored), 0, 100) : 100;
        }
        function compute30() {
          return !!AM.g(text7, 0);
        }
        function compute31(value6) {
          return value6 == 0 ? 'C' : (value6 < 0 ? 'L' : 'R') + Math.abs(value6);
        }
        function compute32(value6, value7) {
          var value8, value9;
          return value7 >= 99.99 ? value6 <= 0 ? (value8 = -100, value9 = 100 + 2 * value6) : (value9 = 100, value8 = -100 + 2 * value6) : (value8 = value6 - value7, value9 = value6 + value7, value8 < -100 && (value9 += -100 - value8, value8 = -100), value9 > 100 && (value8 -= value9 - 100, value9 = 100)), [compute27(Math.round(value8 * 10) / 10, -100, 100), compute27(Math.round(value9 * 10) / 10, -100, 100)];
        }
        if (compute30() && AM.ST[text6] === undefined && AM.ST[text8] !== undefined) {
          var stateItem = +AM.ST[text8], stateItem2 = +AM.ST[text9];
          if (isFinite(stateItem) && isFinite(stateItem2)) {
            AM.ST[text5] = Math.round((stateItem + stateItem2) / 2);
            AM.ST[text6] = Math.round(compute27((stateItem2 - stateItem) / 2, 0, 100));
          }
        }
        var drawer2 = AM.drawer(boxEl7.querySelector("svg"), function() {
          return (compute28() + 100) / 2;
        }, true), mapped = [0, 1].map(function() {
          var elementNS = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          elementNS.setAttribute('r', "1.5");
          elementNS.setAttribute("fill", "#ffffff");
          return elementNS.style.display = "none", boxEl7.querySelector("svg").appendChild(elementNS), elementNS;
        });
        function render7(display, items5) {
          var svgEl2 = boxEl7.querySelector("svg"), aEl = svgEl2.querySelector('.a'), attr = +svgEl2.getAttribute("width") / 2, attr2 = +aEl.getAttribute("data-r");
          function compute33(value7) {
            var value8 = value7 * 1.35 * Math.PI / 180;
            return [(attr + attr2 * Math.sin(value8)).toFixed(2), (attr - attr2 * Math.cos(value8)).toFixed(2)];
          }
          mapped.forEach(function(el2, idx) {
            el2.style.display = display ? '' : "none";
            if (display) {
              var items8 = compute33(items5[idx]);
              el2.setAttribute('cx', items8[0]);
              el2.setAttribute('cy', items8[1]);
            }
          });
          if (display) {
            var items6 = compute33(items5[0]), items7 = compute33(items5[1]), value6 = (items5[1] - items5[0]) * 1.35;
            aEl.setAttribute('d', value6 < 0.5 ? '' : 'M' + items6[0] + ' ' + items6[1] + ' A' + attr2 + ' ' + attr2 + " 0 " + (value6 > 180 ? 1 : 0) + " 1 " + items7[0] + ' ' + items7[1]);
          }
        }
        function render8() {
          var temp2 = compute28(), temp3 = compute29(), wordSpacing = compute30(), items5 = compute32(temp2, temp3);
          drawer2();
          render7(wordSpacing, items5);
          svEl.textContent = wordSpacing ? compute31(Math.round(items5[0])) + ' ' + compute31(Math.round(items5[1])) : compute31(temp2);
          svEl.style.wordSpacing = wordSpacing ? '10px' : '';
          var text10 = wordSpacing ? compute31(Math.round(items5[0])) + " · " + compute31(Math.round(items5[1])) + ', ' + (AM.tr ? AM.tr('lebar') : "lebar") + ' ' + temp3 : compute31(temp2);
          khEl.setAttribute("aria-valuenow", temp2);
          khEl.setAttribute("aria-valuetext", text10);
        }
        function save2(value6, value7) {
          value6 = compute27(Math.round(value6), -100, 100);
          value7 = compute27(Math.round(value7), 0, 100);
          AM.p(text5, value6);
          if (compute30()) {
            AM.p(text6, value7);
            var items5 = compute32(value6, value7);
            AM.p(text8, items5[0]);
            AM.p(text9, items5[1]);
          }
          render8();
        }
        function run10() {
          var items5 = compute32(compute28(), compute29());
          AM.say("Pan " + AM.dispName(options3.n) + ' ' + (compute30() ? compute31(Math.round(items5[0])) + ' ' + compute31(Math.round(items5[1])) + (" lebar ") + compute29() : compute31(compute28())));
        }
        khEl.title = "Pan " + AM.dispName(options3.n) + (": tarik kiri / kanan = pan") + (",  tarik naik / turun = lebar (Stereo pan); ketuk dua kali = tengah; ketuk tiga kali = tengah dan lebar penuh");
        var options4 = null;
        khEl.addEventListener("pointerdown", function(ev) {
          ev.stopPropagation();
          try {
            khEl.setPointerCapture(ev.pointerId);
          } catch (err) {} options4 = {
            x: ev.clientX,
            y: ev.clientY,
            p: compute28(),
            w: compute29(),
            ax: 0,
            fine: AM.isFine(ev)
          };
          AM.dragOn(true);
        });
        khEl.addEventListener("pointermove", function(ev) {
          if (!options4) {
            return;
          }
          var isFine = AM.isFine(ev);
          if (isFine != options4.fine) {
            options4.fine = isFine;
            options4.x = ev.clientX;
            options4.y = ev.clientY;
            options4.p = compute28();
            options4.w = compute29();
          }
          var clientX = ev.clientX - options4.x, clientY2 = ev.clientY - options4.y, value6 = isFine ? 0.08 : 0.8;
          if (!options4.ax) {
            if (Math.abs(clientX) < 3 && Math.abs(clientY2) < 3) {
              return;
            }
            options4.ax = compute30() && Math.abs(clientY2) > Math.abs(clientX) ? 2 : 1;
          }
          if (options4.ax == 2) {
            save2(compute28(), options4.w + clientY2 * value6);
          } else {
            save2(options4.p + clientX * value6, compute29());
          }
        });
        function onPointerup() {
          if (options4) {
            options4 = null;
            AM.dragOn(false);
            run10();
          }
        }
        khEl.addEventListener("pointerup", onPointerup);
        khEl.addEventListener("pointercancel", onPointerup);
        function run11() {
          AM.askValue(khEl, compute28(), -100, 100, '', function(value6) {
            save2(value6, compute29());
            run10();
          });
        }
        [khEl].forEach(function(item) {
          AM.taps(item,  {
            double: function() {
              save2(0, compute29());
              run10();
            },
            triple: function() {
              save2(0, 100);
              run10();
            }
          });
          item.addEventListener("keydown", function(ev) {
            var item = {
              ArrowUp: 1,
              ArrowRight: 1,
              ArrowDown: -1,
              ArrowLeft: -1
            }[ev.key];
            if (item) {
              ev.preventDefault();
              if (ev.altKey && compute30()) {
                save2(compute28(), compute29() + item * (ev.shiftKey ? 10 : 1));
              } else {
                save2(compute28() + item * (ev.shiftKey ? 10 : 1), compute29());
              }
              run10();
            } else {
              if (ev.key == "Home") {
                ev.preventDefault();
                save2(0, compute29());
                run10();
              } else {
                if (ev.key == "Enter") {
                  ev.preventDefault();
                  run11();
                }
              }
            }
          });
        });
        svEl.tabIndex = 0;
        svEl.setAttribute("role", "button");
        svEl.setAttribute("aria-label", (AM.tr || String)("Pan " + AM.dispName(options3.n) + (": ketik angka")));
        svEl.title = (AM.tr || String)("Ketuk dua kali: ketik angka pan");
        AM.taps(svEl,  {
          double: run11
        });
        svEl.addEventListener("keydown", function(ev) {
          if (ev.key == 'Enter') {
            ev.preventDefault();
            run11();
          }
        });
        function save3(value6) {
          AM.p(text7, value6 ? 1 : 0);
          render9(value6, false);
        }
        function render9(value6, value7) {
          pmEl.textContent = value6 ? "Stereo pan" : "Mono pan";
          var text10 = value6 ? "Stereo pan: ketuk untuk ganti ke Mono pan" : "Mono pan: ketuk untuk ganti ke Stereo pan";
          pmEl.title = text10;
          pmEl.setAttribute("aria-label", "Pan " + AM.dispName(options3.n) + ': ' + text10);
          pmEl.setAttribute("aria-pressed", value6 ? 'true' : "false");
          if (value6) {
            save2(compute28(), compute29());
          } else {
            render8();
          }
          if (!value7) {
            AM.say("Pan " + AM.dispName(options3.n) + ': ' + (value6 ? "Stereo pan" : "Mono pan"));
          }
        }
        pmEl.setAttribute("role", "button");
        pmEl.tabIndex = 0;
        pmEl.style.cursor = "pointer";
        pmEl.addEventListener("click", function(ev) {
          ev.stopPropagation();
          save3(!AM.g(text7, 0));
        });
        pmEl.addEventListener("keydown", function(ev) {
          if (ev.key == "Enter" || ev.key == ' ') {
            ev.preventDefault();
            save3(!AM.g(text7, 0));
          }
        });
        if (value || flag2) {
          vbEl.parentNode.insertBefore(boxEl7, vbEl);
        } else {
          var fdEl = boxEl6.querySelector(".fd");
          fdEl.parentNode.insertBefore(boxEl7, fdEl);
        }
        render9(!!AM.g(text7, 0), true);
        if (isApp) {
          var midEl = boxEl6.querySelector(".mid"), fdEl2 = midEl.querySelector(".fd"), el = vbEl.parentNode, boxEl8 = document.createElement("div");
          boxEl8.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:3px";
          midEl.insertBefore(boxEl8, fdEl2);
          boxEl8.appendChild(fdEl2);
          boxEl8.appendChild(el);
          el.style.flexDirection = "column";
          el.style.gap = '3px';
          el.style.padding = '0';
        }
        if (app) {
          var buttonEl7 = document.createElement("button"), boxEl9 = document.createElement("div"), replaced = trkEl.getAttribute("aria-label").replace(/^Fader /, '');
          buttonEl7.type = 'button';
          buttonEl7.className = "flk";
          boxEl9.className = "flr";
          vbEl.parentNode.insertBefore(boxEl9, vbEl);
          boxEl9.appendChild(buttonEl7);
          boxEl9.appendChild(vbEl);
          var toggle5 = function() {
            var isN3 = !!state3[options3.n];
            buttonEl7.classList.toggle('on', isN3);
            buttonEl7.setAttribute("aria-pressed", isN3 ? 'true' : "false");
            buttonEl7.setAttribute("aria-label", "Kunci fader " + replaced);
            buttonEl7.title = "Kunci fader " + replaced;
            trkEl.setAttribute("aria-disabled", isN3 ? "true" : "false");
            buttonEl7.innerHTML = "<svg viewBox=\"0 0 24 24\" width=\"12\" height=\"12\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\" fill=\"currentColor\"/><path d=\"" + (isN3 ? "M8 11V8a4 4 0 0 1 8 0v3" : "M8 11V8a4 4 0 0 1 7.6-1.7") + ("\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\"/></svg>");
          };
          buttonEl7.onclick = function() {
            if (state3[options3.n]) {
              delete state3[options3.n];
            } else {
              state3[options3.n] = 1;
            }
            AM.ST.LOCKS = Object.keys(state3);
            if (AM.save) {
              AM.save();
            }
            try {
              localStorage.setItem("gpmix_faderlock", JSON.stringify(AM.ST.LOCKS));
            } catch (err) {} toggle5();
            faderLocks();
            if (AM.applyLang) {
              AM.applyLang(boxEl9);
            }
            AM.say((state3[options3.n] ? "Fader terkunci" : "Fader tidak terkunci") + ': ' + replaced);
          };
          toggle5();
        }
      }
      ());
      if ((["Browser", "Player", "Pad", "SG Link", "Mic 1", "Mic 2", "Guest", "Guest 2"].indexOf(options3.n) >= 0 || options3.aux) && !options.desktop) {
        (function() {
          var text5 = "GAIN|" + options3.n, labelEl2 = boxEl6.querySelector(".nm span");
          if (!labelEl2) {
            var nmEl = boxEl6.querySelector(".nm");
            if (!nmEl || !/^(Mic 1|Mic 2|Guest|Guest 2)$/.test(options3.n)) {
              return;
            }
            labelEl2 = document.createElement("span");
            var selectEl = nmEl.querySelector("select");
            if (selectEl) {
              nmEl.insertBefore(labelEl2, selectEl);
            } else {
              nmEl.appendChild(labelEl2);
            }
          }
          labelEl2.className = 'gn';
          labelEl2.tabIndex = 0;
          labelEl2.setAttribute("role", "slider");
          labelEl2.setAttribute("aria-label", "Gain " + AM.dispName(options3.n));
          labelEl2.setAttribute("aria-valuemin", "-12");
          labelEl2.setAttribute("aria-valuemax", '6');
          labelEl2.setAttribute("data-noi18n", '');
          labelEl2.style.cssText = "display:block;margin:1px auto 0;width:calc(100% - 10px);max-width:80px;height:14px;box-sizing:border-box;line-height:12px;font-size:9px;color:#e8e8f0;background:#222226;border:1px solid #151517;border-radius:3px;touch-action:none;cursor:ns-resize;text-align:center;overflow:hidden;white-space:nowrap";
          function compute27(value9) {
            return Math.max(-12, Math.min(6, value9));
          }
          function compute28() {
            var stored = +AM.g(text5, 0);
            return isFinite(stored) ? compute27(stored) : 0;
          }
          function compute29(value9) {
            return (value9 > 0 ? '+' : '') + Math.round(value9 * 10) / 10 + " dB";
          }
          function render7() {
            var value9 = compute28();
            labelEl2.textContent = "Gain " + compute29(value9);
            labelEl2.style.color = value9 == 0 ? "#c8c8d0" : "#70a0e0";
            labelEl2.setAttribute("aria-valuenow", String(Math.round(value9 * 10) / 10));
            labelEl2.setAttribute("aria-valuetext", compute29(value9));
            labelEl2.title = (AM.tr || String)("Gain " + AM.dispName(options3.n) + ': ' + compute29(value9) + (". Ketuk = slider, tarik atas / bawah, tahan = 0 dB"));
          }
          function save2(value9) {
            AM.p(text5, Math.round(compute27(value9) * 10) / 10);
            render7();
          }
          var value6 = 0, value7 = 0, value8 = -1, timerId2 = null, flag5 = false, flag6 = false;
          labelEl2.addEventListener("pointerdown", function(ev) {
            value8 = ev.pointerId;
            value6 = ev.clientY;
            value7 = compute28();
            flag5 = false;
            flag6 = false;
            try {
              labelEl2.setPointerCapture(value8);
            } catch (err) {} clearTimeout(timerId2);
            timerId2 = setTimeout(function() {
              if (!flag5) {
                flag6 = true;
                save2(0);
                if (navigator.vibrate) {
                  try {
                    navigator.vibrate(20);
                  } catch (err) {}
                }
                AM.say("Gain " + AM.dispName(options3.n) + ': 0 dB');
              }
            }, 500);
            if (AM.dragOn) {
              AM.dragOn(true);
            }
          });
          labelEl2.addEventListener("pointermove", function(ev) {
            if (ev.pointerId !== value8 || flag6) {
              return;
            }
            var clientY2 = value6 - ev.clientY;
            if (!flag5 && Math.abs(clientY2) < 4) {
              return;
            }
            flag5 = true;
            clearTimeout(timerId2);
            save2(value7 + clientY2 * 0.6);
          });
          function onPointerup() {
            clearTimeout(timerId2);
            value8 = -1;
            if (AM.dragOn) {
              AM.dragOn(false);
            }
          }
          labelEl2.addEventListener("pointerup", onPointerup);
          labelEl2.addEventListener("pointercancel", onPointerup);
          labelEl2.addEventListener("contextmenu", function(ev) {
            ev.preventDefault();
          });
          function tick() {
            AM.askValue(labelEl2, Math.round(compute28() * 10) / 10, -12, 6, 'dB', function(value9) {
              if (value9 != null && isFinite(+value9)) {
                save2(+value9);
                AM.say('Gain ' + AM.dispName(options3.n) + ': ' + compute29(compute28()));
              }
            });
          }
          function build4() {
            var boxEl7 = document.createElement("div");
            boxEl7.style.cssText = "position:fixed;inset:0;z-index:1000;background:#0006";
            boxEl7.setAttribute("role", "dialog");
            boxEl7.setAttribute("aria-label", "Gain " + AM.dispName(options3.n));
            var rect = labelEl2.getBoundingClientRect(), boxEl8 = document.createElement("div");
            boxEl8.style.cssText = "position:absolute;width:64px;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:6px;background:#2d2d31;border:1px solid #70a0e0;border-radius:14px;box-shadow:0 4px 14px #000a;color:#e8e8f0;font-size:11px;left:" + Math.max(6, Math.min(window.innerWidth - 70, rect.left + rect.width / 2 - 32)) + ("px;top:") + (rect.bottom + 4) + 'px';
            var labelEl3 = document.createElement("span");
            labelEl3.setAttribute("data-noi18n", '');
            var boxEl9 = document.createElement("div");
            boxEl9.tabIndex = 0;
            boxEl9.setAttribute("role", "slider");
            boxEl9.setAttribute("aria-label", 'Gain ' + AM.dispName(options3.n));
            boxEl9.setAttribute("aria-valuemin", "-12");
            boxEl9.setAttribute("aria-valuemax", '6');
            boxEl9.style.cssText = "position:relative;width:44px;height:170px;touch-action:none;cursor:ns-resize";
            var boxEl10 = document.createElement("div");
            boxEl10.style.cssText = "position:absolute;left:17px;top:0;bottom:0;width:10px;background:#101014;border-radius:5px";
            var italicEl = document.createElement('i');
            italicEl.style.cssText = "position:absolute;left:0;right:0;bottom:0;background:#70a0e0;border-radius:5px";
            boxEl10.appendChild(italicEl);
            boxEl9.appendChild(boxEl10);
            function render8() {
              var height3 = compute28();
              italicEl.style.height = (height3 + 12) / 18 * 100 + '%';
              labelEl3.textContent = compute29(height3);
              boxEl9.setAttribute("aria-valuenow", String(height3));
              boxEl9.setAttribute("aria-valuetext", compute29(height3));
            }
            function run10(ev) {
              var rect2 = boxEl9.getBoundingClientRect();
              save2(Math.round(((rect2.bottom - ev.clientY) / rect2.height * 18 - 12) * 2) / 2);
              render8();
            }
            boxEl9.addEventListener("pointerdown", function(ev) {
              ev.preventDefault();
              try {
                boxEl9.setPointerCapture(ev.pointerId);
              } catch (err) {} run10(ev);
            });
            boxEl9.addEventListener("pointermove", function(ev) {
              if (boxEl9.hasPointerCapture(ev.pointerId)) {
                run10(ev);
              }
            });
            boxEl9.addEventListener("keydown", function(ev) {
              var item = {
                ArrowUp: 1,
                ArrowRight: 1,
                ArrowDown: -1,
                ArrowLeft: -1
              }[ev.key];
              if (item) {
                ev.preventDefault();
                save2(compute28() + item * (ev.shiftKey ? 3 : 0.5));
                render8();
              }
            });
            function run11() {
              if (boxEl7.parentNode) {
                boxEl7.parentNode.removeChild(boxEl7);
              }
              AM.say("Gain " + AM.dispName(options3.n) + ': ' + compute29(compute28()));
              try {
                labelEl2.focus();
              } catch (err) {}
            }
            function build5(value9, value10, value11) {
              var buttonEl7 = document.createElement("button");
              buttonEl7.type = "button";
              buttonEl7.textContent = value9;
              buttonEl7.title = value10;
              return buttonEl7.setAttribute("aria-label", value10), buttonEl7.style.cssText = "width:52px;height:30px;border-radius:5px;border:1px solid #151517;background:#4a4a50;color:#fff;font-size:11px;padding:0", buttonEl7.onclick = value11, buttonEl7;
            }
            boxEl8.appendChild(labelEl3);
            boxEl8.appendChild(boxEl9);
            boxEl8.appendChild(build5("0 dB", "Kembali ke 0 dB", function() {
              save2(0);
              render8();
            }));
            boxEl8.appendChild(build5("123", "Ketik angka", function() {
              run11();
              setTimeout(tick, 0);
            }));
            boxEl7.appendChild(boxEl8);
            boxEl7.addEventListener("pointerdown", function(ev) {
              if (ev.target === boxEl7) {
                ev.preventDefault();
                run11();
              }
            });
            boxEl7.addEventListener("keydown", function(ev) {
              if (ev.key == 'Escape') {
                ev.stopPropagation();
                run11();
              }
            });
            document.body.appendChild(boxEl7);
            render8();
            var innerHeight = window.innerHeight - boxEl8.offsetHeight - 6;
            if (boxEl8.offsetTop > innerHeight) {
              boxEl8.style.top = Math.max(6, innerHeight) + 'px';
            }
            boxEl9.focus();
          }
          AM.taps(labelEl2,  {
            single: build4
          });
          labelEl2.addEventListener("keydown", function(ev) {
            var item = {
              ArrowUp: 1,
              ArrowRight: 1,
              ArrowDown: -1,
              ArrowLeft: -1
            }[ev.key];
            if (item) {
              ev.preventDefault();
              save2(compute28() + item * (ev.shiftKey ? 3 : 0.5));
              AM.say("Gain " + AM.dispName(options3.n) + ': ' + compute29(compute28()));
            } else {
              if (ev.key == "Home") {
                ev.preventDefault();
                save2(0);
              } else {
                if (ev.key == "Enter") {
                  ev.preventDefault();
                  build4();
                }
              }
            }
          });
          render7();
        }
        ());
      }
      if (isApp2) {
        (function() {
          var nmEl2 = boxEl6.querySelector(".nm"), selectEl = nmEl2.querySelector("select") || nmEl2.querySelector("span"), boxEl7 = document.createElement("div"), boxEl8 = document.createElement("div"), boxEl9 = document.createElement("div"), igEl = boxEl6.querySelector(".ig"), sgEl2 = boxEl6.querySelector('.sg');
          boxEl7.className = "chin";
          var gnEl = nmEl2.querySelector(".gn"), selectEl2 = nmEl2.querySelector("select");
          if (selectEl2 && gnEl) {
            boxEl7.classList.add("two");
            boxEl7.appendChild(gnEl);
            boxEl7.appendChild(selectEl2);
          } else {
            if (selectEl) {
              boxEl7.appendChild(selectEl);
            }
          }
          boxEl6.insertBefore(boxEl7, boxEl6.firstChild);
          boxEl8.className = 'mfoot';
          boxEl9.className = "mutesec";
          [].slice.call(nmEl2.querySelectorAll("button")).sort(function(a, b) {
            return (a.textContent == 'SG' ? 0 : 1) - (b.textContent == 'SG' ? 0 : 1);
          }).forEach(function(el) {
            var isTextContent = el.textContent == 'M';
            el.style.position = "static";
            el.style.width = "auto";
            el.style.height = '';
            el.style.padding = '0';
            el.style.fontSize = isTextContent ? "10px" : "9px";
            el.className = isTextContent ? "mt1" : "sg1";
            if (isTextContent) {
              el.textContent = "Mute";
            }
            boxEl9.appendChild(el);
          });
          var item = {
            'Mic 1': 0,
            'Mic 2': 1,
            Browser: 2,
            Player: 3,
            Echo: 5,
            Reverb: 6,
            Harm: 7,
            Chorus: 8,
            Guest: 9,
            Pad: 10,
            'SG Link': 11,
            Phaser: 12,
            Flanger: 13,
            'Guest 2': 14
          }[options3.n], engine = window.AndroidEngine;
          if (item !== undefined) {
            (function() {
              var buttonEl7 = document.createElement('button'), flag5 = false;
              if (engine && engine.solos) {
                flag5 = engine.solos().split(',')[item] === '1';
              }
              buttonEl7.textContent = 'Solo';
              buttonEl7.className = "solo";
              buttonEl7.setAttribute("aria-label", "Solo " + AM.dispName(options3.n));
              buttonEl7.title = "Solo " + AM.dispName(options3.n) + (": hanya channel yang di-solo yang terdengar di Master");
              function toggle5() {
                buttonEl7.classList.toggle('on', flag5);
                buttonEl7.setAttribute("aria-pressed", flag5 ? "true" : "false");
              }
              buttonEl7.addEventListener("pointerdown", function(ev) {
                ev.stopPropagation();
              });
              buttonEl7.onclick = function(ev) {
                ev.stopPropagation();
                flag5 = !flag5;
                if (engine && engine.setSolo) {
                  engine.setSolo(item, flag5);
                }
                toggle5();
                AM.say("Solo " + AM.dispName(options3.n) + (flag5 ? " nyala" : " mati"));
              };
              toggle5();
              boxEl9.appendChild(buttonEl7);
            }
            ());
          }
          (function() {
            var boldEl = nmEl2.querySelector('b'), text5 = "gpmix_chnames", compute27 = function() {
              try {
                return JSON.parse(localStorage.getItem(text5) || '{}');
              } catch (err) {
                return {};
              }
            };
            function compute28() {
              return options3.aux ? state5[options3.n] !== state8[options3.n] ? state5[options3.n] : '' : compute27()[options3.n];
            }
            function render7() {
              var temp2 = compute28();
              boldEl.textContent = temp2 || (options3.aux ? state8[options3.n] : state4[options3.n] || (options3.n == "Browser" && AM.capture ? "App" : options3.n));
              if (temp2) {
                boldEl.setAttribute("data-noi18n", '');
              } else {
                boldEl.removeAttribute("data-noi18n");
              }
            }
            nmEl2.setAttribute("role", "button");
            nmEl2.tabIndex = 0;
            nmEl2.style.cursor = "pointer";
            nmEl2.title = "Ketuk untuk ganti nama channel";
            nmEl2.setAttribute("aria-label", (compute28() || (options3.aux ? state8[options3.n] : state4[options3.n] || (options3.n == "Browser" && AM.capture ? "App" : options3.n))) + (": ketuk untuk ganti nama channel"));
            function buildNAME() {
              var gpkNameEl = document.getElementById("gpk-name");
              if (gpkNameEl) {
                gpkNameEl.remove();
              }
              var boxEl10 = document.createElement("div");
              boxEl10.id = "gpk-name";
              boxEl10.setAttribute("role", "dialog");
              boxEl10.setAttribute("aria-modal", "true");
              boxEl10.setAttribute("aria-label", "Nama channel");
              boxEl10.style.cssText = "position:fixed;left:0;right:0;top:0;bottom:0;z-index:1000;background:#0008;display:flex;align-items:flex-start;justify-content:center";
              boxEl10.innerHTML = "<div style=\"margin-top:12vh;width:260px;background:#2d2d31;border:1px solid #70a0e0;border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:10px\"><b style=\"color:#fff;font-size:14px;font-weight:500\">Nama channel</b><input type=\"text\" maxlength=\"12\" style=\"height:34px;background:#101014;color:#fff;border:1px solid #34343a;border-radius:6px;padding:0 8px;font-size:15px\"><div style=\"display:flex;justify-content:space-between\"><button type=\"button\" class=\"nc\">Batal</button><button type=\"button\" class=\"ns\">Simpan</button></div></div>";
              var inputEl = boxEl10.querySelector("input");
              inputEl.value = compute28() || '';
              inputEl.placeholder = options3.aux ? state8[options3.n] : state4[options3.n] || options3.n;
              inputEl.setAttribute("data-noi18n", '');
              inputEl.setAttribute("aria-label", "Nama channel " + AM.dispName(options3.n));
              [].forEach.call(boxEl10.querySelectorAll("button"), function(el) {
                el.style.cssText = "height:30px;min-width:80px;background:#4a4a50;color:#fff;border:1px solid #151517;border-radius:4px;font-size:14px;cursor:pointer";
              });
              var run11 = function() {
                boxEl10.remove();
                nmEl2.focus();
              }, saveNAME = function() {
                var items5 = compute27(), trimmed = inputEl.value.trim();
                if (options3.aux) {
                  var text6 = trimmed && trimmed !== state8[options3.n] ? trimmed : '';
                  AM.p("NAME|" + options3.n, text6);
                  state5[options3.n] = text6 || state8[options3.n];
                  setAuxNames();
                  boxEl10.remove();
                  AM.say("Nama channel " + state5[options3.n]);
                  run2(options3.n, 0);
                  return;
                }
                if (trimmed && trimmed !== (state4[options3.n] || options3.n)) {
                  items5[options3.n] = trimmed;
                } else {
                  delete items5[options3.n];
                }
                try {
                  localStorage.setItem(text5, JSON.stringify(items5));
                } catch (err) {} render7();
                nmEl2.setAttribute("aria-label", boldEl.textContent + (": ketuk untuk ganti nama channel"));
                run11();
                AM.say("Nama channel " + boldEl.textContent);
              };
              boxEl10.querySelector(".nc").onclick = run11;
              boxEl10.querySelector(".ns").onclick = saveNAME;
              boxEl10.addEventListener("pointerdown", function(ev) {
                ev.stopPropagation();
              });
              inputEl.addEventListener("keydown", function(ev) {
                if (ev.key === "Enter") {
                  ev.preventDefault();
                  saveNAME();
                } else {
                  if (ev.key === "Escape") {
                    ev.preventDefault();
                    run11();
                  }
                }
              });
              document.body.appendChild(boxEl10);
              if (AM.applyLang) {
                AM.applyLang(boxEl10);
              }
              inputEl.focus();
              inputEl.select();
            }
            function run10() {
              if (options3.aux) {
                AM.renameAux(options3.n, function() {
                  run2(options3.n, 0);
                });
              } else {
                if (names.indexOf(options3.n) >= 0) {
                  AM.renameChan(options3.n, function() {
                    run2(options3.n, 0);
                  });
                } else {
                  buildNAME();
                }
              }
            }
            nmEl2.onclick = function(ev) {
              ev.stopPropagation();
              run10();
            };
            nmEl2.addEventListener("keydown", function(ev) {
              if (ev.key === "Enter" || ev.key === ' ') {
                ev.preventDefault();
                run10();
              }
            });
            render7();
          }
          ());
          nmEl2.style.height = '';
          nmEl2.style.padding = '0';
          boxEl8.appendChild(boxEl9);
          boxEl8.appendChild(nmEl2);
          boxEl6.appendChild(boxEl8);
          if (!igEl) {
            return;
          }
          if (isApp) {
            var parentNode = igEl.parentNode;
            parentNode.insertBefore(igEl, parentNode.firstChild);
            if (options3.sends) {
              parentNode.classList.add("two");
            }
          } else {
            var parentNode2 = igEl.parentNode;
            parentNode2.style.border = '';
            boxEl6.insertBefore(parentNode2, sgEl2.parentNode);
          }
        }
        ());
      }
    });
    if (!value && isApp2) {
      var compute21 = function(value6, value7) {
        try {
          var stored = localStorage.getItem(value6);
          return stored === null ? value7 : stored;
        } catch (err) {
          return value7;
        }
      }, run5 = function(value6, text3) {
        try {
          localStorage.setItem(value6, String(text3));
        } catch (err) {}
      }, compute22 = function(value6) {
        return AM.tr ? AM.tr(value6) : value6;
      }, value3 = +compute21("gpkMixH", 1);
      if (!(value3 >= 0.3 && value3 <= 1)) {
        value3 = 1;
      }
      var state19 = {
        ins: compute21("gpkFoldIns", '0') === '1',
        send: compute21("gpkFoldSend", '0') === '1'
      };
      if (!document.getElementById("gpk373")) {
        var styleEl2 = document.createElement("style");
        styleEl2.id = 'gpk373';
        styleEl2.textContent = "#app .grab.gh,.grab.gh{width:100%;height:22px;margin:0;background:transparent;position:relative;flex:none;touch-action:none;cursor:ns-resize;border-radius:0}.grab.gh:after{content:\"\";position:absolute;left:50%;top:8px;width:44px;height:4px;margin-left:-22px;border-radius:2px;background:#8a8a94}.foldbar{flex:none;display:flex;gap:6px;padding:0 6px 5px}.foldbar button{flex:1;height:24px;border-radius:4px;border:1px solid #151517;background:#4a4a50;color:#fff;font-size:11px;cursor:pointer;padding:0}.foldbar button[aria-expanded=false]{background:#2d2d31;color:#909098}";
        document.head.appendChild(styleEl2);
      }
      [].forEach.call(grEl.querySelectorAll(".c>.sec"), function(el) {
        if (el.querySelector(".ig")) {
          el.setAttribute("data-fold", "ins");
        } else {
          if (el.querySelector(".sg")) {
            el.setAttribute("data-fold", "send");
          }
        }
      });
      var render3 = function() {
        [].forEach.call(grEl.querySelectorAll("[data-fold]"), function(el) {
          el.style.display = state19[el.getAttribute("data-fold")] ? "none" : '';
        });
      }, divEl = document.createElement("div");
      divEl.className = "foldbar";
      boxEl._fb = divEl;
      [["ins", "Insert", "gpkFoldIns"], ["send", "Sends", "gpkFoldSend"]].forEach(function(item) {
        var buttonEl7 = document.createElement("button");
        buttonEl7.type = "button";
        var render6 = function() {
          var temp2 = compute22((state19[item[0]] ? "Buka " : "Lipat ") + item[1] + (" (semua channel)"));
          buttonEl7.textContent = (state19[item[0]] ? '\u25b8 ' : '\u25be ') + item[1];
          buttonEl7.setAttribute("aria-expanded", String(!state19[item[0]]));
          buttonEl7.setAttribute("aria-label", temp2);
          buttonEl7.title = temp2;
        };
        buttonEl7.onclick = function() {
          state19[item[0]] = !state19[item[0]];
          run5(item[2], state19[item[0]] ? '1' : '0');
          render3();
          render6();
          onResize();
          AM.say(item[1] + ' ' + compute22(state19[item[0]] ? "dilipat" : "dibuka"));
        };
        render6();
        divEl.appendChild(buttonEl7);
      });
      render3();
      var grabEl2 = boxEl.querySelector(".grab");
      grabEl2.className = "grab gh";
      var closeMixer = function() {
        if (window.AndroidEngine && AndroidEngine.closeMixer) {
          AndroidEngine.closeMixer();
        }
      }, run6 = function() {
        grabEl2.setAttribute("aria-label", compute22("Tinggi mixer") + ' ' + Math.round(value3 * 100) + '%');
        grabEl2.title = compute22("Tarik naik / turun = tinggi mixer, paling bawah = tutup, ketuk dua kali = penuh / setengah");
      }, run7 = function(value6) {
        value3 = Math.max(0.3, Math.min(1, value6));
        run5("gpkMixH", value3);
        run6();
        onResize();
        AM.say(compute22("Tinggi mixer") + ' ' + Math.round(value3 * 100) + '%');
      }, run8 = function() {
        run7(value3 > 0.8 ? 0.55 : 1);
      }, options2 = null, value4 = 0, value5 = 0;
      grabEl2.onpointerdown = function(ev) {
        var appEl = document.getElementById("app");
        if (!appEl) {
          return;
        }
        ev.preventDefault();
        value5 = Date.now();
        options2 = {
          id: ev.pointerId,
          y: ev.clientY,
          h: boxEl.offsetHeight,
          ah: appEl.clientHeight,
          f: value3,
          moved: false,
          low: false
        };
        try {
          grabEl2.setPointerCapture(ev.pointerId);
        } catch (err) {}
      };
      grabEl2.onpointermove = function(ev) {
        if (!options2 || ev.pointerId !== options2.id) {
          return;
        }
        var y = options2.y - ev.clientY;
        if (!options2.moved && Math.abs(y) < 6) {
          return;
        }
        options2.moved = true;
        var h = options2.h + y, min = Math.min(240, options2.ah);
        options2.low = h < min - 70;
        value3 = Math.max(0.3, Math.min(1, Math.max(min, h) / options2.ah));
        boxEl.style.transform = h < min ? "translateY(" + Math.round(min - h) + "px)" : '';
        onResize();
      };
      var render4 = function(ev) {
        if (!options2 || ev.pointerId !== options2.id) {
          return;
        }
        var options3 = options2;
        options2 = null;
        value5 = Date.now();
        boxEl.style.transform = '';
        if (ev.type === "pointercancel") {
          value3 = options3.f;
          onResize();
          return;
        }
        if (!options3.moved) {
          if (Date.now() - value4 < 350) {
            value4 = 0;
            run8();
          } else {
            value4 = Date.now();
          }
          return;
        }
        if (options3.low) {
          value3 = options3.f;
          onResize();
          closeMixer();
        } else {
          run7(value3);
        }
      };
      grabEl2.onpointerup = render4;
      grabEl2.onpointercancel = render4;
      grabEl2.onclick = function(ev) {
        ev.stopPropagation();
        if (Date.now() - value5 > 700) {
          run8();
        }
      };
      grabEl2.onkeydown = function(ev) {
        if (ev.key === "ArrowUp") {
          ev.preventDefault();
          run7(value3 + 0.08);
        } else {
          if (ev.key === "ArrowDown") {
            ev.preventDefault();
            if (value3 <= 0.38) {
              closeMixer();
            } else {
              run7(value3 - 0.08);
            }
          } else {
            if (ev.key === "Enter" || ev.key === ' ') {
              ev.preventDefault();
              run8();
            }
          }
        }
      };
      run6();
      if (AM.capture) {
        value3 = 1;
        grabEl2.style.display = "none";
      }
      var flag3 = false, text2 = '', onResize = function() {
        if (flag3) {
          return;
        }
        flag3 = true;
        requestAnimationFrame(function() {
          flag3 = false;
          var result = [].slice.call(grEl.querySelectorAll('.c')), callResult = [].slice.call(grEl.querySelectorAll(".fd"));
          [0, 1].forEach(function(idx) {
            var filtered = result.map(function(el) {
              return el.querySelectorAll(":scope>.sec")[idx];
            }).filter(Boolean);
            filtered.forEach(function(el) {
              el.style.height = '';
            });
            var applyResult = Math.max.apply(null, filtered.map(function(el) {
              return el.offsetHeight;
            }));
            if (applyResult > 0) {
              filtered.forEach(function(el) {
                el.style.boxSizing = "border-box";
                el.style.height = applyResult + 'px';
              });
            }
          });
          if (divEl.nextSibling !== grEl) {
            boxEl.insertBefore(divEl, grEl);
          }
          boxEl.style.height = '';
          grEl.style.flex = '';
          callResult.forEach(function(el) {
            el.style.height = state.fd + 'px';
          });
          var appEl = document.getElementById("app");
          if (!appEl || !boxEl.offsetHeight) {
            return;
          }
          var min = Math.min(appEl.clientHeight, Math.max(240, Math.round(appEl.clientHeight * value3))), offsetHeight = boxEl.offsetHeight + grEl.scrollHeight - grEl.clientHeight, isQuerySelector = !!grEl.querySelector(".trk.kn");
          if (isQuerySelector) {
            boxEl.style.maxHeight = min + 'px';
            return;
          }
          var max4 = Math.max(100, Math.min(600, state.fd + min - offsetHeight)) + 'px';
          callResult.forEach(function(el) {
            el.style.height = max4;
          });
          boxEl.style.maxHeight = '';
          boxEl.style.height = min + 'px';
          grEl.style.flex = "1 1 auto";
        });
      };
      onResize();
      if (window.__gpkFit) {
        window.removeEventListener("resize", window.__gpkFit);
      }
      window.__gpkFit = onResize;
      window.addEventListener("resize", onResize);
      if (window.__gpkRO) {
        window.__gpkRO.disconnect();
      }
      if (window.ResizeObserver) {
        window.__gpkRO = new ResizeObserver(function() {
          var clientWidth = grEl.clientWidth + 'x' + (document.getElementById("app") || {}).clientHeight;
          if (clientWidth !== text2) {
            text2 = clientWidth;
            onResize();
          }
        });
        window.__gpkRO.observe(grEl);
      }
    }
    if (!value && !isApp2) {
      var cSecEl = grEl.querySelector(".c .sec"), render5 = function() {
        var offsetHeight = cSecEl && cSecEl.offsetHeight;
        if (offsetHeight) {
          [].forEach.call(grEl.querySelectorAll('.c'), function(el) {
            var secEl = el.querySelector(".sec");
            if (secEl && secEl !== cSecEl) {
              secEl.style.boxSizing = "border-box";
              secEl.style.height = offsetHeight + 'px';
              var sgEl = secEl.querySelector(".sg");
              if (sgEl) {
                sgEl.style.minHeight = '0';
              }
            }
          });
        }
      };
      render5();
      if (window.ResizeObserver && cSecEl) {
        new ResizeObserver(render5).observe(cSecEl);
      }
    }
    if (isApp) {
      (function() {
        if (!document.getElementById("v2css")) {
          var styleEl3 = document.createElement("style");
          styleEl3.id = "v2css";
          styleEl3.textContent = ".sh.v2{top:0;display:flex;flex-direction:row;padding:0!important;border-radius:0}.v2 .grab{display:none}.v2rail{width:64px;flex:none;background:#2a2a2e;border-right:1px solid #151517;display:flex;flex-direction:column;align-items:center;gap:5px;padding:5px 0;overflow-y:auto}.v2rail .gp{font-weight:800;color:#70a0e0;font-size:14px}.v2rail .tbar{display:flex;flex-direction:column!important;padding:0!important;gap:4px!important;align-items:center}.v2rail button{width:56px;flex:none;padding:0!important;font-size:10px!important}.v2main{flex:1;min-width:0;display:flex;flex-direction:column}.v2tabs{height:30px;flex:none;display:flex;align-items:center;gap:4px;padding:0 8px;border-bottom:1px solid #151517}.v2tabs button{height:24px;padding:0 12px;border-radius:5px;font-size:11px;color:#909098;background:#2a2a2e;border:1px solid #2a2a2e;cursor:pointer}.v2tabs button[aria-selected=true]{background:#4a4a50;color:#fff;border-color:#70a0e0}.v2row{flex:1;min-height:0;display:flex}.v2row>.gr{flex:1;min-width:0;overflow:auto;padding:4px;display:flex;gap:4px;align-items:stretch}.v2row>.gr>*{flex:none}.v2master{flex:none;display:flex;align-items:stretch;border-left:2px solid #151517;background:#2f2f34;padding:4px;overflow:auto}.v2 .mid{padding:4px 2px 0!important;gap:3px!important;align-items:flex-start}.v2side{width:58px;flex:none;display:flex;flex-direction:column;gap:3px;overflow-y:auto;overflow-x:hidden}.v2side .sg{display:flex;flex-direction:column;gap:2px}.v2side .sg .k{display:grid;grid-template-columns:24px 1fr;column-gap:2px;align-items:center;width:100%;margin:0}.v2 .k.pk{display:grid;grid-template-columns:28px minmax(26px,auto);column-gap:2px;align-items:center;margin:0}.v2 .k.pk .kh{grid-row:1/3}.v2 .k.pk span{font-size:8.5px;text-align:left;margin:0;white-space:nowrap}.v2side .sg .k .kh{grid-row:1/3}.v2side .sg .k span{font-size:8.5px;text-align:left;margin:0;white-space:nowrap}.v2side .ig{display:flex;flex-direction:column;gap:2px;padding:0;margin:0}.v2side .ib{flex:none!important;width:100%!important;min-width:0!important;box-sizing:border-box}.v2side .ib:not([data-i]):not([data-e]){display:none!important}";
          document.head.appendChild(styleEl3);
        }
        var boxEl6 = document.createElement("div");
        boxEl6.className = "v2rail";
        boxEl6.innerHTML = "<div class=\"gp\" data-noi18n>GP</div>";
        var boxEl7 = document.createElement("div");
        boxEl7.className = "v2main";
        var boxEl8 = document.createElement("div");
        boxEl8.className = "v2tabs";
        boxEl8.setAttribute("role", "tablist");
        var boxEl9 = document.createElement("div");
        boxEl9.className = "v2row";
        var items5 = [["Vokal", ["Mic 1", "Mic 2", "Guest", "Guest 2", "Pad", "SG Link"]], ["Musik", ["Browser", "Player"]], ["Efek", ["Chorus", "Echo", "Reverb", "Harm", "Phaser", "Flanger"]], ["Semua", null]], index = 3;
        try {
          var item = +localStorage.getItem("gpmix_landtab");
          if (item >= 0 && item < 4 && localStorage.getItem("gpmix_landtab") !== null) {
            index = item;
          }
        } catch (err) {} function run9(value6) {
          index = value6;
          try {
            localStorage.setItem("gpmix_landtab", value6);
          } catch (err) {}[].forEach.call(boxEl8.children, function(el, value7) {
            el.setAttribute("aria-selected", value7 === value6 ? "true" : "false");
          });
          render6();
          grEl.scrollLeft = 0;
        }
        function render6() {
          [].forEach.call(grEl.children, function(el) {
            el.style.display = el.dataset.rs && !AM._inRoom ? "none" : !items5[index][1] || items5[index][1].indexOf(el.dataset.n) >= 0 ? '' : "none";
          });
        }
        AM._show = render6;
        items5.forEach(function(item2, index2) {
          var buttonEl7 = document.createElement("button");
          buttonEl7.textContent = item2[0];
          buttonEl7.setAttribute("role", "tab");
          buttonEl7.title = "Tampilkan kelompok channel ini";
          buttonEl7.onclick = function() {
            run9(index2);
          };
          boxEl8.appendChild(buttonEl7);
        });
        boxEl9.appendChild(grEl);
        boxEl9.appendChild(v2masterEl);
        boxEl7.appendChild(boxEl8);
        boxEl7.appendChild(boxEl9);
        boxEl.classList.add('v2');
        boxEl.appendChild(boxEl6);
        boxEl.appendChild(boxEl7);
        grEl.style.justifyContent = "flex-start";
        run9(index);
      }
      ());
    }
    (function() {
      var text3 = "gpmix_chord", text4 = "gpmix_chcol", items5 = [["#e05050", "Merah"], ["#e08840", "Oranye"], ["#e0c040", "Kuning"], ["#50c070", "Hijau"], ["#40b8c8", "Cyan"], ["#70a0e0", "Biru"], ["#a070e0", "Ungu"], ["#e070b0", "Merah muda"]], state20 = {}, items6 = [];
      [].forEach.call(boxEl.querySelectorAll('.c'), function(el) {
        var nmBEl = el.querySelector(".nm b");
        el.dataset.chn = el.dataset.cn || el.dataset.n || (nmBEl ? (nmBEl.textContent || '').trim() : '');
      });
      try {
        items6 = JSON.parse(localStorage.getItem(text3)) || [];
      } catch (err) {} if (!AM.ST["SET|colmig"]) {
        try {
          var parsed = JSON.parse(localStorage.getItem(text4)) || {};
          Object.keys(parsed).forEach(function(key) {
            if (AM.ST["COL|" + key] === undefined) {
              AM.ST["COL|" + key] = parsed[key];
            }
          });
        } catch (err) {} AM.ST["SET|colmig"] = 1;
        if (AM.save) {
          AM.save();
        }
      }
      Object.keys(AM.ST).forEach(function(idx) {
        if (idx.indexOf("COL|") == 0 && AM.ST[idx]) {
          state20[idx.slice(4)] = AM.ST[idx];
        }
      });
      if (!state20 || typeof state20 != "object" || Array.isArray(state20)) {
        state20 = {};
      }
      if (!Array.isArray(items6)) {
        items6 = [];
      }
      function toggle5() {
        return [].slice.call(grEl.children).filter(function(el) {
          return el.classList && el.classList.contains('c') && el.dataset.chn && el.dataset.chn != "Master";
        });
      }
      function compute24() {
        try {
          localStorage.setItem(text3, JSON.stringify(toggle5().map(function(el) {
            return el.dataset.chn;
          })));
        } catch (err) {}
      }
      function compute25(items7) {
        var items8 = toggle5(), result = [].slice.call(grEl.children), mapped = items8.map(function(item) {
          return result.indexOf(item);
        }), state21 = {}, items9 = [];
        items8.forEach(function(el) {
          state21[el.dataset.chn] = el;
        });
        items7.forEach(function(idx) {
          if (state21[idx]) {
            items9.push(state21[idx]);
            delete state21[idx];
          }
        });
        items8.forEach(function(el) {
          if (state21[el.dataset.chn]) {
            items9.push(el);
          }
        });
        mapped.forEach(function(idx, index) {
          result[idx] = items9[index];
        });
        result.forEach(function(item) {
          grEl.appendChild(item);
        });
      }
      function render6(el) {
        var nmEl = el.querySelector('.nm'), item = state20[el.dataset.chn];
        if (!nmEl) {
          return;
        }
        if (item && /^#[0-9a-f]{6}$/i.test(item)) {
          nmEl.style.background = "linear-gradient(0deg," + item + "66," + item + ("66),#2a2a2e");
          nmEl.style.boxShadow = "inset 0 3px 0 " + item;
        } else {
          nmEl.style.background = '';
          nmEl.style.boxShadow = '';
        }
      }
      function compute26(value6, value7) {
        var filtered = toggle5().filter(function(item2) {
          return item2 === value6 || item2.offsetParent !== null;
        }), idx = filtered.indexOf(value6), idx2 = idx + value7;
        if (idx < 0 || idx2 < 0 || idx2 >= filtered.length) {
          return false;
        }
        var item = filtered[idx2];
        return grEl.insertBefore(value6, value7 < 0 ? item : item.nextSibling), compute24(), true;
      }
      function buildNAME(el) {
        var chn = el.dataset.chn, boxEl6 = document.createElement("div"), boxEl7 = document.createElement("div"), activeElement = document.activeElement;
        boxEl6.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center";
        boxEl7.setAttribute("role", "dialog");
        boxEl7.setAttribute("aria-label", "Channel " + chn);
        boxEl7.style.cssText = "background:#2d2d31;border:1px solid #151517;border-radius:10px;padding:12px;width:260px;max-width:90vw;box-sizing:border-box;color:#fff;font:14px sans-serif;max-height:90vh;overflow:auto";
        function build4(value6, value7, value8) {
          var buttonEl7 = document.createElement('button');
          buttonEl7.textContent = value6;
          buttonEl7.title = value7 || value6;
          buttonEl7.setAttribute("aria-label", value7 || value6);
          return buttonEl7.style.cssText = "display:block;width:100%;min-height:36px;margin:0 0 6px;border-radius:6px;border:1px solid #151517;background:#4a4a50;color:#fff;font:14px sans-serif;cursor:pointer", buttonEl7.onclick = value8, buttonEl7;
        }
        function run9() {
          if (boxEl6.parentNode) {
            boxEl6.parentNode.removeChild(boxEl6);
          }
          try {
            if (activeElement && activeElement.focus) {
              activeElement.focus();
            }
          } catch (err) {}
        }
        var boxEl8 = document.createElement("div");
        boxEl8.textContent = chn;
        boxEl8.setAttribute("data-noi18n", '');
        boxEl8.style.cssText = "font-weight:700;margin:0 0 8px;text-align:center";
        boxEl7.appendChild(boxEl8);
        var boxEl9 = document.createElement("div");
        boxEl9.style.cssText = "display:flex;gap:6px";
        [["◀ Pindah ke kiri", "Pindah ke kiri", -1], ["Pindah ke kanan ▶", "Pindah ke kanan", 1]].forEach(function(item) {
          var el2 = build4(item[0], item[1], function() {
            var temp3 = compute26(el, item[2]);
            AM.say((temp3 ? "Channel " + chn + (" dipindah: ") : "Channel " + chn + (" sudah di ujung: ")) + item[1]);
          });
          el2.style.margin = "0 0 8px";
          el2.style.flex = '1';
          el2.style.width = "auto";
          boxEl9.appendChild(el2);
        });
        boxEl7.appendChild(boxEl9);
        if (state8[chn]) {
          boxEl7.appendChild(build4("Ganti nama", "Ganti nama " + state5[chn], function() {
            run9();
            AM.renameAux(chn, function() {
              run2(chn, 0);
            });
          }));
        } else {
          if (names.indexOf(chn) >= 0) {
            boxEl7.appendChild(build4("Ganti nama", "Ganti nama " + AM.dispName(chn), function() {
              run9();
              AM.renameChan(chn, function() {
                run2(chn, 0);
              });
            }));
            if (AM.g("NAME|" + chn, '') || ["Mic 1", 'Mic 2', "Guest", "Guest 2"].indexOf(chn) >= 0 && !state4[chn]) {
              boxEl7.appendChild(build4("Nama bawaan", "Kembalikan nama bawaan " + chn, function() {
                run9();
                AM.defaultChanName(chn, function() {
                  run2(chn, 0);
                });
              }));
            }
          }
        }
        boxEl7.appendChild(build4("Copy channel", "Copy channel " + chn, function() {
          run9();
          compute19(chn);
        }));
        var temp2 = compute16();
        if (temp2 && temp2.src && temp2.src != chn) {
          boxEl7.appendChild(build4("Paste dari " + temp2.src, "Paste ke " + chn + " dari " + temp2.src, function() {
            run9();
            compute20(chn);
          }));
        }
        var boxEl10 = document.createElement("div");
        boxEl10.textContent = "Warna channel";
        boxEl10.style.cssText = "font-size:12px;color:#909098;margin:2px 0 6px";
        boxEl7.appendChild(boxEl10);
        var boxEl11 = document.createElement("div");
        boxEl11.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px";
        items5.forEach(function(item) {
          var buttonEl7 = document.createElement("button");
          buttonEl7.title = item[1];
          buttonEl7.setAttribute("aria-label", item[1]);
          buttonEl7.style.cssText = "width:36px;height:36px;border-radius:6px;border:2px solid " + (state20[chn] == item[0] ? "#fff" : "#151517") + (";background:") + item[0] + (";cursor:pointer");
          buttonEl7.onclick = function() {
            state20[chn] = item[0];
            AM.ST["COL|" + chn] = item[0];
            if (AM.save) {
              AM.save();
            }
            render6(el);
            [].forEach.call(boxEl11.children, function(el2) {
              el2.style.borderColor = "#151517";
            });
            buttonEl7.style.borderColor = "#fff";
            AM.say("Warna channel " + chn + ': ' + item[1]);
          };
          boxEl11.appendChild(buttonEl7);
        });
        boxEl7.appendChild(boxEl11);
        boxEl7.appendChild(build4("Tanpa warna", "Hapus warna channel", function() {
          delete state20[chn];
          AM.ST["COL|" + chn] = '';
          if (AM.save) {
            AM.save();
          }
          render6(el);
          [].forEach.call(boxEl11.children, function(el2) {
            el2.style.borderColor = "#151517";
          });
          AM.say("Warna channel " + chn + (" dihapus"));
        }));
        boxEl7.appendChild(build4("Tutup", "Tutup menu channel", run9));
        boxEl6.appendChild(boxEl7);
        boxEl6.addEventListener("click", function(ev) {
          if (ev.target === boxEl6) {
            run9();
          }
        });
        boxEl6.addEventListener("keydown", function(ev) {
          if (ev.key == "Escape") {
            ev.stopPropagation();
            run9();
          }
        });
        document.body.appendChild(boxEl6);
        var buttonEl = boxEl7.querySelector("button");
        if (buttonEl) {
          buttonEl.focus();
        }
      }
      compute25(items6);
      [].forEach.call(boxEl.querySelectorAll('.c'), function(value6) {
        render6(value6);
      });
      [].forEach.call(boxEl.querySelectorAll('.c'), function(el) {
        var boldEl = el.querySelector(".nm b");
        if (!boldEl || !el.dataset.chn) {
          return;
        }
        var chn = el.dataset.chn, flag4 = chn != "Master";
        boldEl.tabIndex = 0;
        boldEl.setAttribute("role", "button");
        boldEl.setAttribute("aria-label", "Channel " + AM.dispName(chn).replace(/^Channel /, '') + (": tahan untuk memindah, lepas = menu (Enter, atau Alt + panah)"));
        boldEl.title = "Tahan nama: angkat channel, geser kiri / kanan; lepas tanpa geser = menu (Copy, warna)";
        boldEl.style.cursor = "pointer";
        boldEl.style.touchAction = "pan-x";
        boldEl.parentNode.style.touchAction = "pan-x";
        var value6 = 0, flag5 = false, flag6 = false, flag7 = false, value7 = 0, value8 = 0, value9 = 0, value10 = 0, value11 = 0, flag8 = false, flag9 = false;
        function render7(outline) {
          flag6 = outline;
          el.style.outline = outline ? "2px solid #e0c040" : '';
          el.style.zIndex = outline ? '5' : '';
          el.style.opacity = outline ? ".93" : '';
          el.style.transform = outline ? "translateY(-4px)" : '';
          if (!outline && value11) {
            clearInterval(value11);
            value11 = 0;
          }
        }
        function compute27(value12, value13) {
          var target = document.elementFromPoint(value12, value13);
          target = target && target.closest && target.closest('.c');
          if (!target || target === el || target.parentNode !== grEl || !target.dataset.chn || target.dataset.chn == "Master") {
            return;
          }
          var filtered = toggle5().filter(function(item) {
            return item === el || item.offsetParent !== null;
          }), idx = filtered.indexOf(el), pos = filtered.indexOf(target), key;
          if (idx < 0 || pos < 0) {
            return;
          }
          if (idx < pos) {
            for (key = idx + 1; key <= pos; key++) {
              grEl.insertBefore(filtered[key], el);
            }
          } else {
            var nextSibling = el.nextSibling;
            for (key = pos; key < idx; key++) {
              grEl.insertBefore(filtered[key], nextSibling);
            }
          }
        }
        boldEl.addEventListener("pointerdown", function(ev) {
          if (ev.button > 0) {
            return;
          }
          flag8 = true;
          flag9 = ev.pointerType == "touch";
          flag5 = false;
          flag7 = false;
          value7 = value9 = ev.clientX;
          value8 = value10 = ev.clientY;
          clearTimeout(value6);
          var pointerId = ev.pointerId;
          value6 = setTimeout(function() {
            flag5 = true;
            if (!flag4) {
              buildNAME(el);
              return;
            }
            render7(true);
            try {
              boldEl.setPointerCapture(pointerId);
            } catch (err) {} if (navigator.vibrate) {
              try {
                navigator.vibrate(20);
              } catch (err) {}
            }
            value11 = setInterval(function() {
              if (!flag6) {
                return;
              }
              var rect = grEl.getBoundingClientRect(), rounded = value9 < rect.left + 70 ? -Math.round(6 + 8 * Math.min(1, (rect.left + 70 - value9) / 70)) : value9 > rect.right - 70 ? Math.round(6 + 8 * Math.min(1, (value9 - (rect.right - 70)) / 70)) : 0;
              if (rounded) {
                grEl.scrollLeft += rounded, compute27(value9, value10);
              }
            }, 30);
            AM.say("Channel " + chn + (" diangkat: geser kiri / kanan, lepas tanpa geser = menu"));
          }, value7 < 12 || value7 > window.innerWidth - 12 ? 1000 : 450);
        });
        boldEl.addEventListener("pointermove", function(ev) {
          value9 = ev.clientX;
          value10 = ev.clientY;
          if (!flag6) {
            if (Math.abs(value9 - value7) + Math.abs(value10 - value8) > 10) {
              clearTimeout(value6);
            }
            return;
          }
          if (!flag7 && Math.abs(value9 - value7) + Math.abs(value10 - value8) < 10) {
            return;
          }
          flag7 = true;
          compute27(value9, value10);
        });
        boldEl.addEventListener("pointerup", function() {
          flag8 = false;
          clearTimeout(value6);
          if (flag6) {
            render7(false);
            if (flag7) {
              compute24();
              AM.say("Channel " + chn + (" dipindah"));
            } else {
              buildNAME(el);
            }
          }
        });
        boldEl.addEventListener("pointercancel", function() {
          flag8 = false;
          clearTimeout(value6);
          if (flag6) {
            render7(false);
            if (flag7) {
              compute24();
            }
          }
        });
        boldEl.addEventListener("pointerleave", function() {
          if (!flag6) {
            clearTimeout(value6);
          }
        });
        boldEl.addEventListener("touchmove", function(ev) {
          if (flag6) {
            ev.preventDefault();
          }
        },  {
          passive: false
        });
        boldEl.addEventListener("contextmenu", function(ev) {
          ev.preventDefault();
          if (flag9 && flag8) {
            return;
          }
          clearTimeout(value6);
          if (!flag6 && !flag5) {
            buildNAME(el);
          }
        });
        boldEl.addEventListener("keydown", function(ev) {
          if (ev.key == "Enter" || ev.key == ' ') {
            ev.preventDefault();
            buildNAME(el);
          } else {
            if (ev.altKey && (ev.key == "ArrowLeft" || ev.key == "ArrowRight") && chn != "Master") {
              ev.preventDefault();
              var value12 = ev.key == "ArrowLeft" ? -1 : 1, temp2 = compute26(el, value12);
              AM.say(temp2 ? "Channel " + chn + (" dipindah ke ") + (value12 < 0 ? "kiri" : "kanan") : "Channel " + chn + (" sudah di ujung"));
              try {
                boldEl.focus();
              } catch (err) {}
            }
          }
        });
      });
    }
    ());
    render();
    function compute23(value6, value7) {
      var _g = value6._g;
      if (value7 > -52) {
        _g = 1;
      } else {
        if (value7 < -56) {
          _g = 0;
        }
      }
      return value6._g = _g, _g ? value7 : -100;
    }
    setInterval(function() {
      if (!document.body.contains(gpkfullEl) || window.__gpkHidden || options.app && !options.remote && document.querySelector(".ov.open")) {
        return;
      }
      items4.forEach(function(options3) {
        var get = options3.get();
        options3.m.forEach(function(el, index) {
          var value6 = AM.meterFn ? compute23(el, AM.meterFn(options3.nm, index)) : get <= -60 ? -60 : get - 4 - Math.random() * 8, max4 = Math.max(0, Math.round(AM.d2p(value6) * options3.n)), _lv = el._lv;
          if (_lv === max4) {
            return;
          }
          var _seg = el._seg || (el._seg = el.querySelectorAll('i')), value7 = _lv === undefined ? 0 : Math.min(_lv, max4), len = _lv === undefined ? _seg.length : Math.min(_seg.length, Math.max(_lv, max4));
          for (var count = value7; count < len; count++) {
            _seg[count].style.background = count < max4 ? count >= options3.n * 0.83 ? "#e04040" : count >= options3.n * 0.69 ? "#e0c040" : "#40c040" : "transparent";
          }
          el._lv = max4;
        });
      });
    }, 140);
    if (options.app && !options.remote) {
      var boxEl4 = document.createElement("div");
      boxEl4.className = "tbar";
      boxEl4.setAttribute("role", "toolbar");
      boxEl4.setAttribute("aria-label", "Mixer");
      boxEl4.style.cssText = "display:flex;justify-content:flex-end;gap:6px;padding:0 6px 6px";
      if (isApp) {
        boxEl.querySelector(".v2rail").appendChild(boxEl4);
      } else {
        boxEl.insertBefore(boxEl4, boxEl.querySelector(".gr"));
      }
      AM.mhChange = function() {
        try {
          if (window.AndroidEngine && AndroidEngine.setUndoState) {
            AndroidEngine.setUndoState(!!AM.mhCan(false), !!AM.mhCan(true));
          }
        } catch (err) {}
      };
      AM.mhChange();
      var buttonEl2 = document.createElement("button");
      buttonEl2.textContent = "Audio";
      buttonEl2.title = "Pengaturan dan status audio";
      buttonEl2.style.cssText = "height:28px;padding:0 9px;white-space:nowrap;background:#4a4a50;color:#fff;border:1px solid #151517;border-radius:4px;font-size:11px;cursor:pointer";
      buttonEl2.onclick = function() {
        boxEl3.querySelector(".ot").textContent = "Audio";
        boxEl3.querySelector(".os").textContent = "Pengaturan dan status";
        boxEl3.querySelector(".oby").style.display = "none";
        obodyEl.innerHTML = '';
        if (AM.mountAudio) {
          AM.mountAudio(obodyEl);
        }
        boxEl3.classList.add("open");
      };
      boxEl4.appendChild(buttonEl2);
      var buttonEl3 = document.createElement("button");
      buttonEl3.textContent = "Media";
      buttonEl3.title = "Media: putar file audio dari HP";
      buttonEl3.setAttribute("aria-label", "Player");
      buttonEl3.style.cssText = buttonEl2.style.cssText;
      buttonEl3.onclick = function() {
        toggle4();
      };
      if (window.AndroidEngine && typeof AndroidEngine.appCapture == "function") {
        var buttonEl4 = document.createElement("button");
        buttonEl4.textContent = "App Capture";
        buttonEl4.title = "App Capture: mixer penuh, suara app lain masuk mixer";
        buttonEl4.setAttribute("aria-label", "App Capture");
        buttonEl4.setAttribute("aria-pressed", AM.capture ? "true" : "false");
        buttonEl4.style.cssText = buttonEl2.style.cssText;
        if (AM.capture) {
          buttonEl4.style.background = "#70a0e0";
          buttonEl4.style.color = "#101014";
        }
        buttonEl4.onclick = function() {
          AndroidEngine.appCapture(!AM.capture);
        };
        if (value) {
          boxEl4.appendChild(buttonEl4);
        } else {
          buttonEl3 = buttonEl4;
        }
      }
      if (AM.capture && !AM.capTipShut) {
        var boxEl5 = document.createElement("div"), labelEl = document.createElement("span"), buttonEl5 = document.createElement("button");
        boxEl5.setAttribute("role", "note");
        boxEl5.style.cssText = "flex:none;display:flex;align-items:center;gap:8px;margin:0 6px 6px;padding:4px 8px;border-radius:4px;background:#4a4220;color:#f0e0a0;font-size:10px;line-height:1.35";
        labelEl.style.flex = '1';
        labelEl.textContent = "Kecilkan volume media HP supaya suara app tidak dobel.";
        buttonEl5.type = "button";
        buttonEl5.textContent = '\u2715';
        buttonEl5.title = "Tutup petunjuk";
        buttonEl5.setAttribute("aria-label", "Tutup petunjuk");
        buttonEl5.style.cssText = "background:none;border:0;color:#fff;font-size:14px;padding:4px 6px;cursor:pointer";
        buttonEl5.onclick = function() {
          AM.capTipShut = true;
          boxEl5.remove();
        };
        boxEl5.appendChild(labelEl);
        boxEl5.appendChild(buttonEl5);
        if (!isApp) {
          boxEl4.parentNode.insertBefore(boxEl5, boxEl4.nextSibling);
          var trEl = boxEl4.getBoundingClientRect();
          boxEl5.style.position = "fixed";
          boxEl5.style.zIndex = '60';
          boxEl5.style.left = "6px";
          boxEl5.style.right = "6px";
          boxEl5.style.margin = '0';
          boxEl5.style.top = Math.round(trEl.bottom + 2) + 'px';
          setTimeout(function() {
            try {
              boxEl5.remove();
            } catch (err) {}
          }, 5000);
          if (AM.applyLang) {
            AM.applyLang(boxEl5);
          }
        }
      }
      boxEl4.insertBefore(buttonEl3, buttonEl2);
      setTimeout(function() {
        var byId = function(text3) {
          return boxEl4.querySelector("button[data-k=\"" + text3 + '\x22]');
        };
        if (options.app && AM.mountSettingsTabs) {
          buttonEl2.style.display = "none";
          if (byId("Rekam") && !byId("Rekam").dataset.rec) {
            byId("Rekam").style.display = "none";
          }
        }
        if (isApp2) {
          [byId('Scene'), byId("Setelan"), buttonEl2, byId("Rekam"), buttonEl3].forEach(function(item) {
            if (item) {
              boxEl4.appendChild(item);
            }
          });
          var _fb = !value && options.app && AM.mountSettingsTabs && boxEl._fb;
          if (_fb) {
            [byId("Scene"), byId("Rekam"), buttonEl3].forEach(function(item) {
              if (item) {
                item.style.flex = '1';
                item.style.minWidth = '0';
                item.style.height = "28px";
                item.style.padding = '0';
                item.style.overflow = "hidden";
                _fb.appendChild(item);
              }
            });
            if (byId("Setelan")) {
              byId("Setelan").style.display = "none";
            }
            [].forEach.call(_fb.children, function(el) {
              el.style.height = '28px';
            });
            boxEl4.style.setProperty("display", "none", "important");
            if (window.__gpkFit) {
              window.__gpkFit();
            }
          }
          return;
        }
        var buttonEls = boxEl4.querySelectorAll("button");
        if (buttonEls.length >= 5) {
          boxEl4.insertBefore(buttonEl3, buttonEls[buttonEls.length - 2]);
        }
      }, 0);
      AM.openPanel = function(value6, value7, callback) {
        boxEl3.dataset.p = value6;
        boxEl3.querySelector('.ot').textContent = value6;
        boxEl3.querySelector(".os").textContent = value7;
        boxEl3.querySelector(".oby").style.display = "none";
        obodyEl.innerHTML = '';
        callback(obodyEl);
        boxEl3.classList.add("open");
        if (AM.applyLang) {
          AM.applyLang(boxEl3);
        }
      };
      [['Scene', 78, "Simpan dan muat semua setelan mixer", function() {
        return AM.mountScenes;
      }
      ], ["Setelan", 146, "Bahasa dan filter iklan", function() {
        return AM.mountSettings;
      }
      ], ["Rekam", 0, "Rekam ke file WAV, pilih sumbernya", function() {
        return AM.mountRecorder;
      }
      ], ["SG Link", 0, "Main bareng lewat internet: room, teman, undangan", function() {
        return AM.SG_ROOMS !== false ? AM.mountSgLink : null;
      }
      ], ["Akun", 0, "Akun GP Audio, lisensi dan bantuan", function() {
        return AM.mountAccount;
      }
      ]].forEach(function(item) {
        var temp2 = item[3]();
        if (!temp2) {
          return;
        }
        var buttonEl7 = document.createElement("button");
        buttonEl7.textContent = item[0];
        buttonEl7.title = item[2];
        buttonEl7.dataset.k = item[0];
        if (isApp2 && (item[0] == "SG Link" || item[0] == "Akun")) {
          buttonEl7.setAttribute("data-dock", '1');
        }
        buttonEl7.setAttribute("aria-label", item[0] + ': ' + item[2]);
        buttonEl7.style.cssText = "height:28px;padding:0 9px;white-space:nowrap;background:#4a4a50;color:#fff;border:1px solid #151517;border-radius:4px;font-size:11px;cursor:pointer";
        if (item[0] === "Setelan") {
          buttonEl7.className = "tb-l";
        }
        buttonEl7.onclick = function() {
          if (item[0] === "Rekam" && AM.openRecTab) {
            AM.openRecTab();
            return;
          }
          AM.openPanel(item[0], item[2], temp2);
        };
        boxEl4.insertBefore(buttonEl7, buttonEl2);
      });
      var toggle4 = function() {
        boxEl3.dataset.p = 'Media';
        boxEl3.querySelector(".ot").textContent = "Media";
        boxEl3.querySelector(".os").textContent = "Audio internal · EQ, Wider, Ducking";
        boxEl3.querySelector(".oby").style.display = "none";
        obodyEl.innerHTML = '';
        if (AM.mountPlayer) {
          AM.mountPlayer(obodyEl);
        }
        boxEl3.classList.add("open");
      };
      AM.openPlayer = toggle4;
      AM.openMeter = function(value6) {
        boxEl3.dataset.p = "Meter Suite";
        boxEl3.querySelector('.ot').textContent = "Meter Suite";
        boxEl3.querySelector(".os").textContent = "Alat ukur · tidak mengubah suara";
        boxEl3.querySelector(".oby").style.display = "none";
        obodyEl.innerHTML = '';
        if (AM.mountMeter) {
          AM.mountMeter(obodyEl, value6);
        }
        boxEl3.classList.add("open");
      };
      if (isApp) {
        var buttonEl6 = document.createElement("button");
        buttonEl6.textContent = "Tutup";
        buttonEl6.title = "Tutup mixer";
        buttonEl6.setAttribute("aria-label", "Tutup mixer");
        buttonEl6.style.cssText = "height:28px;margin-top:auto;background:#2a2a2e;color:#fff;border:1px solid #151517;border-radius:4px;cursor:pointer";
        buttonEl6.onclick = function() {
          grabEl.onclick();
        };
        boxEl.querySelector(".v2rail").appendChild(buttonEl6);
      }
      boxEl.classList.add("open");
      boxEl.style.cssText += ";transition:none;border-radius:0;box-shadow:none";
    }
    if (options.remote) {
      boxEl.classList.add("open");
      boxEl.style.cssText += ";transition:none;border-radius:0;box-shadow:none";
    }
    var names9 = ["Mic 1", "Mic 2", "Browser", "Player", "Master", "Echo", "Reverb", "Harm", "Chorus", "Guest", "Pad", "SG Link", "Phaser", "Flanger", "Guest 2"];
    AM.roomStrip = function() {
      if (AM._show) {
        AM._show();
      } else {
        [].forEach.call(document.querySelectorAll("[data-rs]"), function(el) {
          el.style.display = AM._inRoom ? '' : 'none';
        });
      }
    };
    AM.syncMutes = function(items5) {
      var flag4 = false;
      names9.forEach(function(key, idx) {
        var value6 = items5[idx] ? 1 : 0;
        if ((AM.ST["MUTE|" + key] ? 1 : 0) !== value6) {
          AM.ST["MUTE|" + key] = value6;
          flag4 = true;
        }
        if (state18[key]) {
          state18[key]();
        }
      });
      if (flag4 && AM.save) {
        AM.save();
      }
    };
    AM.keepRedraw = function() {
      run2();
    };
    AM.setCapture = function(value6) {
      if (value6) {
        AM.capTipShut = false;
      }
      if (AM.capture === !!value6) {
        return;
      }
      AM.capture = !!value6;
      run2();
      AM.say(value6 ? "App Capture nyala" : "App Capture mati");
    };
    AM.slotSync();
    if (!AM._mhInit) {
      AM._mhInit = 1;
      if (AM.mhClear) {
        AM.mhClear();
      }
    }
    return {
      open: toggle3,
      setBrowser: saveFADER,
      setFader: function(text3, value6) {
        if (text3 == "Browser") {
          saveFADER(value6);
          return;
        }
        AM.p("FADER|" + text3, AM.q(value6));
        if (AM.__fd && AM.__fd[text3]) {
          AM.__fd[text3]();
        }
      }
    };
  };
}
());
