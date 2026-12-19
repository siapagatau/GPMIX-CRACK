/* meter.js - panel meter: Loudness, Level meters, Spectrum, Stereo Field.
   Sumber sinyal dipilih lewat AM.meterSources. Titik masuk: AM.mountMeter. */
(function() {
  var AM = window.AM = window.AM || {}, AndroidEngine = window.AndroidEngine, value = 48000, value2 = 4096, index = 96, names = ["Master", "Mic 1", "Mic 2", "Browser", 'Media'], names2 = ["Loudness", "Level meters", "Spectrum", "Stereo Field"], items = [-24, -20, -18, -14, -12, -6], text = "#6dffa6";
  function compute(items3, value3) {
    var value4 = parseInt(items3.slice(1), 16), value5 = 1 / (1 + value3);
    return 'rgb(' + [value4 >> 16 & 255, value4 >> 8 & 255, value4 & 255].map(function(item) {
      return Math.floor(item * value5);
    }).join(',') + ')';
  }
  function compute2(value3, value4, value5, value6) {
    return {
      x: value3,
      y: value4,
      w: value5,
      h: value6
    };
  }
  function compute3(options, value3, value4) {
    if (value4 === undefined) {
      value4 = value3;
    }
    return compute2(options.x + value3, options.y + value4, options.w - 2 * value3, options.h - 2 * value4);
  }
  function compute4(options, value3) {
    return compute2(options.x, options.y + value3, options.w, options.h - value3);
  }
  function compute5(options, value3) {
    return compute2(options.x, options.y, options.w, options.h - value3);
  }
  function run(ctx, options, value3) {
    ctx.beginPath();
    ctx.roundRect(options.x, options.y, Math.max(0, options.w), Math.max(0, options.h), value3);
  }
  function run2(ctx, value3, value4, value5) {
    ctx.fillStyle = value5;
    run(ctx, value3, value4);
    ctx.fill();
  }
  function run3(ctx, value3, value4, value5, value6) {
    ctx.strokeStyle = value5;
    ctx.lineWidth = value6;
    run(ctx, value3, value4);
    ctx.stroke();
  }
  function run4(ctx, options, value3) {
    ctx.fillStyle = value3;
    ctx.fillRect(options.x, options.y, options.w, options.h);
  }
  function run5(ctx, x, y, x2, y2, value3, value4) {
    ctx.strokeStyle = value3;
    ctx.lineWidth = value4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function run6(value3, value4, value5) {
    value3.font = (value5 ? "bold " : '') + value4 * 0.92 + ("px -apple-system,Roboto,sans-serif");
  }
  function run7(ctx, value3, options, value4, text2) {
    ctx.textAlign = value4 || "center";
    ctx.textBaseline = "middle";
    var x = ctx.textAlign === "left" ? options.x : ctx.textAlign === "right" ? options.x + options.w : options.x + options.w / 2, y = text2 === "top" ? options.y + 6 : text2 === "bottom" ? options.y + options.h - parseFloat(ctx.font.replace("bold ", '')) * 0.55 : options.y + options.h / 2;
    ctx.fillText(value3, x, y);
  }
  function compute6(items3, value3) {
    var value4 = parseInt(items3.slice(1), 16);
    return "rgba(" + (value4 >> 16 & 255) + ',' + (value4 >> 8 & 255) + ',' + (value4 & 255) + ',' + value3 + ')';
  }
  function compute7(value3, x0, y0, x1, y1, items3) {
    var linearGradient = value3.createLinearGradient(x0, y0, x1, y1);
    items3.forEach(function(item) {
      linearGradient.addColorStop(item[0], item[1]);
    });
    return linearGradient;
  }
  var items2 = [[-144, 0], [-96, 0.04], [-40, 0.1], [-30, 0.2], [-20, 0.3], [-15, 0.4], [-10, 0.5], [-6, 0.6], [-3, 0.7], [0, 0.8], [3, 0.9], [6, 1]];
  function compute8(value3) {
    value3 = Math.max(-144, Math.min(6, value3));
    for (var j = 0; j < items2.length - 1; j++) {
      var item = items2[j], items3 = items2[j + 1];
      if (value3 >= item[0] && value3 <= items3[0]) {
        return item[1] + (value3 - item[0]) / (items3[0] - item[0]) * (items3[1] - item[1]);
      }
    }
    return 1;
  }
  function compute9(value3) {
    var value4 = compute8(-96);
    return Math.max(0, Math.min(1, (compute8(Math.max(-96, value3)) - value4) / (compute8(0) - value4)));
  }
  function compute10(value3) {
    return value3 <= -99 ? "-inf" : value3.toFixed(1);
  }
  function run8(ctx, options) {
    var x = options.x + options.w / 2, y = options.y + options.h / 2;
    ctx.fillStyle = "#909098";
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2);
    ctx.lineTo(x + 4, y - 2);
    ctx.lineTo(x, y + 3);
    ctx.fill();
  }
  function run9(value3, options, value4, value5) {
    run2(value3, options, 5, compute("#333338", 0.12));
    run3(value3, compute3(options, 0.5), 5, "#151517", 1);
    if ((value4 || value5)) {
      value3.fillStyle = "#909098";
      run6(value3, 10, true);
      run7(value3, value4 || '', compute2(options.x + 22, options.y, options.w - 30, 18), 'left');
      run7(value3, value5 || '', compute2(options.x + 8, options.y, options.w - 16, 18), 'right');
    }
  }
  function run10(ctx, options, value3, value4, value5, value6, value7, value8) {
    var options2 = compute2(options.x, options.y, options.w, options.h * 0.68), options3 = compute4(options, options.h * 0.7), w = options2.w / 3, names3 = ["SHORT-TERM", "INTEGRATED", "TRUE PEAK"], items3 = [compute10(value3), compute10(value4), compute10(value5)];
    for (var j = 0; j < 3; j++) {
      var options4 = compute2(options2.x + w * j, options2.y, w, options2.h);
      ctx.fillStyle = j === 2 && value5 > -0.1 ? "#e04040" : "#ffffff";
      run6(ctx, Math.max(14, Math.min(24, options2.h * 0.5)), true);
      run7(ctx, items3[j], compute2(options4.x, options4.y, options4.w, options4.h * 0.66), "center", "bottom");
      ctx.fillStyle = "#909098";
      run6(ctx, 9);
      run7(ctx, names3[j], compute4(options4, options4.h * 0.68), "center", "top");
    }
    run4(ctx, compute2(options3.x + 6, options3.y - 2, options3.w - 12, 1), "#151517");
    var names4 = ["LRA ", "PSR ", "CORR "], items4 = [value7.toFixed(1), value8.toFixed(1), (value6 >= 0 ? '+' : '') + value6.toFixed(1)], w2 = options3.w / 3;
    for (j = 0; j < 3; j++) {
      var x = options3.x + w2 * j + w2 / 2, y = options3.y + options3.h / 2;
      run6(ctx, 10);
      var width = ctx.measureText(names4[j]).width;
      run6(ctx, 11.5, true);
      var width2 = ctx.measureText(items4[j]).width, width3 = x - (width + width2) / 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      run6(ctx, 10);
      ctx.fillStyle = "#909098";
      ctx.fillText(names4[j], width3, y);
      run6(ctx, 11.5, true);
      ctx.fillStyle = j === 2 ? value6 < 0 ? "#e04040" : "#40c040" : "#ffffff";
      ctx.fillText(items4[j], width3 + width, y);
    }
  }
  function run11(value3, options) {
    var x = options.x + options.w / 2, y = options.y + options.h * 1.2, y2 = options.y - options.h * 0.3, radialGradient = value3.createRadialGradient(x, y, 0, x, y, Math.max(1, y - y2));
    radialGradient.addColorStop(0, "#0f2a24");
    radialGradient.addColorStop(1, "#050c0b");
    run2(value3, options, 5, radialGradient);
    run3(value3, compute3(options, 0.5), 5, "#050607", 1.5);
    run2(value3, compute3(options, 1), 5, compute7(value3, 0, options.y, 0, options.y + 8, [[0, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]));
  }
  function run12(value3, value4) {
    var options = compute3(value4, 1.5);
    options.h = value4.h * 0.42;
    run2(value3, options, 4, compute7(value3, 0, options.y, 0, options.y + options.h, [[0, "rgba(255,255,255,.08)"], [1, "rgba(255,255,255,0)"]]));
  }
  function run13(value3, options) {
    var x = options.x + options.w / 2, y = options.y + options.h * 1.2, radialGradient = value3.createRadialGradient(x, y, 0, x, y, Math.max(1, options.h * 1.5));
    radialGradient.addColorStop(0, "#0f2a24");
    radialGradient.addColorStop(1, "#050c0b");
    run2(value3, options, 3, radialGradient);
    run3(value3, compute3(options, 0.5), 3, "#050607", 1);
  }
  function run14(value3, value4, value5, value6) {
    run13(value3, value4);
    var options = compute3(value4, 1.5), w = options.w * compute9(value5);
    if (w > 0.5) {
      run4(value3, compute2(options.x, options.y, w, options.h), compute7(value3, options.x, 0, options.x + options.w, 0, [[0, "#40c040"], [0.7, "#e0c040"], [0.85, "#e04040"], [1, "#e04040"]]));
    }
    if (value6 > -99) {
      run4(value3, compute2(options.x + options.w * compute9(value6) - 1, options.y, 2, options.h), "#fff");
    }
  }
  function compute11(ctx, options, value3, text2) {
    run2(ctx, options, 4, compute7(ctx, 0, options.y, 0, options.y + options.h, [[0, "#f3e6bf"], [1, "#dcc58f"]]));
    ctx.save();
    run(ctx, options, 4);
    ctx.clip();
    var x = options.x + options.w / 2, y = options.y + options.h, radialGradient = ctx.createRadialGradient(x, y, 0, x, y, options.h * 1.1);
    radialGradient.addColorStop(0, "rgba(255,217,138,.35)");
    radialGradient.addColorStop(1, "rgba(255,217,138,0)");
    run4(ctx, options, radialGradient);
    ctx.restore();
    run3(ctx, compute3(options, 0.5), 4, '#000', 1);
    var value4 = -0.8, value5 = 0.8, max = Math.max(8, Math.min(options.h * 0.95, (options.w * 0.5 - 13) / (Math.sin(value5) * 1.03))), flag = max < 90, x2 = options.x + options.w / 2, y2 = options.y + options.h * 0.2 + max * 1.03;
    function compute14(value6) {
      var value7 = value6 <= 0 ? 0.71 * Math.pow(10, value6 / 20) : 0.71 + 0.29 * (Math.pow(10, value6 / 20) - 1) / (Math.pow(10, 0.15) - 1);
      return value4 + (value5 - value4) * Math.max(0, Math.min(1, value7));
    }
    function compute15(value6, value7) {
      return [x2 + Math.sin(value6) * value7, y2 - Math.cos(value6) * value7];
    }
    function run17(value6, value7, value8, value9) {
      ctx.strokeStyle = value8;
      ctx.lineWidth = value9;
      ctx.beginPath();
      ctx.arc(x2, y2, max * 0.86, value6 - Math.PI / 2, value7 - Math.PI / 2);
      ctx.stroke();
    }
    run17(value4, compute14(0), "rgba(42,34,24,.85)", 1);
    run17(compute14(0), value5, "#c8321e", 2.5);
    run6(ctx, 8.5);
    [-20, -10, -7, -5, -3, 0, 3].forEach(function(item) {
      var temp = compute14(item), text3 = item > 0 ? "#c8321e" : "#2a2218", items4 = compute15(temp, max * 0.86), items5 = compute15(temp, max * 0.93);
      run5(ctx, items4[0], items4[1], items5[0], items5[1], text3, 1);
      if (flag && (item === -7 || item === -3)) {
        return;
      }
      var items6 = compute15(temp, max * 1.03);
      ctx.fillStyle = text3;
      run7(ctx, item > 0 ? '+' + item : '' + item, compute2(items6[0] - 11, items6[1] - 5, 22, 10));
    });
    ctx.fillStyle = "#5e4c30";
    run7(ctx, 'VU  ' + text2, compute2(options.x, y2 - max * 0.62, options.w, 12));
    ctx.save();
    ctx.beginPath();
    ctx.rect(options.x, options.y, options.w, options.h);
    ctx.clip();
    var items3 = compute15(compute14(Math.max(-20, value3)), max * 0.95);
    run5(ctx, x2, y2, items3[0], items3[1], "#151311", 1.3);
    ctx.restore();
  }
  function compute12(ctx, options, items3, value3) {
    run11(ctx, options);
    options = compute3(options, 3);
    for (var j = 1; j < 4; j++) {
      run4(ctx, compute2(options.x, Math.floor(options.y + options.h * j / 4), options.w, 1), compute6(text, 0.08));
    }
    var len = items3.length;
    function compute14(value5) {
      var len2 = value5 * (len - 1), max3 = Math.max(0, Math.min(len - 1, len2 | 0)), min = Math.min(len - 1, max3 + 1);
      return Math.max(items3[max3], items3[min]);
    }
    function compute15(value5) {
      value5 = Math.max(-90, Math.min(0, value5));
      return options.y + options.h - (value5 + 90) / 90 * options.h;
    }
    if (value3 === 1) {
      var max = Math.max(4, options.w / 9 | 0), w = options.w / max, temp = compute7(ctx, 0, options.y, 0, options.y + options.h, [[0, "#5fe6ff"], [0.55, "#1ab4ec"], [1, "#0a78c8"]]);
      for (var k = 0; k < max; k++) {
        var max2 = Math.max(compute14(k / (max - 1)), compute14((k + 0.5) / (max - 1))), value4 = compute15(max2), x = options.x + k * w + 0.75;
        if (options.y + options.h - value4 < 1) {
          continue;
        }
        run4(ctx, compute2(x, value4, w - 1.5, options.y + options.h - value4), temp);
        run4(ctx, compute2(x, value4, w - 1.5, 1), "rgba(184,244,255,.9)");
      }
    } else {
      function run17() {
        ctx.beginPath();
        for (var n = 0; n < len; n++) {
          var x2 = options.x + options.w * n / (len - 1), y = compute15(items3[n]);
          if (n) {
            ctx.lineTo(x2, y);
          } else {
            ctx.moveTo(x2, y);
          }
        }
      }
      if (value3 === 2) {
        run17();
        ctx.strokeStyle = compute6(text, 0.25);
        ctx.lineWidth = 4;
        ctx.stroke();
        run17();
        ctx.strokeStyle = text;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        var compute16 = function(value5) {
          return compute7(ctx, options.x, 0, options.x + options.w, 0, [[0, compute6("#4b3fd6", value5)], [0.45, compute6("#2fa8d8", value5)], [1, compute6("#5fd38a", value5)]]);
        };
        function run18() {
          run17();
          ctx.lineTo(options.x + options.w, options.y + options.h);
          ctx.lineTo(options.x, options.y + options.h);
          ctx.closePath();
        }
        run18();
        ctx.fillStyle = compute16(0.55);
        ctx.fill();
        run18();
        ctx.fillStyle = compute7(ctx, 0, options.y, 0, options.y + options.h, [[0, "rgba(8,22,19,0)"], [1, "rgba(8,22,19,.9)"]]);
        ctx.fill();
        run17();
        ctx.strokeStyle = compute16(1);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.fillStyle = compute6(text, 0.6);
    run6(ctx, 9);
    [[100, "100"], [1000, '1k'], [5000, '5k'], [15000, "15k"]].forEach(function(item) {
      var x2 = options.x + options.w * Math.log(item[0] / 30) / Math.log(666.6666666666666);
      run7(ctx, item[1], compute2(x2 - 15, options.y + options.h - 11, 30, 10));
    });
    run12(ctx, compute3(options, -3));
  }
  function run15(ctx, options, items3, items4, value3) {
    var temp = options;
    run11(ctx, temp);
    options = compute3(options, 5);
    var options2 = compute2(options.x, options.y + options.h - 18, options.w, 18);
    options = compute5(options, 18);
    var temp2 = compute2(options.x, options.y, 6, options.h), temp3 = compute2(options.x + options.w - 6, options.y, 6, options.h);
    options = compute2(options.x + 6 + 8, options.y, options.w - 12 - 16, options.h);
    var min = Math.min(options.w * 0.5, options.h) - 10, x = options.x + options.w / 2, min2 = Math.min(options.y + options.h - 2, options.y + options.h / 2 + min * 0.5);
    ctx.strokeStyle = compute6(text, 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, min2, min, Math.PI, 2 * Math.PI);
    ctx.stroke();
    run5(ctx, x, min2, x - min * 0.707, min2 - min * 0.707, compute6(text, 0.22), 1);
    run5(ctx, x, min2, x + min * 0.707, min2 - min * 0.707, compute6(text, 0.22), 1);
    run5(ctx, x - min, min2, x + min, min2, compute6(text, 0.22), 1);
    run5(ctx, x, min2, x, min2 - min, compute6(text, 0.55), 1.6);
    var len = items3.length, value4 = 0.0001, value5 = 0, value6 = 0, idx;
    for (idx = 0; idx < len; idx++) {
      value4 = Math.max(value4, Math.abs(items3[idx]), Math.abs(items4[idx]));
      var y = (items3[idx] + items4[idx]) * 0.7071, x2 = (items4[idx] - items3[idx]) * 0.7071;
      value5 += y * y;
      value6 += x2 * x2;
    }
    var max = min / Math.max(0.05, value4 * 1.42);
    for (var j = 0; j < 2; j++) {
      ctx.fillStyle = j ? compute6(text, 0.65) : compute6(text, 0.1);
      var x3 = j ? 1.8 : 4.680000000000001;
      ctx.beginPath();
      for (idx = 0; idx < len; idx += 2) {
        y = (items3[idx] + items4[idx]) * 0.7071;
        x2 = (items4[idx] - items3[idx]) * 0.7071;
        var x4 = y < 0 ? -1 : 1;
        ctx.rect(x + x2 * x4 * max - x3 / 2, min2 - y * x4 * max - x3 / 2, x3, x3);
      }
      ctx.fill();
    }
    [[temp2, value5, compute6(text, 0.85)], [temp3, value6, "rgba(232,210,74,.85)"]].forEach(function(item) {
      run2(ctx, item[0], 1.5, "#0b1a14");
      var max2 = Math.max(-60, 20 * Math.log10(Math.sqrt(item[1] / len) || 1e-9)), h = item[0].h * (Math.min(0, max2) + 60) / 60;
      run2(ctx, compute2(item[0].x, item[0].y + item[0].h - h, item[0].w, h), 1.5, item[2]);
    });
    run6(ctx, 9.5);
    ctx.fillStyle = compute6(text, 0.75);
    run7(ctx, 'M', compute2(x - 7, min2 - min - 12, 14, 10));
    ctx.fillStyle = compute6(text, 0.55);
    run7(ctx, 'L', compute2(x - min * 0.707 - 14, min2 - min * 0.707 - 11, 12, 10));
    run7(ctx, 'R', compute2(x + min * 0.707 + 2, min2 - min * 0.707 - 11, 12, 10));
    run7(ctx, 'M', compute2(temp2.x - 3, options2.y - 11, 12, 10));
    run7(ctx, 'S', compute2(temp3.x - 3, options2.y - 11, 12, 10));
    var options3 = compute2(options2.x + 20, options2.y + 6.5, options2.w - 40, 5);
    run2(ctx, options3, 2, "#0b1a14");
    var x5 = options3.x + options3.w / 2, w = x5 + options3.w * 0.5 * Math.max(-1, Math.min(1, value3));
    run2(ctx, compute2(Math.min(x5, w), options3.y, Math.abs(w - x5), options3.h), 2, value3 >= 0 ? "#3fdc6a" : "#ff5a4a");
    ctx.fillStyle = compute6(text, 0.55);
    run6(ctx, 9);
    run7(ctx, '-1', compute2(options2.x, options2.y, 18, options2.h));
    run7(ctx, '+1', compute2(options2.x + options2.w - 18, options2.y, 18, options2.h));
    run12(ctx, temp);
  }
  function build() {
    if (document.getElementById("mtcss")) {
      document.getElementById("mtcss").remove();
    }
    var styleEl = document.createElement("style");
    styleEl.id = "mtcss";
    styleEl.textContent = ".msu{flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;padding:6px;overflow-x:hidden;overflow-y:auto;background:#333338}.msu .mrow{display:flex;gap:3px;flex:none}.msu .bt,.msu select{height:34px;min-width:0;border-radius:4px;border:1px solid #151517;background:#4a4a50;color:#fff;font-size:12px;font-weight:700;padding:0 4px;cursor:pointer}.msu .mrow .bt{flex:1 1 0;padding:0 1px}.msu .mrow select{flex:2.1 1 0;padding:0;font-size:11px}.msu .bt.on{background:#e8e8ec;color:#111;border-color:#fff}.msu .cols{display:flex;gap:8px;align-items:flex-start}.msu .col{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}.msu .pt{position:relative;flex:none}.msu .pt canvas{display:block}.msu .fa{position:absolute;left:0;top:0;width:44px;border:0;background:transparent;padding:0;cursor:pointer}.msu .fa:focus-visible{outline:2px solid #70a0e0}";
    document.head.appendChild(styleEl);
  }
  function run16(items3, items4) {
    var len = items3.length, key, index2 = 0, j;
    for (key = 1; key < len; key++) {
      var len2 = len >> 1;
      for (; index2 & len2; len2 >>= 1) {
        index2 ^= len2;
      }
      index2 ^= len2;
      if (key < index2) {
        var item = items3[key];
        items3[key] = items3[index2];
        items3[index2] = item;
        item = items4[key];
        items4[key] = items4[index2];
        items4[index2] = item;
      }
    }
    for (var value3 = 2; value3 <= len; value3 <<= 1) {
      var value4 = -2 * Math.PI / value3, cos = Math.cos(value4), sin = Math.sin(value4);
      for (key = 0; key < len; key += value3) {
        var value5 = 1, value6 = 0;
        for (j = 0; j < value3 / 2; j++) {
          var key2 = key + j, idx = key2 + value3 / 2, value7 = items3[idx] * value5 - items4[idx] * value6, value8 = items3[idx] * value6 + items4[idx] * value5;
          items3[idx] = items3[key2] - value7;
          items4[idx] = items4[key2] - value8;
          items3[key2] += value7;
          items4[key2] += value8;
          var cos2 = value5 * cos - value6 * sin;
          value6 = value5 * sin + value6 * cos;
          value5 = cos2;
        }
      }
    }
  }
  var buffer = new Float64Array(value2);
  for (var i = 0; i < value2; i++) {
    buffer[i] = 0.5 - 0.5 * Math.cos((2) * Math.PI * i / (value2 - 1));
  }
  function compute13(value3) {
    return value3 > 0.000001 ? 20 * Math.log10(value3) : -100;
  }
  var state = {
    Guest: 5,
    Pad: 6,
    'SG Link': 7,
    Echo: 8,
    Reverb: 9,
    Harm: 10,
    Chorus: 11,
    Phaser: 12,
    Flanger: 13,
    'Guest 2': 14
  };
  AM.mountMeter = function(el, text2) {
    build();
    el.innerHTML = '';
    var computeSET = function(index2, value19) {
      var state2 = AM.ST && AM.ST["SET|mt" + index2];
      return state2 === undefined ? value19 : +state2;
    }, runSET = function(index2, value19) {
      if (AM.ST) {
        AM.ST["SET|mt" + index2] = value19;
        if (AM.save) {
          AM.save();
        }
      }
    }, mapped = names.map(function(item2, index2) {
      return [item2, index2];
    });
    if (state[text2]) {
      mapped.push([text2 == 'Harm' ? "Harmonizer" : text2, state[text2]]);
    }
    var item = state[text2] || Math.max(0, names.indexOf(text2 == "Player" ? "Media" : text2)), flag = false, flag2 = !!computeSET('vu', 0), temp = computeSET("spec", 1), flag3 = !!computeSET("slow", 0), value3 = computeSET("ref", -18), mapped2 = [0, 1, 2, 3].map(function(value19) {
      return computeSET('o' + value19, 1);
    });
    var items3 = [{
      v: -100,
      p: -100,
      t: 0,
      mx: -100
    },  {
      v: -100,
      p: -100,
      t: 0,
      mx: -100
    }], items4 = [], value4 = 0, values = [1e-10, 1e-10], items5 = [-100, -100], value5 = 0, value6 = -100, value7 = -100, value8 = -100, value9 = 0, value10 = 0, items6 = [], value11 = 0, items7 = [], value12 = 0, buffer2 = new Float32Array(1024), buffer3 = new Float32Array(1024), value13 = null, flag4 = true, value14 = 0, value15 = 0, value16 = 0, canvasEl = null, flag5 = false, text3 = '', items8 = [];
    for (var j = 0; j < index; j++) {
      items4.push(-100);
    }
    var boxEl = document.createElement("div");
    boxEl.className = 'msu';
    el.appendChild(boxEl);
    function run17(value19) {
      if (AM.say) {
        AM.say(value19);
      }
    }
    function sync() {
      try {
        if (AndroidEngine && AndroidEngine.setScopeSrc) {
          AndroidEngine.setScopeSrc(flag4 ? item : -1);
        }
        if (AndroidEngine && AndroidEngine.setLoudnessOn) {
          AndroidEngine.setLoudnessOn(!!flag4);
        }
      } catch (err) {}
    }
    function loudnessReset() {
      items3.forEach(function(options) {
        options.v = options.p = options.mx = -100;
        options.t = 0;
      });
      items6 = [];
      value9 = 0;
      value10 = 0;
      items7 = [];
      canvasEl = null;
      try {
        if (AndroidEngine && AndroidEngine.loudnessReset) {
          AndroidEngine.loudnessReset();
        }
      } catch (err) {} run17("Loudness and true peak reset");
    }
    function compute14(idx) {
      if (!mapped2[idx]) {
        return 18;
      }
      if (idx == 0) {
        return 118;
      }
      if (idx == 1) {
        return 130;
      }
      if (idx == 2) {
        return mapped2[3] ? 190 : 294;
      }
      return 234;
    }
    function build2(value19, value20, value21, value22, value23) {
      var buttonEl = document.createElement("button");
      buttonEl.className = 'bt' + (value20 ? ' on' : '');
      buttonEl.textContent = value19;
      buttonEl.setAttribute("aria-label", value21);
      buttonEl.title = value22;
      if (value20 !== null) {
        buttonEl.setAttribute("aria-pressed", value20 ? "true" : "false");
      }
      return buttonEl.onclick = value23, buttonEl;
    }
    function build3(items9, value19, text4, value20, callback) {
      var selectEl = document.createElement("select");
      selectEl.setAttribute("aria-label", text4);
      selectEl.title = value20;
      items9.forEach(function(item2) {
        var optionEl = document.createElement("option");
        optionEl.value = item2[0];
        optionEl.textContent = item2[1];
        selectEl.appendChild(optionEl);
      });
      return selectEl.value = value19, selectEl.onchange = function() {
        callback(+selectEl.value);
        run17(text4 + ' ' + selectEl.options[selectEl.selectedIndex].text);
      }, selectEl;
    }
    function build4() {
      var divEl = document.createElement("div");
      divEl.className = "mrow";
      boxEl.appendChild(divEl);
      return divEl;
    }
    function build5() {
      boxEl.innerHTML = '';
      items8 = [];
      canvasEl = null;
      var clientWidth = el.clientWidth, clientHeight = el.clientHeight;
      flag5 = clientWidth > clientHeight * 1.25 && clientWidth > 0;
      text3 = clientWidth + 'x' + clientHeight;
      var el2 = build4();
      el2.setAttribute('role', "group");
      el2.setAttribute("aria-label", "Sumber");
      mapped.forEach(function(item4) {
        var items9 = item4[0], item2 = item4[1];
        var replaced = items9.indexOf("Mic ") === 0 ? items9.replace('Mic', "Channel") : items9;
        el2.appendChild(build2(replaced, item2 == item, replaced, replaced, function() {
          item = item2;
          for (var k = 0; k < index; k++) {
            items4[k] = -100;
          }
          items3.forEach(function(options) {
            options.v = options.p = options.mx = -100;
          });
          canvasEl = null;
          sync();
          build5();
          run17(replaced);
        }));
      });
      var el3 = flag5 ? el2 : build4();
      el3.appendChild(build2('VU', flag2, "Meter: VU", "Meter: VU", function() {
        flag2 = true;
        runSET('vu', 1);
        build5();
        run17("VU meters");
      }));
      el3.appendChild(build2("LED", !flag2, "Meter: LED", "Meter: LED", function() {
        flag2 = false;
        runSET('vu', 0);
        build5();
        run17("LED meters");
      }));
      var el4 = build3(items.map(function(item2) {
        return [item2, item2 + " dBFS"];
      }), value3, "VU reference", "VU reference", function(value20) {
        value3 = value20;
        runSET("ref", value20);
        run21();
      });
      el4.disabled = !flag2;
      el3.appendChild(el4);
      el3.appendChild(build3([[1, "Bars"], [0, "Gradient"], [2, "Line"]], temp, "Spectrum display", "Spectrum display", function(value20) {
        temp = value20;
        runSET('spec', value20);
        run21();
      }));
      el3.appendChild(build2("Slow", flag3, "Analyzer speed: Slow", "Analyzer speed: Slow", function() {
        flag3 = !flag3;
        runSET("slow", flag3 ? 1 : 0);
        build5();
      }));
      el3.appendChild(build2("Hold", flag, 'Hold', "Hold", function() {
        flag = !flag;
        build5();
      }));
      el3.appendChild(build2("Reset", null, "Reset", "Reset", loudnessReset));
      var divEl = document.createElement("div");
      divEl.className = "cols";
      boxEl.appendChild(divEl);
      var offsetHeight = boxEl.firstChild.offsetHeight * (flag5 ? 1 : 2) + (flag5 ? 18 : 24), max = Math.max(120, clientHeight - offsetHeight), clientWidth2 = clientWidth - 12, width = flag5 ? (clientWidth2 - 8) / 2 : clientWidth2, max2 = flag5 ? Math.max(compute14(0) + compute14(1), compute14(2) + compute14(3)) + 8 : compute14(0) + compute14(1) + compute14(2) + compute14(3) + 24, max3 = Math.max(flag5 ? 0.62 : 0.72, Math.min(width / 424, max / max2)), value19 = width / max3;
      (flag5 ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]]).forEach(function(item2) {
        var boxEl2 = document.createElement("div");
        boxEl2.className = "col";
        divEl.appendChild(boxEl2);
        item2.forEach(function(idx) {
          var boxEl3 = document.createElement("div"), canvasEl2 = document.createElement("canvas"), buttonEl = document.createElement("button"), height = compute14(idx);
          boxEl3.className = 'pt';
          canvasEl2.width = Math.round(width * 2);
          canvasEl2.height = Math.round(height * max3 * 2);
          canvasEl2.style.width = width + 'px';
          canvasEl2.style.height = height * max3 + 'px';
          canvasEl2.setAttribute('role', "img");
          canvasEl2.setAttribute("aria-label", names2[idx]);
          buttonEl.className = 'fa';
          buttonEl.style.height = Math.max(26, 18 * max3) + 'px';
          buttonEl.setAttribute("aria-expanded", mapped2[idx] ? "true" : 'false');
          buttonEl.setAttribute("aria-label", (mapped2[idx] ? "Lipat bagian " : "Tampilkan bagian ") + names2[idx]);
          buttonEl.title = mapped2[idx] ? "Lipat bagian" : "Tampilkan bagian";
          if (!mapped2[idx]) {
            buttonEl.style.width = "100%";
          }
          buttonEl.onclick = function() {
            mapped2[idx] = mapped2[idx] ? 0 : 1;
            runSET('o' + idx, mapped2[idx]);
            build5();
            run17(names2[idx] + (mapped2[idx] ? " shown" : " hidden"));
          };
          boxEl3.appendChild(canvasEl2);
          boxEl3.appendChild(buttonEl);
          boxEl2.appendChild(boxEl3);
          if (idx == 0 && mapped2[0]) {
            canvasEl2.onclick = loudnessReset;
          }
          if (idx == 2 && mapped2[2]) {
            canvasEl2.onclick = function(ev) {
              var rect = canvasEl2.getBoundingClientRect(), width2 = ((ev.clientX - rect.left) / rect.width * value19 - 11) / (value19 - 22);
              width2 = Math.max(0, Math.min(1, width2));
              value13 = value13 === null ? width2 : Math.abs(value13 - width2) < 0.03 ? null : width2;
              run21();
            };
          }
          var ctx = canvasEl2.getContext('2d');
          ctx.setTransform(max3 * 2, 0, 0, max3 * 2, 0, 0);
          items8[idx] = {
            c: canvasEl2,
            g: ctx,
            w: value19,
            h: height
          };
        });
      });
      if (AM.applyLang) {
        AM.applyLang(boxEl);
      }
      run21();
    }
    function compute15(ctx, options) {
      run9(ctx, options);
      run10(ctx, compute3(compute2(options.x, options.y, options.w, 54), 4), value6, value7, value8, value4, value9, value10);
      var options2 = compute3(compute4(options, 54), 8, 4);
      run11(ctx, options2);
      options2 = compute3(options2, 3);
      function compute18(value19) {
        return options2.y + options2.h - options2.h * Math.max(0, Math.min(1, (value19 + 50) / 45));
      }
      [-23, -14].forEach(function(item2) {
        run4(ctx, compute2(options2.x, Math.floor(compute18(item2)), options2.w, 1), compute6(text, 0.25));
      });
      ctx.fillStyle = compute6(text, 0.25);
      run6(ctx, 8.5);
      run7(ctx, "-23", compute2(options2.x, compute18(-23) - 10, 24, 10), "left");
      run7(ctx, "-14", compute2(options2.x, compute18(-14) - 10, 24, 10), "left");
      if (items7.length > 1) {
        var w = options2.w / 599;
        ctx.strokeStyle = text;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (var k = 0; k < items7.length; k++) {
          var x = options2.x + options2.w - w * (items7.length - 1 - k);
          if (k) {
            ctx.lineTo(x, compute18(items7[k]));
          } else {
            ctx.moveTo(x, compute18(items7[k]));
          }
        }
        ctx.stroke();
      }
      run8(ctx, compute2(options.x, options.y, 22, 18));
    }
    function run18(value19, options) {
      var text4 = "CREST " + value5.toFixed(1) + " dB";
      if (!flag2) {
        run9(value19, options, "LED", "PEAK   " + text4);
        var options2 = compute4(compute3(options, 10), 18), options3 = compute2(options2.x, options2.y + options2.h / 2 - 25, options2.w, 50), options4;
        items3.forEach(function(options6, index2) {
          var options7 = compute2(options3.x, options3.y, options3.w, 14);
          options3 = compute4(options3, 20);
          value19.fillStyle = "#909098";
          run6(value19, 10);
          run7(value19, index2 ? 'R' : 'L', compute2(options7.x, options7.y, 14, 14), "left");
          value19.fillStyle = options6.mx >= 0 ? "#e04040" : '#fff';
          run7(value19, compute10(options6.mx), compute2(options7.x + options7.w - 40, options7.y, 40, 14), "right");
          options7 = compute2(options7.x + 14, options7.y, options7.w - 14 - 46, 14);
          run14(value19, compute2(options7.x, options7.y + 2.5, options7.w, 9), options6.v, options6.p);
          options4 = options7;
        });
        value19.fillStyle = "#909098";
        run6(value19, 8.5);
        [-40, -30, -20, -12, -6, 0].forEach(function(item2) {
          var x = options4.x + options4.w * compute9(item2);
          run7(value19, '' + item2, compute2(x - 13, options3.y - 2, 26, 10));
        });
      } else {
        run9(value19, options, 'VU', "0 VU = " + value3 + (" dBFS   ") + text4);
        var options5 = compute3(compute4(compute3(options, 8), 16), 3, 0), w = options5.w / 2;
        compute11(value19, compute2(options5.x, options5.y, w - 3, options5.h), items5[0] - value3, 'L');
        compute11(value19, compute2(options5.x + w + 3, options5.y, w - 3, options5.h), items5[1] - value3, 'R');
      }
      run8(value19, compute2(options.x, options.y, 22, 18));
    }
    function run19(value19, options) {
      var text4 = flag3 ? "Slow" : "Fast";
      if (value13 !== null) {
        var value20 = 30 * Math.pow(666.6666666666666, value13);
        text4 = (value20 >= 1000 ? (value20 / 1000).toFixed(1) + " kHz" : Math.round(value20) + " Hz") + " : " + compute10(items4[Math.min(index - 1, Math.round(value13 * (index - 1)))]) + " dB   " + text4;
      }
      run9(value19, options, "Spectrum", text4);
      var options2 = compute4(compute3(options, 8), 14), options3 = compute5(options2, 58);
      compute12(value19, options3, items4, temp);
      if (value13 !== null) {
        run4(value19, compute2(options3.x + 3 + (options3.w - 6) * value13, options3.y + 3, 1, options3.h - 6), "rgba(255,255,255,.7)");
      }
      var options4 = compute2(options2.x, options2.y + options2.h - 52, options2.w, 52);
      run11(value19, options4);
      options4 = compute3(options4, 3);
      if (canvasEl) {
        value19.drawImage(canvasEl, options4.x, options4.y, options4.w, options4.h);
      }
      run12(value19, compute3(options4, -3));
      run8(value19, compute2(options.x, options.y, 22, 18));
    }
    function build6() {
      if (!mapped2[2]) {
        return;
      }
      if (!canvasEl) {
        canvasEl = document.createElement("canvas");
        canvasEl.width = 300;
        canvasEl.height = 48;
      }
      var ctx = canvasEl.getContext('2d'), width = canvasEl.width, height = canvasEl.height;
      ctx.drawImage(canvasEl, -1, 0);
      for (var k = 0; k < height; k++) {
        var value19 = items4[(1 - k / (height - 1)) * (index - 1) | 0], max = Math.max(0, Math.min(1, (value19 + 90) / 70)), value20 = 0.25 + 0.75 * max, value21 = value20 * 0.575, min = (value20 - value21) / Math.min(value21, 1 - value21) || 0;
        ctx.fillStyle = max < 0.02 ? "#050c0b" : "hsl(" + (0.58 - 0.58 * max) * 360 + ',' + min * 100 + '%,' + value21 * 100 + '%)';
        ctx.fillRect(width - 1, k, 1, 1);
      }
    }
    function compute16() {
      var value19 = items5[1] - items5[0];
      if (items5[0] < -90 && items5[1] < -90) {
        return '-';
      }
      if (Math.abs(value19) < 0.5) {
        return 'C';
      }
      return (value19 > 0 ? 'R ' : 'L ') + Math.abs(value19).toFixed(1) + " dB";
    }
    function run20(value19, options) {
      run9(value19, options, "Stereo Field", "Correlation " + (value4 >= 0 ? '+' : '') + value4.toFixed(2));
      run15(value19, compute5(compute4(compute3(options, 8), 16), 14), buffer2, buffer3, value4);
      value19.fillStyle = "#909098";
      run6(value19, 10);
      run7(value19, "Balance " + compute16(), compute2(options.x + 8, options.y + options.h - 8 - 14, options.w - 16, 14));
      run8(value19, compute2(options.x, options.y, 22, 18));
    }
    function run21(value19) {
      if (value19) {
        value18++;
      }
      [compute15, run18, run19, run20].forEach(function(callback, idx) {
        var options = items8[idx];
        if (!options || value19 && idx == 0 && value18 % 5) {
          return;
        }
        var ctx = options.g;
        ctx.clearRect(0, 0, options.w, options.h);
        if (mapped2[idx]) {
          callback(ctx, compute2(0, 0, options.w, options.h));
        } else {
          var temp2 = compute2(0, 0, options.w, options.h);
          run2(ctx, temp2, 4, compute("#333338", 0.12));
          run3(ctx, compute3(temp2, 0.5), 4, "#151517", 1);
          var x = 11, y = 9;
          ctx.fillStyle = "#909098";
          ctx.beginPath();
          ctx.moveTo(x - 2, y - 4);
          ctx.lineTo(x - 2, y + 4);
          ctx.lineTo(x + 3, y);
          ctx.fill();
          run6(ctx, 11, true);
          run7(ctx, names2[idx], compute4(compute2(22, 0, options.w - 22, 18), 0), "left");
        }
      });
    }
    function scope() {
      if (AndroidEngine && AndroidEngine.scope) {
        try {
          var text4 = atob(AndroidEngine.scope(value2)), count = text4.length >> 2, buffer4 = new Float32Array(count), buffer5 = new Float32Array(count);
          for (var k = 0; k < count; k++) {
            var index2 = k * 4, code = text4.charCodeAt(index2) | text4.charCodeAt(index2 + 1) << 8, code2 = text4.charCodeAt(index2 + 2) | text4.charCodeAt(index2 + 3) << 8;
            if (code & 32768) {
              code -= 65536;
            }
            if (code2 & 32768) {
              code2 -= 65536;
            }
            buffer4[k] = code / 32767;
            buffer5[k] = code2 / 32767;
          }
          return {
            l: buffer4,
            r: buffer5
          };
        } catch (err) {}
      }
      var buffer6 = new Float32Array(value2), buffer7 = new Float32Array(value2);
      for (var n = 0; n < value2; n++) {
        var value19 = (value14 + n) / value, value20 = 0.25 * Math.sin((2) * Math.PI * 220 * value19) + 0.12 * Math.sin((2) * Math.PI * 1760 * value19) + 0.05 * (Math.random() - 0.5);
        buffer6[n] = value20 + 0.12 * Math.sin((2) * Math.PI * 660 * value19);
        buffer7[n] = value20 + 0.1 * Math.sin((2) * Math.PI * 990 * value19);
      }
      return value14 += 2160,  {
        l: buffer6,
        r: buffer7
      };
    }
    var float64Array2 = null, float64Array3 = null, value17 = 0, value18 = 0;
    function run22(options, value19) {
      var l = options.l, r = options.r, len = l.length;
      if (!len) {
        return;
      }
      var max = Math.max(0, len - 2160), len2 = len - max, value20 = 0, value21 = 0, value22 = 0, value23 = 0, value24 = 0, idx;
      for (idx = max; idx < len; idx++) {
        var lItem = l[idx], rItem = r[idx];
        value20 += lItem * lItem;
        value21 += rItem * rItem;
        value22 += lItem * rItem;
        if (Math.abs(lItem) > value23) {
          value23 = Math.abs(lItem);
        }
        if (Math.abs(rItem) > value24) {
          value24 = Math.abs(rItem);
        }
      }
      var root = value22 / Math.sqrt(Math.max(value20 * value21, 1e-12));
      value4 = value4 * 0.59 + (isFinite(root) ? root : 0) * 0.41;
      var value25 = 1 - Math.exp(-value19 / 0.065);
      values[0] += value25 * (value20 / len2 - values[0]);
      values[1] += value25 * (value21 / len2 - values[1]);
      items5 = [(10) * Math.log10(Math.max(values[0], 1e-10)), 10 * Math.log10(Math.max(values[1], 1e-10))];
      var value26 = compute13(Math.max(value23, value24)), value27 = 10 * Math.log10(Math.max((value20 + value21) / ((2) * len2), 1e-10));
      value5 = value26 > -90 ? Math.max(0, value26 - value27) : 0;
      [compute13(value23), compute13(value24)].forEach(function(item3, index2) {
        var options2 = items3[index2];
        options2.v = item3 >= options2.v ? item3 : Math.max(item3, options2.v - 20 * value19);
        options2.mx = Math.max(options2.mx, item3);
        if (item3 >= options2.p) {
          options2.p = item3;
          options2.t = 1.5;
        } else {
          if ((options2.t -= value19) <= 0) {
            options2.p = Math.max(options2.v, options2.p - 20 * value19);
          }
        }
      });
      var max2 = Math.max(0, len - 1024);
      for (idx = 0; idx < 1024; idx++) {
        buffer2[idx] = l[max2 + idx] || 0;
        buffer3[idx] = r[max2 + idx] || 0;
      }
      if (mapped2[2]) {
        if (!float64Array2) {
          float64Array2 = new Float64Array(value2);
          float64Array3 = new Float64Array(value2);
        }
        var ctx = float64Array2, items9 = float64Array3;
        ctx.fill(0);
        items9.fill(0);
        for (idx = 0; idx < len && idx < value2; idx++) {
          ctx[idx] = (l[idx] + r[idx]) * 0.5 * buffer[idx];
        }
        run16(ctx, items9);
        var value28 = flag3 ? 0.32 : 0.83;
        for (var k = 0; k < index; k++) {
          var value29 = 30 * Math.pow(666.6666666666666, k / index), value30 = 30 * Math.pow(666.6666666666666, (k + 1) / index), value31 = value29 / value * value2 | 0, min = Math.min(value2 / 2, Math.max(value31 + 1, value30 / value * value2 | 0)), value32 = 0;
          for (var max3 = Math.max(1, Math.min(value2 / 2 - 1, value31)); max3 < min; max3++) {
            value32 = Math.max(value32, Math.hypot(ctx[max3], items9[max3]));
          }
          var value33 = compute17(value32 * 4 / value2);
          items4[k] += (value33 - items4[k]) * (value33 > items4[k] ? Math.max(value28, 0.94) : value28);
        }
      }
    }
    function compute17(value19) {
      return value19 > 0.00001 ? 20 * Math.log10(value19) : -100;
    }
    function loudness() {
      if (AndroidEngine && AndroidEngine.loudness) {
        try {
          var mapped3 = AndroidEngine.loudness().split(',').map(Number);
          value6 = mapped3[1];
          value7 = mapped3[2];
          value8 = mapped3[3];
        } catch (err) {}
      } else {
        value6 = -14.8 + Math.sin(value14 / 90000) * 1.5;
        value7 = -14.6;
        value8 = -1.3;
      }
      var now = Date.now();
      if (now - value11 > 250) {
        value11 = now;
        if (value6 > -70) {
          items6.push(value6);
          if (items6.length > 7200) {
            items6.shift();
          }
        }
        if (items6.length > 8) {
          var value19 = 0;
          items6.forEach(function(value21) {
            value19 += Math.pow(10, value21 / 10);
          });
          var value20 = 10 * Math.log10(value19 / items6.length) - 20, sortResult = items6.filter(function(value21) {
            return value21 >= value20;
          }).sort(function(a, b) {
            return a - b;
          });
          if (sortResult.length > 4) {
            var compute18 = function(value21) {
              return sortResult[Math.min(sortResult.length - 1, Math.floor(value21 * (sortResult.length - 1)))];
            };
            value9 = compute18(0.95) - compute18(0.1);
          }
        }
        value10 = value6 > -70 && value8 > -99 ? Math.max(0, value8 - value6) : 0;
      }
      if (now - value12 > 1000) {
        value12 = now;
        if (value6 > -99) {
          items7.push(value6);
          if (items7.length > 600) {
            items7.shift();
          }
        }
      }
    }
    function run23() {
      var items9 = [compute10(value6) + (" LUFS short term, ") + compute10(value7) + (" LUFS integrated, true peak ") + compute10(value8) + ' dBTP', flag2 ? 'L ' + (items5[0] - value3).toFixed(1) + (" VU, R ") + (items5[1] - value3).toFixed(1) + " VU" : 'L ' + compute10(items3[0].v) + (" dB, R ") + compute10(items3[1].v) + " dB", "Spectrum 30 Hz - 20 kHz", "Correlation " + value4.toFixed(2) + (", Balance ") + compute16()];
      items8.forEach(function(item2, idx) {
        if (item2 && mapped2[idx]) {
          item2.c.setAttribute("aria-label", names2[idx] + ': ' + items9[idx]);
        }
      });
    }
    var timer = setInterval(function() {
      if (!document.body.contains(el)) {
        clearInterval(timer);
        try {
          if (AndroidEngine && AndroidEngine.setScopeSrc) {
            AndroidEngine.setScopeSrc(-1);
          }
          if (AndroidEngine && AndroidEngine.setLoudnessOn) {
            AndroidEngine.setLoudnessOn(false);
          }
        } catch (err) {} return;
      }
      var isLength = el.getClientRects().length > 0;
      if (isLength !== flag4) {
        flag4 = isLength;
        sync();
      }
      if (!isLength || window.__gpkHidden) {
        return;
      }
      if (el.clientWidth + 'x' + el.clientHeight !== text3) {
        build5();
        return;
      }
      var now = Date.now(), min = value16 ? Math.min(0.2, (now - value16) / 1000) : 0.066;
      value16 = now;
      if (flag) {
        return;
      }
      loudness();
      run22(scope(), min);
      if (now - value17 >= 90) {
        value17 = now;
        build6();
      }
      if (++value15 % 15 == 0) {
        run23();
      }
      run21(true);
    }, 50);
    sync();
    build5();
  };
  AM.meterSources = names;
}
());
