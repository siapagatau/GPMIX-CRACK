/* Analisis scope JavaScript (ES5 + sedikit ES6) memakai acorn bawaan Node. */
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

class Scope {
  constructor(kind, node, parent) {
    this.kind = kind; this.node = node; this.parent = parent;
    this.bindings = new Map(); this.children = []; this.free = new Set();
    if (parent) parent.children.push(this);
  }
  get fnScope() { let s = this; while (s.kind === 'block' || s.kind === 'catch') s = s.parent; return s; }
}
class Binding {
  constructor(name, kind, scope) {
    this.name = name; this.orig = name; this.kind = kind; this.scope = scope;
    this.decls = []; this.refs = []; this.init = null; this.fn = null; this.paramIndex = -1; this.fnNode = null;
  }
}

function setParents(node, parent) {
  node.__parent = parent;
  for (const k in node) {
    if (k === '__parent') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && setParents(c, node));
    else if (v && typeof v.type === 'string') setParents(v, node);
  }
}

function analyze(src) {
  const ast = acorn.parse(src, { ecmaVersion: 2022, allowReturnOutsideFunction: true });
  setParents(ast, null);
  const program = new Scope('program', ast, null);
  const all = [program];
  const occurrences = []; // {node, binding, role, shorthandValue}

  function declare(scope, name, kind, idNode, extra) {
    let b = scope.bindings.get(name);
    if (!b) { b = new Binding(name, kind, scope); scope.bindings.set(name, b); }
    if (idNode) { b.decls.push(idNode); occurrences.push({ node: idNode, binding: b, role: 'decl', scope }); }
    if (extra) Object.assign(b, extra);
    return b;
  }

  function declarePattern(scope, pat, kind, extraFn) {
    if (!pat) return;
    if (pat.type === 'Identifier') declare(scope, pat.name, kind, pat, extraFn && extraFn(pat));
    else if (pat.type === 'ObjectPattern') pat.properties.forEach(p => declarePattern(scope, p.value || p.argument, kind));
    else if (pat.type === 'ArrayPattern') pat.elements.forEach(e => declarePattern(scope, e, kind));
    else if (pat.type === 'AssignmentPattern') declarePattern(scope, pat.left, kind);
    else if (pat.type === 'RestElement') declarePattern(scope, pat.argument, kind);
  }

  // hoist var + function declarations (tidak masuk fungsi bersarang) ke scope fungsi
  function hoist(node, fnScope) {
    if (!node || typeof node.type !== 'string') return;
    switch (node.type) {
      case 'FunctionDeclaration':
        declare(fnScope, node.id.name, 'function', node.id, { fnNode: node });
        return;
      case 'FunctionExpression': case 'ArrowFunctionExpression': return;
      case 'VariableDeclaration':
        if (node.kind === 'var') node.declarations.forEach(d => {
          declarePattern(fnScope, d.id, 'var', id => ({ init: d.init, declarator: d }));
        });
        node.declarations.forEach(d => d.init && hoist(d.init, fnScope));
        return;
    }
    for (const k in node) {
      if (k === '__parent') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && hoist(c, fnScope));
      else if (v && typeof v.type === 'string') hoist(v, fnScope);
    }
  }

  function lexicalDecls(stmts, scope) {
    stmts.forEach(s => {
      if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach(d => declarePattern(scope, d.id, s.kind, id => ({ init: d.init, declarator: d })));
      if (s.type === 'ClassDeclaration') declare(scope, s.id.name, 'class', s.id);
    });
  }

  function lookup(scope, name) {
    for (let s = scope; s; s = s.parent) { const b = s.bindings.get(name); if (b) return b; }
    return null;
  }

  function ref(id, scope, shorthand) {
    const b = lookup(scope, id.name);
    if (b) { b.refs.push(id); occurrences.push({ node: id, binding: b, role: 'ref', shorthand: !!shorthand, scope }); }
    else scope.fnScope.free.add(id.name), scope.free.add(id.name);
  }

  function visitFunction(node, scope) {
    const fs = new Scope('function', node, scope); all.push(fs);
    if (node.type === 'FunctionExpression' && node.id) declare(fs, node.id.name, 'fname', node.id, { fnNode: node });
    node.params.forEach((p, i) => declarePattern(fs, p, 'param', () => ({ fnNode: node, paramIndex: i })));
    if (node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement') {
      visit(node.body, fs);
    } else {
      hoist(node.body, fs);
      lexicalDecls(node.body.body, fs);
      node.body.body.forEach(s => visit(s, fs));
    }
    node.params.forEach(p => { if (p.type === 'AssignmentPattern') visit(p.right, fs); });
  }

  function visit(node, scope) {
    if (!node) return;
    switch (node.type) {
      case 'Identifier': ref(node, scope); return;
      case 'FunctionDeclaration': visitFunction(node, scope); return;
      case 'FunctionExpression': case 'ArrowFunctionExpression': visitFunction(node, scope); return;
      case 'MemberExpression':
        visit(node.object, scope); if (node.computed) visit(node.property, scope); return;
      case 'Property':
        if (node.computed) visit(node.key, scope);
        if (node.shorthand && node.value.type === 'Identifier') ref(node.value, scope, true);
        else visit(node.value, scope);
        return;
      case 'LabeledStatement': visit(node.body, scope); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'VariableDeclaration':
        node.declarations.forEach(d => { if (d.id.type !== 'Identifier') visit(d.id, scope); visit(d.init, scope); });
        return;
      case 'CatchClause': {
        const cs = new Scope('catch', node, scope); all.push(cs);
        if (node.param) declarePattern(cs, node.param, 'catch');
        lexicalDecls(node.body.body, cs);
        node.body.body.forEach(s => visit(s, cs));
        return;
      }
      case 'BlockStatement': {
        const bs = new Scope('block', node, scope); all.push(bs);
        lexicalDecls(node.body, bs);
        node.body.forEach(s => visit(s, bs));
        return;
      }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const init = node.type === 'ForStatement' ? node.init : node.left;
        let sc = scope;
        if (init && init.type === 'VariableDeclaration' && init.kind !== 'var') {
          sc = new Scope('block', node, scope); all.push(sc);
          init.declarations.forEach(d => declarePattern(sc, d.id, init.kind, () => ({ init: d.init, declarator: d })));
        }
        for (const k of ['init', 'test', 'update', 'left', 'right', 'body']) if (node[k]) visit(node[k], sc);
        return;
      }
      case 'ClassDeclaration': case 'ClassExpression':
        visit(node.superClass, scope); node.body.body.forEach(m => { if (m.computed) visit(m.key, scope); visit(m.value, scope); }); return;
      case 'MethodDefinition': return;
    }
    for (const k in node) {
      if (k === '__parent') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && visit(c, scope));
      else if (v && typeof v.type === 'string') visit(v, scope);
    }
  }

  hoist(ast, program);
  lexicalDecls(ast.body, program);
  ast.body.forEach(s => visit(s, program));
  return { ast, program, scopes: all, occurrences };
}

module.exports = { analyze, Scope, Binding };
