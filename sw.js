'use strict';
/* Service worker: fa funzionare il sito anche senza rete.
   File del sito: prima la rete (così gli aggiornamenti arrivano subito), se manca si usa la copia salvata.
   Librerie e caratteri esterni: copia salvata, aggiornata in sottofondo.
   Le chiamate ai servizi (Drive, luoghi, strade, cambi, tessere della mappa) non vengono toccate. */
const CACHE = 'viaggi-v15';
const CORE = ['./', 'index.html', 'config.js', 'core.js', 'flights.js', 'calc.js', 'editor.js', 'views.js', 'templates.js', 'main.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
  } else if (/cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(u.host)) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
