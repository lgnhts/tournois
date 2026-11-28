/* Service worker HBC Tournois.
   Il charge toujours la dernière version en ligne, et utilise la copie gardée en mémoire s'il n'y a pas de réseau. */
const CACHE = 'hbc-v1';
const FICHIERS = ['./', './index.html', './manifest.json',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Supabase (connexion, chat) : toujours en direct, jamais en mémoire
  if (url.hostname.endsWith('supabase.co')) return;

  // Bibliothèques externes (scripts, styles, polices) : on garde une copie
  if (url.origin !== self.location.origin) {
    if (!['script', 'style', 'font'].includes(req.destination)) return;
    e.respondWith(
      caches.match(req).then(r => r || fetch(req).then(rep => {
        if (rep && (rep.ok || rep.type === 'opaque')) {
          const copie = rep.clone();
          caches.open(CACHE).then(c => c.put(req, copie));
        }
        return rep;
      }))
    );
    return;
  }

  // Fichiers de l'appli : le réseau d'abord, la copie si on est hors ligne
  e.respondWith(
    fetch(req).then(rep => {
      if (rep && rep.ok) {
        const copie = rep.clone();
        caches.open(CACHE).then(c => c.put(req, copie));
      }
      return rep;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
    )
  );
});
