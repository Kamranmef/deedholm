/* Deedholm languages. This file is loaded before every other script.

   How it works, in plain words:
   - The English text stays where it is, in the code. A sentence for players is marked with Tx in front of it:
       Tx`You have ${n} logs left.`      Tx`<p>Saved to <b>${name}</b></p>`      Tx('Not yet')
     In English, Tx gives back exactly what the plain template would. In another language it looks the sentence up
     in that language's file (lang/fa.js and so on) and puts the values back in, in the order that language wants.
   - The sentence itself is the key. A value becomes {0}, {1} in the key: "You have {0} logs left."
     In HTML the tags are left out of it: every piece of running text is its own sentence, a tag inside a sentence
     becomes <0>...</0>, and placeholder, aria-label, title and alt are sentences too.
   - Counting: Tx.n(n, '{n} day', '{n} days'). Other languages have up to six forms, and their files give them all.
   - Tables of names and lines (buildings, studies, what villagers say) are put into the language in one go, right
     after they are made: Lang.table(B, '*.name *.blurb'). Words that are kept in a saved village (the name of an
     activity, say) stay English inside, and are only shown in the language: Lang.labels(...).
   - The language is known before anything else runs: this file reads the choice and fetches the one file it needs
     straight away. That is why Tx works everywhere, also at the top of a file. Changing the language loads the
     game again.
   - Numbers and dates: Lang.num, Lang.date. Numbers that stand in a sentence get the language's digits by themselves.

   The same code runs in Node, for the tools in tools/lang/. */
(function (root) {
'use strict';
const doc = root.document, store = (() => { try { return root.localStorage; } catch (e) { return null; } })();

/* ---------- The languages ----------
   name: what the language calls itself. loc: how numbers and dates are written. rtl: written from right to left.
   tag: what the page is marked with, if that is more than the two letters. live: players can choose it (its file is complete).
   cats: the ways it counts, if they are not one and other. Its file gives a form for each, in this order. They are written down
   here because devices do not all know the same ones. */
const list = o => Object.assign(Object.create(null), o); /* a plain list: asking it for "constructor" finds nothing */
const ALL = list({
  en: { name: 'English', loc: 'en-GB', live: 1 },
  fa: { name: '\u0641\u0627\u0631\u0633\u06cc', loc: 'fa-IR-u-ca-gregory-nu-arabext', rtl: 1 },
  ar: { name: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', loc: 'ar-u-ca-gregory-nu-latn', rtl: 1, cats: 'zero one two few many other' },
  fr: { name: 'Fran\u00e7ais', loc: 'fr-FR' },
  de: { name: 'Deutsch', loc: 'de-DE' },
  es: { name: 'Espa\u00f1ol', loc: 'es-ES' },
  tr: { name: 'T\u00fcrk\u00e7e', loc: 'tr-TR' },
  ru: { name: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', loc: 'ru-RU', cats: 'one few many other' },
  hi: { name: '\u0939\u093f\u0928\u094d\u0926\u0940', loc: 'hi-IN' },
  zh: { name: '\u7b80\u4f53\u4e2d\u6587', loc: 'zh-CN', tag: 'zh-Hans', cats: 'other' }
});
/* two made-up languages for testing: every sentence that was translated gets brackets and accents, so anything
   still plain on the screen was missed. xr is the same, written from right to left. Opened with ?lang=xx */
const FAKE = list({ xx: { name: 'Pseudo', loc: 'en-GB' }, xr: { name: 'Pseudo RTL', loc: 'en-GB', rtl: 1 } });
const KEY = 'deedholm.lang';
for (const c in ALL) ALL[c].cats = ALL[c].cats || 'one other'; for (const c in FAKE) FAKE[c].cats = 'one other';
/* names that stay as they are in every language */
const SAME = new Set(['Deedholm']);

let code = 'en', meta = ALL.en, dict = null, fake = false, NF = null, DEC = '.', DIG = null, PR = null, CAT = [], WHOLE = null;
let plans = new WeakMap(), ctxPlans = new Map(), words = new Map();
const labels = new Map(), back = new Map(), missing = new Map(), broken = new Map(), formats = new Map();

/* ---------- Looking a sentence up ---------- */
const ACC = { a: '\u00e0', b: '\u0180', c: '\u00e7', d: '\u00f0', e: '\u00e9', f: '\u0192', g: '\u011d', h: '\u0125', i: '\u00ee', j: '\u0135', k: '\u0137', l: '\u013c', m: '\u1e3f', n: '\u00f1', o: '\u00f6', p: '\u00fe', q: '\u01eb', r: '\u0155', s: '\u0161', t: '\u0163', u: '\u00fb', v: '\u1e7d', w: '\u0175', x: '\u1e8b', y: '\u00fd', z: '\u017e', A: '\u00c5', B: '\u0181', C: '\u00c7', D: '\u00d0', E: '\u00c9', F: '\u0191', G: '\u011c', H: '\u0124', I: '\u00ce', J: '\u0134', K: '\u0136', L: '\u013b', M: '\u1e3e', N: '\u00d1', O: '\u00d6', P: '\u00de', Q: '\u01ea', R: '\u0154', S: '\u0160', T: '\u0162', U: '\u00db', V: '\u1e7c', W: '\u0174', X: '\u1e8a', Y: '\u00dd', Z: '\u017d' };
const KEEP = /(\{(?:\d+|n)\}|<\/?\d+>|&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);|\uE000\d+\uE001)|[a-zA-Z]/g;
const pseudo = s => '\u27e6' + s.replace(KEEP, (c, keep) => keep || ACC[c] || c) + '\u27e7';
function look(key, ctx) {
  if (SAME.has(key)) return key; if (Lang.spy) Lang.spy(key, ctx); if (fake) return pseudo(key);
  let t; if (ctx) { t = dict.get(key + '||' + ctx); if (t !== undefined) return t; }
  t = dict.get(key); if (t !== undefined) return t;
  const k = ctx ? key + '||' + ctx : key; missing.set(k, (missing.get(k) || 0) + 1); return null;
}

/* ---------- Taking a template apart ----------
   The fixed pieces of a template are joined with a mark where each value goes. What comes out is the same text in
   the other language, with the same marks. */
const HOLE = /\uE000(\d+)\uE001/g, HOLE1 = /\uE000(\d+)\uE001/, HTMLISH = /<[a-zA-Z\/!]/, ENTITY = /&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, LETTER = /\p{L}/u;
const hasWord = s => LETTER.test(s.replace(ENTITY, ''));
const INLINE = new Set('a abbr b bdi bdo big cite code del dfn em i ins kbd mark q s samp small span strong sub sup time u var'.split(' '));
const THING = new Set(['img', 'input', 'wbr']), EMPTY = new Set('br hr img input wbr col area base link meta source track embed param'.split(' ')), SHUT = new Set(['script', 'style', 'textarea']);
const ATTR = /(\s(?:placeholder|aria-label|aria-description|title|alt)\s*=\s*)(?:"([^"]*)"|'([^']*)')/g;

/* the translation, with the values and tags of the sentence put back. Nothing comes back if it does not fit: a value
   that is not there, or a tag that is missing, left open or crossed with another. In HTML a translation cannot
   bring tags of its own: a < that would start one is shown as the sign it is */
function fill(t, ph, tags, safe) {
  let bad = false; const open = [], used = new Set();
  const s = t.replace(/\{(\d+)\}|<(\/?)(\d+)>|<(?=[a-zA-Z\/!?])/g, (m, k, shut, j) => {
    if (k !== undefined) { if (ph[+k] === undefined) bad = true; return ph[+k]; }
    if (j === undefined) return safe ? '&lt;' : m;
    const g = tags[+j]; if (!g) { bad = true; return ''; }
    if (shut) { if (open.pop() !== +j) bad = true; return g[1]; }
    if (used.has(+j)) bad = true; used.add(+j); open.push(+j); return g[0];
  });
  return bad || open.length || used.size !== tags.length ? null : s;
}
/* a sentence with a count in it can have a form for each way the language counts: [which value counts, form, form, ...],
   in the order zero, one, two, few, many, other, leaving out the ones the language does not have. One form alone serves
   every count. cat says how a value of the template counts, or -1 if it is no number: then the last form is used */
function form(t, ph, by, cat) {
  if (!Array.isArray(t)) return t;
  const n = t.length - 1, m = HOLE1.exec(ph[t[0]] || ''); let i = n;
  if (m && n > 1) { by.add(+m[1]); const c = cat ? cat(+m[1]) : -1; if (c >= 0) i = Math.min(c + 1, n); }
  return t[i];
}
const oops = (key, t) => { if (!broken.has(key)) { broken.set(key, t); root.console && console.warn('Lang: this translation does not fit its sentence:', key, '\u2192', t); } };

/* text without tags: one sentence */
function flat(src, ctx, text, by, cat) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(src), ph = []; let h; HOLE.lastIndex = 0; while ((h = HOLE.exec(src))) text.add(+h[1]);
  if (!hasWord(m[2])) return comma(src);
  const key = m[2].replace(HOLE, x => '{' + (ph.push(x) - 1) + '}'), t = look(key, ctx); if (t == null) return src;
  const out = fill(form(t, ph, by, cat), ph, []); if (out == null) { oops(key, t); return src; } return m[1] + out + m[3];
}

/* HTML: cut into tags and text */
function tokens(src, text) {
  const out = []; let i = 0, run = ''; const flush = () => { if (run) { out.push({ k: 'text', s: run }); run = ''; } };
  while (i < src.length) {
    const c = src[i];
    if (c === '<') {
      if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4), end = e < 0 ? src.length : e + 3; flush(); out.push({ k: 'raw', s: src.slice(i, end) }); i = end; continue; }
      const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(src.slice(i, i + 48));
      if (m) {
        let j = i + m[0].length, q = ''; for (; j < src.length; j++) { const d = src[j]; if (q) { if (d === q) q = ''; } else if (d === '"' || d === "'") q = d; else if (d === '>') break; }
        flush(); if (j >= src.length) { out.push({ k: 'raw', s: src.slice(i) }); break; } /* a tag that is finished somewhere else */
        const s = src.slice(i, j + 1), name = m[2].toLowerCase(), close = !!m[1]; out.push({ k: 'tag', s, name, close, self: !close && (s[s.length - 2] === '/' || EMPTY.has(name)) }); i = j + 1;
        if (!close && SHUT.has(name)) { const e = src.toLowerCase().indexOf('</' + name, i), end = e < 0 ? src.length : e; if (end > i) out.push({ k: 'raw', s: src.slice(i, end) }); i = end; } /* what stands in these is not text for reading */
        continue;
      }
    }
    if (c === '\uE000') { const e = src.indexOf('\uE001', i); flush(); out.push({ k: 'hole', s: src.slice(i, e + 1) }); text.add(+src.slice(i + 1, e)); i = e + 1; continue; }
    run += c; i++;
  }
  flush(); return out;
}
function html(src, ctx, text, by, cat) {
  const T = tokens(src, text), wordy = n => n.k === 'text' ? hasWord(T[n.a].s) : n.k === 'el' && n.kids.some(wordy), holey = n => { for (let i = n.a; i <= n.b; i++) if (T[i].k === 'hole') return true; return false; };
  const blank = n => n.k === 'text' ? !T[n.a].s.trim() : !wordy(n) && !holey(n), slice = (a, b) => { let s = ''; for (let i = a; i <= b; i++) s += T[i].s; return s; };
  /* words inside a tag: placeholder, aria-label, title, alt */
  for (const t of T) if (t.k === 'tag' && !t.close) t.s = t.s.replace(ATTR, (m, pre, dq, sq) => { const v = dq !== undefined ? dq : sq, q = dq !== undefined ? '"' : "'", o = flat(v, ctx, text, by, cat); return o === v ? m : pre + q + (q === '"' ? o.replace(/"/g, '&quot;') : o.replace(/'/g, '&#39;')) + q; });
  /* a drawing with no words in it counts as one thing */
  for (let i = 0; i < T.length; i++) if (T[i].k === 'tag' && T[i].name === 'svg' && !T[i].close && !T[i].self) { let d = 1, j = i + 1, w = false; for (; j < T.length && d; j++) { const t = T[j]; if (t.k === 'tag' && t.name === 'svg') d += t.close ? -1 : t.self ? 0 : 1; else if (t.k === 'text' && hasWord(t.s)) w = true; } if (!d && !w) { T.splice(i, j - i, { k: 'thing', s: slice(i, j - 1) }); } }
  const said = mid => {
    const ph = [], tags = [], ser = n => { if (n.k === 'text') return T[n.a].s.replace(/\s+/g, ' '); if (n.k === 'el' && wordy(n)) { const j = tags.push([T[n.a].s, T[n.b].s]) - 1; return '<' + j + '>' + n.kids.map(ser).join('') + '</' + j + '>'; } return '{' + (ph.push(slice(n.a, n.b)) - 1) + '}'; };
    const raw = mid.map(ser).join(''), key = raw.trim(), a = mid[0].a, b = mid[mid.length - 1].b; for (let i = a; i <= b; i++) T[i].said = true;
    const t = look(key, ctx); if (t == null) return; const out = fill(form(t, ph, by, cat), ph, tags, true); if (out == null) return oops(key, t);
    const first = mid[0].k === 'text' ? /^\s*/.exec(T[a].s)[0] : '', last = mid[mid.length - 1].k === 'text' ? /\s*$/.exec(T[b].s)[0] : '';
    T[a].s = first + out + last; for (let i = a + 1; i <= b; i++) T[i].s = '';
  };
  const carve = list => {
    let a = 0, b = list.length; while (a < b && blank(list[a])) a++; while (b > a && blank(list[b - 1])) b--; const mid = list.slice(a, b); if (!mid.some(wordy)) return;
    if (!mid.some(n => n.k === 'text' && hasWord(T[n.a].s))) { for (const n of mid) if (n.k === 'el' && wordy(n)) carve(n.kids); return; } /* every word is inside its own tag: each is its own sentence */
    said(mid);
  };
  const tree = (from, to, pair) => { const out = []; for (let i = from; i < to; i++) { const t = T[i]; if (t.k === 'tag' && !t.close && !t.self) { const j = pair.get(i); out.push({ k: 'el', a: i, b: j, kids: tree(i + 1, j, pair) }); i = j; } else out.push({ k: t.k === 'text' ? 'text' : 'ph', a: i, b: i }); } return out; };
  /* a stretch of text between two blocks. A tag that opens here and closes elsewhere cuts it in two */
  const stretch = (from, to) => {
    if (to <= from) return; const pair = new Map(), open = [], cuts = [];
    for (let i = from; i < to; i++) { const t = T[i]; if (t.k !== 'tag' || t.self) continue; if (!t.close) open.push(i); else if (open.length && T[open[open.length - 1]].name === t.name) pair.set(open.pop(), i); else cuts.push(i); }
    cuts.push(...open); if (!cuts.length) return carve(tree(from, to, pair));
    cuts.sort((x, y) => x - y); let at = from; for (const c of cuts) { stretch(at, c); at = c + 1; } stretch(at, to);
  };
  let from = 0;
  for (let i = 0; i <= T.length; i++) {
    const t = T[i], wall = !t || t.k === 'raw' || (t.k === 'tag' && (t.name === 'br' || t.name === 'hr' || !(INLINE.has(t.name) || THING.has(t.name))));
    if (t && t.k === 'tag' && THING.has(t.name)) t.k = 'thing';
    if (wall) { stretch(from, i); from = i + 1; }
  }
  if (meta.sep) for (const t of T) if (t.k === 'text' && !t.said) t.s = comma(t.s); /* what stands between two values, with no word near it */
  return T.map(t => t.s).join('');
}
function compile(src, ctx, cat) {
  const text = new Set(), by = new Set(), out = HTMLISH.test(src) ? html(src, ctx, text, by, cat) : flat(src, ctx, text, by, cat), parts = []; let last = 0, m; HOLE.lastIndex = 0;
  while ((m = HOLE.exec(out))) { parts.push(out.slice(last, m.index), +m[1]); last = m.index + m[0].length; } parts.push(out.slice(last)); return { parts, text, by: [...by] };
}
const joined = s => { let o = s[0]; for (let i = 1; i < s.length; i++) o += '\uE000' + (i - 1) + '\uE001' + s[i]; return o; };

/* ---------- Numbers ---------- */
const NUMERIC = /^[+\-\u2212]?\d+(?:\.\d+)?(?:\s?%)?$/, COUNTED = /^[\d\s.,:;%+\-\u2212\u00d7\/()]*$/;
const local = s => s.replace(/[\d.]/g, c => c === '.' ? DEC : DIG ? DIG[c] : c);
/* a value that stands in running text: numbers get the language's digits, and a word that is kept in English inside is shown in the language */
function hole(x) {
  if (typeof x === 'number') return NF.format(x + 0); if (typeof x !== 'string') return String(x);
  const l = labels.get(x); if (l !== undefined) return l; if ((!DIG && DEC === '.') || (WHOLE && WHOLE.test(x))) return x;
  return NUMERIC.test(x) ? local(x) : DIG && COUNTED.test(x) ? Lang.digits(x) : x; /* 1.5 and 50% are numbers. 12:30 and 3/5 only change their digits. Anything with a letter in it is left alone */
}
const comma = s => meta.sep ? s.replace(/, /g, meta.sep) : s;
const FOREIGN = /[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\uff10-\uff19]/g, ascii = s => String(s).replace(FOREIGN, c => { const n = c.charCodeAt(0); return String(n - (n < 0x66a ? 0x660 : n < 0x6fa ? 0x6f0 : n < 0x970 ? 0x966 : 0xff10)); }).replace(/[\u066b\uff0e]/g, '.').replace(/[\u066c\u060c]/g, ',');

/* the number a value stands for, however it is written: 12, '12', '1,234', '۱٬۲۳۴', '1.234' in German. NaN if it is none */
const PLAIN = /^[+-]?\d+(\.\d+)?$/;
const count = x => {
  if (typeof x === 'number') return x; if (typeof x !== 'string') return NaN; let t = ascii(x).replace(/[\s'\u2019]/g, '').replace(/\u2212/g, '-');
  if (PLAIN.test(t) && !(WHOLE && WHOLE.test(t))) return +t; /* written the English way, as hole() reads it too */
  t = t.replace(DEC === ',' ? /\./g : /,/g, '').replace(',', '.'); return PLAIN.test(t) ? +t : NaN;
};
/* which of the language's ways of counting a value takes: its place in CAT, or -1 */
const catOf = x => { const n = count(x); return n === n ? CAT.indexOf(PR.select(n)) : -1; };

/* ---------- Tx ---------- */
const plain = (s, v) => { let o = s[0]; for (let i = 0; i < v.length; i++) o += String(v[i]) + s[i + 1]; return o; };
const run = (p, v) => { const a = p.parts; let o = a[0]; for (let i = 1; i < a.length; i += 2) o += (p.text.has(a[i]) ? hole(v[a[i]]) : String(v[a[i]])) + a[i + 1]; return o; };
function word(s, ctx) { const k = ctx ? ctx + '\u0000' + s : s; let t = words.get(k); if (t === undefined) { t = compile(s, ctx).parts.join(''); if (words.size < 8000) words.set(k, t); } return t; }
function tagged(s, v, ctx) {
  if (typeof s === 'string') return dict ? word(s, ctx) : s;
  if (!s || !s.raw) return s;
  if (!dict) return plain(s, v);
  let cache = plans; if (ctx) { cache = ctxPlans.get(ctx); if (!cache) ctxPlans.set(ctx, cache = new WeakMap()); }
  const cat = i => catOf(v[i]); let p = cache.get(s);
  if (!p) { p = compile(joined(s), ctx, cat); if (p.by.length) p = { by: p.by, ways: new Map([[p.by.map(cat).join(), p]]) }; cache.set(s, p); }
  /* a sentence with a count in it has one plan for each way its counts fall */
  if (p.ways) { const k = p.by.map(cat).join(); let q = p.ways.get(k); if (!q) p.ways.set(k, q = compile(joined(s), ctx, cat)); p = q; }
  return run(p, v);
}
function Tx(s, ...v) { return tagged(s, v, ''); }
/* the same word with two meanings: Tx.c('a set of lifts')`Set` and Tx.c('put in place')`Set` are looked up apart */
Tx.c = ctx => (s, ...v) => tagged(s, v, ctx);
/* counting: Tx.n(3, '{n} day', '{n} days'). More values go in as {0}, {1} */
Tx.n = (n, one, other, ...v) => {
  let f = n === 1 ? one : other; const x = dict ? count(n) : NaN;
  if (dict) { if (fake) f = pseudo(f); else { const t = look(one + '|' + other); if (t != null) { const forms = String(t).split('|'), c = x === x ? CAT.indexOf(PR.select(x)) : -1; f = forms[c < 0 ? forms.length - 1 : Math.min(c, forms.length - 1)]; } } }
  return f.replace(/\{(n|\d+)\}/g, (m, k) => k === 'n' ? (x === x ? NF.format(x + 0) : String(n)) : dict ? hole(v[+k]) : String(v[+k]));
};

/* ---------- Tables ----------
   '*.name *.blurb' means: in every row, the fields name and blurb. '*' alone: every entry. 'x.*.2': the third
   entry of every row of x. A meaning can be added: '*.verb@verb'. */
function each(o, path, i, f) {
  if (o == null || typeof o !== 'object') return; const k = path[i], last = i === path.length - 1;
  for (const key of k === '*' ? Object.keys(o) : [k]) { const v = o[key]; if (!last) each(v, path, i + 1, f); else if (typeof v === 'string') f(o, key, v); else if (Array.isArray(v)) v.forEach((x, j) => typeof x === 'string' && f(v, j, x)); }
}
const Lang = {
  ALL, SAME, missing, broken, packs: {},
  /* for the tools. recorded: set it to a list, and every table that is handed over is noted there. spy: called with every sentence that is looked up */
  recorded: null, spy: null,
  get code() { return code; }, get loc() { return meta.loc; }, get rtl() { return !!meta.rtl; }, get dir() { return meta.rtl ? 'rtl' : 'ltr'; },
  /* the languages a player may choose */
  offer: () => Object.keys(ALL).filter(c => ALL[c].live),
  /* names and lines that are only ever shown: they are put into the language where they stand */
  table(o, spec) {
    if (Lang.recorded) Lang.recorded.push({ o, spec, kind: 'table' }); if (!dict || !o) return o;
    for (const p of (spec || '*').split(/\s+/)) { const [path, ctx] = p.split('@'); each(o, path.split('.'), 0, (h, k, v) => { if (!v) return; const t = look(v, ctx); if (t != null) { h[k] = t; back.set(t, v); } }); } return o;
  },
  /* words that are also kept in a saved village: they stay English inside and are shown in the language */
  labels(o, spec) {
    if (Lang.recorded) Lang.recorded.push({ o, spec, kind: 'labels' }); if (!dict || !o) return o;
    for (const p of (spec || '*').split(/\s+/)) { const [path, ctx] = p.split('@'); each(o, path.split('.'), 0, (h, k, v) => { if (!v) return; const t = look(v, ctx); if (t != null) { labels.set(v, t); back.set(t, v); const e = esc(v); if (e !== v) labels.set(e, esc(t)); } }); } return o;
  },
  /* the English word behind a shown one, for what is kept in the village */
  en: t => back.has(t) ? back.get(t) : t,
  /* a number, written the way the language writes it. Lang.num(1234.5) is 1,234.5 in English */
  num(x, o) { const k = o ? JSON.stringify(o) : ''; let f = formats.get(k); if (!f) formats.set(k, f = new Intl.NumberFormat(meta.loc, o)); return f.format(x); },
  /* digits in a finished piece of text, such as 12:30 */
  digits: s => DIG ? String(s).replace(/\d/g, c => DIG[c]) : String(s),
  date: (d, o) => new Date(d).toLocaleDateString(meta.loc, o),
  time: (d, o) => new Date(d).toLocaleTimeString(meta.loc, o),
  /* what somebody typed as a number, whatever digits their keyboard has. NaN if it is not a number */
  read: s => { const t = ascii(s).trim().replace(/\s/g, ''); return /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(t) ? parseFloat(t.replace(',', '.')) : NaN; },
  /* a list in a sentence. Lang.join(['a', 'b', 'c'], 'and') is "a and b and c" in English, as before */
  join(a, and) { a = a.filter(x => x !== '' && x != null); if (!dict) return a.join(and ? ' ' + and + ' ' : ', '); if (and && Intl.ListFormat) return new Intl.ListFormat(meta.loc, { type: and === 'or' ? 'disjunction' : 'conjunction' }).format(a.map(String)); return a.join(meta.comma || ', '); },
  /* the 31st: English hangs letters on the number. Another language gets the number, and says the rest in its sentence */
  nth: n => { if (dict) return NF.format(n + 0); const a = n % 100, b = n % 10; return n + (a > 10 && a < 14 ? 'th' : b === 1 ? 'st' : b === 2 ? 'nd' : b === 3 ? 'rd' : 'th'); },
  /* a name inside a sentence: small letters, where the language writes it so. A name that stays English inside the village is put into the language first */
  low: s => { const t = labels.has(s) ? labels.get(s) : String(s); return meta.keepCase ? t : t.toLocaleLowerCase(meta.loc.split('-u-')[0]); },
  /* for the tools, and for trying a language out: Lang.use('fa', {...}) */
  use(c, d) {
    code = c; meta = ALL[c] || FAKE[c] || ALL.en; fake = !!FAKE[c]; dict = fake ? new Map() : c === 'en' || !d ? null : d instanceof Map ? d : new Map(Object.entries(d));
    plans = new WeakMap(); ctxPlans = new Map(); words = new Map(); labels.clear(); back.clear(); missing.clear(); broken.clear();
    NF = new Intl.NumberFormat(meta.loc, { useGrouping: false, maximumFractionDigits: 20 }); PR = new Intl.PluralRules(meta.loc.split('-u-')[0]); CAT = meta.cats.split(' '); formats.clear();
    const parts = NF.formatToParts(1.5), d1 = parts.find(p => p.type === 'integer').value; DEC = (parts.find(p => p.type === 'decimal') || { value: '.' }).value; DIG = d1 === '1' ? null : Array.from({ length: 10 }, (x, i) => NF.format(i));
    /* where a thousand is written 1.000, text of that shape is a whole number the language has already written, and is left as it is */
    WHOLE = new Intl.NumberFormat(meta.loc).formatToParts(1234567).some(p => p.type === 'group' && p.value === '.') ? /^[+\-\u2212]?\d{1,3}(?:\.\d{3})+$/ : null;
    return Lang;
  },
  /* used by the files in lang/ */
  pack(c, d) { Lang.packs[c] = d; if (c !== want) return; Lang.use(c, d); page(); },
  /* the pieces, for the tools */
  _: { compile, joined, hasWord, tokens, each }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
ALL.fa.comma = ALL.ar.comma = ALL.fa.sep = ALL.ar.sep = '\u060c '; ALL.zh.comma = '\u3001'; ALL.zh.sep = '\uff0c'; ALL.de.keepCase = ALL.fa.keepCase = ALL.ar.keepCase = ALL.hi.keepCase = ALL.zh.keepCase = 1;
Lang.use('en');

/* ---------- In the browser ---------- */
let want = 'en', chosen = false, paged = false;
/* the words that are already on the page when the game starts (index.html) */
function page() {
  if (!doc || !doc.body) return; paged = true; const h = doc.documentElement; h.lang = code === 'en' ? 'en-GB' : fake ? 'en' : meta.tag || code; h.dir = Lang.dir; h.classList.add('l-' + code); if (!dict) return;
  const w = doc.createTreeWalker(doc.body, 4), list = []; while (w.nextNode()) list.push(w.currentNode);
  for (const n of list) { const p = n.parentElement; if (!p || p.closest('svg,script,style,textarea')) continue; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.nodeValue); if (!m[2] || !hasWord(m[2])) continue; const t = look(m[2].replace(/\s+/g, ' ')); if (t != null) n.nodeValue = m[1] + t + m[3]; }
  for (const e of doc.body.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = e.getAttribute(a); if (v && hasWord(v)) { const t = look(v.trim()); if (t != null) e.setAttribute(a, t); } }
}
if (doc) {
  let c = null; try { c = new URLSearchParams(root.location.search).get('lang'); } catch (e) { }
  if (!(c && (ALL[c] || FAKE[c]))) { c = store && store.getItem(KEY); chosen = !!(c && ALL[c]); if (!chosen) { c = 'en'; for (const l of root.navigator.languages || [root.navigator.language || 'en']) { const k = String(l).toLowerCase().split('-')[0]; if (ALL[k] && ALL[k].live) { c = k; break; } } } } else chosen = !!(store && store.getItem(KEY));
  want = c;
  if (FAKE[c]) Lang.use(c); if (FAKE[c] || c === 'en') page();
  /* the file of the language is read before the next script starts. That only works while the page is still being read, which is how index.html loads this file */
  else if (c !== 'en') { const s = doc.currentScript; if (doc.readyState === 'loading' && s && !s.async && !s.defer) doc.write('<script src="lang/' + c + '.js"><\/script>'); }
  /* some keyboards write other digits than 0 to 9, and a number box takes only those: what is typed is put right on the way in */
  doc.addEventListener('beforeinput', e => { const t = e.target, d = e.data; if (!d || !t || t.tagName !== 'INPUT' || !(t.type === 'number' || t.inputMode === 'decimal' || t.inputMode === 'numeric')) return; const a = ascii(d); if (a === d) return; e.preventDefault(); try { doc.execCommand('insertText', false, a); } catch (x) { } }, true);
}
/* choosing: the choice is kept on this device, and the game starts again in that language */
Lang.set = c => { if (!ALL[c] && !FAKE[c]) return; try { store && store.setItem(KEY, c); } catch (e) { } const l = root.location, q = new URLSearchParams(l.search); if (!q.has('lang')) return l.reload(); q.delete('lang'); const s = q.toString(); l.replace(l.pathname + (s ? '?' + s : '') + l.hash); };
/* the very first start: which language? Nothing else happens until there is an answer. Later starts go straight on */
Lang.ask = () => new Promise(done => {
  if (!paged) page(); /* the file of the language did not come: English it is */
  const l = Lang.offer(); if (!doc || chosen || l.length < 2) return done();
  const box = doc.createElement('div'); box.id = 'langAsk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const h = doc.createElement('h1'); h.textContent = 'Deedholm'; const p = doc.createElement('p'); p.textContent = Tx('Choose your language'); const g = doc.createElement('div'); g.className = 'langs'; box.append(h, p, g);
  for (const c of [code, ...l.filter(x => x !== code)]) { if (!ALL[c]) continue; const b = doc.createElement('button'); b.type = 'button'; b.lang = c; b.dir = ALL[c].rtl ? 'rtl' : 'ltr'; b.textContent = ALL[c].name; if (c === code) b.className = 'on'; b.onclick = () => { if (c === code) { try { store && store.setItem(KEY, c); } catch (e) { } chosen = true; box.remove(); done(); } else Lang.set(c); }; g.append(b); }
  doc.body.append(box); const f = g.querySelector('.on'); f && f.focus({ preventScroll: true });
});

root.Lang = Lang; root.Tx = Tx;
})(typeof window !== 'undefined' ? window : globalThis);
