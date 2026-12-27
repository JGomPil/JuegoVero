#!/usr/bin/env node
/* Genera los iconos PNG del juego sin dependencias externas.
 *   node herramientas/generar-iconos.mjs
 * Dibuja dos bocadillos de conversación sobre un degradado.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'iconos');
mkdirSync(destino, { recursive: true });

const mezcla = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Distancia con signo a un rectángulo redondeado. */
function sdfRect(px, py, cx, cy, w, h, r) {
  const dx = Math.abs(px - cx) - (w / 2 - r);
  const dy = Math.abs(py - cy) - (h / 2 - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdfTriangulo(px, py, ax, ay, bx, by, cx, cy) {
  const signo = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  const d1 = signo(px, py, ax, ay, bx, by);
  const d2 = signo(px, py, bx, by, cx, cy);
  const d3 = signo(px, py, cx, cy, ax, ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return neg && pos ? 1 : -1;  // dentro → negativo
}

function dibujar(lado, { margen = 0 } = {}) {
  const px = new Uint8Array(lado * lado * 4);
  const u = lado / 512;                     // factor de escala
  const m = margen * lado;                  // margen de seguridad (maskable)
  const util = lado - m * 2;

  const FONDO_A = [45, 24, 74];
  const FONDO_B = [96, 28, 72];
  const TURQUESA = [84, 214, 192];
  const ROSA = [255, 135, 176];
  const CREMA = [255, 243, 230];

  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const i = (y * lado + x) * 4;
      const t = Math.min(1, Math.max(0, (x / lado) * 0.55 + (y / lado) * 0.65));
      let color = mezcla(FONDO_A, FONDO_B, t);
      let alfa = 255;

      // Esquinas redondeadas del propio icono (solo en el no-maskable).
      if (margen === 0) {
        const d = sdfRect(x, y, lado / 2, lado / 2, lado, lado, 108 * u);
        if (d > 0.5) { alfa = 0; }
        else if (d > -0.5) { alfa = Math.round(255 * (0.5 - d)); }
      }

      // Bocadillo grande (turquesa), arriba a la izquierda.
      const g = sdfRect(x, y, m + util * 0.44, m + util * 0.40, util * 0.60, util * 0.44, util * 0.14);
      const gTail = sdfTriangulo(x, y,
        m + util * 0.26, m + util * 0.60,
        m + util * 0.42, m + util * 0.60,
        m + util * 0.24, m + util * 0.76);
      if (g < 0 || gTail < 0) color = TURQUESA;

      // Bocadillo pequeño (rosa), abajo a la derecha, encima del otro.
      const p = sdfRect(x, y, m + util * 0.62, m + util * 0.66, util * 0.48, util * 0.36, util * 0.12);
      const pTail = sdfTriangulo(x, y,
        m + util * 0.70, m + util * 0.84,
        m + util * 0.84, m + util * 0.84,
        m + util * 0.86, m + util * 0.96);
      if (p < 0 || pTail < 0) color = ROSA;

      // Puntos suspensivos dentro del bocadillo grande.
      for (const cx of [0.30, 0.44, 0.58]) {
        const dx = x - (m + util * cx), dy = y - (m + util * 0.38);
        if (Math.hypot(dx, dy) < util * 0.035) color = mezcla(FONDO_A, [20, 10, 34], 0.5);
      }
      // Interrogación simplificada: dos puntos en el bocadillo rosa.
      for (const cx of [0.56, 0.70]) {
        const dx = x - (m + util * cx), dy = y - (m + util * 0.66);
        if (Math.hypot(dx, dy) < util * 0.032) color = mezcla(CREMA, [70, 20, 45], 0.15);
      }

      px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]; px[i + 3] = alfa;
    }
  }
  return px;
}

function png(lado, pixeles) {
  const crc32 = (buf) => {
    let c = ~0;
    for (const b of buf) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const trozo = (tipo, datos) => {
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0);
  ihdr.writeUInt32BE(lado, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const filas = Buffer.alloc((lado * 4 + 1) * lado);
  for (let y = 0; y < lado; y++) {
    filas[y * (lado * 4 + 1)] = 0;
    Buffer.from(pixeles.buffer, y * lado * 4, lado * 4).copy(filas, y * (lado * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    trozo('IHDR', ihdr),
    trozo('IDAT', deflateSync(filas, { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

const archivos = [
  ['icono-192.png', 192, 0],
  ['icono-512.png', 512, 0],
  ['icono-maskable-512.png', 512, 0.12],
  ['apple-touch-icon.png', 180, 0.06],
];

for (const [nombre, lado, margen] of archivos) {
  writeFileSync(join(destino, nombre), png(lado, dibujar(lado, { margen })));
  console.log('escrito', nombre, `${lado}x${lado}`);
}
