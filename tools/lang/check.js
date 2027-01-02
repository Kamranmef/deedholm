/* node tools/lang/check.js : is all of the game's text on its way into the other languages?

   The tables come first, because a table that is forgotten stays English without anybody noticing:
   - Every name and line in js/content.js and js/data.js is handed to the language (Lang.table: only shown,
     Lang.labels: also kept in a saved village), or stands in CODE below as a word for the code alone.
   - Every part of what is handed over finds something. A part that finds nothing is a slip of the pen.
   - Every table that tools/lang/notes.json tells the marking tool to leave alone ("tables") is handed over in the
     file where it stands.
   It fails when something is wrong, and also when it found nothing to check. */
'use strict';
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.join(__dirname, '../..'), js = f => path.join(ROOT, 'js', f);

/* words in the tables that only the code reads: short names of things, which currency, which study comes first.
   KINDS.*.verb is shown nowhere */
const CODE = {
  DATA: 'KIND CURS GOOD BT TT KINDS.*.cur KINDS.*.verb CUR.*.kind B.*.tech B.*.place B.*.likes B.*.out T.*.r T.*.fx.cur T.*.fx.good T.*.fx.un T.*.fx.animal',
  CONTENT: 'keepsakes.*.id keepsakes.*.rarity keepsakes.*.set visitors.*.id visitors.*.a.fx.boost visitors.*.a.fx.good visitors.*.b.fx.good',
  EXTRA: ''
};

function check(game) {
  const wrong = [], say = t => wrong.push(t); let counted = 0;
  /* the tables that Node can load: what is handed over is written down while the files are read */
  const box = game.load(), Lang = box.Lang, each = Lang._.each, seen = new Map(), put = (h, k, how) => { if (!seen.has(h)) seen.set(h, new Map()); const m = seen.get(h), was = m.get(String(k)); if (was && was !== how) say(`${how}: also handed over as ${was}`); m.set(String(k), how); };
  for (const r of box.recorded) for (const p of (r.spec || '*').split(/\s+/).filter(Boolean)) { let n = 0; each(r.o, p.split('@')[0].split('.'), 0, (h, k) => { n++; put(h, k, r.kind); }); if (!n) say(`Lang.${r.kind}(…, '${r.spec || '*'}'): the part ${p} finds nothing`); }
  for (const name in game.code) for (const p of game.code[name].split(/\s+/).filter(Boolean)) { let n = 0; each(box[name], p.split('.'), 0, (h, k) => { n++; put(h, k, 'code'); }); if (!n) say(`${name}: the part ${p} of the words for the code finds nothing`); }
  for (const name in game.code) (function go(o, where) {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) { const v = o[k], at = where + '.' + k; if (typeof v === 'string') { counted++; if (!(seen.get(o) || new Map()).has(k)) say(`${at} (${JSON.stringify(v.length > 40 ? v.slice(0, 40) + '…' : v)}) is handed to nobody: give it to Lang.table or Lang.labels where its table ends, or list it in tools/lang/check.js as a word for the code`); } else go(v, at); }
  })(box[name], name);
  /* the tables the marking tool leaves alone: each is handed over in its own file */
  let tables = 0;
  for (const f in game.tables) {
    const handed = new Set(); let any = false;
    walk.simple(acorn.parse(game.read(f), { ecmaVersion: 2022 }), { CallExpression(n) { const c = n.callee; if (c.type !== 'MemberExpression' || c.computed || !['table', 'labels'].includes(c.property.name)) return; const o = c.object, isLang = (o.type === 'Identifier' && o.name === 'Lang') || (o.type === 'MemberExpression' && !o.computed && o.property.name === 'Lang'); if (!isLang) return; any = true; const a = n.arguments[0]; if (a && a.type === 'Identifier') handed.add(a.name); } });
    for (const t of game.tables[f]) { tables++; if (t === '*' ? !any : !handed.has(t)) say(`js/${f}: the marking tool leaves ${t === '*' ? 'every table of this file' : 'the table ' + t} alone, but the file does not hand it to Lang.table or Lang.labels`); }
  }
  if (!counted) say('no names or lines were found in the tables, so nothing was checked');
  if (!tables) say('the notes name no tables, so nothing was checked');
  return { wrong, counted, tables };
}

/* the game as it stands */
const real = () => ({
  code: CODE, tables: JSON.parse(fs.readFileSync(path.join(__dirname, 'notes.json'), 'utf8')).tables, read: f => fs.readFileSync(js(f), 'utf8'),
  load() { for (const f of ['lang.js', 'content.js', 'data.js', 'rules.js']) delete require.cache[require.resolve(js(f))]; for (const k of ['Lang', 'Tx', 'CONTENT', 'EXTRA', 'DATA', 'G']) delete global[k]; global.window = global; require(js('lang.js')); const recorded = global.Lang.recorded = []; for (const f of ['content.js', 'data.js', 'rules.js']) require(js(f)); global.Lang.recorded = null; return { Lang: global.Lang, recorded, DATA: global.DATA, CONTENT: global.CONTENT, EXTRA: global.EXTRA }; }
});

module.exports = { check, real, CODE };
if (require.main === module) {
  const r = check(real()); for (const w of r.wrong) console.log('WRONG  ' + w);
  console.log(`${r.counted} names, lines and words for the code in the tables, ${r.tables} tables the marking tool leaves alone, ${r.wrong.length} wrong.`); process.exit(r.wrong.length ? 1 : 0);
}
