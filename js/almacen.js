/* almacen.js — lo único que este juego guarda en el móvil.
 *
 * Se guardan tres cosas y nada más:
 *   - los ajustes de la partida (juego, duración, ambiente, picante),
 *   - los identificadores de las preguntas ya vistas, para no repetirlas,
 *   - el récord de cada juego, como porcentaje.
 *
 * Cada juego lleva sus propias vistas y su propio récord, en claves distintas.
 *
 * Nunca se guardan respuestas ni nombres. Si el navegador no deja escribir
 * (modo privado de Safari, por ejemplo), el juego funciona igual sin memoria.
 */

export const JUEGOS = Object.freeze(['conoces', 'nunca']);

const CLAVE_AJUSTES = 'cmc.ajustes';
const CLAVES_VISTAS = Object.freeze({ conoces: 'cmc.vistas', nunca: 'cmc.vistas.nunca' });
const CLAVES_RECORD = Object.freeze({ conoces: 'cmc.record', nunca: 'cmc.record.nunca' });
const MAX_VISTAS = 1000;

export const AJUSTES_POR_DEFECTO = Object.freeze({
  juego: 'conoces',
  duracion: 'normal',
  ambiente: 'mezcla',
  picante: false,
});

function leer(clave) {
  try {
    const bruto = localStorage.getItem(clave);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

function escribir(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

const claveVistas = (juego) => CLAVES_VISTAS[juego] ?? CLAVES_VISTAS.conoces;
const claveRecord = (juego) => CLAVES_RECORD[juego] ?? CLAVES_RECORD.conoces;

export function leerAjustes() {
  const guardado = leer(CLAVE_AJUSTES) ?? {};
  const juego = JUEGOS.includes(guardado.juego) ? guardado.juego : AJUSTES_POR_DEFECTO.juego;
  const duracion = ['rapida', 'normal', 'larga'].includes(guardado.duracion)
    ? guardado.duracion : AJUSTES_POR_DEFECTO.duracion;
  const ambiente = ['risas', 'conocernos', 'mezcla'].includes(guardado.ambiente)
    ? guardado.ambiente : AJUSTES_POR_DEFECTO.ambiente;
  return { juego, duracion, ambiente, picante: guardado.picante === true };
}

export function guardarAjustes({ juego, duracion, ambiente, picante }) {
  escribir(CLAVE_AJUSTES, {
    juego: JUEGOS.includes(juego) ? juego : AJUSTES_POR_DEFECTO.juego,
    duracion,
    ambiente,
    picante: picante === true,
  });
}

export function leerVistas(juego) {
  const guardado = leer(claveVistas(juego));
  return new Set(Array.isArray(guardado) ? guardado.filter((x) => typeof x === 'string') : []);
}

/** Añade identificadores de preguntas ya jugadas. Solo ids, nunca respuestas. */
export function anadirVistas(ids, juego) {
  if (!ids?.length) return;
  const vistas = leerVistas(juego);
  for (const id of ids) vistas.add(id);
  let lista = [...vistas];
  if (lista.length > MAX_VISTAS) lista = lista.slice(lista.length - MAX_VISTAS);
  escribir(claveVistas(juego), lista);
}

/** Quita de las vistas los ids indicados (se usa al reciclar el banco). */
export function olvidarVistas(ids, juego) {
  if (!ids?.length) return;
  const vistas = leerVistas(juego);
  for (const id of ids) vistas.delete(id);
  escribir(claveVistas(juego), [...vistas]);
}

export function leerRecord(juego) {
  const guardado = leer(claveRecord(juego));
  if (!guardado || typeof guardado.porcentaje !== 'number') return null;
  return {
    porcentaje: Math.max(0, Math.min(100, Math.round(guardado.porcentaje))),
    preguntas: Number.isInteger(guardado.preguntas) ? guardado.preguntas : 0,
  };
}

/** Guarda el récord solo si mejora al anterior. Devuelve true si era récord. */
export function guardarRecordSiMejora(porcentaje, preguntas, juego) {
  const actual = leerRecord(juego);
  if (actual && actual.porcentaje >= porcentaje) return false;
  return escribir(claveRecord(juego), { porcentaje: Math.round(porcentaje), preguntas });
}

export function borrarTodo() {
  try {
    const claves = [CLAVE_AJUSTES, ...Object.values(CLAVES_VISTAS), ...Object.values(CLAVES_RECORD)];
    for (const clave of claves) localStorage.removeItem(clave);
    return true;
  } catch {
    return false;
  }
}
