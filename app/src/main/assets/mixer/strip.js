(function() {
  var AM = window.AM;
  AM.STRIP_ORDER = ["Denoise", "Expander", 'EQ', "De-Esser", "Comp", "Limiter"];
  AM.mountStrip = function(el, options) {
    options = options || {};
    var STRIP_ORDER = AM.STRIP_ORDER, selected = "Denoise", disabled = false, inst = options.inst || "Vocal", suffix = options.suffix || '', keyOf = function(off) {
      return off + suffix + '@' + inst;
    };
    el.innerHTML = "<div class=\"chain\" style=\"flex:none;background:#333338;border-bottom:1px solid #151517;padding:8px 10px\"><div class=\"io\" style=\"display:flex;align-items:center;gap:6px;font-size:9px;color:#909098;margin-bottom:6px\"><span>IN</span><div style=\"flex:1;height:6px;background:#101014;border-radius:2px;overflow:hidden\"><i class=\"mi\" style=\"display:block;height:100%;width:0;background:#40c040\"></i></div><span>OUT</span><div style=\"flex:1;height:6px;background:#101014;border-radius:2px;overflow:hidden\"><i class=\"mo\" style=\"display:block;height:100%;width:0;background:#40c040\"></i></div></div><div class=\"cs\" style=\"display:grid;grid-template-columns:repeat(6,1fr);gap:4px\"></div></div><div class=\"body\" style=\"flex:1;overflow:auto;padding:8px 10px 14px\"></div>";
    var slotsEl = el.querySelector(".cs"), bodyEl = el.querySelector(".body"), meterInEl = el.querySelector(".mi"), meterOutEl = el.querySelector(".mo"), styleEl = document.createElement("style");
    styleEl.textContent = ".sl{position:relative;background:#2d2d31;border:1px solid #151517;border-radius:4px;padding:5px 1px 4px;text-align:center;cursor:pointer;touch-action:manipulation;min-width:0}.sl .n{font-size:8px;color:#6a6a72}.sl b{display:block;font-size:9px;font-weight:500;color:#fff;margin-top:1px;white-space:nowrap;overflow:hidden}.sl .led{position:absolute;top:3px;right:3px;width:11px;height:11px;border-radius:50%;background:#40c040;box-shadow:0 0 5px #40c040;border:1px solid #151517}.sl .led:before{content:\"\";position:absolute;inset:-9px}.sl .gr{height:4px;background:#101014;border-radius:2px;margin:5px 3px 0;overflow:hidden;position:relative}.sl .gr i{position:absolute;right:0;top:0;bottom:0;width:0;background:#e0c040}.sl.sel{border-color:#70a0e0;background:#4a4a50;box-shadow:0 0 6px #70a0e066}.sl.off{background:#27272b}.sl.off b{color:#6a6a72}.sl.off .led{background:#1a2a1a;box-shadow:none}";
    el.appendChild(styleEl);
    var editor;
    function renderSlots() {
      slotsEl.innerHTML = '';
      STRIP_ORDER.forEach(function(slotName, index) {
        var slotEl = document.createElement('div');
        slotEl.className = 'sl' + (slotName == selected ? " sel" : '') + (AM.byp(keyOf(slotName)) ? " off" : '');
        slotEl.innerHTML = "<span class=\"n\">" + (index + 1) + ("</span><b>") + (slotName == "De-Esser" ? "De-Ess" : slotName) + ("</b><span class=\"led\" role=\"switch\" aria-label=\"Bypass ") + slotName + ("\"></span><div class=\"gr\"><i></i></div>");
        slotEl.tabIndex = 0;
        slotEl.setAttribute('role', "button");
        slotEl.setAttribute("aria-label", slotName + '\x20slot\x20' + (index + 1));
        slotEl.onkeydown = function(ev) {
          if (ev.key == "Enter" || ev.key == '\x20') {
            ev.preventDefault();
            selected = slotName;
            renderSlots();
            renderEditor();
          } else {
            if (ev.key == 'b' || ev.key == 'B') {
              AM.setByp(keyOf(slotName), !AM.byp(keyOf(slotName)));
              renderSlots();
              AM.say(slotName + (AM.byp(keyOf(slotName)) ? " bypass" : " aktif"));
            }
          }
        };
        slotEl.onclick = function(ev) {
          if (ev.target.classList.contains("led")) {
            AM.setByp(keyOf(slotName), !AM.byp(keyOf(slotName)));
            renderSlots();
            bodyEl.classList.toggle("off", AM.byp(keyOf(selected)) || disabled);
            AM.say(slotName + (AM.byp(keyOf(slotName)) ? " bypass" : " aktif"));
            return;
          }
          selected = slotName;
          renderSlots();
          renderEditor();
        };
        slotsEl.appendChild(slotEl);
      });
    }
    function renderEditor() {
      bodyEl.innerHTML = '';
      var editorHost = document.createElement("div");
      bodyEl.appendChild(editorHost);
      editor = AM.mountEditor(editorHost, keyOf(selected), selected == "Denoise" ? {
        badges: [function(readParam) {
          return ["Latensi 10,7 ms", "Latensi 5,3 ms", "Latensi 2,7 ms", "Latensi 0 ms (kualitas paling rendah)"][readParam("Latency")];
        }, function() {
          return "Tekan Mulai Learn di ruangan sunyi: tanpa Learn derau hanya sedikit berkurang";
        }
        ]
      } : {});
      bodyEl.classList.toggle('off', AM.byp(keyOf(selected)) || disabled);
      bodyEl.insertAdjacentHTML("beforeend", "<div class=\"tip\">Urutan tetap: Denoise, Expander, EQ, De-Esser, Comp, Limiter. Titik hijau = bypass per efek. Denoise: pilihan Latency sama dengan GP Mix Lite (bawaan Zero).</div>");
    }
    renderSlots();
    renderEditor();
    var hasMeter = !!(AM.meterFn && inst !== "Vocal"), gateOpen = 0;
    var timer = setInterval(function() {
      if (!document.body.contains(el)) {
        clearInterval(timer);
        return;
      }
      if (disabled) {
        meterInEl.style.width = meterOutEl.style.width = '0';
        return;
      }
      var levelPct = 45 + Math.random() * 30, level = 1;
      if (hasMeter) {
        var levelDb = AM.meterFn(inst);
        if (levelDb > -52) {
          gateOpen = 1;
        } else {
          if (levelDb < -56) {
            gateOpen = 0;
          }
        }
        level = gateOpen ? AM.d2p(levelDb) : 0;
        levelPct = Math.round(level * 100);
        meterInEl.style.width = levelPct + '%';
        meterOutEl.style.width = Math.min(100, Math.round(level * 100 * 0.9)) + '%';
      } else {
        meterInEl.style.width = levelPct + '%';
        meterOutEl.style.width = Math.min(95, levelPct * 0.85) + '%';
      }
      [].forEach.call(slotsEl.children, function(slotEl, i) {
        var slotName = STRIP_ORDER[i], grBar = slotEl.querySelector(".gr i");
        if (AM.byp(keyOf(slotName)) || slotName == 'EQ') {
          grBar.style.width = '0';
          return;
        }
        var amount = slotName == "Denoise" ? AM.V(keyOf("Denoise"), "Amount") / 100 : slotName == "Limiter" ? 0.3 : slotName == "Comp" ? 0.5 : 0.35;
        grBar.style.width = Math.round(amount * 60 * (hasMeter ? level : Math.random())) + '%';
      });
    }, 160);
    return {
      setAllOff: function(off) {
        disabled = off;
        slotsEl.style.opacity = off ? 0.45 : 1;
        bodyEl.classList.toggle("off", off || AM.byp(keyOf(selected)));
      }
    };
  };
}
());
