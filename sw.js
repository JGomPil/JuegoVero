/* sw.js — service worker: hace que el juego funcione sin conexión.
 *
 * Solo guarda los archivos del propio juego y nunca intercepta otra cosa.
 * No envía nada a ningún sitio: no hay red que valga más allá de este sitio.
 */

const VERSION = 'cmc-v2';
const ARCHIVOS = [
  './',
  'index.html',
  'css/estilos.css',
  'js/app.js',
  'js/ui.js',
  'js/juego.js',
  'js/nunca.js',
  'js/datos.js',
  'js/almacen.js',
  'datos/preguntas.json',
  'datos/nunca.json',
  'manifest.webmanifest',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'iconos/icono-maskable-512.png',
  'iconos/apple-touch-icon.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;

  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;   // nada de otros dominios

  evento.respondWith(
    caches.match(peticion, { ignoreSearch: true }).then((guardado) => {
      if (guardado) {
        // Refresca en segundo plano para la próxima visita.
        fetch(peticion)
          .then((red) => { if (red.ok) caches.open(VERSION).then((c) => c.put(peticion, red.clone())); })
          .catch(() => {});
        return guardado;
      }
      return fetch(peticion)
        .then((red) => {
          if (red.ok) {
            const copia = red.clone();
            caches.open(VERSION).then((c) => c.put(peticion, copia));
          }
          return red;
        })
        .catch(() => caches.match('index.html'));
    })
  );
});
