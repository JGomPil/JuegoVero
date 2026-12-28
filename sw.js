/* sw.js — service worker: hace que el juego funcione sin conexión.
 *
 * Solo guarda los archivos del propio juego y nunca intercepta otra cosa.
 * No envía nada a ningún sitio: no hay red que valga más allá de este sitio.
 *
 * Estrategia: red primero con un tiempo máximo corto, y la caché como red de
 * seguridad. Así nunca se mezcla un index.html nuevo con un JavaScript viejo
 * (eso dejaba botones que no respondían al actualizar), y sin conexión sigue
 * funcionando igual.
 */

const VERSION = 'cmc-v4';
const ESPERA_MAXIMA = 2500;
const ARCHIVOS = [
  './',
  'index.html',
  'reparar.html',
  'css/estilos.css',
  'js/app.js',
  'js/ui.js',
  'js/juego.js',
  'js/nunca.js',
  'js/datos.js',
  'js/almacen.js',
  'js/reparar.js',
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

  evento.respondWith(responder(peticion));
});

/** Intenta la red; si tarda demasiado o falla, tira de lo guardado. */
async function responder(peticion) {
  const cache = await caches.open(VERSION);
  try {
    const red = await conTiempo(fetch(peticion), ESPERA_MAXIMA);
    if (red.ok) cache.put(peticion, red.clone()).catch(() => {});
    return red;
  } catch {
    const guardado = await cache.match(peticion, { ignoreSearch: true });
    if (guardado) return guardado;
    if (peticion.mode === 'navigate') {
      const portada = await cache.match('index.html');
      if (portada) return portada;
    }
    return new Response('Sin conexión y sin copia guardada.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

function conTiempo(promesa, ms) {
  return new Promise((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error('la red tarda demasiado')), ms);
    promesa.then(
      (valor) => { clearTimeout(reloj); resolver(valor); },
      (error) => { clearTimeout(reloj); rechazar(error); },
    );
  });
}
