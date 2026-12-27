/* app.js — une las reglas con la pantalla.
 *
 * Privacidad: las dos respuestas de cada ronda viven en las dos variables de
 * abajo y en ningún sitio más. Se ponen a null en cuanto se pasa de pregunta,
 * al salir de la partida y al terminar. No se escriben en la URL, ni en la
 * consola, ni en el almacenamiento del móvil.
 */

import * as almacen from './almacen.js';
import * as datos from './datos.js';
import * as juego from './juego.js';
import * as ui from './ui.js';

let banco = null;
let ajustes = almacen.AJUSTES_POR_DEFECTO;
let partida = null;
let fase = 'inicio';

// ── Lo único secreto de todo el programa ──
let secreto = null;      // lo que ha contestado quien protagoniza
let adivinanza = null;   // lo que ha dicho quien adivina

function olvidarRespuestas() {
  secreto = null;
  adivinanza = null;
}

/* ───────── Arranque ───────── */

async function arrancar() {
  ajustes = almacen.leerAjustes();
  ui.pintarAjustes(ajustes);
  ui.pintarRecord(almacen.leerRecord());
  conectarTodo();

  try {
    banco = await datos.cargarBanco();
  } catch (error) {
    ui.pintarError(`${error.message}. Abre la página desde un servidor web, no con doble clic en el archivo.`);
    return;
  }
  ui.mostrar('p-inicio');
  registrarServicio();
}

function registrarServicio() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.register('sw.js').catch(() => { /* sin conexión offline, el juego sigue */ });
}

/* ───────── Conexiones de la interfaz ───────── */

function conectarTodo() {
  ui.conectarFichas('grp-duracion', (v) => { ajustes = { ...ajustes, duracion: v }; almacen.guardarAjustes(ajustes); });
  ui.conectarFichas('grp-ambiente', (v) => { ajustes = { ...ajustes, ambiente: v }; almacen.guardarAjustes(ajustes); });

  ui.el('chk-picante').addEventListener('change', (e) => {
    ajustes = { ...ajustes, picante: e.target.checked };
    almacen.guardarAjustes(ajustes);
  });

  ui.el('btn-jugar-ya').addEventListener('click', () => {
    empezarPartida({ ...ajustes, duracion: 'normal', ambiente: 'mezcla' });
  });
  ui.el('btn-empezar').addEventListener('click', () => empezarPartida(ajustes));

  ui.el('btn-borrar').addEventListener('click', () => {
    const bien = almacen.borrarTodo();
    ajustes = almacen.AJUSTES_POR_DEFECTO;
    ui.pintarAjustes(ajustes);
    ui.pintarRecord(null);
    ui.el('nombre1').value = '';
    ui.el('nombre2').value = '';
    ui.el('aviso-borrado').textContent = bien
      ? 'Borrado. No queda nada de este juego en el móvil.'
      : 'Este navegador no deja guardar nada, así que no había nada que borrar.';
  });

  ui.conectarMantener(() => {
    if (fase === 'pase-responder') faseResponder();
    else if (fase === 'pase-adivinar') faseAdivinar();
  });

  ui.el('btn-confirmar').addEventListener('click', confirmar);
  ui.el('btn-siguiente').addEventListener('click', siguiente);
  ui.el('btn-otra').addEventListener('click', () => empezarPartida(ajustes));
  ui.el('btn-inicio').addEventListener('click', irAInicio);
  ui.el('btn-reanudar').addEventListener('click', reanudar);
  ui.el('btn-abandonar').addEventListener('click', () => { terminarPartida(); irAInicio(); });
  ui.el('btn-recargar').addEventListener('click', () => location.reload());

  // El botón atrás nunca debe enseñar una respuesta secreta: lleva a la pausa.
  window.addEventListener('popstate', () => {
    if (!partida || fase === 'pausa') return;
    history.pushState({ juego: true }, '');
    pausar();
  });
}

function avisarAlSalir(e) {
  e.preventDefault();
  e.returnValue = '';
  return '';
}

/* ───────── Ciclo de la partida ───────── */

function empezarPartida(config) {
  const total = juego.DURACIONES[config.duracion] ?? juego.DURACIONES.normal;
  const pool = datos.filtrar(banco, config);

  if (pool.length === 0) {
    ui.brindis('No hay preguntas con esos ajustes.');
    return;
  }

  const vistas = almacen.leerVistas();
  const { preguntas, reciclado } = datos.elegir(pool, Math.min(total, pool.length), vistas);
  if (reciclado) {
    almacen.olvidarVistas(preguntas.map((p) => p.id));
    ui.brindis('Ya habéis visto casi todo el banco: vuelven algunas preguntas.');
  }

  const nombres = ui.leerNombres().map((v, i) => juego.normalizarNombre(v, i));
  partida = juego.crearPartida(preguntas, nombres);
  olvidarRespuestas();

  history.pushState({ juego: true }, '');
  window.addEventListener('beforeunload', avisarAlSalir);

  irAPaseResponder();
}

function terminarPartida() {
  olvidarRespuestas();
  ui.limpiarPregunta();
  ui.limpiarRevelacion();
  window.removeEventListener('beforeunload', avisarAlSalir);
  partida = null;
}

function irAInicio() {
  if (partida) terminarPartida();
  fase = 'inicio';
  ui.pintarRecord(almacen.leerRecord());
  ui.mostrar('p-inicio');
}

function datosMarcador() {
  return { nombres: partida.nombres, puntos: partida.puntos };
}

function textoContador() {
  return `${partida.indice + 1} / ${juego.totalRondas(partida)}`;
}

function irAPaseResponder() {
  fase = 'pase-responder';
  olvidarRespuestas();
  ui.limpiarPregunta();
  ui.limpiarRevelacion();
  const quien = juego.protagonista(partida);
  ui.pintarPase({
    motivo: 'Le toca responder a',
    nombre: partida.nombres[quien],
    jugador: quien,
    progreso: `Pregunta ${textoContador()}`,
  });
  ui.mostrar('p-pase');
}

function irAPaseAdivinar() {
  fase = 'pase-adivinar';
  const quien = juego.adivino(partida);
  ui.limpiarPregunta();
  ui.pintarPase({
    motivo: 'Ahora adivina',
    nombre: partida.nombres[quien],
    jugador: quien,
    progreso: 'La respuesta ya está guardada en secreto',
  });
  ui.mostrar('p-pase');
}

function faseResponder() {
  fase = 'responder';
  secreto = null;
  const pregunta = juego.preguntaActual(partida);
  const quien = juego.protagonista(partida);
  ui.pintarPregunta({
    pregunta,
    texto: juego.conNombre(pregunta.texto, partida.nombres[quien]),
    modo: 'responder',
    etiquetaModo: 'Responde en secreto',
    nota: 'Nadie verá esto hasta la revelación.',
    contador: textoContador(),
    marcador: datosMarcador(),
  }, (valor) => { secreto = valor; });
  ui.mostrar('p-pregunta');
}

function faseAdivinar() {
  fase = 'adivinar';
  adivinanza = null;
  const pregunta = juego.preguntaActual(partida);
  const protagoniza = juego.protagonista(partida);
  ui.pintarPregunta({
    pregunta,
    texto: juego.conNombre(pregunta.texto, partida.nombres[protagoniza]),
    modo: 'adivinar',
    etiquetaModo: `Adivina qué ha contestado ${partida.nombres[protagoniza]}`,
    nota: 'Acertar suma 2 puntos.',
    contador: textoContador(),
    marcador: datosMarcador(),
  }, (valor) => { adivinanza = valor; });
  ui.mostrar('p-pregunta');
}

function confirmar() {
  if (fase === 'responder') {
    if (secreto == null) return;
    ui.limpiarPregunta();   // la respuesta desaparece de la pantalla al instante
    irAPaseAdivinar();
    return;
  }
  if (fase === 'adivinar') {
    if (adivinanza == null) return;
    ui.limpiarPregunta();
    faseRevelacion();
  }
}

function faseRevelacion() {
  fase = 'revelacion';
  const pregunta = juego.preguntaActual(partida);
  const protagoniza = juego.protagonista(partida);
  const quienAdivina = juego.adivino(partida);
  const puntos = juego.puntuar(pregunta, secreto, adivinanza);

  juego.anotarRonda(partida, puntos);
  almacen.anadirVistas([pregunta.id]);

  const veredicto = puntos === juego.PUNTOS_ACIERTO
    ? { clase: 'bien', texto: '¡Clavado! +2 puntos' }
    : puntos === juego.PUNTOS_CASI
      ? { clase: 'casi', texto: 'Por uno. +1 punto' }
      : { clase: 'fallo', texto: 'Esta vez no. 0 puntos' };

  ui.pintarRevelacion({
    pregunta: juego.conNombre(pregunta.texto, partida.nombres[protagoniza]),
    nombreReal: partida.nombres[protagoniza],
    nombreAdivina: partida.nombres[quienAdivina],
    jugadorReal: protagoniza,
    valorReal: juego.textoRespuesta(pregunta, secreto),
    valorAdivina: juego.textoRespuesta(pregunta, adivinanza),
    veredicto,
    detalle: `${partida.nombres[quienAdivina]} lleva ${partida.puntos[quienAdivina]}`,
    contador: textoContador(),
    marcador: datosMarcador(),
  });
  ui.vibrar(puntos > 0 ? [12, 40, 12] : 12);
  ui.el('btn-siguiente').textContent =
    partida.indice + 1 >= juego.totalRondas(partida) ? 'Ver el resumen' : 'Siguiente';
  ui.mostrar('p-revelacion');
}

function siguiente() {
  // Aquí es donde se borran las respuestas de la ronda: no se guardan nunca.
  olvidarRespuestas();
  ui.limpiarRevelacion();
  const terminada = juego.avanzar(partida);
  if (terminada) faseResumen();
  else irAPaseResponder();
}

function faseResumen() {
  fase = 'resumen';
  const res = juego.resultado(partida);
  const titular = res.ganador == null
    ? 'Empate'
    : `Gana ${partida.nombres[res.ganador]}`;

  const esRecord = almacen.guardarRecordSiMejora(res.porcentaje, juego.totalRondas(partida));

  ui.pintarResumen({
    titular,
    nombres: partida.nombres,
    puntos: res.puntos,
    detalle: `${res.total} de ${res.maximo} puntos entre los dos (${res.porcentaje}%). ${juego.veredictoFinal(res.porcentaje)}`,
    record: esRecord ? '¡Récord nuevo!' : null,
  });

  // La partida se cierra aquí: solo sobreviven los puntos que ya están en pantalla.
  olvidarRespuestas();
  window.removeEventListener('beforeunload', avisarAlSalir);
  ui.mostrar('p-resumen');
}

/* ───────── Pausa (botón atrás) ───────── */

let faseAntesDePausa = null;

function pausar() {
  faseAntesDePausa = fase;
  fase = 'pausa';
  ui.mostrar('p-pausa');
}

function reanudar() {
  const destino = faseAntesDePausa;
  faseAntesDePausa = null;
  fase = destino ?? 'inicio';
  switch (destino) {
    case 'pase-responder': irAPaseResponder(); break;
    case 'pase-adivinar': irAPaseAdivinar(); break;
    case 'responder': faseResponder(); break;        // vuelve a pedir la respuesta
    case 'adivinar': faseAdivinar(); break;
    case 'revelacion': ui.mostrar('p-revelacion'); break;
    case 'resumen': ui.mostrar('p-resumen'); break;
    default: irAInicio();
  }
}

arrancar();
