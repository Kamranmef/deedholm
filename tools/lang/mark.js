/* node tools/lang/mark.js [--check] [--list]
   Puts the mark Tx in front of every sentence for players in js/, so that the sentence can be looked up in another
   language (see js/lang.js). Run it after new text was written. Running it twice changes nothing more.

   How it decides that a piece of text is for players:
   - HTML is always for players, and so is everything that ends up inside it where words are read: a value in the
     text or in a tip (title, aria-label, placeholder, alt). A value inside a tag (a class, a data-...) is not.
   - It follows a value back to where it was made: through "a ? b : c", "a || b", pieces joined with +, a name, a
     helper and what it gives back, a helper's own values and the places that call it, and into lists: of a list of
     pairs like ['gym', 'Gym'] only the part that is shown gets the mark.
   - Words put on the page (textContent, title, a notice from the device, ...).
   - A plain sentence that starts with a capital and ends with a full stop is taken to be for players.
   It reads one file at a time, so tools/lang/notes.json says what one file hands to another to be shown:
     "shows"   helpers of the game that show what they are handed, by name, and which of their values: toast [0, 2]
     "gives"   for a file, the helpers whose answer another file shows
     "fields"  for a file, the fields that another file shows: name, blurb
     "parts"   for a file, the parts of a table that another file shows: LIST ["*.1"] is the second thing of every row
     "tables"  for a file, the tables to leave as they are, because the file hands them to Lang.table or Lang.labels
               (tools/lang/check.js makes sure that it does)
     "drawn"   for a file, the tables to leave as they are, because they are drawn into a picture or are no words at all
     "skip"    files to leave as they are
     "looked"  for a file, what a person has looked at and found right as it is (see the last lines below)
   What it still cannot decide, it lists: a person then writes the text down in the notes under "yes" or "no".
   It also points out a word that is shown and compared somewhere in the same file, and a value that one piece of
   HTML puts both inside a tag and in the words: with a translated word the code would no longer find what it
   looks for. Those want a short name for the code and a word for the player, or a line under "looked".

   It also turns pieces joined with + into one sentence, plural(n, 'day') into Tx.n, a.join(', ') into Lang.join(a),
   name.toLowerCase() inside a sentence into Lang.low(name), and 'en-GB' in dates and numbers into Lang.loc.

   --check changes nothing and fails if something would change or is left to decide: this is what the automatic
   checks run. --list prints what is left to decide, ready to be copied into the notes. --why 'some text' changes
   nothing and prints how the tool came to mark that text: the steps it followed, by line. */
'use strict';
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk'), scopes = require('eslint-scope');
const ROOT = path.join(__dirname, '../..');
if (!global.Lang) { global.window = global; require(path.join(ROOT, 'js/lang.js')); }
const Lang = global.Lang, { compile, joined, hasWord } = Lang._;

/* ---------- What a piece of text looks like ---------- */
const HTMLISH = /<[a-zA-Z\/!]/;
const SHADER = /#include|gl_(Position|FragColor)|\b(uniform|varying|attribute)\s+(float|vec[234]|mat[234]|sampler2D)|\bvoid\s+\w+\s*\(|\b(float|vec[234])\s+\w+\s*[=;(,]/;
const DRAWING = /^\s*<(svg|path|g|circle|rect|line|polygon|polyline|ellipse|defs|symbol|use|linearGradient|radialGradient|stop|mask|clipPath|filter|animate\w*)\b/;
const CODEY = /[{};=<>\\|_^~@]|\d(px|em|rem|ms|deg)\b|^[#.\[\/]|:\/\/|\.(js|css|png|json|woff2|html|mp3|ogg)\b|^\w+\(|\b(rgba?|hsla?|var|calc|translate\w*|rotate|scale)\(/;
/* § stands for a value inside a template */
const prose = t => { t = t.replace(/\u00a7/g, ' ').trim(); if (!t || CODEY.test(t) || SHADER.test(t)) return false; return /^[A-Z][a-z]{2,}[.!?\u2026:]?$/.test(t) || /\p{L}{2,} +\p{L}/u.test(t); };
const sentence = t => { t = t.replace(/\u00a7/g, ' ').trim(); return prose(t) && /^["\u201c'(]?[A-Z]/.test(t) && /[.!?\u2026]["\u201d')]?$/.test(t); };

/* one word next to a value, such as v + ' km' or `${v} km`: too short to tell by its looks, so a person is asked */
const unit = (n, t, p) => n.type === 'TemplateLiteral' ? /^\u00a7 \p{L}+$|^\p{L}+ \u00a7$/u.test(t) : p.type === 'BinaryExpression' && p.operator === '+' && /^ \p{L}+ ?$|^\p{L}+ $/u.test(t);

/* ---------- What the code does with a piece of text ---------- */
const SHOW_FIELDS = new Set(['textContent', 'innerHTML', 'innerText', 'outerHTML', 'title', 'placeholder', 'alt', 'ariaLabel']);
const SHOW_ATTRS = new Set(['aria-label', 'aria-description', 'title', 'placeholder', 'alt']);
const CODE_FIELDS = new Set(['className', 'cssText', 'font', 'fillStyle', 'strokeStyle', 'textAlign', 'textBaseline', 'id', 'type', 'href', 'src', 'rel', 'download', 'name', 'value', 'lang', 'dir', 'inputMode', 'autocomplete', 'htmlFor', 'role', 'cursor', 'display', 'globalCompositeOperation', 'lineCap', 'lineJoin', 'filter', 'shadowColor', 'key', 'code']);
const CODE_CALLS = new Set(['querySelector', 'querySelectorAll', '$', '$$', 'getElementById', 'getElementsByClassName', 'closest', 'matches', 'add', 'remove', 'toggle', 'contains', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'getAttribute', 'hasAttribute', 'removeAttribute', 'setAttribute', 'createElement', 'createElementNS', 'getItem', 'setItem', 'removeItem', 'includes', 'indexOf', 'lastIndexOf', 'startsWith', 'endsWith', 'split', 'test', 'match', 'matchAll', 'search', 'has', 'get', 'delete', 'log', 'warn', 'error', 'info', 'debug', 'assert', 'fetch', 'require', 'postMessage', 'getContext', 'setProperty', 'getPropertyValue', 'removeProperty', 'open', 'register', 'replace', 'replaceAll', 'Error', 'TypeError', 'RangeError', 'RegExp', 'URL', 'Blob', 'Worker', 'Audio', 'Image', 'CustomEvent', 'Event', 'collection', 'doc', 'where', 'orderBy', 'keep', 'body', 'table', 'labels']);
const SAME_LIST = new Set(['filter', 'slice', 'concat', 'reverse', 'sort', 'flat']);   /* a list goes in, a list of the same things comes out */
const ONE_OF = new Set(['find', 'findLast', 'at', 'pop', 'shift']);   /* a list goes in, one of its things comes out */
const SAME_TEXT = new Set(['trim', 'toUpperCase', 'padStart', 'padEnd', 'repeat', 'replace', 'replaceAll', 'normalize']);   /* text goes in, the same words come out */
const EACH = { map: 0, flatMap: 0, forEach: 0, filter: 0, find: 0, findLast: 0, findIndex: 0, some: 0, every: 0, reduce: 1 };   /* which value of the helper is one thing of the list */
const JOINS = { ', ': '', ' and ': 'and', ' or ': 'or' };
const bare = n => { while (n && n.type === 'ParenthesizedExpression') n = n.expression; return n; };
const isText = n => !!n && n.type === 'Literal' && typeof n.value === 'string';
const nameOf = c => c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed && c.property.type === 'Identifier' ? c.property.name : '';
const isTx = c => (c.type === 'Identifier' && c.name === 'Tx') || (c.type === 'CallExpression' && c.callee.type === 'MemberExpression' && c.callee.object.name === 'Tx' && c.callee.property.name === 'c');
const isTxPart = c => c.type === 'MemberExpression' && c.object.type === 'Identifier' && (c.object.name === 'Tx' || c.object.name === 'Lang');
const isFn = n => !!n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration');
/* surely text, whatever is chosen: 'a', `a`, (x ? 'a' : 'b') */
const texty = o => { o = bare(o); return isText(o) || o.type === 'TemplateLiteral' || (o.type === 'ConditionalExpression' && texty(o.consequent) && texty(o.alternate)); };
const keyOf = p => p.computed ? null : p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
const NONE = new Map(), DEEP = 6;   /* DEEP: how far into a list of lists a value is followed */

/* '*.1' or '*.name' in the notes: which part of a table is shown. * is every row */
const way = p => p.split('.').map(k => k === '*' ? null : /^\d+$/.test(k) ? +k : k);
/* the values of a template that players read: the ones in running text and in tips. keys: how many sentences are in it */
function holes(strings) { let keys = 0; Lang.spy = () => { keys++; }; const p = compile(joined(strings), ''); Lang.spy = null; return { text: p.text, keys }; }
/* where in a pattern like [k, { name }] a name sits: here [1, 'name']. Nothing if it cannot be said */
function inPattern(p, id) {
  if (p === id) return [];
  if (p.type === 'AssignmentPattern') return inPattern(p.left, id);
  if (p.type === 'ArrayPattern') for (let i = 0; i < p.elements.length; i++) { const r = p.elements[i] && inPattern(p.elements[i], id); if (r) return [i, ...r]; }
  if (p.type === 'ObjectPattern') for (const q of p.properties) { const r = q.type === 'Property' && inPattern(q.value, id); if (r) return [keyOf(q), ...r]; }
  return null;
}

function mark(src, file, notes) {
  notes = notes || {}; const out = { out: src, undecided: [], clash: [], why: [] };
  if ((notes.skip || []).includes(file)) return out;
  const tables = [...((notes.tables || {})[file] || []), ...((notes.drawn || {})[file] || [])]; if (tables.includes('*')) return out;
  const yes = new Set((notes.yes || {})[file] || []), no = new Set((notes.no || {})[file] || []), fields = new Set([...((notes.fields || {})['*'] || []), ...((notes.fields || {})[file] || [])]), gives = new Set((notes.gives || {})[file] || []), parts = (notes.parts || {})[file] || {}, shows = notes.shows || {}, passes = new Set(['esc', 'String', ...(notes.passes || [])]), looked = new Set((notes.looked || {})[file] || []);
  Lang.use('xi', NONE);
  const ast = acorn.parse(src, { ecmaVersion: 2022, ranges: true, preserveParens: true }), parent = new Map(), all = [];
  /* what a piece of code sits in, brackets around it not counted */
  walk.fullAncestor(ast, (n, _, anc) => { if (parent.has(n)) return; let i = anc.length - 2; while (i >= 0 && anc[i].type === 'ParenthesizedExpression') i--; parent.set(n, anc[i]); all.push(n); });
  const manager = scopes.analyze(ast, { ecmaVersion: 2022, sourceType: 'script' }), refOf = new Map(); for (const s of manager.scopes) for (const r of s.references) refOf.set(r.identifier, r);
  /* the thing a name stands for. A name made at the very top of a file is found by its name */
  const thing = id => { const r = refOf.get(id); return r && (r.resolved || manager.globalScope.set.get(id.name)); };
  const text = n => n.type === 'Literal' ? n.value : n.quasis.map(q => q.value.cooked).join('\u00a7'), line = n => src.slice(0, n.start).split('\n').length;

  /* the tables of this file that are handed to Lang.table, or are drawn: their text is left where it is */
  const regions = []; for (const n of all) { if (n.type === 'VariableDeclarator' && n.init && n.id.type === 'Identifier' && tables.includes(n.id.name)) regions.push(n.init); if (n.type === 'AssignmentExpression' && tables.includes(nameOf(n.left))) regions.push(n.right); }
  const inTable = n => regions.some(r => r.start <= n.start && n.end <= r.end);
  /* helpers kept under a name of something else: X.label = () => ..., { label: () => ... } */
  const kept = new Map(), keep = (k, f) => { if (k && k.length > 2 && isFn(f)) kept.set(k, [...(kept.get(k) || []), f]); };
  for (const n of all) { if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') keep(nameOf(n.left), bare(n.right)); if (n.type === 'Property') keep(keyOf(n), bare(n.value)); }
  /* the helpers a piece of code may stand for, as far as this file says */
  const helpers = c => { c = bare(c); if (!c) return []; if (isFn(c)) return [c]; if (c.type === 'MemberExpression') return kept.get(nameOf(c)) || []; const v = c.type === 'Identifier' && thing(c); return v ? v.defs.flatMap(d => d.type === 'FunctionName' ? [d.node] : d.type === 'Variable' && d.node.id === d.name && isFn(bare(d.node.init)) ? [bare(d.node.init)] : []) : []; };
  const returns = f => { if (f.type === 'ArrowFunctionExpression' && f.body.type !== 'BlockStatement') return [f.body]; const l = [], stop = () => { }; walk.simple(f.body, { ReturnStatement(n) { if (n.argument) l.push(n.argument); } }, { ...walk.base, Function: stop, FunctionDeclaration: stop, FunctionExpression: stop, ArrowFunctionExpression: stop }); return l; };

  /* ---------- Changes to the text of the file. Where two meet, the one around the other comes first ---------- */
  const at = new Map(), slot = p => at.get(p) || at.set(p, { close: [], open: [], swap: null }).get(p);
  const open = (p, t, n) => slot(p).open.push({ t, w: n.end - n.start }), close = (p, t, n) => slot(p).close.push({ t, w: n.end - n.start });
  const swap = (a, b, t) => { const s = slot(a); if (s.swap) throw new Error(`${file}:${line({ start: a })}: two changes start at the same place: ${src.slice(a, a + 60)}`); s.swap = { end: b, t }; };
  const wrap = (n, before, from, after) => { open(n.start, before, n); swap(from, n.end, after); };   /* before( what stays )after, in place of what was there from "from" on */
  const dot = c => src.lastIndexOf('.', c.property.start);

  /* ---------- Following a value to where it was made. path: which part of it is shown, [] for all of it ---------- */
  const seen = new Map(), shown = new Set(), hidden = new Set(), given = new Map(), named = new Set(), trail = [], hits = new Map(), loose = new Set(), words = new Set(); let steps = 0, into = loose;
  const keyed = path => path.map(p => p === null ? '*' : p).join('/');
  /* a value of a helper that turned out to be shown: the helper, which of its values, and which part of that value.
     Where the helper's answer is shown, it is the value of that one call. Where the helper itself shows it, it is
     the value of every call. "into" gathers them for the piece that is being followed */
  const hit = (f, i, to) => { const k = f.start + ':' + i + ':' + keyed(to); return hits.get(k) || hits.set(k, { f, i, to }).get(k); };
  const why = n => { if (notes.why && text(n).includes(notes.why)) out.why.push(trail.map(t => `${line(t)}: ${src.slice(t.start, t.end).replace(/\s+/g, ' ').slice(0, 90)}`)); };
  const first = (n, path) => { const k = keyed(path), m = seen.get(n) || seen.set(n, new Map()).get(n); if (m.has(k)) return null; steps++; return m.set(k, new Set()).get(k); };
  /* the same value inside a tag and in the words: in another language the code would read the translated word */
  const twice = (values, read) => {
    const key = e => { e = bare(e); while (e.type === 'CallExpression' && passes.has(nameOf(bare(e.callee))) && e.arguments.length === 1) e = bare(e.arguments[0]); return e.type === 'Identifier' || e.type === 'MemberExpression' ? src.slice(e.start, e.end) : ''; }, words = new Set(values.filter((e, i) => read.has(i)).map(key));
    values.forEach((e, i) => { const k = key(e); if (k && !read.has(i) && words.has(k) && !looked.has(k) && !out.clash.some(c => c.text === k)) out.clash.push({ line: line(e), text: k, how: 'tag' }); });
  };
  function literal(n) {
    if (no.has(n.value) || inTable(n) || !(HTMLISH.test(n.value) ? holes([n.value]).keys : hasWord(n.value))) return; shown.add(n); words.add(n); why(n);
    const p = parent.get(n); if (p && p.type === 'CallExpression' && (isTx(bare(p.callee)) || isTxPart(bare(p.callee)))) return;   /* marked already */
    swap(n.start, n.end, 'Tx(' + src.slice(n.start, n.end) + ')');
  }
  function template(n, marked) {
    const strings = n.quasis.map(q => q.value.cooked), fixed = strings.join(' '); if (strings.includes(undefined) || SHADER.test(fixed) || no.has(text(n)) || inTable(n)) return;
    const { text: read, keys } = holes(strings); if (!keys && DRAWING.test(fixed)) return;
    if (keys || read.size) { shown.add(n); why(n); if (!marked) open(n.start, 'Tx', n); }
    twice(n.expressions, read); n.expressions.forEach((e, i) => read.has(i) ? show(e) : hide(e));
  }
  /* pieces joined with +: from the first piece of text on, they become one template. A sum before the words stays a sum */
  function chain(n) {
    const ops = []; (function flat(x) { if (x.type === 'BinaryExpression' && x.operator === '+') { flat(x.left); ops.push(x.right); } else ops.push(x); })(n);
    const start = ops.findIndex(texty), strings = [''], values = [], parts = [], value = v => { values.push(v); strings.push(''); parts.push({ value: bare(v) }); };
    if (start < 0 || inTable(n) || ops.some(o => o.type === 'TemplateLiteral' && o.quasis.some(q => q.value.cooked == null))) return ops.forEach(o => show(o));
    if (start > 0) { let sum = n; for (let k = ops.length; k > start; k--) sum = sum.left; value(sum); }
    for (const o of ops.slice(start)) {
      if (isText(o)) { strings[strings.length - 1] += o.value; parts.push({ text: src.slice(o.start + 1, o.end - 1).replace(/\\[\s\S]|`|\$\{/g, m => m[0] === '\\' ? m : '\\' + m) }); }
      else if (o.type === 'TemplateLiteral') { o.quasis.forEach((q, i) => { strings[strings.length - 1] += q.value.cooked; if (i < o.expressions.length) { values.push(o.expressions[i]); strings.push(''); } }); parts.push({ inside: o }); }
      else value(o);
    }
    const { text: read, keys } = holes(strings); if (SHADER.test(strings.join(' ')) || !(keys || read.size)) return values.forEach(v => show(v));
    shown.add(n); for (const o of ops.slice(start)) if (isText(o) || o.type === 'TemplateLiteral') { first(o, []); shown.add(o); }
    /* everything between the pieces that stay is written anew */
    let made = 'Tx`', from = n.start; const stay = (a, b) => { if (a > from) swap(from, a, made); else open(a, made, n); made = ''; from = b; };
    for (const p of parts) { if (p.text !== undefined) made += p.text; else if (p.inside) { if (p.inside.end - p.inside.start > 2) stay(p.inside.start + 1, p.inside.end - 1); } else { made += '${'; stay(p.value.start, p.value.end); made = '}'; } }
    made += '`'; if (n.end > from) swap(from, n.end, made); else close(from, made, n);
    twice(values, read); values.forEach((v, i) => read.has(i) ? show(v) : hide(v));
  }
  function name(n, path) {
    const v = thing(n); if (!v) return; if (!path.length) named.add(v);
    /* a word for when the value is missing: (v = 'None') */
    const preset = (p, id) => { if (p.type === 'AssignmentPattern') { if (p.left === id) show(p.right, path); else preset(p.left, id); } else if (p.type === 'ArrayPattern') p.elements.forEach(e => e && preset(e, id)); else if (p.type === 'ObjectPattern') p.properties.forEach(q => q.type === 'Property' && preset(q.value, id)); };
    for (const d of v.defs) {
      if (d.type === 'Variable') { const inner = inPattern(d.node.id, d.name), loop = parent.get(d.parent); if (!inner) continue; preset(d.node.id, d.name); if (d.node.init) show(d.node.init, [...inner, ...path]); else if (loop && loop.type === 'ForOfStatement' && loop.left === d.parent) show(loop.right, [null, ...inner, ...path]); }
      if (d.type === 'Parameter') { const f = d.node, i = f.params.findIndex(p => p.start <= d.name.start && d.name.end <= p.end), inner = i < 0 ? null : inPattern(f.params[i], d.name); if (!inner) continue; preset(f.params[i], d.name); into.add(hit(f, i, [...inner, ...path])); }
    }
    for (const w of v.references) if (w.isWrite() && w.writeExpr && !w.init) show(w.writeExpr, path);
    /* a list that is filled bit by bit: list.push(a, b) */
    for (const r of v.references) { const m = parent.get(r.identifier), c = m && parent.get(m); if (m && m.type === 'MemberExpression' && bare(m.object) === r.identifier && /^(push|unshift)$/.test(nameOf(m)) && c.type === 'CallExpression' && bare(c.callee) === m) c.arguments.forEach(a => a.type === 'SpreadElement' ? show(a.argument, path) : show(a, path.slice(1))); }
  }
  /* what a helper gives back is shown: its own words, and of its values the ones that come back out: hand(which value, which part) */
  function answer(h, path, hand) {
    const up = into, own = new Set(); into = own; try { returns(h).forEach(r => show(r, path)); } finally { into = up; }
    for (const x of own) if (x.f === h) hand(x.i, x.to); else into.add(x);
  }
  function call(n, path) {
    const c = bare(n.callee), f = nameOf(c), A = n.arguments, a = A.map(bare), method = c.type === 'MemberExpression', results = () => helpers(c).forEach(h => answer(h, path, (i, to) => show(A[i], to))), each = (i, to) => { if (i === 0) show(c.object, [null, ...to]); };
    /* the language's own helpers, written by hand: the list that is joined, the name made small and the values of a counted sentence are shown */
    if (isTxPart(c)) { const own = c.object.name + '.' + f; if (own === 'Lang.join') show(A[0], [null]); if (own === 'Lang.low') show(A[0]); if (own === 'Tx.n') A.slice(3).forEach(x => show(x)); return; }
    if (isTx(c)) return;
    if (method && bare(c.object).name === 'Object') { if (f === 'values' && path.length) show(A[0], [null, ...path.slice(1)]); if (f === 'entries' && path.length > 1 && path[1] !== 0) show(A[0], [null, ...path.slice(2)]); return; }
    if (method && f === 'map') return helpers(A[0]).forEach(h => answer(h, path.slice(1), each));
    if (method && f === 'flatMap') return helpers(A[0]).forEach(h => answer(h, path, each));
    if (method && SAME_LIST.has(f)) { show(c.object, path); if (f === 'concat') A.forEach(x => show(x, path)); return; }
    if (method && ONE_OF.has(f)) return show(c.object, [null, ...path]);
    if (path.length) return results();
    if (f === 'plural' && a.length === 2 && isText(a[1]) && /^[\w -]+$/.test(a[1].value)) { swap(n.start, A[0].start, 'Tx.n('); swap(A[0].end, n.end, `, '{n} ${a[1].value}', '{n} ${a[1].value}s')`); first(a[1], []); shown.add(a[1]); return; }
    if (method && f === 'join' && a.length === 1 && isText(a[0])) { show(c.object, [null]); hidden.add(a[0]); if (Object.hasOwn(JOINS, a[0].value) && !c.optional) wrap(n, 'Lang.join(', dot(c), JOINS[a[0].value] ? `, '${JOINS[a[0].value]}')` : ')'); return; }
    if (method && f === 'toLowerCase' && !a.length && !c.optional) { show(c.object); wrap(n, 'Lang.low(', dot(c), ')'); return; }
    if (method && SAME_TEXT.has(f)) return show(c.object);
    if (passes.has(f)) return show(A[0]);
    results();
  }
  function show(n, path = []) {
    if (!n || path.length > DEEP) return;
    const own = first(n, path), [k, ...rest] = path, up = into;
    if (own) { into = own; trail.push(n); try { step(n, path, !path.length, k, rest); } finally { trail.pop(); into = up; } }
    for (const x of own || seen.get(n).get(keyed(path))) into.add(x);
  }
  function step(n, path, whole, k, rest) {
    switch (n.type) {
      case 'ParenthesizedExpression': return show(n.expression, path);
      case 'Literal': if (whole && typeof n.value === 'string') literal(n); return;
      case 'TemplateLiteral': if (whole) template(n, false); return;
      case 'TaggedTemplateExpression': if (whole && isTx(n.tag)) template(n.quasi, true); return;
      case 'ConditionalExpression': show(n.consequent, path); show(n.alternate, path); return;
      case 'LogicalExpression': if (n.operator !== '&&') show(n.left, path); show(n.right, path); return;
      case 'BinaryExpression': if (whole && n.operator === '+') chain(n); return;
      case 'SequenceExpression': return show(n.expressions[n.expressions.length - 1], path);
      case 'AssignmentExpression': return show(n.right, path);
      case 'AwaitExpression': return show(n.argument, path);
      case 'ArrayExpression': return n.elements.forEach((e, i) => { if (!e) return; if (e.type === 'SpreadElement') show(e.argument, whole ? [] : [null, ...rest]); else if (whole || k === null || k === i) show(e, rest); });
      /* a thing with parts is never a sentence itself: only the part that was asked for */
      case 'ObjectExpression': return n.properties.forEach(p => { if (p.type !== 'Property') show(p.argument, path); else if (!whole && (k === null || String(k) === keyOf(p))) show(p.value, rest); });
      case 'ArrowFunctionExpression': case 'FunctionExpression': case 'FunctionDeclaration': if (whole) returns(n).forEach(r => show(r)); return;
      case 'Identifier': return name(n, path);
      case 'MemberExpression': { const p = bare(n.property); return show(n.object, [!n.computed ? p.name : p.type === 'Literal' && /string|number/.test(typeof p.value) ? p.value : null, ...path]); }
      case 'CallExpression': return call(n, path);
    }
  }
  /* a value inside a tag is for the code: its text is not for reading */
  function hide(n) {
    n = bare(n); if (!n) return;
    if (isText(n) || n.type === 'TemplateLiteral') { hidden.add(n); if (n.type === 'TemplateLiteral') n.expressions.forEach(hide); return; }
    if (n.type === 'ConditionalExpression') { hide(n.consequent); hide(n.alternate); } else if (n.type === 'LogicalExpression' || n.type === 'BinaryExpression') { hide(n.left); hide(n.right); } else if (n.type === 'ArrayExpression') n.elements.forEach(hide); else if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') { hide(n.callee.object); n.arguments.forEach(hide); }
  }

  /* ---------- Where words are shown ---------- */
  const top = n => { let p = parent.get(n); while (p && p.type === 'BinaryExpression' && p.operator === '+') { n = p; p = parent.get(n); } return n; };
  /* what the code does with this piece of text, looking through "a ? b : c", "a || b", + and lists. true: it is only for the code */
  const forCode = n => {
    let p = parent.get(n); while (p && (['ConditionalExpression', 'LogicalExpression', 'ArrayExpression', 'SequenceExpression'].includes(p.type) || (p.type === 'BinaryExpression' && p.operator === '+'))) { n = p; p = parent.get(n); }
    if (!p) return false;
    if (p.type === 'BinaryExpression' || p.type === 'SwitchCase' || p.type === 'ThrowStatement' || p.type === 'ExpressionStatement') return true;
    if (p.type === 'Property') return p.key === n && !p.computed;
    if (p.type === 'MemberExpression') return bare(p.property) === bare(n);
    if (p.type === 'CallExpression' || p.type === 'NewExpression') { const c = bare(p.callee), f = nameOf(c); return c !== bare(n) && (CODE_CALLS.has(f) || (c.type === 'MemberExpression' && ['console', 'classList', 'localStorage', 'sessionStorage', 'Intl'].includes(bare(c.object).name)) || /^toLocale(Date|Time)?String$/.test(f)); }
    if (p.type === 'AssignmentExpression') { const l = bare(p.left), f = nameOf(l); return CODE_FIELDS.has(f) || (l.type === 'MemberExpression' && ['style', 'dataset'].includes(nameOf(bare(l.object)))); }
    return false;
  };
  const results = f => helpers(f).forEach(h => returns(h).forEach(r => show(r)));   /* what a helper gives back is shown */
  const roots = () => {
    for (const n of all) {
      if (n.type === 'TaggedTemplateExpression' && isTx(n.tag)) show(n);
      else if (isText(n) || n.type === 'TemplateLiteral') {
        const t = text(n), p = parent.get(n); if (p && p.type === 'TaggedTemplateExpression') continue;
        if (yes.has(t) || (HTMLISH.test(t) && !SHADER.test(t) && !forCode(n)) || (sentence(t) && !forCode(n) && !hidden.has(n) && !(p.type === 'Property' && p.key === n))) show(top(n));
      }
      else if (n.type === 'CallExpression') {
        const c = bare(n.callee), f = nameOf(c), a = n.arguments;
        if (Object.hasOwn(shows, f)) for (const i of shows[f]) show(a[i]);
        if (f === 'setAttribute' && isText(bare(a[0])) && SHOW_ATTRS.has(bare(a[0]).value)) show(a[1]);
        if (f === 'insertAdjacentHTML') show(a[1]);
        if (f === 'showNotification') { show(a[0]); show(a[1], ['body']); }
        if (c.type === 'MemberExpression' && /^toLocale(Date|Time)?String$/.test(f) && isText(a[0]) && a[0].value === 'en-GB' && !slot(a[0].start).swap) swap(a[0].start, a[0].end, 'Lang.loc');
      }
      else if (n.type === 'NewExpression' && nameOf(bare(n.callee)) === 'Notification') { show(n.arguments[0]); show(n.arguments[1], ['body']); }
      else if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression') { const f = nameOf(n.left); if (SHOW_FIELDS.has(f) || fields.has(f)) show(n.right); if (gives.has(f)) results(n.right); for (const p of parts[f] || []) show(n.right, way(p)); }
      else if (n.type === 'Property') { if (fields.has(keyOf(n))) show(n.value); if (gives.has(keyOf(n))) results(n.value); }
      else if (n.type === 'FunctionDeclaration' && gives.has(n.id.name)) results(n);
      else if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init) { if (gives.has(n.id.name)) results(n.init); for (const p of parts[n.id.name] || []) show(n.init, way(p)); }
    }
  };
  /* the values that a helper shows by itself are shown words wherever the helper is called, and in the list it is handed to */
  const settle = () => { for (const x of loose) { const g = given.get(x.f) || given.set(x.f, new Map()).get(x.f), k = x.i + ':' + keyed(x.to); if (!g.has(k)) { g.set(k, [x.i, x.to]); steps++; } } };
  const callers = () => {
    for (const n of all) if (n.type === 'CallExpression') {
      const c = bare(n.callee), each = c.type === 'MemberExpression' && Object.hasOwn(EACH, nameOf(c)) ? EACH[nameOf(c)] : -1;
      for (const h of helpers(c)) for (const [i, p] of (given.get(h) || NONE).values()) show(n.arguments[i], p);
      if (each >= 0) for (const h of helpers(n.arguments[0])) for (const [i, p] of (given.get(h) || NONE).values()) if (i === each) show(c.object, [null, ...p]);
    }
  };
  /* hide first, so that a class name that looks like a sentence is known for what it is */
  for (const n of all) if (n.type === 'TemplateLiteral' && parent.get(n).type !== 'TaggedTemplateExpression') { const strings = n.quasis.map(q => q.value.cooked); if (!strings.includes(undefined) && HTMLISH.test(strings.join(' ')) && !SHADER.test(strings.join(' '))) { const read = holes(strings).text; n.expressions.forEach((e, i) => read.has(i) || hide(e)); } }
  for (let before = -1, turn = 0; before !== steps && turn < 20; turn++) { before = steps; roots(); settle(); callers(); settle(); }

  /* ---------- Putting the changes into the text ---------- */
  let done = '', i = 0;
  for (const p of [...at.keys()].sort((a, b) => a - b)) {
    if (p < i) throw new Error(`${file}:${line({ start: p })}: two changes overlap: ${src.slice(p, p + 60)}`);
    const s = at.get(p); done += src.slice(i, p) + s.close.sort((a, b) => a.w - b.w).map(e => e.t).join('') + s.open.sort((a, b) => b.w - a.w).map(e => e.t).join(''); i = p;
    if (s.swap) { done += s.swap.t; i = s.swap.end; }
  }
  out.out = done + src.slice(i);

  /* ---------- What is left for a person ---------- */
  for (const n of all) {
    if (!(isText(n) || n.type === 'TemplateLiteral') || shown.has(n) || hidden.has(n) || inTable(n)) continue;
    const t = text(n), p = parent.get(n); if (!(prose(t) || unit(n, t, p)) || no.has(t) || p.type === 'TaggedTemplateExpression' || forCode(n) || (p.type === 'Property' && p.key === n)) continue;
    if (p.type === 'CallExpression' && (isTx(bare(p.callee)) || isTxPart(bare(p.callee)))) continue;
    out.undecided.push({ line: line(n), text: t });
  }
  /* a word that is shown and also compared: in another language the two would no longer be the same */
  const compared = new Set(); for (const n of all) if (isText(n)) { const p = parent.get(n); if ((p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator)) || p.type === 'SwitchCase') compared.add(n.value); }
  for (const n of words) if (compared.has(n.value) && !looked.has(n.value) && !out.clash.some(c => c.text === n.value)) out.clash.push({ line: line(n), text: n.value });
  for (const v of named) {
    const texts = v.defs.filter(d => d.type === 'Variable' && isText(d.node.init) && shown.has(d.node.init)).map(d => d.node.init); if (!texts.length) continue;
    if (v.references.some(r => { const p = parent.get(r.identifier); return p && ((p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator)) || p.type === 'SwitchCase' || (p.type === 'MemberExpression' && p.computed && bare(p.property) === r.identifier)); })) for (const t of texts) if (!looked.has(t.value) && !out.clash.some(c => c.text === t.value)) out.clash.push({ line: line(t), text: t.value });
  }
  return out;
}
exports.mark = mark;

/* ---------- Run over the game ---------- */
if (require.main === module) {
  const arg = process.argv, check = arg.includes('--check'), list = arg.includes('--list'), notes = JSON.parse(fs.readFileSync(path.join(__dirname, 'notes.json'), 'utf8'));
  if (arg.includes('--why')) notes.why = arg[arg.indexOf('--why') + 1];
  let changed = 0, left = 0, clash = 0; const todo = {};
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(x => x.endsWith('.js') && x !== 'lang.js').sort()) {
    const p = path.join(ROOT, 'js', f), src = fs.readFileSync(p, 'utf8'), r = mark(src, f, notes);
    if (notes.why) { for (const w of r.why) console.log(`js/${f}\n  ` + w.join('\n  ')); continue; }
    if (r.out !== src) { changed++; if (check) console.log(`WRONG  js/${f}: text for players is not marked yet. Run: node tools/lang/mark.js`); else fs.writeFileSync(p, r.out); }
    if (list && r.undecided.length) todo[f] = [...new Set(r.undecided.map(u => u.text))];
    if (!list) for (const u of r.undecided) console.log(`WRONG  js/${f}:${u.line}: is this for players? Write it in tools/lang/notes.json under "yes" or "no":  ${u.text}`);
    for (const c of r.clash) console.log(`WRONG  js/${f}:${c.line}: ${c.how === 'tag' ? 'the same value is shown to players and put inside a tag, where the code reads it' : 'shown to players and also compared'}. In another language that breaks. Once it is right, write it in tools/lang/notes.json under "looked":  ${c.text}`);
    left += r.undecided.length; clash += r.clash.length;
  }
  if (notes.why) process.exit(0);
  if (list) console.log(JSON.stringify(todo, null, 1));
  else console.log(`${changed} ${check ? 'files would change' : 'files changed'}, ${left} pieces of text to decide, ${clash} to look at.`);
  process.exit((check && changed) || left || clash ? 1 : 0);
}
