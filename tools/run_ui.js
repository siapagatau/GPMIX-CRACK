/* Menjalankan UI mixer di Node dengan DOM tiruan dan menulis jejak perilaku. */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const { createEnv } = require('./domsim.js');

function stubValue(name, clock) {
  const meters = []; for (let i = 0; i < 15; i++) { const on = [0, 2, 4, 5, 6].includes(i); const v = on ? -40 + (clock % 20) : -100; meters.push(v.toFixed(1), (v - 1).toFixed(1)); }
  switch (name) {
    case 'meters': return meters.join(',');
    case 'mutes': case 'solos': return '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0';
    case 'maxInputs': return 2; case 'bufferMode': return 2; case 'getBrowserBuf': return 0; case 'tempo': return 0;
    case 'sampleRateInfo': return JSON.stringify({ sel: 48000, list: [44100, 48000] });
    case 'stats': return JSON.stringify({ sr: 48000, buf: 256, burst: 256, inCh: 1, lat: 10, engLat: 5, xrun: 0, restarts: 0, why: '-', ign: 0, usbOn: false, usbInfo: '', usbMsg: 'Mati', cpu: 3, cpuPeak: 9, cpuMode: 0, boost: 0, boostMask: 0, perf: 2, share: 1, mmapIn: false, mmapOut: false, test: -1, testDetail: '', lp: '', fxl: '', powerSave: false, thermal: 0, bt: false, speaker: false, dryM: 0, dryB: 0, hook: 'menunggu', inPk: [-100, -100], prof: [0, 0, 0, 0, 0, 3] });
    case 'calStatus': return JSON.stringify({ running: false, step: 0, total: 0, message: '', route: 'Android', results: [], best: null, config: { mode: 2, preset: 0, usage: 0, outBursts: 0, micQ: 0, adaptive: 1, cushion: 0 } });
    case 'usbSettings': return JSON.stringify({ on: false, lock: false, maxOut: 2, pairs: 1, gpairs: 0, maono: false, maonoOn: false, auto: false, autoNote: '', present: false, urbMs: 2, urbs: 5, block: 0 });
    case 'presetList': return '[]'; case 'presetGet': return 'null'; case 'presetPath': return '/p'; case 'presetPut': case 'presetDelete': return true;
    case 'playerState': return JSON.stringify({ list: [{ name: 'lagu.mp3', dur: 180000 }], cur: 0, playing: true, pos: 61000, dur: 180000, p: 0.33, repeat: 0, shuffle: 0, fade: 0 });
    case 'recStatus': return JSON.stringify({ on: false, secs: 0, src: 0, dropped: 0 });
    case 'recStop': return JSON.stringify({ name: 'x.wav', secs: 3, where: 'Music/GPMix' });
    case 'recFolder': return JSON.stringify({ name: 'Music/GPMix', custom: false, ask: false });
    case 'recHistory': return JSON.stringify([{ n: 'a.wav', u: '/a.wav' }]);
    case 'getLang': return 'id'; case 'appVersion': return '2.1.0';
    case 'filterStatus': return JSON.stringify({ auto: false, running: false, last: 0 });
    case 'updateStatus': return JSON.stringify({ state: 'none', running: false, name: '' });
    case 'remoteInfo': return JSON.stringify({ on: false, running: false, auto: false, clients: 0, code: '', ip: '', port: 0 });
    case 'crashInfo': return 'Belum ada crash'; case 'loudness': return '0,-23.0,-22.5,-3.0'; case 'dockLayout': return '';
    case 'appCaptureOn': return false; case 'scope': case 'harmony': case 'sendMutes': return '';
    case 'recPlayLast': return false;
  }
  return null;
}

function run(dir, rounds) {
  const trace = [];
  const env = createEnv({ trace });
  const win = env.win;
  win.GPNative = { call(name, args) { if (!/^(meters|mutes|solos|sendMutes|harmony|playerState|recStatus|loudness|scope|stats|calStatus|usbSettings)$/.test(name)) trace.push('engine ' + name + ' ' + args); return JSON.stringify(stubValue(name, Math.floor(env.clockNow() / 120))); } };
  win.__clock = env.clockNow;
  const ctx = vm.createContext(win);
  vm.runInContext('Math.random=(function(){var s=12345;return function(){s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}})();Date.now=function(){return __clock()};', ctx);
  const html = fs.readFileSync(path.join(dir, 'app.html'), 'utf8');
  // <div id="app"> di body
  env.document.body.innerHTML = '<div id="app"></div>';
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const errors = [];
  for (const f of order) {
    try { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }); }
    catch (e) { errors.push(f + ': ' + e.message); trace.push('LOADERR ' + f + ' ' + e.message); }
  }
  for (const code of inline) {
    try { vm.runInContext(code, ctx, { filename: 'inline' }); } catch (e) { errors.push('inline: ' + e.message); trace.push('INLINEERR ' + e.message); }
  }
  env.advance(1500);
  // sumber kejadian
  for (let r = 0; r < rounds; r++) {
    const all = env.queryAll(env.document.body, '*', false);
    if (!all.length) break;
    const el = all[(r * 7) % all.length];
    env.fire(el, 'click', {});
    if (r % 3 === 0) { env.fire(el, 'pointerdown', { clientX: 20 + r, clientY: 30 }); env.fire(el, 'pointermove', { clientX: 40 + r, clientY: 20 }); env.fire(el, 'pointerup', { clientX: 40 + r, clientY: 20 }); }
    if (r % 5 === 0) env.fire(el, 'keydown', { key: 'Enter' });
    if (r % 11 === 0) env.fire(el, 'input', {});
    if (r % 13 === 0) env.fire(el, 'change', {});
    env.advance(60);
  }
  env.advance(3000);

  // --- pasang tiap panel secara langsung lalu "sentuh" semua elemennya ---
  function poke(root, cap) {
    const seen = new Set();
    for (let pass = 0; pass < 3; pass++) {
      const all = env.queryAll(root, '*', false);
      let n = 0;
      for (const el of all) {
        const sig = env.tagId(el) + '|' + (el._text || '').slice(0, 16) + '|' + (el.parentNode && el.parentNode.nodeType === 1 ? env.tagId(el.parentNode) : '');
        if (seen.has(sig)) continue;
        seen.add(sig);
        if (++n > cap) break;
        env.fire(el, 'click', {});
        env.fire(el, 'pointerdown', { clientX: 25, clientY: 30 });
        env.fire(el, 'pointermove', { clientX: 60, clientY: 20 });
        env.fire(el, 'pointerup', { clientX: 60, clientY: 20 });
        env.fire(el, 'keydown', { key: 'Enter' });
        env.fire(el, 'input', {});
        env.fire(el, 'change', {});
        env.advance(40);
      }
    }
  }
  const AMo = vm.runInContext('window.AM', ctx);
  const mounts = [['mountAudio', []], ['mountPlayer', []], ['mountScenes', []], ['mountSettings', []], ['mountManual', []], ['mountRecorder', []],
    ['mountMeter', ['Master']], ['mountMeter', ['Mic 1']], ['mountMeter', ['Browser']], ['mountSettingsTabs', []]];
  for (const [name, args] of mounts) {
    if (typeof AMo[name] !== 'function') { trace.push('NOMOUNT ' + name); continue; }
    const host = env.document.createElement('div');
    host.setAttribute('id', 'host_' + name + (args[0] || ''));
    env.document.body.appendChild(host);
    try { AMo[name](name === 'mountSettingsTabs' ? host : host, ...args); } catch (e) { trace.push('ERROR mount ' + name + ': ' + e.message); errors.push(name + ': ' + e.message); }
    env.advance(1500);
    poke(host, 160);
    env.advance(2000);
  }
  // sapuan akhir pada seluruh halaman, beberapa putaran supaya editor plug-in ikut terbuka
  for (let round = 0; round < 2; round++) { poke(env.document.body, 300); env.advance(1000); }
  return { trace, errors };
}

module.exports = { run };
if (require.main === module) {
  const dir = process.argv[2], out = process.argv[3], rounds = +(process.argv[4] || 400);
  const r = run(dir, rounds);
  fs.writeFileSync(out, r.trace.join('\n'));
  const errs = r.trace.filter(l => /ERR/.test(l));
  console.log('jejak', r.trace.length, 'baris; error', errs.length);
  const uniq = [...new Set(errs)]; uniq.slice(0, 25).forEach(e => console.log('  ', e.slice(0, 160)));
}
