# ¿Cuánto me conoces?

Juego web para jugar en pareja con **un solo móvil**, por turnos. Una persona
responde en secreto sobre sí misma y la otra intenta adivinar qué ha contestado.
Las preguntas salen de un banco incluido: no hay que escribir ninguna.

HTML, CSS y JavaScript sin frameworks ni compilación. Funciona sin conexión y se
puede instalar en la pantalla de inicio.

## Privacidad

Es el requisito principal del proyecto, y se cumple así:

- **Las respuestas no se guardan nunca.** Viven en dos variables de `js/app.js`
  y se borran al pasar a la siguiente pregunta, al salir y al terminar.
- **No salen de la página.** No se escriben en la URL, ni en la consola, ni en
  el almacenamiento del móvil. Del resumen final solo quedan los puntos.
- **Los nombres son opcionales** (`Jugador 1` y `Jugador 2` por defecto) y
  tampoco se guardan.
- **En el móvil solo quedan tres cosas**: los ajustes, los identificadores de
  las preguntas ya vistas y el récord. El botón «Borrar todo lo guardado» de la
  pantalla de inicio los elimina.
- **Sin cuentas, servidor, cookies, analítica ni recursos externos.** Una
  política de seguridad de contenido (`Content-Security-Policy` en el `<head>`)
  impide conectar con cualquier otro dominio.
- **Si se recarga o se cierra la página, la partida se pierde.** Es a propósito;
  el navegador avisa antes de salir si lo permite.

El código y el banco de preguntas no contienen nada personal de nadie.

## Cómo se juega

1. Se elige duración (rápida 6, normal 10 o larga 20 preguntas) y ambiente
   (risas, conocernos o mezcla). El botón **Jugar ya** usa la opción normal.
2. Pantalla «Pásale el móvil a…». Solo avanza al **mantener pulsado** el círculo.
3. Responde en secreto quien protagoniza la pregunta.
4. Al confirmar, la respuesta desaparece de la pantalla y se pide pasar el móvil.
5. La otra persona ve la misma pregunta e intenta adivinar.
6. Revelación: las dos respuestas a la vez, con una animación breve.
7. Se intercambian los papeles en la siguiente pregunta.

El botón atrás lleva siempre a una pantalla de pausa que no enseña nada.

### Puntos

| Tipo de pregunta | Acierto | Fallo por uno | Fallo |
|---|---|---|---|
| Opciones (4 respuestas) | 2 | — | 0 |
| Esto o aquello (2 respuestas) | 2 | — | 0 |
| Escala del 1 al 10 | 2 | 1 | 0 |

El récord guarda el mejor porcentaje de aciertos de la pareja, para que partidas
de distinta duración se puedan comparar.

## Banco de preguntas

`datos/preguntas.json` — **330 preguntas** originales en español de España:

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

Para comprobar el banco después de tocarlo:

```sh
node herramientas/validar.mjs
```

Revisa identificadores repetidos, textos duplicados, número de opciones,
opciones repetidas, el uso de `{nombre}` y las palabras prohibidas.

## Estructura

```
index.html                 pantallas de la interfaz
css/estilos.css            diseño, pensado para móvil en vertical
js/app.js                  arranque y paso de una pantalla a otra
js/ui.js                   todo lo que toca el DOM
js/juego.js                las reglas: turnos, puntos, resultado
js/datos.js                carga del banco, filtros y barajado
js/almacen.js              lo poco que se guarda en el móvil
datos/preguntas.json       el banco de preguntas
manifest.webmanifest       instalación en la pantalla de inicio
sw.js                      funcionamiento sin conexión
iconos/                    iconos generados con herramientas/generar-iconos.mjs
herramientas/              scripts de desarrollo, no se publican al navegador
```

## Probarlo en local

Hace falta un servidor, porque el juego usa módulos de JavaScript y carga el
banco con `fetch`. Abrir `index.html` con doble clic no funciona.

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
