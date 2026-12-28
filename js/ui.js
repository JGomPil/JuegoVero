/* ui.js — todo lo que toca la pantalla. No sabe nada de las reglas.
 *
 * Regla de la casa: los nombres y las respuestas se escriben siempre con
 * textContent, nunca con innerHTML, y no se registra nada en la consola.
 */

const $ = (id) => document.getElementById(id);

const PANTALLAS = ['p-inicio', 'p-pase', 'p-pregunta', 'p-revelacion', 'p-resumen', 'p-pausa', 'p-error'];

let brindisTemporizador = null;

export function mostrar(id) {
  for (const p of PANTALLAS) {
    const el = $(p);
    if (!el) continue;
    const activa = p === id;
    el.classList.toggle('activa', activa);
    el.hidden = !activa;
  }
  window.scrollTo(0, 0);
}

export function brindis(texto, ms = 2600) {
  const el = $('brindis');
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(brindisTemporizador);
  brindisTemporizador = setTimeout(() => { el.hidden = true; }, ms);
}

export function vibrar(patron) {
  try { navigator.vibrate?.(patron); } catch { /* da igual */ }
}

/* ───────── Pantalla de inicio ───────── */

export function pintarAjustes({ juego, duracion, ambiente, picante }) {
  marcarFichas('grp-juego', juego);
  marcarFichas('grp-duracion', duracion);
  marcarFichas('grp-ambiente', ambiente);
  $('chk-picante').checked = picante === true;
}

function marcarFichas(grupo, valor) {
  for (const b of $(grupo).querySelectorAll('.ficha')) {
    b.setAttribute('aria-checked', String(b.dataset.valor === valor));
  }
}

export function conectarFichas(grupo, alElegir) {
  $(grupo).addEventListener('click', (e) => {
    const ficha = e.target.closest('.ficha');
    if (!ficha) return;
    marcarFichas(grupo, ficha.dataset.valor);
    alElegir(ficha.dataset.valor);
  });
}

export function leerNombres() {
  return [$('nombre1').value, $('nombre2').value];
}

export function pintarRecord(record, etiqueta = 'aciertos') {
  const el = $('record');
  if (!record) { el.hidden = true; el.textContent = ''; return; }
  el.textContent = `Récord de la pareja: ${record.porcentaje}% de ${etiqueta}`;
  el.hidden = false;
}

/** Línea pequeña bajo el botón «Jugar ya», con lo que se va a jugar. */
export function pintarPieJugar(texto) {
  $('pie-jugar').textContent = texto;
}

/** Línea discreta con la versión, para saber qué tiene cargado el móvil. */
export function pintarVersion(texto) {
  $('version').textContent = texto;
}

/* ───────── Pase del móvil ───────── */

export function pintarPase({ motivo, nombre, jugador, progreso }) {
  $('pase-motivo').textContent = motivo;
  const el = $('pase-nombre');
  el.textContent = nombre;
  el.classList.toggle('es-j1', jugador === 0);
  el.classList.toggle('es-j2', jugador === 1);
  $('pase-progreso').textContent = progreso ?? '';
  reiniciarMantener();
}

const MANTENER_MS = 750;
let mantenerEstado = null;

/** Convierte el botón redondo en un "mantén pulsado" con aro de progreso. */
export function conectarMantener(alCompletar) {
  const boton = $('btn-mantener');
  const aro = boton.querySelector('.mantener-aro');

  const parar = () => {
    if (!mantenerEstado) return;
    cancelAnimationFrame(mantenerEstado.marco);
    mantenerEstado = null;
    boton.classList.remove('pulsando');
    aro.style.setProperty('--avance', '0');
  };

  const tic = (ahora) => {
    if (!mantenerEstado) return;
    const avance = Math.min(1, (ahora - mantenerEstado.inicio) / MANTENER_MS);
    aro.style.setProperty('--avance', String(avance));
    if (avance >= 1) {
      parar();
      boton.classList.add('listo');
      setTimeout(() => boton.classList.remove('listo'), 360);
      vibrar(18);
      alCompletar();
      return;
    }
    mantenerEstado.marco = requestAnimationFrame(tic);
  };

  const empezar = (e) => {
    if (mantenerEstado) return;
    // Nada de preventDefault aquí: impediría que el botón reciba el foco
    // y con ello el manejo por teclado. El CSS ya evita selección y scroll.
    boton.classList.add('pulsando');
    try { boton.setPointerCapture?.(e.pointerId); } catch { /* ratón sin captura */ }
    mantenerEstado = { inicio: performance.now(), marco: 0 };
    mantenerEstado.marco = requestAnimationFrame(tic);
  };

  boton.addEventListener('pointerdown', empezar);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    boton.addEventListener(ev, parar);
  }
  // Teclado: barra espaciadora o Enter avanzan directamente.
  boton.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alCompletar(); }
  });
}

function reiniciarMantener() {
  const boton = $('btn-mantener');
  if (!boton) return;
  if (mantenerEstado) { cancelAnimationFrame(mantenerEstado.marco); mantenerEstado = null; }
  boton.classList.remove('pulsando', 'listo');
  boton.querySelector('.mantener-aro').style.setProperty('--avance', '0');
}

/* ───────── Pregunta (responder y adivinar) ───────── */

/**
 * Pinta la pregunta. alSeleccionar recibe el valor elegido (índice u 1-10).
 * No deja rastro de la selección anterior.
 */
export function pintarPregunta({ pregunta, texto, modo, etiquetaModo, nota, contador, marcador, variante }, alSeleccionar) {
  $('preg-contador').textContent = contador;
  pintarMarcador('preg-marcador', marcador);
  const elModo = $('preg-modo');
  elModo.textContent = etiquetaModo;
  elModo.classList.toggle('modo-secreto', modo === 'responder');
  elModo.classList.toggle('modo-adivina', modo === 'adivinar');
  $('preg-texto').textContent = texto;
  $('preg-nota').textContent = nota;

  const contOpciones = $('preg-opciones');
  const contEscala = $('preg-escala');
  contOpciones.className = variante === 'nunca' ? 'opciones opciones-nunca' : 'opciones';
  contOpciones.replaceChildren();
  $('escala-botones').replaceChildren();
  $('btn-confirmar').disabled = true;

  if (pregunta.tipo === 'escala') {
    contOpciones.hidden = true;
    contEscala.hidden = false;
    $('escala-min').textContent = `1 · ${pregunta.min_etiqueta}`;
    $('escala-max').textContent = `${pregunta.max_etiqueta} · 10`;
    const caja = $('escala-botones');
    for (let n = 1; n <= 10; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'escala-boton';
      b.textContent = String(n);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        marcarElegido(caja, b);
        $('btn-confirmar').disabled = false;
        alSeleccionar(n);
      });
      caja.append(b);
    }
  } else {
    contEscala.hidden = true;
    contOpciones.hidden = false;
    pregunta.opciones.forEach((opcion, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opcion';
      b.textContent = opcion;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        marcarElegido(contOpciones, b);
        $('btn-confirmar').disabled = false;
        alSeleccionar(i);
      });
      contOpciones.append(b);
    });
  }
}

function marcarElegido(contenedor, elegido) {
  for (const b of contenedor.children) b.setAttribute('aria-pressed', String(b === elegido));
}

/** Borra de la pantalla cualquier rastro de la pregunta y de lo elegido. */
export function limpiarPregunta() {
  $('preg-texto').textContent = '';
  $('preg-opciones').replaceChildren();
  $('escala-botones').replaceChildren();
  $('btn-confirmar').disabled = true;
}

/* ───────── Revelación ───────── */

export function pintarRevelacion({ pregunta, quienReal, quienAdivina, jugadorReal, valorReal, valorAdivina, veredicto, detalle, contador, marcador }) {
  $('rev-contador').textContent = contador;
  pintarMarcador('rev-marcador', marcador);
  $('rev-pregunta').textContent = pregunta;

  const real = $('rev-tarjeta-real');
  const adiv = $('rev-tarjeta-adivina');
  real.className = `tarjeta ${jugadorReal === 0 ? 'tarjeta-j1' : 'tarjeta-j2'}`;
  adiv.className = `tarjeta ${jugadorReal === 0 ? 'tarjeta-j2' : 'tarjeta-j1'}`;

  $('rev-quien-real').textContent = quienReal;
  $('rev-valor-real').textContent = valorReal;
  $('rev-quien-adivina').textContent = quienAdivina;
  $('rev-valor-adivina').textContent = valorAdivina;

  const el = $('rev-veredicto');
  el.className = `veredicto es-${veredicto.clase}`;
  el.replaceChildren();
  el.append(document.createTextNode(veredicto.texto));
  if (detalle) {
    const s = document.createElement('small');
    s.textContent = detalle;
    el.append(s);
  }
  // Reinicia las animaciones de las tarjetas.
  for (const t of [real, adiv, el]) { t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; }
}

export function limpiarRevelacion() {
  $('rev-pregunta').textContent = '';
  $('rev-valor-real').textContent = '';
  $('rev-valor-adivina').textContent = '';
  $('rev-veredicto').textContent = '';
}

/* ───────── Marcador y resumen ───────── */

function pintarMarcador(id, { nombres, puntos }) {
  const el = $(id);
  el.replaceChildren();
  const uno = document.createElement('b');
  uno.className = 'm1';
  uno.textContent = `${nombres[0]} ${puntos[0]}`;
  const sep = document.createTextNode('  ·  ');
  const dos = document.createElement('b');
  dos.className = 'm2';
  dos.textContent = `${nombres[1]} ${puntos[1]}`;
  el.append(uno, sep, dos);
}

export function pintarResumen({ titular, nombres, puntos, leyenda, detalle, record }) {
  $('res-titular').textContent = titular;
  $('res-nombre1').textContent = nombres[0];
  $('res-nombre2').textContent = nombres[1];
  $('res-puntos1').textContent = String(puntos[0]);
  $('res-puntos2').textContent = String(puntos[1]);
  const elLeyenda = $('res-leyenda');
  if (leyenda) { elLeyenda.textContent = leyenda; elLeyenda.hidden = false; }
  else { elLeyenda.hidden = true; elLeyenda.textContent = ''; }
  $('res-detalle').textContent = detalle;
  const elRecord = $('res-record');
  if (record) { elRecord.textContent = record; elRecord.hidden = false; }
  else { elRecord.hidden = true; elRecord.textContent = ''; }
}

export function pintarError(detalle) {
  $('error-detalle').textContent = detalle;
  mostrar('p-error');
}

export const el = $;
