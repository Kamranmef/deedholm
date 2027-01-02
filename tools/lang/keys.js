/* node tools/lang/keys.js [words] : every sentence of the game that needs a translation, and where it stands.
   With words, only the sentences that have them in it. tools/lang/packs.js checks the language files against this list.

   It is read from the code, without playing: what Tx marks in js/, the words that stand on the page (index.html), and
   the tables of names that are handed to Lang.table and Lang.labels. The game's own engine cuts the text into sentences,
   so the list has exactly the keys the game will look up. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.join(__dirname, '../..'), ATTRS = /\s(?:placeholder|aria-label|title|alt)="([^"]*)"/g;
if (!global.Lang) { global.window = global; require(path.join(ROOT, 'js/lang.js')); }
const { Lang } = global, { compile, joined, tokens, hasWord, each } = Lang._;

/* game: { files: { 'ui.js': its text }, page: the text of index.html, handed: [{ file, o, spec, kind }] the tables that were
   handed over while a file ran }. Gives { keys: Map of sentence -> { kind, at: [places] }, wrong: [what could not be read] } */
function collect(game) {
  const keys = new Map(), wrong = [], add = (key, ctx, kind, at) => { if (Lang.SAME.has(key)) return; const k = ctx ? key + '||' + ctx : key, was = keys.get(k); if (was) { if (!was.at.includes(at)) was.at.push(at); } else keys.set(k, { kind, at: [at] }); };
  /* the engine is asked for the sentences of a template: in a language without any, it looks up every one and finds none */
  const cut = (pieces, ctx, at) => { const src = joined(pieces), kind = /<[a-zA-Z\/!]/.test(src) ? 'html' : 'text'; Lang.use('fa', {}); Lang.spy = (key, c) => add(key, c, kind, at); compile(src, ctx, () => -1); Lang.spy = null; };
  const names = (o, spec, at) => { let some = false; for (const p of (spec || '*').split(/\s+/)) { const [where, ctx] = p.split('@'); each(o, where.split('.'), 0, (h, k, v) => { if (!v) return; some = true; add(v, ctx, 'name', at(h, k)); }); } return some; };
  const place = (o, root) => { const m = new Map(); (function go(x, p) { if (!x || typeof x !== 'object' || m.has(x)) return; m.set(x, p); for (const k of Object.keys(x)) go(x[k], p ? p + '.' + k : k); })(o, root); return (h, k) => { const p = m.get(h); return p ? p + '.' + k : p === '' ? String(k) : '?'; }; };

  let shut = ''; if (game.page) for (const t of tokens(game.page, new Set())) {
    if (t.k === 'tag') { if (shut) { if (t.close && t.name === shut) shut = ''; continue; } if (!t.close && !t.self && ['svg', 'head'].includes(t.name)) { shut = t.name; continue; } let m; ATTRS.lastIndex = 0; while ((m = ATTRS.exec(t.s))) if (hasWord(m[1])) add(m[1].trim(), '', 'text', 'index.html'); }
    else if (t.k === 'text' && !shut && hasWord(t.s)) add(t.s.trim().replace(/\s+/g, ' '), '', 'text', 'index.html');
  }
  for (const h of game.handed) { const at = place(h.o, ''); names(h.o, h.spec, (o, k) => `${h.file} ${at(o, k)}`); }

  const ran = new Set(game.handed.map(h => h.file));
  for (const f of Object.keys(game.files)) {
    const src = game.files[f], ast = acorn.parse(src, { ecmaVersion: 2022, locations: true }), said = [], made = new Map();
    const is = (n, name) => n.type === 'Identifier' && n.name === name, text = n => src.slice(n.start, n.end), isLang = n => is(n, 'Lang') || (n.type === 'MemberExpression' && !n.computed && is(n.property, 'Lang'));
    walk.full(ast, n => {
      if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init) made.set(n.id.name, n.init);
      if (n.type === 'TaggedTemplateExpression') { const t = n.tag; if (is(t, 'Tx')) said.push([n, 'sentence']); else if (t.type === 'CallExpression' && t.callee.type === 'MemberExpression' && is(t.callee.object, 'Tx') && is(t.callee.property, 'c')) said.push([n, 'sentence', t.arguments[0].value]); }
      if (n.type === 'CallExpression') { const c = n.callee; if (is(c, 'Tx')) said.push([n, 'word']); else if (c.type === 'MemberExpression' && !c.computed) { if (is(c.object, 'Tx') && is(c.property, 'n')) said.push([n, 'count']); else if (isLang(c.object) && ['table', 'labels'].includes(c.property.name) && !ran.has(f)) said.push([n, 'table']); } }
    });
    /* a table is made again from its own lines: what it is called, and whatever that is made from */
    const make = e => {
      const need = new Map(), look = n => walk.full(n, x => { if (x.type === 'Identifier' && made.has(x.name) && !need.has(x.name)) { need.set(x.name, null); look(made.get(x.name)); need.delete(x.name); need.set(x.name, text(made.get(x.name))); } }); look(e);
      const plain = (s, ...v) => typeof s === 'string' ? s : s.reduce((a, x, i) => a + v[i - 1] + x);
      return vm.runInNewContext(`(() => { ${[...need].map(([k, v]) => `const ${k} = ${v};`).join(' ')} return ${text(e)}; })()`, { Tx: Object.assign(plain, { c: () => plain }) });
    };
    for (const [n, how, ctx] of said.sort((a, b) => a[0].start - b[0].start)) {
      const at = `${f}:${n.loc.start.line}`, a = n.arguments || [], lit = x => x && x.type === 'Literal' && typeof x.value === 'string';
      if (how === 'sentence') cut(n.quasi.quasis.map(q => q.value.cooked), ctx, at);
      else if (how === 'word') { if (lit(a[0])) cut([a[0].value], undefined, at); else wrong.push(`${at}: ${text(n)} is not written out here, so nobody can translate it`); }
      else if (how === 'count') { if (lit(a[1]) && lit(a[2])) add(a[1].value + '|' + a[2].value, '', 'count', at); else wrong.push(`${at}: ${text(n)} is not written out here, so nobody can translate it`); }
      else { let o; try { o = make(a[0]); } catch (e) { wrong.push(`${at}: ${text(n)} cannot be read by this tool: ${e.message}`); continue; } const where = place(o, a[0].type === 'Identifier' ? a[0].name : ''); if (!names(o, a[1] && a[1].value, (h, k) => `${at} ${where(h, k)}`)) wrong.push(`${at}: ${text(n)} finds nothing`); }
    }
  }
  Lang.use('en'); return { keys, wrong };
}

/* the game as it stands, its files in the order the page loads them */
function real() {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), files = {}, handed = [];
  for (const m of page.matchAll(/<script src="js\/([\w.]+)"/g)) files[m[1]] = fs.readFileSync(path.join(ROOT, 'js', m[1]), 'utf8');
  /* these run without a page, so their tables are taken as they are handed over */
  Lang.use('en'); for (const f of ['content.js', 'data.js', 'rules.js']) { const at = require.resolve(path.join(ROOT, 'js', f)); delete require.cache[at]; const list = Lang.recorded = []; require(at); Lang.recorded = null; for (const r of list) handed.push({ file: f, ...r }); }
  return { files, page, handed };
}

module.exports = { collect, real };
if (require.main === module) {
  const { keys, wrong } = collect(real()), want = process.argv.slice(2).join(' ').toLowerCase(), list = [...keys].filter(([k]) => k.toLowerCase().includes(want));
  for (const [k, v] of list) console.log(`${JSON.stringify(k)}   ${v.kind}, ${v.at.slice(0, 3).join(', ')}${v.at.length > 3 ? ` and ${v.at.length - 3} more places` : ''}`);
  for (const w of wrong) console.log('WRONG  ' + w); console.log(`${list.length} sentences, ${wrong.length} that could not be read.`); process.exit(wrong.length ? 1 : 0);
}
