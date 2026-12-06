# Instrucciones para Claude: plantillas de web-ports

Este repositorio contiene **dos plantillas** que se aplican a otros repos de web-ports (juegos portados al navegador):

| Nombre (como lo dirá el usuario) | Carpeta | Origen |
| --- | --- | --- |
| **launcher-bardock** («la plantilla del launcher») | `plantillas/launcher-bardock/` | Metal Slug Web |
| **gamepad-gboy** («la plantilla de los controles / del mando») | `plantillas/gamepad-gboy/` | GBoy-JS |

Frase típica: *«Usa la plantilla launcher-bardock para el launcher y gamepad-gboy para los controles del juego»*.

## Antes de empezar

1. Lee `plantillas/launcher-bardock/NOTAS.md` y `plantillas/gamepad-gboy/NOTAS.md`.
2. En el repo del port, averigua:
   - Cómo se carga y arranca el motor (función de creación de Emscripten, emulador JS, `callMain`…).
   - Cómo recibe la entrada (máscara de bits, objeto joypad, eventos de teclado sintéticos…).
   - La resolución nativa, que define `--game-aspect`.
   - Los botones del juego, que definen las acciones del gamepad.
   - Si tiene save states, mods u opciones de inicio (nivel, dificultad…).
3. Si falta un dato que solo puede dar el usuario (sprites, logo, colores preferidos), pregúntale. Si no, sigue con valores razonables y explícalos al final.

## Pasos para aplicar las plantillas

1. **Copia** `plantillas/launcher-bardock/*` a la carpeta web del port (p. ej. `dist/`) y `plantillas/gamepad-gboy/` a `dist/gamepad/`. Renombra `gamepad-config.ejemplo.js` como `gamepad-config.js`.
2. **Rutas**: en `index.html`, cambia las 3 líneas `../gamepad-gboy/…` por `gamepad/…` (busca `CLAUDE:RUTA`).
3. **Textos del juego**: sustituye todo lo marcado con `CLAUDE:` y `[JUEGO]` en `index.html` (título, descripción, alt, tagline, eyebrows, enlace al GitHub del port).
4. **Imágenes**: personajes del propio juego (PNG transparente de unos 240×304, pixel-art sin suavizado) en lugar de `assets/player1.svg` y `assets/player2.svg`, el logo en lugar de `assets/logo.svg`, y los iconos `pwa-*.png`.
5. **Paleta** (obligatorio, los colores no se heredan): edita solo el bloque `PERSONALIZAR` de `launcher.css` y `gamepad.css` siguiendo la tabla de `launcher-bardock/NOTAS.md`. Actualiza `theme-color` y `manifest.webmanifest`.
6. **Opciones de partida**: cambia los campos de ejemplo por los reales del juego, con los mismos patrones (`select data-seg`, `.toggle-field`, `.mod-item`). Cada uno con `data-option="clave"`. Si el juego no tiene mods, borra `.mods`.
   - Añade `data-live` **solo** a las opciones que el motor puede cambiar en caliente (velocidad, turbo, filtros…) y aplícalas en `adapter.js → setOption(clave, valor)`. Nunca en opciones de arranque (nivel inicial, cargar partida). Si ninguna lo admite, quita los `data-live` de ejemplo y no implementes `setOption`.
7. **Controles**: en `gamepad-config.js`, define acciones, controles y diseños según los botones del juego (ver la cabecera del archivo y las recetas de `gamepad-gboy/NOTAS.md`).
8. **Motor**: reescribe `adapter.js` implementando `window.WebPortEngine` (`load`, `start`, `pause`, `setInput`, `reset` y, si se puede, `saveState`, `loadState`, `hasState`). Traduce `setInput(state)` al formato del motor.
9. **launcher.js**: cambia solo el bloque `CONFIG`:
   - `storagePrefix` propio del port.
   - `splitScreen`: `false` si el juego no admite 2 jugadores a la vez. Si los admite, el motor activa su modo 2J con `options.splitScreen` y lee J2 de `setInput(state, 1)`; ajusta el diseño `duo` de `gamepad-config.js` y los `data-action` de la barra `#duo-bar` (Select/Start, o Crédito/Start en arcades).
   - `frame`: el marco del propio juego en `assets/frame.png` (nine-slice, `slice` = tamaño de esquina). Pon también su patrón de fondo en `--game-bg-image`.
10. **sw.js**: prefijo y número de `CACHE`, y la lista `ASSETS` con todos los archivos reales (motor, wasm, datos).
11. **Comprueba** con Playwright en escritorio y en móvil (vertical y horizontal): que el launcher se ve, que el botón Jugar arranca, que el mando táctil y el teclado mueven el juego, y que el menú de pausa, el remapeo y el editor funcionan. `scripts/capturas.cjs` sirve de modelo.

## Qué NO hacer

- No cambies la **distribución** ni el **orden** del launcher: píldora «WEB Port by Bardock» → personajes con movimiento → logo → Jugar → Teclado y mandos / Instalar → chips. Tampoco el texto ni el enlace de la píldora.
- No reutilices la **paleta** de otro port ni dejes la neutra de la plantilla sin decidirlo con el usuario.
- No edites `gamepad.js` para adaptarlo a un juego; todo va en `gamepad-config.js`. Si hace falta una función nueva y general, añádela en este repo para que la reciban todos los ports.
- No escribas colores `#hex` sueltos en las reglas CSS; usa las variables.
- No borres las notas `CLAUDE:` del archivo copiado hasta haber completado lo que piden. Puedes dejarlas como documentación.

## Mantener este repo

- Si mejoras una plantilla en un port y la mejora es general, tráela aquí.
- Para regenerar las capturas del README: `node scripts/capturas.cjs docs/capturas-png/` y conviértelas a JPG en `docs/capturas/`.
