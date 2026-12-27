/* juego.js — las reglas. Sin DOM y sin almacenamiento: solo lógica.
 *
 * Importante para la privacidad: una partida nunca guarda las respuestas.
 * Solo lleva la cuenta de los puntos de cada ronda.
 */

export const DURACIONES = Object.freeze({ rapida: 6, normal: 10, larga: 20 });

export const PUNTOS_ACIERTO = 2;
export const PUNTOS_CASI = 1;   // solo en las escalas, al fallar por uno
export const PUNTOS_FALLO = 0;

export const NOMBRES_POR_DEFECTO = Object.freeze(['Jugador 1', 'Jugador 2']);

/** Limpia y recorta un nombre escrito a mano. Vacío → nombre por defecto. */
export function normalizarNombre(valor, indice) {
  const limpio = String(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
  return limpio || NOMBRES_POR_DEFECTO[indice];
}

/** Sustituye {nombre} en el texto de una pregunta. */
export function conNombre(texto, nombre) {
  return String(texto).replaceAll('{nombre}', nombre);
}

/** Puntos máximos que puede sumar la pareja en una partida. */
export function puntosMaximos(numPreguntas) {
  return numPreguntas * PUNTOS_ACIERTO;
}

/**
 * Crea una partida.
 * @param {object[]} preguntas  preguntas ya elegidas, en orden
 * @param {string[]} nombres    [nombre1, nombre2]
 */
export function crearPartida(preguntas, nombres) {
  return {
    preguntas,
    nombres: [...nombres],
    indice: 0,
    puntos: [0, 0],
    rondas: [],        // solo { protagonista, adivino, puntos }
    terminada: false,
  };
}

export const preguntaActual = (partida) => partida.preguntas[partida.indice] ?? null;

/** Quien responde en secreto en la ronda actual. Se alterna cada pregunta. */
export const protagonista = (partida) => partida.indice % 2;

/** Quien tiene que adivinar en la ronda actual. */
export const adivino = (partida) => (partida.indice + 1) % 2;

export const totalRondas = (partida) => partida.preguntas.length;

/**
 * Calcula los puntos de una ronda.
 * Opciones y "esto o aquello": acertar vale 2, fallar 0.
 * Escala: clavarlo vale 2 y fallar por uno vale 1.
 */
export function puntuar(pregunta, respuesta, adivinanza) {
  if (respuesta == null || adivinanza == null) return PUNTOS_FALLO;
  if (pregunta.tipo === 'escala') {
    const distancia = Math.abs(Number(respuesta) - Number(adivinanza));
    if (distancia === 0) return PUNTOS_ACIERTO;
    if (distancia === 1) return PUNTOS_CASI;
    return PUNTOS_FALLO;
  }
  return Number(respuesta) === Number(adivinanza) ? PUNTOS_ACIERTO : PUNTOS_FALLO;
}

/**
 * Cierra la ronda actual sumando puntos a quien adivinaba.
 * Recibe los puntos ya calculados: la partida no llega a ver las respuestas.
 */
export function anotarRonda(partida, puntos) {
  const quienAdivina = adivino(partida);
  partida.puntos[quienAdivina] += puntos;
  partida.rondas.push({
    protagonista: protagonista(partida),
    adivino: quienAdivina,
    puntos,
  });
  return partida;
}

/** Pasa a la siguiente pregunta. Devuelve true si la partida ha terminado. */
export function avanzar(partida) {
  partida.indice += 1;
  partida.terminada = partida.indice >= partida.preguntas.length;
  return partida.terminada;
}

/** Texto de la escala de una respuesta, para la revelación. */
export function textoRespuesta(pregunta, valor) {
  if (valor == null) return '—';
  if (pregunta.tipo === 'escala') return `${valor} de 10`;
  return pregunta.opciones?.[valor] ?? '—';
}

/** Resultado final: puntos, porcentaje de aciertos y quién gana. */
export function resultado(partida) {
  const total = partida.puntos[0] + partida.puntos[1];
  const maximo = puntosMaximos(partida.preguntas.length);
  const porcentaje = maximo === 0 ? 0 : Math.round((total / maximo) * 100);
  let ganador = null;
  if (partida.puntos[0] > partida.puntos[1]) ganador = 0;
  else if (partida.puntos[1] > partida.puntos[0]) ganador = 1;
  return { puntos: [...partida.puntos], total, maximo, porcentaje, ganador };
}

/** Frase para el resumen según lo bien que se conocen. */
export function veredictoFinal(porcentaje) {
  if (porcentaje >= 90) return 'Dais un poco de miedo.';
  if (porcentaje >= 70) return 'Os conocéis de sobra.';
  if (porcentaje >= 50) return 'Vais bien, pero queda cuerda.';
  if (porcentaje >= 30) return 'Hay sorpresas por descubrir.';
  return 'Toca empezar a preguntar más.';
}
