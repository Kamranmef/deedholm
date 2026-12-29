/* Makes the installed app work with no connection. Bump VERSION when you change any file. */
const VERSION = 'deedholm-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/grenze.woff2', 'fonts/figtree.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'lib/three.min.js', 'js/content.js', 'js/rules.js', 'js/models.js', 'js/world.js', 'js/store.js', 'js/ui.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('deedholm-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
