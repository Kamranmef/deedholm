/* node tools/lang/packs.js [language] [--missing] : is every language file complete, and does every translation fit its sentence?
   With --missing it lists the sentences that still have no translation.

   A language file (lang/fa.js) says for every sentence of the game what it is in that language:
     'Build': 'بساز'                          one translation
     '{n} day|{n} days': '{n} jour|{n} jours'  a count: a form for each way the language counts (cats in js/lang.js)
     'You have {0} logs': [0, '…', '…']       a sentence with a number in it: which value counts, then the forms
   Values ({0}) and tags (<0>…</0>) may stand in another order, and have to be there.

   A language that players can choose (live in js/lang.js) has to be complete. One that is being written may have gaps, and
   nothing else may be wrong with it. What looks wrong and is right (Menu is Menu in French) stands in exceptions.json. */
'use strict';
const fs = require('fs'), path = require('path'), acorn = require('acorn'), { collect, real } = require('./keys.js');
const { Lang } = global, ROOT = path.join(__dirname, '../..');

/* the letters a language is written in, the letters of a neighbour that look right and are wrong, and the languages whose nouns do not change after a number */
const LETTERS = { fa: /\p{Script=Arabic}/gu, ar: /\p{Script=Arabic}/gu, ru: /\p{Script=Cyrillic}/gu, hi: /\p{Script=Devanagari}/gu, zh: /\p{Script=Han}/gu }, LATIN = /\p{Script=Latin}/gu;
const ODD = { fa: /[\u0643\u0649\u064a\u0629\u0660-\u0669]/u, ar: /[\u067e\u0686\u0698\u06a9\u06af\u06cc\u06f0-\u06f9]/u }, STILL = new Set(['fa', 'tr', 'zh']);

const HOLE = /\{(\d+|n)\}/g, TAG = /<\/?\d+>/g, bare = t => t.replace(HOLE, ' ').replace(TAG, ''), count = (t, re) => (t.match(re) || []).length;
const DIGITS = /[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\uff10-\uff19]/g, ascii = t => t.replace(DIGITS, c => { const n = c.charCodeAt(0); return String(n - (n < 0x66a ? 0x660 : n < 0x6fa ? 0x6f0 : n < 0x970 ? 0x966 : 0xff10)); }).replace(/\u066b/g, '.').replace(/\u066c/g, ',');
const numbers = t => (ascii(bare(t)).match(/\d+(?:[.,:]\d+|[ \u00a0\u202f]\d{3}(?!\d))*/g) || []).map(x => x.replace(/\D/g, '')).sort();
/* how a sentence ends, whatever the language calls it. Quotes, brackets and tags after it do not count */
const END = { '.': '.', '\u3002': '.', '\u0964': '.', '!': '!', '\uff01': '!', '?': '?', '\u061f': '?', '\uff1f': '?', '\u2026': '\u2026', ':': ':', '\uff1a': ':', ',': ',', '\u060c': ',', '\uff0c': ',', ';': ';', '\u061b': ';', '\uff1b': ';' }, STOP = '.!?\u2026';
const end = t => { const s = t.replace(TAG, '').replace(/[\s)\]"'\u00bb\u201c\u201d\u2019\u300d\u300f\uff09]+$/u, ''); return END[s[s.length - 1]] || ''; };

/* the numbers a way of counting stands for: one is 1 in German, 0 and 1 in French, and 1, 21, 31 … in Russian */
const stands = (code, cat) => { const R = new Intl.PluralRules(Lang.ALL[code].loc.split('-u-')[0]), l = []; for (let i = 0; i <= 200; i++) if (R.select(i) === cat) l.push(i); return l; };

/* keys: what tools/lang/keys.js found. text: the language file. Gives what is wrong, and the sentences without a translation */
function check({ keys, code, text, except }) {
  const wrong = [], have = new Map(), cats = Lang.ALL[code].cats.split(' '), may = (rule, key) => ['*', code].some(c => ((except[rule] || {})[c] || []).includes(key));
  const only = `${code}: lang/${code}.js has to be Lang.pack('${code}', { … }) and nothing else`;
  let ast; try { ast = acorn.parse(text, { ecmaVersion: 2022 }); } catch (e) { wrong.push(`${code}: lang/${code}.js cannot be read: ${e.message}`); return { wrong, missing: [], have }; }
  const c = ast.body.length === 1 && ast.body[0].type === 'ExpressionStatement' && ast.body[0].expression, src = n => n && text.slice(n.start, n.end);
  if (!c || c.type !== 'CallExpression' || src(c.callee) !== 'Lang.pack' || c.arguments.length !== 2 || c.arguments[0].value !== code || c.arguments[1].type !== 'ObjectExpression') { wrong.push(only); return { wrong, missing: [], have }; }

  for (const p of c.arguments[1].properties) {
    const key = p.type === 'Property' && !p.computed ? p.key.type === 'Identifier' ? p.key.name : p.key.value : undefined, say = t => wrong.push(`${code} ${JSON.stringify(key)}: ${t}`);
    if (typeof key !== 'string') { wrong.push(only); continue; } if (have.has(key)) { say('stands in the file twice'); continue; }
    const v = p.value, str = n => n.type === 'Literal' && typeof n.value === 'string', list = v.type === 'ArrayExpression' && v.elements, which = list && list[0] && list[0].value;
    if (!str(v) && !(list && Number.isInteger(which) && list.length > 1 && list.slice(1).every(str))) { have.set(key, null); say('has to be a piece of text, or [which value counts, a form for each way of counting]'); continue; }
    have.set(key, list ? [which, ...list.slice(1).map(x => x.value)] : v.value); const k = keys.get(key); if (!k) { say('the game has no such sentence'); continue; }
    one(key, k.kind, have.get(key), say, t => may(t, key));
  }
  return { wrong, missing: [...keys.keys()].filter(k => !have.has(k)), have };

  function one(key, kind, t, say, ok) {
    const [said, ctx] = key.split('||'), counts = kind === 'count', english = counts ? said.slice(said.indexOf('|') + 1) : said, forms = counts ? t.split('|') : Array.isArray(t) ? t.slice(1) : [t], by = counts ? 'n' : Array.isArray(t) ? String(t[0]) : '';
    for (const f of forms) { if (!f.trim()) return say('is empty'); if (f !== f.trim()) return say('starts or ends with a space'); if (/ {2}/.test(f)) return say('has two spaces in a row'); }
    const holes = [...new Set([...english.matchAll(HOLE)].map(m => m[1]))]; if (by && !holes.includes(by)) return say(`counts by {${by}}, which the sentence does not have`);
    if (by && forms.length !== cats.length && !(forms.length === 1 && STILL.has(code))) return say(`has ${forms.length} form${forms.length === 1 ? '' : 's'}, and this language counts in ${cats.length} way${cats.length === 1 ? '' : 's'} (${cats.join(', ')})`);
    /* the engine itself is asked whether it can put the values and tags back */
    let fits = forms.every(f => [...f.matchAll(HOLE)].every(m => holes.includes(m[1])));
    if (fits && !counts) { const s = said.replace(/\{(\d+)\}/g, '\uE000$1\uE001').replace(/<(\/?)\d+>/g, '<$1b>'), warn = console.warn; console.warn = () => { }; Lang.use(code, new Map([[key, t]])); forms.forEach((f, i) => Lang._.compile(kind === 'html' ? `<p>${s}</p>` : s, ctx, () => i)); fits = !Lang.broken.size; console.warn = warn; Lang.use('en'); }
    if (!fits) return say('does not fit its sentence');

    forms.forEach((f, i) => {
      const gone = holes.filter(h => !f.includes(`{${h}}`)), l = by && forms.length > 1 ? stands(code, cats[i]) : [], other = gone.filter(h => h !== by);
      if (other.length) say(`leaves out ${other.map(h => `{${h}}`).join(', ')}`);
      else if (gone.length && l.length !== 1) say(`leaves the number out${forms.length > 1 ? ` of the form "${cats[i]}"${l.length ? `, which stands for ${l.slice(0, 3).join(', ')}${l.length > 3 ? ' and more' : ''}` : ''}` : ''}`);
      const sign = [...f.replace(TAG, '').matchAll(/[<>&]/g)].map(m => m[0]).find(x => !said.replace(TAG, '').includes(x)); if (sign) say(`brings a sign of its own: ${sign}`);
      if (said.includes('Deedholm') && !f.includes('Deedholm')) say('loses the name Deedholm');

      if (ok('same')) return; const words = bare(f).replace(/Deedholm/g, '').replace(/&[a-zA-Z#\d]+;/g, ''), mine = count(words, LETTERS[code] || LATIN), letters = count(words, /\p{L}/gu);
      if (f === english || f === said) return say('is still English');
      if (letters && mine < letters / 2) return say('is not written in the letters of this language');
      const odd = ODD[code] && ODD[code].exec(f); if (odd) say(`has a letter that this language writes differently: ${odd[0]}`);
      const mix = code === 'ru' && /\p{L}*(?:\p{Script=Latin}\p{Script=Cyrillic}|\p{Script=Cyrillic}\p{Script=Latin})\p{L}*/u.exec(words); if (mix) say(`mixes two alphabets in one word: ${mix[0]}`);

      const a = numbers(english), b = numbers(f), same = a.join() === b.join() || (by && b.filter(x => !['1', '2'].includes(x)).join() === a.filter(x => !['1', '2'].includes(x)).join());
      if (!same && !ok('numbers')) say(`has the numbers ${b.join(', ') || 'none'}, and the sentence has ${a.join(', ') || 'none'}`);
      const e = end(english), g = end(f); if (e !== g && !(STOP.includes(e) && e && STOP.includes(g) && g) && !ok('ends')) say(`ends differently: the sentence ${e ? 'ends with ' + e : 'has nothing at its end, and this has ' + g}`);
    });
  }
}

/* every language: { keys, files: { fa: its text }, langs: what js/lang.js knows, except } */
function all({ keys, files, langs, except }) {
  const wrong = [], lines = []; if (!keys.size) wrong.push('the game has no sentences, so nothing was checked');
  for (const rule in except) for (const c in except[rule]) for (const k of except[rule][c]) if (!keys.has(k)) wrong.push(`the list of exceptions has ${JSON.stringify(k)}, and the game has no such sentence`);
  for (const code in files) if (!langs[code] || code === 'en') wrong.push(`${code}: lang/${code}.js is there, and js/lang.js does not know the language`);
  for (const code in langs) {
    if (code === 'en') continue; if (files[code] === undefined) { if (langs[code].live) wrong.push(`${code}: players can choose it, and lang/${code}.js is not there`); continue; }
    const r = check({ keys, code, text: files[code], except }); wrong.push(...r.wrong); if (langs[code].live) for (const k of r.missing) wrong.push(`${code} ${JSON.stringify(k)}: has no translation (${keys.get(k).at[0]})`);
    lines.push(`${code}: ${keys.size - r.missing.length} of ${keys.size} sentences${langs[code].live ? '' : ', players cannot choose it yet'}`);
  }
  return { wrong, lines };
}

const load = () => { const dir = path.join(ROOT, 'lang'), files = {}; if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) files[f.replace(/\.js$/, '')] = fs.readFileSync(path.join(dir, f), 'utf8'); const r = collect(real()); return { ...r, files, langs: Lang.ALL, except: JSON.parse(fs.readFileSync(path.join(__dirname, 'exceptions.json'), 'utf8')) }; };
module.exports = { check, all, load };
if (require.main === module) {
  const o = load(), code = process.argv.slice(2).find(a => !a.startsWith('--')); if (code) { o.files = { [code]: o.files[code] || `Lang.pack('${code}', {});` }; o.langs = { [code]: { ...Lang.ALL[code] } }; }
  if (process.argv.includes('--missing')) for (const c in o.files) for (const k of check({ ...o, code: c, text: o.files[c] }).missing) console.log(`${c} ${JSON.stringify(k)}   ${o.keys.get(k).at[0]}`);
  const r = all(o); for (const w of [...o.wrong, ...r.wrong]) console.log('WRONG  ' + w); for (const l of r.lines) console.log(l); const n = o.wrong.length + r.wrong.length; console.log(`${o.keys.size} sentences, ${r.lines.length} language files, ${n} wrong.`); process.exit(n ? 1 : 0);
}
