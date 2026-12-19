/* common.js - inti state dan komponen UI bersama.
   Menyimpan AM.ST (state tersimpan), AM.g / AM.p / AM.set (baca, tulis, parameter), bypass insert (AM.byp),
   preset, serta komponen dasar: knob, slider, editor parameter plug-in. Setiap perubahan state
   diteruskan ke mesin lewat AM.hook (lihat bridge.js). */
(function() {
  var state = window.AM = {}, items = [[-60, 0], [-50, 0.04], [-40, 0.09], [-30, 0.18], [-20, 0.36], [-15, 0.46], [-10, 0.55], [-6, 0.64], [-3, 0.72], [0, 0.8], [3, 0.9], [6, 1]];
  state.d2p = function(value) {
    value = Math.max(-60, Math.min(6, value));
    for (var j = 0; j < 11; j++) {
      if (value >= items[j][0] && value <= items[j + 1][0]) {
        return items[j][1] + (value - items[j][0]) / (items[j + 1][0] - items[j][0]) * (items[j + 1][1] - items[j][1]);
      }
    }
    return 1;
  };
  state.p2d = function(value) {
    value = Math.max(0, Math.min(1, value));
    for (var j = 0; j < 11; j++) {
      if (value >= items[j][1] && value <= items[j + 1][1]) {
        return items[j][0] + (value - items[j][1]) / (items[j + 1][1] - items[j][1]) * (items[j + 1][0] - items[j][0]);
      }
    }
    return 6;
  };
  state.fmtDb = function(value) {
    return value <= -60 ? "-inf" : (value > 0 ? '+' : '') + value.toFixed(1);
  };
  state.q = function(value) {
    return value = Math.round(value * 10) / 10, value <= -59.9 ? -60 : value;
  };
  function compute(value, value2, value3) {
    var value4 = (value3 - 90) * Math.PI / 180;
    return [value + value2 * Math.cos(value4), value + value2 * Math.sin(value4)];
  }
  state.knob = function(value, value2) {
    var value3 = value / 2, text2 = '';
    if (value2) {
      for (var j = 0; j <= 10; j++) {
        var value4 = -135 + j * 27, items3 = compute(value3, value3 - 3.5, value4), items4 = compute(value3, value3 - (j % 5 == 0 ? 0.5 : 2), value4);
        text2 += "<line x1=\"" + items3[0] + "\" y1=\"" + items3[1] + "\" x2=\"" + items4[0] + "\" y2=\"" + items4[1] + ("\" stroke=\"#6a6a72\" stroke-width=\"1\"/>");
      }
    }
    var value5 = value2 ? value3 - 6 : value3 - 4.5, value6 = value2 ? value3 - 4.5 : value3 - 2.5;
    return "<svg width=\"" + value + ("\" height=\"") + value + ("\" viewBox=\"0 0 ") + value + ' ' + value + ("\" role=\"slider\">") + text2 + ("<circle cx=\"") + value3 + "\" cy=\"" + value3 + "\" r=\"" + value5 + ("\" fill=\"#55555c\" stroke=\"#151517\" stroke-width=\"1.5\"/>") + (value2 ? "<circle cx=\"" + value3 + "\" cy=\"" + value3 + "\" r=\"" + (value5 - 3.5) + ("\" fill=\"none\" stroke=\"#64646c\" stroke-width=\"1\"/>") : '') + ("<path class=\"a\" fill=\"none\" stroke=\"#40c040\" stroke-width=\"") + (value2 ? 2.4 : 2) + ("\" stroke-linecap=\"round\" data-r=\"") + value6 + ("\"/><line class=\"l\" x1=\"") + value3 + "\" y1=\"" + (value3 - value5 * 0.35) + "\" x2=\"" + value3 + "\" y2=\"" + (value3 - value5 + 3.5) + ("\" stroke=\"#e8e8f0\" stroke-width=\"") + (value2 ? 2.2 : 1.8) + ("\" stroke-linecap=\"round\"/></svg>");
  };
  state.drawer = function(el, callback, value) {
    var attr = +el.getAttribute("width"), value2 = attr / 2, lEl = el.querySelector('.l'), aEl = el.querySelector('.a'), attr2 = +aEl.getAttribute("data-r");
    return function() {
      var value3 = callback(), value4 = -135 + value3 * 2.7;
      lEl.setAttribute("transform", "rotate(" + value4 + ' ' + value2 + ' ' + value2 + ')');
      var items3 = compute(value2, attr2, -135), items4 = compute(value2, attr2, value4);
      if (value) {
        var items5 = compute(value2, attr2, 0);
        aEl.setAttribute('d', Math.abs(value3 - 50) < 0.5 ? '' : 'M' + items5[0] + ' ' + items5[1] + ' A' + attr2 + ' ' + attr2 + " 0 0 " + (value3 > 50 ? 1 : 0) + ' ' + items4[0] + ' ' + items4[1]);
        return;
      }
      aEl.setAttribute('d', value3 < 1 ? '' : 'M' + items3[0] + ' ' + items3[1] + ' A' + attr2 + ' ' + attr2 + " 0 " + (value4 + 135 > 180 ? 1 : 0) + " 1 " + items4[0] + ' ' + items4[1]);
    };
  };
  state.N = function(value, value2, value3, value4, value5, value6) {
    return {
      k: 'n',
      n: value,
      mn: value2,
      mx: value3,
      df: value4,
      un: value5 || '',
      dec: value6 === undefined ? value3 - value2 < 10 ? 1: 0: value6
    };
  };
  state.E = function(value, value2, value3) {
    return {
      k: 'e',
      n: value,
      o: value2,
      df: value3
    };
  };
  var N = state.N, E = state.E;
  state.toPosF = function(options, value) {
    if (options.mn > 0 && options.mx / options.mn > 30) {
      return Math.log(value / options.mn) / Math.log(options.mx / options.mn) * 100;
    }
    return (value - options.mn) / (options.mx - options.mn) * 100;
  };
  state.toVal = function(options, value) {
    if (options.mn > 0 && options.mx / options.mn > 30) {
      return options.mn * Math.pow(options.mx / options.mn, value / 100);
    }
    return options.mn + value / 100 * (options.mx - options.mn);
  };
  (function() {
    var state3 = {}, value = 0;
    function run() {
      value = Object.keys(state3).length;
    }
    document.addEventListener("pointerdown", function(ev) {
      if (ev.pointerType === "touch") {
        state3[ev.pointerId] = 1;
        run();
      }
    }, true);
    ["pointerup", "pointercancel"].forEach(function(value2) {
      document.addEventListener(value2, function(ev) {
        if (state3[ev.pointerId]) {
          delete state3[ev.pointerId];
          run();
        }
      }, true);
    });
    state.isFine = function(ev) {
      return !!(ev && (ev.ctrlKey || ev.metaKey)) || value >= 2;
    };
    state.dragOn = function(value2) {
      document.body.classList.toggle("knobdrag", !!value2);
    };
  }
  ());
  state.snap = function(value, value2, text2) {
    var value3 = value2 ? 0.1 : text2 === 'dB' ? 0.5 : 1;
    return Math.round(value / value3) * value3;
  };
  state.qf = function(value) {
    return value = Math.round(value * 2) / 2, value <= -59.75 ? -60 : value;
  };
  state.taps = function(el, options) {
    var value = 0, timerId2 = null, value2 = 0, value3 = 0, flag = false, value4 = 0;
    el.addEventListener("pointerdown", function(ev) {
      value2 = ev.clientX;
      value3 = ev.clientY;
      flag = false;
      value4 = Date.now();
    }, true);
    el.addEventListener("pointermove", function(ev) {
      if (Math.abs(ev.clientX - value2) + Math.abs(ev.clientY - value3) > 6) {
        flag = true;
      }
    }, true);
    el.addEventListener("pointerup", function(ev) {
      if (flag || Date.now() - value4 > 300) {
        value = 0;
        clearTimeout(timerId2);
        return;
      }
      value++;
      clearTimeout(timerId2);
      if (options.instant) {
        if (value == 1) {
          if (options.single) {
            options.single(ev);
          }
          timerId2 = setTimeout(function() {
            value = 0;
          }, 280);
          return;
        }
        value = 0;
        if (options.undo) {
          options.undo(ev);
        }
        if (options.double) {
          options.double(ev);
        }
        return;
      }
      if (value >= 3) {
        value = 0;
        if (options.triple) {
          options.triple(ev);
        }
        return;
      }
      timerId2 = setTimeout(function() {
        var value5 = value;
        value = 0;
        if (value5 == 2) {
          if (options.double) {
            options.double(ev);
          }
        } else {
          if (value5 == 1) {
            if (options.single) {
              options.single(ev);
            }
          }
        }
      }, 280);
    }, true);
  };
  state.askValue = function(el, text2, value, value2, text3, callback) {
    var gpkAskEl = document.getElementById("gpk-ask");
    if (gpkAskEl) {
      gpkAskEl.remove();
    }
    var rect = el.getBoundingClientRect(), boxEl2 = document.createElement("div");
    boxEl2.id = "gpk-ask";
    boxEl2.setAttribute("role", "dialog");
    boxEl2.setAttribute("aria-label", "Isi angka");
    boxEl2.style.cssText = "position:fixed;z-index:999;left:" + Math.max(4, Math.min(window.innerWidth - 150, rect.left + rect.width / 2 - 70)) + ("px;top:") + Math.max(4, Math.min(rect.top - 46, window.innerHeight * 0.28)) + ("px;background:#232326;border:1px solid #70a0e0;border-radius:8px;padding:6px;display:flex;gap:6px;align-items:center;box-shadow:0 6px 16px #0009");
    var inputEl = document.createElement("input");
    inputEl.type = "text";
    inputEl.inputMode = value < 0 ? "text" : "decimal";
    inputEl.enterKeyHint = "done";
    inputEl.value = String(text2);
    inputEl.setAttribute("aria-label", "Isi angka (" + value + (" sampai ") + value2 + (text3 ? ' ' + text3 : '') + ')');
    inputEl.title = "Ketik angka lalu Enter. Esc = batal";
    inputEl.style.cssText = "width:86px;height:30px;background:#101014;color:#fff;border:1px solid #34343a;border-radius:6px;padding:0 8px;font-size:15px";
    var labelEl = document.createElement("span");
    labelEl.textContent = text3 || '';
    labelEl.style.cssText = "color:#909098;font-size:12px";
    boxEl2.appendChild(inputEl);
    boxEl2.appendChild(labelEl);
    document.body.appendChild(boxEl2);
    var run = function() {
      boxEl2.remove();
      document.removeEventListener("pointerdown", onPointerdown, true);
    }, onPointerdown = function(ev) {
      if (!boxEl2.contains(ev.target)) {
        run();
      }
    };
    setTimeout(function() {
      document.addEventListener("pointerdown", onPointerdown, true);
    }, 0);
    var run2 = function() {
      var replaced = inputEl.value.trim().replace(',', '.'), test = /k(hz)?$/i.test(replaced);
      var value3 = parseFloat(replaced);
      if (!isNaN(value3)) {
        if (test) {
          value3 *= 1000;
        }
        value3 = Math.max(value, Math.min(value2, value3));
        run();
        callback(value3);
        if (el.focus) {
          el.focus();
        }
      } else {
        inputEl.select();
      }
    }, buttonEl = document.createElement('button');
    buttonEl.type = "button";
    buttonEl.textContent = 'OK';
    buttonEl.title = 'OK';
    buttonEl.setAttribute("aria-label", 'OK');
    buttonEl.style.cssText = "height:30px;min-width:40px;background:#4a4a50;color:#fff;border:1px solid #151517;border-radius:6px;font-size:14px";
    buttonEl.onclick = run2;
    boxEl2.appendChild(buttonEl);
    inputEl.addEventListener("keydown", function(ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        run();
        if (el.focus) {
          el.focus();
        }
      } else {
        if (ev.key === "Enter") {
          ev.preventDefault();
          run2();
        }
      }
    });
    inputEl.focus();
    inputEl.select();
  };
  state.toPos = function(options, value) {
    if (options.mn > 0 && options.mx / options.mn > 30) {
      return Math.round(Math.log(value / options.mn) / Math.log(options.mx / options.mn) * 100);
    }
    return Math.round((value - options.mn) / (options.mx - options.mn) * 100);
  };
  state.fmt = function(options, value) {
    if (typeof value !== 'number' || isNaN(value)) {
      value = options.mn || 0;
    }
    if (options.un == 'Hz' && value >= 1000) {
      return (value / 1000).toFixed(value >= 10000 ? 1 : 2) + " kHz";
    }
    var isAbs = Math.abs(value - Math.round(value)) < 0.05;
    return (options.dec ? value.toFixed(Math.max(options.dec, isAbs ? 0 : 1)) : isAbs ? Math.round(value) : value.toFixed(1)) + (options.un ? ' ' + options.un : '');
  };
  var names = ["12 dB/oct", "24 dB/oct", "36 dB/oct", "48 dB/oct"], parts = ("1/128|1/64|1/32|1/16T|1/16|1/8T|1/16.|1/8|1/4T|1/8.|1/4|1/2T|1/4.|1/2|1/2.|1/1|2/1|4/1|8/1|16/1|32/1|64/1").split('|'), names2 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], items2 = [{
    n: 'HP',
    g: [["HPF", [E("HP On", ["Off", 'On'], 0), N("HP Freq", 20, 1000, 30, 'Hz'), E("HP Slope", names, 0)]]]
  }];
  for (var i = 1; i <= 6; i++) {
    var item = [80, 250, 800, 2500, 6000, 12000][i - 1];
    items2.push({
      n: 'B' + i,
      g: [["BAND " + i, [E('B' + i + " On", ["Off", 'On'], 1), N('B' + i + " Freq", 20, 20000, item, 'Hz'), N('B' + i + " Gain", -18, 18, 0, 'dB', 1), N('B' + i + ' Q', 0.1, 10, i == 1 ? 0.71 : 1, '', 2), E('B' + i + " Shape", ["Bell", "Low shelf", "High shelf"], i == 1 ? 1 : i == 6 ? 2 : 0)]]]
    });
  }
  items2.push({
    n: 'LP',
    g: [["LPF", [E("LP On", ["Off", 'On'], 0), N("LP Freq", 1000, 20000, 16000, 'Hz'), E("LP Slope", names, 0)]]]
  },  {
    n: "Out",
    g: [["OUTPUT", [N("Out Gain", -12, 12, 0, 'dB', 1)]]]
  });
  function compute2(text2, text3, value, value2, value3, value4) {
    return {
      n: text2,
      g: [[text2.toUpperCase(), [N(text3 + (" Thresh"), -48, 0, value, 'dB', 1), N(text3 + " Ratio", 1, 10, value2, ':1', 1), N(text3 + (" Attack"), 0.1, 100, value3, 'ms', 1), N(text3 + (" Release"), 10, 1000, value4, 'ms', 1), N(text3 + " Gain", -24, 24, 0, 'dB', 1), E(text3 + " Solo", ["Off", 'On'], 0)]]]
    };
  }
  var compute3 = function(value) {
    return [{
      n: '',
      g: value
    }];
  };
  state.GLIVE = {
    Harm: 1
  };
  state.PL = {
    Denoise: {
      title: "Denoise",
      pages: compute3([["DENOISE", [N("Amount", 0, 100, 70, '%'), N("Range", 0, 40, 24, 'dB', 1)]], ["TIMING", [N("Attack", 1, 200, 10, 'ms', 1), N("Release", 20, 2000, 250, 'ms', 1)]], ["LEARN", [E("Learn", ['Off', 'On'], 0)]], ["LATENCY", [E("Latency", ["Quality", "Low", "Ultra Low", "Zero"], 1)]]])
    },
    Expander: {
      title: "Expander",
      pages: compute3([["EXPANDER", [N("Threshold", -80, 0, -45, 'dB', 1), N("Ratio", 1, 20, 3, ':1', 1), N('Range', 0, 80, 40, 'dB'), N("Knee", 0, 24, 6, 'dB', 1)]], ["TIMING", [N("Attack", 0.1, 100, 1, 'ms', 1), N("Hold", 0, 500, 30, 'ms', 1), N("Release", 5, 2000, 150, 'ms', 1)]], ['DETECT', [E("Detector", ["Peak", "RMS"], 1), N("Link", 0, 100, 100, '%'), N("Mix", 0, 100, 100, '%')]], ["KEY", [N("Key HP", 20, 2000, 20, 'Hz'), N("Key LP", 1000, 20000, 20000, 'Hz'), E("Key Listen", ["Off", 'On'], 0)]]])
    },
    EQ: {
      title: 'EQ',
      pages: items2,
      touch: true
    },
    'De-Esser': {
      title: "De-Esser",
      pages: compute3([["DETECTION", [N("Frequency", 2000, 12000, 6500, 'Hz'), N('Q', 0.5, 4, 1.5, '', 2), N("Threshold", -60, 0, -30, 'dB', 1)]], ["REDUCTION", [N("Range", 0, 24, 12, 'dB', 1), N("Attack", 0.1, 10, 0.5, 'ms', 1), N("Release", 5, 200, 40, 'ms', 1)]], ["MODE", [E("Mode", ['Split', "Wide"], 0), E("Listen", ["Off", 'On'], 0)]]])
    },
    Comp: {
      title: "Comp",
      pages: compute3([["DYNAMICS", [N("Threshold", -60, 0, -18, 'dB', 1), N('Ratio', 1, 20, 4, ':1', 1), N("Knee", 0, 24, 6, 'dB', 1)]], ["TIMING", [N("Attack", 0.1, 200, 10, 'ms', 1), N("Release", 5, 2000, 120, 'ms', 1)]], ["OUTPUT", [N("Makeup", 0, 24, 0, 'dB', 1), N("Mix", 0, 100, 100, '%')]], ["KEY", [N("Key HP", 20, 2000, 20, 'Hz'), E("Key Listen", ["Off", 'On'], 0)]]])
    },
    Limiter: {
      title: "Limiter",
      pages: compute3([["INPUT", [N("Gain", 0, 24, 0, 'dB', 1)]], ["LIMIT", [N("Ceiling", -12, 0, -0.3, 'dB', 1), N("Release", 10, 1000, 100, 'ms', 1)]]])
    },
    'Stereo Wider': {
      title: "Stereo Wider",
      pages: compute3([["STEREO", [N('Width', 0, 200, 100, '%')]], ["LEVEL", [N("Gain", -24, 24, 0, 'dB', 1)]], ["CHANNELS", [E("Mono", ["Off", 'On'], 0), E("Swap L / R", ["Off", 'On'], 0)]]])
    },
    Multiband: {
      title: "Multiband",
      pages: [{
        n: "Xover",
        g: [["CROSSOVER", [N("Low / Low-Mid", 40, 500, 120, 'Hz'), N("Low-Mid / Mid", 120, 2000, 500, 'Hz'), N("Mid / High", 500, 10000, 3000, 'Hz')]], ["OUTPUT", [N("Mix", 0, 100, 100, '%'), N('Output', -24, 24, 0, 'dB', 1)]]]
      }, compute2("Low", "Low", -24, 2.5, 15, 180), compute2("Low-Mid", 'LowMid', -22, 2.3, 10, 150), compute2("Mid", 'Mid', -20, 2, 6, 110), compute2("High", "High", -18, 1.8, 3, 80)]
    },
    'Bass Booster': {
      title: "Bass Booster",
      pages: compute3([["SUB", [E("Mode", ["Octave", "Boost"], 0), N("Source Freq", 60, 250, 120, 'Hz'), N("Sub Freq", 30, 80, 50, 'Hz'), N("Boost Freq", 30, 90, 55, 'Hz'), N("Boost Q", 0.5, 3, 1, '', 1), N("Amount", 0, 100, 50, '%'), N("Tight", 5, 200, 60, 'ms'), E("Mono Sub", ["Off", 'On'], 1)]], ["PHONE SPEAKERS", [N("Harmonics", 0, 100, 25, '%')]], ["SAFETY / OUTPUT", [N("Infrasonic Cut", 20, 40, 28, 'Hz'), N("Output", -12, 6, 0, 'dB', 1), E("Safe", ["Off", 'On'], 1)]]]),
      dim: function(items3, callback) {
        var value = callback("Mode");
        ["Source Freq", "Sub Freq", "Tight", "Mono Sub"].forEach(function(idx) {
          if (items3[idx]) {
            items3[idx].classList.toggle("dim", value == 1);
          }
        });
        ["Boost Freq", "Boost Q"].forEach(function(idx) {
          if (items3[idx]) {
            items3[idx].classList.toggle("dim", value == 0);
          }
        });
      }
    },
    Distortion: {
      title: "Distortion",
      pages: compute3([["DIST", [E("Mode", ["Tube", "Hard", "Fuzz", "Fold", "Crush"], 0), N("Drive", 0, 48, 14, 'dB', 1), N("Bias", -50, 50, 0, '%'), N("Tone", 0, 100, 65, '%')]], ["CRUSH", [N("Bits", 2, 16, 8, '', 0), N("Down", 1, 32, 4, 'x', 0)]], ["OUTPUT", [N("Output", -24, 12, -6, 'dB', 1), N("Mix", 0, 100, 100, '%')]]]),
      dim: function(items3, callback) {
        var isCallback = callback("Mode") == 4;
        ["Bits", "Down"].forEach(function(idx) {
          if (items3[idx]) {
            items3[idx].classList.toggle("dim", !isCallback);
          }
        });
      }
    },
    Megaphone: {
      title: "Megaphone",
      pages: compute3([["BAND", [N("Low Cut", 200, 800, 450, 'Hz'), N("High Cut", 2000, 6000, 3200, 'Hz')]], ["HORN", [N("Horn Freq", 800, 2500, 1400, 'Hz'), N("Resonance", 0, 12, 6, 'dB', 1)]], ["DRIVER", [N("Drive", 0, 100, 55, '%'), N("Hiss", 0, 100, 0, '%')]], ["OUTPUT", [E("Mono", ["Off", 'On'], 1), N("Mix", 0, 100, 100, '%'), N("Output", -12, 6, -3, 'dB', 1)]]])
    },
    'Feedback Killer': {
      title: "Feedback Killer",
      pages: compute3([["DETECT", [E("Sensitivity", ["Low", "Medium", "High"], 1), N("Max Notches", 1, 12, 8, '', 0)]], ["NOTCH", [E("Width", ["Narrow", "Medium", "Wide"], 0), N("Depth", 6, 30, 12, 'dB'), N("Release", 2, 60, 20, 's')]], ["MEMORY", [E("Learn", ["Off", 'On'], 0), E("Hold", ["Off", 'On'], 0), E("Clear All", ['-', "Clear"], 0)]]])
    },
    Transposer: {
      title: "Transposer",
      pages: compute3([["PITCH", [N("Transpose", -12, 12, 0, 'st', 0), N("Fine", -50, 50, 0, 'ct', 0)]], ["QUALITY", [N('Window', 20, 100, 50, 'ms', 1)]], ["OUTPUT", [N("Mix", 0, 100, 100, '%')]]])
    },
    Ducking: {
      title: "Ducking",
      pages: compute3([["DUCKING", [N("Threshold", -60, 0, -24, 'dB', 1), N("Range", -60, 0, -12, 'dB', 1)]], ["TIMING", [N("Attack", 0.1, 500, 50, 'ms', 1), N("Release", 10, 3000, 1200, 'ms', 1)]]])
    },
    'Hum Remover': {
      title: "Hum Remover",
      pages: compute3([["MAINS", [E("Mains", ["50 Hz", "60 Hz", "Auto"], 2)]], ["FILTER", [N("Harmonics", 1, 8, 5, '', 0), N("Depth", 0, 60, 30, 'dB')]]])
    },
    'Pitch Corrector': {
      title: "Pitch Corrector",
      pages: compute3([['KEY', [E("Key Mode", ["Manual", "Auto"], 1), E("Key", ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], 0), E("Scale", ["Major", "Minor", "Chromatic"], 0), E("Snap to", ["Scale", "Chord", 'Both'], 2), N("Chord Resp", 80, 800, 250, 'ms')]], ["CORRECTION", [E('Style', ["Natural", "Hard Tune", "Robot"], 1), N("Retune", 0, 200, 25, 'ms'), N("Amount", 0, 100, 100, '%'), N("Formant", -6, 6, 0, 'st', 1)]], ["QUALITY", [E("Range", ["Low (65 Hz)", "Mid (90 Hz)", "High (140 Hz)"], 1), E("Latency", ["Semua (32 ms)", "> 200 Hz (15 ms)", "Wanita (11 ms)"], 0), N("Mix", 0, 100, 100, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Key Mode") == 1;
        if (options.Key) {
          options.Key.classList.toggle("dim", isCallback);
        }
        if (options.Scale) {
          options.Scale.classList.toggle("dim", isCallback);
        }
      }
    },
    AutoPan: {
      title: "AutoPan",
      pages: compute3([["RATE", [E("Sync", ["Free", "Tempo"], 1), N("Rate", 0.05, 20, 1, 'Hz', 1), E("Note", parts, 10)]], ["LFO", [E("Shape", ["Sine", "Triangle", "Square", "Saw Up", "Saw Down", 'Random'], 0), N("Depth", 0, 100, 100, '%'), N("Phase", 0, 360, 0, "deg"), N("Smooth", 0, 100, 8, 'ms', 1)]], ["PAN", [N("Centre", -100, 100, 0, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Sync") == 1;
        if (options.Rate) {
          options.Rate.classList.toggle("dim", isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle("dim", !isCallback);
        }
      }
    },
    Phaser: {
      title: "Phaser",
      pages: compute3([['LFO', [E("Sync", ['Free', 'Tempo'], 0), N("Rate", 0.02, 10, 0.4, 'Hz', 2), E("Note", parts, 15)]], ['PHASER', [E("Stages", ['2', '4', '6', '8', '12'], 1), N("Freq", 100, 5000, 800, 'Hz', 0), N("Depth", 0, 100, 70, '%'), N("Feedback", -95, 95, 40, '%')]], ["STEREO / OUTPUT", [N("Spread", 0, 180, 90, "deg"), N("Mix", 0, 100, 50, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Sync") == 1;
        if (options.Rate) {
          options.Rate.classList.toggle("dim", isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle('dim', !isCallback);
        }
      }
    },
    Flanger: {
      title: "Flanger",
      pages: compute3([["LFO", [E("Sync", ["Free", "Tempo"], 0), N("Rate", 0.02, 10, 0.25, 'Hz', 2), E("Note", parts, 15)]], ["FLANGER", [N("Delay", 0.2, 8, 2, 'ms', 1), N("Depth", 0, 100, 70, '%'), N("Feedback", -95, 95, 50, '%'), N("Hi Cut", 1000, 20000, 9000, 'Hz', 0)]], ["STEREO / OUTPUT", [N("Spread", 0, 180, 90, "deg"), N("Mix", 0, 100, 50, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Sync") == 1;
        if (options.Rate) {
          options.Rate.classList.toggle("dim", isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle('dim', !isCallback);
        }
      }
    },
    Unyson: {
      title: "Unyson",
      pages: compute3([["UNISON", [N("Voices", 2, 8, 4, '', 0), N("Detune", 0, 50, 14, 'ct', 1), N("Delay", 0, 40, 12, 'ms', 1)]], ["STEREO", [N('Spread', 0, 100, 80, '%')]], ["TONE", [N("Hi Cut", 1000, 20000, 12000, 'Hz', 0)]], ["OUTPUT", [N("Mix", 0, 100, 50, '%'), N("Output", -12, 12, 0, 'dB', 1)]]])
    },
    Tremolo: {
      title: "Tremolo",
      pages: compute3([["RATE", [E("Sync", ["Free", "Tempo"], 1), N('Rate', 0.05, 30, 5, 'Hz', 1), E("Note", parts, 7)]], ["LFO", [E("Shape", ["Sine", "Triangle", "Square", "Saw Up", "Saw Down", "Random"], 0), N("Depth", 0, 100, 60, '%'), N("Stereo", 0, 180, 0, "deg"), N("Phase", 0, 360, 0, "deg"), N("Smooth", 0, 100, 2, 'ms', 1)]]]),
      dim: function(options, callback) {
        var isCallback = callback("Sync") == 1;
        if (options.Rate) {
          options.Rate.classList.toggle("dim", isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle("dim", !isCallback);
        }
      }
    },
    Echo: {
      title: "Echo / Delay",
      aux: true,
      pages: compute3([['DELAY', [E("Mode", ["Ping-Pong", "Stereo", "Mono"], 0), E("Base", ['ms', "Tempo"], 1), N("Time", 1, 2000, 375, 'ms'), E("Note", parts, 10), N("R Ratio", 25, 200, 100, '%')]], ["FEEDBACK", [N("Feedback", 0, 95, 35, '%'), N("Lo Cut", 20, 1000, 80, 'Hz'), N("Hi Cut", 1000, 20000, 7000, 'Hz')]], ["STEREO", [N("Width", 0, 100, 100, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Base") == 1;
        if (options.Time) {
          options.Time.classList.toggle("dim", isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle("dim", !isCallback);
        }
      }
    },
    Reverb: {
      title: "Vocal Reverb",
      aux: true,
      pages: compute3([["SPACE", [E('Mode', ['Room', "Hall", 'Plate'], 2), N("Pre-Delay", 0, 200, 60, 'ms'), N("Size", 0, 100, 55, '%'), N("Decay", 0.3, 8, 1.8, 's'), N("Damping", 0, 100, 45, '%')]], ['VOCAL', [N("De-Ess", 0, 100, 50, '%'), N("Duck", 0, 24, 6, 'dB'), N("Duck Release", 50, 2000, 400, 'ms')]], ["TONE", [N("Width", 0, 100, 100, '%'), N("Lo Cut", 20, 1000, 250, 'Hz'), N("Hi Cut", 1000, 20000, 9000, 'Hz')]]])
    },
    Harm: {
      title: "Harmonizer",
      aux: true,
      pages: compute3([["INPUT", [E("Range", ["Low", "Mid", "High"], 1), N("Gate", -70, -20, -50, 'dB')]], ["HARMONY", [E("Key Mode", ["Manual", "Auto"], 1), E("Key", names2, 0), E("Scale", ["Major", 'Minor', "Dorian", "Mixolydian", "Lydian", "Phrygian", "Harm Minor", "Pent Major", "Pent Minor", "Blues"], 0), E("Mode", ["Scale", 'Chord', "Fixed"], 0), N("Chord Resp", 80, 800, 250, 'ms')]], ["VOICES", [N("Voices", 1, 4, 2, '', 0), N("V1 Interval", -24, 24, 2, '', 0), N("V1 Level", -60, 6, -4, 'dB'), N("V1 Pan", -100, 100, -35, '%', 0), N("V2 Interval", -24, 24, 4, '', 0), N("V2 Level", -60, 6, -4, 'dB'), N("V2 Pan", -100, 100, 35, '%', 0), N("V3 Interval", -24, 24, -3, '', 0), N("V3 Level", -60, 6, -6, 'dB'), N("V3 Pan", -100, 100, -70, '%', 0), N("V4 Interval", -24, 24, 7, '', 0), N("V4 Level", -60, 6, -9, 'dB'), N("V4 Pan", -100, 100, 70, '%', 0), E("V1 Mute", ["Off", "Muted"], 0), E("V2 Mute", ["Off", "Muted"], 0), E("V3 Mute", ["Off", "Muted"], 0), E("V4 Mute", ['Off', "Muted"], 0), E("V1 Solo", ["Off", "Solo"], 0), E("V2 Solo", ['Off', "Solo"], 0), E("V3 Solo", ["Off", "Solo"], 0), E("V4 Solo", ["Off", "Solo"], 0)]], ["TONE", [N("Pitch Lock", 0, 100, 30, '%'), N("Glide", 0, 200, 30, 'ms'), N("Humanize", 0, 100, 35, '%'), N("Formant", -6, 6, 0, 'st'), N("Consonants", 0, 100, 60, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Key Mode") == 1;
        if (options.Key) {
          options.Key.classList.toggle("dim", isCallback);
        }
        if (options.Scale) {
          options.Scale.classList.toggle("dim", isCallback);
        }
      }
    },
    Chorus: {
      title: "Chorus",
      auxDf: {
        Mix: 100
      },
      pages: compute3([["MODULATION", [N("Rate", 0.05, 10, 0.6, 'Hz'), N("Depth", 0, 100, 50, '%'), N("Voices", 1, 4, 3, '', 0), E("Sync", ["Free", "Tempo"], 0), E("Note", parts, 15)]], ["DELAY", [N("Delay", 3, 40, 14, 'ms'), N("Feedback", 0, 60, 0, '%')]], ["STEREO / TONE", [N("Spread", 0, 100, 100, '%'), N("Hi Cut", 1000, 20000, 14000, 'Hz')]], ["OUTPUT", [N("Mix", 0, 100, 50, '%')]]]),
      dim: function(options, callback) {
        var isCallback = callback("Sync") == 1;
        if (options.Rate) {
          options.Rate.classList.toggle('dim', isCallback);
        }
        if (options.Note) {
          options.Note.classList.toggle("dim", !isCallback);
        }
      }
    }
  };
  state.ST = {};
  state.BYP = {};
  state._init = {};
  var text = "gpmixmobile_mock_v2";
  state._fresh = false;
  try {
    state._fresh = !localStorage.getItem(text);
  } catch (err) {} try {
    var data = JSON.parse(localStorage.getItem(text) || "null");
    if (data) {
      state.ST = data.ST || {};
      state.BYP = data.BYP || {};
    }
  } catch (err) {} var timerId = null;
  state.save = function() {
    clearTimeout(timerId);
    timerId = setTimeout(function() {
      try {
        localStorage.setItem(text, JSON.stringify({
          ST: state.ST,
          BYP: state.BYP
        }));
      } catch (err) {}
    }, 200);
  };
  state.reset = function() {
    try {
      localStorage.removeItem(text);
    } catch (err) {} state.ST = {};
    state.BYP = {};
    state._init = {};
    if (state.mhClear) {
      state.mhClear();
    }
  };
  state.base = function(text2) {
    return text2.split('@')[0].replace(/ \d+$/, '');
  };
  state.insP = {};
  state.defOf = function(items3) {
    var baseResult = state.base(items3), PLItem = state.PL[baseResult];
    if (!PLItem || items3.indexOf('@') < 0 || !/^(Echo|Reverb|Harm)$/.test(baseResult)) {
      return PLItem;
    }
    if (state.insP[baseResult]) {
      return state.insP[baseResult];
    }
    var items4 = baseResult == "Harm" ? [N("Dry", -60, 6, 0, 'dB'), N("Harmony", -60, 6, 0, 'dB')] : [N("Mix", 0, 100, baseResult == "Echo" ? 30 : 25, '%')];
    return state.insP[baseResult] = Object.assign({}, PLItem,  {
      aux: false,
      pages: PLItem.pages.map(function(page, index) {
        var filtered = page.g.filter(function(item2) {
          return !(baseResult == "Echo" && item2[0] == "STEREO");
        });
        if (index == PLItem.pages.length - 1) {
          filtered = filtered.concat([["OUTPUT", items4]]);
        }
        return {
          n: page.n,
          g: filtered
        };
      })
    });
  };
  state.ensure = function(idx) {
    if (state._init[idx]) {
      return;
    }
    state._init[idx] = 1;
    var defOf = state.defOf(idx);
    if (!defOf) {
      return;
    }
    defOf.pages.forEach(function(page) {
      page.g.forEach(function(item2) {
        item2[1].forEach(function(options) {
          var idx2 = idx + '|' + options.n;
          if (state.ST[idx2] === undefined) {
            state.ST[idx2] = defOf.auxDf && idx.indexOf('@') < 0 && defOf.auxDf[options.n] !== undefined ? defOf.auxDf[options.n] : options.df;
          }
        });
      });
    });
  };
  state.V = function(index, index2) {
    state.ensure(index);
    return state.ST[index + '|' + index2];
  };
  state.H = {};
  state.set = function(key, value, value2, value3) {
    state.ensure(key);
    var text2 = key + '|' + value, stateItem = state.ST[text2];
    state.ST[text2] = value2;
    state.save();
    if (!value3 && stateItem !== undefined && stateItem !== value2) {
      var HItem = state.H[key] || (state.H[key] = {
        u: [],
        r: []
      }), now = Date.now(), uItem = HItem.u[HItem.u.length - 1];
      if (uItem && !uItem.grp && uItem.n == value && now - uItem.t < 800) {
        uItem.v = value2;
        uItem.t = now;
      } else {
        HItem.u.push({
          n: value,
          o: stateItem,
          v: value2,
          t: now
        });
        if (HItem.u.length > 200) {
          HItem.u.shift();
        }
      }
      HItem.r = [];
    }
    if (state.hook) {
      state.hook("set", key, value, value2);
    }
  };
  state.undo = function(idx, value) {
    var HItem = state.H[idx];
    if (!HItem) {
      return false;
    }
    var pop = (value ? HItem.r : HItem.u).pop();
    if (!pop) {
      return false;
    }
    (value ? HItem.u : HItem.r).push(pop);
    var grp = pop.grp || [pop];
    if (!value) {
      grp = grp.slice().reverse();
    }
    return grp.forEach(function(options) {
      state.set(idx, options.n, value ? options.v : options.o, true);
    }), true;
  };
  state.canUndo = function(idx, value) {
    var HItem = state.H[idx];
    return !!(HItem && (value ? HItem.r : HItem.u).length);
  };
  state.presetSnap = function(text2) {
    var state3 = {}, text3 = text2 + '|';
    state.ensure(text2);
    Object.keys(state.ST).forEach(function(idx) {
      if (idx.indexOf(text3) == 0) {
        state3[idx.slice(text3.length)] = state.ST[idx];
      }
    });
    return state3;
  };
  state.presetApply = function(key, items3) {
    state.ensure(key);
    var items4 = [];
    Object.keys(items3 || {}).forEach(function(idx) {
      var text2 = key + '|' + idx, stateItem = state.ST[text2], item2 = items3[idx];
      if (stateItem !== undefined && typeof item2 == typeof stateItem && stateItem !== item2) {
        items4.push({
          n: idx,
          o: stateItem,
          v: item2
        });
      }
    });
    items4.forEach(function(options) {
      state.set(key, options.n, options.v, true);
    });
    if (items4.length) {
      var HItem = state.H[key] || (state.H[key] = {
        u: [],
        r: []
      });
      HItem.u.push({
        grp: items4,
        t: Date.now()
      });
      HItem.r = [];
    }
    return items4.length;
  };
  state.presetOK = function() {
    var AndroidEngine = window.AndroidEngine;
    return !!(AndroidEngine && AndroidEngine.presetList && AndroidEngine.presetPut);
  };
  state.presetPanel = function(value, callback) {
    var AndroidEngine = window.AndroidEngine, base = state.base(value), compute9 = function(value2) {
      return state.tr ? state.tr(value2) : value2;
    }, items3 = [];
    try {
      items3 = JSON.parse(AndroidEngine.presetList(base));
    } catch (err) {} var boxEl2 = document.createElement("div"), boxEl3 = document.createElement("div"), text2 = '', text3 = '';
    boxEl2.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center";
    boxEl3.setAttribute("role", "dialog");
    boxEl3.setAttribute("aria-modal", "true");
    boxEl3.setAttribute("aria-label", compute9('Preset') + ' ' + base);
    boxEl3.style.cssText = "width:min(92vw,360px);max-height:82vh;overflow:auto;background:#2d2d31;border:1px solid #151517;border-radius:8px;padding:12px;color:#fff;font-size:14px";
    var text4 = "height:38px;padding:0 12px;font-size:14px;border-radius:6px;cursor:pointer;border:1px solid #151517;background:#3a3a3f;color:#fff";
    function escapeHtml(text5) {
      return String(text5).replace(/[&<>"]/g, function(idx) {
        return {
          '&': "&amp;",
          '<': '&lt;',
          '>': "&gt;",
          '\x22': "&quot;"
        }[idx];
      });
    }
    function run() {
      if (boxEl2.parentNode) {
        boxEl2.parentNode.removeChild(boxEl2);
      }
      if (callback) {
        callback();
      }
    }
    function sync(value2) {
      var compute10 = function(value3) {
        return escapeHtml(compute9(value3));
      };
      text2 = "<div style=\"display:flex;align-items:center;justify-content:space-between;margin-bottom:8px\"><b style=\"font-size:16px\">" + compute10("Preset") + " · " + escapeHtml(base) + ("</b><button id=\"pc\" style=\"") + text4 + ("\" aria-label=\"") + compute10("Tutup") + ("\" title=\"") + compute10("Tutup") + ("\">&#10005;</button></div>");
      if (!items3.length) {
        text2 += "<div style=\"color:#909098;margin:6px 0 10px\">" + compute10("Belum ada preset. Simpan setelan sekarang di bawah.") + "</div>";
      }
      items3.forEach(function(item2, index) {
        text2 += "<div style=\"display:flex;gap:6px;margin-bottom:6px\"><button data-l=\"" + index + ("\" style=\"") + text4 + (";flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;height:42px\" title=\"") + compute10("Muat preset ini") + '\x22>' + escapeHtml(item2) + ("</button><button data-x=\"") + index + ("\" style=\"") + text4 + (";height:42px;") + (text3 === item2 ? "background:#8a2a2a" : '') + ("\" title=\"") + compute10("Hapus preset ini") + '\x22>' + (text3 === item2 ? compute10("Yakin?") : compute10("Hapus")) + ("</button></div>");
      });
      text2 += "<div style=\"display:flex;gap:6px;margin-top:10px\"><input id=\"pn\" type=\"text\" maxlength=\"40\" placeholder=\"" + compute10("Nama preset") + ("\" aria-label=\"") + compute10("Nama preset") + ("\" style=\"flex:1;min-width:0;height:38px;font-size:14px;padding:0 8px;border-radius:6px;border:1px solid #151517;background:#1a1a1e;color:#fff\"><button id=\"ps\" style=\"") + text4 + ("\" title=\"") + compute10("Simpan setelan plugin ini sebagai preset") + '\x22>' + compute10("Simpan") + ("</button></div>");
      text2 += "<div id=\"pm\" aria-live=\"polite\" style=\"color:#70a0e0;margin-top:8px;min-height:18px\">" + (value2 ? escapeHtml(compute9(value2)) : '') + ("</div><div style=\"color:#909098;font-size:11px;margin-top:4px;word-break:break-all\">") + compute10("Folder preset") + ': ' + escapeHtml(AndroidEngine.presetPath ? AndroidEngine.presetPath() : '') + '/' + escapeHtml(base) + "</div>";
      boxEl3.innerHTML = text2;
      boxEl3.querySelector("#pc").onclick = run;
      [].forEach.call(boxEl3.querySelectorAll("[data-l]"), function(el) {
        el.onclick = function() {
          var item2 = items3[+el.dataset.l], text5 = '';
          try {
            text5 = JSON.parse(AndroidEngine.presetGet(base, item2));
          } catch (err) {} if (!text5 || !text5.ST) {
            sync("Preset tidak bisa dibaca");
            return;
          }
          state.presetApply(value, text5.ST);
          if (state.say) {
            state.say("Preset " + item2 + (" dimuat"));
          }
          run();
        };
      });
      [].forEach.call(boxEl3.querySelectorAll("[data-x]"), function(el) {
        el.onclick = function() {
          var item2 = items3[+el.dataset.x];
          if (text3 !== item2) {
            text3 = item2;
            sync();
            return;
          }
          text3 = '';
          AndroidEngine.presetDelete(base, item2);
          items3 = items3.filter(function(item3) {
            return item3 !== item2;
          });
          sync("Preset dihapus");
        };
      });
      var pnEl2 = boxEl3.querySelector("#pn");
      boxEl3.querySelector('#ps').onclick = function() {
        var replaced = (pnEl2.value || '').trim().replace(/[\\\/:*?"<>|]/g, '_');
        if (!replaced) {
          sync("Ketik nama preset dulu");
          return;
        }
        if (AndroidEngine.presetPut(base, replaced, JSON.stringify({
          format: "gpmix-mobile-preset",
          version: 1,
          plugin: base,
          name: replaced,
          ST: state.presetSnap(value)
        }))) {
          if (items3.indexOf(replaced) < 0) {
            items3.push(replaced);
            items3.sort(function(a, b) {
              return a.toLowerCase() < b.toLowerCase() ? -1 : 1;
            });
          }
          sync("Preset tersimpan");
          if (state.say) {
            state.say("Preset " + replaced + (" tersimpan"));
          }
        } else {
          sync("Preset gagal disimpan");
        }
      };
      pnEl2.onkeydown = function(ev) {
        if (ev.key == "Enter") {
          boxEl3.querySelector("#ps").click();
        }
      };
    }
    boxEl2.addEventListener("pointerdown", function(ev) {
      if (ev.target === boxEl2) {
        run();
      }
    });
    boxEl3.addEventListener("keydown", function(ev) {
      if (ev.key == "Escape") {
        ev.stopPropagation();
        run();
      }
    });
    boxEl2.appendChild(boxEl3);
    document.body.appendChild(boxEl2);
    sync();
    var pnEl = boxEl3.querySelector("#pn");
    if (pnEl) {
      pnEl.focus();
    }
  };
  state.g = function(idx, value) {
    return state.ST[idx] === undefined ? value : state.ST[idx];
  };
  state.MH = {
    u: [],
    r: []
  };
  state.mhPush = function(value, value2, value3) {
    var now = Date.now(), uItem = state.MH.u[state.MH.u.length - 1];
    if (uItem && now - uItem.t < 30) {
      var filteredItem = uItem.e.filter(function(item2) {
        return item2.k == value;
      })[0];
      if (filteredItem) {
        filteredItem.v = value3;
      } else {
        uItem.e.push({
          k: value,
          o: value2,
          v: value3
        });
      }
      uItem.t = now;
    } else {
      if (uItem && uItem.e.length == 1 && uItem.e[0].k == value && now - uItem.t < 800) {
        uItem.e[0].v = value3;
        uItem.t = now;
      } else {
        state.MH.u.push({
          e: [{
            k: value,
            o: value2,
            v: value3
          }],
          t: now
        });
        if (state.MH.u.length > 100) {
          state.MH.u.shift();
        }
      }
    }
    state.MH.r = [];
    if (state.mhChange) {
      state.mhChange();
    }
  };
  state.mhClear = function() {
    state.MH.u = [];
    state.MH.r = [];
    if (state.mhChange) {
      state.mhChange();
    }
  };
  state.mhCan = function(value) {
    return (value ? state.MH.r : state.MH.u).length > 0;
  };
  state.mhUndo = function(value) {
    var pop = (value ? state.MH.r : state.MH.u).pop();
    if (!pop) {
      return false;
    }
    var e = value ? pop.e : pop.e.slice().reverse();
    state._mhOff = true;
    try {
      e.forEach(function(options) {
        state.p(options.k, value ? options.v : options.o);
      });
    } finally {
      state._mhOff = false;
    }
    (value ? state.MH.u : state.MH.r).push(pop);
    if (state.keepRedraw) {
      state.keepRedraw();
    }
    if (state.mhChange) {
      state.mhChange();
    }
    if (state.say) {
      state.say(value ? "Redo" : "Undo");
    }
    return true;
  };
  state.p = function(idx, value) {
    var stateItem = state.ST[idx];
    state.ST[idx] = value;
    state.save();
    if (!state._mhOff && !state.__origin && stateItem !== value && idx.indexOf("SET|") != 0) {
      state.mhPush(idx, stateItem, value);
    }
    if (state.hook) {
      state.hook('p', idx, value);
    }
  };
  state.byp = function(idx) {
    return !!state.BYP[idx];
  };
  state.setByp = function(idx, value) {
    state.BYP[idx] = value;
    state.save();
    if (state.hook) {
      state.hook("byp", idx, value);
    }
  };
  var boxEl = document.createElement("div");
  boxEl.setAttribute("aria-live", "polite");
  boxEl.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden";
  document.addEventListener("DOMContentLoaded", function() {
    document.body.appendChild(boxEl);
  });
  state.say = function(value) {
    boxEl.textContent = '';
    setTimeout(function() {
      boxEl.textContent = value;
    }, 30);
  };
  function compute4(text2) {
    return "<svg viewBox=\"0 0 340 130\">" + text2 + "</svg>";
  }
  function compute5(value, value2, value3, value4, value5, value6) {
    var text2 = '';
    for (var j = 0; j <= value5; j++) {
      var value7 = value + (value2 - value) * j / value5;
      text2 += "<line x1=\"" + value7 + "\" y1=\"" + value3 + "\" x2=\"" + value7 + "\" y2=\"" + value4 + ("\" stroke=\"#2a2a2f\"/>");
    }
    for (var k = 0; k <= value6; k++) {
      var value8 = value3 + (value4 - value3) * k / value6;
      text2 += "<line x1=\"" + value + "\" y1=\"" + value8 + '\x22 x2=\x22' + value2 + '\x22 y2=\x22' + value8 + ("\" stroke=\"#2a2a2f\"/>");
    }
    return text2;
  }
  function compute6(callback, value, value2, value3, value4, value5, value6) {
    var items3 = [];
    for (var j = 0; j <= 160; j++) {
      var value7 = value3 + (value4 - value3) * j / 160;
      items3.push((value + (value2 - value) * j / 160).toFixed(1) + ',' + callback(value7).toFixed(1));
    }
    var text2 = 'M' + items3.join(' L');
    return (value6 ? "<path d=\"" + text2 + ' L' + value2 + ",120 L" + value + (",120 Z\" fill=\"") + value6 + "\"/>" : '') + ("<path d=\"") + text2 + ("\" fill=\"none\" stroke=\"") + value5 + ("\" stroke-width=\"2\"/>");
  }
  function compute7(value, value2, value3, value4, value5) {
    return value4 + Math.log(value / value2) / Math.log(value3 / value2) * (value5 - value4);
  }
  function compute8(items3, value, value2, value3, value4, value5) {
    var text2 = '';
    items3.forEach(function(value6) {
      var value7 = compute7(value6, value, value2, value3, value4);
      text2 += "<line x1=\"" + value7 + ("\" y1=\"10\" x2=\"") + value7 + ("\" y2=\"118\" stroke=\"#2a2a2f\"/><text x=\"") + (value7 + 2) + "\" y=\"" + value5 + ("\" fill=\"#6a6a72\" font-size=\"8\">") + (value6 >= 1000 ? value6 / 1000 + 'k' : value6) + ("</text>");
    });
    return text2;
  }
  var state2 = state.G = {
    Comp: function(callback) {
      var value = callback("Threshold"), value2 = callback('Ratio'), value3 = callback('Knee'), temp = callback("Makeup");
      function compute9(value4) {
        var value5;
        if ((2) * (value4 - value) < -value3) {
          value5 = value4;
        } else {
          if ((2) * (value4 - value) > value3) {
            value5 = value + (value4 - value) / value2;
          } else {
            var value6 = value4 - value + value3 / 2;
            value5 = value4 + ((1) / value2 - 1) * value6 * value6 / ((2) * value3 || 1);
          }
        }
        return value5 + temp;
      }
      var compute10 = function(value4) {
        return 20 + (value4 + 60) / 60 * 300;
      }, compute11 = function(value4) {
        return 118 - (Math.max(-60, Math.min(6, value4)) + 60) / 66 * 108;
      };
      return compute4(compute5(20, 320, 10, 118, 6, 6) + ("<line x1=\"20\" y1=\"118\" x2=\"320\" y2=\"10\" stroke=\"#4a4a52\" stroke-dasharray=\"3 3\"/>") + compute6(function(value4) {
        return compute11(compute9(value4));
      }, 20, 320, -60, 0, "#70a0e0") + ("<line x1=\"") + compute10(value) + ("\" y1=\"10\" x2=\"") + compute10(value) + ("\" y2=\"118\" stroke=\"#e0c040\" stroke-dasharray=\"2 3\"/><text x=\"24\" y=\"22\" fill=\"#909098\" font-size=\"9\">Out dB</text><text x=\"290\" y=\"128\" fill=\"#909098\" font-size=\"9\">In dB</text>"));
    },
    Expander: function(callback) {
      var value = callback("Threshold"), value2 = callback("Ratio"), value3 = callback("Range");
      function compute9(value4) {
        return value4 >= value ? value4 : Math.max(value4 - value3, value + (value4 - value) * value2);
      }
      var compute10 = function(value4) {
        return 20 + (value4 + 80) / 80 * 300;
      }, compute11 = function(value4) {
        return 118 - (Math.max(-80, Math.min(0, value4)) + 80) / 80 * 108;
      };
      return compute4(compute5(20, 320, 10, 118, 8, 8) + ("<line x1=\"20\" y1=\"118\" x2=\"320\" y2=\"10\" stroke=\"#4a4a52\" stroke-dasharray=\"3 3\"/>") + compute6(function(value4) {
        return compute11(compute9(value4));
      }, 20, 320, -80, 0, "#70a0e0") + ("<line x1=\"") + compute10(value) + ("\" y1=\"10\" x2=\"") + compute10(value) + ("\" y2=\"118\" stroke=\"#e0c040\" stroke-dasharray=\"2 3\"/><text x=\"24\" y=\"22\" fill=\"#909098\" font-size=\"9\">Out dB</text><text x=\"290\" y=\"128\" fill=\"#909098\" font-size=\"9\">In dB</text>"));
    },
    Limiter: function(callback) {
      var temp = callback("Gain"), value = callback("Ceiling");
      function compute9(value2) {
        return Math.min(value2 + temp, value);
      }
      var compute10 = function(value2) {
        return 118 - (Math.max(-36, Math.min(6, value2)) + 36) / 42 * 108;
      };
      return compute4(compute5(20, 320, 10, 118, 6, 6) + ("<line x1=\"20\" y1=\"") + compute10(value) + ("\" x2=\"320\" y2=\"") + compute10(value) + ("\" stroke=\"#e04040\" stroke-dasharray=\"3 3\"/>") + compute6(function(value2) {
        return compute10(compute9(value2));
      }, 20, 320, -36, 0, "#70a0e0") + ("<text x=\"24\" y=\"") + (compute10(value) - 3) + ("\" fill=\"#e04040\" font-size=\"9\">Ceiling ") + value.toFixed(1) + (" dB</text>"));
    },
    'De-Esser': function(callback) {
      var value = callback("Frequency"), value2 = callback('Q'), value3 = callback("Threshold"), value4 = callback("Range");
      function compute9(value6) {
        var logValue = Math.log(value6 / value) / Math.log(2);
        return 60 + Math.exp(-logValue * logValue * value2 * 0.9) * 40 + (value6 > 3000 ? 15 : 0) - (value6 > 9000 ? (value6 - 9000) / 600 : 0);
      }
      var compute10 = function(value6) {
        return compute7(value6, 1000, 20000, 20, 320);
      }, value5 = 118 - (60 + value3) / 60 * 100;
      return compute4(compute8([1000, 3000, 6000, 10000], 1000, 20000, 20, 320, 128) + compute6(function(value6) {
        return 118 - Math.min(100, compute9(value6)) * 0.9;
      }, 20, 320, 1000, 20000, "#40c040", "#40c04022") + ("<rect x=\"") + (compute10(value) - 14) + ("\" y=\"10\" width=\"28\" height=\"108\" fill=\"#e04040\" opacity=\"") + (0.12 + value4 / 24 * 0.25) + ("\"/><line x1=\"") + compute10(value) + ("\" y1=\"10\" x2=\"") + compute10(value) + ("\" y2=\"118\" stroke=\"#e04040\" stroke-dasharray=\"2 3\"/><line x1=\"20\" y1=\"") + value5 + ("\" x2=\"320\" y2=\"") + value5 + ("\" stroke=\"#e0c040\" stroke-dasharray=\"2 3\"/><text x=\"24\" y=\"") + (value5 - 3) + ("\" fill=\"#e0c040\" font-size=\"9\">Thresh ") + value3.toFixed(1) + (" dB</text>"));
    },
    Denoise: function(callback) {
      var value = callback("Amount") / 100, text2 = '';
      for (var j = 0; j < 34; j++) {
        var value2 = 30 + Math.abs(Math.sin(j * 0.7)) * 50 + (j < 12 ? 25 : 0), value3 = 22 + Math.abs(Math.cos(j * 1.3)) * 14;
        text2 += "<rect x=\"" + (22 + j * 8.7) + '\x22 y=\x22' + (118 - value2) + ("\" width=\"6\" height=\"") + value2 + ("\" fill=\"#40c040\" opacity=\".8\"/><rect x=\"") + (22 + j * 8.7) + "\" y=\"" + (118 - value3) + ("\" width=\"6\" height=\"") + value3 + ("\" fill=\"#e04040\" opacity=\"") + 0.6 * (1 - value * 0.85) + "\"/>";
      }
      return compute4(text2 + ("<text x=\"24\" y=\"14\" fill=\"#909098\" font-size=\"9\">Sinyal (hijau) · noise (merah) berkurang saat Amount naik</text>"));
    },
    Multiband: function(callback, value) {
      var compute9 = function(value6) {
        return compute7(value6, 40, 10000, 20, 320);
      }, items3 = [20, compute9(callback("Low / Low-Mid")), compute9(callback("Low-Mid / Mid")), compute9(callback("Mid / High")), 320], names3 = ["Low", "LowMid", "Mid", 'High'], names4 = ["Low", "Low-Mid", "Mid", "High"], names5 = ["#e8963a", "#40c0a0", "#70a0e0", "#b080e0"], text2 = '';
      for (var j = 0; j < 4; j++) {
        var value2 = callback(names3[j] + (" Thresh")), value3 = callback(names3[j] + ' Ratio'), value4 = callback(names3[j] + " Gain"), value5 = (48 + value2) / 48 * 80 + 10, max = Math.max(8, 118 - value5 - value4 * 0.6);
        text2 += "<rect x=\"" + (items3[j] + 1) + "\" y=\"" + max + ("\" width=\"") + (items3[j + 1] - items3[j] - 2) + ("\" height=\"") + (118 - max) + ("\" fill=\"") + names5[j] + ("\" opacity=\"") + (value == j + 1 ? 0.55 : 0.28) + ("\"/><text x=\"") + (items3[j] + items3[j + 1]) / 2 + "\" y=\"" + (max + 14) + ("\" fill=\"#fff\" font-size=\"9\" text-anchor=\"middle\">") + names4[j] + ("</text><text x=\"") + (items3[j] + items3[j + 1]) / 2 + "\" y=\"" + (max + 25) + ("\" fill=\"#d8d8dc\" font-size=\"8\" text-anchor=\"middle\">") + value3.toFixed(1) + (":1</text>");
      }
      for (var k = 1; k < 4; k++) {
        text2 += "<line x1=\"" + items3[k] + ("\" y1=\"8\" x2=\"") + items3[k] + ("\" y2=\"118\" stroke=\"#fff\" stroke-dasharray=\"2 3\"/>");
      }
      return compute4(text2);
    },
    'Bass Booster': function(callback) {
      var compute9 = function(value3) {
        return compute7(value3, 20, 300, 20, 320);
      }, value = callback('Mode'), value2 = callback("Amount") / 100;
      function compute10(value3) {
        if (value == 1) {
          var logValue = Math.log(value3 / callback("Boost Freq")) / Math.log(2), value4 = callback("Boost Q");
          return value2 * Math.exp(-logValue * logValue * value4 * value4 * 1.6) * 80;
        }
        var logValue2 = Math.log(value3 / callback("Sub Freq")) / Math.log(2);
        return value2 * Math.exp(-logValue2 * logValue2 * 2) * 70 + value2 * 0.3 * Math.exp(-Math.pow(Math.log(value3 / callback("Source Freq")) / Math.log(2), 2) * 3) * 20;
      }
      return compute4(compute8([30, 60, 120, 250], 20, 300, 20, 320, 128) + ("<line x1=\"") + compute9(callback("Infrasonic Cut")) + ("\" y1=\"10\" x2=\"") + compute9(callback("Infrasonic Cut")) + ("\" y2=\"118\" stroke=\"#e04040\" stroke-dasharray=\"2 3\"/>") + compute6(function(value3) {
        return 112 - compute10(value3) - 8;
      }, 20, 320, 20, 300, "#40c040", "#40c04022"));
    },
    'Stereo Wider': function(callback) {
      var value = callback("Width") / 100, temp = callback("Mono"), value2 = temp ? 1 : Math.max(1, 70 * value);
      return compute4("<line x1=\"170\" y1=\"6\" x2=\"170\" y2=\"124\" stroke=\"#2a2a2f\"/><line x1=\"40\" y1=\"65\" x2=\"300\" y2=\"65\" stroke=\"#2a2a2f\"/><ellipse cx=\"170\" cy=\"65\" rx=\"" + Math.min(value2, 130) + "\" ry=\"" + (temp ? 55 : 50) + ("\" fill=\"#40c04022\" stroke=\"#40c040\" stroke-width=\"2\" transform=\"rotate(-45 170 65)\"/><text x=\"32\" y=\"16\" fill=\"#909098\" font-size=\"9\">L</text><text x=\"300\" y=\"16\" fill=\"#909098\" font-size=\"9\">R</text><text x=\"170\" y=\"126\" fill=\"#909098\" font-size=\"9\" text-anchor=\"middle\">Width ") + Math.round(callback("Width")) + ("%</text>"));
    },
    Megaphone: function(callback) {
      var value = callback("Low Cut"), value2 = callback("High Cut"), value3 = callback("Horn Freq"), value4 = callback("Resonance");
      function compute9(value5) {
        var value6 = 1 / (1 + Math.pow(value / value5, 4)), value7 = 1 / (1 + Math.pow(value5 / value2, 4)), value8 = 1 + value4 / 12 * 1.2 * Math.exp(-Math.pow(Math.log(value5 / value3) / Math.log(2), 2) * 6);
        return value6 * value7 * value8;
      }
      return compute4(compute8([200, 500, 1000, 2000, 5000], 100, 10000, 20, 320, 128) + compute6(function(value5) {
        return 112 - Math.min(1.8, compute9(value5)) * 55;
      }, 20, 320, 100, 10000, "#40c040", "#40c04022").replace(/(M[^"]*?)"/, "$1\""));
    },
    'Feedback Killer': function(callback) {
      var value = callback("Max Notches"), text2 = '', compute9 = function(value3) {
        return compute7(value3, 100, 10000, 20, 320);
      }, values = [320, 900, 1600, 2500, 3150, 4000, 5000, 6300, 8000, 400, 700, 2000];
      for (var j = 0; j < value; j++) {
        var text3 = compute9(values[j]), value2 = callback("Depth");
        text2 += "<line x1=\"" + text3 + ("\" y1=\"14\" x2=\"") + text3 + "\" y2=\"" + (14 + value2 * 3) + ("\" stroke=\"#e04040\" stroke-width=\"3\"/><circle cx=\"") + text3 + "\" cy=\"" + (14 + value2 * 3) + ("\" r=\"3\" fill=\"#e04040\"/>");
      }
      return compute4(compute8([200, 500, 1000, 2000, 5000], 100, 10000, 20, 320, 128) + ("<line x1=\"20\" y1=\"14\" x2=\"320\" y2=\"14\" stroke=\"#4a4a52\"/>") + text2 + ("<text x=\"24\" y=\"124\" fill=\"#909098\" font-size=\"9\">Notch (merah) muncul otomatis saat feedback terdeteksi</text>"));
    },
    Ducking: function(callback) {
      var temp = callback("Threshold"), value = callback("Range"), text2 = '', compute9 = function(value3) {
        return 118 - (value3 + 60) / 60 * 100;
      };
      for (var j = 0; j < 60; j++) {
        var flag = j > 14 && j < 38, value2 = flag ? -12 : -52, max = flag ? Math.max(-6 + value, -60) : -6;
        text2 += '';
      }
      var text3 = "M20," + compute9(-6) + " L110," + compute9(-6) + " L125," + compute9(-6 + value) + " L230," + compute9(-6 + value) + " L260," + compute9(-6) + " L320," + compute9(-6), text4 = "M20," + compute9(-50) + " L100," + compute9(-50) + " L110," + compute9(-14) + " L220," + compute9(-14) + " L230," + compute9(-50) + " L320," + compute9(-50);
      return compute4(compute5(20, 320, 10, 118, 6, 4) + ("<line x1=\"20\" y1=\"") + compute9(temp) + ("\" x2=\"320\" y2=\"") + compute9(temp) + ("\" stroke=\"#e0c040\" stroke-dasharray=\"2 3\"/><path d=\"") + text4 + ("\" fill=\"none\" stroke=\"#40c0a0\" stroke-width=\"2\"/><path d=\"") + text3 + ("\" fill=\"none\" stroke=\"#70a0e0\" stroke-width=\"2\"/><text x=\"24\" y=\"22\" fill=\"#40c0a0\" font-size=\"9\">Input key</text><text x=\"24\" y=\"33\" fill=\"#70a0e0\" font-size=\"9\">Channel ini turun ") + Math.abs(value).toFixed(0) + (" dB saat input key berbunyi</text>"));
    },
    'Hum Remover': function(callback) {
      var value = callback("Mains"), value2 = value == 0 ? 50 : 60, value3 = callback("Harmonics"), value4 = callback("Depth"), text2 = '', compute9 = function(value6) {
        return compute7(value6, 30, 1000, 20, 320);
      };
      for (var j = 1; j <= value3; j++) {
        var value5 = value2 * j;
        if (value5 > 1000) {
          break;
        }
        text2 += "<line x1=\"" + compute9(value5) + ("\" y1=\"10\" x2=\"") + compute9(value5) + '\x22 y2=\x22' + (10 + value4 * 1.6) + ("\" stroke=\"#e04040\" stroke-width=\"3\"/>");
      }
      return compute4(compute8([50, 100, 200, 500], 30, 1000, 20, 320, 128) + ("<line x1=\"20\" y1=\"10\" x2=\"320\" y2=\"10\" stroke=\"#4a4a52\"/>") + text2 + ("<text x=\"24\" y=\"124\" fill=\"#909098\" font-size=\"9\">Notch pada ") + value2 + (" Hz dan harmonik") + (value == 2 ? " (Auto)" : '') + ("</text>"));
    },
    Echo: function(callback) {
      var value = callback("Feedback") / 100, value2 = callback("Base") == 1 ? 375 : callback("Time"), text2 = '', value3 = 1, value4 = 0, min = Math.min(1, 260 / (value2 * 8));
      while (value4 < 8 && value3 > 0.04) {
        text2 += "<rect x=\"" + (24 + value4 * value2 * min * 0.9) + "\" y=\"" + (118 - value3 * 95) + ("\" width=\"6\" height=\"") + value3 * 95 + ("\" fill=\"") + (value4 ? "#e8963a" : "#70a0e0") + "\"/>";
        value3 *= value;
        value4++;
      }
      return compute4(text2 + ("<text x=\"24\" y=\"14\" fill=\"#909098\" font-size=\"9\">Ulangan echo · jarak = ") + Math.round(value2) + " ms" + (callback("Base") == 1 ? " (ikut tempo)" : '') + ("</text>"));
    },
    Reverb: function(callback) {
      var value = callback("Decay"), value2 = callback("Pre-Delay"), value3 = callback('Size') / 100, value4 = 20 + value2 / 200 * 60;
      return compute4(compute5(20, 320, 10, 118, 6, 4) + ("<path d=\"M20,118 L") + value4 + ",118 L" + value4 + ",20 Q" + (value4 + 80 * value3 + 40) + ',' + (60 + 10 / value) + ' ' + Math.min(320, value4 + value * 32 + 60) + (",118\" fill=\"#40c04022\" stroke=\"#40c040\" stroke-width=\"2\"/><text x=\"24\" y=\"14\" fill=\"#909098\" font-size=\"9\">Peluruhan · Decay ") + value.toFixed(1) + (" s · Pre-Delay ") + Math.round(value2) + (" ms</text>"));
    },
    Harm: function(callback) {
      var harmInfo = state.harmInfo, flag = false;
      if (!harmInfo) {
        flag = true;
        var now = Date.now() / 1000, values = [64, 67, 69, 72, 71, 67, 64, 62], value = values[Math.floor(now / 0.75) % 8];
        harmInfo = {
          root: 0,
          minor: false,
          auto: true,
          conf: 0.8,
          chord: -1,
          q: 0,
          music: true,
          voiced: true,
          midi: value,
          note: value,
          targets: [value + 4, value + 7, value - 3, value + 12],
          chroma: []
        };
      }
      var value2 = callback("Voices"), names3 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], names4 = ['', 'm', '7', "maj7", 'm7', "sus4", "dim"], value3 = 48, value4 = 84, values2 = [0, 2, 4, 5, 7, 9, 11], text2 = '', value5 = 16.363636363636363;
      function compute9(value6) {
        var floored = Math.floor((value6 - value3) / 12), value7 = ((value6 - value3) % 12 + 12) % 12, idx = values2.indexOf(value7);
        return idx >= 0 ? {
          x: 12 + (floored * 7 + idx) * value5,
          black: false
        } : {
          x: 12 + (floored * 7 + values2.indexOf(value7 - 1)) * value5 + value5 * 0.7,
          black: true
        };
      }
      for (var count = value3; count <= value4; count++) {
        var options = compute9(count);
        if (!options.black) {
          text2 += "<rect x=\"" + options.x + ("\" y=\"78\" width=\"") + (value5 - 1) + ("\" height=\"44\" fill=\"#2a2a2f\" stroke=\"#151517\"/>");
        }
      }
      for (var j = value3; j <= value4; j++) {
        var options2 = compute9(j);
        if (options2.black) {
          text2 += "<rect x=\"" + options2.x + ("\" y=\"78\" width=\"") + value5 * 0.6 + ("\" height=\"27\" fill=\"#151517\"/>");
        }
      }
      function run(value6, value7, value8, value9, value10) {
        if (value6 == null || value6 < 0) {
          return;
        } while (value6 < value3) {
          value6 += 12;
        } while (value6 > value4) {
          value6 -= 12;
        }
        var options3 = compute9(value6), value11 = options3.black ? value5 * 0.6 : value5 - 1, value12 = options3.black ? 78 : 78;
        text2 += "<rect x=\"" + options3.x + "\" y=\"" + (options3.black ? 78 : 78) + ("\" width=\"") + value11 + ("\" height=\"") + (options3.black ? 27 : 44) + ("\" fill=\"") + value7 + ("\" opacity=\".92\"/>");
        if (value8) {
          text2 += "<text x=\"" + (options3.x + value11 / 2) + "\" y=\"" + value9 + ("\" fill=\"") + (value10 || "#101012") + ("\" font-size=\"9\" text-anchor=\"middle\" font-weight=\"600\">") + value8 + ("</text>");
        }
      }
      if (harmInfo.voiced && harmInfo.note >= 0) {
        run(harmInfo.note, "#70a0e0", '', 0);
      }
      for (var k = 0; k < value2 && k < 4; k++) {
        var target = harmInfo.targets[k];
        if (target >= 0) {
          run(target, "#40c040", 'V' + (k + 1), 116);
        }
      }
      if (harmInfo.voiced && harmInfo.note >= 0) {
        var temp = compute9(((harmInfo.note - value3) % 12 + 12) % 12 + value3);
        text2 += "<text x=\"" + (12 + 11 * value5) + ("\" y=\"64\" fill=\"#70a0e0\" font-size=\"13\" text-anchor=\"middle\" font-weight=\"600\">") + names3[(harmInfo.note % 12 + 12) % 12] + (Math.floor(harmInfo.note / 12) - 1) + ("</text>");
      }
      var text3 = callback("Key Mode") == 1 ? harmInfo.root >= 0 ? "Key: " + names3[harmInfo.root] + (harmInfo.minor ? " minor" : " major") + (harmInfo.music ? " (musik)" : " (suara)") : "Key: mendengarkan musik..." : "Key: " + names3[callback("Key")] + (" (manual)"), text4 = harmInfo.chord >= 0 ? "  ·  Akor: " + names3[harmInfo.chord] + names4[Math.max(0, Math.min(6, harmInfo.q))] : '';
      return compute4(text2 + ("<text x=\"14\" y=\"16\" fill=\"#c8c8d0\" font-size=\"10\">") + text3 + text4 + ("</text><text x=\"14\" y=\"34\" fill=\"#909098\" font-size=\"9\">") + (harmInfo.voiced ? "Nada vokal (biru) dan voice harmoni (hijau) bergerak mengikuti nyanyian" : "Menunggu nyanyian...") + (flag ? "  [contoh]" : '') + ("</text>"));
    },
    Chorus: function(callback) {
      var value = callback("Rate"), value2 = callback("Depth") / 100, value3 = callback("Voices");
      var text2 = '';
      for (var j = 0; j < value3; j++) {
        text2 += compute6(function(value4) {
          return 65 + Math.sin(value4 * value * 0.9 + j * 1.6) * value2 * 42;
        }, 20, 320, 0, 6.2, ["#70a0e0", "#40c040", "#e8963a", "#b080e0"][j], null);
      }
      return compute4(text2 + ("<text x=\"24\" y=\"14\" fill=\"#909098\" font-size=\"9\">Modulasi tiap voice · Rate ") + value.toFixed(2) + (" Hz</text>"));
    }
  };
  state.EQ_BAND_COL = ["#e8963a", "#e0c040", "#40c0a0", "#70a0e0", "#b080e0", "#e06090"];
  state.mountEq = function(el, options) {
    var pl = options.pl || 'EQ', compute9 = function(value7) {
      return state.V(pl, value7);
    }, run = function(value7, value8) {
      state.set(pl, value7, value8);
    }, value = 360, value2 = 190, value3 = 26, value4 = 346, value5 = 14, value6 = 172, compute10 = function(value7) {
      return value3 + Math.log(value7 / 20) / Math.log(1000) * (value4 - value3);
    }, compute11 = function(value7) {
      return 20 * Math.pow(1000, (value7 - value3) / (value4 - value3));
    }, compute12 = function(value7) {
      return (value5 + value6) / 2 - value7 / 18 * ((value6 - value5) / 2);
    }, compute13 = function(value7) {
      return -((value7 - (value5 + value6) / 2) / ((value6 - value5) / 2)) * 18;
    };
    function compute14(value7) {
      var value8 = 0;
      for (var j = 1; j <= 6; j++) {
        if (!compute9('B' + j + " On")) {
          continue;
        }
        var value9 = compute9('B' + j + " Freq"), value10 = compute9('B' + j + " Gain"), value11 = compute9('B' + j + ' Q'), value12 = compute9('B' + j + " Shape"), logValue = Math.log(value7 / value9) / Math.log(2);
        if (value12 == 0) {
          value8 += value10 * Math.exp(-logValue * logValue * value11 * value11 * 1.2);
        } else {
          if (value12 == 1) {
            value8 += value10 / (1 + Math.exp(logValue * 3 * value11));
          } else {
            value8 += value10 / (1 + Math.exp(-logValue * 3 * value11));
          }
        }
      }
      return compute9("HP On") && (value8 -= Math.pow(Math.max(0, Math.log(compute9("HP Freq") / value7) / Math.log(2)), 1.2) * 6 * (compute9("HP Slope") + 1) / 2), compute9("LP On") && (value8 -= Math.pow(Math.max(0, Math.log(value7 / compute9("LP Freq")) / Math.log(2)), 1.2) * 6 * (compute9("LP Slope") + 1) / 2), value8 + compute9("Out Gain");
    }
    var text2 = "http://www.w3.org/2000/svg", elementNS = document.createElementNS(text2, "svg");
    elementNS.setAttribute("viewBox", "0 0 " + value + ' ' + value2);
    elementNS.style.touchAction = "none";
    elementNS.setAttribute("role", "group");
    elementNS.setAttribute("aria-label", "Grafik EQ, geser titik untuk mengubah Freq dan Gain");
    var text3 = '';
    [100, 1000, 10000].forEach(function(value7) {
      text3 += "<line x1=\"" + compute10(value7) + '\x22 y1=\x22' + value5 + "\" x2=\"" + compute10(value7) + "\" y2=\"" + value6 + ("\" stroke=\"#2a2a2f\"/><text x=\"") + (compute10(value7) + 2) + "\" y=\"" + (value2 - 4) + ("\" fill=\"#6a6a72\" font-size=\"9\">") + (value7 >= 1000 ? value7 / 1000 + 'k' : value7) + ("</text>");
    });
    [-12, -6, 0, 6, 12].forEach(function(item2) {
      text3 += "<line x1=\"" + value3 + "\" y1=\"" + compute12(item2) + "\" x2=\"" + value4 + '\x22 y2=\x22' + compute12(item2) + ("\" stroke=\"") + (item2 == 0 ? "#4a4a52" : "#2a2a2f") + ("\"/><text x=\"2\" y=\"") + (compute12(item2) + 3) + ("\" fill=\"#6a6a72\" font-size=\"8\">") + (item2 > 0 ? '+' : '') + item2 + ("</text>");
    });
    elementNS.innerHTML = text3 + ("<path id=\"eqf\" fill=\"#40c04022\"/><path id=\"eqc\" fill=\"none\" stroke=\"#40c040\" stroke-width=\"2\"/><g id=\"eqn\"></g><g id=\"eqr\"></g>");
    el.appendChild(elementNS);
    var eqnEl = elementNS.querySelector("#eqn"), eqrEl = elementNS.querySelector("#eqr"), eqfEl = elementNS.querySelector("#eqf"), eqcEl = elementNS.querySelector("#eqc"), names3 = ['HP', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'LP'], state3 = {};
    names3.forEach(function(item2, index) {
      var elementNS2 = document.createElementNS(text2, 'g');
      elementNS2.setAttribute("data-id", item2);
      elementNS2.setAttribute("tabindex", '0');
      elementNS2.setAttribute("role", "slider");
      elementNS2.setAttribute("aria-label", item2 == 'HP' ? "Filter HP" : item2 == 'LP' ? "Filter LP" : "Band " + item2.slice(1));
      elementNS2.innerHTML = "<circle class=\"hit\" r=\"22\" fill=\"transparent\"/>" + (item2 == 'HP' || item2 == 'LP' ? "<rect class=\"v\" x=\"-6\" y=\"-6\" width=\"12\" height=\"12\" rx=\"2\" stroke=\"#fff\" stroke-width=\"1\"/>" : "<circle class=\"v\" r=\"7\" stroke=\"#fff\" stroke-width=\"1\"/>");
      eqnEl.appendChild(elementNS2);
      state3[item2] = elementNS2;
    });
    function compute15(items4) {
      if (items4 == 'HP') {
        return {
          x: compute10(compute9("HP Freq")),
          y: compute12(0),
          on: compute9("HP On")
        };
      }
      if (items4 == 'LP') {
        return {
          x: compute10(compute9("LP Freq")),
          y: compute12(0),
          on: compute9("LP On")
        };
      }
      var part = items4.slice(1);
      return {
        x: compute10(compute9('B' + part + ' Freq')),
        y: compute12(compute9('B' + part + " On") ? compute9('B' + part + " Gain") : 0),
        on: compute9('B' + part + " On")
      };
    }
    var sel = options.getSel ? options.getSel() : 1, items3 = null;
    function render() {
      var items4 = [], text4 = '';
      for (var j = 0; j <= 200; j++) {
        var value7 = 20 * Math.pow(1000, j / 200), value8 = compute12(Math.max(-18, Math.min(18, compute14(value7))));
        items4.push((value3 + (value4 - value3) * j / 200).toFixed(1) + ',' + value8.toFixed(1));
      }
      text4 = 'M' + items4.join(' L');
      eqcEl.setAttribute('d', text4);
      eqfEl.setAttribute('d', text4 + ' L' + value4 + ',' + compute12(0) + ' L' + value3 + ',' + compute12(0) + ' Z');
      sel = options.getSel ? options.getSel() : sel;
      names3.forEach(function(item2, index) {
        var options4 = compute15(item2), el2 = state3[item2], vEl = el2.querySelector('.v');
        el2.setAttribute("transform", "translate(" + options4.x + ',' + options4.y + ')');
        var text6 = item2 == 'HP' || item2 == 'LP' ? "#b0b0b8" : state.EQ_BAND_COL[+item2.slice(1) - 1];
        vEl.setAttribute('fill', options4.on ? text6 : "#1a1a1e");
        vEl.setAttribute("stroke", options4.on ? "#fff" : text6);
        vEl.setAttribute("stroke-width", sel == index ? 3 : 1.5);
        if (item2 == 'HP' || item2 == 'LP') {} else {
          vEl.setAttribute('r', sel == index ? 9 : 7);
        }
        el2.setAttribute("aria-valuetext", item2 + (options4.on ? '' : " mati"));
      });
      var items5 = items3 || names3[sel], options3 = compute15(items5);
      if (items3 !== null || true) {
        var text5 = '';
        if (items3) {
          var value7 = items5 == 'HP' ? compute9("HP Freq") : items5 == 'LP' ? compute9("LP Freq") : compute9('B' + items5.slice(1) + " Freq");
          text5 = (value7 >= 1000 ? (value7 / 1000).toFixed(2) + ' kHz' : Math.round(value7) + " Hz") + (items5[0] == 'B' ? '  ' + (compute9('B' + items5.slice(1) + " Gain") >= 0 ? '+' : '') + compute9('B' + items5.slice(1) + " Gain").toFixed(1) + (" dB  Q ") + compute9('B' + items5.slice(1) + ' Q').toFixed(2) : '');
          var max = Math.max(4, Math.min(value - 170, options3.x - 70)), max2 = Math.max(16, options3.y - 34);
          eqrEl.innerHTML = "<rect x=\"" + max + "\" y=\"" + (max2 - 12) + ("\" width=\"166\" height=\"17\" rx=\"4\" fill=\"#101014\" stroke=\"#70a0e0\"/><text x=\"") + (max + 83) + "\" y=\"" + max2 + ("\" fill=\"#fff\" font-size=\"10\" text-anchor=\"middle\">") + text5 + ("</text>");
        } else {
          eqrEl.innerHTML = '';
        }
      }
    }
    function compute16(ev) {
      var rect = elementNS.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) / rect.width * value,
        y: (ev.clientY - rect.top) / rect.height * value2
      };
    }
    var state4 = {}, options2 = null;
    elementNS.addEventListener("pointerdown", function(ev) {
      elementNS.setPointerCapture(ev.pointerId);
      state4[ev.pointerId] = compute16(ev);
      var len = Object.keys(state4).length;
      if (len == 2 && items3 && items3[0] == 'B') {
        var keys = Object.keys(state4), options3 = state4[keys[0]], j = state4[keys[1]];
        options2 = {
          d: Math.hypot(options3.x - j.x, options3.y - j.y),
          q: compute9('B' + items3.slice(1) + ' Q')
        };
        return;
      }
      var closest = ev.target.closest("[data-id]");
      if (closest) {
        items3 = closest.getAttribute("data-id");
        var idx = names3.indexOf(items3);
        if (options.onSel) {
          options.onSel(idx);
        }
        if (items3[0] == 'B' && !compute9('B' + items3.slice(1) + " On")) {
          run('B' + items3.slice(1) + ' On', 1);
        }
        if (items3 == 'HP' && !compute9("HP On")) {
          run("HP On", 1);
        }
        if (items3 == 'LP' && !compute9("LP On")) {
          run('LP On', 1);
        }
      } else {
        var options4 = compute16(ev), text4 = null;
        for (var j = 1; j <= 6; j++) {
          if (!compute9('B' + j + " On")) {
            text4 = j;
            break;
          }
        }
        if (text4) {
          run('B' + text4 + " On", 1);
          run('B' + text4 + " Freq", Math.max(20, Math.min(20000, compute11(options4.x))));
          run('B' + text4 + " Gain", Math.max(-18, Math.min(18, compute13(options4.y))));
          items3 = 'B' + text4;
          if (options.onSel) {
            options.onSel(text4);
          }
        }
      }
      render();
      if (options.onChange) {
        options.onChange();
      }
    });
    elementNS.addEventListener("pointermove", function(ev) {
      if (!state4[ev.pointerId]) {
        return;
      }
      state4[ev.pointerId] = compute16(ev);
      var len = Object.keys(state4).length;
      if (options2 && len >= 2 && items3 && items3[0] == 'B') {
        var keys = Object.keys(state4), options3 = state4[keys[0]], part = state4[keys[1]], hypot = Math.hypot(options3.x - part.x, options3.y - part.y);
        run('B' + items3.slice(1) + ' Q', Math.max(0.1, Math.min(10, options2.q * hypot / options2.d)));
        render();
        if (options.onChange) {
          options.onChange();
        }
        return;
      }
      if (!items3 || len > 1) {
        return;
      }
      var options4 = compute16(ev), max = Math.max(20, Math.min(20000, compute11(options4.x)));
      if (items3 == 'HP') {
        run("HP Freq", Math.max(20, Math.min(1000, max)));
      } else {
        if (items3 == 'LP') {
          run("LP Freq", Math.max(1000, Math.min(20000, max)));
        } else {
          var part = items3.slice(1);
          run('B' + part + " Freq", max);
          run('B' + part + " Gain", Math.max(-18, Math.min(18, compute13(options4.y))));
        }
      }
      render();
      if (options.onChange) {
        options.onChange();
      }
    });
    function onPointerup(ev) {
      delete state4[ev.pointerId];
      if (Object.keys(state4).length < 2) {
        options2 = null;
      }
      if (!Object.keys(state4).length) {
        items3 = null;
        render();
        if (options.onChange) {
          options.onChange();
        }
      }
    }
    elementNS.addEventListener("pointerup", onPointerup);
    elementNS.addEventListener("pointercancel", onPointerup);
    elementNS.addEventListener("keydown", function(ev) {
      var closest = ev.target.closest("[data-id]");
      if (!closest) {
        return;
      }
      var attr = closest.getAttribute("data-id"), key = ev.key, flag = false, value7 = ev.shiftKey ? 6 : 1;
      if (options.onSel) {
        options.onSel(names3.indexOf(attr));
      }
      var text4 = attr == 'HP' ? "HP Freq" : attr == 'LP' ? "LP Freq" : 'B' + attr.slice(1) + ' Freq', text5 = 'B' + attr.slice(1) + " Gain", text6 = 'B' + attr.slice(1) + ' Q', value8 = attr == 'HP' ? 20 : attr == 'LP' ? 1000 : 20, value9 = attr == 'HP' ? 1000 : 20000;
      if (key == "ArrowRight" || key == "ArrowLeft") {
        run(text4, Math.max(value8, Math.min(value9, compute9(text4) * Math.pow(1.02, (key == "ArrowRight" ? 1 : -1) * value7))));
        flag = true;
      } else {
        if ((key == "ArrowUp" || key == "ArrowDown") && attr[0] == 'B') {
          run(text5, Math.max(-18, Math.min(18, compute9(text5) + (key == "ArrowUp" ? 0.5 : -0.5) * value7)));
          flag = true;
        } else {
          if ((key == '+' || key == '-') && attr[0] == 'B') {
            run(text6, Math.max(0.1, Math.min(10, compute9(text6) * (key == '+' ? 1.1 : 0.9))));
            flag = true;
          } else {
            if (key == 'Enter' || key == ' ') {
              var text7 = attr == 'HP' ? "HP On" : attr == 'LP' ? "LP On" : 'B' + attr.slice(1) + " On";
              run(text7, compute9(text7) ? 0 : 1);
              flag = true;
            }
          }
        }
      }
      if (flag) {
        ev.preventDefault();
        render();
        state.say(attr + ' ' + Math.round(compute9(text4)) + " Hz" + (attr[0] == 'B' ? ', ' + compute9(text5).toFixed(1) + (" dB, Q ") + compute9(text6).toFixed(2) : ''));
        if (options.onChange) {
          options.onChange();
        }
      }
    });
    elementNS.addEventListener("wheel", function(ev) {
      var closest = ev.target.closest("[data-id]");
      if (!closest) {
        return;
      }
      var attr = closest.getAttribute("data-id");
      if (attr[0] != 'B') {
        return;
      }
      ev.preventDefault();
      var part = attr.slice(1);
      run('B' + part + ' Q', Math.max(0.1, Math.min(10, compute9('B' + part + ' Q') * (ev.deltaY < 0 ? 1.1 : 0.9))));
      render();
      if (options.onChange) {
        options.onChange();
      }
    },  {
      passive: false
    });
    render();
    return {
      update: render,
      el: elementNS
    };
  };
  state.harmLayout = function(el, items3, options) {
    var pl = options.pl, V = options.V, compute9 = function(value) {
      return state.tr ? state.tr(value) : value;
    }, build = function(value) {
      var divEl = document.createElement("div");
      divEl.innerHTML = value;
      return divEl.firstElementChild;
    };
    var run = function(value, value2) {
      state.set(pl, value, value2);
      options.changed();
    }, run2 = function(callback) {
      options.refresh.push(callback);
      callback();
    };
    delete state._init[pl];
    state.ensure(pl);
    var el2 = build("<div class=\"hm\"><div></div><div></div></div>"), childrenItem = el2.children[0], childrenItem2 = el2.children[1], compute10 = function(el9, text2) {
      var el10 = build("<div class=\"hc\" role=\"group\" aria-label=\"" + text2 + "\"><h4>" + text2 + ("</h4></div>"));
      el9.appendChild(el10);
      return el10;
    }, compute11 = function(el9, text2) {
      var el10 = build("<div class=\"hl" + (text2 ? ' ' + text2 : '') + ("\"></div>"));
      return el9.appendChild(el10), el10;
    }, render = function(el9, idx) {
      var el10 = items3[idx];
      el10.style.minWidth = '0';
      return el10.style.width = '', el9.appendChild(el10), el10;
    }, temp = compute10(childrenItem, "INPUT"), temp2 = compute11(temp);
    render(temp2, "Range").classList.add("wide");
    render(temp2, 'Gate').classList.add("side");
    var temp3 = compute10(childrenItem, "HARMONY"), el3 = compute11(temp3), el4 = build("<div class=\"hw\"></div>");
    el3.appendChild(el4);
    render(el4, "Mode");
    var el5 = compute11(el4);
    render(el5, "Key Mode").classList.add('km');
    ["Key", 'Scale'].forEach(function(text2) {
      var temp6 = null;
      state.PL.Harm.pages[0].g.forEach(function(item2) {
        item2[1].forEach(function(item3) {
          if (item3.n == text2) {
            temp6 = item3;
          }
        });
      });
      var selectEl = document.createElement("select");
      selectEl.setAttribute("aria-label", text2);
      selectEl.title = text2;
      temp6.o.forEach(function(item2, index) {
        var optionEl = document.createElement("option");
        optionEl.value = index;
        optionEl.textContent = item2;
        selectEl.appendChild(optionEl);
      });
      selectEl.onchange = function() {
        run(text2, +selectEl.value);
        state.say(text2 + ' ' + temp6.o[+selectEl.value]);
      };
      if (text2 == "Scale") {
        selectEl.className = 'sc';
      }
      el5.appendChild(selectEl);
      items3[text2] = selectEl;
      run2(function() {
        selectEl.value = V(text2) | 0;
      });
    });
    render(el3, "Chord Resp").classList.add("side");
    var el6 = compute10(childrenItem2, "VOICES"), el7 = compute11(el6);
    el7.appendChild(build("<span class=\"hlb\">COUNT</span>"));
    var el8 = build("<div class=\"hsw\" role=\"radiogroup\" aria-label=\"Voices\"></div>");
    el7.appendChild(el8);
    var mapped = [1, 2, 3, 4].map(function(value) {
      var el9 = build("<button role=\"radio\">" + value + ("</button>"));
      el9.title = "Voices: " + value;
      el9.onclick = function() {
        run("Voices", value);
        state.say("Voices " + value);
      };
      return el9.onkeydown = function(ev) {
        var stateItem = {
          ArrowRight: 1,
          ArrowDown: 1,
          ArrowLeft: -1,
          ArrowUp: -1
        }[ev.key];
        if (stateItem) {
          ev.preventDefault();
          var max = Math.max(1, Math.min(4, value + stateItem));
          mapped[max - 1].focus();
          mapped[max - 1].click();
        }
      }, el8.appendChild(el9), el9;
    });
    el6.appendChild(build("<div class=\"vh\" aria-hidden=\"true\"><span></span><span>INTERVAL</span><span>LEVEL</span><span>PAN</span></div>"));
    var compute12 = function(value) {
      return value == 2 ? "2nd" : value == 3 ? '3rd' : value + 'th';
    }, compute13 = function(value, value2) {
      if (value == 1) {
        return value2 == 0 ? "Same note" : "Chord tone " + (value2 > 0 ? '+' : '') + value2;
      }
      if (value2 == 0) {
        return "Unison";
      }
      var distance = Math.abs(value2), text2 = value2 > 0 ? " above" : " below";
      if (value == 2) {
        var names4 = ["Unison", "Min 2nd", "Maj 2nd", "Min 3rd", "Maj 3rd", "Perfect 4th", "Tritone", "Perfect 5th", "Min 6th", "Maj 6th", "Min 7th", "Maj 7th", "Octave"];
        return (distance <= 12 ? names4[distance] : names4[distance - 12] + " + oct") + text2;
      }
      return (distance % 7 == 0 ? distance == 7 ? "Octave" : distance / 7 + (" octaves") : compute12(distance + 1)) + text2;
    }, names3 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], items4 = [], items5 = [];
    [1, 2, 3, 4].forEach(function(value) {
      var el9 = build("<div class=\"vr\" role=\"group\" aria-label=\"Voice " + value + ("\"><div class=\"vn\"><b>V") + value + ("</b><div class=\"ms\"><button class=\"m\">M</button><button class=\"s\">S</button></div></div><div class=\"st\"><div class=\"sr\"><button class=\"dn\">&minus;</button><button class=\"iv\"></button><button class=\"up\">+</button></div><small><span></span><i></i></small></div></div>"));
      [['.m', " Mute", "Mute voice "], ['.s', " Solo", "Solo voice "]].forEach(function(item2) {
        var onEl = el9.querySelector(item2[0]), text3 = 'V' + value + item2[1];
        onEl.setAttribute("aria-label", item2[2] + value);
        onEl.title = item2[2] + value;
        onEl.onclick = function() {
          var value2 = V(text3) ? 0 : 1;
          run(text3, value2);
          state.say(item2[2] + value + (value2 ? " on" : " off"));
        };
        run2(function() {
          var isV = !!V(text3);
          onEl.classList.toggle('on', isV);
          onEl.setAttribute("aria-pressed", isV ? "true" : "false");
        });
      });
      var text2 = 'V' + value + (" Interval"), ivEl = el9.querySelector(".iv"), dnEl = el9.querySelector(".dn"), upEl = el9.querySelector(".up"), labelEl = el9.querySelector("small span"), render2 = function() {
        var rounded = Math.round(V(text2));
        ivEl.textContent = (rounded > 0 ? '+' : '') + rounded;
        labelEl.textContent = compute13(V("Mode") | 0, rounded);
        ivEl.setAttribute("aria-label", text2 + ' ' + ivEl.textContent + ', ' + labelEl.textContent + ': ' + compute9("ketuk untuk ketik angka"));
      }, render3 = function(value2) {
        run(text2, Math.max(-24, Math.min(24, Math.round(value2))));
        render2();
        state.say(text2 + ' ' + ivEl.textContent + ', ' + labelEl.textContent);
      };
      dnEl.setAttribute("aria-label", text2 + ' ' + compute9("nada turun"));
      upEl.setAttribute("aria-label", text2 + ' ' + compute9("nada naik"));
      dnEl.title = text2 + ' ' + compute9("nada turun");
      upEl.title = text2 + ' ' + compute9("nada naik");
      dnEl.onclick = function() {
        render3(V(text2) - 1);
      };
      upEl.onclick = function() {
        render3(V(text2) + 1);
      };
      ivEl.title = text2 + ': ' + compute9("ketuk untuk ketik angka");
      ivEl.onclick = function() {
        state.askValue(ivEl, Math.round(V(text2)), -24, 24, '', render3);
      };
      ivEl.onkeydown = function(ev) {
        var stateItem = {
          ArrowUp: 1,
          ArrowRight: 1,
          ArrowDown: -1,
          ArrowLeft: -1
        }[ev.key];
        if (stateItem) {
          ev.preventDefault();
          render3(V(text2) + stateItem);
        }
      };
      run2(render2);
      items4.push(el9.querySelector("small i"));
      render(el9, 'V' + value + " Level");
      render(el9, 'V' + value + " Pan");
      items5.push(el9);
      el6.appendChild(el9);
    });
    run2(function() {
      var value = V("Voices") | 0;
      mapped.forEach(function(onEl, index) {
        var flag = index + 1 === value;
        onEl.classList.toggle('on', flag);
        onEl.setAttribute("aria-checked", flag ? "true" : "false");
        onEl.tabIndex = flag ? 0 : -1;
      });
      items5.forEach(function(dimEl, index) {
        dimEl.classList.toggle('dim', index >= value);
      });
    });
    if (items3.Dry) {
      var temp4 = compute11(compute10(childrenItem, "OUTPUT"));
      render(temp4, "Dry");
      render(temp4, "Harmony");
    }
    var temp5 = compute11(compute10(childrenItem2, "TONE"), "tone");
    ["Pitch Lock", "Glide", "Humanize", "Formant", "Consonants"].forEach(function(value) {
      render(temp5, value);
    });
    el.innerHTML = '';
    el.appendChild(el2);
    var timer = setInterval(function() {
      if (!document.body.contains(el2)) {
        clearInterval(timer);
        return;
      }
      var harmInfo = state.harmInfo;
      items4.forEach(function(el9, idx) {
        var target = harmInfo && harmInfo.voiced && idx < (V("Voices") | 0) ? harmInfo.targets[idx] : -1, floored = target >= 0 ? names3[target % 12] + (Math.floor(target / 12) - 1) : '';
        if (el9.textContent !== floored) {
          el9.textContent = floored;
        }
      });
    }, 150);
  };
  state.mountEditor = function(el, items3, options) {
    options = options || {};
    var baseResult = state.base(items3), defOf = state.defOf(items3), index = 0, compute9 = function(value) {
      return state.V(items3, value);
    };
    if (defOf && defOf.dropMix && items3.indexOf('@') < 0) {
      defOf = Object.assign({}, defOf,  {
        aux: true,
        pages: defOf.pages.map(function(page) {
          return {
            n: page.n,
            g: page.g.map(function(item2) {
              return [item2[0], item2[1].filter(function(item3) {
                return item3.n != "Mix";
              })];
            }).filter(function(item2) {
              return item2[1].length;
            })
          };
        })
      });
    }
    if (defOf && defOf.auxDf && items3.indexOf('@') < 0) {
      defOf = Object.assign({}, defOf,  {
        pages: defOf.pages.map(function(page) {
          return {
            n: page.n,
            g: page.g.map(function(item2) {
              return [item2[0], item2[1].map(function(item3) {
                return defOf.auxDf[item3.n] !== undefined ? Object.assign({}, item3,  {
                  df: defOf.auxDf[item3.n]
                }) : item3;
              })];
            })
          };
        })
      });
    }
    el.innerHTML = '';
    var boxEl2 = document.createElement("div");
    boxEl2.className = 'etb';
    el.appendChild(boxEl2);
    var compute10 = function(value) {
      return state.tr ? state.tr(value) : value;
    }, buttonEl = document.createElement("button"), buttonEl2 = document.createElement("button"), el2 = null;
    buttonEl.textContent = '\u21B6 ' + compute10("Urungkan");
    buttonEl.title = compute10("Urungkan perubahan terakhir (Ctrl+Z)");
    buttonEl.setAttribute("aria-label", compute10("Urungkan"));
    buttonEl2.textContent = compute10('Ulangi') + ' \u21B7';
    buttonEl2.title = compute10("Ulangi perubahan (Ctrl+Shift+Z)");
    buttonEl2.setAttribute("aria-label", compute10("Ulangi"));
    boxEl2.appendChild(buttonEl);
    boxEl2.appendChild(buttonEl2);
    if (state.presetOK()) {
      el2 = document.createElement("button");
      el2.textContent = compute10("Preset");
      el2.title = compute10("Simpan atau muat preset plugin ini");
      el2.setAttribute("aria-label", compute10('Preset'));
      el2.setAttribute("aria-haspopup", "dialog");
      boxEl2.appendChild(el2);
    }
    function tick() {
      var canUndo = state.canUndo(items3), canUndoResult = state.canUndo(items3, true);
      buttonEl.disabled = !canUndo;
      buttonEl2.disabled = !canUndoResult;
      buttonEl.setAttribute("aria-disabled", canUndo ? "false" : "true");
      buttonEl2.setAttribute("aria-disabled", canUndoResult ? "false" : 'true');
    }
    var boxEl3 = document.createElement("div");
    boxEl3.className = "gph";
    el.appendChild(boxEl3);
    if (baseResult == "Denoise" && state.noDenoiseGraph) {
      boxEl3.style.display = "none";
    }
    var boxEl4 = document.createElement("div");
    boxEl4.className = "badges";
    el.appendChild(boxEl4);
    var boxEl5 = document.createElement("div");
    boxEl5.className = 'pg';
    el.appendChild(boxEl5);
    var boxEl6 = document.createElement("div");
    el.appendChild(boxEl6);
    var mountEq = null, state3 = {};
    function render() {
      if (mountEq) {
        mountEq.update();
        return;
      }
      if (state.G[baseResult]) {
        boxEl3.innerHTML = state.G[baseResult](compute9, index);
      }
    }
    if (defOf.touch) {
      mountEq = state.mountEq(boxEl3,  {
        pl: items3,
        getSel: function() {
          return index;
        },
        onSel: function(value) {
          index = value;
          build3();
          build();
        },
        onChange: function() {
          run();
        }
      });
    }
    var items4 = [];
    function run() {
      items4.forEach(function(callback) {
        callback();
      });
      if (defOf.dim) {
        defOf.dim(state3, compute9);
      }
    }
    function build() {
      boxEl5.innerHTML = '';
      if (defOf.pages.length > 1) {
        defOf.pages.forEach(function(page, index2) {
          var divEl = document.createElement("div");
          divEl.textContent = page.n;
          if (index2 == index) {
            divEl.className = 'on';
          }
          divEl.onclick = function() {
            index = index2;
            build3();
            build();
            render();
          };
          boxEl5.appendChild(divEl);
        });
      }
    }
    function build2() {
      boxEl4.innerHTML = '';
      if (defOf.aux) {
        boxEl4.insertAdjacentHTML("beforeend", "<span class=\"bdg g\">100% wet</span>");
      }
      (options.badges || []).forEach(function(badge) {
        var labelEl = document.createElement("span");
        labelEl.className = "bdg";
        labelEl.innerHTML = "<i></i><b style=\"font-weight:400\"></b>";
        labelEl.setAttribute("data-live", '1');
        labelEl._f = badge;
        boxEl4.appendChild(labelEl);
      });
      render2();
    }
    function render2() {
      [].forEach.call(boxEl4.querySelectorAll("[data-live]"), function(el3) {
        el3.querySelector('b').textContent = el3._f(compute9);
      });
    }
    var timer = setInterval(function() {
      if (!document.body.contains(el)) {
        clearInterval(timer);
        return;
      }
      render2();
    }, 900);
    if (state.GLIVE && state.GLIVE[baseResult]) {
      var timer2 = setInterval(function() {
        if (!document.body.contains(el)) {
          clearInterval(timer2);
          return;
        }
        render();
      }, 150);
    }
    function build3() {
      boxEl6.innerHTML = '';
      items4 = [];
      state3 = {};
      defOf.pages[index].g.forEach(function(item2) {
        boxEl6.insertAdjacentHTML("beforeend", "<div class=\"grp\">" + item2[0] + "</div>");
        var divEl = document.createElement('div');
        divEl.className = 'pr';
        boxEl6.appendChild(divEl);
        item2[1].forEach(function(options2) {
          var boxEl7 = document.createElement("div");
          boxEl7.className = 'p';
          var isK = options2.k == 'e' && options2.n == "Learn" && baseResult == "Denoise", isK2 = options2.k == 'e' && options2.o.length == 2 && options2.o[0] == "Off", isK3 = options2.k == 'e' && (options2.n == "Latency" && baseResult == "Denoise" || baseResult == "Harm" && options2.n == "Range" || /(^| )Mode$/.test(options2.n));
          if (isK3) {
            (function() {
              var compute11 = function(value) {
                return state.tr ? state.tr(value) : value;
              };
              boxEl7.style.minWidth = "260px";
              boxEl7.style.width = "100%";
              boxEl7.style.touchAction = "manipulation";
              boxEl7.innerHTML = "<div class=\"lsg\" role=\"radiogroup\"></div><span>" + options2.n + ("</span>");
              var lsgEl = boxEl7.querySelector(".lsg");
              lsgEl.setAttribute("aria-label", options2.n);
              var mapped = options2.o.map(function(item3, idx) {
                var labelEl = document.createElement("span");
                labelEl.textContent = compute11(item3);
                labelEl.title = options2.n + ': ' + compute11(item3);
                labelEl.setAttribute("role", "radio");
                lsgEl.appendChild(labelEl);
                var run5 = function() {
                  if (idx !== (compute9(options2.n) | 0)) {
                    state.set(items3, options2.n, idx);
                    run();
                    render();
                    if (options.onChange) {
                      options.onChange();
                    }
                  }
                  toggle3();
                  state.say(options2.n + ' ' + compute11(options2.o[idx]));
                };
                return labelEl.onclick = run5, labelEl.onkeydown = function(ev) {
                  var stateItem = {
                    ArrowRight: 1,
                    ArrowDown: 1,
                    ArrowLeft: -1,
                    ArrowUp: -1
                  }[ev.key];
                  if (ev.key == ' ' || ev.key == "Enter") {
                    ev.preventDefault();
                    run5();
                  } else {
                    if (stateItem) {
                      ev.preventDefault();
                      var max = Math.max(0, Math.min(options2.o.length - 1, idx + stateItem));
                      mapped[max].focus();
                      mapped[max].click();
                    }
                  }
                }, labelEl;
              }), toggle3 = function() {
                var value = compute9(options2.n) | 0;
                mapped.forEach(function(onEl, index2) {
                  var flag = index2 === value;
                  onEl.classList.toggle('on', flag);
                  onEl.setAttribute("aria-checked", flag ? 'true' : "false");
                  onEl.tabIndex = flag ? 0 : -1;
                });
              };
              toggle3();
              items4.push(toggle3);
            }
            ());
          } else {
            if (options2.k == 'e' && !isK && !isK2) {
              (function() {
                boxEl7.innerHTML = state.knob(46, true) + ("<span class=\"pv\"></span><span>") + options2.n + ("</span>");
                var pvEl = boxEl7.querySelector(".pv"), svgEl2 = boxEl7.querySelector("svg"), len = options2.o.length, drawer2 = state.drawer(svgEl2, function() {
                  return len > 1 ? Math.round((compute9(options2.n) | 0) / (len - 1) * 100) : 0;
                });
                svgEl2.tabIndex = 0;
                svgEl2.setAttribute("role", "slider");
                svgEl2.setAttribute("aria-label", options2.n);
                svgEl2.setAttribute("aria-valuemin", '0');
                svgEl2.setAttribute("aria-valuemax", String(len - 1));
                var compute11 = function(value3) {
                  return state.tr ? state.tr(value3) : value3;
                }, render4 = function() {
                  var max = Math.max(0, Math.min(len - 1, compute9(options2.n) | 0));
                  pvEl.textContent = compute11(options2.o[max]);
                  drawer2();
                  svgEl2.setAttribute("aria-valuenow", String(max));
                  svgEl2.setAttribute("aria-valuetext", compute11(options2.o[max]));
                }, run5 = function(key, value3) {
                  key = Math.max(0, Math.min(len - 1, key));
                  if (key !== (compute9(options2.n) | 0)) {
                    state.set(items3, options2.n, key);
                    run();
                    render();
                    if (options.onChange) {
                      options.onChange();
                    }
                  }
                  render4();
                  if (value3) {
                    state.say(options2.n + ' ' + compute11(options2.o[key]));
                  }
                }, value, value2;
                svgEl2.addEventListener("pointerdown", function(ev) {
                  svgEl2.setPointerCapture(ev.pointerId);
                  value = ev.clientY;
                  value2 = compute9(options2.n) | 0;
                  state.dragOn(true);
                });
                svgEl2.addEventListener("pointermove", function(ev) {
                  if (!svgEl2.hasPointerCapture(ev.pointerId)) {
                    return;
                  }
                  run5(value2 + Math.round((value - ev.clientY) / 14), false);
                });
                ["pointerup", "pointercancel"].forEach(function(value3) {
                  svgEl2.addEventListener(value3, function() {
                    state.dragOn(false);
                    if (value2 !== undefined && value2 !== (compute9(options2.n) | 0)) {
                      state.say(options2.n + ' ' + compute11(options2.o[compute9(options2.n) | 0]));
                    }
                    value2 = undefined;
                  });
                });
                state.taps(svgEl2,  {
                  double: function() {
                    run5(options2.df, true);
                  }
                });
                svgEl2.addEventListener("keydown", function(ev) {
                  var stateItem = {
                    ArrowUp: 1,
                    ArrowRight: 1,
                    ArrowDown: -1,
                    ArrowLeft: -1
                  }[ev.key];
                  if (stateItem) {
                    ev.preventDefault();
                    run5((compute9(options2.n) | 0) + stateItem, true);
                    return;
                  }
                  if (ev.key == "Home") {
                    ev.preventDefault();
                    run5(options2.df, true);
                  }
                });
                render4();
                items4.push(render4);
                boxEl7.title = options2.n + ': ' + options2.o.join(" / ");
              }
              ());
            } else {
              if (options2.k == 'e') {
                boxEl7.innerHTML = "<div class=\"en\"></div><span>" + options2.n + ("</span>");
                var enEl = boxEl7.querySelector('.en'), isN = options2.n == "Learn" && baseResult == "Denoise", toggle = function() {
                  enEl.textContent = isN && compute9(options2.n) == 0 ? "Mulai Learn" : options2.o[compute9(options2.n)];
                  enEl.classList.toggle("off", options2.o.length == 2 && options2.o[0] == "Off" && compute9(options2.n) == 0);
                }, toggle2 = function() {
                  if (isN) {
                    if (compute9("Learn") == 1) {
                      return;
                    }
                    state.set(items3, "Learn", 1);
                    toggle();
                    var now = Date.now(), timer4 = setInterval(function() {
                      var value = 2.6 - (Date.now() - now) / 1000;
                      if (value <= 0 || !document.body.contains(enEl)) {
                        clearInterval(timer4);
                        state.set(items3, "Learn", 0);
                        toggle();
                        run();
                        state.say("Learn selesai");
                        return;
                      }
                      enEl.classList.remove("off");
                      enEl.textContent = "Diam... " + value.toFixed(1) + ' s';
                    }, 100);
                    state.say("Learn mulai. Diam dua detik, biarkan hanya derau ruangan.");
                    return;
                  }
                  state.set(items3, options2.n, (compute9(options2.n) + 1) % options2.o.length);
                  toggle();
                  run();
                  render();
                  state.say(options2.n + ' ' + options2.o[compute9(options2.n)]);
                  if (options.onChange) {
                    options.onChange();
                  }
                };
                enEl.onclick = toggle2;
                enEl.tabIndex = 0;
                enEl.setAttribute("role", "button");
                enEl.setAttribute("aria-label", options2.n);
                enEl.onkeydown = function(ev) {
                  if (ev.key == "Enter" || ev.key == ' ') {
                    ev.preventDefault();
                    toggle2();
                  }
                };
                toggle();
                items4.push(toggle);
                boxEl7.title = options2.n + ': ' + options2.o.join(" / ");
              } else {
                boxEl7.innerHTML = state.knob(46, true) + ("<span class=\"pv\"></span><span>") + options2.n + ("</span>");
                var pvEl = boxEl7.querySelector(".pv"), svgEl = boxEl7.querySelector("svg"), drawer = state.drawer(svgEl, function() {
                  return state.toPos(options2, compute9(options2.n));
                });
                svgEl.tabIndex = 0;
                svgEl.setAttribute("aria-label", options2.n);
                svgEl.setAttribute("aria-valuemin", '0');
                svgEl.setAttribute("aria-valuemax", "100");
                var render3 = function() {
                  pvEl.textContent = state.fmt(options2, compute9(options2.n));
                  svgEl.setAttribute("aria-valuenow", state.toPos(options2, compute9(options2.n)));
                  svgEl.setAttribute("aria-valuetext", state.fmt(options2, compute9(options2.n)));
                  drawer();
                }, run3 = function(value, value2) {
                  value = Math.max(options2.mn, Math.min(options2.mx, state.snap(value, value2, options2.un)));
                  state.set(items3, options2.n, +value.toFixed(1));
                  render3();
                  render();
                  if (defOf.dim) {
                    defOf.dim(state3, compute9);
                  }
                  if (options.onChange) {
                    options.onChange();
                  }
                }, clientY, toPosF;
                svgEl.addEventListener("pointerdown", function(ev) {
                  svgEl.setPointerCapture(ev.pointerId);
                  clientY = ev.clientY;
                  toPosF = state.toPosF(options2, compute9(options2.n));
                  state.dragOn(true);
                });
                svgEl.addEventListener("pointermove", function(ev) {
                  if (!svgEl.hasPointerCapture(ev.pointerId)) {
                    return;
                  }
                  var isFine = state.isFine(ev);
                  toPosF = Math.max(0, Math.min(100, toPosF + (clientY - ev.clientY) * (isFine ? 0.1 : 1)));
                  clientY = ev.clientY;
                  run3(state.toVal(options2, toPosF), isFine);
                });
                ["pointerup", "pointercancel"].forEach(function(value) {
                  svgEl.addEventListener(value, function() {
                    state.dragOn(false);
                  });
                });
                state.taps(svgEl,  {
                  double: function() {
                    run3(options2.df, true);
                    state.say(options2.n + ' ' + state.fmt(options2, compute9(options2.n)));
                  },
                  triple: function() {
                    state.askValue(svgEl, compute9(options2.n), options2.mn, options2.mx, options2.un, function(value) {
                      run3(value, true);
                      state.say(options2.n + ' ' + state.fmt(options2, compute9(options2.n)));
                    });
                  }
                });
                svgEl.addEventListener("keydown", function(ev) {
                  if (ev.key == "Enter") {
                    ev.preventDefault();
                    state.askValue(svgEl, compute9(options2.n), options2.mn, options2.mx, options2.un, function(value) {
                      run3(value, true);
                    });
                    return;
                  }
                  if (ev.key == "Home") {
                    ev.preventDefault();
                    run3(options2.df, true);
                    state.say(options2.n + ' ' + state.fmt(options2, compute9(options2.n)));
                    return;
                  }
                  var stateItem = {
                    ArrowUp: 1,
                    ArrowRight: 1,
                    ArrowDown: -1,
                    ArrowLeft: -1
                  }[ev.key];
                  if (stateItem) {
                    ev.preventDefault();
                    var ctrlKey = ev.ctrlKey || ev.metaKey;
                    run3(compute9(options2.n) + stateItem * (ctrlKey ? 0.1 : options2.un === 'dB' ? 0.5 : 1) * (ev.shiftKey ? 10 : 1), ctrlKey);
                    return;
                  }
                  var stateItem2 = {
                    PageUp: 10,
                    PageDown: -10
                  }[ev.key];
                  if (stateItem2) {
                    ev.preventDefault();
                    run3(state.toVal(options2, Math.max(0, Math.min(100, state.toPosF(options2, compute9(options2.n)) + stateItem2))), false);
                  }
                });
                pvEl.style.cssText = "cursor:pointer;padding:2px 8px;border:1px solid #4a4a50;border-radius:4px;background:#2a2a2e;touch-action:manipulation";
                pvEl.tabIndex = 0;
                pvEl.setAttribute("role", "button");
                pvEl.title = options2.n + (": ketuk untuk ketik angka");
                var run4 = function() {
                  state.askValue(svgEl, compute9(options2.n), options2.mn, options2.mx, options2.un, function(value) {
                    run3(value, true);
                    state.say(options2.n + ' ' + state.fmt(options2, compute9(options2.n)));
                  });
                };
                pvEl.onclick = function() {
                  pvEl.setAttribute("aria-label", options2.n + ' ' + state.fmt(options2, compute9(options2.n)) + (": ketik angka"));
                  run4();
                };
                pvEl.onkeydown = function(ev) {
                  if (ev.key == "Enter" || ev.key == ' ') {
                    ev.preventDefault();
                    run4();
                  }
                };
                var callback = render3;
                render3 = function() {
                  callback();
                  pvEl.setAttribute("aria-label", options2.n + ' ' + state.fmt(options2, compute9(options2.n)) + (": ketik angka"));
                };
                render3();
                items4.push(render3);
                boxEl7.title = options2.n + ': ' + state.fmt(options2, options2.mn) + ' ... ' + state.fmt(options2, options2.mx);
              }
            }
          }
          state3[options2.n] = boxEl7;
          divEl.appendChild(boxEl7);
        });
      });
      if (baseResult == "Harm") {
        state.harmLayout(boxEl6, state3,  {
          pl: items3,
          V: compute9,
          refresh: items4,
          changed: function() {
            run();
            render();
            if (options.onChange) {
              options.onChange();
            }
          }
        });
      }
      if (defOf.dim) {
        defOf.dim(state3, compute9);
      }
    }
    function run2(value) {
      if (state.undo(items3, value)) {
        run();
        render();
        if (options.onChange) {
          options.onChange();
        }
        if (state.say) {
          state.say(value ? "Diulangi" : "Diurungkan");
        }
      }
      tick();
    }
    buttonEl.onclick = function() {
      run2(false);
    };
    buttonEl2.onclick = function() {
      run2(true);
    };
    if (el2) {
      el2.onclick = function() {
        state.presetPanel(items3, function() {
          run();
          render();
          if (options.onChange) {
            options.onChange();
          }
          tick();
        });
      };
    }
    el.addEventListener("keydown", function(ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key == 'z' || ev.key == 'Z')) {
        ev.preventDefault();
        run2(ev.shiftKey);
      }
    });
    ["pointerup", "pointercancel", "keyup", "click"].forEach(function(value) {
      el.addEventListener(value, function() {
        setTimeout(tick, 40);
      });
    });
    var timer3 = setInterval(function() {
      if (!document.body.contains(el)) {
        clearInterval(timer3);
        return;
      }
      tick();
    }, 700);
    return build2(), build(), build3(), render(), tick(),  {
      redraw: function() {
        render();
        run();
      }
    };
  };
  state.phoneStatus = "<div class=\"sb\"><span>9:41</span><span>5G ▮▮▮</span></div>";
  state.nav = function(value) {
    var items3 = [["index.html", "Index"], ["mixer-portrait.html", "Mixer portrait"], ["mixer-landscape.html", "Mixer landscape"], ["vocal-strip.html", "Vocal strip"], ["insert-editors.html", "Insert"], ["aux-editors.html", "Aux"], ["player.html", "Player"], ["browser-home.html", "Browser"], ["first-run.html", "Pertama kali"], ["first-run-manual.html", "Baca manual"], ["guest-mixminus.html", "Guest mix-minus"], ["update-notice.html", "Versi baru"], ["audio-settings.html", "Audio"], ["settings.html", "Setelan"], ["presets.html", "Preset"]], divEl = document.createElement("div");
    divEl.className = "nav";
    items3.forEach(function(item2) {
      var aEl = document.createElement('a');
      aEl.href = item2[0];
      aEl.textContent = item2[1];
      if (item2[0] == value) {
        aEl.className = 'on';
      }
      divEl.appendChild(aEl);
    });
    return divEl;
  };
}
());
