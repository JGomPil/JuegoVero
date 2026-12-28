#!/usr/bin/env node
// Valida los dos bancos. No forma parte de la app: se ejecuta a mano.
//   node herramientas/validar.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => JSON.parse(readFileSync(join(raiz, ruta), 'utf8'));

const errores = [];
const avisos = [];

// Palabras que ningún banco debe contener (requisito de contenido).
const PROHIBIDAS = [/\bex\s?novi[oa]\b/i, /\bexparej/i, /\bcelos?\b/i, /\bdinero\b/i,
  /\bsueldo\b/i, /\bhipoteca\b/i, /\bDios\b/, /\bmisa\b/i, /\bvotar\b/i, /\bpartido político/i,
  /\benfermedad\b/i, /\bmédico\b/i, /\bdieta\b/i, /\badelgaz/i];

function revisarProhibidas(id, textos) {
  const todo = textos.filter(Boolean).join(' ');
  for (const re of PROHIBIDAS) if (re.test(todo)) avisos.push(`${id}: contiene "${todo.match(re)[0]}"`);
}

function resumen(titulo, lista, campos) {
  const cuentas = Object.fromEntries(campos.map((c) => [c, {}]));
  for (const p of lista) {
    for (const c of campos) cuentas[c][p[c]] = (cuentas[c][p[c]] ?? 0) + 1;
  }
  console.log(`\n${titulo}: ${lista.length}`);
  for (const c of campos) console.log(`  por ${c}:`, cuentas[c]);
}

/* ───────── Banco de «¿Cuánto me conoces?» ───────── */

function validarPreguntas() {
  const banco = leer('datos/preguntas.json');
  const CATEGORIAS = ['gustos', 'manias', 'vida_diaria', 'que_harias_si', 'viajes',
    'comida', 'recuerdos', 'suenos', 'pareja', 'picante'];
  const TIPOS = ['opciones', 'esto_o_aquello', 'escala'];
  const ids = new Set();
  const textos = new Map();

  for (const [i, p] of banco.preguntas.entries()) {
    const d = `preguntas #${i} (${p.id ?? 'sin id'})`;
    if (!p.id) errores.push(`${d}: sin id`);
    else if (ids.has(p.id)) errores.push(`${d}: id repetido`);
    else ids.add(p.id);

    if (!TIPOS.includes(p.tipo)) errores.push(`${d}: tipo inválido "${p.tipo}"`);
    if (!CATEGORIAS.includes(p.categoria)) errores.push(`${d}: categoría inválida "${p.categoria}"`);
    if (![1, 2, 3].includes(p.nivel)) errores.push(`${d}: nivel inválido "${p.nivel}"`);

    if (typeof p.texto !== 'string' || p.texto.length < 10) errores.push(`${d}: texto demasiado corto`);
    if (!p.texto?.includes('{nombre}')) errores.push(`${d}: el texto no usa {nombre}`);
    if (p.texto && p.texto.length > 120) avisos.push(`${d}: texto largo (${p.texto.length})`);

    const clave = p.texto?.toLowerCase().replace(/\s+/g, ' ').trim();
    if (textos.has(clave)) errores.push(`${d}: texto duplicado de ${textos.get(clave)}`);
    else textos.set(clave, p.id);

    if (p.tipo === 'escala') {
      if (p.opciones) errores.push(`${d}: una escala no lleva opciones`);
      if (!p.min_etiqueta || !p.max_etiqueta) errores.push(`${d}: faltan etiquetas de la escala`);
    } else {
      const n = p.tipo === 'opciones' ? 4 : 2;
      if (!Array.isArray(p.opciones) || p.opciones.length !== n) {
        errores.push(`${d}: debe tener ${n} opciones`);
      } else {
        const vistas = new Set();
        for (const o of p.opciones) {
          if (typeof o !== 'string' || !o.trim()) errores.push(`${d}: opción vacía`);
          if (o.includes('{nombre}')) avisos.push(`${d}: {nombre} dentro de una opción`);
          const k = o.toLowerCase().trim();
          if (vistas.has(k)) errores.push(`${d}: opciones repetidas`);
          vistas.add(k);
          if (o.length > 60) avisos.push(`${d}: opción larga "${o}"`);
        }
      }
    }

    revisarProhibidas(p.id, [p.texto, ...(p.opciones ?? []), p.min_etiqueta, p.max_etiqueta]);
  }

  resumen('Preguntas de «¿Cuánto me conoces?»', banco.preguntas, ['tipo', 'nivel', 'categoria']);
}

/* ───────── Banco de «Yo nunca he…» ───────── */

function validarNunca() {
  const banco = leer('datos/nunca.json');
  const CATEGORIAS = ['travesuras', 'verguenza', 'vida_diaria', 'viajes', 'comida',
    'tecnologia', 'infancia', 'pareja', 'picante'];
  const ids = new Set();
  const textos = new Map();

  for (const [i, f] of banco.frases.entries()) {
    const d = `nunca #${i} (${f.id ?? 'sin id'})`;
    if (!f.id) errores.push(`${d}: sin id`);
    else if (ids.has(f.id)) errores.push(`${d}: id repetido`);
    else ids.add(f.id);

    if (!CATEGORIAS.includes(f.categoria)) errores.push(`${d}: categoría inválida "${f.categoria}"`);
    if (![1, 2, 3].includes(f.nivel)) errores.push(`${d}: nivel inválido "${f.nivel}"`);

    if (typeof f.texto !== 'string' || f.texto.length < 8) errores.push(`${d}: texto demasiado corto`);
    // La frase se enseña como «Yo nunca he …», así que no lleva nombre ni mayúscula inicial.
    if (f.texto?.includes('{nombre}')) errores.push(`${d}: una frase de este juego no lleva {nombre}`);
    if (f.texto && /^[A-ZÁÉÍÓÚÑ¿¡]/.test(f.texto)) errores.push(`${d}: el texto no debe empezar en mayúscula`);
    if (f.texto && /[.?!]$/.test(f.texto)) errores.push(`${d}: el texto no lleva punto final`);
    if (f.texto && f.texto.length > 110) avisos.push(`${d}: texto largo (${f.texto.length})`);
    if (f.opciones) errores.push(`${d}: las frases no llevan opciones propias`);

    const clave = f.texto?.toLowerCase().replace(/\s+/g, ' ').trim();
    if (textos.has(clave)) errores.push(`${d}: texto duplicado de ${textos.get(clave)}`);
    else textos.set(clave, f.id);

    revisarProhibidas(f.id, [f.texto]);
  }

  // Cada ambiente tiene que dar para una partida larga (20 rondas).
  const porNivel = (ns) => banco.frases.filter((f) => f.categoria !== 'picante' && ns.includes(f.nivel)).length;
  if (porNivel([1]) < 20) errores.push('nunca: no hay 20 frases de nivel 1 para el ambiente «risas»');
  if (porNivel([2, 3]) < 20) errores.push('nunca: no hay 20 frases de nivel 2 o 3 para el ambiente «conocernos»');

  resumen('Frases de «Yo nunca he…»', banco.frases, ['nivel', 'categoria']);
}

validarPreguntas();
validarNunca();

if (avisos.length) console.log('\nAvisos:\n- ' + avisos.join('\n- '));
if (errores.length) {
  console.error('\nERRORES:\n- ' + errores.join('\n- '));
  process.exit(1);
}
console.log('\nBancos válidos.');
