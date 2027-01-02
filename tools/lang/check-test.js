/* node tools/lang/check-test.js : the check of the game's text (tools/lang/check.js) is itself checked here, on small
   made-up games: each thing it must notice is left wrong once, and it has to say so. */
'use strict';
const path = require('path'), { check } = require('./check.js');
global.window = global; if (!global.Lang) require(path.join(__dirname, '../../js/lang.js'));
let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (got === want) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
/* a small game: its tables, what it hands over, the words for the code, and its files */
const game = (o = {}) => {
  const DATA = o.DATA || { B: { home: { name: 'Home', blurb: 'A place to sleep.', tech: 't1' }, farm: { name: 'Farm', blurb: 'Barley.', tech: 't2' } }, KIND: ['work', 'study'], ACTS: ['Push day', 'Leg day'] };
  return {
    code: o.code || { DATA: 'KIND B.*.tech' }, tables: o.tables || { 'data.js': ['*'], 'rules.js': ['EXER'] },
    read: f => (o.files || { 'data.js': "root.Lang.table(root.DATA, 'B.*.name');", 'rules.js': "const EXER = ['Squat']; root.Lang.labels(EXER);" })[f],
    load: () => ({ Lang: global.Lang, DATA, recorded: o.recorded ? o.recorded(DATA) : [{ o: DATA, spec: 'B.*.name B.*.blurb', kind: 'table' }, { o: DATA, spec: 'ACTS', kind: 'labels' }] })
  };
};
/* how many things it found wrong, and whether one of them says this */
const said = (o, part) => { const w = check(game(o)).wrong; return w.length + (w.some(t => t.includes(part)) ? ', and it says so' : ', but it says: ' + (w[0] || 'nothing')); };

is('a game where everything is handed over passes', check(game()).wrong.join(' | '), '');
is('it counts what it looked at', check(game()).counted, 10);
is('a line that is handed to nobody', said({ recorded: D => [{ o: D, spec: 'B.*.name', kind: 'table' }, { o: D, spec: 'ACTS', kind: 'labels' }] }, 'DATA.B.home.blurb'), '2, and it says so');
is('a part that finds nothing, such as a slip of the pen', said({ recorded: D => [{ o: D, spec: 'B.*.name B.*.blurb B.*.blurp', kind: 'table' }, { o: D, spec: 'ACTS', kind: 'labels' }] }, 'blurp'), '1, and it says so');
is('a meaning after the part is not part of the place', check(game({ recorded: D => [{ o: D, spec: 'B.*.name@building B.*.blurb', kind: 'table' }, { o: D, spec: 'ACTS', kind: 'labels' }] })).wrong.length, 0);
is('a word for the code that is not there', said({ code: { DATA: 'KIND B.*.tech B.*.gone' } }, 'gone'), '1, and it says so');
is('a word for the code that nobody listed', said({ code: { DATA: 'KIND' } }, 'DATA.B.home.tech'), '2, and it says so');
is('the same name handed over in two ways', said({ recorded: D => [{ o: D, spec: 'B.*.name B.*.blurb ACTS', kind: 'table' }, { o: D, spec: 'ACTS', kind: 'labels' }] }, 'also'), '2, and it says so');
is('a name that is handed over and also listed for the code', said({ code: { DATA: 'KIND B.*.tech B.*.name' } }, 'also'), '2, and it says so');
is('a table the marking tool leaves alone, which its file does not hand over', said({ files: { 'data.js': "root.Lang.table(root.DATA, 'B.*.name');", 'rules.js': "const EXER = ['Squat'], OTHER = []; root.Lang.labels(OTHER);" } }, 'EXER'), '1, and it says so');
is('a whole file of tables that hands nothing over', said({ files: { 'data.js': 'root.DATA = {};', 'rules.js': "const EXER = ['Squat']; Lang.labels(EXER);" } }, 'data.js'), '1, and it says so');
is('handing over is only handing over when the language does it', said({ files: { 'data.js': "root.Lang.table(root.DATA, 'B.*.name');", 'rules.js': "const EXER = ['Squat']; Other.labels(EXER);" } }, 'EXER'), '1, and it says so');
is('no tables at all is not a pass', said({ DATA: {}, code: { DATA: '' }, recorded: () => [] }, 'nothing was checked'), '1, and it says so');
is('no notes about tables is not a pass', said({ tables: {} }, 'nothing was checked'), '1, and it says so');

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
