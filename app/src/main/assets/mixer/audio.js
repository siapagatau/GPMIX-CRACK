/* audio.js - tab Audio di Setelan.
   Sample rate, ukuran buffer, mode latensi, kalibrasi, pengaturan USB, dan layar diagnostik.
   Membaca AndroidEngine.stats / calStatus / usbSettings. Titik masuk: AM.mountAudio. */
(function() {
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function(idx) {
      return {
        '&': "&amp;",
        '<': "&lt;",
        '>': "&gt;",
        '\x22': '&quot;',
        '\x27': '&#39;'
      }[idx];
    });
  }
  var AM = window.AM, AndroidEngine = window.AndroidEngine;
  AM.mountAudio = function(el) {
    el.innerHTML = "<div class=\"body\" style=\"padding:10px;overflow:auto\"><style>.as .r{background:#333338;border:1px solid #151517;border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:13px}.as .r small{display:block;color:#909098;font-size:11px;margin-top:2px;line-height:1.4}.as .seg{display:flex;background:#101014;border-radius:8px;padding:2px;margin-top:8px}.as .seg span{flex:1;text-align:center;padding:9px 0;border-radius:6px;font-size:12px;cursor:pointer;color:#909098}.as .seg span.on{background:#4a4a50;color:#fff}.as .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.as .g div{background:#2d2d31;border-radius:6px;padding:6px 8px;font-size:10px;color:#909098}.as .g b{display:block;font-size:14px;color:#fff;font-weight:500}.as .sw{width:42px;height:24px;border-radius:12px;background:#101014;border:1px solid #5a5a62;position:relative;cursor:pointer;flex:none}.as .sw i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#909098;transition:all .15s}.as .sw.on{background:#2d4a2d;border-color:#40c040}.as .sw.on i{left:20px;background:#40c040}.as .row2{display:flex;justify-content:space-between;align-items:center;gap:10px}.as .btn{height:36px;padding:0 14px;border-radius:4px;background:#4a4a50;border:1px solid #70a0e0;color:#fff;font-size:12px;cursor:pointer}.as .btn[disabled]{opacity:.5}.as .big{font-size:26px;font-weight:500;color:#fff;font-variant-numeric:tabular-nums}.as .warn{color:#e0c040;font-size:12px}</style><div class=\"as\"><div class=\"r\"><div class=\"row2\"><div>Tes latensi (round trip)<small>Memutar 4 bunyi \"tik\" lewat speaker atau output, lalu mendengarnya lewat mic. Naikkan volume media dan diamlah 2 detik.</small></div><button class=\"btn\" id=\"lt\">Tes</button></div><div id=\"ltr\"></div></div><div class=\"r\" id=\"lbc\" title=\"Dari mana datangnya setiap milidetik latensi (USB langsung)\">Anggaran latensi<small>Rincian bagian app (USB langsung), dibandingkan dengan hasil Tes latensi. Sisanya = konverter interface (ADC + DAC), jarak speaker ke mic, dan bagian yang tidak bisa diubah app.</small><div id=\"lb\" style=\"margin-top:6px\"></div></div><div class=\"r\">Pengaturan USB langsung<small>Nyalakan atau matikan di kartu Interface paling atas.<br>Memakai driver USB sendiri, melewati jalur audio Android yang di HP ini terkunci di 80 ms lebih. Hanya untuk interface USB class compliant. Gagal atau dicabut = otomatis kembali ke Oboe. Android akan meminta izin USB.</small><div class=\"row2\" style=\"margin-top:8px\"><span>Aktifkan</span><div class=\"sw\" id=\"usw\" role=\"switch\" tabindex=\"0\"><i></i></div></div><div class=\"row2\" style=\"margin-top:8px\"><span>Kunci latensi<small style=\"display:block\">Nyala: buffer USB tetap, tidak bertambah walau putus. Mati: buffer boleh membesar saat putus lalu turun lagi.</small></span><div class=\"sw\" id=\"ulk\" role=\"switch\" tabindex=\"0\" aria-label=\"Kunci latensi\" title=\"Kunci latensi: buffer USB tidak pernah bertambah; kelebihan antrean langsung dibuang\"><i></i></div></div><div id=\"uop\" style=\"margin-top:8px;display:none\"><div style=\"font-size:12px\">Output Master<small style=\"display:block\">Master dikirim ke setiap pasangan yang dicentang (boleh beberapa sekaligus). Hanya pasangan yang ada di interface yang tampil.</small></div><div class=\"seg\" id=\"uopb\" role=\"group\" aria-label=\"Output Master\"></div></div><div id=\"ugp\" style=\"margin-top:8px;display:none\"><div style=\"font-size:12px\">Output Channel 3<small style=\"display:block\">Channel 3 hanya dikirim ke pasangan yang dicentang. Jangan centang pasangan yang menuju perangkat Channel 3, supaya Channel 3 tidak mendengar suaranya sendiri. Berlaku setelah audio mulai ulang.</small></div><div class=\"seg\" id=\"ugpb\" role=\"group\" aria-label=\"Output Channel 3\"></div><div id=\"umm\" style=\"margin-top:10px\"><div style=\"font-size:12px\">Mix-minus tamu<small style=\"display:block\">Satu pasang berisi Master + Channel 3 (untuk streaming), satu pasang berisi Master tanpa Channel 3 (untuk headphone tamu). Pilih keduanya lalu tekan Terapkan: Output Master dan Output Channel 3 diatur sekaligus. Berlaku setelah audio mulai ulang.</small></div><div style=\"font-size:11px;margin-top:6px\">Streaming (Master + Channel 3)</div><div class=\"seg\" id=\"ummS\" role=\"radiogroup\" aria-label=\"Pasangan streaming\"></div><div style=\"font-size:11px;margin-top:6px\">Tamu (Master tanpa Channel 3)</div><div class=\"seg\" id=\"ummG\" role=\"radiogroup\" aria-label=\"Pasangan tamu\"></div><div class=\"row2\" style=\"margin-top:6px;gap:8px\"><button class=\"btn\" id=\"ummOk\" title=\"Atur Output Master dan Output Channel 3 untuk mix-minus\">Terapkan</button><button class=\"btn q\" id=\"ummOff\" title=\"Channel 3 ikut Master lagi\">Kembali ke Master</button></div><small id=\"ummT\" role=\"status\" style=\"display:block;margin-top:4px\"></small></div></div><div class=\"row2\" id=\"umr\" style=\"margin-top:8px;display:none\"><span>Maono: sambungkan USB-C ke colokan HP<small style=\"display:block\">Sama dengan tombol di Maono Routing Center. Interface tidak memberi tahu keadaannya: pilihan ini dikirim lagi tiap USB langsung mulai.</small></span><div class=\"sw\" id=\"umo\" role=\"switch\" tabindex=\"0\" aria-label=\"Maono: sambungkan USB-C ke colokan HP\" title=\"Maono: sambungkan colokan USB-C (komputer) ke colokan HP di dalam interface\"><i></i></div></div><div style=\"margin-top:8px;font-size:12px\">Panjang satu transfer (ms)</div><div class=\"seg\" id=\"uu\"><span title=\"0,5 ms: latensi terendah, CPU lebih sibuk (hanya interface high speed)\">0,5</span><span>1</span><span>2</span><span>4</span></div><div class=\"row2\" style=\"margin-top:6px\"><span style=\"font-size:12px\">Naikkan otomatis bila putus</span><div class=\"sw\" id=\"uau\" role=\"switch\" tabindex=\"0\" aria-label=\"Naikkan transfer otomatis bila audio putus\" title=\"Bila output USB putus 3x dalam 1 menit, transfer dinaikkan ke pilihan berikutnya (2 lalu 4 ms). Memilih ukuran sendiri mematikan ini.\"><i></i></div></div><small id=\"uan\"></small><div style=\"margin-top:8px;font-size:12px\">Jumlah transfer di antrean (buffer, makin kecil makin cepat tapi mudah putus)</div><div class=\"seg\" id=\"ub\"><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span></div><small id=\"usb\"></small></div><div class=\"r\">Prioritas CPU<small>Menjaga proses audio tetap cepat supaya tidak telat. Performance Hint dipakai bila ada; kalau HP menolaknya, inti dikunci dan dijaga tetap aktif (kecuali Mati). Ngebut: semuanya sekaligus (paling stabil, paling boros baterai).</small><div class=\"seg\" id=\"cp\"><span>Otomatis</span><span>Kunci inti besar</span><span>Mati</span><span>Ngebut</span></div><small id=\"cps\"></small></div><div class=\"r\">Mode buffer<small>Stabil: paling aman, latensi tinggi. Seimbang: rendah. Cepat: rendah, eksklusif. Tercepat: terendah; buffer membesar sendiri jika putus dan mengecil lagi saat stabil.</small><div class=\"seg\" id=\"bm\"><span>Stabil</span><span>Seimbang</span><span>Cepat</span><span>Tercepat</span></div></div><div class=\"r\">Ukuran buffer manual<small>Lebih kecil = latensi lebih rendah, tetapi lebih mudah putus. Jalur Android membulatkan ke kelipatan terkecil HP; USB langsung memakai ukuran yang dipilih. Pilihan tersimpan per jalur.</small><div style=\"margin-top:8px;font-size:12px\">Buffer (sample)</div><div class=\"seg\" id=\"obs\" role=\"radiogroup\" aria-label=\"Buffer (sample)\"><span>Auto</span><span>64</span><span>128</span><span>256</span><span>512</span><span>1024</span></div><small id=\"obv\" aria-live=\"polite\"></small><div style=\"margin-top:8px;font-size:12px\">Antrean mic (burst)</div><div class=\"seg\" id=\"mq\"><span>Auto</span><span>&frac14;</span><span>&frac12;</span><span>1</span><span>2</span><span>4</span></div><div class=\"row2\" style=\"margin-top:10px\"><span>Boleh membesar sendiri saat putus</span><div class=\"sw\" id=\"adp\" role=\"switch\" tabindex=\"0\"><i></i></div></div><small id=\"bnote\"></small></div><div class=\"r\">Preset mic<small>Tiap HP memberi latensi terendah pada preset yang berbeda. Kalibrasi memilihnya otomatis.</small><div class=\"seg\" id=\"pm\"><span>Unprocessed</span><span>Voice</span><span>Generic</span><span>Camcorder</span></div></div><div class=\"r\">Jalur output<small>Game kadang memakai jalur yang lebih cepat daripada Media.</small><div class=\"seg\" id=\"um\"><span>Media</span><span>Game</span></div></div><div class=\"r\"><div class=\"row2\"><div>Kalibrasi otomatis<small>Menguji 8 kombinasi (sekitar 30 detik): bunyi tik terdengar berkali-kali. Naikkan volume media dan diam. Hasil disimpan per jalur (mic HP, USB, headphone kabel).</small></div><button class=\"btn\" id=\"cal\">Mulai</button></div><div id=\"calr\"></div></div><div class=\"r\">Fade bypass plugin<small>Lama fade saat plug-in dinyalakan atau dimatikan: suara turun ke sunyi, plug-in berpindah, lalu naik. Makin panjang makin halus, tidak ada bunyi klik.</small><div class=\"seg\" id=\"fdm\" role=\"radiogroup\" aria-label=\"Fade bypass plugin\"><span role=\"radio\" tabindex=\"0\">10 ms</span><span role=\"radio\" tabindex=\"0\">20 ms</span><span role=\"radio\" tabindex=\"0\">50 ms</span><span role=\"radio\" tabindex=\"0\">100 ms</span></div></div><div class=\"r\"><div class=\"row2\"><div>Live mode<small>Latency plug-in sekecil mungkin: Denoise tanpa latency, Pitch Corrector Ultra Low. Dimatikan: pilihan latency kamu kembali.</small></div><div class=\"sw\" id=\"lv2\" role=\"switch\" tabindex=\"0\" aria-label=\"Live mode\" title=\"Live mode: latency plug-in sekecil mungkin\"><i></i></div></div></div><div class=\"r\"><div class=\"row2\"><div>Mode ringan<small>Mematikan Denoise, Expander, dan De-Esser di Mic 1 dan Mic 2 untuk meringankan CPU</small></div><div class=\"sw\" id=\"lt2\" role=\"switch\" tabindex=\"0\"><i></i></div></div></div><div id=\"wr\"></div><div class=\"r\">Status audio<div class=\"g\" id=\"st\"></div></div></div></div>";
    ['usw', 'lbc'].forEach(function(id) {
      var node = el.querySelector('#' + id);
      var row = node && node.closest('.r');
      if (row) {
        row.style.display = 'none';
      }
    });
    var onEl, adevEl, arateEl, alatEl, adropEl, value = 128, el2, el3, value2 = 0;
    function toggle(value14) {
      if (!el2) {
        return;
      }
      [].forEach.call(el2.children, function(onEl2) {
        var isR = +onEl2.dataset.r === value2;
        onEl2.classList.toggle('on', isR);
        onEl2.setAttribute("aria-checked", isR ? "true" : "false");
        onEl2.tabIndex = isR ? 0 : -1;
      });
      var text2 = value14 ? value14 % 1000 ? (value14 / 1000).toFixed(1) : value14 / 1000 : '-', text3 = value2 === 0 ? "Otomatis: ikut bawaan HP atau interface" : value14 && value14 !== value2 ? "Tidak didukung di sini, dipakai: " + text2 + " kHz" : "Dipakai sekarang: " + text2 + " kHz";
      if (el3.textContent !== text3) {
        el3.textContent = text3;
      }
    }
    (function() {
      var bodyEl = el.querySelector(".body"), compute2 = function(value14) {
        return bodyEl.querySelector(value14);
      }, build2 = function(value14, value15, value16) {
        var el15 = document.createElement(value14);
        if (value16) {
          el15.className = value16;
        }
        if (value15) {
          el15.innerHTML = value15;
        }
        return el15;
      }, temp = build2("style", ".as2 .lab{font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#909098;margin-bottom:8px}.as2 #obs{margin-top:0;gap:4px;background:none;padding:0}.as2 #obs span{background:#2a2a2e;border:1px solid #151517;color:#d8d8dc;font-size:14px;padding:13px 0}.as2 #obs span.on{background:#70a0e0;border-color:#70a0e0;color:#101014;font-weight:700}.as2 #obv{text-align:center;color:#fff;font-size:12px;margin-top:10px}.as2 .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;text-align:center}.as2 .g3 div{background:#2a2a2e;border-radius:6px;padding:8px 2px}.as2 .g3 b{display:block;color:#fff;font-size:15px}.as2 .g3 span{font-size:10px;color:#909098}.as2adv{width:100%;display:flex;justify-content:space-between;align-items:center;background:#333338;border:1px solid #151517;border-radius:8px;padding:0 12px;height:44px;color:#d8d8dc;font-size:13px;cursor:pointer;margin-bottom:8px}"), el4 = compute2("#usw"), closest = el4.closest(".row2"), el5 = compute2("#obs"), el6 = compute2("#obv"), rEl = el5.closest('.r'), el7 = compute2("#wr"), el8 = build2("div", "<div class=\"lab\">Interface</div><div class=\"row2\"><div><span style=\"font-size:14px;color:#fff\">USB langsung</span><small id=\"adev\" aria-live=\"polite\"></small></div></div>", "r as2");
      el8.querySelector(".row2").appendChild(el4);
      el4.setAttribute("aria-label", "USB langsung");
      el4.title = "USB langsung: driver USB sendiri";
      closest.parentNode.removeChild(closest);
      var el9 = build2("div", "<div class=\"lab\">Buffer (sample)</div>", 'r as2'), previousElementSibling = el5.previousElementSibling;
      if (previousElementSibling) {
        previousElementSibling.parentNode.removeChild(previousElementSibling);
      }
      el9.appendChild(el5);
      el9.appendChild(el6);
      el5.firstElementChild.style.display = 'none';
      var temp2 = build2("style", ".as2 #srs{display:flex;gap:4px;margin-top:0;background:none;padding:0}.as2 #srs span{flex:1;text-align:center;background:#2a2a2e;border:1px solid #151517;border-radius:6px;color:#d8d8dc;font-size:14px;padding:13px 0;cursor:pointer}.as2 #srs span.on{background:#70a0e0;border-color:#70a0e0;color:#101014;font-weight:700}.as2 #srv{text-align:center;color:#fff;font-size:12px;margin-top:10px}"), el10 = build2('div', "<div class=\"lab\">Sample rate (kHz)</div><div id=\"srs\" role=\"radiogroup\" aria-label=\"Sample rate\"><span role=\"radio\" tabindex=\"0\" data-r=\"0\" title=\"Otomatis: rate bawaan HP atau interface, latensi terendah\">Otomatis</span><span role=\"radio\" tabindex=\"0\" data-r=\"44100\" title=\"44,1 kHz\">44.1</span><span role=\"radio\" tabindex=\"0\" data-r=\"48000\" title=\"48 kHz\">48</span><span role=\"radio\" tabindex=\"0\" data-r=\"88200\" title=\"88,2 kHz\">88.2</span><span role=\"radio\" tabindex=\"0\" data-r=\"96000\" title=\"96 kHz\">96</span></div><div id=\"srv\" aria-live=\"polite\" role=\"status\"></div>", "r as2");
      el2 = el10.querySelector("#srs");
      el3 = el10.querySelector("#srv");
      try {
        value2 = JSON.parse(AndroidEngine.sampleRateInfo()).sel | 0;
      } catch (err) {}[].forEach.call(el2.children, function(el15) {
        var setSampleRate = function() {
          var r = +el15.dataset.r;
          if (!AndroidEngine || !AndroidEngine.setSampleRate || r === value2) {
            return;
          }
          AndroidEngine.setSampleRate(r);
          value2 = r;
          toggle(0);
          AM.say(r ? "Sample rate " + r / 1000 + (" kHz, audio dimulai ulang") : "Sample rate otomatis, audio dimulai ulang");
        };
        el15.onclick = setSampleRate;
        el15.onkeydown = function(ev) {
          if (ev.key == ' ' || ev.key == "Enter") {
            ev.preventDefault();
            setSampleRate();
          }
        };
      });
      toggle(0);
      var el11 = build2("div", "<div class=\"g3\"><div><b id=\"arate\">-</b><span>Sample rate</span></div><div><b id=\"alat\">-</b><span>Latensi</span></div><div><b id=\"adrop\">-</b><span>Jumlah putus</span></div></div>", "r as2"), el12 = build2("button", "<span>Lanjutan</span><span class=\"ar\" aria-hidden=\"true\">&#9656;</span>", "as2adv"), el13 = build2("div");
      el13.id = "advb";
      el13.style.display = "none";
      el12.setAttribute("aria-expanded", "false");
      el12.setAttribute("aria-controls", "advb");
      el12.title = "Setelan audio lanjutan";
      el12.onclick = function() {
        var isDisplay = el13.style.display === "none";
        el13.style.display = isDisplay ? '' : "none";
        el12.setAttribute("aria-expanded", isDisplay ? "true" : "false");
        el12.querySelector(".ar").innerHTML = isDisplay ? "&#9662;" : "&#9656;";
        AM.say("Lanjutan " + (isDisplay ? "dibuka" : "ditutup"));
      };
      var el14 = build2("div", "<div class=\"row2\"><span>Buffer otomatis</span><div class=\"sw\" id=\"bauto\" role=\"switch\" tabindex=\"0\" aria-label=\"Buffer otomatis\" title=\"Buffer otomatis: app memilih ukurannya\"><i></i></div></div>", 'r');
      el13.appendChild(el14);
      var asEl = bodyEl.querySelector(".as") || bodyEl;
      [].slice.call(asEl.children).forEach(function(el15) {
        if (el15.tagName !== "STYLE" && el15 !== el7) {
          el13.appendChild(el15);
        }
      });
      if (rEl && rEl.firstChild && rEl.firstChild.nodeType === 3) {
        rEl.firstChild.textContent = "Antrean mic dan perilaku buffer";
      }
      [temp, temp2, el8, el9, el10, el11].forEach(function(item) {
        asEl.appendChild(item);
      });
      asEl.appendChild(el7);
      asEl.appendChild(el12);
      asEl.appendChild(el13);
      onEl = el14.querySelector("#bauto");
      adevEl = el8.querySelector("#adev");
      arateEl = el11.querySelector("#arate");
      alatEl = el11.querySelector("#alat");
      adropEl = el11.querySelector("#adrop");
      var setBufferSamples = function() {
        var contains = onEl.classList.contains('on'), value14 = 0;
        if (contains) {
          value14 = 1024;
          [64, 128, 256, 512, 1024].some(function(value15) {
            if (value15 >= value) {
              return value14 = value15, true;
            }
            return false;
          });
        }
        if (AndroidEngine && AndroidEngine.setBufferSamples) {
          AndroidEngine.setBufferSamples(value14);
        }
        value13 = 0;
        onEl.classList.toggle('on', !contains);
        onEl.setAttribute("aria-checked", contains ? "false" : "true");
        AM.say("Buffer otomatis " + (contains ? "mati" : "nyala"));
      };
      onEl.onclick = setBufferSamples;
      onEl.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          setBufferSamples();
        }
      };
    }
    ());
    var labelEls = el.querySelectorAll("#bm span"), bufferMode = AndroidEngine ? AndroidEngine.bufferMode() : 2;
    function toggle2() {
      labelEls.forEach(function(onEl2, index) {
        onEl2.classList.toggle('on', index == bufferMode);
      });
    }
    labelEls.forEach(function(el4, index) {
      el4.onclick = function() {
        bufferMode = index;
        toggle2();
        if (AndroidEngine) {
          AndroidEngine.restartAudio(index);
        }
        AM.say("Mode buffer " + el4.textContent);
      };
    });
    toggle2();
    var lt2El = el.querySelector("#lt2");
    function toggleSET() {
      var g = AM.g("SET|light", 1);
      lt2El.classList.toggle('on', !!g);
      lt2El.setAttribute("aria-checked", g ? "true" : "false");
    }
    lt2El.onclick = function() {
      var value14 = AM.g("SET|light", 1) ? 0 : 1;
      AM.p("SET|light", value14);
      ["Mic 1", "Mic 2"].forEach(function(value15) {
        ["Denoise", "Expander", "De-Esser"].forEach(function(text2) {
          AM.setByp(text2 + '@' + value15, !!value14);
        });
      });
      toggleSET();
      AM.say("Mode ringan " + (value14 ? "nyala" : "mati"));
    };
    toggleSET();
    var values = [10, 20, 50, 100], labelEls2 = el.querySelectorAll("#fdm span");
    function toggleSET2() {
      var fadems = +AM.g("SET|fadems", 20);
      labelEls2.forEach(function(onEl2, idx) {
        onEl2.classList.toggle('on', values[idx] === fadems);
        onEl2.setAttribute("aria-checked", values[idx] === fadems ? "true" : "false");
      });
    }
    labelEls2.forEach(function(options, idx) {
      options.onclick = function() {
        AM.p("SET|fadems", values[idx]);
        if (AndroidEngine && AndroidEngine.setFadeMs) {
          AndroidEngine.setFadeMs(values[idx]);
        }
        toggleSET2();
        AM.say("Fade " + values[idx] + " ms");
      };
      options.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          options.onclick();
        }
      };
    });
    toggleSET2();
    var lv2El = el.querySelector("#lv2");
    function toggleSET3() {
      var live = +AM.g("SET|live", 0);
      lv2El.classList.toggle('on', !!live);
      lv2El.setAttribute("aria-checked", live ? "true" : 'false');
    }
    lv2El.onclick = function() {
      var value14 = +AM.g("SET|live", 0) ? 0 : 1;
      AM.p("SET|live", value14);
      toggleSET3();
      AM.say("Live mode " + (value14 ? "nyala" : "mati"));
    };
    lv2El.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        lv2El.onclick();
      }
    };
    toggleSET3();
    var ltEl = el.querySelector("#lt"), ltrEl = el.querySelector("#ltr"), flag = false, value3 = null, items = [], value4 = 0, text = '';
    ltEl.onclick = function() {
      if (!AndroidEngine || flag) {
        return;
      }
      flag = true;
      items = [];
      value4 = 1;
      ltEl.disabled = true;
      ltrEl.innerHTML = "<small>Mengukur 1 dari 3...</small>";
      AndroidEngine.startLatencyTest();
    };
    var uswEl = el.querySelector('#usw'), labelEls3 = el.querySelectorAll("#uu span"), labelEls4 = el.querySelectorAll("#ub span"), usbEl = el.querySelector("#usb"), values2 = [0.5, 1, 2, 4], values3 = [2, 3, 4, 5, 6, 7, 8], state = {
      on: 0,
      urbMs: 2,
      urbs: 5
    };
    function setUsbDirect() {
      if (AndroidEngine) {
        AndroidEngine.setUsbDirect(!!state.on, state.urbMs, state.urbs);
      }
    }
    uswEl.onclick = function() {
      state.on = state.on ? 0 : 1;
      setUsbDirect();
      AM.say("USB langsung " + (state.on ? "nyala" : "mati"));
    };
    var uopEl = el.querySelector("#uop"), uopbEl = el.querySelector("#uopb"), value5 = 1, value6 = 0;
    function setOutPairs() {
      var min = Math.min(4, Math.floor(value6 / 2));
      if (uopbEl.children.length !== min) {
        uopbEl.innerHTML = '';
        for (var i = 0; i < min; i++) {
          (function(value14) {
            var labelEl = document.createElement("span");
            labelEl.setAttribute("role", "checkbox");
            labelEl.tabIndex = 0;
            labelEl.textContent = value14 * 2 + 1 + '/' + (value14 * 2 + 2);
            labelEl.title = "Kirim Master ke output " + (value14 * 2 + 1) + '/' + (value14 * 2 + 2);
            labelEl.setAttribute("aria-label", "Output " + (value14 * 2 + 1) + " dan " + (value14 * 2 + 2));
            var setOutPairs2 = function() {
              var value15 = value5 ^ 1 << value14;
              if (!value15) {
                AM.say("Minimal satu output");
                return;
              }
              value5 = value15;
              if (AndroidEngine.setOutPairs) {
                AndroidEngine.setOutPairs(value15);
              }
              setOutPairs();
              AM.say("Output " + (value14 * 2 + 1) + " dan " + (value14 * 2 + 2) + (value15 >> value14 & 1 ? " dipakai" : " tidak dipakai"));
            };
            labelEl.onclick = setOutPairs2;
            labelEl.onkeydown = function(ev) {
              if (ev.key == ' ' || ev.key == "Enter") {
                ev.preventDefault();
                setOutPairs2();
              }
            };
            uopbEl.appendChild(labelEl);
          }
          (i));
        }
      }
      [].forEach.call(uopbEl.children, function(onEl2, value14) {
        var value15 = value5 >> value14 & 1;
        onEl2.classList.toggle('on', !!value15);
        onEl2.setAttribute("aria-checked", value15 ? "true" : "false");
      });
      uopEl.style.display = min > 1 ? '' : "none";
      setGuestPairs();
    }
    var ugpEl = el.querySelector("#ugp"), ugpbEl = el.querySelector("#ugpb"), value7 = 0;
    function setGuestPairs() {
      var min = Math.min(4, Math.floor(value6 / 2)), value14 = value7 || value5;
      if (ugpbEl.children.length !== min) {
        ugpbEl.innerHTML = '';
        for (var i = 0; i < min; i++) {
          (function(value15) {
            var labelEl = document.createElement("span");
            labelEl.setAttribute('role', "checkbox");
            labelEl.tabIndex = 0;
            labelEl.textContent = value15 * 2 + 1 + '/' + (value15 * 2 + 2);
            labelEl.title = "Kirim Channel 3 ke output " + (value15 * 2 + 1) + '/' + (value15 * 2 + 2);
            labelEl.setAttribute("aria-label", "Channel 3 ke output " + (value15 * 2 + 1) + " dan " + (value15 * 2 + 2));
            var setGuestPairs2 = function() {
              var value16 = (value7 || value5) ^ 1 << value15;
              if (!value16) {
                AM.say("Minimal satu output");
                return;
              }
              value7 = value16;
              if (AndroidEngine.setGuestPairs) {
                AndroidEngine.setGuestPairs(value16);
              }
              setGuestPairs();
              AM.say("Channel 3 ke output " + (value15 * 2 + 1) + " dan " + (value15 * 2 + 2) + (value16 >> value15 & 1 ? " dipakai" : " tidak dipakai"));
            };
            labelEl.onclick = setGuestPairs2;
            labelEl.onkeydown = function(ev) {
              if (ev.key == ' ' || ev.key == "Enter") {
                ev.preventDefault();
                setGuestPairs2();
              }
            };
            ugpbEl.appendChild(labelEl);
          }
          (i));
        }
      }
      value14 = value7 || value5;
      [].forEach.call(ugpbEl.children, function(onEl2, value15) {
        var value16 = value14 >> value15 & 1;
        onEl2.classList.toggle('on', !!value16);
        onEl2.setAttribute("aria-checked", value16 ? "true" : 'false');
      });
      ugpEl.style.display = min > 1 ? '' : "none";
      build(true);
    }
    var umrEl = el.querySelector("#umr"), umoEl = el.querySelector("#umo"), value8 = 0;
    function toggle3() {
      umoEl.classList.toggle('on', !!value8);
      umoEl.setAttribute("aria-checked", value8 ? "true" : "false");
    }
    umoEl.onclick = function() {
      var value14 = value8 ? 0 : 1;
      var setMaonoRoute = AndroidEngine.setMaonoRoute ? AndroidEngine.setMaonoRoute(!!value14) : false;
      if (setMaonoRoute) {
        value8 = value14;
      }
      toggle3();
      AM.say(setMaonoRoute ? "Maono USB-C ke colokan HP " + (value8 ? "nyala" : "mati") : "Perintah ditolak interface");
    };
    umoEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        umoEl.onclick();
      }
    };
    var ulkEl = el.querySelector("#ulk"), value9 = 1;
    function toggle4() {
      ulkEl.classList.toggle('on', !!value9);
      ulkEl.setAttribute("aria-checked", value9 ? "true" : "false");
    }
    ulkEl.onclick = function() {
      value9 = value9 ? 0 : 1;
      if (AndroidEngine.setUsbLock) {
        AndroidEngine.setUsbLock(!!value9);
      }
      toggle4();
      AM.say("Kunci latensi " + (value9 ? "nyala" : 'mati'));
    };
    ulkEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        ulkEl.onclick();
      }
    };
    uswEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        uswEl.onclick();
      }
    };
    var ummSEl = el.querySelector("#ummS"), ummGEl = el.querySelector("#ummG"), ummTEl = el.querySelector("#ummT"), value10 = 0, value11 = 1, flag2 = false;
    function compute(value14) {
      var items3 = [];
      for (var i = 0; i < 4; i++) {
        if (value14 >> i & 1) {
          items3.push(i);
        }
      }
      return items3;
    }
    function build(value14) {
      var min = Math.min(4, Math.floor(value6 / 2)), items3 = compute(value5), items4 = compute(value7);
      flag2 = items4.length === 1 && items3.length === 2 && (value5 & value7) === value7;
      if (value14 && flag2) {
        value10 = items4[0];
        value11 = compute(value5 ^ value7)[0];
      };
      if (value10 >= min) {
        value10 = 0;
      }
      if (value11 >= min || value11 === value10) {
        value11 = value10 === 0 ? 1 : 0;
      }
      [[ummSEl, 'S', "Streaming"], [ummGEl, 'G', "Tamu"]].forEach(function(item) {
        var el4 = item[0], text2 = item[1], temp = text2 == 'S' ? value10 : value11, temp2 = text2 == 'S' ? value11 : value10;
        if (el4.children.length !== min) {
          el4.innerHTML = '';
          for (var i = 0; i < min; i++) {
            (function(value15) {
              var labelEl = document.createElement("span");
              labelEl.setAttribute("role", 'radio');
              labelEl.tabIndex = 0;
              labelEl.textContent = value15 * 2 + 1 + '/' + (value15 * 2 + 2);
              labelEl.title = "Pasangan " + item[2].toLowerCase() + (" output ") + (value15 * 2 + 1) + '/' + (value15 * 2 + 2);
              labelEl.setAttribute("aria-label", "Pasangan " + item[2].toLowerCase() + (" output ") + (value15 * 2 + 1) + " dan " + (value15 * 2 + 2));
              var run = function() {
                if (text2 == 'S') {
                  if (value15 === value11) {
                    AM.say("Pasangan sudah dipakai tamu");
                    return;
                  }
                  value10 = value15;
                } else {
                  if (value15 === value10) {
                    AM.say("Pasangan sudah dipakai streaming");
                    return;
                  }
                  value11 = value15;
                }
                build();
                AM.say("Pasangan " + item[2].toLowerCase() + (" output ") + (value15 * 2 + 1) + " dan " + (value15 * 2 + 2));
              };
              labelEl.onclick = run;
              labelEl.onkeydown = function(ev) {
                if (ev.key == ' ' || ev.key == "Enter") {
                  ev.preventDefault();
                  run();
                }
              };
              el4.appendChild(labelEl);
            }
            (i));
          }
        }
        [].forEach.call(el4.children, function(onEl2, value15) {
          var flag3 = value15 === temp;
          onEl2.classList.toggle('on', flag3);
          onEl2.setAttribute("aria-checked", flag3 ? "true" : "false");
          onEl2.style.opacity = value15 === temp2 ? '.35' : '';
        });
      });
      ummTEl.textContent = flag2 ? "Aktif: streaming di output " + (value10 * 2 + 1) + '/' + (value10 * 2 + 2) + (", tamu di output ") + (value11 * 2 + 1) + '/' + (value11 * 2 + 2) + '.' : '';
    }
    el.querySelector("#ummOk").onclick = function() {
      if (value10 === value11) {
        AM.say("Pilih dua pasangan yang berbeda");
        return;
      }
      var value14 = 1 << value10 | 1 << value11, value15 = 1 << value10;
      value5 = value14;
      value7 = value15;
      if (AndroidEngine.setGuestPairs) {
        AndroidEngine.setGuestPairs(value15);
      }
      if (AndroidEngine.setOutPairs) {
        AndroidEngine.setOutPairs(value14);
      }
      setOutPairs();
      AM.say("Mix-minus tamu aktif. Streaming output " + (value10 * 2 + 1) + " dan " + (value10 * 2 + 2) + (", tamu output ") + (value11 * 2 + 1) + " dan " + (value11 * 2 + 2));
    };
    el.querySelector("#ummOff").onclick = function() {
      value7 = 0;
      if (AndroidEngine.setGuestPairs) {
        AndroidEngine.setGuestPairs(0);
      }
      setOutPairs();
      AM.say("Channel 3 ikut Master lagi");
    };
    var uauEl = el.querySelector("#uau"), uanEl = el.querySelector("#uan"), value12 = 0;
    function toggle5() {
      uauEl.classList.toggle('on', !!value12);
      uauEl.setAttribute("aria-checked", value12 ? "true" : "false");
    }
    uauEl.onclick = function() {
      value12 = value12 ? 0 : 1;
      toggle5();
      if (AndroidEngine && AndroidEngine.setUsbAuto) {
        AndroidEngine.setUsbAuto(!!value12);
      }
      AM.say("Naikkan otomatis " + (value12 ? 'nyala' : "mati"));
    };
    uauEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        uauEl.onclick();
      }
    };
    labelEls3.forEach(function(item, idx) {
      item.onclick = function() {
        state.urbMs = values2[idx];
        if (value12) {
          value12 = 0;
          toggle5();
        }
        setUsbDirect();
        AM.say("Transfer " + String(values2[idx]).replace('.', ',') + (" milidetik"));
      };
    });
    labelEls4.forEach(function(item, idx) {
      item.onclick = function() {
        state.urbs = values3[idx];
        setUsbDirect();
        AM.say("Antrean " + values3[idx] + (" transfer"));
      };
    });
    var value13 = 0, items2 = [-100, -100], labelEls5 = el.querySelectorAll("#cp span"), names = ["Otomatis", "Kunci inti besar", "Mati", "Ngebut"];
    labelEls5.forEach(function(item, idx) {
      item.onclick = function() {
        if (AndroidEngine) {
          AndroidEngine.setCpuPriority(idx);
        }
        AM.say("Prioritas CPU " + names[idx]);
      };
    });
    var labelEls6 = el.querySelectorAll("#pm span"), labelEls7 = el.querySelectorAll("#um span"), calEl = el.querySelector("#cal"), calrEl = el.querySelector("#calr"), names2 = ["Unprocessed", "Voice recognition", "Generic", "Camcorder"], names3 = ["Media", "Game"], names4 = ["Stabil", "Seimbang", "Cepat", "Tercepat"];
    labelEls6.forEach(function(item, idx) {
      item.onclick = function() {
        if (AndroidEngine) {
          AndroidEngine.setPreset(idx);
        }
        AM.say("Preset mic " + names2[idx]);
      };
    });
    labelEls7.forEach(function(item, idx) {
      item.onclick = function() {
        if (AndroidEngine) {
          AndroidEngine.setUsage(idx);
        }
        AM.say("Jalur output " + names3[idx]);
      };
    });
    calEl.onclick = function() {
      if (AndroidEngine) {
        AndroidEngine.calibrate();
      }
    };
    var values4 = [0, 1, 2, 4, 8, 16], labelEls8 = el.querySelectorAll("#mq span"), obvEl = el.querySelector('#obv'), adpEl = el.querySelector("#adp"), bnoteEl = el.querySelector("#bnote"), state2 = {
      ob: 0,
      mq: 0,
      ad: 1,
      burst: 192,
      sr: 48000,
      buf: 384,
      cush: 0
    };
    function setBuffer() {
      if (AndroidEngine) {
        AndroidEngine.setBuffer(state2.ob, state2.mq, !!state2.ad);
      }
    }
    var values5 = [0, 64, 128, 256, 512, 1024], labelEls9 = el.querySelectorAll("#obs span");
    [].forEach.call(labelEls9, function(el4, idx) {
      el4.setAttribute('role', "radio");
      el4.tabIndex = 0;
      el4.title = idx ? "Buffer " + values5[idx] + (" sample") : "Buffer otomatis";
      var setBufferSamples = function() {
        if (AndroidEngine && AndroidEngine.setBufferSamples) {
          AndroidEngine.setBufferSamples(values5[idx]);
        }
        value13 = 0;
        AM.say(idx ? "Buffer " + values5[idx] + (" sample") : "Buffer otomatis");
      };
      el4.onclick = setBufferSamples;
      el4.onkeydown = function(ev) {
        if (ev.key == ' ' || ev.key == "Enter") {
          ev.preventDefault();
          setBufferSamples();
        }
      };
    });
    labelEls8.forEach(function(el4, idx) {
      el4.onclick = function() {
        state2.mq = values4[idx];
        setBuffer();
        AM.say("Antrean mic " + el4.textContent);
      };
    });
    adpEl.onclick = function() {
      state2.ad = state2.ad ? 0 : 1;
      setBuffer();
      AM.say("Boleh membesar sendiri " + (state2.ad ? "nyala" : "mati"));
    };
    adpEl.onkeydown = function(ev) {
      if (ev.key == ' ' || ev.key == "Enter") {
        ev.preventDefault();
        adpEl.onclick();
      }
    };
    var stEl = el.querySelector("#st"), wrEl = el.querySelector('#wr');
    function tick() {
      if (!document.body.contains(stEl)) {
        return;
      }
      if (!AndroidEngine) {
        stEl.innerHTML = "<div>Di luar app: tidak ada data</div>";
        setTimeout(tick, 700);
        return;
      }
      var data = JSON.parse(AndroidEngine.stats()), buf = data.buf * 1000 / data.sr, parsed = JSON.parse(AndroidEngine.calStatus());
      if (!value13 || ++value13 > 6) {
        var parsed2 = JSON.parse(AndroidEngine.usbSettings());
        state.on = parsed2.on ? 1 : 0;
        if (parsed2.lock !== undefined) {
          value9 = parsed2.lock ? 1 : 0;
          toggle4();
        }
        if (parsed2.maxOut !== undefined) {
          value6 = parsed2.maxOut | 0;
          value5 = parsed2.pairs | 0 || 1;
          value7 = parsed2.gpairs | 0;
          setOutPairs();
        }
        umrEl.style.display = parsed2.maono ? '' : "none";
        if (parsed2.maono) {
          value8 = parsed2.maonoOn ? 1 : 0;
          toggle3();
        }
        state.urbMs = parsed2.urbMs;
        state.urbs = parsed2.urbs;
        state.block = parsed2.block || 0;
        value13 = 1;
        if (parsed2.auto !== undefined) {
          value12 = parsed2.auto ? 1 : 0;
          toggle5();
        }
        uanEl.textContent = parsed2.autoNote || '';
        uswEl.classList.toggle('on', !!state.on);
        uswEl.setAttribute("aria-checked", state.on ? "true" : "false");
        labelEls3.forEach(function(onEl2, idx) {
          onEl2.classList.toggle('on', values2[idx] == 2);
        });
        labelEls4.forEach(function(onEl2, idx) {
          onEl2.classList.toggle('on', values3[idx] == 5);
        });
        usbEl.textContent = (data.usbOn ? "Aktif: " + (data.usbInfo || '').split('|')[0] + '. ' : '') + (data.usbMsg || (parsed2.present ? "Interface USB terdeteksi." : "Tidak ada interface USB audio."));
      }
      bufferMode = parsed.config.mode;
      toggle2();
      labelEls5.forEach(function(onEl2, index) {
        onEl2.classList.toggle('on', index == data.cpuMode);
      });
      el.querySelector("#cps").textContent = (data.boost & 1 ? "Performance Hint aktif. " : '') + (data.boost & 2 ? "Dikunci ke inti besar (mask " + data.boostMask.toString(2) + "). " : '') + (data.boost & 4 ? "Spin aktif (inti dijaga tetap bangun)." : '') + (data.boost ? '' : "Tidak ada pengaturan CPU yang aktif (HP ini mungkin satu cluster).");
      labelEls6.forEach(function(onEl2, index) {
        onEl2.classList.toggle('on', index == parsed.config.preset);
      });
      labelEls7.forEach(function(onEl2, index) {
        onEl2.classList.toggle('on', index == parsed.config.usage);
      });
      state2.ob = parsed.config.outBursts;
      state2.mq = parsed.config.micQ;
      state2.ad = parsed.config.adaptive;
      state2.burst = data.burst;
      state2.sr = data.sr;
      state2.buf = data.buf;
      state2.cush = parsed.config.cushion;
      var isUsbOn = !!data.usbOn, block = isUsbOn ? state.block || 0 : 0, burst = isUsbOn ? data.burst : data.buf;
      [].forEach.call(labelEls9, function(onEl2, idx) {
        var isIdx = values5[idx] === block;
        onEl2.classList.toggle('on', isIdx);
        onEl2.setAttribute("aria-checked", isIdx ? "true" : "false");
      });
      value = burst;
      if (onEl) {
        onEl.classList.toggle('on', block === 0);
        onEl.setAttribute("aria-checked", block === 0 ? "true" : "false");
      }
      if (el2) {
        toggle(data.sr);
      }
      if (arateEl) {
        arateEl.textContent = (data.sr % 1000 ? (data.sr / 1000).toFixed(1) : data.sr / 1000) + " kHz";
        alatEl.textContent = Math.round(data.lat) + " ms";
        adropEl.textContent = data.xrun;
        adevEl.textContent = isUsbOn ? (data.usbInfo || '').split('|')[0] : data.usbMsg || "Mati: lewat jalur Android";
      }
      obvEl.textContent = "Terpakai: " + burst + (" sample (") + (burst * 1000 / data.sr).toFixed(1) + " ms)" + (isUsbOn ? " · USB langsung" : " · Android, kelipatan " + data.burst) + (block > 0 && block < 32 ? " · pilihan lama: " + block + " burst" : '');
      labelEls8.forEach(function(onEl2, idx) {
        onEl2.classList.toggle('on', values4[idx] == 0);
      });
      adpEl.classList.toggle('on', !!state2.ad);
      adpEl.setAttribute("aria-checked", state2.ad ? "true" : "false");
      bnoteEl.textContent = "Terpakai sekarang: buffer output " + (data.buf * 1000 / data.sr).toFixed(1) + (" ms, antrean mic ") + (parsed.config.cushion * 1000 / data.sr).toFixed(1) + ' ms' + (state2.ad ? '' : " (tetap, tidak membesar sendiri)") + '.';
      calEl.disabled = parsed.running;
      calEl.textContent = parsed.running ? parsed.step + '/' + parsed.total : "Mulai";
      var items3 = [];
      if (parsed.running) {
        items3.push("<small>" + escapeHtml(parsed.message) + ' (' + parsed.step + " dari " + parsed.total + (")</small>"));
      }
      parsed.results.forEach(function(result) {
        var text2 = names2[result.preset] + " / " + names3[result.usage] + " / " + names4[result.mode], best = parsed.best && result.mode == parsed.best.mode && result.preset == parsed.best.preset && result.usage == parsed.best.usage;
        items3.push("<small" + (result.valid ? '' : " style=\"color:#909098\"") + '>' + (best ? "&#10003; " : '') + text2 + ': ' + (!result.opened ? "tidak bisa dibuka" : result.rtl > 0 ? result.rtl.toFixed(1) + " ms (" + result.hits + '/4' + (result.xr > 1 ? ", putus " + result.xr : '') + ')' : "tidak terdengar") + ("</small>"));
      });
      if (parsed.best && !parsed.running) {
        items3.unshift("<div class=\"big\">" + parsed.best.rtl.toFixed(1) + (" ms</div><small>Terpilih dan disimpan untuk jalur \"") + escapeHtml(parsed.route) + ("\".</small>"));
      } else {
        if (!parsed.running && parsed.results.length && !parsed.best) {
          items3.unshift("<small class=\"warn\">Tidak ada hasil yang bisa dipercaya. Ulangi di ruang sunyi, volume media lebih tinggi, video dijeda.</small>");
        }
      }
      calrEl.innerHTML = items3.join('');
      if (flag && data.test !== -1) {
        items.push(data.test);
        if (value4 < 3) {
          value4++;
          ltrEl.innerHTML = "<small>Mengukur " + value4 + (" dari 3...</small>");
          AndroidEngine.startLatencyTest();
        } else {
          flag = false;
          ltEl.disabled = false;
          var filtered = items.filter(function(value14) {
            return value14 > 0;
          });
          value3 = filtered.length ? Math.min.apply(null, filtered) : data.test;
          if (filtered.length) {
            text = items.map(function(value14) {
              return value14 > 0 ? value14.toFixed(1) : '-';
            }).join(" / ");
          }
        }
      }
      if (!flag && value3 !== null) {
        if (value3 > 0) {
          var parts = (data.testDetail || '').split(','), joined = parts.slice(0, 4).map(function(item2) {
            return +item2 < 0 ? '-' : (+item2).toFixed(0);
          }).join(" / "), item = parts[4], part = parts[5], engLat = buf + data.engLat + data.burst * 1000 / data.sr;
          ltrEl.innerHTML = "<div class=\"big\">" + value3.toFixed(1) + (" ms</div><small>Terendah dari 3 tes (") + text + (" ms).</small><small>Bagian app sekitar ") + engLat.toFixed(0) + (" ms (buffer output ") + buf.toFixed(0) + (" + antrean mic + engine ") + data.engLat.toFixed(1) + ("). Sisanya sekitar ") + Math.max(0, value3 - engLat).toFixed(0) + (" ms adalah HP / driver / speaker dan tidak bisa dikurangi oleh app.</small><small>Hasil tiap bunyi: ") + joined + (" ms. Konsisten pada ") + item + (" dari 4 bunyi, kekuatan sinyal ") + part + ("x derau") + (+item < 4 || +part < 12 ? ". Kurang meyakinkan: ulangi di ruang sunyi dengan volume media lebih tinggi dan video dijeda." : '.') + ("</small>");
        } else {
          if (value3 === -2) {
            var parts2 = (data.testDetail || '').split(',');
            ltrEl.innerHTML = "<small class=\"warn\">Hasil tidak konsisten antar bunyi (" + parts2.slice(0, 4).map(function(item2) {
              return +item2 < 0 ? '-' : (+item2).toFixed(0);
            }).join(" / ") + (" ms): bunyi tes tertutup suara lain atau terlalu pelan. Ulangi di ruang sunyi, jeda video, naikkan volume media, dekatkan mic ke speaker.</small>");
          }
        }
      }
      (function() {
        var lbEl = el.querySelector("#lb");
        if (!lbEl) {
          return;
        }
        var parts3 = (data.lp || '').split(',');
        if (parts3.length < 6) {
          lbEl.innerHTML = "<small>Hanya untuk jalur USB langsung.</small>";
          return;
        }
        var value14 = +parts3[0], value15 = +parts3[1], value16 = +parts3[2], value17 = +parts3[3], value18 = +parts3[4], value19 = +parts3[5], items6 = [], state3 = {
          'Mic 1': 0,
          'Mic 2': 0,
          Master: 0
        };
        (data.fxl || '').split(';').forEach(function(part2) {
          if (!part2) {
            return;
          }
          var idx = part2.lastIndexOf(':'), part = part2.slice(0, idx), part3 = part.split('@')[1], part4 = +part2.slice(idx + 1);
          if (state3[part3] !== undefined) {
            state3[part3] += part4;
          }
          items6.push(part.replace('@', ' ') + ' ' + part4.toFixed(1) + " ms");
        });
        var max = Math.max(state3['Mic 1'], state3['Mic 2']) + state3.Master, value20 = value14 + value16 + value15 + max, compute2 = function(text3, value21, text4) {
          return "<div class=\"row2\" style=\"font-size:12px;margin:2px 0\"><span>" + text3 + (text4 ? "<small style=\"display:block\">" + text4 + ("</small>") : '') + ("</span><b style=\"font-weight:500;white-space:nowrap;margin-left:8px\">") + value21 + ("</b></div>");
        }, text2 = compute2("Transfer input USB", value14.toFixed(1) + " ms", "data mic terkumpul satu transfer dulu") + compute2("Jalur di app", value16.toFixed(1) + " ms", "menunggu blok " + value17.toFixed(1) + (" ms + antrean output (dijaga pengubah laju)")) + compute2("Transfer output USB", value15.toFixed(1) + " ms", value18 + " x " + value19 + (" ms di perjalanan ke interface")) + compute2("Efek di jalur mic", max.toFixed(1) + " ms", items6.length ? items6.join(', ') + (" (jalur terlama: satu mic + Master)") : "tidak ada efek yang menunda");
        text2 += "<div class=\"row2\" style=\"font-size:13px;margin-top:6px;border-top:1px solid #151517;padding-top:6px\"><span>Jumlah bagian app</span><b>" + value20.toFixed(1) + (" ms</b></div>");
        if (value3 > 0) {
          text2 += compute2("Tes latensi terakhir", value3.toFixed(1) + " ms", "sisa " + Math.max(0, value3 - value20).toFixed(1) + (" ms = konverter interface, speaker ke mic, HP"));
        } else {
          text2 += "<small>Tekan Tes di atas untuk membandingkan dengan latensi nyata.</small>";
        }
        lbEl.innerHTML = text2;
        lbEl.setAttribute("aria-label", "Anggaran latensi: bagian app " + value20.toFixed(1) + (" milidetik") + (value3 > 0 ? ", hasil tes " + value3.toFixed(1) : ''));
      }
      ());
      var items4 = [];
      if (data.powerSave) {
        items4.push("Mode hemat baterai menyala: CPU diperlambat dan audio bisa putus. Matikan untuk latensi stabil.");
      }
      if (data.thermal >= 2) {
        items4.push("HP panas (throttling): CPU diperlambat, latensi bisa naik. Dinginkan HP.");
      }
      if (data.bt) {
        items4.push("Output Bluetooth: menambah 100 sampai 300 ms yang tidak bisa dikurangi. Pakai headphone kabel atau interface USB.");
      }
      if (!data.mmapOut) {
        items4.push("Jalur latensi rendah (MMAP) tidak aktif di HP ini, jadi latensi minimum ditentukan HP. Interface USB atau headphone kabel biasanya lebih cepat.");
      }
      if (data.speaker) {
        items4.push("Memakai mic HP dan speaker HP sekaligus menyebabkan feedback (mendengung). Pakai headphone atau interface USB.");
      }
      wrEl.innerHTML = items4.map(function(item2) {
        return "<div class=\"r warn\">" + item2 + "</div>";
      }).join('');
      var items5 = [["Sample rate", data.sr + " Hz"], ["Input", data.inCh + " ch"], ["Burst", data.burst + " fr"], ["Buffer", data.buf + " fr (" + buf.toFixed(1) + " ms)"], ["xrun", data.xrun], ["Latensi (Oboe)", data.lat.toFixed(1) + " ms"], ["Engine app", data.engLat.toFixed(2) + " ms"], ["MMAP out / in", (data.mmapOut ? 'ya' : "tidak") + " / " + (data.mmapIn ? 'ya' : "tidak")], ["Jalur", (data.perf == 2 ? "low latency" : data.perf == 1 ? "hemat daya" : "normal") + ', ' + (data.share == 0 ? "eksklusif" : "bersama")], ["CPU", data.cpu.toFixed(0) + '%'], ["Beban per bagian", (data.prof || []).map(function(item2, idx) {
        return ["Mic 1", "Mic 2", "Musik", "Aux", "Master", "Mixing"][idx] + ' ' + item2.toFixed(0) + '%';
      }).join(" / ")], ["Input mentah Mic 1 / Mic 2", (function() {
        var inPk = data.inPk || [-100, -100];
        items2[0] = Math.max(inPk[0], items2[0] - 3);
        items2[1] = Math.max(inPk[1], items2[1] - 3);
        return (items2[0] < -90 ? "diam" : items2[0].toFixed(0) + " dB") + ' / ' + (items2[1] < -90 ? "diam" : items2[1].toFixed(0) + " dB");
      }
      ())], ["Jeda mic USB > 100 ms", data.usbOn ? function(items6) {
        return items6[9] + ("x, terlama ") + items6[10] + " ms";
      }
      ((data.usbInfo || '').split('|')) : '-'], ["Restart audio", data.restarts + ("x, terakhir: ") + data.why + (", event USB diabaikan ") + data.ign], ["USB langsung", data.usbOn ? function(items6) {
        return "aktif, putus " + items6[1] + (" / luap ") + items6[2] + (" / error ") + items6[3] + (" / telat ") + items6[6] + (", blok ") + items6[7] + (" ms (naik ") + items6[8] + "x), ~" + items6[5] + ' ms';
      }
      ((data.usbInfo || '').split('|')) : "mati"], ["Prioritas CPU", data.boost ? (data.boost & 1 ? "ADPF " : '') + (data.boost & 2 ? "inti besar" : '') : "tidak aktif"], ["CPU puncak", data.cpuPeak.toFixed(0) + '%'], ["Putus mic / browser", data.dryM + " / " + data.dryB], ["Hook browser", data.hook]];
      stEl.innerHTML = items5.map(function(item2) {
        return '<div>' + escapeHtml(item2[0]) + "<b>" + escapeHtml(item2[1]) + ("</b></div>");
      }).join('');
      setTimeout(tick, 700);
    }
    tick();
  };
}
());
