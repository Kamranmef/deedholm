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
  /* a name that stays English inside the village is put into the language first, then into small letters */
  Lang.use('fr', { 'Bench press': 'Développé couché' }); Lang.labels(['Bench press']); is('a saved name inside a French sentence', Lang.low('Bench press'), 'développé couché'); is('a name that is not a saved one', Lang.low('Mon Sujet'), 'mon sujet');
  Lang.use('fa', { 'Bench press': 'پرس سینه' }); Lang.labels(['Bench press']); is('a saved name inside a Persian sentence', Lang.low('Bench press'), 'پرس سینه');
  Lang.use('en'); Lang.labels(['Bench press']); is('a saved name inside an English sentence', Lang.low('Bench press'), 'bench press');
  Lang.use('fr', {}); is('a French list', Lang.join(['a', 'b', 'c'], 'and'), 'a, b et c'); is('a French list without and', Lang.join(['a', 'b', 'c']), 'a, b, c');
  Lang.use('fa', {}); is('a Persian list without and', Lang.join(['a', 'b']), 'a، b');
  Lang.use('ar', {}); is('Arabic uses western digits', Lang.digits('12:30') + ' ' + Lang.date(d, { day: 'numeric', month: 'long' }), '12:30 2 يناير'); is('Arabic reads right to left', Lang.dir, 'rtl'); }

/* a count that arrives as text: English writes it as it came, as the game always did; a language reads it as the number it is */
Lang.use('en'); is('English: a count that arrives as text', Tx.n('3', '{n} day', '{n} days') + ', ' + Tx.n('1', '{n} day', '{n} days'), '3 days, 1 days');
Lang.use('fa', { '{n} day|{n} days': '{n} روز|{n} روز' }); is('a count that arrives as text is still a number', Tx.n('3', '{n} day', '{n} days'), '۳ روز');
Lang.use('ru', { '{n} day|{n} days': '{n} день|{n} дня|{n} дней|{n} дня' }); is('… and it picks its form as a number does', Tx.n('21', '{n} day', '{n} days') + ', ' + Tx.n('5', '{n} day', '{n} days'), '21 день, 5 дней');

/* a count inside an ordinary sentence: the pack gives a form for each way the language counts, and says which value does the counting */
Lang.use('ru', { 'You have {0} logs': [0, 'У вас {0} бревно', 'У вас {0} бревна', 'У вас {0} брёвен', 'У вас {0} бревна'], '{0} of {1} crews': [1, '{0} из {1} (one)', '{0} из {1} (few)', '{0} из {1} (many)', '{0} из {1} (other)'], 'Take {0}': [0, 'Взять {0}'], 'You have {0} logs.': [0, 'У вас {0} бревно.', 'У вас {0} бревна.', 'У вас {0} брёвен.', 'У вас {0} бревна.'], 'Take {0} now': [0, 'Взять {0} штуку', 'Взять {0} штуки', 'Взять {0} штук', 'Взять {0} штуки'], 'Short {0}': [0, 'раз {0}', 'много {0}'], 'Lost {0}': [0, 'нет {7}'], 'Whose {0}': [3, 'чей {0}'] });
{ const have = x => Tx`You have ${x} logs`, both = (x, y) => Tx`<p>You have <b>${x}</b> logs. <button>Take ${y} now</button></p>`;
  is('Russian: a sentence with a count in it', [1, 2, 5, 21, 1.5].map(have).join(' | '), 'У вас 1 бревно | У вас 2 бревна | У вас 5 брёвен | У вас 21 бревно | У вас 1,5 бревна');
  is('… the same line again with other counts', [5, 1].map(have).join(' | '), 'У вас 5 брёвен | У вас 1 бревно');
  is('… a count that arrives as text', have('22') + ' | ' + have(Lang.num(1235)), 'У вас 22 бревна | У вас ' + Lang.num(1235) + ' брёвен');
  is('… a decimal written the English way counts as the decimal it is', have('1.5') + ' | ' + have('2.5'), 'У вас 1,5 бревна | У вас 2,5 бревна');
  is('… a value that is no number takes the last form', have('12k') + ' | ' + have('many'), 'У вас 12k бревна | У вас many бревна');
  is('… the pack says which value counts', Tx`${5} of ${3} crews` + ' | ' + Tx`${5} of ${21} crews`, '5 из 3 (few) | 5 из 21 (one)');
  is('… one form serves every count', Tx`Take ${1}` + ' ' + Tx`Take ${5}`, 'Взять 1 Взять 5');
  is('… too few forms: the last one', Tx`Short ${1}` + ' ' + Tx`Short ${5}`, 'раз 1 много 5');
  is('… in HTML, each stretch counts by itself', both(1, 5) + both(5, 1), '<p>У вас <b>1</b> бревно. <button>Взять 5 штук</button></p><p>У вас <b>5</b> брёвен. <button>Взять 1 штуку</button></p>');
  const said = quiet(() => is('… a form that asks for a value that is not there falls back to English', Tx`Lost ${2}`, 'Lost 2')); is('… and is written down, once', Lang.broken.has('Lost {0}') + ' ' + said, 'true 1');
  quiet(() => is('… a pack that names a value that is not there uses the last form', Tx`Whose ${2}`, 'чей 2')); }
Lang.use('ar', { 'You have {0} logs': [0, 'ليس لديك جذوع', 'لديك جذع واحد', 'لديك جذعان', 'لديك {0} جذوع', 'لديك {0} جذعًا', 'لديك {0} جذع'] });
is('Arabic: six ways to count, and some need no number', [0, 1, 2, 3, 11, 100].map(x => Tx`You have ${x} logs`).join(' | '), 'ليس لديك جذوع | لديك جذع واحد | لديك جذعان | لديك 3 جذوع | لديك 11 جذعًا | لديك 100 جذع');
is('… and a count written with a sign between its thousands', Tx`You have ${Lang.num(1235)} logs`, 'لديك 1,235 جذعًا');
Lang.use('de', { 'You have {0} logs': [0, 'Du hast {0} Stamm', 'Du hast {0} St\u00e4mme'] }); is('German: a thousand is written 1.000, and is not one', Tx`You have ${Lang.num(1000)} logs` + ' | ' + Tx`You have ${'1,5'} logs` + ' | ' + Tx`You have ${1} logs`, 'Du hast 1.000 St\u00e4mme | Du hast 1,5 St\u00e4mme | Du hast 1 Stamm');
Lang.use('fa', { 'You have {0} logs': [0, '{0} کنده داری'] }); is('Persian: one form, the digits of the language', Tx`You have ${12} logs`, '۱۲ کنده داری');
Lang.use('en'); is('English is not touched by any of this', Tx`You have ${1} logs`, 'You have 1 logs');

/* a number that comes as text: written the English way (1.5) it gets the decimal sign of the language; already written by the language (1.000 is a thousand in German) it is left alone */
Lang.use('de', { 'Level {0}': 'Stufe {0}' });
is('German: a decimal written the English way gets its comma', Tx`Level ${'1.5'}` + ' ' + Tx`Level ${(2).toFixed(2)}` + ' ' + Tx`Level ${'12.3456'}`, 'Stufe 1,5 Stufe 2,00 Stufe 12,3456');
is('… a number the language has already written is left as it is', [1000, 1234567, 1234.5, 999, -5000].map(x => Tx`Level ${Lang.num(x)}`).join(' '), 'Stufe 1.000 Stufe 1.234.567 Stufe 1.234,5 Stufe 999 Stufe -5.000');
Lang.use('tr', { 'Level {0}': 'Seviye {0}' }); is('Turkish writes a thousand the same way', Tx`Level ${Lang.num(25000)}` + ' ' + Tx`Level ${'2.5'}`, 'Seviye 25.000 Seviye 2,5');
Lang.use('fr', { 'Level {0}': 'Niveau {0}' }); is('French: its own thousands stay, an English decimal gets the comma', Tx`Level ${Lang.num(25000)}` + ' ' + Tx`Level ${'2.5'}`, 'Niveau ' + Lang.num(25000) + ' Niveau 2,5');
Lang.use('fa', { 'Level {0}': 'سطح {0}' }); is('Persian: a number it has already written stays', Tx`Level ${Lang.num(25000)}`, 'سطح ۲۵٬۰۰۰');

/* the comma between two values, where no word stands: each language has its own */
Lang.use('fa', {}); is('a comma between two values is the comma of the language', Tx`${'A'}, ${'B'}`, 'A\u060c B');
is('… in HTML too', Tx`<p>${'A'}, ${'B'}</p>`, '<p>A\u060c B</p>');
is('… but never inside a tag', Tx`<p data-x="1, 2" title="${'A'}, ${'B'}"><i class="a, b"></i>${'A'}, ${'B'}</p>`, '<p data-x="1, 2" title="A\u060c B"><i class="a, b"></i>A\u060c B</p>');
is('… and an English sentence that is not in the pack keeps its own', Tx`Hello, ${'B'}` + Tx`<p>Hello, ${'B'}</p>`, 'Hello, B<p>Hello, B</p>');
Lang.use('zh', {}); is('Chinese has a comma of its own', Tx`${'A'}, ${'B'}`, 'A\uff0cB');
Lang.use('ru', {}); is('a language that writes the comma as English does leaves it', Tx`${'A'}, ${'B'}` + Tx`<p>${'A'}, ${'B'}</p>`, 'A, B<p>A, B</p>');

/* the 1st, the 2nd: only English hangs letters on the number */
Lang.use('en'); is('English: the 1st, the 2nd, the 3rd', [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28, 30, 31, 101, 111].map(x => Lang.nth(x)).join(' '), '1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 28th 30th 31st 101st 111th');
Lang.use('fa', {}); is('another language gets the number alone, in its digits', Lang.nth(31), '۳۱');

/* the list of languages */
is('ten languages are known', Object.keys(Lang.ALL).join(' '), 'en fa ar fr de es tr ru hi zh');
is('each goes by its own name', ['en', 'fa', 'ar', 'fr', 'de', 'es', 'tr', 'ru', 'hi', 'zh'].map(c => Lang.ALL[c].name).join(' | '), 'English | فارسی | العربية | Français | Deutsch | Español | Türkçe | Русский | हिन्दी | 简体中文');
is('only finished languages are offered', Lang.offer().every(c => Lang.ALL[c].live === 1), true);
is('English is always offered', Lang.offer().includes('en'), true);

/* a language nobody has heard of is English, whatever it is called */
for (const c of ['constructor', 'toString', '__proto__', 'tlh']) { Lang.use(c); is('a language called ' + c, Lang.dir + ' ' + Lang.loc + ' ' + Tx`Day ${k}`, 'ltr en-GB Day 12'); }
/* the tools can see which tables were handed over, in English too */
{ Lang.use('en'); Lang.recorded = []; const t = { a: { name: 'House' } }; Lang.table(t, '*.name'); Lang.labels(['Reading']); is('tables are noted for the tools', Lang.recorded.map(r => r.kind + ' ' + (r.spec || '*')).join(', '), 'table *.name, labels *'); Lang.recorded = null; }

/* how each language counts is written down with the language (cats), so that its file means the same on every device */
for (const c in Lang.ALL) {
  Lang.use(c, {}); const cats = (Lang.ALL[c].cats || '').split(' '), rules = new Intl.PluralRules(Lang.loc.split('-u-')[0]), used = new Set(); for (let i = 0; i <= 120; i++) used.add(rules.select(i)); used.add(rules.select(1.5));
  is(`${c}: its ways of counting, in order`, cats.join(' '), ['zero', 'one', 'two', 'few', 'many', 'other'].filter(x => used.has(x)).join(' '));
}
{ const real = Intl.PluralRules; Intl.PluralRules = class { select(x) { return x === 1 ? 'one' : 'other'; } resolvedOptions() { return { pluralCategories: ['one', 'other'] }; } };
  Lang.use('ru', { '{n} day|{n} days': '{n} день|{n} дня|{n} дней|{n} суток', 'You have {0} logs': [0, '{0} бревно', '{0} бревна', '{0} брёвен', '{0} брёвна'] });
  is('a device that cannot count in Russian uses the form for everything else', Tx.n(5, '{n} day', '{n} days') + ' | ' + Tx`You have ${5} logs`, '5 суток | 5 брёвна'); Intl.PluralRules = real; }

/* names that stay as they are in every language */
Lang.use('fa', {}); is('the name of the game is never translated', Tx('Deedholm') + ' ' + Tx`<h1>Deedholm</h1>`, 'Deedholm <h1>Deedholm</h1>'); is('… nor written down as missing', Lang.missing.has('Deedholm'), false);
Lang.use('xx'); is('… nor marked by the test language', Tx('Deedholm'), 'Deedholm');

/* the test languages: every sentence is marked, so a missed one stands out */
Lang.use('xx'); { const p = Tx`<p>You have <b>${k}</b> logs</p>`, w = Tx('Build');
  is('the test language marks a sentence and keeps its values', /^<p>⟦[^<]*<b>12<\/b>[^<]*⟧<\/p>$/.test(p), true); is('… and changes the letters', w !== '⟦Build⟧' && /^⟦.+⟧$/.test(w), true); is('… and reads left to right', Lang.dir, 'ltr'); }
Lang.use('xr'); is('the second test language reads right to left', Lang.dir, 'rtl');
Lang.use('en');

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
