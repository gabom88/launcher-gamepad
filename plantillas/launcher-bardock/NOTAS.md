# Plantilla «launcher-bardock» — notas de uso

Launcher y menú de pausa de **Metal Slug Web** ([gabom88/metalslug-webport](https://github.com/gabom88/metalslug-webport)) convertidos en plantilla.

## Archivos

| Archivo | Qué es | ¿Se edita por juego? |
| --- | --- | --- |
| `index.html` | Estructura del launcher, juego, menú de pausa, diálogos y editor de pantalla. | **Sí**: textos e imágenes marcados con `CLAUDE:` / `[JUEGO]` y las opciones de partida |
| `launcher.css` | Estilo completo. | **Solo** el bloque `PERSONALIZAR` de `:root` (paleta y `--game-aspect`) |
| `launcher.js` | Lógica genérica: botones segmentados, opciones recordadas, menú, guardar/cargar, ajustar pantalla, reiniciar, PWA. | **Solo** `CONFIG.storagePrefix` |
| `adapter.js` | Puente con el motor del juego (`window.WebPortEngine`). **La versión incluida es una demo.** | **Sí**: se reescribe para el motor real |
| `manifest.webmanifest`, `sw.js` | PWA y caché para jugar sin conexión. | **Sí**: nombre, colores, lista de archivos y versión de caché |
| `assets/` | `player1`, `player2` y `logo` de relleno. | **Sí**: se sustituyen por los del juego |
| `pwa-*.png` | Iconos de relleno. | **Sí** |

## Distribución que se conserva

Tarjeta principal (izquierda en escritorio, arriba en móvil):

1. Píldora **«[WEB] Port by Bardock»** con enlace a X.
2. **Personajes** con animación idle (subir y bajar 5 px cada 3,2 s, el segundo desfasado medio ciclo) y brillo radial que late detrás.
3. **Logo** del juego y **frase corta**.
4. Botón **JUGAR** con brillo que lo recorre, **barra de carga** y texto de estado.
5. **Teclado y mandos** e **Instalar app**, este último solo si el navegador lo permite.
6. **Chips** de características.

Columna derecha: **Opciones de partida** (campos, interruptores y rejilla de **Mods**) y la tarjeta desplegable **Instalar en el móvil**. Debajo, el pie con enlaces.

En el juego: botón de **pausa flotante** en forma de píldora, **menú de pausa** con logo, «Continuar partida», mosaicos (Tu partida / Controles / Pantalla y rendimiento), pie con Reiniciar y Volver al inicio, y una **confirmación arcade** al reiniciar.

## Cómo elegir la paleta (lo único que NO se conserva)

Cada port tiene colores propios, sacados del juego. En `launcher.css` → `:root` → `PERSONALIZAR`:

| Variable | De dónde sacarla | Metal Slug (referencia) |
| --- | --- | --- |
| `--accent` | Color más llamativo del logo | `#f4b740` (dorado) |
| `--accent-2` | `--accent` más claro | `#ffd27a` |
| `--accent-deep` | `--accent` muy oscuro (sombra 3D del botón) | `#9b6a1c` |
| `--accent-text` | Texto legible sobre `--accent` (casi negro o blanco) | `#241704` |
| `--fire` | Segundo color del logo o del juego | `#e2551f` (fuego) |
| `--bg`, `--bg-2`, `--card`, `--card-2`, `--field` | Tono oscuro del ambiente del juego (no negro puro) | verdes militares `#12140f`, `#1b1f17`… |
| `--text`, `--muted`, `--dim` | Blanco roto y dos grises con el mismo matiz que el fondo | `#f5eedc`, `#aab09d`, `#828a76` |
| `--stripe-dark` | Color oscuro de la franja superior y del borde arcade | `#1a1a14` |
| `--game-bg` | Fondo detrás del juego (color o patrón del propio juego) | `url(bg-pattern.png)` |

Actualiza también `theme-color` en `index.html` y `background_color`/`theme_color` en `manifest.webmanifest` con el valor de `--bg`.

La franja diagonal superior (`body:not(.playing)::before`) era una cinta de peligro temática de Metal Slug. Adáptala o quítala.

## Interfaz del motor (`adapter.js`)

Obligatorias: `load({onStatus})`, `start(options, canvas)`, `pause(bool)`, `setInput(state)` y `reset()`.
Opcionales: `saveState()`, `loadState()`, `hasState()`, `setDisplayMode(mode)`, `onAction(id)` y `setOption(clave, valor)`.

## Opciones de partida: `data-option` y `data-live`

| Atributo | Efecto |
| --- | --- |
| `data-option="clave"` | Se recuerda en el navegador y llega a `engine.start({ clave: valor })` al pulsar Jugar |
| `data-live` | Además se copia al menú de pausa («Ajustes de partida»), sincronizada con el launcher, y cada cambio llama a `engine.setOption('clave', valor)` |
| `data-live-label="Texto"` | Nombre en el menú de pausa (por defecto, el de la etiqueta del launcher) |

- Funciona con `<select>` (también `data-seg`) y con interruptores `checkbox`.
- Los checkbox llegan como `true`/`false` y los selects como texto.
- Si el adaptador no tiene `setOption`, no se muestra ninguna copia en pausa.
- Pon `data-live` solo en opciones que el motor pueda aplicar en caliente. Las de arranque (nivel inicial, continuar partida) nunca lo llevan.

`options` contiene un valor por cada `data-option` del HTML. `state` contiene un booleano por cada acción «hold» de `gamepad-config.js`. Encontrarás un ejemplo de Metal Slug en los comentarios de `adapter.js`.

## Partes de Metal Slug que NO entran en la plantilla (añadir si el juego lo necesita)

- Pantalla dividida para dos jugadores (`#duo`), guía del primer arranque (moneda → start), marco nine-slice alrededor del juego, enlace oculto sobre el crédito de la pantalla de título y overclock. Puedes consultarlos en `dist/app.mjs` y `dist/style.css` del repositorio original.
