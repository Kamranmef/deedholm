/* node tools/lang/mark-test.js : the tool that marks sentences for translation (tools/lang/mark.js), checked on small pieces of code */
'use strict';
const { mark } = require('./mark.js');
let n = 0, bad = 0;
const is = (what, got, want) => { n++; if (got === want) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
const NOTES = { shows: { toast: [0, 2], modal: [0] }, gives: { 'gives.js': ['hello'] }, parts: { 'parts.js': { LIST: ['*.1', '*.2'], ROWS: ['*.name'] } }, fields: { 'steps.js': ['t', 'btn', 'sort'] }, tables: { 'data.js': ['*'], 'story.js': ['SCENES'] }, drawn: { 'rooms.js': ['ART'] }, no: { 'a.js': ['Not for players at all'] }, yes: { 'yes.js': ['rest day'] }, skip: ['dev.js'], looked: { 'looked.js': ['r.name'] } };
const run = (src, file) => mark(src, file || 'a.js', NOTES);
/* what the code becomes */
const to = (what, src, want, file) => { const fn = file === 'fn.js', wrap = t => fn ? 'function f() { ' + t + ' }' : t, r = run(wrap(src), file); is(what, r.out, wrap(want)); is(what + ' (twice is the same as once)', run(r.out, file).out, r.out); };
/* what is left for a person to decide */
const left = (what, src, want, file) => is(what, run(src, file).undecided.map(u => u.text).join(' | '), want);

/* HTML is always for players */
to('a sentence in HTML gets the mark', 'el.innerHTML = `<p>You have ${n} logs</p>`;', 'el.innerHTML = Tx`<p>You have ${n} logs</p>`;');
to('HTML in plain quotes', "el.innerHTML = '<p>Saved</p>';", "el.innerHTML = Tx('<p>Saved</p>');");
to('HTML with no words but a value is marked, for its digits', 'x = `<b>${n}</b>`;', 'x = Tx`<b>${n}</b>`;');
to('HTML with no words and no value is left alone', "x = '<ul>'; y = `<br>`;", "x = '<ul>'; y = `<br>`;");
to('a drawing is left alone', 'x = `<svg viewBox="0 0 ${w} ${h}"><path d="M0 0h${w}"/></svg>`;', 'x = `<svg viewBox="0 0 ${w} ${h}"><path d="M0 0h${w}"/></svg>`;');
to('code for the graphics card is left alone', 'x = `#include <common>\n varying float vThin; void main() { gl_FragColor = vec4(1.); }`;', 'x = `#include <common>\n varying float vThin; void main() { gl_FragColor = vec4(1.); }`;');

/* words that end up inside a sentence */
to('words chosen inside a sentence', "x = `<p>${ok ? 'Ready' : 'Not yet'}</p>`;", "x = Tx`<p>${ok ? Tx('Ready') : Tx('Not yet')}</p>`;");
to('a sentence inside a sentence', 'x = `<div>${a ? `<p>All of ${n} done</p>` : `${n} to go`}</div>`;', 'x = Tx`<div>${a ? Tx`<p>All of ${n} done</p>` : Tx`${n} to go`}</div>`;');
to('a class name is not text', 'x = `<p class="${on ? \'lit up\' : \'\'}" data-k="${k}">Lamp</p>`;', 'x = Tx`<p class="${on ? \'lit up\' : \'\'}" data-k="${k}">Lamp</p>`;');
to('a tip is text', 'x = `<button title="${on ? \'Switch off\' : \'Switch on\'}">${icon}</button>`;', 'x = Tx`<button title="${on ? Tx(\'Switch off\') : Tx(\'Switch on\')}">${icon}</button>`;');
to('words picked from a small list', "x = `<i>${({ on: 'lit', off: 'dark' })[s]}</i>`;", "x = Tx`<i>${({ on: Tx('lit'), off: Tx('dark') })[s]}</i>`;");
to('or else', "x = `<i>${name || 'Nobody'}</i>`;", "x = Tx`<i>${name || Tx('Nobody')}</i>`;");
to('and then', "x = `<i>${late && 'Late'}</i>`;", "x = Tx`<i>${late && Tx('Late')}</i>`;");
to('a word that is made safe for HTML first', "x = `<i>${esc(name || 'Nobody')}</i>`;", "x = Tx`<i>${esc(name || Tx('Nobody'))}</i>`;");
to('each of a list', "x = `<ul>${rows.map(r => `<li>${r.ok ? 'Yes' : 'No'}</li>`).join('')}</ul>`;", "x = Tx`<ul>${rows.map(r => Tx`<li>${r.ok ? Tx('Yes') : Tx('No')}</li>`).join('')}</ul>`;");

/* following a name back to where it was made */
to('a name followed back to where it was made', "const msg = 'Saved'; el.innerHTML = `<p>${msg}</p>`;", "const msg = Tx('Saved'); el.innerHTML = Tx`<p>${msg}</p>`;");
to('a name that is set later', "let msg; if (a) msg = 'Saved'; else msg = 'Lost'; el.innerHTML = `<p>${msg}</p>`;", "let msg; if (a) msg = Tx('Saved'); else msg = Tx('Lost'); el.innerHTML = Tx`<p>${msg}</p>`;");
to('a helper that gives back words', "const label = on => on ? 'Lit' : 'Dark'; x = `<b>${label(a)}</b>`;", "const label = on => on ? Tx('Lit') : Tx('Dark'); x = Tx`<b>${label(a)}</b>`;");
to('a longer helper', "function label(on) { if (on) return 'Lit'; return 'Dark'; } x = `<b>${label(a)}</b>`;", "function label(on) { if (on) return Tx('Lit'); return Tx('Dark'); } x = Tx`<b>${label(a)}</b>`;");
to('words handed to a helper that shows them', "const row = (k, v) => `<i>${k}</i>${v}`; x = row('Weight', 5);", "const row = (k, v) => Tx`<i>${k}</i>${v}`; x = row(Tx('Weight'), 5);");
to('a helper that hands back one of its values: only the lists that are shown', "const pick = a => a[Math.floor(Math.random() * a.length)]; el.textContent = pick(['Good day', 'Hello there']); paint(pick(['dark red', 'pale blue'])); rest(o, pick(['quack', 'flap']));", "const pick = a => a[Math.floor(Math.random() * a.length)]; el.textContent = pick([Tx('Good day'), Tx('Hello there')]); paint(pick(['dark red', 'pale blue'])); rest(o, pick(['quack', 'flap']));");
to('the same when it is called for the shown words last', "const pick = a => a[0]; paint(pick(['dark red'])); el.textContent = pick(['Good day']);", "const pick = a => a[0]; paint(pick(['dark red'])); el.textContent = pick([Tx('Good day')]);");
to('a helper inside a helper', "const one = l => l[0], best = l => one(l.filter(Boolean)); el.title = best(['Good day']); paint(best(['dark red']));", "const one = l => l[0], best = l => one(l.filter(Boolean)); el.title = best([Tx('Good day')]); paint(best(['dark red']));");
to('a helper that shows its value marks it wherever it is called', "const tell = t => { box.textContent = t; }; tell('Fire is out'); tell(late ? 'Too late' : 'In time');", "const tell = t => { box.textContent = t; }; tell(Tx('Fire is out')); tell(late ? Tx('Too late') : Tx('In time'));");
to('one field of each thing, handed back by a helper', "const names = l => l.map(o => o.name); el.textContent = names([{ name: 'Maren', k: 'first one' }]).join(', '); keep(names([{ name: 'second one' }]));", "const names = l => l.map(o => o.name); el.textContent = Lang.join(names([{ name: Tx('Maren'), k: 'first one' }])); keep(names([{ name: 'second one' }]));");
to('a helper that both shows its value and hands it back', "const put = t => { box.textContent = t; return t; }; put('Fire is out'); keep(put('Gone cold'));", "const put = t => { box.textContent = t; return t; }; put(Tx('Fire is out')); keep(put(Tx('Gone cold')));");
to('a list of words with a name', "const NAMES = { a: 'Alpha', b: 'Beta' }; x = `<b>${NAMES[k]}</b>`;", "const NAMES = { a: Tx('Alpha'), b: Tx('Beta') }; x = Tx`<b>${NAMES[k]}</b>`;");
to('one field of a list of rows', "const ROWS = { a: { name: 'Alpha', cls: 'first row' } }; x = `<b>${ROWS[k].name}</b>`;", "const ROWS = { a: { name: Tx('Alpha'), cls: 'first row' } }; x = Tx`<b>${ROWS[k].name}</b>`;");
to('the same name elsewhere is another thing', "function a() { const msg = 'Saved'; return `<p>${msg}</p>`; } function b() { const msg = 'btn main'; el.className = msg; }", "function a() { const msg = Tx('Saved'); return Tx`<p>${msg}</p>`; } function b() { const msg = 'btn main'; el.className = msg; }");

/* lists of pairs and of rows: only the part that is shown */
to('pairs: the name is marked, the short name for the code is not', "const TABS = [['list', 'Rankings'], ['pals', 'Friends']]; x = TABS.map(([k, label]) => `<button data-tab=\"${k}\">${label}</button>`).join('');", "const TABS = [['list', Tx('Rankings')], ['pals', Tx('Friends')]]; x = TABS.map(([k, label]) => Tx`<button data-tab=\"${k}\">${label}</button>`).join('');");
to('rows: the field that is shown', "const LIST = [{ id: 'apple', name: 'Apple' }]; x = LIST.map(b => `<b data-id=\"${b.id}\">${b.name}</b>`).join('');", "const LIST = [{ id: 'apple', name: Tx('Apple') }]; x = LIST.map(b => Tx`<b data-id=\"${b.id}\">${b.name}</b>`).join('');");
to('pairs handed to a helper', "const seg = (key, opts) => opts.map(([v, t]) => `<button data-v=\"${v}\">${t}</button>`).join(''); x = seg('motion', [['full', 'Everything'], ['less', 'Gentle']]);", "const seg = (key, opts) => opts.map(([v, t]) => Tx`<button data-v=\"${v}\">${t}</button>`).join(''); x = seg('motion', [['full', Tx('Everything')], ['less', Tx('Gentle')]]);");
to('pairs walked one by one', "const TABS = [['list', 'Rankings']]; for (const [k, label] of TABS) h += `<i data-k=\"${k}\">${label}</i>`;", "const TABS = [['list', Tx('Rankings')]]; for (const [k, label] of TABS) h += Tx`<i data-k=\"${k}\">${label}</i>`;");
to('names and what they stand for', "const KINDS = { gym: 'Gym', study: 'Study' }; x = Object.entries(KINDS).map(([k, v]) => `<i data-k=\"${k}\">${v}</i>`).join('');", "const KINDS = { gym: Tx('Gym'), study: Tx('Study') }; x = Object.entries(KINDS).map(([k, v]) => Tx`<i data-k=\"${k}\">${v}</i>`).join('');");
to('every row of a table', "const ROWS = { a: { name: 'Alpha', cls: 'first' } }; x = Object.values(ROWS).map(r => `<b class=\"${r.cls}\">${r.name}</b>`).join('');", "const ROWS = { a: { name: Tx('Alpha'), cls: 'first' } }; x = Object.values(ROWS).map(r => Tx`<b class=\"${r.cls}\">${r.name}</b>`).join('');");
to('a pair taken apart', "const TABS = [['list', 'Rankings']]; const [k, label] = TABS[i]; el.textContent = label; el.id = k;", "const TABS = [['list', Tx('Rankings')]]; const [k, label] = TABS[i]; el.textContent = label; el.id = k;");
to('a row taken apart', "const ROWS = { a: { name: 'Alpha', cls: 'first' } }; const { name, cls } = ROWS[k]; el.textContent = name; el.className = cls;", "const ROWS = { a: { name: Tx('Alpha'), cls: 'first' } }; const { name, cls } = ROWS[k]; el.textContent = name; el.className = cls;");
to('one of a list of names', "const NAMES = ['Blue', 'Orange'], COL = ['#257de0', 'navy blue']; el.title = NAMES[c]; el.style.color = COL[c];", "const NAMES = [Tx('Blue'), Tx('Orange')], COL = ['#257de0', 'navy blue']; el.title = NAMES[c]; el.style.color = COL[c];");
to('a value with a word for when it is missing', "const row = (k, v = 'None') => `<i>${k}</i>${v}`; x = row('Weight');", "const row = (k, v = Tx('None')) => Tx`<i>${k}</i>${v}`; x = row(Tx('Weight'));");
to('text that is added to bit by bit', "let h = ''; h += '<p>' + name + '</p>'; el.innerHTML = h;", "let h = ''; h += Tx`<p>${name}</p>`; el.innerHTML = h;");

/* brackets, and what goes around what */
to('a choice in brackets inside joined pieces', "x = '<p>' + (ok ? 'Yes' : 'No') + '</p>';", "x = Tx`<p>${ok ? Tx('Yes') : Tx('No')}</p>`;");
to('brackets before the words', "return head + (a ? '<p>One</p>' : '<p>Two</p>') + '<p>Three</p>';", "return Tx`${head}${a ? Tx('<p>One</p>') : Tx('<p>Two</p>')}<p>Three</p>`;", 'fn.js');
to('a clock is marked too, for its digits', "el.textContent = (h ? h + ':' : '') + two(m) + ':' + two(s);", "el.textContent = Tx`${(h ? Tx`${h}:` : '') + two(m)}:${two(s)}`;");
to('small letters around a sentence', "x = `<p>${`All ${n}`.toLowerCase()}</p>`;", "x = Tx`<p>${Lang.low(Tx`All ${n}`)}</p>`;");
to('small letters at the start of joined pieces', "el.title = name.toLowerCase() + ' is here';", "el.title = Tx`${Lang.low(name)} is here`;");
to('what is swapped into a tag is not words', "x = `<p>${bar(v).replace('class=\"bar\"', 'class=\"bar tall one\"')}</p>`;", "x = Tx`<p>${bar(v).replace('class=\"bar\"', 'class=\"bar tall one\"')}</p>`;");

/* the ways the game shows words */
to('a notice', "toast('Pay sheet ready.', go, 'Open');", "toast(Tx('Pay sheet ready.'), go, Tx('Open'));");
to('a notice through the shared tools', "UI.toast(`Saved ${n} things`);", "UI.toast(Tx`Saved ${n} things`);");
to('words put straight on the page', "el.textContent = 'Nothing yet'; el.title = ok ? 'Done' : 'Not done'; el.setAttribute('aria-label', 'Close');", "el.textContent = Tx('Nothing yet'); el.title = ok ? Tx('Done') : Tx('Not done'); el.setAttribute('aria-label', Tx('Close'));");
to('other settings of a tag are not words', "el.setAttribute('data-act', 'close now'); el.className = 'btn main';", "el.setAttribute('data-act', 'close now'); el.className = 'btn main';");
to('fields that the notes name', "const STEPS = [{ t: () => 'Tap the hearth', btn: 'Go on', k: 'first step' }];", "const STEPS = [{ t: () => Tx('Tap the hearth'), btn: Tx('Go on'), k: 'first step' }];", 'steps.js');

/* what the notes say about words that another file shows */
to('what a helper gives to another file', "const SAY = { duck: ['Quack!', '(wiggles)'] }, pick = a => a[Math.floor(Math.random() * a.length)]; F.hello = o => pick(SAY[o.kind]); F.other = () => 'not this one';", "const SAY = { duck: [Tx('Quack!'), Tx('(wiggles)')] }, pick = a => a[Math.floor(Math.random() * a.length)]; F.hello = o => pick(SAY[o.kind]); F.other = () => 'not this one';", 'gives.js');
to('the parts of a table that another file shows', "M.LIST = [['age1', 'First fire', 'Kalimba and a hearth']]; const ROWS = { a: { name: 'Alpha', cls: 'first row' } };", "M.LIST = [['age1', Tx('First fire'), Tx('Kalimba and a hearth')]]; const ROWS = { a: { name: Tx('Alpha'), cls: 'first row' } };", 'parts.js');
to('a thing with parts is not a sentence, whatever it is handed to', "const keep = p => { me.sort = p; }; keep({ c: 'grip', w: 1 }); keep('small bird');", "const keep = p => { me.sort = p; }; keep({ c: 'grip', w: 1 }); keep(Tx('small bird'));", 'steps.js');
to('a field that is set later', "const call = { tit: 'blue tit' }; o.sort = call[o.kind]; o.kind = 'small bird';", "const call = { tit: Tx('blue tit') }; o.sort = call[o.kind]; o.kind = 'small bird';", 'steps.js');
to('a list that is filled bit by bit', "const N = []; N.push(['Longest day', `${d}, with ${t} on the clock.`]); x = N.map(([h, t]) => `<h4>${h}</h4><p>${t}</p>`).join('');", "const N = []; N.push([Tx('Longest day'), Tx`${d}, with ${t} on the clock.`]); x = N.map(([h, t]) => Tx`<h4>${h}</h4><p>${t}</p>`).join('');");
to('a value turned into text first', "const names = (o.names || ['The village']).map(n => String(n).replace(/</g, '')); el.innerHTML = `<b>${names[0]}</b>`;", "const names = (o.names || [Tx('The village')]).map(n => String(n).replace(/</g, '')); el.innerHTML = Tx`<b>${names[0]}</b>`;");
to('a notice from the device', "X.notify = (t, b) => { if (sw) sw.showNotification(t, { body: b, tag: 'deedholm' }); else new Notification(t, { body: b }); }; X.notify('Rest over', 'Time for the next set.');", "X.notify = (t, b) => { if (sw) sw.showNotification(t, { body: b, tag: 'deedholm' }); else new Notification(t, { body: b }); }; X.notify(Tx('Rest over'), Tx('Time for the next set.'));");

/* sentences made of pieces */
to('pieces joined with + become one sentence', "toast('After ' + name + '.');", 'toast(Tx`After ${name}.`);');
to('a sum before the words stays a sum', "toast(a + b + ' logs for ' + name);", 'toast(Tx`${a + b} logs for ${name}`);');
to('quotes and signs survive the change', "toast('It\\'s ' + n + ' `logs` for ${you}');", "toast(Tx`It\\'s ${n} \\`logs\\` for \\${you}`);");
to('HTML joined with +', "el.innerHTML = '<b>' + name + '</b> is here';", 'el.innerHTML = Tx`<b>${name}</b> is here`;');
to('a list in a sentence', "x = `<p>${names.join(', ')}</p>`;", 'x = Tx`<p>${Lang.join(names)}</p>`;');
to('a list with and', "x = `<p>${names.map(esc).join(' and ')}</p>`;", "x = Tx`<p>${Lang.join(names.map(esc), 'and')}</p>`;");
to('a list that is not shown keeps its commas', "key = parts.join(', ');", "key = parts.join(', ');");
to('counting', "x = `<p>${plural(n, 'day')} left</p>`;", "x = Tx`<p>${Tx.n(n, '{n} day', '{n} days')} left</p>`;");
to('small letters inside a sentence', 'x = `<p>More ${G.GOODS[k].name.toLowerCase()}</p>`;', 'x = Tx`<p>More ${Lang.low(G.GOODS[k].name)}</p>`;');
to('small letters for comparing stay', 'if (CARDIO[s.a.toLowerCase()]) go();', 'if (CARDIO[s.a.toLowerCase()]) go();');
to('dates in the language', "x = d.toLocaleDateString('en-GB', { day: 'numeric' }); y = n.toLocaleString('en-GB');", "x = d.toLocaleDateString(Lang.loc, { day: 'numeric' }); y = n.toLocaleString(Lang.loc);");

/* what is never marked */
to('a compared word', "if (kind === 'Push day') toast('Push day');", "if (kind === 'Push day') toast(Tx('Push day'));");
to('what is already marked', "toast(Tx('Saved')); x = Tx`<p>${ok ? Tx('Yes') : 'No'}</p>`; y = Tx.n(n, '{n} day', '{n} days');", "toast(Tx('Saved')); x = Tx`<p>${ok ? Tx('Yes') : Tx('No')}</p>`; y = Tx.n(n, '{n} day', '{n} days');");
to('a file the notes leave out', "toast('Only for the maker');", "toast('Only for the maker');", 'dev.js');

/* what a person has to decide */
left('words that go nowhere known are reported', "const note = 'kept by the oil'; keep(note);", 'kept by the oil');
left('a single word with a capital too', "const k = 'Barrage'; keep(k);", 'Barrage');
left('a unit glued to a value that goes somewhere else', "X.far = v => v + ' km';", ' km');
left('… also in a template', 'X.far = v => `${v} km`;', '\u00a7 km');
left('… and in front of the value', "X.far = v => 'Level ' + v;", 'Level ');
left('… but not when it is for the code', "el.className = 'fly ' + c; el.className = `actor ${s} in`; $('#a ' + s); k = 'news' + w; r = rng('sail' + t);", '');
left('names for the code are not reported', "'use strict'; el.className = 'btn main'; el.addEventListener('click', f); $('#sheet .row'); ctx.font = '600 12px Menlo, monospace'; localStorage.getItem('deedholm.v1'); el.classList.add('lit up'); const k = 'brawn', u = 'sound/voices.js', c = '#14303a';", '');
left('a plain sentence with a full stop is marked without asking', "const why = 'That name is taken.'; keep(why);", '');
left('words with capitals but no full stop are asked about', "const chords = 'Cm Cm Ab7 G7 Fm Cm Ddim G7'; keep(chords);", 'Cm Cm Ab7 G7 Fm Cm Ddim G7');
to('… and are left as they are', "const chords = 'Cm Cm Ab7 G7 Fm Cm Ddim G7'; keep(chords);", "const chords = 'Cm Cm Ab7 G7 Fm Cm Ddim G7'; keep(chords);");
to('… and so it is', "const why = 'That name is taken.'; keep(why);", "const why = Tx('That name is taken.'); keep(why);");
to('the notes can say a sentence is for players', "const k = 'rest day'; keep(k);", "const k = Tx('rest day'); keep(k);", 'yes.js');
left('a marked sentence is not reported', "toast('Pay sheet ready.');", '');
left('compared words, keys and messages for the maker are not reported', "if (a === 'Push day' || b.includes('Pull day')) console.warn('This went wrong'); throw new Error('Bad save file'); x = { 'Leg day': 1 };", '');
left('the notes can say a sentence is not for players', "const note = 'Not for players at all'; keep(note);", '');
left('a whole file of tables is not reported', "const B = { home: { name: 'Home', blurb: 'A place to sleep.' } };", '', 'data.js');
left('a table of words that are drawn is not reported, the rest of its file is', "const ART = ['the fire stays lit', 'the doors open wide']; const other = 'something else to say'; keep(other);", 'something else to say', 'rooms.js');
left('a named table is not reported, the rest of its file is', "const SCENES = { a: [['you', 'sad', 'Hello there, friend.']] }; const other = 'something else to say'; keep(other);", 'something else to say', 'story.js');
{ const r = run("const DONE = 'All done'; el.textContent = DONE; if (state === DONE) go();"); is('a word that is shown and also compared is pointed out', r.clash.map(c => c.text).join(' | '), 'All done'); }
{ const r = run("const box = (v, lab) => `<label aria-label=\"${lab === 'sec' ? 'seconds' : lab}\"><span>${lab}</span></label>`; x = box(1, t ? 'sec' : 'reps');"); is('a word that is shown, and compared somewhere else in the file', r.clash.map(c => c.text).join(' | '), 'sec'); }
{ const r = run("x = list.map(s => `<button data-v=\"${s}\">${s}</button>`).join('');"); is('the same value inside a tag and in the words', r.clash.map(c => c.text).join(' | '), 's'); }
{ const r = run("x = list.map(r => `<button data-n=\"${esc(r.name)}\">${esc(r.name)}</button>`).join('');"); is('the same, when the value is a part of something', r.clash.map(c => c.text).join(' | '), 'r.name'); }
{ const r = run("x = list.map(r => `<button data-n=\"${esc(r.name)}\">${esc(r.name)}</button>`).join('');", 'looked.js'); is('a person has looked at it: the notes say so', r.clash.length, 0); }
{ const r = run("x = `<b title=\"${name}\">${name}</b>`;"); is('a tip is words too, so the same value in both is fine', r.clash.length, 0); }

/* what was handed to the language's own helpers by hand is followed too, so that a second run finds the words added since */
to('words in a list that is joined by hand', "x = `<p>${Lang.join([rate ? `${t} at ${r} an hour` : t, paid ? '' : 'no rate set'])}</p>`;", "x = Tx`<p>${Lang.join([rate ? Tx`${t} at ${r} an hour` : t, paid ? '' : Tx('no rate set')])}</p>`;");
to('a list joined by hand with and', "el.textContent = Lang.join(hurt.map(b => b.ok ? 'the wall' : b.name), 'and');", "el.textContent = Lang.join(hurt.map(b => b.ok ? Tx('the wall') : b.name), 'and');");
to('a name made small by hand', "x = `<p>${Lang.low(ok ? 'Timber' : name)} is here</p>`;", "x = Tx`<p>${Lang.low(ok ? Tx('Timber') : name)} is here</p>`;");
to('a value of a counted sentence', "x = `<p>${Tx.n(n, '{0}: {n} hour', '{0}: {n} hours', who || 'Nobody')}</p>`;", "x = Tx`<p>${Tx.n(n, '{0}: {n} hour', '{0}: {n} hours', who || Tx('Nobody'))}</p>`;");
to('the two forms of a counted sentence are left as they are', "toast(Tx.n(n, 'One day left', '{n} days left'));", "toast(Tx.n(n, 'One day left', '{n} days left'));");

console.log(`${n} checks, ${bad} wrong.`); process.exit(bad ? 1 : 0);
