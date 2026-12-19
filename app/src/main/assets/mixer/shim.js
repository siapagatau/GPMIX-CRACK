/* Jembatan JS -> Kotlin. Semua method lewat satu pintu JSON (GPNative.call) supaya
   tipe argumen tidak perlu dikonversi oleh WebView. Daftar method = kontrak AndroidEngine. */
(function () {
  if (!window.GPNative) { return; }
  var names = ["addInsert","appCapture","appCaptureOn","appVersion","browserFaderChanged","bufferMode","calStatus","calibrate","closeMixer","copyText","crashClear","crashInfo","crashShare","dockLayout","faderLocks","filterStatus","filterUpdateNow","firstRunDone","getBrowserBuf","getLang","harmony","loudness","loudnessReset","maxInputs","meters","mutes","padFaderChanged","panelState","pickLyrics","playerCmd","playerFaderChanged","playerState","presetDelete","presetGet","presetList","presetPath","presetPut","recClearFolder","recFolder","recHistory","recPickFolder","recPlayLast","recSetAsk","recStart","recStatus","recStop","recTrash","recUndo","restartAudio","sampleRateInfo","sceneApplied","sceneExport","sceneImport","sceneReset","scope","sendMutes","setAuxNames","setBrowserBuf","setBuffer","setBufferSamples","setCpuPriority","setDockInserts","setDockLayout","setDuckKey","setFadeMs","setFader","setFilterAuto","setGain","setGuest2Input","setGuestInput","setGuestPairs","setHarmKey","setInsertOn","setInsertOrder","setInsertRemoved","setLang","setLiveFx","setLoudnessOn","setMaonoRoute","setMicSource","setMute","setOutPairs","setPan","setParam","setPreset","setRoomSend","setSampleRate","setScopeSrc","setSendDb","setSendMute","setSendPre","setSolo","setStereoPan","setUndoState","setUsage","setUsbAuto","setUsbDirect","setUsbLock","solos","startLatencyTest","stats","tempo","toast","uiReady","updateCheckNow","updateOpen","updateStatus","usbSettings"];
  var E = {};
  names.forEach(function (n) {
    E[n] = function () {
      var a = [];
      for (var i = 0; i < arguments.length; i++) { a.push(arguments[i] === undefined ? null : arguments[i]); }
      var r = GPNative.call(n, JSON.stringify(a));
      try { return JSON.parse(r); } catch (e) { return r; }
    };
  });
  window.AndroidEngine = E;
})();
