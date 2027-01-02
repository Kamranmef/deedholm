/* Makes the installed app work with no connection. Bump VERSION when you change any file.
   The file of a language (lang/) and the letters it needs (fonts/) are kept the first time they are asked for, so a player only ever fetches their own. */
const VERSION = 'deedholm-3.10.1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/lang.css', 'fonts/grenze.woff2', 'fonts/figtree.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'lib/three.min.js',
  ...['lang', 'move', 'clock', 'content', 'data', 'rules', 'clay', 'trees', 'models', 'bones', 'folk', 'habits', 'lawn', 'world', 'rooms', 'scenes', 'battle', 'cast', 'sound', 'music', 'fit', 'store', 'config', 'words', 'cloud', 'story', 'book', 'ui', 'screens', 'panels', 'journal', 'play', 'roads', 'marks', 'pets', 'birds', 'voyage', 'mod', 'pals', 'boot'].map(f => `js/${f}.js`),
  ...['folk', 'land', 'beasts', 'pets', 'birds', 'cast'].map(f => `models/${f}.js`), 'sound/voices.js', 'sound/place.js', 'privacy.html', 'terms.html'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('deedholm-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok && /\/(lib|lang|fonts)\//.test(u.pathname)) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); } return r; })));
});
