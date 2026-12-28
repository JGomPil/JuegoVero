/* app.js — une las reglas con la pantalla.
 *
 * Hay dos juegos y comparten las mismas pantallas:
 *   - «¿Cuánto me conoces?»: uno responde en secreto y el otro adivina.
 *   - «Yo nunca he…»: los dos confiesan en secreto y se revela a la vez.
 *
 * Privacidad: las dos respuestas de cada ronda viven en las dos variables de
 * abajo y en ningún sitio más. Se ponen a null en cuanto se pasa de pregunta,
 * al salir de la partida y al terminar. No se escriben en la URL, ni en la
 * consola, ni en el almacenamiento del móvil.
 */

import * as almacen from './almacen.js';
import * as datos from './datos.js';
import * as juego from './juego.js';
import * as nunca from './nunca.js';
import * as ui from './ui.js';

/** Se enseña en la pantalla de inicio: así se sabe de un vistazo qué versión
 *  tiene cargada un móvil. Súbela al cambiar algo que se note. */
const VERSION_JUEGO = '3 · dos juegos';

let banco = null;        // preguntas de «¿Cuánto me conoces?»
let bancoNunca = null;   // frases de «Yo nunca he…»
let ajustes = almacen.AJUSTES_POR_DEFECTO;
let partida = null;
let modo = 'conoces';
let fase = 'inicio';

// ── Lo único secreto de todo el programa ──
// En «¿Cuánto me conoces?»: A es la respuesta secreta y B la adivinanza.
// En «Yo nunca he…»: A es la confesión de quien va primero y B la de la otra persona.
let respuestaA = null;
let respuestaB = null;

function olvidarRespuestas() {
  respuestaA = null;
  respuestaB = null;
}

const esNunca = () => modo === 'nunca';

/* ───────── Arranque ───────── */

async function arrancar() {
  ajustes = almacen.leerAjustes();
  modo = ajustes.juego;
  ui.pintarAjustes(ajustes);
  ui.pintarVersion(`Versión ${VERSION_JUEGO}`);
  refrescarInicio();
  conectarTodo();

  try {
    [banco, bancoNunca] = await Promise.all([datos.cargarBanco(), datos.cargarBancoNunca()]);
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

  // Si ya había una versión instalada y entra una nueva, se recarga sola. Sin
  // esto el móvil podía quedarse con media versión vieja y botones muertos.
  const habiaVersion = !!navigator.serviceWorker.controller;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersion || recargando || partida) return;   // nunca en mitad de una partida
    recargando = true;
    location.reload();
  });

  navigator.serviceWorker.register('sw.js')
    .then((registro) => registro.update().catch(() => {}))
    .catch(() => { /* sin conexión offline, el juego sigue */ });
}

/* ───────── Pantalla de inicio ───────── */

const NOMBRE_JUEGO = { conoces: '¿Cuánto me conoces?', nunca: 'Yo nunca he…' };

/** Línea bajo «Jugar ya»: describe el atajo, que siempre es partida normal. */
function textoPie() {
  const cosas = ajustes.juego === 'nunca' ? 'frases' : 'preguntas';
  const rondas = juego.DURACIONES.normal;
  return `${NOMBRE_JUEGO[ajustes.juego]} · ${rondas} ${cosas} · ambiente mezcla${ajustes.picante ? ' · con picante' : ''}`;
}

function refrescarInicio() {
  ui.pintarRecord(
    almacen.leerRecord(ajustes.juego),
    ajustes.juego === 'nunca' ? 'sintonía' : 'aciertos',
  );
  ui.pintarPieJugar(textoPie());
}

/* ───────── Conexiones de la interfaz ───────── */

function conectarTodo() {
  ui.conectarFichas('grp-juego', (v) => {
    ajustes = { ...ajustes, juego: v };
    almacen.guardarAjustes(ajustes);
    refrescarInicio();
  });
  ui.conectarFichas('grp-duracion', (v) => { ajustes = { ...ajustes, duracion: v }; almacen.guardarAjustes(ajustes); });
  ui.conectarFichas('grp-ambiente', (v) => { ajustes = { ...ajustes, ambiente: v }; almacen.guardarAjustes(ajustes); });

  ui.el('chk-picante').addEventListener('change', (e) => {
    ajustes = { ...ajustes, picante: e.target.checked };
    almacen.guardarAjustes(ajustes);
    refrescarInicio();
  });

  ui.el('btn-jugar-ya').addEventListener('click', () => {
    empezarPartida({ ...ajustes, duracion: 'normal', ambiente: 'mezcla' });
  });
  ui.el('btn-empezar').addEventListener('click', () => empezarPartida(ajustes));

  ui.el('btn-borrar').addEventListener('click', () => {
    const bien = almacen.borrarTodo();
    ajustes = almacen.AJUSTES_POR_DEFECTO;
    ui.pintarAjustes(ajustes);
    refrescarInicio();
    ui.el('nombre1').value = '';
    ui.el('nombre2').value = '';
    ui.el('aviso-borrado').textContent = bien
      ? 'Borrado. No queda nada de este juego en el móvil.'
      : 'Este navegador no deja guardar nada, así que no había nada que borrar.';
  });

  ui.conectarMantener(() => {
    switch (fase) {
      case 'pase-responder': faseResponder(); break;
      case 'pase-adivinar': faseAdivinar(); break;
      case 'pase-uno': faseConfesarUno(); break;
      case 'pase-dos': faseConfesarDos(); break;
      default: break;
    }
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
  modo = config.juego === 'nunca' ? 'nunca' : 'conoces';
  const reglas = esNunca() ? nunca : juego;
  const total = reglas.DURACIONES[config.duracion] ?? reglas.DURACIONES.normal;
  const pool = datos.filtrar(esNunca() ? bancoNunca : banco, config);

  if (pool.length === 0) {
    ui.brindis('No hay preguntas con esos ajustes.');
    return;
  }

  const vistas = almacen.leerVistas(modo);
  const { preguntas, reciclado } = datos.elegir(pool, Math.min(total, pool.length), vistas);
  if (reciclado) {
    almacen.olvidarVistas(preguntas.map((p) => p.id), modo);
    ui.brindis('Ya habéis visto casi todo el banco: vuelven algunas.');
  }

  const nombres = ui.leerNombres().map((v, i) => juego.normalizarNombre(v, i));
  partida = reglas.crearPartida(preguntas, nombres);
  olvidarRespuestas();

  history.pushState({ juego: true }, '');
  window.addEventListener('beforeunload', avisarAlSalir);

  if (esNunca()) irAPaseUno();
  else irAPaseResponder();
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
  refrescarInicio();
  ui.mostrar('p-inicio');
}

function datosMarcador() {
  return {
    nombres: partida.nombres,
    puntos: esNunca() ? partida.confesiones : partida.puntos,
  };
}

function totalRondas() {
  return esNunca() ? nunca.totalRondas(partida) : juego.totalRondas(partida);
}

function textoContador() {
  return `${partida.indice + 1} / ${totalRondas()}`;
}

function esUltimaRonda() {
  return partida.indice + 1 >= totalRondas();
}

/* ───────── «¿Cuánto me conoces?» ───────── */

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
  respuestaA = null;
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
  }, (valor) => { respuestaA = valor; });
  ui.mostrar('p-pregunta');
}

function faseAdivinar() {
  fase = 'adivinar';
  respuestaB = null;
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
  }, (valor) => { respuestaB = valor; });
  ui.mostrar('p-pregunta');
}

function faseRevelacion() {
  fase = 'revelacion';
  const pregunta = juego.preguntaActual(partida);
  const protagoniza = juego.protagonista(partida);
  const quienAdivina = juego.adivino(partida);
  const puntos = juego.puntuar(pregunta, respuestaA, respuestaB);

  juego.anotarRonda(partida, puntos);
  almacen.anadirVistas([pregunta.id], 'conoces');

  const veredicto = puntos === juego.PUNTOS_ACIERTO
    ? { clase: 'bien', texto: '¡Clavado! +2 puntos' }
    : puntos === juego.PUNTOS_CASI
      ? { clase: 'casi', texto: 'Por uno. +1 punto' }
      : { clase: 'fallo', texto: 'Esta vez no. 0 puntos' };

  ui.pintarRevelacion({
    pregunta: juego.conNombre(pregunta.texto, partida.nombres[protagoniza]),
    quienReal: `${partida.nombres[protagoniza]} contestó`,
    quienAdivina: `${partida.nombres[quienAdivina]} dijo`,
    jugadorReal: protagoniza,
    valorReal: juego.textoRespuesta(pregunta, respuestaA),
    valorAdivina: juego.textoRespuesta(pregunta, respuestaB),
    veredicto,
    detalle: `${partida.nombres[quienAdivina]} lleva ${partida.puntos[quienAdivina]}`,
    contador: textoContador(),
    marcador: datosMarcador(),
  });
  ui.vibrar(puntos > 0 ? [12, 40, 12] : 12);
  ui.el('btn-siguiente').textContent = esUltimaRonda() ? 'Ver el resumen' : 'Siguiente';
  ui.mostrar('p-revelacion');
}

function faseResumen() {
  fase = 'resumen';
  const res = juego.resultado(partida);
  const titular = res.ganador == null
    ? 'Empate'
    : `Gana ${partida.nombres[res.ganador]}`;

  const esRecord = almacen.guardarRecordSiMejora(res.porcentaje, juego.totalRondas(partida), 'conoces');

  ui.pintarResumen({
    titular,
    nombres: partida.nombres,
    puntos: res.puntos,
    leyenda: null,
    detalle: `${res.total} de ${res.maximo} puntos entre los dos (${res.porcentaje}%). ${juego.veredictoFinal(res.porcentaje)}`,
    record: esRecord ? '¡Récord nuevo!' : null,
  });

  cerrarPartida();
}

/* ───────── «Yo nunca he…» ───────── */

function irAPaseUno() {
  fase = 'pase-uno';
  olvidarRespuestas();
  ui.limpiarPregunta();
  ui.limpiarRevelacion();
  const quien = nunca.primero(partida);
  ui.pintarPase({
    motivo: 'Confiesa primero',
    nombre: partida.nombres[quien],
    jugador: quien,
    progreso: `Frase ${textoContador()}`,
  });
  ui.mostrar('p-pase');
}

function irAPaseDos() {
  fase = 'pase-dos';
  const quien = nunca.segundo(partida);
  ui.limpiarPregunta();
  ui.pintarPase({
    motivo: 'Ahora confiesa',
    nombre: partida.nombres[quien],
    jugador: quien,
    progreso: 'La otra confesión ya está guardada en secreto',
  });
  ui.mostrar('p-pase');
}

function pintarFrase(etiquetaModo, nota, alElegir) {
  const frase = nunca.fraseActual(partida);
  ui.pintarPregunta({
    pregunta: { tipo: 'esto_o_aquello', opciones: [...nunca.OPCIONES] },
    texto: nunca.fraseCompleta(frase),
    modo: 'responder',
    etiquetaModo,
    nota,
    contador: textoContador(),
    marcador: datosMarcador(),
    variante: 'nunca',
  }, alElegir);
  ui.mostrar('p-pregunta');
}

function faseConfesarUno() {
  fase = 'confesar-uno';
  respuestaA = null;
  pintarFrase('Confiesa en secreto', 'Nadie verá esto hasta la revelación.', (valor) => { respuestaA = valor; });
}

function faseConfesarDos() {
  fase = 'confesar-dos';
  respuestaB = null;
  pintarFrase('Te toca confesar', 'Sin mirar lo de la otra persona: aún no se ve.', (valor) => { respuestaB = valor; });
}

function faseRevelacionNunca() {
  fase = 'revelacion';
  const frase = nunca.fraseActual(partida);
  const quienUno = nunca.primero(partida);
  const quienDos = nunca.segundo(partida);

  const coinciden = nunca.anotarRonda(partida, respuestaA, respuestaB);
  almacen.anadirVistas([frase.id], 'nunca');

  const hechas = partida.coincidencias;
  ui.pintarRevelacion({
    pregunta: nunca.fraseCompleta(frase),
    quienReal: partida.nombres[quienUno],
    quienAdivina: partida.nombres[quienDos],
    jugadorReal: quienUno,
    valorReal: nunca.textoRespuesta(respuestaA),
    valorAdivina: nunca.textoRespuesta(respuestaB),
    veredicto: nunca.veredictoRonda(respuestaA, respuestaB, partida.nombres[quienUno], partida.nombres[quienDos]),
    detalle: `${hechas === 1 ? '1 coincidencia' : `${hechas} coincidencias`} de ${partida.indice + 1}`,
    contador: textoContador(),
    marcador: datosMarcador(),
  });
  ui.vibrar(coinciden ? [12, 40, 12] : 12);
  ui.el('btn-siguiente').textContent = esUltimaRonda() ? 'Ver el resumen' : 'Siguiente';
  ui.mostrar('p-revelacion');
}

function faseResumenNunca() {
  fase = 'resumen';
  const res = nunca.resultado(partida);
  const esRecord = almacen.guardarRecordSiMejora(res.sintonia, res.total, 'nunca');
  const atrevimiento = res.masAtrevido == null
    ? 'Empate: habéis confesado lo mismo.'
    : `${partida.nombres[res.masAtrevido]} ha confesado más cosas.`;

  ui.pintarResumen({
    titular: nunca.veredictoFinal(res.sintonia),
    nombres: partida.nombres,
    puntos: res.confesiones,
    leyenda: 'cosas que cada quien ha reconocido',
    detalle: `Coincidisteis en ${res.coincidencias} de ${res.total} frases (${res.sintonia}% de sintonía). ${atrevimiento}`,
    record: esRecord ? '¡Récord de sintonía!' : null,
  });

  cerrarPartida();
}

/* ───────── Pasos comunes ───────── */

function confirmar() {
  switch (fase) {
    case 'responder':
      if (respuestaA == null) return;
      ui.limpiarPregunta();   // la respuesta desaparece de la pantalla al instante
      irAPaseAdivinar();
      return;
    case 'adivinar':
      if (respuestaB == null) return;
      ui.limpiarPregunta();
      faseRevelacion();
      return;
    case 'confesar-uno':
      if (respuestaA == null) return;
      ui.limpiarPregunta();
      irAPaseDos();
      return;
    case 'confesar-dos':
      if (respuestaB == null) return;
      ui.limpiarPregunta();
      faseRevelacionNunca();
      return;
    default:
  }
}

function siguiente() {
  // Aquí es donde se borran las respuestas de la ronda: no se guardan nunca.
  olvidarRespuestas();
  ui.limpiarRevelacion();
  if (esNunca()) {
    if (nunca.avanzar(partida)) faseResumenNunca();
    else irAPaseUno();
    return;
  }
  if (juego.avanzar(partida)) faseResumen();
  else irAPaseResponder();
}

/** La partida se cierra aquí: solo sobreviven los puntos que ya están en pantalla. */
function cerrarPartida() {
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
    case 'pase-uno': irAPaseUno(); break;
    case 'pase-dos': irAPaseDos(); break;
    case 'confesar-uno': faseConfesarUno(); break;   // vuelve a pedir la confesión
    case 'confesar-dos': faseConfesarDos(); break;
    case 'revelacion': ui.mostrar('p-revelacion'); break;
    case 'resumen': ui.mostrar('p-resumen'); break;
    default: irAInicio();
  }
}

arrancar();
