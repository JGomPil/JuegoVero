/* almacen.js — lo único que este juego guarda en el móvil.
 *
 * Se guardan tres cosas y nada más:
 *   - los ajustes de la partida (duración, ambiente, picante),
 *   - los identificadores de las preguntas ya vistas, para no repetirlas,
 *   - el récord, como porcentaje de aciertos.
 *
 * Nunca se guardan respuestas ni nombres. Si el navegador no deja escribir
 * (modo privado de Safari, por ejemplo), el juego funciona igual sin memoria.
 */

const CLAVE_AJUSTES = 'cmc.ajustes';
const CLAVE_VISTAS = 'cmc.vistas';
const CLAVE_RECORD = 'cmc.record';
const MAX_VISTAS = 1000;

export const AJUSTES_POR_DEFECTO = Object.freeze({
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

export function leerAjustes() {
  const guardado = leer(CLAVE_AJUSTES) ?? {};
  const duracion = ['rapida', 'normal', 'larga'].includes(guardado.duracion)
    ? guardado.duracion : AJUSTES_POR_DEFECTO.duracion;
  const ambiente = ['risas', 'conocernos', 'mezcla'].includes(guardado.ambiente)
    ? guardado.ambiente : AJUSTES_POR_DEFECTO.ambiente;
  return { duracion, ambiente, picante: guardado.picante === true };
}

export function guardarAjustes({ duracion, ambiente, picante }) {
  escribir(CLAVE_AJUSTES, { duracion, ambiente, picante: picante === true });
}

export function leerVistas() {
  const guardado = leer(CLAVE_VISTAS);
  return new Set(Array.isArray(guardado) ? guardado.filter((x) => typeof x === 'string') : []);
}

/** Añade identificadores de preguntas ya jugadas. Solo ids, nunca respuestas. */
export function anadirVistas(ids) {
  if (!ids?.length) return;
  const vistas = leerVistas();
  for (const id of ids) vistas.add(id);
  let lista = [...vistas];
  if (lista.length > MAX_VISTAS) lista = lista.slice(lista.length - MAX_VISTAS);
  escribir(CLAVE_VISTAS, lista);
}

/** Quita de las vistas los ids indicados (se usa al reciclar el banco). */
export function olvidarVistas(ids) {
  if (!ids?.length) return;
  const vistas = leerVistas();
  for (const id of ids) vistas.delete(id);
  escribir(CLAVE_VISTAS, [...vistas]);
}

export function leerRecord() {
  const guardado = leer(CLAVE_RECORD);
  if (!guardado || typeof guardado.porcentaje !== 'number') return null;
  return {
    porcentaje: Math.max(0, Math.min(100, Math.round(guardado.porcentaje))),
    preguntas: Number.isInteger(guardado.preguntas) ? guardado.preguntas : 0,
  };
}

/** Guarda el récord solo si mejora al anterior. Devuelve true si era récord. */
export function guardarRecordSiMejora(porcentaje, preguntas) {
  const actual = leerRecord();
  if (actual && actual.porcentaje >= porcentaje) return false;
  return escribir(CLAVE_RECORD, { porcentaje: Math.round(porcentaje), preguntas });
}

export function borrarTodo() {
  try {
    for (const clave of [CLAVE_AJUSTES, CLAVE_VISTAS, CLAVE_RECORD]) localStorage.removeItem(clave);
    return true;
  } catch {
    return false;
  }
}
