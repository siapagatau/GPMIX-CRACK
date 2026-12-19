const fs = require('fs');
const { analyze } = require('./analyze.js');

const RESERVED = new Set(('break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await async of ' +
  'window document Math JSON Object Array String Number Boolean Date RegExp Error Promise Map Set undefined NaN Infinity arguments eval isNaN isFinite parseInt parseFloat console navigator location history screen performance event name parent top self frames length status ' +
  'AM AndroidEngine AudioContext setTimeout setInterval clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame localStorage sessionStorage fetch Worker Blob URL atob btoa encodeURIComponent decodeURIComponent').split(' '));

const BAD = /^(arg\d+|(num|list|el|text|flag|obj|fn|tmp|helper|item|data|els|str|val|idx|res|result|map|arr|key|node|part|parts|rect|count|len|pos|ctx|err|cb|ev|tick|now|width|height|timerId|canUndo|clientY|clientX|parentNode|scrollTop|scrollLeft|getComputedStyle|exec|play|samples|worker|audioCtx|i|j|k|g|x|y|n|s|m|o|e|a|b|c|d|w|h|t|p|q|r|u|v)\d+|float32Array\d*|float64Array\d*|AM\d+|AndroidEngine\d+|\w+Fn\d*|\w+Val\d*|\w+El\d+|helper|fn|tmp|obj|num|list|el|text|flag|els|str|arg)$/;

const camel = (s) => {
  const parts = String(s).split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (!parts.length) return null;
  let r = parts.map((p, i) => i === 0 ? p.charAt(0).toLowerCase() + p.slice(1) : p.charAt(0).toUpperCase() + p.slice(1)).join('');
  r = r.replace(/^[0-9]+/, '');
  return r && /^[A-Za-z_$][\w$]*$/.test(r) ? r : null;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const isId = (n, name) => n && n.type === 'Identifier' && (name === undefined || n.name === name);
const isMember = (n, obj, prop) => n && n.type === 'MemberExpression' && !n.computed && (obj === undefined || isId(n.object, obj)) && (prop === undefined || n.property.name === prop);
const litStr = (n) => (n && n.type === 'Literal' && typeof n.value === 'string') ? n.value : null;

const TAG = { div: 'box', span: 'label', button: 'button', input: 'input', select: 'select', option: 'option', canvas: 'canvas', style: 'style', label: 'label', a: 'link', img: 'image', ul: 'list', li: 'item', p: 'para', textarea: 'textarea', h3: 'heading', table: 'table', tr: 'row', td: 'cell', svg: 'svg', pre: 'pre', b: 'bold', i: 'italic', small: 'note', audio: 'audio', video: 'video' };
const MATH = { max: 'max', min: 'min', round: 'rounded', floor: 'floored', ceil: 'ceiled', abs: 'distance', sqrt: 'root', pow: 'power', log10: 'logValue', log: 'logValue', random: 'random', sin: 'sine', cos: 'cosine', exp: 'expValue', tan: 'tangent', atan2: 'angle', hypot: 'length', sign: 'sign' };
const ELEMENT_PROPS = new Set('style classList className appendChild removeChild querySelector querySelectorAll textContent innerHTML setAttribute getAttribute removeAttribute dataset addEventListener removeEventListener children parentNode parentElement getBoundingClientRect focus blur click insertBefore insertAdjacentHTML firstChild lastChild nextSibling previousSibling offsetWidth offsetHeight scrollTop scrollLeft closest tagName checked value disabled title hidden remove contains getContext width height'.split(' '));
const EVENT_PROPS = new Set('preventDefault stopPropagation clientX clientY pointerId key target type button shiftKey ctrlKey altKey metaKey touches deltaY keyCode currentTarget setPointerCapture stopImmediatePropagation pageX pageY'.split(' '));
const ARRAY_PROPS = new Set('push forEach map filter indexOf slice join splice concat sort some every reverse pop shift unshift reduce'.split(' '));
const STRING_PROPS = new Set('charAt charCodeAt split replace toLowerCase toUpperCase trim startsWith endsWith substr substring match localeCompare'.split(' '));

function selectorName(sel) {
  const last = sel.trim().split(/[\s>+~]+/).pop();
  let m;
  if ((m = last.match(/#([\w-]+)/))) return camel(m[1]);
  const classes = [...last.matchAll(/\.([\w-]+)/g)].map(x => x[1]);
  if (classes.length) return camel(classes[classes.length - 1]);
  if ((m = last.match(/\[data-([\w-]+)(?:=["']?([^"'\]]+))?/))) return camel(m[2] || m[1]);
  if ((m = last.match(/^[a-z][a-z0-9]*/i))) return TAG[m[0]] || m[0];
  return null;
}

function keyName(str) {
  const parts = str.split('|');
  const pick = parts.length > 1 ? parts[0] : str;
  return camel(pick);
}

function singular(n) {
  if (!n) return null;
  n = n.replace(/(List|Array|Names|Items)$/, '');
  if (/ies$/.test(n)) return n.slice(0, -3) + 'y';
  if (/s$/.test(n) && n.length > 3 && !/ss$/.test(n)) return n.slice(0, -1);
  return n === 'items' ? 'item' : null;
}

function exprName(e, depth = 0) {
  if (!e || depth > 4) return null;
  switch (e.type) {
    case 'Identifier': return BAD.test(e.name) || RESERVED.has(e.name) ? null : e.name;
    case 'Literal':
      if (typeof e.value === 'string') return 'text';
      if (typeof e.value === 'number') return 'value';
      if (typeof e.value === 'boolean') return 'flag';
      return null;
    case 'ArrayExpression': {
      const els = e.elements.filter(Boolean);
      if (els.length && els.every(x => x.type === 'Literal' && typeof x.value === 'string')) return 'names';
      if (els.length && els.every(x => x.type === 'Literal' && typeof x.value === 'number')) return 'values';
      return 'items';
    }
    case 'ObjectExpression': return 'state';
    case 'FunctionExpression': case 'ArrowFunctionExpression': return 'handler';
    case 'NewExpression': {
      const c = e.callee.name;
      if (/Array$/.test(c || '')) return 'buffer';
      return c ? c.charAt(0).toLowerCase() + c.slice(1) : null;
    }
    case 'UnaryExpression':
      if (e.operator === '!') return 'flag';
      if (e.operator === 'typeof') return 'kind';
      return exprName(e.argument, depth + 1);
    case 'LogicalExpression': case 'BinaryExpression': {
      if (['===', '!==', '==', '!=', '<', '>', '<=', '>=', 'in', 'instanceof'].includes(e.operator)) return 'flag';
      if (e.type === 'LogicalExpression') return exprName(e.left, depth + 1) || exprName(e.right, depth + 1);
      return exprName(e.left, depth + 1) || exprName(e.right, depth + 1);
    }
    case 'ConditionalExpression': return exprName(e.consequent, depth + 1) || exprName(e.alternate, depth + 1);
    case 'AssignmentExpression': return exprName(e.right, depth + 1);
    case 'MemberExpression': {
      if (isMember(e, 'window', 'AM')) return 'app';
      if (isMember(e, 'window', 'AndroidEngine')) return 'engine';
      if (e.computed) { const o = exprName(e.object, depth + 1); return o ? (singular(o) || o + 'Item') : null; }
      const p = e.property.name;
      if (p === 'length') return 'count';
      if (p === 'ST') return 'state';
      if (p === 'parentNode' || p === 'parentElement') return 'parent';
      if (p === 'classList') return 'classes';
      if (p === 'style') return 'style';
      if (p === 'dataset') return 'data';
      if (p === 'children') return 'children';
      if (p === 'firstChild' || p === 'firstElementChild') return 'first';
      if (BAD.test(p)) return null;
      return p;
    }
    case 'CallExpression': {
      const c = e.callee;
      if (isMember(c, 'document', 'createElement')) { const t = litStr(e.arguments[0]); return t ? (TAG[t] || t) + 'El' : 'el'; }
      if (isMember(c, 'document', 'getElementById')) { const t = litStr(e.arguments[0]); return t ? camel(t) + 'El' : 'el'; }
      if (isMember(c, undefined, 'querySelector') || isMember(c, undefined, 'closest')) {
        const t = litStr(e.arguments[0]); const n = t && selectorName(t); return n ? (/El$/.test(n) ? n : n + 'El') : 'el';
      }
      if (isMember(c, undefined, 'querySelectorAll')) { const t = litStr(e.arguments[0]); const n = t && selectorName(t); return n ? n + 'Els' : 'els'; }
      if (isMember(c, 'JSON', 'parse')) return 'parsed';
      if (isMember(c, 'JSON', 'stringify')) return 'json';
      if (isMember(c, 'Math')) return MATH[c.property.name] || null;
      if (isMember(c, 'Object', 'keys')) return 'keys';
      if (isMember(c, 'Date', 'now') || isMember(c, 'performance', 'now')) return 'now';
      if (isMember(c, 'Array', 'isArray')) return 'isArray';
      if (isId(c) && ['setInterval', 'setTimeout'].includes(c.name)) return 'timer';
      if (isId(c) && ['parseInt', 'parseFloat', 'Number'].includes(c.name)) return 'value';
      if (isId(c) && ['String'].includes(c.name)) return 'text';
      if (isMember(c, 'AM', 'g') || isMember(c, 'AM', 'q') || isMember(c, 'AM', 'p')) {
        const k = litStr(e.arguments[0]);
        if (k && k.includes('|')) { const parts = k.split('|'); const n = camel(parts[parts.length - 1] === '' ? parts[0] : parts[0] === 'SET' || parts[0] === 'INS' ? parts[parts.length - 1] : parts[0]); if (n) return n; }
        return isMember(c, 'AM', 'g') ? 'stored' : null;
      }
      if (c.type === 'MemberExpression' && !c.computed) {
        const m = c.property.name;
        const objN = c.object.type === 'Identifier' && c.object.name === 'AndroidEngine' ? 'engine' : null;
        if (objN) return m;
        const map = { split: 'parts', map: 'mapped', filter: 'filtered', slice: 'part', indexOf: 'pos', lastIndexOf: 'pos', join: 'joined', getBoundingClientRect: 'rect', cloneNode: 'copy', getContext: 'ctx', createLinearGradient: 'gradient', toFixed: 'text', toString: 'text', concat: 'combined', replace: 'replaced', trim: 'trimmed', toLowerCase: 'lower', toUpperCase: 'upper', charAt: 'ch', charCodeAt: 'code', getAttribute: 'attr', appendChild: null, pop: 'last', shift: 'first', getComputedStyle: 'computed', createBuffer: 'buffer', substr: 'part', substring: 'part', exec: 'match', match: 'matches', test: 'matches', find: 'found', some: 'any', every: 'all', reduce: 'total', getElementsByTagName: 'els', getElementsByClassName: 'els', elementFromPoint: 'target' };
        if (m in map) return map[m];
        if (/^(get|read|find|calc|compute|make|create|build)[A-Z]/.test(m)) return camel(m.replace(/^(get|read|find|calc|compute|make|create|build)/, ''));
        if (!BAD.test(m)) return m.length > 2 ? m + 'Result' : null;
      }
      if (c.type === 'Identifier') {
        const n = c.name.replace(/(Fn|Val)\d*$/, '');
        return null;
      }
      return null;
    }
  }
  return null;
}

function usageFlags(b) {
  const f = { el: 0, ev: 0, arr: 0, str: 0, call: 0, key: 0, num: 0, props: new Set(), cls: null, strCmp: 0, items: 0 };
  for (const id of b.refs) {
    const p = id.__parent;
    if (!p) continue;
    if (p.type === 'MemberExpression' && p.object === id) {
      if (p.computed) { f.items++; continue; }
      const prop = p.property.name;
      f.props.add(prop);
      if (ELEMENT_PROPS.has(prop)) f.el++;
      else if (EVENT_PROPS.has(prop)) f.ev++;
      else if (ARRAY_PROPS.has(prop)) f.arr++;
      else if (STRING_PROPS.has(prop)) f.str++;
      else if (prop === 'length') f.arr += 0.5;
      const gp = p.__parent;
      if (prop === 'className' && gp && gp.type === 'AssignmentExpression' && gp.left === p) { const s = litStr(gp.right); if (s && !f.cls) f.cls = s.trim().split(/\s+/)[0]; }
      if (prop === 'classList' && gp && gp.type === 'MemberExpression' && gp.object === p) {
        const call = gp.__parent;
        if (call && call.type === 'CallExpression' && call.callee === gp && ['add', 'toggle'].includes(gp.property.name)) { const s = litStr(call.arguments[0]); if (s && !f.cls) f.cls = s.trim().split(/\s+/)[0]; }
      }
    } else if (p.type === 'MemberExpression' && p.property === id && p.computed) f.key++;
    else if (p.type === 'CallExpression' && p.callee === id) f.call++;
    else if (p.type === 'BinaryExpression') {
      const other = p.left === id ? p.right : p.left;
      if (['===', '!==', '==', '!='].includes(p.operator) && litStr(other) !== null) f.strCmp++;
      else if (['-', '*', '/', '%', '<', '>', '<=', '>=', '&', '|', '>>', '<<'].includes(p.operator) || (other.type === 'Literal' && typeof other.value === 'number')) f.num++;
    } else if (p.type === 'CallExpression' && isMember(p.callee, 'Math')) f.num++;
    else if (p.type === 'UpdateExpression') f.num++;
  }
  return f;
}

const CTX_ARGS = {
  moveTo: ['x', 'y'], lineTo: ['x', 'y'], translate: ['x', 'y'], fillRect: ['x', 'y', 'width', 'height'], strokeRect: ['x', 'y', 'width', 'height'],
  clearRect: ['x', 'y', 'width', 'height'], rect: ['x', 'y', 'width', 'height'], arc: ['x', 'y', 'radius'], fillText: [null, 'x', 'y'], strokeText: [null, 'x', 'y'],
  scale: ['scaleX', 'scaleY'], quadraticCurveTo: ['cx', 'cy', 'x', 'y'], setTimeout: [null, 'delay'], setInterval: [null, 'delay'], charAt: ['index'], charCodeAt: ['index'],
  createLinearGradient: ['x0', 'y0', 'x1', 'y1'], addColorStop: ['offset'], getImageData: ['x', 'y', 'width', 'height'], toFixed: ['digits']
};
const WRAP = new Set(['BinaryExpression', 'UnaryExpression', 'ConditionalExpression', 'LogicalExpression', 'SequenceExpression']);

/** Peran sebuah variabel dari cara dipakai: nama (string) atau daftar kandidat. */
function roleName(b) {
  for (const id of b.refs) {
    let t = id;
    while (t.__parent && WRAP.has(t.__parent.type) && !(t.__parent.type === 'BinaryExpression' && ['<', '>', '<=', '>=', '===', '!==', '==', '!='].includes(t.__parent.operator))) t = t.__parent;
    const p = t.__parent;
    if (!p) continue;
    // penghitung for
    if (p.type === 'UpdateExpression' && p.__parent && p.__parent.type === 'ForStatement' && p.__parent.update === p) return ['i', 'j', 'k', 'n', 'm'];
    if (p.type === 'MemberExpression' && p.computed && p.property === t) return 'index';
    if (p.type === 'BinaryExpression' && ['<', '<=', '>', '>='].includes(p.operator)) {
      const other = p.left === t ? p.right : p.left;
      if (other.type === 'MemberExpression' && !other.computed && other.property.name === 'length') return p.__parent && p.__parent.type === 'ForStatement' ? ['i', 'j', 'k', 'n', 'm'] : 'index';
    }
    if (p.type === 'AssignmentExpression' && p.right === t && p.left.type === 'MemberExpression' && !p.left.computed) {
      const o = p.left.object;
      if (o.type === 'MemberExpression' && !o.computed && o.property.name === 'style') {
        const prop = p.left.property.name;
        if (/^[a-z]+$/i.test(prop) && prop !== 'cssText') return prop;
      }
      if (['scrollTop', 'scrollLeft', 'width', 'height', 'value', 'tabIndex'].includes(p.left.property.name)) return p.left.property.name;
    }
    if (p.type === 'CallExpression' && p.callee.type === 'MemberExpression' && !p.callee.computed) {
      const at = p.arguments.indexOf(t);
      const m = p.callee.property.name;
      if (CTX_ARGS[m] && CTX_ARGS[m][at]) return CTX_ARGS[m][at];
    }
    if (p.type === 'CallExpression' && p.callee.type === 'Identifier') {
      const at = p.arguments.indexOf(t); const m = p.callee.name;
      if (CTX_ARGS[m] && CTX_ARGS[m][at]) return CTX_ARGS[m][at];
    }
  }
  return null;
}

function fromUsage(b) {
  const f = usageFlags(b);
  if (f.cls) { const n = camel(f.cls); if (n) return n + 'El'; }
  if (f.call && !f.el && !f.arr) return 'callback';
  if (f.ev >= 1 && f.ev >= f.el) return 'ev';
  if (f.el >= 1 && f.el >= f.arr) return 'el';
  if (f.arr >= 1) return f.str > f.arr ? 'text' : 'items';
  if (f.str) return 'text';
  if (f.strCmp) return 'text';
  if (f.key) return 'key';
  if (f.items) return 'items';
  if (f.num) return 'value';
  if (f.props.size >= 2) return 'options';
  return null;
}

function walkAst(n, cb) {
  if (!n || typeof n.type !== 'string') return;
  cb(n);
  for (const k in n) {
    if (k === '__parent') continue;
    const v = n[k];
    if (Array.isArray(v)) v.forEach(c => walkAst(c, cb));
    else if (v && typeof v.type === 'string') walkAst(v, cb);
  }
}

function bodyVerb(fn) {
  const f = { engine: new Set(), div60: false, colon: false, amp: false, create: false, amSave: false, classList: false, render: false, ret: false, keys: [], idLookup: false };
  walkAst(fn.body, (n) => {
    if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && /^AndroidEngine\d*$/.test(n.object.name)) f.engine.add(n.property.name);
    if (n.type === 'BinaryExpression' && n.operator === '/' && n.right.type === 'Literal' && n.right.value === 60) f.div60 = true;
    if (n.type === 'Literal' && n.value === ':') f.colon = true;
    if (n.type === 'Literal' && (n.value === '&amp;' || n.value === '&lt;')) f.amp = true;
    if (n.type === 'Identifier' && n.name === 'createElement') f.create = true;
    if (n.type === 'MemberExpression' && !n.computed) {
      const p = n.property.name;
      if (p === 'classList') f.classList = true;
      if (['textContent', 'innerHTML', 'style'].includes(p)) f.render = true;
      if (/^AM\d*$/.test(n.object.name || '') && ['p', 'set'].includes(p)) f.amSave = true;
    }
    if (n.type === 'ReturnStatement' && n.argument) f.ret = true;
    if (n.type === 'Literal' && typeof n.value === 'string' && /^[A-Za-z]+\|[A-Za-z0-9 ]*$/.test(n.value)) f.keys.push(n.value);
  });
  if (fn.body.type === 'BlockStatement' && fn.body.body.length === 1 && fn.body.body[0].type === 'ReturnStatement') {
    const a = fn.body.body[0].argument;
    if (a && a.type === 'CallExpression' && a.callee.type === 'MemberExpression' && !a.callee.computed &&
        ['querySelector', 'getElementById'].includes(a.callee.property.name) && a.arguments[0] && a.arguments[0].type === 'BinaryExpression') return 'byId';
  }
  if (f.amp) return 'escapeHtml';
  if (f.div60 && f.colon) return 'formatTime';
  if (f.engine.size === 1) return [...f.engine][0];
  let verb = 'run';
  if (f.create) verb = 'build';
  else if (f.engine.size > 1) verb = 'sync';
  else if (f.amSave) verb = 'save';
  else if (f.classList) verb = 'toggle';
  else if (f.render) verb = 'render';
  else if (f.ret) verb = 'compute';
  const noun = f.keys.length ? keyName(f.keys[0]) : null;
  return noun ? verb + cap(noun) : verb;
}

function fnBodyOf(b) {
  if (b.fnNode && b.kind === 'function') return b.fnNode;
  const init = b.init;
  if (init && (init.type === 'FunctionExpression' || init.type === 'ArrowFunctionExpression')) return init;
  return null;
}

const FALLBACK = { arg: 'value', num: 'value', list: 'items', el: 'el', text: 'text', flag: 'flag', obj: 'config', fn: 'handler', tmp: 'temp', helper: 'helper', item: 'item', data: 'data', els: 'els', str: 'text', val: 'value', idx: 'index', res: 'result', map: 'map', arr: 'items', key: 'key', node: 'node', part: 'part', parts: 'parts', rect: 'rect', count: 'count', len: 'len', pos: 'pos', ctx: 'ctx', err: 'err', cb: 'callback', ev: 'ev' };

function paramName(b) {
  const fn = b.fnNode, i = b.paramIndex;
  const parent = fn.__parent;
  if (parent && parent.type === 'CallExpression' && parent.arguments.includes(fn)) {
    const c = parent.callee;
    const m = c.type === 'MemberExpression' && !c.computed ? c.property.name : (c.type === 'Identifier' ? c.name : null);
    const at = parent.arguments.indexOf(fn);
    if (['forEach', 'map', 'filter', 'some', 'every', 'find', 'findIndex'].includes(m) && at === 0) {
      if (i === 0) {
        const recv = c.object;
        if (recv.type === 'ArrayExpression') { const e = exprName(recv); if (e === 'names') return 'name'; if (e === 'values') return 'value'; }
        if (recv.type === 'CallExpression' && isMember(recv.callee, 'Object', 'keys')) return 'key';
        if (recv.type === 'CallExpression' && isMember(recv.callee, undefined, 'split')) return 'part';
        const rn = exprName(recv); const s = singular(rn);
        if (s) return s;
        const u = fromUsage(b); return u && u !== 'items' ? u : 'item';
      }
      return ['item', 'index', 'list'][i];
    }
    if (m === 'sort') return ['a', 'b'][i];
    if (m === 'reduce') return ['total', 'item', 'index'][i];
    if (m === 'replace' && at === 1) return ['match', 'group'][i];
    if (m === 'addEventListener' && at === 1 && i === 0) return 'ev';
    if (m === 'then' && i === 0) return 'result';
  }
  if (parent && parent.type === 'AssignmentExpression' && parent.right === fn && parent.left.type === 'MemberExpression' && /^on[a-z]+$/.test(parent.left.property.name || '') && i === 0) return 'ev';
  const u = fromUsage(b);
  if (!u || u === 'value') return roleName(b) || u;
  return u;
}

function suggest(b) {
  const fnB = fnBodyOf(b);
  if (fnB && /(Fn\d*|^helper\d*|^fn\d*|^tmp\d*)$/.test(b.orig)) return bodyVerb(fnB);
  if (b.kind === 'param') return paramName(b);
  if (b.kind === 'var' || b.kind === 'let' || b.kind === 'const') {
    const init = b.init;
    if (init && init.type === 'FunctionExpression') return bodyVerb(init);
    if (/^(AM)\d*$/.test(b.orig)) return 'app';
    if (/^AndroidEngine\d*$/.test(b.orig)) return 'engine';
    let n = exprName(init);
    const u = fromUsage(b);
    if (n === 'el' || n === 'text' || n === 'value' || n === 'flag' || n === 'items' || n === 'config' || n === 'names' || n === 'values' || !n) {
      if (u && (!n || n === 'el')) n = u;
    }
    if (!n || n === 'value') { const r = roleName(b); if (r) n = r; }
    if (n === 'flag' && init) {
      // nama boolean dari properti pertama yang dibaca
      let found = null;
      (function walk(x) { if (!x || found || typeof x.type !== 'string') return; if (x.type === 'MemberExpression' && !x.computed && !BAD.test(x.property.name)) { found = x.property.name; return; } if (x.type === 'Identifier' && !BAD.test(x.name) && !RESERVED.has(x.name) && !found) { found = x.name; return; } for (const k in x) if (k !== '__parent') { const v = x[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); } })(init);
      if (found) n = 'is' + cap(found);
    }
    return n;
  }
  if (b.kind === 'catch') return 'err';
  if (b.kind === 'function') return bodyVerb(b.fnNode);
  return null;
}

function baseOf(orig) { return orig.replace(/\d+$/, '').replace(/(Fn|Val)$/, ''); }

function planRenames(info) {
  const { scopes } = info;
  const refScopes = new Map();
  for (const o of info.occurrences) { if (!refScopes.has(o.binding)) refScopes.set(o.binding, new Set()); refScopes.get(o.binding).add(o.scope); }
  const chosen = [];
  const order = scopes.filter(s => s.kind !== 'program');
  // namaset aktif: nama sekarang tiap binding
  const ancestors = (s) => { const r = []; for (let x = s.parent; x; x = x.parent) r.push(x); return r; };
  const descendants = (s) => { const r = []; (function w(x) { x.children.forEach(c => { r.push(c); w(c); }); })(s); return r; };
  for (const s of order) {
    for (const b of s.bindings.values()) {
      if (!BAD.test(b.orig)) continue;
      if (b.decls.length === 0 && b.refs.length === 0) continue;
      let cands = suggest(b);
      cands = cands ? (Array.isArray(cands) ? cands : [cands]) : [];
      let base = cands.find(c => /^[A-Za-z_$][\w$]*$/.test(c) && !RESERVED.has(c)) || null;
      if (!base) {
        const stem = baseOf(b.orig);
        base = FALLBACK[stem] || null;
        if (!base) continue;
        if (b.orig === base) continue; // sudah wajar
      }
      // kumpulkan nama terlarang
      const forbidden = new Set();
      for (const a of ancestors(s)) for (const x of a.bindings.values()) forbidden.add(x.name);
      for (const x of s.bindings.values()) if (x !== b) forbidden.add(x.name);
      s.free.forEach(n => forbidden.add(n));
      for (const d of descendants(s)) d.free.forEach(n => forbidden.add(n));
      // nama yang dideklarasikan di scope antara tiap pemakaian variabel ini dan scope-nya
      for (const R of (refScopes.get(b) || [])) {
        for (let x = R; x && x !== s; x = x.parent) for (const y of x.bindings.values()) if (y !== b) forbidden.add(y.name);
      }
      let name = null;
      for (const c of cands) if (c && /^[A-Za-z_$][\w$]*$/.test(c) && !RESERVED.has(c) && !forbidden.has(c)) { name = c; break; }
      if (!name) { name = base; let k = 2; while (forbidden.has(name) || RESERVED.has(name)) name = base + k++; }
      if (name !== b.name) { b.name = name; chosen.push(b); }
    }
  }
  return chosen;
}

function apply(src, info) {
  const edits = [];
  for (const o of info.occurrences) {
    const b = o.binding;
    if (b.name === b.orig) continue;
    const n = o.node;
    edits.push({ start: n.start, end: n.end, text: o.shorthand ? `${b.orig}: ${b.name}` : b.name });
  }
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

// bentuk kanonik untuk uji kesetaraan alfa
function canonical(src) {
  const info = analyze(src);
  const map = new Map();
  let idx = 0;
  const idOf = new Map();
  for (const s of info.scopes) for (const b of s.bindings.values()) idOf.set(b, 'b' + (idx++));
  for (const o of info.occurrences) map.set(o.node, idOf.get(o.binding));
  return JSON.stringify(info.ast, (k, v) => {
    if (k === 'start' || k === 'end' || k === '__parent' || k === 'raw' || k === 'shorthand') return undefined;
    if (v && v.type === 'Identifier' && map.has(v)) return { type: 'Identifier', name: '$' + map.get(v) };
    return v;
  });
}

function tidy(src) {
  return src.replace(/=  \{/g, '= {').replace(/\?  \{/g, '? {').replace(/:  \{/g, ': {').replace(/\(  \{/g, '({');
}

function processFile(file, write) {
  const src = fs.readFileSync(file, 'utf8');
  const info = analyze(src);
  const chosen = planRenames(info);
  let out = apply(src, info);
  out = tidy(out);
  // verifikasi
  const ok = canonical(src) === canonical(out);
  return { src, out, ok, count: chosen.length };
}

module.exports = { processFile, canonical, analyze, planRenames, apply };

if (require.main === module) {
  const files = process.argv.slice(2);
  for (const f of files) {
    const r = processFile(f);
    console.log(f.split('/').pop().padEnd(24), 'rename', String(r.count).padStart(4), r.ok ? 'EKUIVALEN' : '!!! TIDAK EKUIVALEN');
    if (r.ok && process.env.WRITE === '1') fs.writeFileSync(f, r.out);
  }
}
