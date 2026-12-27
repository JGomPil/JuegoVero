#!/usr/bin/env node
// Valida el banco de preguntas. No forma parte de la app: se ejecuta a mano.
//   node herramientas/validar.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const banco = JSON.parse(readFileSync(join(raiz, 'datos/preguntas.json'), 'utf8'));

const CATEGORIAS = ['gustos', 'manias', 'vida_diaria', 'que_harias_si', 'viajes',
  'comida', 'recuerdos', 'suenos', 'pareja', 'picante'];
const TIPOS = ['opciones', 'esto_o_aquello', 'escala'];
const errores = [];
const avisos = [];
const ids = new Set();
const textos = new Map();

for (const [i, p] of banco.preguntas.entries()) {
  const d = `#${i} (${p.id ?? 'sin id'})`;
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
}

// Palabras que el banco no debe contener (requisito de contenido).
const PROHIBIDAS = [/\bex\s?novi[oa]\b/i, /\bexparej/i, /\bcelos?\b/i, /\bdinero\b/i,
  /\bsueldo\b/i, /\bhipoteca\b/i, /\bDios\b/, /\bmisa\b/i, /\bvotar\b/i, /\bpartido político/i,
  /\benfermedad\b/i, /\bmédico\b/i, /\bdieta\b/i, /\badelgaz/i];
for (const p of banco.preguntas) {
  const todo = [p.texto, ...(p.opciones ?? []), p.min_etiqueta, p.max_etiqueta].join(' ');
  for (const re of PROHIBIDAS) if (re.test(todo)) avisos.push(`${p.id}: contiene "${todo.match(re)[0]}"`);
}

const porTipo = {}, porCat = {}, porNivel = {};
for (const p of banco.preguntas) {
  porTipo[p.tipo] = (porTipo[p.tipo] ?? 0) + 1;
  porCat[p.categoria] = (porCat[p.categoria] ?? 0) + 1;
  porNivel[p.nivel] = (porNivel[p.nivel] ?? 0) + 1;
}

console.log(`Preguntas: ${banco.preguntas.length}`);
console.log('Por tipo:', porTipo);
console.log('Por nivel:', porNivel);
console.log('Por categoría:', porCat);
if (avisos.length) console.log('\nAvisos:\n- ' + avisos.join('\n- '));
if (errores.length) {
  console.error('\nERRORES:\n- ' + errores.join('\n- '));
  process.exit(1);
}
console.log('\nBanco válido.');
