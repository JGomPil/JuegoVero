/* reparar.js — saca al navegador de una versión vieja que se ha quedado pegada.
 *
 * Desregistra el service worker, borra sus cachés y vuelve a abrir el juego con
 * una dirección nueva, para que no pueda servir nada antiguo. No toca lo que se
 * guarda en el móvil (ajustes, preguntas vistas y récord): eso vive en
 * localStorage y se borra desde la propia pantalla de inicio.
 */

const boton = document.getElementById('btn-reparar');
const estado = document.getElementById('estado');

function contar(texto) {
  estado.textContent = texto;
}

async function reparar() {
  boton.disabled = true;
  contar('Limpiando…');

  let trabajadores = 0;
  let cajas = 0;

  try {
    if ('serviceWorker' in navigator) {
      const registros = await navigator.serviceWorker.getRegistrations();
      for (const registro of registros) {
        if (await registro.unregister()) trabajadores += 1;
      }
    }
  } catch { /* si no se puede, seguimos con las cachés */ }

  try {
    if ('caches' in window) {
      const claves = await caches.keys();
      for (const clave of claves) {
        if (await caches.delete(clave)) cajas += 1;
      }
    }
  } catch { /* nada que borrar */ }

  contar(`Listo: ${trabajadores} instalación(es) y ${cajas} copia(s) borradas. Abriendo el juego…`);

  // Dirección distinta en cada intento: así ni el navegador ni una caché vieja
  // pueden devolver el index.html de antes.
  setTimeout(() => {
    location.replace(`index.html?nuevo=${Date.now()}`);
  }, 700);
}

boton.addEventListener('click', reparar);
