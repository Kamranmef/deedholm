/* Runs server/firestore.rules in Node, so the rules can be tested without Java or a network. It covers the part of the rules language that the file uses.
   An expression that fails refuses the request, as on the real server; || and && look past a failing side in the same way. */
'use strict';
const fs = require('fs');
class No extends Error { }
const fail = m => { throw new No(m); };
/* values that are not plain JSON */
class Ts { constructor(ms) { this.ts = ms; } } class Flt { constructor(f) { this.f = f; } } class Bytes { constructor(n) { this.by = n; } } class Bag { constructor(l) { this.set = l; } } class Path { constructor(p) { this.path = p; } } class Diff { constructor(x, y) { this.diff = [x, y]; } }
/* ---------- Reading the file ---------- */
function lex(src) {
  const T = []; let i = 0; const two = ['==', '!=', '<=', '>=', '&&', '||'];
  while (i < src.length) {
    const c = src[i]; if (/\s/.test(c)) { i++; continue; } if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === "'" || c === '"') { let s = '', j = i + 1; while (src[j] !== c) { if (src[j] === '\\') { j++; s += ({ n: '\n', r: '\r', t: '\t' })[src[j]] || src[j]; j++; } else s += src[j++]; } T.push({ k: 'str', v: s, i }); i = j + 1; continue; }
    const n = /^\d+(\.\d+)?/.exec(src.slice(i, i + 30)); if (n) { T.push({ k: 'num', v: n[1] ? new Flt(+n[0]) : +n[0], i }); i += n[0].length; continue; }
    const w = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 80)); if (w) { T.push({ k: 'id', v: w[0], i }); i += w[0].length; continue; }
    const t = two.find(q => src.startsWith(q, i)); T.push({ k: 'op', v: t || c, i }); i += t ? 2 : 1;
  }
  T.push({ k: 'end', v: '', i: src.length }); return T;
}
function parse(src) {
  const T = lex(src); let p = 0; const at = (v, n) => T[p + (n || 0)].v === v && T[p + (n || 0)].k !== 'str', take = v => { if (v !== undefined && !at(v)) throw new SyntaxError(`rules: expected ${v} but found ${T[p].v} on line ${src.slice(0, T[p].i).split('\n').length}`); return T[p++]; }, got = v => at(v) && (p++, true);
  const expr = () => { const c = or(); if (!got('?')) return c; const a = expr(); take(':'); return { t: 'if', c, a, b: expr() }; };
  const chain = (next, ops) => () => { let l = next(); while (T[p].k !== 'str' && ops.includes(T[p].v)) { const o = take().v; l = { t: o, l, r: next() }; } return l; };
  const path = () => { const o = []; while (got('/')) { if (got('$')) { take('('); o.push(expr()); take(')'); } else { let s = ''; if (got('(')) { s = '(' + take().v + ')'; take(')'); } else s = String(take().v); o.push({ t: 'lit', v: s }); } } return { t: 'path', o }; };
  const args = end => { const o = []; if (!at(end)) do { o.push(expr()); } while (got(',')); take(end); return o; };
  const prim = () => { const t = T[p]; if (t.k === 'str' || t.k === 'num') { p++; return { t: 'lit', v: t.v }; } if (got('(')) { const e = expr(); take(')'); return e; } if (got('[')) return { t: 'list', o: args(']') }; if (got('{')) { const o = []; if (!at('}')) do { const k = take(); take(':'); o.push([k.v, expr()]); } while (got(',')); take('}'); return { t: 'map', o }; } if (at('/')) return path(); if (t.k !== 'id') throw new SyntaxError(`rules: did not expect ${t.v} on line ${src.slice(0, t.i).split('\n').length}`); p++; if (t.v === 'true' || t.v === 'false') return { t: 'lit', v: t.v === 'true' }; if (t.v === 'null') return { t: 'lit', v: null }; if (got('(')) return { t: 'call', n: t.v, a: args(')') }; return { t: 'var', n: t.v }; };
  const post = () => { let e = prim(); for (;;) { if (got('.')) { const n = take().v; e = got('(') ? { t: 'meth', o: e, n, a: args(')') } : { t: 'dot', o: e, n }; } else if (got('[')) { const a = expr(); if (got(':')) { const b = expr(); take(']'); e = { t: 'slice', o: e, a, b }; } else { take(']'); e = { t: 'at', o: e, a }; } } else return e; } };
  const un = () => got('!') ? { t: 'not', e: un() } : got('-') ? { t: 'neg', e: un() } : post();
  const mul = chain(un, ['*', '/', '%']), add = chain(mul, ['+', '-']), is = () => { let l = add(); while (T[p].k === 'id' && (T[p].v === 'in' || T[p].v === 'is')) { const o = take().v; l = o === 'is' ? { t: 'is', l, n: take().v } : { t: 'in', l, r: add() }; } return l; }, rel = chain(is, ['<', '>', '<=', '>=']), eq = chain(rel, ['==', '!=']), and = chain(eq, ['&&']), or = chain(and, ['||']);
  const body = () => { const M = { fns: {}, allow: [], kids: [], path: null }; while (!got('}')) { if (got('function')) { const n = take().v, ps = []; take('('); if (!at(')')) do { ps.push(take().v); } while (got(',')); take(')'); take('{'); const lets = []; while (got('let')) { const v = take().v; take('='); lets.push([v, expr()]); got(';'); } take('return'); const r = expr(); got(';'); take('}'); M.fns[n] = { ps, lets, r }; } else if (got('allow')) { const ks = []; do { ks.push(take().v); } while (got(',')); let c = { t: 'lit', v: true }; if (got(':')) { take('if'); c = expr(); } got(';'); M.allow.push({ ks, c }); } else if (got('match')) M.kids.push(match()); else throw new SyntaxError(`rules: did not expect ${T[p].v} on line ${src.slice(0, T[p].i).split('\n').length}`); } return M; };
  const match = () => { const seg = []; while (got('/')) { if (got('{')) { const n = take().v, deep = got('=') && (take('*'), take('*'), true); take('}'); seg.push({ v: n, deep }); } else seg.push({ s: String(take().v) }); } take('{'); const m = body(); m.path = seg; return m; };
  take('rules_version'); take('='); take(); got(';'); take('service'); take('cloud'); take('.'); take('firestore'); take('{'); return body();
}
/* ---------- Values. Whole numbers are ints ---------- */
const isMap = v => !!v && Object.getPrototypeOf(v) === Object.prototype, num = v => typeof v === 'number' ? v : v instanceof Flt ? v.f : fail('not a number');
const same = (a, b) => { if (a === b) return true; if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') { try { return num(a) === num(b); } catch (e) { return false; } } if (a instanceof Ts || b instanceof Ts) return a.ts === b.ts; if (a instanceof Flt || b instanceof Flt) return a.f === b.f; if (a instanceof Bag && b instanceof Bag) return a.set.length === b.set.length && a.set.every(x => b.set.some(y => same(x, y))); if (Array.isArray(a) !== Array.isArray(b)) return false; const k = Object.keys(a), l = Object.keys(b); return k.length === l.length && k.every(q => Object.hasOwn(b, q) && same(a[q], b[q])); };
const TYPES = { string: v => typeof v === 'string', int: v => Number.isInteger(v), float: v => v instanceof Flt, number: v => Number.isInteger(v) || v instanceof Flt, bool: v => typeof v === 'boolean', list: Array.isArray, map: isMap, timestamp: v => v instanceof Ts, bytes: v => v instanceof Bytes };
const int = v => { const t = Math.trunc(v); return Object.is(t, -0) ? 0 : t; }, re = (s, whole) => { s = s.replace(/\\x\{/g, '\\u{').replace(/\\p\{(Latin|Greek|Cyrillic|Arabic)\}/g, '\\p{Script=$1}'); return new RegExp(whole ? `^(?:${s})$` : s, whole ? 'u' : 'gu'); };
/* ---------- Deciding ---------- */
function make(src) {
  const root = parse(src);
  /* db: {path: data}. ops: [{type: set|delete, path, data}], written together. Returns '' or why it was refused. */
  function run({ uid, now, db, ops, read }) {
    const after = { ...db }; for (const o of ops || []) { if (o.type === 'delete') delete after[o.path]; else after[o.path] = o.data; }
    const all = run.used = new Set(); let why = ''; const many = (ops || []).length > 1;
    const one = (path, kind, old, neu) => {
      const seen = new Set(); let steps = 0;
      const env0 = { request: { auth: uid ? { uid, token: {} } : null, time: new Ts(now), resource: neu === undefined ? null : { data: neu }, method: kind }, resource: old === undefined ? null : { data: old, id: path.split('/').pop() } };
      const look = (p, a) => { const q = p.replace(/^databases\/[^/]+\/documents\//, ''); seen.add(q); all.add(q); return (a ? after : db)[q]; };
      const ev = (e, env) => {
        if (++steps > 1000) fail('more than 1000 steps');
        switch (e.t) {
          case 'lit': return e.v; case 'list': return e.o.map(x => ev(x, env)); case 'map': return Object.fromEntries(e.o.map(([k, x]) => [k, ev(x, env)])); case 'path': return new Path(e.o.map(x => String(ev(x, env))).join('/'));
          case 'var': { for (let s = env; s; s = s.up) if (Object.hasOwn(s.v, e.n)) return s.v[e.n]; return fail('unknown ' + e.n); }
          case 'if': return ev(e.c, env) === true ? ev(e.a, env) : ev(e.b, env);
          case '||': { let bad = null, a; try { a = ev(e.l, env); } catch (x) { if (!(x instanceof No)) throw x; bad = x; } if (a === true) return true; const b = ev(e.r, env); if (b === true) return true; if (bad) throw bad; return a || b; }
          case '&&': { let bad = null, a; try { a = ev(e.l, env); } catch (x) { if (!(x instanceof No)) throw x; bad = x; } if (a === false) return false; if (bad) { let b; try { b = ev(e.r, env); } catch (x) { if (!(x instanceof No)) throw x; } if (b === false) return false; throw bad; } return ev(e.r, env); }
          case 'not': { const v = ev(e.e, env); return typeof v === 'boolean' ? !v : fail('! on something that is not true or false'); } case 'neg': { const v = ev(e.e, env); return -num(v); }
          case '==': return same(ev(e.l, env), ev(e.r, env)); case '!=': return !same(ev(e.l, env), ev(e.r, env));
          case '<': case '>': case '<=': case '>=': { let a = ev(e.l, env), b = ev(e.r, env); if (typeof a === 'string' && typeof b === 'string') ; else if (a instanceof Ts && b instanceof Ts) { a = a.ts; b = b.ts; } else { a = num(a); b = num(b); } return e.t === '<' ? a < b : e.t === '>' ? a > b : e.t === '<=' ? a <= b : a >= b; }
          case '+': { const a = ev(e.l, env), b = ev(e.r, env); if (typeof a === 'string' || typeof b === 'string') return typeof a === 'string' && typeof b === 'string' ? a + b : fail('adding text to something else'); return int2(a, b, num(a) + num(b)); }
          case '-': case '*': case '%': { const a = ev(e.l, env), b = ev(e.r, env), x = num(a), y = num(b); return int2(a, b, e.t === '-' ? x - y : e.t === '*' ? x * y : x % y); } case '/': { const a = ev(e.l, env), b = ev(e.r, env); if (num(b) === 0) fail('divided by zero'); return Number.isInteger(a) && Number.isInteger(b) ? int(a / b) : new Flt(num(a) / num(b)); }
          case 'in': { const a = ev(e.l, env), b = ev(e.r, env); if (Array.isArray(b)) return b.some(x => same(x, a)); if (b instanceof Bag) return b.set.some(x => same(x, a)); if (isMap(b)) return Object.hasOwn(b, a); return fail('in something that has no members'); }
          case 'is': return TYPES[e.n] ? TYPES[e.n](ev(e.l, env)) : fail('unknown type ' + e.n);
          case 'dot': { const o = ev(e.o, env); if (o === null || o === undefined || typeof o !== 'object' || !Object.hasOwn(o, e.n)) return fail('no property ' + e.n); return o[e.n]; }
          case 'at': { const o = ev(e.o, env), i = ev(e.a, env); if (Array.isArray(o)) return Number.isInteger(i) && i >= 0 && i < o.length ? o[i] : fail('no item ' + i); if (isMap(o)) return Object.hasOwn(o, i) ? o[i] : fail('no key ' + i); return fail('cannot be indexed'); }
          case 'slice': { const o = ev(e.o, env), a = ev(e.a, env), b = ev(e.b, env); if (!Array.isArray(o) && typeof o !== 'string') fail('cannot be sliced'); if (a < 0 || b > o.length || a > b) fail('slice out of range'); return o.slice(a, b); }
          case 'call': return call(e, env); case 'meth': return meth(ev(e.o, env), e.n, e.a.map(x => ev(x, env))); default: throw new Error('rules engine: ' + e.t);
        }
      };
      const int2 = (a, b, v) => Number.isInteger(a) && Number.isInteger(b) ? v : new Flt(v);
      const call = (e, env) => {
        const A = () => e.a.map(x => ev(x, env)); if (['get', 'exists', 'getAfter', 'existsAfter'].includes(e.n)) { const p = A()[0]; if (!(p instanceof Path)) fail('not a path'); const d = look(p.path, /After/.test(e.n)); if (e.n.startsWith('exists')) return d !== undefined; return d === undefined ? fail('no document ' + p.path) : { data: d, id: p.path.split('/').pop() }; }
        if (e.n === 'int') { const v = A()[0]; return typeof v === 'string' ? (/^-?\d+$/.test(v) ? +v : fail('int')) : int(num(v)); } if (e.n === 'float') return new Flt(num(A()[0])); if (e.n === 'string') { const v = A()[0]; return v === null ? 'null' : typeof v === 'object' ? String(num(v)) : String(v); }
        for (let s = env; s; s = s.up) if (s.fns && Object.hasOwn(s.fns, e.n)) { const f = s.fns[e.n], v = {}, a = A(); if (a.length !== f.ps.length) throw new Error('rules engine: wrong number of arguments for ' + e.n); f.ps.forEach((n, i) => { v[n] = a[i]; }); const sc = { v, up: s }; if (f.lets.length > 10) throw new Error('rules: more than ten lets in ' + e.n); for (const [n, x] of f.lets) v[n] = ev(x, sc); return ev(f.r, sc); }
        throw new Error('rules engine: no function ' + e.n);
      };
      const has = (l, x) => l.some(y => same(x, y)), items = v => Array.isArray(v) ? v : v instanceof Bag ? v.set : fail('not a list');
      const meth = (o, n, a) => {
        if (o instanceof Ts && n === 'toMillis') return o.ts; if (o instanceof Diff) { const [x, y] = o.diff, k = new Set([...Object.keys(x), ...Object.keys(y)]), f = { affectedKeys: q => !(Object.hasOwn(x, q) && Object.hasOwn(y, q) && same(x[q], y[q])), addedKeys: q => !Object.hasOwn(y, q), removedKeys: q => !Object.hasOwn(x, q), changedKeys: q => Object.hasOwn(x, q) && Object.hasOwn(y, q) && !same(x[q], y[q]) }[n]; return f ? new Bag([...k].filter(f)) : fail(n); }
        if (typeof o === 'string') { if (n === 'size') return [...o].length; if (n === 'lower') return o.replace(/[A-Z]+/g, c => c.toLowerCase()); /* the real one only knows A to Z */ if (n === 'matches') return re(a[0], 1).test(o); if (n === 'replace') return o.replace(re(a[0]), a[1]); if (n === 'split') return o.split(re(a[0])); }
        if (o instanceof Bytes && n === 'size') return o.by;
        if (Array.isArray(o) || o instanceof Bag) { const l = items(o); if (n === 'size') return l.length; if (n === 'hasOnly') return l.every(x => has(items(a[0]), x)); if (n === 'hasAll') return items(a[0]).every(x => has(l, x)); if (n === 'hasAny') return l.some(x => has(items(a[0]), x)); if (n === 'concat') return l.concat(items(a[0])); if (n === 'toSet') return new Bag(l); if (n === 'join') return l.every(x => typeof x === 'string') ? l.join(a[0]) : fail('joining something that is not text'); }
        if (isMap(o)) { if (n === 'size') return Object.keys(o).length; if (n === 'keys') return Object.keys(o); if (n === 'values') return Object.values(o); if (n === 'get') return Object.hasOwn(o, a[0]) ? o[a[0]] : a[1]; if (n === 'diff') return new Diff(o, a[0]); }
        return fail('no method ' + n);
      };
      const segs = path.split('/'), want = { get: ['get', 'read'], list: ['list', 'read'], create: ['create', 'write'], update: ['update', 'write'], delete: ['delete', 'write'] }[kind]; let ok = false;
      const walk = (m, i, env) => { let j = i; const v = {}; for (const s of m.path || []) { if (s.deep) { v[s.v] = new Path(segs.slice(j).join('/')); j = segs.length; break; } if (j >= segs.length) return; if (s.s !== undefined) { if (s.s !== segs[j]) return; } else v[s.v] = segs[j]; j++; } const e = { v, fns: m.fns, up: env }; if (j === segs.length) for (const a of m.allow) if (!ok && a.ks.some(k => want.includes(k))) { try { if (ev(a.c, e) === true) ok = true; else why = why || `${kind} ${path}`; } catch (x) { if (!(x instanceof No)) throw x; why = `${kind} ${path}: ${x.message}`; } } if (!ok) for (const k of m.kids) walk(k, j, e); };
      const top = { v: env0, fns: root.fns, up: null }; for (const m of root.kids) walk({ ...m, path: m.path.slice(3) }, 0, { v: { database: '(default)' }, up: top }); run.steps = Math.max(run.steps || 0, steps); run.looks = Math.max(run.looks || 0, seen.size); if (seen.size > 10) { ok = false; why = `${kind} ${path}: looks at ${seen.size} documents, and ten is the limit`; }
      return ok;
    };
    if (read) return one(read.path, read.list ? 'list' : 'get', read.list ? read.data : db[read.path]) ? '' : why || 'refused ' + read.path;
    for (const o of ops) { why = ''; const old = db[o.path]; if (!one(o.path, o.type === 'delete' ? 'delete' : old === undefined ? 'create' : 'update', old, o.type === 'delete' ? undefined : o.data)) return why || `refused ${o.type} ${o.path}`; } if (many && all.size > 20) return `the batch looks at ${all.size} documents, and twenty is the limit`; return '';
  }
  return run;
}
module.exports = { Ts, Bytes, Flt, make, load: f => make(fs.readFileSync(f, 'utf8')) };
