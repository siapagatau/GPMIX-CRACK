/* DOM mini untuk menjalankan UI mixer di Node (uji perilaku). */
'use strict';

function createEnv(opts) {
  const trace = opts.trace;
  let clock = 1_000_000;
  const timers = []; let timerSeq = 1;
  const t = (s) => trace.push(s);
  const short = (s) => { s = String(s); return s.length > 80 ? s.length + ':' + hash(s) : s; };
  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  const VOID = new Set(['br', 'img', 'input', 'hr', 'meta', 'link']);
  const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': '\u00a0', '&#9654;': '▶', '&#10074;': '❚' };
  const decode = (s) => s.replace(/&#?\w+;/g, (m) => ENT[m] !== undefined ? ENT[m] : (m.startsWith('&#') ? String.fromCharCode(parseInt(m.slice(2, -1), 10)) : m));

  class Style {
    constructor(el) { Object.defineProperty(this, '__el', { value: el, enumerable: false }); }
  }
  function makeStyle(el) {
    const store = {};
    return new Proxy(store, {
      set(o, k, v) { o[k] = v; t(`style ${tagId(el)} ${String(k)}=${short(v)}`); return true; },
      get(o, k) { if (k === 'setProperty') return (n, v) => { o[n] = v; t(`style ${tagId(el)} ${n}=${short(v)}`); }; if (k === 'removeProperty') return (n) => { delete o[n]; }; if (k === 'getPropertyValue') return (n) => o[n] || ''; return o[k] === undefined ? '' : o[k]; }
    });
  }
  const tagId = (el) => el.tagName.toLowerCase() + (el._attrs.id ? '#' + el._attrs.id : '') + (el._attrs.class ? '.' + String(el._attrs.class).trim().split(/\s+/).join('.') : '');

  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase(); this.nodeType = 1; this._attrs = {}; this.children = []; this.parentNode = null; this._listeners = [];
      this.style = makeStyle(this); this._text = ''; this.value = ''; this.checked = false; this.disabled = false; this._classes = null;
      this.tabIndex = -1; this.title = ''; this.type = ''; this.onclick = null;
      this.scrollTop = 0; this.scrollLeft = 0; this.scrollHeight = 100; this.offsetWidth = 100; this.offsetHeight = 40; this.clientWidth = 100; this.clientHeight = 40; this.offsetTop = 0; this.offsetLeft = 0;
      const self = this;
      this.dataset = new Proxy({}, {
        get(o, k) { return self._attrs['data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())]; },
        set(o, k, v) { self._attrs['data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())] = String(v); return true; },
        has(o, k) { return ('data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())) in self._attrs; },
        deleteProperty(o, k) { delete self._attrs['data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())]; return true; }
      });
      this.classList = {
        add: (...c) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); c.forEach(x => s.add(x)); self._setClass([...s].join(' ')); },
        remove: (...c) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); c.forEach(x => s.delete(x)); self._setClass([...s].join(' ')); },
        toggle: (c, force) => { const s = new Set(self.className.split(/\s+/).filter(Boolean)); const has = s.has(c); const on = force === undefined ? !has : !!force; if (on) s.add(c); else s.delete(c); self._setClass([...s].join(' ')); return on; },
        contains: (c) => self.className.split(/\s+/).includes(c)
      };
    }
    _setClass(v) { this._attrs.class = v; t(`class ${tagId(this)} -> ${v}`); }
    get className() { return this._attrs.class || ''; }
    set className(v) { this._setClass(String(v)); }
    get id() { return this._attrs.id || ''; }
    set id(v) { this._attrs.id = String(v); }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this.children.forEach(c => { c.parentNode = null; }); this.children = []; this._text = String(v); t(`text ${tagId(this)} ${short(v)}`); }
    get innerText() { return this.textContent; }
    set innerText(v) { this.textContent = v; }
    get firstChild() { return this.children[0] || null; }
    get lastChild() { return this.children[this.children.length - 1] || null; }
    get firstElementChild() { return this.firstChild; }
    get nextSibling() { if (!this.parentNode) return null; const i = this.parentNode.children.indexOf(this); return this.parentNode.children[i + 1] || null; }
    get previousSibling() { if (!this.parentNode) return null; const i = this.parentNode.children.indexOf(this); return this.parentNode.children[i - 1] || null; }
    get parentElement() { return this.parentNode; }
    get childNodes() { return this.children; }
    get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === document.documentElement || n === document.body; }
    get innerHTML() { return (this._text ? this._text : '') + this.children.map(c => c.outerHTML).join(''); }
    set innerHTML(v) {
      v = String(v); this.children.forEach(c => { c.parentNode = null; }); this.children = []; this._text = '';
      t(`html ${tagId(this)} ${short(v)}`);
      parseInto(this, v);
    }
    get outerHTML() {
      const at = Object.keys(this._attrs).map(k => ` ${k}="${this._attrs[k]}"`).join('');
      const tag = this.tagName.toLowerCase();
      return VOID.has(tag) ? `<${tag}${at}>` : `<${tag}${at}>${this.innerHTML}</${tag}>`;
    }
    setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'value') this.value = String(v); t(`attr ${tagId(this)} ${k}=${short(v)}`); }
    getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; }
    hasAttribute(k) { return k in this._attrs; }
    removeAttribute(k) { delete this._attrs[k]; }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.children.push(c); c.parentNode = this; t(`append ${tagId(this)} <- ${tagId(c)}`); return c; }
    append(...cs) { cs.forEach(c => typeof c === 'string' ? (this._text += c) : this.appendChild(c)); }
    insertBefore(c, ref) { if (c.parentNode) c.parentNode.removeChild(c); const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); c.parentNode = this; t(`insert ${tagId(this)} <- ${tagId(c)}`); return c; }
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; t(`remove ${tagId(this)} -> ${tagId(c)}`); return c; }
    replaceChild(n, o) { const i = this.children.indexOf(o); if (i >= 0) { this.children[i] = n; n.parentNode = this; o.parentNode = null; } return o; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    cloneNode(deep) { const c = new Element(this.tagName); c._attrs = Object.assign({}, this._attrs); c._text = this._text; if (deep) this.children.forEach(x => c.appendChild(x.cloneNode(true))); return c; }
    contains(o) { for (let n = o; n; n = n.parentNode) if (n === this) return true; return false; }
    querySelector(sel) { return queryAll(this, sel, true)[0] || null; }
    querySelectorAll(sel) { return queryAll(this, sel, false); }
    getElementsByTagName(tag) { return queryAll(this, tag, false); }
    getElementsByClassName(c) { return queryAll(this, '.' + c, false); }
    matches(sel) { return matchesSel(this, sel); }
    closest(sel) { for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (matchesSel(n, sel)) return n; return null; }
    addEventListener(type, fn, o) { this._listeners.push({ type, fn }); }
    removeEventListener(type, fn) { this._listeners = this._listeners.filter(l => !(l.type === type && l.fn === fn)); }
    dispatchEvent(ev) { fire(this, ev.type, ev); return true; }
    getClientRects() { return [this.getBoundingClientRect()]; }
    getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40, x: 0, y: 0 }; }
    focus() { document.activeElement = this; t(`focus ${tagId(this)}`); }
    blur() { if (document.activeElement === this) document.activeElement = document.body; }
    click() { fire(this, 'click', {}); }
    select() { }
    setPointerCapture() { } releasePointerCapture() { } hasPointerCapture() { return false; }
    scrollIntoView() { }
    getContext() { return canvasCtx(); }
    toDataURL() { return 'data:'; }
    insertAdjacentHTML(pos, html) { const tmp = new Element('div'); parseInto(tmp, html); tmp.children.slice().forEach(c => this.appendChild(c)); }
    get options() { return this.children.filter(c => c.tagName === 'OPTION'); }
    get selectedIndex() { return Math.max(0, this.options.findIndex(o => o._attrs.value === this.value)); }
    set selectedIndex(i) { const o = this.options[i]; if (o) this.value = o._attrs.value !== undefined ? o._attrs.value : o.textContent; }
    get width() { return this._w || 300; } set width(v) { this._w = v; }
    get height() { return this._h || 150; } set height(v) { this._h = v; }
  }

  function canvasCtx() {
    const fns = {
      measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() { } }), createRadialGradient: () => ({ addColorStop() { } }),
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h })
    };
    return new Proxy({ canvas: { width: 300, height: 150 } }, {
      get(o, k) { if (k in o) return o[k]; if (k in fns) return fns[k]; return () => undefined; },
      set(o, k, v) { o[k] = v; return true; }
    });
  }

  function parseInto(parent, html) {
    const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)|</g;
    const stack = [parent]; let m;
    while ((m = re.exec(html))) {
      const top = stack[stack.length - 1];
      if (m[1]) { const tag = m[1].toUpperCase(); for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName === tag) { stack.length = i; break; } }
      else if (m[2]) {
        const el = new Element(m[2]); const at = m[3] || ''; const ar = /([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g; let a;
        while ((a = ar.exec(at))) { const v = a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] !== undefined ? a[4] : ''; el._attrs[a[1]] = decode(v); if (a[1] === 'value') el.value = decode(v); if (a[1] === 'type') el.type = decode(v); }
        top.children.push(el); el.parentNode = top;
        const tag = m[2].toLowerCase();
        if (tag === 'style' || tag === 'script') { const end = html.indexOf('</' + tag, re.lastIndex); const raw = html.slice(re.lastIndex, end < 0 ? html.length : end); el._text = raw; re.lastIndex = end < 0 ? html.length : html.indexOf('>', end) + 1; continue; }
        if (!VOID.has(tag) && !m[4]) stack.push(el);
      } else if (m[5]) { top._text += decode(m[5]); }
    }
  }

  // ---- selector ----
  function parseCompound(s) {
    const c = { tag: null, id: null, classes: [], attrs: [], pseudos: [] }; let i = 0;
    const m0 = s.match(/^[a-zA-Z][a-zA-Z0-9]*|^\*/); if (m0) { c.tag = m0[0] === '*' ? null : m0[0].toUpperCase(); i = m0[0].length; }
    while (i < s.length) {
      const ch = s[i];
      if (ch === '#') { const m = s.slice(i + 1).match(/^[\w-]+/); c.id = m[0]; i += 1 + m[0].length; }
      else if (ch === '.') { const m = s.slice(i + 1).match(/^[\w-]+/); c.classes.push(m[0]); i += 1 + m[0].length; }
      else if (ch === '[') { const j = s.indexOf(']', i); const body = s.slice(i + 1, j); const m = body.match(/^([\w-]+)(?:([~|^$*]?=)["']?(.*?)["']?)?$/); c.attrs.push({ name: m[1], op: m[2], val: m[3] }); i = j + 1; }
      else if (ch === ':') { const m = s.slice(i + 1).match(/^([\w-]+)(?:\((.*?)\))?/); c.pseudos.push({ name: m[1], arg: m[2] }); i += 1 + m[0].length; }
      else throw new Error('selector tidak didukung: ' + s);
    }
    return c;
  }
  function matchCompound(el, c) {
    if (c.tag && el.tagName !== c.tag) return false;
    if (c.id && el._attrs.id !== c.id) return false;
    for (const k of c.classes) if (!el.className.split(/\s+/).includes(k)) return false;
    for (const a of c.attrs) {
      const v = el._attrs[a.name]; if (v === undefined) return false;
      if (a.op === '=' && v !== a.val) return false; if (a.op === '^=' && !v.startsWith(a.val)) return false; if (a.op === '$=' && !v.endsWith(a.val)) return false; if (a.op === '*=' && !v.includes(a.val)) return false; if (a.op === '~=' && !v.split(/\s+/).includes(a.val)) return false;
    }
    for (const p of c.pseudos) {
      if (p.name === 'first-child') { if (!el.parentNode || el.parentNode.children[0] !== el) return false; }
      else if (p.name === 'last-child') { if (!el.parentNode || el.parentNode.children[el.parentNode.children.length - 1] !== el) return false; }
      else if (p.name === 'not') { if (matchesSel(el, p.arg)) return false; }
      else if (p.name === 'checked') { if (!el.checked) return false; }
      else if (p.name === 'scope') { if (el !== scopeRoot) return false; }
      else throw new Error('pseudo tidak didukung: ' + p.name);
    }
    return true;
  }
  function parseSel(sel) {
    return sel.split(',').map(g => {
      const parts = g.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/); const chain = []; let comb = ' ';
      for (const p of parts) { if (p === '>') { comb = '>'; continue; } chain.push({ comb, c: parseCompound(p) }); comb = ' '; }
      return chain;
    });
  }
  function matchChain(el, chain, idx) {
    const link = chain[idx]; if (!matchCompound(el, link.c)) return false;
    if (idx === 0) return true;
    if (link.comb === '>') return el.parentNode && el.parentNode.nodeType === 1 && matchChain(el.parentNode, chain, idx - 1);
    for (let n = el.parentNode; n && n.nodeType === 1; n = n.parentNode) if (matchChain(n, chain, idx - 1)) return true;
    return false;
  }
  const selCache = new Map();
  function matchesSel(el, sel) { let g = selCache.get(sel); if (!g) { g = parseSel(sel); selCache.set(sel, g); } return g.some(ch => matchChain(el, ch, ch.length - 1)); }
  let scopeRoot = null;
  function queryAll(root, sel, first) {
    const out = []; scopeRoot = root;
    (function walk(n) { for (const c of n.children) { if (matchesSel(c, sel)) { out.push(c); if (first) return true; } if (walk(c) && first) return true; } return false; })(root);
    return out;
  }

  // ---- event ----
  function fire(el, type, extra) {
    const ev = Object.assign({ type, target: el, currentTarget: el, bubbles: true, _stop: false, defaultPrevented: false, clientX: 0, clientY: 0, pointerId: 1, key: '', deltaY: 0, button: 0, shiftKey: false, ctrlKey: false, altKey: false, touches: [],
      preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this._stop = true; }, stopImmediatePropagation() { this._stop = true; }, composedPath() { return [el]; } }, extra || {});
    t(`fire ${type} ${tagId(el)}`);
    for (let n = el; n; n = n.parentNode) {
      ev.currentTarget = n;
      try {
        if (typeof n['on' + type] === 'function') n['on' + type].call(n, ev);
        for (const l of n._listeners.slice()) if (l.type === type) l.fn.call(n, ev);
      } catch (e) { t(`ERROR in ${type} handler: ${e && e.message}`); (global.__stacks = global.__stacks || []).push(e.stack.split("\n").slice(0,4).join(" | ")); }
      if (ev._stop) break;
    }
    if (type !== 'focus' && document._listeners) { for (const l of document._listeners.slice()) if (l.type === type && !el.isConnected) { /* sudah dihandle */ } }
    return ev;
  }

  const document = new Element('#document'); document.tagName = '#DOCUMENT'; document.nodeType = 9;
  const html = new Element('html'); const head = new Element('head'); const body = new Element('body');
  html.appendChild(head); html.appendChild(body);
  document.children = [html]; html.parentNode = null;
  document.documentElement = html; document.body = body; document.head = head;
  document.createElement = (tag) => new Element(tag);
  document.createElementNS = (ns, tag) => new Element(tag);
  document.createTextNode = (s) => { const e = new Element('#text'); e._text = String(s); return e; };
  document.getElementById = (id) => queryAll(html, '#' + id, true)[0] || null;
  document.querySelector = (sel) => queryAll(html, sel, true)[0] || null;
  document.querySelectorAll = (sel) => queryAll(html, sel, false);
  document.activeElement = body; document.hidden = false; document.fonts = { ready: Promise.resolve() };
  document.contains = (n) => html.contains(n);
  document.cookie = '';
  // document.addEventListener menyimpan listener pada document; fire() sampai ke document via parentNode chain
  html.parentNode = document;
  document.parentNode = null;

  const storage = () => { const m = new Map(); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] || null, get length() { return m.size; } }; };

  function advance(ms) {
    const end = clock + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = timers[0];
      if (!next || next.at > end) break;
      timers.shift(); clock = Math.max(clock, next.at);
      try { next.fn(); } catch (e) { t(`ERROR timer: ${e && e.message}`); if (!global.__firstStack) { global.__firstStack = e.stack; } }
      if (next.every) { next.at += Math.max(1, next.every); timers.push(next); }
    }
    clock = end;
  }

  const listeners = [];
  const win = {
    document, innerWidth: opts.width || 390, innerHeight: opts.height || 800, devicePixelRatio: 2, localStorage: storage(), sessionStorage: storage(),
    navigator: { userAgent: 'sim', language: 'id', maxTouchPoints: 5, clipboard: { writeText: () => Promise.resolve() } },
    location: { href: 'file:///android_asset/mixer/app.html', search: '', hash: '', protocol: 'file:' },
    setTimeout: (fn, ms) => { const id = timerSeq++; timers.push({ id, fn, at: clock + (ms || 0), every: 0 }); return id; },
    setInterval: (fn, ms) => { const id = timerSeq++; timers.push({ id, fn, at: clock + (ms || 0), every: ms || 1 }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    clearInterval: (id) => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    requestAnimationFrame: (fn) => { const id = timerSeq++; timers.push({ id, fn: () => fn(clock), at: clock + 16, every: 0 }); return id; },
    cancelAnimationFrame: (id) => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    getComputedStyle: () => ({ getPropertyValue: () => '', fontSize: '16px' }),
    matchMedia: () => ({ matches: false, addListener() { }, addEventListener() { } }),
    addEventListener: (type, fn) => listeners.push({ type, fn }),
    removeEventListener() { },
    performance: { now: () => clock - 1_000_000 },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'), btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    alert() { }, confirm() { return true; }, prompt() { return null; }, scrollTo() { },
    Image: function () { return new Element('img'); }, Event: function (type) { return { type }; }, CustomEvent: function (type) { return { type }; },
    AudioContext: undefined, webkitAudioContext: undefined,
    KeyboardEvent: function (type, init) { return Object.assign({ type, preventDefault() { }, stopPropagation() { } }, init || {}); },
    MutationObserver: function () { return { observe() { }, disconnect() { } }; },
    ResizeObserver: function () { return { observe() { }, disconnect() { } }; },
    console: { log() { }, warn() { }, error() { } }
  };
  win.window = win; win.self = win; win.top = win; win.parent = win;
  return { win, document, advance, fire, clockNow: () => clock, Element, trace, listeners, queryAll, tagId, docListeners: () => document._listeners };
}

module.exports = { createEnv };
