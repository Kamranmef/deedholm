/* Makes the installed app work with no connection. Bump VERSION when you change any file. */
const VERSION = 'deedholm-3.10.1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/grenze.woff2', 'fonts/figtree.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'lib/three.min.js',
  ...['move', 'clock', 'content', 'data', 'rules', 'clay', 'trees', 'models', 'bones', 'folk', 'habits', 'lawn', 'world', 'rooms', 'scenes', 'battle', 'cast', 'sound', 'music', 'fit', 'store', 'config', 'words', 'cloud', 'story', 'book', 'ui', 'screens', 'panels', 'journal', 'plan', 'play', 'roads', 'marks', 'pets', 'birds', 'voyage', 'mod', 'pals', 'keys', 'care', 'boot'].map(f => `js/${f}.js`),
  ...['folk', 'land', 'beasts', 'pets', 'birds', 'cast'].map(f => `models/${f}.js`), 'sound/voices.js', 'sound/place.js', 'privacy.html', 'terms.html'];
/* 'no-cache' asks the server about every file, so nothing stale gets in, but a file the browser already holds and that has not changed is not fetched a second time.
   On a first visit that halves what comes over the line, and a new version only fetches the files that changed. */
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('deedholm-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok && u.pathname.includes('/lib/')) { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); } return r; })));
});
/* A tap on a note from the game (a rest that is over, the end of a Pomodoro) brings the game to the front, or opens it if it was closed.
   Without this, a tap on a note that was shown through the worker did not bring the game back. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(c => c.url.startsWith(self.registration.scope) && 'focus' in c); return c ? c.focus() : self.clients.openWindow(self.registration.scope); }).catch(() => { }));
});
