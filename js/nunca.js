/* nunca.js — las reglas del modo «Yo nunca he…». Sin DOM y sin almacenamiento.
 *
 * Cómo funciona: se lee una frase y cada persona confiesa en secreto si lo ha
 * hecho o no. Al revelar se ven las dos respuestas a la vez.
 *
 * Igual que en el otro modo, una partida nunca guarda las respuestas: solo
 * lleva la cuenta de cuántas cosas ha confesado cada quien y de en cuántas
 * frases han coincidido.
 */

export const DURACIONES = Object.freeze({ rapida: 6, normal: 10, larga: 20 });

/** Las dos respuestas posibles. El índice 0 es «lo he hecho». */
export const OPCIONES = Object.freeze(['Lo he hecho', 'Nunca lo he hecho']);
export const HECHO = 0;
export const NUNCA = 1;

/** Completa la frase para enseñarla en pantalla. */
export function fraseCompleta(frase) {
  return `Yo nunca he ${String(frase?.texto ?? '').trim()}`;
}

/** Texto corto de una respuesta, para las tarjetas de la revelación. */
export function textoRespuesta(valor) {
  if (valor == null) return '—';
  return Number(valor) === HECHO ? 'Lo he hecho' : 'Nunca';
}

export function crearPartida(frases, nombres) {
  return {
    frases,
    nombres: [...nombres],
    indice: 0,
    confesiones: [0, 0],   // cuántas cosas ha reconocido cada persona
    coincidencias: 0,      // en cuántas frases han contestado lo mismo
    rondas: [],            // solo { coinciden }
    terminada: false,
  };
}

export const fraseActual = (partida) => partida.frases[partida.indice] ?? null;

/** Quien confiesa primero en la ronda actual. Se alterna cada frase. */
export const primero = (partida) => partida.indice % 2;

/** Quien confiesa en segundo lugar. */
export const segundo = (partida) => (partida.indice + 1) % 2;

export const totalRondas = (partida) => partida.frases.length;

/**
 * Cierra la ronda. Recibe las dos respuestas, apunta los totales y las olvida:
 * en la partida solo queda si coincidieron.
 */
export function anotarRonda(partida, respuestaPrimero, respuestaSegundo) {
  const quienPrimero = primero(partida);
  const quienSegundo = segundo(partida);
  if (Number(respuestaPrimero) === HECHO) partida.confesiones[quienPrimero] += 1;
  if (Number(respuestaSegundo) === HECHO) partida.confesiones[quienSegundo] += 1;
  const coinciden = Number(respuestaPrimero) === Number(respuestaSegundo);
  if (coinciden) partida.coincidencias += 1;
  partida.rondas.push({ coinciden });
  return coinciden;
}

/** Pasa a la siguiente frase. Devuelve true si la partida ha terminado. */
export function avanzar(partida) {
  partida.indice += 1;
  partida.terminada = partida.indice >= partida.frases.length;
  return partida.terminada;
}

/** Qué se dice al revelar las dos respuestas de una ronda. */
export function veredictoRonda(respuestaA, respuestaB, nombreA, nombreB) {
  const a = Number(respuestaA);
  const b = Number(respuestaB);
  if (a === HECHO && b === HECHO) return { clase: 'bien', texto: 'Los dos. Vaya par.' };
  if (a === NUNCA && b === NUNCA) return { clase: 'bien', texto: 'Ninguno de los dos. Queda pendiente.' };
  return { clase: 'casi', texto: `Solo ${a === HECHO ? nombreA : nombreB}.` };
}

/** Resultado final: confesiones de cada quien, coincidencias y sintonía. */
export function resultado(partida) {
  const total = partida.frases.length;
  const sintonia = total === 0 ? 0 : Math.round((partida.coincidencias / total) * 100);
  let masAtrevido = null;
  if (partida.confesiones[0] > partida.confesiones[1]) masAtrevido = 0;
  else if (partida.confesiones[1] > partida.confesiones[0]) masAtrevido = 1;
  return {
    confesiones: [...partida.confesiones],
    coincidencias: partida.coincidencias,
    total,
    sintonia,
    masAtrevido,
  };
}

/** Frase grande del resumen, según lo parecidas que sean las dos vidas. */
export function veredictoFinal(sintonia) {
  if (sintonia >= 90) return 'Dos vidas calcadas';
  if (sintonia >= 70) return 'Casi la misma vida';
  if (sintonia >= 50) return 'Más en común que diferencias';
  if (sintonia >= 30) return 'Dos vidas muy distintas';
  return 'Nada que ver';
}
