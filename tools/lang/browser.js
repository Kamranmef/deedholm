/* node tools/lang/browser.js : the languages in a real browser.
   It needs Playwright (npm install playwright), so it is not one of the automatic checks: run it by hand after
   changing js/lang.js, the start of the game, or the way a language is chosen. It serves the game itself. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..'), ONLY = process.argv[2] || '';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
});
const FA = { 'Choose your language': 'زبانت را انتخاب کن', 'Build': 'بساز', 'Settings': 'تنظیمات' };
let n = 0, bad = 0; const is = (what, got, want) => { n++; if (got === want) return; bad++; console.log('WRONG  ' + what + '\n       got   ' + JSON.stringify(got) + '\n       want  ' + JSON.stringify(want)); };
const checks = [], check = (name, f) => { if (name.includes(ONLY)) checks.push([name, f]); };
const page = () => [document.documentElement.lang, document.documentElement.dir, Lang.code, document.querySelector('#langAsk') ? 'asks' : 'goes on', document.querySelector('#boot [data-act=begin]') ? 'title' : 'waits'].join(' ');
const words = () => [[...document.querySelector('#nav [data-go=build]').childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.trim()).join(''), document.querySelector('[data-go=settings]').getAttribute('aria-label'), document.querySelector('#boot h1').textContent].join(' | ');

check('English: nothing is asked and the game starts as before', async open => { const p = await open('/'); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(page), 'en-GB ltr en goes on title'); is('the words', await p.evaluate(words), 'Build | Settings | Deedholm'); });
check('the made-up language marks the words of the page itself', async open => { const p = await open('/?lang=xx'); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(page), 'en ltr xx goes on title'); is('the words', /^⟦.+⟧ \| ⟦.+⟧ \| Deedholm$/.test(await p.evaluate(words)), true); });
check('the right-to-left made-up language turns the page round', async open => { const p = await open('/?lang=xr'); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(page), 'en rtl xr goes on title'); });
check('a language that does not exist: the game starts in English', async open => { const p = await open('/?lang=constructor'); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(page) + ' ' + await p.evaluate(words), 'en-GB ltr en goes on title Build | Settings | Deedholm'); });
check('a language whose file is missing: the game starts in English', async open => { const p = await open('/?lang=de', { quiet: /lang\/de\.js|404/ }); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(() => Lang.code + ' ' + document.documentElement.dir), 'en ltr'); });
check('Chinese is marked as the simplified kind, for the right letters', async open => { const p = await open('/?lang=zh', { packs: { zh: { 'Build': '建造' } } }); await p.waitForSelector('#boot [data-act=begin]'); is('the page', await p.evaluate(page) + ' ' + await p.evaluate(words), 'zh-Hans ltr zh goes on title 建造 | Settings | Deedholm'); });
check('a second finished language: the first start asks, waits for the answer and keeps it', async open => {
  const p = await open('/', { live: ['fa'], packs: { fa: FA } }); await p.waitForSelector('#langAsk button');
  is('the page waits behind the question', await p.evaluate(page), 'en-GB ltr en asks waits'); is('the choices, the one showing first', (await p.$$eval('#langAsk button', l => l.map(b => b.textContent + (b.className ? '*' : '')))).join(' '), 'English* فارسی');
  await Promise.all([p.waitForNavigation(), p.click('#langAsk button[lang=fa]')]); await p.waitForSelector('#boot [data-act=begin]');
  is('after choosing Persian', await p.evaluate(page), 'fa rtl fa goes on title'); is('the words', await p.evaluate(words), 'بساز | تنظیمات | Deedholm'); is('the choice is kept', await p.evaluate(() => localStorage.getItem('deedholm.lang')), 'fa');
  await p.reload(); await p.waitForSelector('#boot [data-act=begin]'); is('the next start does not ask again', await p.evaluate(page), 'fa rtl fa goes on title');
  await Promise.all([p.waitForNavigation(), p.evaluate(() => Lang.set('en'))]); await p.waitForSelector('#boot [data-act=begin]'); is('and back to English', await p.evaluate(page) + ' ' + await p.evaluate(words), 'en-GB ltr en goes on title Build | Settings | Deedholm');
});
check('a device set to Persian gets Persian at once, and is still asked', async open => {
  const p = await open('/', { live: ['fa'], packs: { fa: FA }, locale: 'fa-IR' }); await p.waitForSelector('#langAsk button');
  is('the page', await p.evaluate(page), 'fa rtl fa asks waits'); is('the question', await p.$eval('#langAsk p', e => e.textContent), FA['Choose your language']); is('the choices', (await p.$$eval('#langAsk button', l => l.map(b => b.textContent + (b.className ? '*' : '')))).join(' '), 'فارسی* English');
  await p.click('#langAsk button[lang=fa]'); await p.waitForSelector('#boot [data-act=begin]'); is('choosing what is showing goes straight on', await p.evaluate(page) + ' ' + await p.evaluate(() => localStorage.getItem('deedholm.lang')), 'fa rtl fa goes on title fa');
});
check('the part that works with no connection still installs, with the language engine in it', async open => {
  const p = await open('/', { offline: true }); await p.waitForSelector('#boot [data-act=begin]');
  is('kept on the device', await p.evaluate(async () => { await navigator.serviceWorker.ready; const k = (await caches.keys()).find(x => x.startsWith('deedholm-')), c = await caches.open(k); return (await Promise.all(['js/lang.js', 'css/lang.css', 'js/boot.js', 'index.html'].map(f => c.match(f)))).map(Boolean).join(' '); }), 'true true true true');
});
check('a number box takes the digits of a Persian keyboard', async open => {
  const p = await open('/?lang=xx'); await p.waitForSelector('#boot [data-act=begin]');
  await p.evaluate(() => { const i = document.createElement('input'); i.type = 'number'; i.id = 'tryNumber'; i.style.cssText = 'position:fixed;top:0;left:0;z-index:999'; document.body.append(i); i.focus(); });
  await p.keyboard.type('۱۲٫۵'); is('what the box holds', await p.$eval('#tryNumber', e => e.value), '12.5');
});

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done)); const base = 'http://localhost:' + server.address().port, browser = await chromium.launch();
  /* two at a time: each page draws the island, and more of them at once starve each other */
  const one = async ([name, f]) => {
    const made = [], errors = [];
    const open = async (url, o = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: o.locale || 'en-GB', serviceWorkers: o.offline ? 'allow' : 'block' }); made.push(ctx); const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !(o.quiet && o.quiet.test(m.text()))) errors.push(m.text()); });
      /* a language is made "finished" for the length of one check, and given a small file of its own */
      if (o.live) await p.route('**/js/lang.js', async r => { let s = fs.readFileSync(path.join(ROOT, 'js/lang.js'), 'utf8'); for (const c of o.live) s = s.replace(new RegExp('(\\n  ' + c + ': \\{[^}]*)\\}'), '$1, live: 1 }'); r.fulfill({ contentType: 'text/javascript', body: s }); });
      for (const c in o.packs || {}) await p.route('**/lang/' + c + '.js', r => r.fulfill({ contentType: 'text/javascript', body: 'Lang.pack(' + JSON.stringify(c) + ', ' + JSON.stringify(o.packs[c]) + ');' }));
      await p.goto(base + url, { waitUntil: 'domcontentloaded' }); return p;
    };
    try { await f(open); is(name + ': nothing went wrong on the page', errors.join(' ; '), ''); } catch (e) { n++; bad++; console.log('WRONG  ' + name + '\n       ' + String(e).split('\n')[0] + (errors.length ? '\n       ' + errors.join(' ; ') : '')); }
    for (const c of made) await c.close();
  };
  const line = checks.slice(), worker = async () => { while (line.length) await one(line.shift()); }; await Promise.all([worker(), worker()]);
  await browser.close(); server.close(); console.log(`${n} checks in a real browser, ${bad} wrong.`); process.exit(bad ? 1 : 0);
})();
