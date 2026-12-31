/* Fixa: service worker mínimo, para poder instalar Fixa como app.
   Solo muestra una página "Sin conexión" cuando no hay internet.
   No guarda la app en caché: siempre se carga la versión más nueva de fixaapp.cl,
   y todo lo demás (Firebase, Webpay, Didit, imágenes) va directo a internet. */
const CACHE = 'fixa-offline-v1', OFFLINE = '/offline.html';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  // El ícono de la página "Sin conexión": se usa la copia guardada solo si no hay internet
  if (new URL(r.url).pathname === '/icon-192.png') { e.respondWith(fetch(r).catch(() => caches.match('/icon-192.png'))); return; }
  // Solo las páginas que se abren (navegación). Lo demás no se toca.
  if (r.mode !== 'navigate') return;
  e.respondWith(fetch(r).catch(() => caches.match(OFFLINE)));
});
