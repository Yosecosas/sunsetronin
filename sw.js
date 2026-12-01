// Service worker de Ronin del Atardecer
// Estrategia: SIEMPRE se intenta descargar de internet primero (sin caché del navegador).
// La copia guardada solo se usa si no hay conexión.
const CACHE = 'ronin-v11';
const FONTS = 'ronin-fonts-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalación: guarda una copia fresca del juego para poder jugar sin conexión
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Activación: borra cachés antiguas y toma el control de inmediato
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes de Google: copia guardada si existe, y se actualiza en segundo plano
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS).then(cache =>
        cache.match(req).then(cached => {
          const fresh = fetch(req).then(res => {
            if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
            return res;
          }).catch(() => cached);
          return cached || fresh;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Archivos del juego: primero internet (saltándose la caché del navegador), después la copia guardada
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  event.respondWith(
    fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(key, copy));
        }
        return res;
      })
      .catch(() => caches.match(key).then(cached => cached || caches.match('./index.html')))
  );
});
