/* player.js - panel pemutar file audio lokal (daftar lagu, play, seek, ulang, acak, fade).
   Perintah dikirim lewat AndroidEngine.playerCmd, status dibaca dari playerState. */
(function() {
  var AM = window.AM, AndroidEngine = window.AndroidEngine;
  function formatTime(value) {
    value = Math.max(0, Math.round(value / 1000));
    return Math.floor(value / 60) + ':' + ('0' + value % 60).slice(-2);
  }
  function escapeHtml(text) {
    return String(text).replace(/[&<>"]/g, function(idx) {
      return {
        '&': '&amp;',
        '<': "&lt;",
        '>': "&gt;",
        '\x22': "&quot;"
      }[idx];
    });
  }
  AM.mountPlayer = function(el) {
    el.innerHTML = "<div class=\"body pl7\" style=\"padding:10px;overflow:auto\"><style>.pl7 .art{height:120px;background:#1a1a1e;border:1px solid #151517;border-radius:6px;margin-bottom:8px;position:relative;overflow:hidden}.pl7 .wf{position:absolute;inset:0;display:flex;align-items:center;gap:2px;padding:0 10px}.pl7 .wf i{flex:1;background:#40c040;opacity:.8;border-radius:1px;min-height:2px}.pl7 .tt{font-size:15px;font-weight:500;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl7 .ts{font-size:11px;color:#909098;margin-bottom:6px}.pl7 .seek{height:34px;display:flex;align-items:center;gap:8px;font-size:10px;color:#909098;touch-action:none}.pl7 .seek .b{flex:1;height:6px;background:#101014;border-radius:3px;position:relative;outline:none}.pl7 .seek .b:focus{box-shadow:0 0 0 2px #70a0e0}.pl7 .seek .b i{position:absolute;left:0;top:0;bottom:0;background:#70a0e0;border-radius:3px}.pl7 .seek .b u{position:absolute;top:-6px;width:18px;height:18px;border-radius:50%;background:#e8e8f0;margin-left:-9px;border:2px solid #151517}.pl7 .tr2{display:flex;justify-content:center;align-items:center;gap:14px;margin:4px 0 8px}.pl7 .tr2 button{width:44px;height:44px;border-radius:50%;background:#4a4a50;border:1px solid #151517;color:#fff;font-size:16px;cursor:pointer}.pl7 .tr2 .pp{width:56px;height:56px;border-color:#70a0e0;font-size:20px}.pl7 .tg{display:flex;gap:6px;justify-content:center;margin-bottom:8px}.pl7 .tg .btn{height:30px;font-size:11px;background:#2d2d31;color:#909098}.pl7 .tg .btn.on{color:#fff;background:#4a4a50;border-color:#70a0e0}.pl7 .grp{margin:6px 0 4px;font-size:10px;letter-spacing:.1em;color:#909098}.pl7 .row{display:flex;align-items:center;gap:8px;min-height:40px;padding:4px 8px;border-radius:6px;cursor:pointer}.pl7 .row.sel{background:#4a4a50}.pl7 .row b{color:#fff;font-weight:500;font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl7 .row small{color:#909098;font-size:10px}.pl7 .ly{background:#101014;border:1px solid #5a5a62;border-radius:6px;margin:0 0 6px;padding:8px;text-align:center;line-height:1.4}.pl7 .ly p{margin:3px 0;color:#7a7a84;font-size:14px;min-height:1.4em}.pl7 .ly p.now{color:#ffe27a;font-size:18px;font-weight:600}.pl7 .lyb{display:flex;gap:6px;margin-bottom:8px}.pl7 .lyb .btn{flex:1;height:32px;font-size:11px}.pl7.big .md>:not(.lyw):not(.tp):not(.lcd):not(style){display:none!important}.pl7.big .md .lcd .seek,.pl7.big .md .lcd #pts{display:none}.pl7.big .ly p{font-size:17px;margin:12px 0}.pl7.big .ly p.now{font-size:24px}.pl7 .row .x{width:30px;height:30px;border:0;background:transparent;color:#909098;font-size:15px;cursor:pointer}.pl7 .empty{color:#909098;font-size:12px;text-align:center;padding:14px 0}</style><div class=\"art\" aria-hidden=\"true\"><div class=\"wf\" id=\"pwf\"></div></div><div class=\"tt\" id=\"ptt\" data-noi18n>Belum ada lagu</div><div class=\"ts\" id=\"pts\">Tambah file audio dari HP</div><div class=\"seek\"><span id=\"ppo\">0:00</span><div class=\"b\" id=\"psk\" role=\"slider\" tabindex=\"0\" aria-label=\"Posisi lagu\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\" title=\"Geser untuk pindah posisi (panah kiri / kanan = 5 detik)\"><i id=\"pbi\"></i><u id=\"pbu\"></u></div><span id=\"pdu\">0:00</span></div><div class=\"tr2\"><button id=\"ppv\" aria-label=\"Sebelumnya\" title=\"Sebelumnya (tekan saat lagu sudah berjalan = ke awal lagu)\">&#9198;</button><button class=\"pp\" id=\"ppp\" aria-label=\"Putar\" title=\"Putar / jeda\">&#9654;</button><button id=\"pnx\" aria-label=\"Berikutnya\" title=\"Lagu berikutnya\">&#9197;</button></div><div class=\"lyw\"><div class=\"ly\" id=\"ply\" role=\"group\" aria-label=\"Lirik\" data-noi18n style=\"display:none\"></div><div class=\"lyb\"><button class=\"btn\" id=\"lpick\" title=\"Pilih file lirik .lrc untuk lagu ini\">Pilih lirik (.lrc)</button><button class=\"btn\" id=\"lbig\" title=\"Layar lirik besar\" style=\"display:none\">Perbesar</button><button class=\"btn\" id=\"lm\" title=\"Lirik muncul 0,5 detik lebih awal\" style=\"display:none\">Lirik &minus;0,5 s</button><button class=\"btn\" id=\"lp\" title=\"Lirik muncul 0,5 detik lebih lambat\" style=\"display:none\">Lirik +0,5 s</button></div></div><div class=\"tg\"><button class=\"btn\" id=\"o_repeat\" aria-pressed=\"false\" title=\"Setelah lagu terakhir kembali ke lagu pertama\">Ulang daftar</button><button class=\"btn\" id=\"o_shuffle\" aria-pressed=\"false\" title=\"Urutan acak\">Acak</button><button class=\"btn\" id=\"o_fade\" aria-pressed=\"false\" title=\"Lagu masuk dan keluar pelan (2 detik)\">Fade 2 dtk</button></div><div class=\"grp\">DAFTAR PUTAR</div><div class=\"list\" id=\"pls\" role=\"list\"></div><button class=\"btn pri\" style=\"width:100%;margin-top:8px;height:36px\" id=\"pad\" title=\"Pilih satu atau beberapa file audio dari HP\">+ Tambah file</button><button class=\"btn\" style=\"width:100%;margin-top:6px;height:36px\" id=\"pfd\" title=\"Pilih satu folder: semua lagu di dalamnya masuk ke daftar\" aria-label=\"Tambah folder lagu\">+ Tambah folder</button><p class=\"tip\" style=\"text-align:center;font-size:10px;color:#909098;margin-top:8px\">Volume diatur di mixer (fader Media). Tempo Media ikut dideteksi untuk Echo.</p></div>";
    var byId = function(text2) {
      return el.querySelector('#' + text2);
    }, state = {
      list: [],
      cur: -1,
      playing: false,
      pos: 0,
      dur: 0
    }, items = [], index = 60, text = '';
    function playerCmd(value3, value4) {
      if (AndroidEngine && AndroidEngine.playerCmd) {
        AndroidEngine.playerCmd(value3, value4 || 0);
      }
      setTimeout(tick, 60);
    }
    byId("ppp").onclick = function() {
      playerCmd("toggle");
    };
    byId('pnx').onclick = function() {
      playerCmd("next");
    };
    byId("ppv").onclick = function() {
      playerCmd("prev");
    };
    byId("pad").onclick = function() {
      playerCmd('add');
    };
    byId("pfd").onclick = function() {
      playerCmd("addfolder");
    };
    ["repeat", "shuffle", "fade"].forEach(function(text2) {
      byId('o_' + text2).onclick = function() {
        playerCmd(text2, state[text2] ? 0 : 1);
        if (AM.say) {
          AM.say(this.textContent + (state[text2] ? " mati" : " nyala"));
        }
      };
    });
    var el2 = byId("psk");
    function run(value3) {
      var rect = el2.getBoundingClientRect();
      playerCmd("seek", Math.max(0, Math.min(1, (value3 - rect.left) / rect.width)));
    }
    el2.parentNode.addEventListener("pointerdown", function(ev) {
      if (ev.target.closest("#psk")) {
        run(ev.clientX);
      }
    });
    el2.addEventListener("keydown", function(ev) {
      if (!state.dur) {
        return;
      }
      var item = {
        ArrowRight: 5000,
        ArrowLeft: -5000,
        ArrowUp: 5000,
        ArrowDown: -5000
      }[ev.key];
      if (ev.key === "Home") {
        item = -state.pos;
      }
      if (ev.key === "End") {
        item = state.dur - state.pos - 1000;
      }
      if (item === undefined) {
        return;
      }
      ev.preventDefault();
      playerCmd("seek", Math.max(0, Math.min(1, (state.pos + item) / state.dur)));
    });
    function build() {
      var json = JSON.stringify([state.list, state.cur, state.playing]);
      if (json === text) {
        return;
      }
      text = json;
      var el3 = byId("pls");
      el3.innerHTML = '';
      if (!state.list.length) {
        el3.innerHTML = "<div class=\"empty\">Daftar kosong. Tekan + Tambah file.</div>";
        return;
      }
      state.list.forEach(function(options, index2) {
        var boxEl = document.createElement("div");
        boxEl.className = "row" + (index2 == state.cur ? " sel" : '');
        boxEl.setAttribute("role", "listitem");
        boxEl.tabIndex = 0;
        boxEl.setAttribute("aria-label", index2 + 1 + '. ' + options.name + (options.dur ? ', ' + formatTime(options.dur) : '') + (index2 == state.cur ? state.playing ? ", sedang diputar" : ", dipilih" : ''));
        boxEl.title = "Ketuk untuk memutar";
        boxEl.innerHTML = "<span style=\"width:16px;color:#909098;font-size:11px\">" + (index2 == state.cur && state.playing ? "&#9654;" : index2 + 1) + ("</span><div style=\"flex:1;min-width:0\"><b data-noi18n>") + escapeHtml(options.name) + ("</b><small>Lokal</small></div><span style=\"color:#909098;font-size:11px\">") + (options.dur ? formatTime(options.dur) : '') + ("</span><button class=\"x\" aria-label=\"Hapus ") + escapeHtml(options.name) + (" dari daftar\" title=\"Hapus dari daftar (file tidak dihapus)\">&#10005;</button>");
        boxEl.onclick = function(ev) {
          if (ev.target.closest('.x')) {
            playerCmd('remove', index2);
            return;
          }
          playerCmd('play', index2);
        };
        boxEl.onkeydown = function(ev) {
          if (ev.key === "Enter" || ev.key === ' ') {
            ev.preventDefault();
            playerCmd("play", index2);
          } else {
            if (ev.key === "Delete") {
              playerCmd("remove", index2);
            }
          }
        };
        el3.appendChild(boxEl);
      });
    }
    var state2 = {}, items2 = [], value = 0, idx = null, value2 = -2, flag = false;
    try {
      state2 = JSON.parse(localStorage.getItem("gpmix_lyr") || '{}');
    } catch (err) {} function compute(value3) {
      return AM.tr ? AM.tr(value3) : value3;
    }
    function compute2(text2) {
      var items3 = [], value3 = 0;
      String(text2).replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function(part) {
        var exec = /^\[offset:\s*([+-]?\d+)/i.exec(part);
        if (exec) {
          value3 = +exec[1];
          return;
        }
        var regex = /\[(\d+):(\d+(?:[.:]\d+)?)\]/g, items4, items5 = [], value4 = 0;
        while (items4 = regex.exec(part)) {
          items5.push((+items4[1] * 60 + parseFloat(items4[2].replace(':', '.'))) * 1000);
          value4 = regex.lastIndex;
        }
        var trimmed = part.slice(value4).replace(/<\d+:[\d.]+>/g, '').trim();
        items5.forEach(function(item) {
          items3.push([item, trimmed]);
        });
      });
      items3.forEach(function(item) {
        item[0] -= value3;
      });
      return items3.sort(function(a, b) {
        return a[0] - b[0];
      });
    }
    function toggle() {
      var el3 = byId("ply"), isLength = items2.length > 0;
      el3.style.display = isLength ? '' : 'none';
      byId("lbig").style.display = isLength ? '' : 'none';
      ['lm', 'lp'].forEach(function(value3) {
        byId(value3).style.display = isLength && flag ? '' : "none";
      });
      byId("lpick").style.display = flag ? "none" : '';
      byId("lbig").textContent = compute(flag ? "Tutup lirik" : "Perbesar");
      el.querySelector('.pl7').classList.toggle("big", flag && isLength);
      value2 = -2;
    }
    function run2(key) {
      idx = key;
      var item = key && state2[key];
      items2 = item ? compute2(item.t) : [];
      value = item ? item.o || 0 : 0;
      if (!items2.length) {
        flag = false;
      }
      toggle();
    }
    function run3() {
      try {
        var keys = Object.keys(state2);
        while (keys.length > 30) {
          delete state2[keys.shift()];
        }
        localStorage.setItem("gpmix_lyr", JSON.stringify(state2));
      } catch (err) {}
    }
    function build2() {
      var item = state.list[state.cur], nameVal = item ? item.name : null;
      if (nameVal !== idx) {
        run2(nameVal);
      }
      if (!items2.length) {
        return;
      }
      var pos = state.pos - value, index2 = -1;
      while (index2 + 1 < items2.length && items2[index2 + 1][0] <= pos) {
        index2++;
      }
      if (index2 === value2) {
        return;
      }
      value2 = index2;
      var value3 = flag ? 2 : 1, el3 = byId('ply');
      el3.innerHTML = '';
      for (var key = index2 - value3; key <= index2 + value3; key++) {
        var pEl = document.createElement('p');
        pEl.textContent = items2[key] ? items2[key][1] : '';
        if (key === index2) {
          pEl.className = "now";
        }
        el3.appendChild(pEl);
      }
    }
    byId("lpick").onclick = function() {
      if (!state.list[state.cur]) {
        if (AM.say) {
          AM.say("Putar sebuah lagu dulu");
        }
        byId("pts").textContent = compute("Putar sebuah lagu dulu");
        return;
      }
      if (AndroidEngine && AndroidEngine.pickLyrics) {
        AndroidEngine.pickLyrics();
      }
    };
    byId("lbig").onclick = function() {
      flag = !flag;
      toggle();
      build2();
    };
    function run4(value3) {
      if (!idx || !state2[idx]) {
        return;
      }
      value += value3;
      state2[idx].o = value;
      run3();
      value2 = -2;
      build2();
      if (AM.say) {
        AM.say("Lirik " + (value > 0 ? '+' : '') + value / 1000 + ' s');
      }
    }
    byId('lm').onclick = function() {
      run4(-500);
    };
    byId('lp').onclick = function() {
      run4(500);
    };
    window.onLyrics = function(value3) {
      var item = state.list[state.cur];
      if (!item) {
        return;
      }
      if (!compute2(value3).length) {
        if (AM.say) {
          AM.say("File ini bukan lirik .lrc");
        }
        byId("pts").textContent = compute("File ini bukan lirik .lrc");
        return;
      }
      delete state2[item.name];
      state2[item.name] = {
        t: value3,
        o: 0
      };
      run3();
      run2(item.name);
      build2();
    };
    function tempo() {
      var item = state.list[state.cur];
      byId("ptt").textContent = item ? item.name : AM.tr ? AM.tr("Belum ada lagu") : "Belum ada lagu";
      var tempo = AndroidEngine && AndroidEngine.tempo ? AndroidEngine.tempo() : 0;
      byId("pts").textContent = item ? (tempo > 0 ? "Tempo terdeteksi: " + Math.round(tempo) + (" BPM · ") : '') + (state.dur ? formatTime(state.dur) : '') : "Tambah file audio dari HP";
      var min = state.dur ? Math.min(1, state.pos / state.dur) : 0;
      byId("pbi").style.width = min * 100 + '%';
      byId("pbu").style.left = min * 100 + '%';
      byId('ppo').textContent = formatTime(state.pos);
      byId("pdu").textContent = formatTime(state.dur);
      el2.setAttribute("aria-valuenow", Math.round(min * 100));
      el2.setAttribute("aria-valuetext", formatTime(state.pos) + " dari " + formatTime(state.dur));
      var el3 = byId("ppp");
      el3.innerHTML = state.playing ? "&#10074;&#10074;" : "&#9654;";
      el3.setAttribute("aria-label", state.playing ? "Jeda" : "Putar");
      ["repeat", "shuffle", "fade"].forEach(function(text2) {
        var onEl = byId('o_' + text2);
        onEl.classList.toggle('on', !!state[text2]);
        onEl.setAttribute("aria-pressed", state[text2] ? 'true' : "false");
      });
      build();
      build2();
    }
    function meters() {
      var parts = AndroidEngine && AndroidEngine.meters ? AndroidEngine.meters().split(',') : null, max = parts ? Math.max(+parts[6], +parts[7]) : -60;
      items.push(state.playing ? max : -60);
      if (items.length > index) {
        items.shift();
      }
      if (flag) {
        return;
      }
      var el3 = byId("pwf");
      if (el3.children.length !== index) {
        var text2 = '';
        for (var i = 0; i < index; i++) {
          text2 += "<i></i>";
        }
        el3.innerHTML = text2;
      }
      for (var i = 0; i < index; i++) {
        var item = items[i - (index - items.length)], height = item === undefined || item <= -60 ? 2 : Math.max(2, Math.min(100, (item + 60) / 60 * 100));
        el3.children[i].style.height = height + '%';
      }
    }
    function tick() {
      if (!el.querySelector("#ptt") || !document.body.contains(el) || window.__gpkHidden) {
        return;
      }
      try {
        state = JSON.parse(AndroidEngine.playerState());
      } catch (err) {};
      tempo();
    }
    var temp = byId("ptt"), timer = setInterval(function() {
      if (!document.body.contains(temp)) {
        clearInterval(timer);
        return;
      }
      tick();
      meters();
    }, 300);
    tick();
  };
}
());
