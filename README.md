# ¿Cuánto me conoces?

Dos juegos web para jugar en pareja con **un solo móvil**, por turnos:

- **¿Cuánto me conoces?** Una persona responde en secreto sobre sí misma y la
  otra intenta adivinar qué ha contestado.
- **Yo nunca he…** Se lee una frase y los dos confiesan en secreto si lo han
  hecho o no. Se revela a la vez.

Las preguntas y las frases salen de dos bancos incluidos: no hay que escribir
ninguna.

HTML, CSS y JavaScript sin frameworks ni compilación. Funciona sin conexión y se
puede instalar en la pantalla de inicio.

## Privacidad

Es el requisito principal del proyecto, y se cumple así:

- **Las respuestas no se guardan nunca.** Viven en dos variables de `js/app.js`
  (`respuestaA` y `respuestaB`, las mismas para los dos juegos) y se borran al
  pasar a la siguiente pregunta, al salir y al terminar.
- **No salen de la página.** No se escriben en la URL, ni en la consola, ni en
  el almacenamiento del móvil. Del resumen final solo quedan los puntos.
- **Los nombres son opcionales** (`Jugador 1` y `Jugador 2` por defecto) y
  tampoco se guardan.
- **En el móvil solo quedan tres cosas**: los ajustes, los identificadores de
  las preguntas y frases ya vistas, y el récord de cada juego. Cada juego usa
  sus propias claves. El botón «Borrar todo lo guardado» de la pantalla de
  inicio lo elimina todo.
- **Sin cuentas, servidor, cookies, analítica ni recursos externos.** Una
  política de seguridad de contenido (`Content-Security-Policy` en el `<head>`)
  impide conectar con cualquier otro dominio.
- **Si se recarga o se cierra la página, la partida se pierde.** Es a propósito;
  el navegador avisa antes de salir si lo permite.

El código y los dos bancos no contienen nada personal de nadie.

## Cómo se juega

Primero se elige juego en la pantalla de inicio. Los ajustes (duración,
ambiente y picante) valen para los dos.

### ¿Cuánto me conoces?

1. Se elige duración (rápida 6, normal 10 o larga 20 rondas) y ambiente
   (risas, conocernos o mezcla). El botón **Jugar ya** usa la opción normal.
2. Pantalla «Pásale el móvil a…». Solo avanza al **mantener pulsado** el círculo.
3. Responde en secreto quien protagoniza la pregunta.
4. Al confirmar, la respuesta desaparece de la pantalla y se pide pasar el móvil.
5. La otra persona ve la misma pregunta e intenta adivinar.
6. Revelación: las dos respuestas a la vez, con una animación breve.
7. Se intercambian los papeles en la siguiente pregunta.

### Yo nunca he…

1. Pantalla «Confiesa primero…». Se mantiene pulsado el círculo igual que antes.
2. Aparece la frase entera («Yo nunca he…») y se contesta en secreto:
   **Lo he hecho** o **Nunca lo he hecho**.
3. Se pasa el móvil y la otra persona confiesa, sin ver la respuesta anterior.
4. Revelación: las dos confesiones a la vez, con quién ha hecho qué.
5. Quien confiesa primero se alterna en cada frase.

Aquí no se adivina nada, así que no hay puntos: se cuenta cuántas cosas ha
reconocido cada quien y en cuántas frases habéis coincidido. El récord guarda
el mejor porcentaje de **sintonía** (frases en las que coincidisteis).

El botón atrás lleva siempre a una pantalla de pausa que no enseña nada.

### Puntos de «¿Cuánto me conoces?»

| Tipo de pregunta | Acierto | Fallo por uno | Fallo |
|---|---|---|---|
| Opciones (4 respuestas) | 2 | — | 0 |
| Esto o aquello (2 respuestas) | 2 | — | 0 |
| Escala del 1 al 10 | 2 | 1 | 0 |

El récord guarda el mejor porcentaje de aciertos de la pareja, para que partidas
de distinta duración se puedan comparar.

## Bancos

### `datos/preguntas.json` — **330 preguntas** originales en español de España:

- **300 preguntas base** en nueve categorías: gustos, manías, vida diaria,
  «¿qué harías si…?», viajes, comida, recuerdos, sueños y vida en pareja.
- **30 preguntas picantes** en una categoría aparte, de tono pícaro y sugerente,
  **desactivadas por defecto** y con un interruptor propio en los ajustes.

Tres niveles: 1 ligera, 2 personal, 3 profunda. El ambiente elige el nivel:
*risas* usa el nivel 1, *conocernos* los niveles 2 y 3, y *mezcla* todos. Las
picantes entran con cualquier ambiente si el interruptor está activado.

Todas las preguntas usan `{nombre}` y se leen bien con cualquier nombre y
género. Ninguna toca contenido sexual explícito, salud, dinero, religión,
política, exparejas, celos ni reproches, y no hay tópicos de género.

### `datos/nunca.json` — **180 frases** para «Yo nunca he…»:

- **150 frases base** en ocho categorías: travesuras, vergüenza ajena, vida
  diaria, viajes, comida, tecnología, infancia y pareja.
- **30 frases picantes**, con el mismo interruptor que las preguntas.

Cada texto completa la frase «Yo nunca he…», así que empieza por un participio,
va en minúscula, no lleva punto final y no usa `{nombre}`. Los niveles y el
ambiente funcionan igual que en el otro banco.

Para comprobar los dos bancos después de tocarlos:

```sh
node herramientas/validar.mjs
```

Revisa identificadores repetidos, textos duplicados, número de opciones,
opciones repetidas, el uso de `{nombre}`, el formato de las frases, que cada
ambiente dé para una partida larga y las palabras prohibidas.

## Estructura

```
index.html                 pantallas de la interfaz
css/estilos.css            diseño, pensado para móvil en vertical
js/app.js                  arranque y paso de una pantalla a otra
js/ui.js                   todo lo que toca el DOM
js/juego.js                reglas de «¿Cuánto me conoces?»
js/nunca.js                reglas de «Yo nunca he…»
js/datos.js                carga de los bancos, filtros y barajado
js/almacen.js              lo poco que se guarda en el móvil
datos/preguntas.json       banco de preguntas
datos/nunca.json           banco de frases de «Yo nunca he…»
manifest.webmanifest       instalación en la pantalla de inicio
sw.js                      funcionamiento sin conexión
iconos/                    iconos generados con herramientas/generar-iconos.mjs
herramientas/              scripts de desarrollo, no se publican al navegador
```

## Probarlo en local

Hace falta un servidor, porque el juego usa módulos de JavaScript y carga
los bancos con `fetch`. Abrir `index.html` con doble clic no funciona.

```sh
cd JuegoVero
python3 -m http.server 8000
```

Y entrar en <http://localhost:8000>. Desde el móvil, en la misma red wifi,
funciona con la IP del ordenador (por ejemplo `http://192.168.1.40:8000`).

El service worker solo se registra en `https` o en `localhost`.

## Compatibilidad

Chrome y Safari actuales, en móvil y en escritorio. Respeta
`prefers-reduced-motion` y el modo de pantalla completa de iOS.

## Licencia

MIT. Ver [LICENSE](LICENSE).
