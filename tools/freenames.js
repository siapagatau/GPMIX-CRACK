const {analyze}=require('./analyze.js'); const fs=require('fs');
const KNOWN=new Set('window document Math JSON Object Array String Number Boolean Date RegExp Error undefined NaN Infinity arguments isNaN isFinite parseInt parseFloat console navigator location history screen performance setTimeout setInterval clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame localStorage sessionStorage atob btoa AM AndroidEngine AndroidEngine2 Float32Array Float64Array Uint8Array Uint8ClampedArray Int16Array Int32Array Uint16Array Uint32Array ArrayBuffer DataView Promise Map Set WeakMap Image Event CustomEvent MutationObserver ResizeObserver getComputedStyle matchMedia devicePixelRatio innerWidth innerHeight encodeURIComponent decodeURIComponent escape unescape Symbol Intl TextEncoder TextDecoder fetch Blob URL XMLHttpRequest Worker AudioContext webkitAudioContext HTMLElement Element Node Notification gpk Response module exports require lastLand build'.split(' '));
for (const f of process.argv.slice(2)) {
  const info=analyze(fs.readFileSync(f,'utf8'));
  const free={};
  for (const s of info.scopes) s.free.forEach(n=>{ if(!KNOWN.has(n)) free[n]=(free[n]||0)+1; });
  console.log(f.split('/').pop().padEnd(14), JSON.stringify(free));
}
