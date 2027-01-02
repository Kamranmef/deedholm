/* node tools/lang/packs-test.js : does tools/lang/packs.js notice every slip in a language file? Each slip is made once here, and it has to say so. */
'use strict';
const { check, all } = require('./packs.js');
let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (got === want) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
const keys = o => new Map(Object.entries(o).map(([k, kind]) => [k, { kind, at: ['ui.js:1'] }]));
const GOOD = { 'Build': 'بساز', 'Level {0} of {1}': 'سطح {0} از {1}', '{n} day|{n} days': '{n} روز', 'You have <0>many</0> logs.': '<0>کلی</0> کنده داری.', 'Work||verb': 'کار کن' };
const KEYS = { 'Build': 'text', 'Level {0} of {1}': 'text', '{n} day|{n} days': 'count', 'You have <0>many</0> logs.': 'html', 'Work||verb': 'text' };
const file = (code, o) => `/* words */\nLang.pack('${code}', ${JSON.stringify(o)});\n`;
/* what is said about one language file. Without a file of its own: the good one, with one line changed (undefined takes the line away) */
const say = (change = {}, { code = 'fa', text, ks = {}, except } = {}) => { const o = { ...GOOD, ...change }; for (const k in o) if (o[k] === undefined) delete o[k]; const r = check({ keys: keys({ ...KEYS, ...ks }), code, text: text || file(code, o), except: except || {} }); return [...r.wrong, ...r.missing.map(k => 'missing: ' + k)].join(' ~ '); };
/* one sentence on its own, in any language */
const one = (code, key, value, kind = 'text', except) => { const r = check({ keys: keys({ [key]: kind }), code, text: file(code, { [key]: value }), except: except || {} }); return r.wrong.join(' ~ '); };

is('a good file passes', say(), '');
is('a sentence without a translation', say({ Build: undefined }), 'missing: Build');
is('a translation nobody asks for', say({ Bulid: 'بساز' }), 'fa "Bulid": the game has no such sentence');
is('the same sentence twice', say({}, { text: `Lang.pack('fa', { 'Build': 'بساز', 'Build': 'ساختن', ${JSON.stringify(GOOD).slice(1, -1).replace(/"Build":"[^"]*",/, '')} });` }), 'fa "Build": stands in the file twice');
is('a file for another language', say({}, { text: file('ar', GOOD) }), "fa: lang/fa.js has to be Lang.pack('fa', { … }) and nothing else");
is('a file with something else in it', say({}, { text: file('fa', GOOD) + 'alert(1);' }), "fa: lang/fa.js has to be Lang.pack('fa', { … }) and nothing else");
is('a file that cannot be read', /^fa: lang\/fa\.js cannot be read: /.test(say({}, { text: "Lang.pack('fa', {" })), true);
is('a translation that is no text', say({}, { text: `Lang.pack('fa', { 'Build': 5, ${JSON.stringify(GOOD).slice(1, -1).replace(/"Build":"[^"]*",/, '')} });` }), 'fa "Build": has to be a piece of text, or [which value counts, a form for each way of counting]');

/* each translation by itself */
is('nothing in it', one('fa', 'Build', ''), 'fa "Build": is empty');
is('only spaces in it', one('fa', 'Build', '  '), 'fa "Build": is empty');
is('a space at the end', one('fa', 'Build', 'بساز '), 'fa "Build": starts or ends with a space');
is('two spaces', one('fa', 'Build now', 'حالا  بساز'), 'fa "Build now": has two spaces in a row');
is('a value that is left out', one('fa', 'Level {0} of {1}', 'سطح {0}'), 'fa "Level {0} of {1}": leaves out {1}');
is('a value that does not exist', one('fa', 'Level {0}', 'سطح {0} و {1}'), 'fa "Level {0}": does not fit its sentence');
is('a value may come twice', one('fa', 'Level {0}', 'سطح {0}، بله {0}'), '');
is('a tag that is left out', one('fa', 'You have <0>many</0> logs', 'کلی کنده داری', 'html'), 'fa "You have <0>many</0> logs": does not fit its sentence');
is('a tag that is left open', one('fa', 'You have <0>many</0> logs', '<0>کلی کنده داری', 'html'), 'fa "You have <0>many</0> logs": does not fit its sentence');
is('a tag of its own', one('fa', 'Build now', '<b>بساز</b>', 'html'), 'fa "Build now": brings a sign of its own: <');
is('an & of its own', one('fa', 'Build now', 'بساز & برو'), 'fa "Build now": brings a sign of its own: &');
is('a sign that the sentence has too', one('fa', 'Build &amp; go', 'بساز &amp; برو', 'html'), '');

/* counting */
is('a count with one form, where a noun does not change after a number', one('fa', '{n} day|{n} days', '{n} روز', 'count'), '');
is('a count with one form, where it does', one('fr', '{n} day|{n} days', '{n} jours', 'count'), 'fr "{n} day|{n} days": has 1 form, and this language counts in 2 ways (one, other)');
is('a count with every form', one('ru', '{n} day|{n} days', '{n} день|{n} дня|{n} дней|{n} дня', 'count'), '');
is('a count with a form too few', one('ru', '{n} day|{n} days', '{n} день|{n} дня|{n} дней', 'count'), 'ru "{n} day|{n} days": has 3 forms, and this language counts in 4 ways (one, few, many, other)');
is('a form without its number, where it stands for one number only', one('ar', '{n} day|{n} days', 'لا أيام|يوم واحد|يومان|{n} أيام|{n} يومًا|{n} يوم', 'count'), '');
is('a form without its number, where it stands for several', one('ru', '{n} day|{n} days', 'день|{n} дня|{n} дней|{n} дня', 'count'), 'ru "{n} day|{n} days": leaves the number out of the form "one", which stands for 1, 21, 31 and more');
is('a form with a value that does not exist', one('fr', '{n} day|{n} days', '{n} jour|{1} jours', 'count'), 'fr "{n} day|{n} days": does not fit its sentence');
is('a count with another value', one('fr', '{n} log for {0}|{n} logs for {0}', '{n} bûche pour {0}|{n} bûches pour {0}', 'count'), '');
is('… that is left out of a form', one('fr', '{n} log for {0}|{n} logs for {0}', '{n} bûche|{n} bûches pour {0}', 'count'), 'fr "{n} log for {0}|{n} logs for {0}": leaves out {0}');
is('a sentence with a form for each count', one('ru', 'You have {0} logs', [0, '{0} бревно', '{0} бревна', '{0} брёвен', '{0} бревна']), '');
is('… with a form too few', one('ru', 'You have {0} logs', [0, '{0} бревно', '{0} бревна']), 'ru "You have {0} logs": has 2 forms, and this language counts in 4 ways (one, few, many, other)');
is('… counted by a value that does not exist', one('ru', 'You have {0} logs', [1, '{0} бревно', '{0} бревна', '{0} брёвен', '{0} бревна']), 'ru "You have {0} logs": counts by {1}, which the sentence does not have');
is('… counted by something that is no number', one('ru', 'You have {0} logs', ['a', '{0} бревно', '{0} бревна', '{0} брёвен', '{0} бревна']), 'ru "You have {0} logs": has to be a piece of text, or [which value counts, a form for each way of counting]');

/* was it translated at all? */
is('the English again', one('fr', 'Build now', 'Build now'), 'fr "Build now": is still English');
is('… which is right for some words', one('fr', 'Menu', 'Menu', 'text', { same: { fr: ['Menu'] } }), '');
is('… or for some words in every language', one('tr', 'G. Sloe', 'G. Sloe', 'text', { same: { '*': ['G. Sloe'] } }), '');
is('a sentence with nothing to translate in it but its values', one('fr', '{0} kg', '{0} kg', 'text', { same: { '*': ['{0} kg'] } }), '');
is('the wrong letters', one('fa', 'Build now', 'hala besaz'), 'fa "Build now": is not written in the letters of this language');
is('a few foreign letters are fine', one('fa', 'Open it in Safari', 'در Safari بازش کن'), '');
is('Arabic letters in Persian', one('fa', 'Book', 'كتاب'), 'fa "Book": has a letter that this language writes differently: ك');
is('Persian letters in Arabic', one('ar', 'Book', 'کتاب'), 'ar "Book": has a letter that this language writes differently: ک');
is('a Latin letter inside a Russian word', one('ru', 'Milk', 'мoлоко'), 'ru "Milk": mixes two alphabets in one word: мoлоко');
is('the name of the game is kept', one('fa', 'Welcome to Deedholm', 'به دیدهولم خوش آمدی'), 'fa "Welcome to Deedholm": loses the name Deedholm');

/* numbers and endings */
is('a number that changed', one('fa', 'Up to 3 days', 'تا ۵ روز'), 'fa "Up to 3 days": has the numbers 5, and the sentence has 3');
is('a number in the digits of the language', one('fa', 'Up to 3 days, or 1,000', 'تا ۳ روز، یا ۱۰۰۰'), '');
is('a number that may change', one('fa', 'Call 999', 'به ۱۱۵ زنگ بزن', 'text', { numbers: { '*': ['Call 999'] } }), '');
is('a full stop that is lost', one('fa', 'It is late.', 'دیر شده'), 'fa "It is late.": ends differently: the sentence ends with .');
is('a full stop too many', one('fa', 'Build now', 'حالا بساز.'), 'fa "Build now": ends differently: the sentence has nothing at its end, and this has .');
is('a question mark of the language', one('fa', 'Is it late?', 'دیر شده؟'), '');
is('a full stop of the language', one('hi', 'It is late.', 'देर हो गई।'), '');
is('… and of Chinese', one('zh', 'It is late.', '已经晚了。'), '');
is('a question may be answered with an exclamation mark', one('fa', 'Is it late?', 'دیر شده!'), '');
is('a colon that is lost', one('fa', 'Worn by:', 'به تن'), 'fa "Worn by:": ends differently: the sentence ends with :');

/* all the files together */
const files = (o, live) => all({ keys: keys({ Build: 'text' }), files: o, langs: { en: { live: 1 }, fa: { live: live ? 1 : 0 }, ar: {} }, except: {} }).wrong.join(' ~ ');
is('a language that is not finished may have gaps', files({ fa: "Lang.pack('fa', {});" }), '');
is('a language players can choose may not', files({ fa: "Lang.pack('fa', {});" }, 1), 'fa "Build": has no translation (ui.js:1)');
is('a language players can choose has a file', files({}, 1), 'fa: players can choose it, and lang/fa.js is not there');
is('a file without a language', files({ fa: "Lang.pack('fa', { 'Build': 'بساز' });", xy: "Lang.pack('xy', {});" }, 1), 'xy: lang/xy.js is there, and js/lang.js does not know the language');
is('no sentences at all is no proof', all({ keys: new Map(), files: {}, langs: { en: { live: 1 } }, except: {} }).wrong.join(), 'the game has no sentences, so nothing was checked');
is('an exception that is not needed', all({ keys: keys({ Build: 'text' }), files: { fa: "Lang.pack('fa', { 'Build': 'بساز' });" }, langs: { en: {}, fa: {} }, except: { same: { fa: ['Bulid'] }, numbers: {} } }).wrong.join(), 'the list of exceptions has "Bulid", and the game has no such sentence');

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
