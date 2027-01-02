/* node tools/lang/keys-test.js : does tools/lang/keys.js find every sentence that needs a translation? Checked on small made-up games. */
'use strict';
const { collect } = require('./keys.js');
let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (got === want) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
const game = (src, o = {}) => collect({ files: { 'a.js': src, ...o.files }, page: o.page || '', handed: o.handed || [] });
const found = (src, o) => [...game(src, o).keys.keys()].join(' ~ '), wrong = (src, o) => game(src, o).wrong.join(' ~ ');

/* the code */
is('a plain sentence', found("x = Tx('Build');"), 'Build');
is('a sentence with values', found('x = Tx`Level ${n} of ${max(3)}`;'), 'Level {0} of {1}');
is('a value may hold sentences of its own', found('x = Tx`The ${ok ? Tx(\'small\') : Tx`${n} big`} ship`;'), 'The {0} ship ~ small ~ {0} big');
is('HTML is cut into its sentences, words in tags too', found('x = Tx`<p aria-label="A page">You have <b>${n}</b> logs, and <b>many</b> more</p><button>Open</button>`;'), 'A page ~ You have {0} logs, and <0>many</0> more ~ Open');
is('a word with a meaning', found("x = Tx.c('verb')`Work`;"), 'Work||verb');
is('a count', found("x = Tx.n(n, '{n} day', '{n} days');"), '{n} day|{n} days');
is('the same sentence twice is one sentence, with two places', JSON.stringify(game("x = Tx('Build');\ny = Tx('Build');").keys.get('Build').at), '["a.js:1","a.js:2"]');
is('a sentence says what it is', ["Tx('Build')", "Tx.n(n, '{n} day', '{n} days')", 'Tx`<p title="Hi">Yes</p>`'].map(s => [...game(s).keys.values()].map(k => k.kind).join()).join(' | '), 'text | count | html,html');
is('nothing but values and signs needs no translation', found('x = Tx`<b>${n}</b> / ${m}`;'), '');
is('the name of the game stays as it is', found("x = Tx('Deedholm');"), '');

/* the page itself */
is('the words that stand on the page', found('', { page: '<html><head><title>Deedholm</title></head><body><svg><title>No</title></svg><button aria-label="Close this"><b>Build</b> now</button><script>let x = "Hidden";</script></body></html>' }), 'Close this ~ Build ~ now');

/* tables */
is('a table in the file', found("const T = { a: { name: 'Home', id: 'home' }, b: { name: 'Farm', id: 'farm' } }; Lang.table(T, '*.name');"), 'Home ~ Farm');
is('a table with a meaning', found("const T = ['Saltmarsh']; root.Lang.labels(T, '*@place');"), 'Saltmarsh||place');
is('a table that is made from another one', found("const SAY = { cat: ['x'], dog: ['y'] }; window.Lang.labels(Object.keys(SAY));"), 'cat ~ dog');
is('a table of marked sentences', found("const SAY = { cat: [Tx('Meow')], dog: [Tx('Woof')] }; Lang.labels(Object.keys(SAY));"), 'Meow ~ Woof ~ cat ~ dog');
is('a name knows its place in the table', JSON.stringify(game("const T = { a: { name: 'Home' } };\nLang.table(T, '*.name');").keys.get('Home')), '{"kind":"name","at":["a.js:2 T.a.name"]}');
is('a table that was handed over while the files ran', found('', { handed: [{ file: 'data.js', o: { B: { home: { name: 'Home' } } }, spec: 'B.*.name@house', kind: 'table' }] }), 'Home||house');
is('… knows its place too', JSON.stringify(game('', { handed: [{ file: 'data.js', o: { B: { home: { name: 'Home' } } }, spec: 'B.*.name', kind: 'table' }] }).keys.get('Home').at), '["data.js B.home.name"]');

/* what it cannot read, it says */
is('a sentence that is only known while playing', wrong("x = Tx(name);"), 'a.js:1: Tx(name) is not written out here, so nobody can translate it');
is('… also in a count', wrong("x = Tx.n(n, one, '{n} days');"), "a.js:1: Tx.n(n, one, '{n} days') is not written out here, so nobody can translate it");
is('a table that cannot be read here', wrong("const T = make(); Lang.table(T, '*.name');"), 'a.js:1: Lang.table(T, \'*.name\') cannot be read by this tool: make is not defined');
is('a table that finds nothing', wrong("const T = { a: { name: 'x' } }; Lang.table(T, '*.title');"), "a.js:1: Lang.table(T, '*.title') finds nothing");
is('a good game has nothing wrong', wrong("x = Tx('Build');"), '');

/* the real game */
{ const r = collect(require('./keys.js').real()); is('the real game can be read', r.wrong.join(' ~ '), ''); is('… and has its sentences', r.keys.size > 2500 && ['Build', 'Settings', 'Choose your language', 'Bench press', 'Running', 'Iron||age'].every(k => r.keys.has(k)), true); }

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
