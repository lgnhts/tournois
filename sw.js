var CACHE = 'hbc-tournois-v5';
var FICHIERS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FICHIERS).catch(function () {});
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Réseau d'abord (toujours la dernière version), cache si hors ligne
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok) {
      var copie = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copie); });
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (r) { return r || caches.match('./index.html'); });
  }));
});

// Notification reçue (appli fermée)
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; }
  catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  var salon = d.salon || (d.data && d.data.salon) || 'general';
  e.waitUntil(self.registration.showNotification(d.title || 'HBC Grand-Fort-Philippe', {
    body: d.body || 'Nouveau message',
    icon: d.icon || 'apple-touch-icon.png',
    badge: 'apple-touch-icon.png',
    tag: 'hbc-' + salon,
    renotify: true,
    data: { salon: salon }
  }));
});

// Clic sur la notification : ouvre la discussion sur le bon salon
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var salon = (event.notification.data && event.notification.data.salon) || 'general';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) {
        list[i].postMessage({ type: 'hbc6-salon', salon: salon });
        return list[i].focus();
      }
    }
    return clients.openWindow('./?salon=' + encodeURIComponent(salon));
  }));
});
