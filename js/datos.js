/* datos.js — carga del banco de preguntas y selección de la ronda.
 * El banco es un archivo estático del propio sitio: no se pide nada a nadie más.
 */

const RUTA_BANCO = 'datos/preguntas.json';

/** Niveles que entran según el ambiente elegido. */
const NIVELES_POR_AMBIENTE = {
  risas: [1],
  conocernos: [2, 3],
  mezcla: [1, 2, 3],
};

export async function cargarBanco() {
  const respuesta = await fetch(RUTA_BANCO, { cache: 'no-cache' });
  if (!respuesta.ok) throw new Error(`No se pudo leer el banco (${respuesta.status})`);
  const datos = await respuesta.json();
  if (!Array.isArray(datos?.preguntas) || datos.preguntas.length === 0) {
    throw new Error('El banco de preguntas está vacío');
  }
  return datos.preguntas;
}

/**
 * Deja solo las preguntas que encajan con el ambiente.
 * Las picantes son una categoría aparte: solo entran si se activan,
 * y entonces entran con cualquier ambiente.
 */
export function filtrar(preguntas, { ambiente, picante }) {
  const niveles = NIVELES_POR_AMBIENTE[ambiente] ?? NIVELES_POR_AMBIENTE.mezcla;
  return preguntas.filter((p) => {
    if (p.categoria === 'picante') return picante === true;
    return niveles.includes(p.nivel);
  });
}

/** Baraja una copia del array con el generador aleatorio del navegador. */
export function barajar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = aleatorioHasta(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function aleatorioHasta(n) {
  if (globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    const limite = Math.floor(0xffffffff / n) * n;
    let v;
    do {
      crypto.getRandomValues(buf);
      v = buf[0];
    } while (v >= limite);
    return v % n;
  }
  return Math.floor(Math.random() * n);
}

/**
 * Elige n preguntas dando prioridad a las que no se han visto nunca.
 * Devuelve también si ha hecho falta reciclar preguntas antiguas.
 */
export function elegir(pool, n, vistas) {
  const nuevas = barajar(pool.filter((p) => !vistas.has(p.id)));
  if (nuevas.length >= n) return { preguntas: nuevas.slice(0, n), reciclado: false };

  const repetidas = barajar(pool.filter((p) => vistas.has(p.id)));
  const seleccion = [...nuevas, ...repetidas.slice(0, n - nuevas.length)];
  return { preguntas: barajar(seleccion), reciclado: seleccion.length > nuevas.length };
}
