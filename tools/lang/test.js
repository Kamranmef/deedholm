/* node tools/lang/test.js : what the language engine (js/lang.js) promises, checked one promise at a time */
'use strict';
const path = require('path');
global.window = global; require(path.resolve(process.argv[2] || path.join(__dirname, '../../js/lang.js')));
const { Tx, Lang } = global; let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (got === want || (got !== got && want !== want)) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
const who = 'Oakley', k = 12, half = 1.5, quiet = f => { const w = console.warn; let c = 0; console.warn = () => c++; try { f(); } finally { console.warn = w; } return c; };

/* English: the text comes out exactly as the plain template wrote it */
Lang.use('en');
is('English leaves a plain sentence as it is', Tx`Hello ${who}, you have ${k} logs.`, `Hello ${who}, you have ${k} logs.`);
is('English leaves HTML as it is, spaces and all', Tx`<div class="row">  <b>${who}</b> has ${half} logs.<br>\n  Next</div>`, `<div class="row">  <b>${who}</b> has ${half} logs.<br>\n  Next</div>`);
is('English prints every kind of value as before', Tx`${null} ${undefined} ${0} ${''} ${[1, 2]} ${true}`, `${null} ${undefined} ${0} ${''} ${[1, 2]} ${true}`);
is('English: a word looked up by itself', Tx('Build'), 'Build');
is('English: one of a thing', Tx.n(1, '{n} day', '{n} days'), '1 day');
is('English: several', Tx.n(3, '{n} day', '{n} days'), '3 days');
is('English: none', Tx.n(0, '{n} day', '{n} days'), '0 days');
is('English: a count with another value', Tx.n(2, '{n} log for {0}', '{n} logs for {0}', who), '2 logs for Oakley');
is('English: a word with a hint', Tx.c('verb')`Work`, 'Work');
is('English reads left to right', Lang.dir + ' ' + Lang.rtl + ' ' + Lang.code, 'ltr false en');
{ const t = { a: { name: 'House' } }, acts = ['Reading']; Lang.table(t, '*.name'); Lang.labels(acts); is('English leaves tables and saved words alone', t.a.name + ' ' + Tx(acts[0]) + ' ' + Lang.en('Reading'), 'House Reading Reading'); }

/* a language pack: plain sentences */
Lang.use('fa', { 'Hello {0}, you have {1} logs.': 'سلام {0}، {1} کنده داری.', 'From {0} to {1}': 'به {1} از {0}', 'Level {0}': 'سطح {0}', 'Build': 'بساز', 'Work': 'کار', 'Work||verb': 'کار کن', '{n} day|{n} days': '{n} روز|{n} روز', 'Price: {0}': 'بها: {0} $1', 'Broken {0}': 'خراب {5}', 'Day {0}': 'روز {0}' });
is('a sentence is translated, and a number takes the digits of the language', Tx`Hello ${who}, you have ${k} logs.`, 'سلام Oakley، ۱۲ کنده داری.');
is('values may change places', Tx`From ${'A'} to ${'B'}`, 'به B از A');
is('a number that arrives as text takes the digits too', Tx`Level ${'12'}`, 'سطح ۱۲');
is('a decimal takes the decimal sign of the language', Tx`Level ${half}`, 'سطح ۱٫۵');
is('a decimal that arrives as text keeps its places', Tx`Level ${(2).toFixed(1)}`, 'سطح ۲٫۰');
is('a clock time keeps its shape', Tx`Level ${'12:30'}`, 'سطح ۱۲:۳۰');
is('a name with a number in it is left alone', Tx`Level ${'Room 12'}`, 'سطح Room 12');
is('a sentence the pack lacks stays English', Tx`Not in the pack, ${who}`, 'Not in the pack, Oakley');
is('… and is written down', Lang.missing.has('Not in the pack, {0}'), true);
is('a word looked up by itself', Tx('Build'), 'بساز');
is('a word the pack lacks comes back as it is', Tx('Chess'), 'Chess');
is('nothing comes back as nothing', Tx(undefined), undefined);
is('a hint picks the right meaning', Tx.c('verb')`Work`, 'کار کن');
is('without a hint, the plain meaning', Tx`Work`, 'کار');
is('an unknown hint falls back to the plain meaning', Tx.c('noun')`Work`, 'کار');
is('a count', Tx.n(1, '{n} day', '{n} days'), '۱ روز');
is('signs like $1 in a value or a translation are just text', Tx`Price: ${'$&'}`, 'بها: $& $1');
{ const go = () => Tx`Broken ${who}`, said = quiet(() => is('a translation that asks for a value that is not there falls back to English', go() + go(), 'Broken OakleyBroken Oakley'));
  is('… and is written down', Lang.broken.has('Broken {0}'), true); is('… and says so aloud, once', said, 1); }
{ const a = Tx.c('x')`Nope`, b = Tx.c('x')`Nope`; is('a missing sentence is counted each place it stands', a + b + Lang.missing.get('Nope||x'), 'NopeNope2'); }
is('minus nothing is nothing', Tx`Level ${-0}`, 'سطح ۰');
is('a fraction written as text', Tx`Level ${'3/5'}`, 'سطح ۳/۵');
{ const day = d => Tx`Day ${d}`; is('the same line works again with other values', day(1) + ' ' + day(2), 'روز ۱ روز ۲'); }
is('numbers with no words around them take the digits too', Tx`${3} / ${4}`, '۳ / ۴');
is('Persian reads right to left', Lang.dir + ' ' + Lang.rtl + ' ' + Lang.code, 'rtl true fa');

/* counts in languages with more than two forms */
Lang.use('ru', { '{n} day|{n} days': '{n} день|{n} дня|{n} дней|{n} дня' });
is('Russian counts', [1, 2, 5, 21, 1.5].map(x => Tx.n(x, '{n} day', '{n} days')).join(', '), '1 день, 2 дня, 5 дней, 21 день, 1,5 дня');
Lang.use('ar', { '{n} day|{n} days': 'لا أيام|يوم واحد|يومان|{n} أيام|{n} يومًا|{n} يوم' });
is('Arabic counts', [0, 1, 2, 3, 11, 100].map(x => Tx.n(x, '{n} day', '{n} days')).join(', '), 'لا أيام, يوم واحد, يومان, 3 أيام, 11 يومًا, 100 يوم');
Lang.use('zh', { '{n} day|{n} days': '{n} 天' });
is('Chinese has one form', Tx.n(1, '{n} day', '{n} days') + ' ' + Tx.n(7, '{n} day', '{n} days'), '1 天 7 天');
Lang.use('ru', { '{n} day|{n} days': '{n} день|{n} дня' });
is('a pack with too few forms uses its last one', Tx.n(5, '{n} day', '{n} days'), '5 дня');

/* HTML: each stretch of running text is one sentence */
Lang.use('fa', { '<0>Wood</0> is low': '<0>چوب</0> کم است', 'Title': 'عنوان', 'Body text': 'متن', 'You have {0} logs': '{0} کنده داری', 'Cost: {0} coins, {1}': 'بها: {0} سکه، {1}', 'Yes': 'بله', 'No': 'نه', 'Your name': 'نام تو', 'Close': 'ببند', '{0} Build a house': '{0} خانه بساز', 'Sell {0} logs': 'فروش {0} کنده', '<0>Wood</0> is low, {0}. <1>Buy more</1>': '<1>بیشتر بخر</1>، {0}: <0>چوب</0> کم است', '<0><1>Wood</1> store</0> is open': '<0>انبار <1>چوب</1></0> باز است', 'Hello <0>dear {0}</0>!': 'سلام <0>{0} عزیز</0>!', 'Wood': 'چوب', 'Stone': 'سنگ', 'Danger': '<img src=x onerror=alert(1)>خطر', '<0>Wood</0> is strong': '<0>چوب قوی است', 'Wood is <0>weak</0>': 'چوب ضعیف است', 'Less: 3 < 5 > 2': 'کمتر: 3 < 5 > 2', '<0>Wood</0> and <1>stone</1>': '<0>چوب <1>و</0> سنگ</1>' });
is('a bold word inside a sentence travels with it', Tx`<div class="row"><b>Wood</b> is low</div>`, '<div class="row"><b>چوب</b> کم است</div>');
is('each block is its own sentence', Tx`<h3>Title</h3><p>Body text</p>`, '<h3>عنوان</h3><p>متن</p>');
is('a line break splits sentences', Tx`<p>Title<br>Body text</p>`, '<p>عنوان<br>متن</p>');
is('a value in a sentence', Tx`<p>You have ${k} logs</p>`, '<p>۱۲ کنده داری</p>');
is('a value in its own tag moves as one piece', Tx`<p>Cost: <b>${k}</b> coins, ${who}</p>`, '<p>بها: <b>۱۲</b> سکه، Oakley</p>');
is('tags and values are numbered apart and may change places', Tx`<p><b>Wood</b> is low, ${who}. <i>Buy more</i></p>`, '<p><i>بیشتر بخر</i>، Oakley: <b>چوب</b> کم است</p>');
is('a tag inside a tag', Tx`<p><a href="x"><b>Wood</b> store</a> is open</p>`, '<p><a href="x">انبار <b>چوب</b></a> باز است</p>');
is('a value inside a tag with words', Tx`<p>Hello <b class="${'c'}">dear ${who}</b>!</p>`, '<p>سلام <b class="c">Oakley عزیز</b>!</p>');
is('buttons side by side are separate', Tx`<button data-a="1">Yes</button><button data-a="0">No</button>`, '<button data-a="1">بله</button><button data-a="0">نه</button>');
is('words with no sentence around them are separate too', Tx`<span class="k">Wood</span><span class="v">${k}</span>`, '<span class="k">چوب</span><span class="v">۱۲</span>');
is('choices in a list', Tx`<select><option value="a">Wood</option><option value="b">Stone</option></select>`, '<select><option value="a">چوب</option><option value="b">سنگ</option></select>');
is('a picture at the start of a line stays in the sentence', Tx`<p>${'<svg class="ic"><use href="#i-home"/></svg>'} Build a house</p>`, '<p><svg class="ic"><use href="#i-home"/></svg> خانه بساز</p>');
is('a box after a label is not part of the sentence', Tx`<label>Your name <input id="x"></label>`, '<label>نام تو <input id="x"></label>');
is('words inside a tag: the hint in a box', Tx`<input id="n" placeholder="Your name">`, '<input id="n" placeholder="نام تو">');
is('words inside a tag: label and tip', Tx`<button aria-label="Close" title='Close'>${'×'}</button>`, '<button aria-label="ببند" title=\'ببند\'>×</button>');
is('a tip with a number in it', Tx`<button title="Sell ${k} logs">${'+'}</button>`, '<button title="فروش ۱۲ کنده">+</button>');
is('numbers inside tags stay as the code wrote them', Tx`<div data-n="${k}" style="width:${k}%">${k}</div>`, '<div data-n="12" style="width:12%">۱۲</div>');
is('a text box keeps what the player typed', Tx`<textarea>${'12 Yes'}</textarea>`, '<textarea>12 Yes</textarea>');
is('space around a sentence stays where it was', Tx`<p>  Title  </p>`, '<p>  عنوان  </p>');
is('a sentence over several lines is one sentence', Tx`<p>You have
      ${k}   logs</p>`, '<p>۱۲ کنده داری</p>');
is('a translation cannot bring its own tags', Tx`<h3>Danger</h3>`, '<h3>&lt;img src=x onerror=alert(1)>خطر</h3>');
is('signs that only look like a tag stay as they are', Tx`<p>Less: 3 < 5 > 2</p>`, '<p>کمتر: 3 < 5 > 2</p>');
quiet(() => { is('a translation that forgets to close a tag falls back to English', Tx`<p><b>Wood</b> is strong</p>`, '<p><b>Wood</b> is strong</p>'); is('a translation that drops a tag falls back to English', Tx`<p>Wood is <b>weak</b></p>`, '<p>Wood is <b>weak</b></p>'); is('a translation that crosses two tags falls back to English', Tx`<p><b>Wood</b> and <i>stone</i></p>`, '<p><b>Wood</b> and <i>stone</i></p>'); });

/* tables: names and lines that are only shown are translated where they stand */
Lang.use('fa', { 'House': 'خانه', 'A home for two.': 'خانه‌ای برای دو نفر.', 'Work': 'کار', 'Work||verb': 'کار کن', 'hello there': 'سلام', 'Snow again.': 'باز هم برف.', 'Deep work': 'کار عمیق', 'Reading': 'مطالعه', 'You did {0} today': 'امروز {0} انجام دادی', 'Rock & roll': 'راک و رول' });
{ const B = { house: { name: 'House', blurb: 'A home for two.', n: [1, 2] }, well: { name: 'Well' } }; Lang.table(B, '*.name *.blurb');
  is('a table of names', B.house.name + ' | ' + B.house.blurb, 'خانه | خانه‌ای برای دو نفر.'); is('… a name the pack lacks stays English', B.well.name, 'Well'); is('… numbers in a table are left alone', B.house.n[1], 2);
  const S = { curse: [['you', 'sad', 'hello there', 'left']] }; Lang.table(S, '*.*.2'); is('story lines: only the words are translated', S.curse[0].join(' '), 'you sad سلام left');
  const K = { work: { name: 'Work', verb: 'Work' } }; Lang.table(K, '*.name *.verb@verb'); is('one word, two meanings', K.work.name + ' / ' + K.work.verb, 'کار / کار کن');
  const L = { snow: ['Snow again.', 'Other'] }; Lang.table(L, '*.*'); is('lists of lines', L.snow.join(' '), 'باز هم برف. Other'); }

/* saved words: what goes into a save stays English, and is translated only when shown */
{ const acts = ['Deep work', 'Reading']; Lang.labels(acts);
  is('a saved word stays English in memory', acts[0], 'Deep work'); is('… is translated when shown by itself', Tx(acts[0]), 'کار عمیق'); is('… and inside a sentence', Tx`You did ${acts[0]} today`, 'امروز کار عمیق انجام دادی');
  Lang.labels(['Rock & roll']); is('… a saved word that was made safe for HTML is still known', Tx`<p>You did ${'Rock &amp; roll'} today</p>`, '<p>امروز راک و رول انجام دادی</p>');
  is('… a word the player typed is left alone', Tx`You did ${'Chess'} today`, 'امروز Chess انجام دادی'); is('… the shown word leads back to the English one', Lang.en('کار عمیق'), 'Deep work'); is('… and any other word comes back as it is', Lang.en('Chess'), 'Chess'); }

/* numbers, dates, lists, small letters */
{ const d = new Date(2027, 0, 2, 14, 5);
  is('Persian digits', Lang.digits('12:30'), '۱۲:۳۰'); is('a Persian number', Lang.num(1234.5), '۱٬۲۳۴٫۵'); is('a Persian date', Lang.date(d, { day: 'numeric', month: 'long' }), '۲ ژانویه');
  is('reading Persian digits', Lang.read('۱۲٫۵'), 12.5); is('reading Arabic digits', Lang.read('١٢'), 12); is('reading plain digits', Lang.read(' 12.5 '), 12.5); is('a number is read as itself', Lang.read(7), 7); is('words are not a number', Lang.read('abc'), NaN); is('nothing is not a number', Lang.read(''), NaN);
  is('Persian keeps capital letters', Lang.low('Wood'), 'Wood');
  Lang.use('en'); is('an English number', Lang.num(1234.5), '1,234.5'); is('an English date', Lang.date(d, { day: 'numeric', month: 'long' }), '2 January'); is('an English time', Lang.time(d, { hour: '2-digit', minute: '2-digit' }), '14:05'); is('English digits stay', Lang.digits('12:30'), '12:30');
  is('an English list reads as the game always wrote it', Lang.join(['a', 'b', 'c'], 'and'), 'a and b and c'); is('a list of two', Lang.join(['a', 'b'], 'and'), 'a and b'); is('a list of one', Lang.join(['a'], 'and'), 'a'); is('an empty list', Lang.join([], 'and'), ''); is('a list without and', Lang.join(['a', 'b', 'c']), 'a, b, c');
  is('English small letters', Lang.low('Wood'), 'wood');
  Lang.use('de', {}); is('German keeps its capital letters', Lang.low('Holz'), 'Holz'); is('reading a German decimal', Lang.read('12,5'), 12.5);
  Lang.use('tr', {}); is('Turkish small letters', Lang.low('IŞIK'), 'ışık');
  Lang.use('fr', {}); is('a French list', Lang.join(['a', 'b', 'c'], 'and'), 'a, b et c'); is('a French list without and', Lang.join(['a', 'b', 'c']), 'a, b, c');
  Lang.use('fa', {}); is('a Persian list without and', Lang.join(['a', 'b']), 'a، b');
  Lang.use('ar', {}); is('Arabic uses western digits', Lang.digits('12:30') + ' ' + Lang.date(d, { day: 'numeric', month: 'long' }), '12:30 2 يناير'); is('Arabic reads right to left', Lang.dir, 'rtl'); }

/* the list of languages */
is('ten languages are known', Object.keys(Lang.ALL).join(' '), 'en fa ar fr de es tr ru hi zh');
is('each goes by its own name', ['en', 'fa', 'ar', 'fr', 'de', 'es', 'tr', 'ru', 'hi', 'zh'].map(c => Lang.ALL[c].name).join(' | '), 'English | فارسی | العربية | Français | Deutsch | Español | Türkçe | Русский | हिन्दी | 简体中文');
is('only finished languages are offered', Lang.offer().every(c => Lang.ALL[c].live === 1), true);
is('English is always offered', Lang.offer().includes('en'), true);

/* a language nobody has heard of is English, whatever it is called */
for (const c of ['constructor', 'toString', '__proto__', 'tlh']) { Lang.use(c); is('a language called ' + c, Lang.dir + ' ' + Lang.loc + ' ' + Tx`Day ${k}`, 'ltr en-GB Day 12'); }
/* the tools can see which tables were handed over, in English too */
{ Lang.use('en'); Lang.recorded = []; const t = { a: { name: 'House' } }; Lang.table(t, '*.name'); Lang.labels(['Reading']); is('tables are noted for the tools', Lang.recorded.map(r => r.kind + ' ' + (r.spec || '*')).join(', '), 'table *.name, labels *'); Lang.recorded = null; }

/* names that stay as they are in every language */
Lang.use('fa', {}); is('the name of the game is never translated', Tx('Deedholm') + ' ' + Tx`<h1>Deedholm</h1>`, 'Deedholm <h1>Deedholm</h1>'); is('… nor written down as missing', Lang.missing.has('Deedholm'), false);
Lang.use('xx'); is('… nor marked by the test language', Tx('Deedholm'), 'Deedholm');

/* the test languages: every sentence is marked, so a missed one stands out */
Lang.use('xx'); { const p = Tx`<p>You have <b>${k}</b> logs</p>`, w = Tx('Build');
  is('the test language marks a sentence and keeps its values', /^<p>⟦[^<]*<b>12<\/b>[^<]*⟧<\/p>$/.test(p), true); is('… and changes the letters', w !== '⟦Build⟧' && /^⟦.+⟧$/.test(w), true); is('… and reads left to right', Lang.dir, 'ltr'); }
Lang.use('xr'); is('the second test language reads right to left', Lang.dir, 'rtl');
Lang.use('en');

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
