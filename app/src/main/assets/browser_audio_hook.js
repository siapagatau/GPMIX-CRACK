(function() {
  if (window.__gpkInit || !window.gpk) {
    return;
  }
  window.__gpkInit = 1;
  var random = Math.random() * 2147483646 + 1 | 0, text = '', audioCtx = null, node = null, promise = null, text2 = '', weakSet = new WeakSet(), value = 0, flag = false, options = null;
  try {
    gpk.onmessage = function(ev) {
      var text3 = String(ev.data);
      if (text3 === "b64") {
        flag = true;
      } else {
        if (text3.indexOf("calmmin:") === 0 && options) {
          options.setMin(+text3.slice(8));
        } else {
          if (text3 === "calmskip" && options) {
            options.skip();
          }
        }
      }
    };
  } catch (err) {} function compute(value4) {
    var text3 = '', uint8Array = new Uint8Array(value4);
    for (var i = 0; i < uint8Array.length; i += 8192) {
      text3 += String.fromCharCode.apply(null, uint8Array.subarray(i, i + 8192));
    }
    return "pcm:" + btoa(text3);
  }
  var gpkLimiter = null, value2 = 0;
  function run(items, item, value4) {
    if (typeof GpkLimiter === "function") {
      if (!gpkLimiter || gpkLimiter.rate !== value4) {
        gpkLimiter = new GpkLimiter(value4, 1);
      }
      var now = performance.now(), take = gpkLimiter.take(now, items, item, 128);
      items = take[0];
      item = take[1];
      if (now - value2 >= 30000) {
        if (value2 > 0 && gpkLimiter.dropped > 0) {
          try {
            gpk.postMessage("lim:" + gpkLimiter.dropped + ':' + (gpkLimiter.sent + gpkLimiter.dropped) + ':' + value4);
          } catch (err) {}
        }
        gpkLimiter.dropped = 0;
        gpkLimiter.sent = 0;
        value2 = now;
      }
      if (items.length === 0) {
        return;
      }
    }
    var len = items.length, arrayBuffer = new ArrayBuffer(8 + len * 4), dataView = new DataView(arrayBuffer);
    dataView.setInt32(0, value4, true);
    dataView.setInt32(4, random, true);
    var int16Array = new Int16Array(arrayBuffer, 8, len * 2);
    for (var i = 0; i < len; i++) {
      var value5 = items[i], itemItem = item[i];
      value5 = value5 > 1 ? 1 : value5 < -1 ? -1 : value5;
      itemItem = itemItem > 1 ? 1 : itemItem < -1 ? -1 : itemItem;
      int16Array[(2) * i] = value5 * 32767;
      int16Array[(2) * i + 1] = itemItem * 32767;
    }
    try {
      if (flag) {
        gpk.postMessage(compute(arrayBuffer));
      } else {
        gpk.postMessage(arrayBuffer);
      }
    } catch (err) {
      flag = true;
      try {
        gpk.postMessage(compute(arrayBuffer));
      } catch (err2) {}
    }
  }
  function run2() {
    text2 = 'script';
    node = audioCtx.createScriptProcessor(2048, 2, 2);
    var sampleRate = audioCtx.sampleRate;
    node.onaudioprocess = function(ev) {
      var samples = ev.inputBuffer.getChannelData(0), channelData = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : samples;
      run(samples, channelData, sampleRate);
    };
    var gainNode = audioCtx.createGain();
    gainNode.gain.value = 0;
    node.connect(gainNode);
    gainNode.connect(audioCtx.destination);
  }
  function compute2() {
    if (promise) {
      return promise;
    }
    var AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext({
      latencyHint: "interactive"
    });
    text = audioCtx.sinkId && typeof audioCtx.sinkId === "object" && audioCtx.sinkId.type === "none" ? 'none' : "perangkat";
    var value4 = -1, value5 = 0;
    return setInterval(function() {
      if (!audioCtx || audioCtx.state !== "running" || value === 0) {
        value4 = -1;
        return;
      }
      var currentTime = audioCtx.currentTime, now = performance.now();
      if (value4 >= 0 && now - value5 > 1000) {
        try {
          gpk.postMessage("clk:" + ((currentTime - value4) / ((now - value5) / 1000)).toFixed(3) + ':' + text);
        } catch (err) {}
      }
      value4 = currentTime;
      value5 = now;
    }, 30000), promise = new Promise(function(callback) {
      if (!audioCtx.audioWorklet || !window.AudioWorkletNode) {
        return run2(), callback();
      }
      var origin = location.origin + ("/__gpk_worklet.js");
      audioCtx.audioWorklet.addModule(origin).then(function() {
        node = new AudioWorkletNode(audioCtx, "gpk-cap",  {
          numberOfInputs: 0x1,
          numberOfOutputs: 0x1,
          outputChannelCount: [2]
        });
        text2 = "worklet";
        var sampleRate = audioCtx.sampleRate;
        node.port.onmessage = function(ev) {
          run(ev.data.l, ev.data.r, sampleRate);
        };
        var gainNode = audioCtx.createGain();
        gainNode.gain.value = 0;
        node.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        callback();
        compute3(node, sampleRate);
      })["catch"](function() {
        run2();
        callback();
      });
    }), promise;
  }
  function run3(text3) {
    try {
      gpk.postMessage("path:" + text3);
    } catch (err) {}
  }
  function compute3(worker, value4) {
    var options2 = null, flag2 = false, flag3 = false, timerId = 0;
    function run6(text3) {
      if (flag3) {
        return;
      }
      flag3 = true;
      clearTimeout(timerId);
      if (flag2) {
        try {
          worker.port.postMessage({
            back: 0x1
          });
        } catch (err) {}
      }
      try {
        if (options2) {
          options2.terminate();
        }
      } catch (err) {} run3("biasa:" + text3);
    }
    try {
      var origin = location.origin + ("/__gpk_sender.js");
      if (window.trustedTypes && window.trustedTypes.createPolicy) {
        origin = window.trustedTypes.createPolicy("gpk" + random,  {
          createScriptURL: function(value5) {
            return value5;
          }
        }).createScriptURL(origin);
      }
      options2 = new Worker(origin);
    } catch (err) {
      run6("aturan");
      return;
    }
    options2.onerror = function() {
      run6("worker");
    };
    options2.onmessage = function(ev) {
      var data = ev.data || {};
      if (data.fail) {
        run6(data.fail === "ping" ? "ping" : 'kirim');
        return;
      }
      if (!data.ready || flag3 || flag2) {
        return;
      }
      try {
        clearTimeout(timerId);
        var messageChannel = new MessageChannel();
        options2.postMessage({
          'in': messageChannel.port2,
          rate: value4,
          src: random
        }, [messageChannel.port2]);
        worker.port.postMessage({
          out: messageChannel.port1
        }, [messageChannel.port1]);
        flag2 = true;
        run3("worker");
      } catch (err) {
        run6("worker");
      }
    };
    timerId = setTimeout(function() {
      run6("timeout");
    }, 4000);
  }
  function run4(value4) {
    if (weakSet.has(value4)) {
      return;
    }
    weakSet.add(value4);
    compute2().then(function() {
      try {
        var mediaElementSource = audioCtx.createMediaElementSource(value4);
        mediaElementSource.connect(node);
        value++;
        if (audioCtx.state !== "running") {
          audioCtx.resume();
        }
        gpk.postMessage("attached:" + text2 + (", keluaran ") + text);
      } catch (err) {
        weakSet["delete"](value4);
        gpk.postMessage("error:" + err);
      }
    });
  }
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function() {
    run4(this);
    return play.apply(this, arguments);
  };
  setInterval(function() {
    [].forEach.call(document.querySelectorAll("video,audio"), function(value4) {
      if (!value4.paused) {
        run4(value4);
      }
    });
    if (audioCtx && value > 0 && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }, 800);
  function compute4(options2) {
    try {
      var buffered = options2.buffered, currentTime = options2.currentTime;
      for (var i = 0; i < buffered.length; i++) {
        if (buffered.start(i) <= currentTime + 0.5 && buffered.end(i) >= currentTime) {
          return buffered.end(i) - currentTime;
        }
      }
    } catch (err) {} return 0;
  }
  var value3 = 0;
  ["pointerdown", "keydown", "touchstart"].forEach(function(value4) {
    window.addEventListener(value4, function() {
      value3 = performance.now();
    }, true);
  });
  document.addEventListener("loadstart", function(ev) {
    var target = ev.target;
    if (target && target.tagName && /^(VIDEO|AUDIO)$/.test(target.tagName)) {
      target.__gpkFresh = 1;
    }
  }, true);
  document.addEventListener("playing", function(ev) {
    var buffer = ev.target;
    if (!buffer || !buffer.__gpkFresh) {
      return;
    }
    buffer.__gpkFresh = 0;
    if (window.__gpkNoCalm || buffer.__gpkCalming || buffer.muted || buffer.volume === 0 || isFinite(buffer.duration) && buffer.duration > 0 && buffer.duration < 15) {
      return;
    }
    run5(buffer);
  }, true);
  function run5(buffer) {
    var now = performance.now(), now3 = now, now4 = now, flag2 = false, value4 = 0, value5 = 0, value6 = 0, now5 = now, value7 = 1000, value8 = 15000, flag3 = false;
    options = {
      setMin: function(value9) {
        if (value9 > 0) {
          value7 = value9;
          value8 = value9 + 5000;
          flag3 = true;
        }
      },
      skip: function() {
        run6(6, true);
      }
    };
    buffer.__gpkCalming = 1;
    try {
      gpk.postMessage("calm:start");
    } catch (err) {} try {
      buffer.pause();
    } catch (err) {} function onPlay() {
      if (flag2) {
        return;
      }
      if (value3 > now) {
        run6(2, false);
        return;
      }
      if (++value4 > 3) {
        run6(5, false);
        return;
      }
      try {
        buffer.pause();
      } catch (err) {}
    }
    function run6(text3, value9) {
      if (flag2) {
        return;
      }
      flag2 = true;
      clearInterval(value5);
      buffer.removeEventListener("play", onPlay, true);
      buffer.__gpkCalming = 0;
      options = null;
      try {
        gpk.postMessage("calm:end:" + text3 + ':' + Math.round(performance.now() - now) + ':' + Math.round(compute4(buffer) * 10));
      } catch (err) {} if (value9) {
        try {
          if (flag3) {
            try {
              buffer.currentTime = 0;
            } catch (err) {}
          }
          var playResult = buffer.play();
          if (playResult && playResult["catch"]) {
            playResult["catch"](function() {
              try {
                gpk.postMessage("calm:resumefail");
              } catch (err) {}
            });
          }
        } catch (err) {}
      }
    }
    buffer.addEventListener("play", onPlay, true);
    value5 = setInterval(function() {
      var now2 = performance.now(), value9 = now2 - now3 - 100;
      now3 = now2;
      if (value9 > 50) {
        now4 = now2;
      }
      if (!buffer.isConnected) {
        run6(3, false);
        return;
      }
      var value10 = compute4(buffer), isDuration = isFinite(buffer.duration) && buffer.duration > 0 && buffer.currentTime + value10 >= buffer.duration - 0.5;
      if (value10 > value6 + 0.2) {
        value6 = value10;
        now5 = now2;
      }
      var flag4 = value10 >= 20 || isDuration || value10 >= 6 && now2 - now5 >= 2000;
      if (now2 - now >= value7 && now2 - now4 >= 1000 && flag4) {
        run6(0, true);
      } else {
        if (now2 - now >= value8) {
          run6(1, true);
        }
      }
    }, 100);
  }
}
());
