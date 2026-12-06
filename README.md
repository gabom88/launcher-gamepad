# launcher-gamepad

**Plantillas reutilizables para web-ports de videojuegos**: el launcher de *Metal Slug Web* y el mando (táctil, teclado y mandos físicos) de *GBoy-JS*, listos para aplicarlos a cualquier port nuevo.

La idea es poder decirle a Claude:

> **«Usa la plantilla launcher-bardock para el launcher y gamepad-gboy para los controles del juego»**

Claude lee [`CLAUDE.md`](CLAUDE.md), copia las plantillas al port y adapta solo lo que cambia de un juego a otro: textos, imágenes, colores, opciones, botones y conexión con el motor.

<p align="center">
  <img src="docs/capturas/escritorio-launcher.jpg" width="820" alt="Launcher en escritorio">
</p>

---

## 📦 Contenido

```
launcher-gamepad/
├── CLAUDE.md                     ← instrucciones para Claude (cómo aplicar las plantillas)
├── plantillas/
│   ├── launcher-bardock/         ← launcher + menú de pausa (de Metal Slug Web)
│   │   ├── index.html            estructura, con notas «CLAUDE:» dentro
│   │   ├── launcher.css          estilo; colores en el bloque PERSONALIZAR
│   │   ├── launcher.js           lógica genérica (no sabe nada del juego)
│   │   ├── adapter.js            puente con el motor (DEMO incluida)
│   │   ├── manifest.webmanifest  PWA
│   │   ├── sw.js                 caché sin conexión
│   │   ├── assets/               personajes, logo, marco y fondo de relleno
│   │   └── NOTAS.md
│   └── gamepad-gboy/             ← mando táctil + teclado + mandos (de GBoy-JS)
│       ├── gamepad.js            motor del mando (no se edita)
│       ├── gamepad.css           estilo; colores en el bloque PERSONALIZAR
│       ├── gamepad-config.ejemplo.js   acciones, botones y posiciones
│       └── NOTAS.md
├── scripts/capturas.cjs          prueba con Playwright + capturas
└── docs/capturas/                imágenes de este README
```

| Plantilla | Origen | Qué conserva |
| --- | --- | --- |
| **launcher-bardock** | [metalslug-webport](https://github.com/gabom88/metalslug-webport) | Distribución del launcher (píldora *WEB Port by Bardock* → personajes con movimiento → logo → Jugar → Teclado y mandos → chips), opciones de partida y mods, tarjeta de instalación, menú de pausa en mosaicos, confirmación arcade, área de juego con marco y fondo propio, editor «Ajustar pantalla» y **pantalla dividida para 2 jugadores** con el mando duplicado |
| **gamepad-gboy** | [gboy-js](https://github.com/gabom88/gboy-js) | Cruceta 3D, botones A/B en hueco ovalado, Start/Select inclinados, vibración, editor de controles, remapeo de teclado y mando, y ajustes del mando táctil |

> 🎨 **Los colores no forman parte de la plantilla.** Cada port usa la paleta de su juego y su logo. La plantilla trae una paleta neutra (azul lavanda) solo como punto de partida. Consulta la sección [Paleta](#5-paleta-de-colores-del-juego).

---

## 📸 Capturas

### Launcher

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/capturas/movil-launcher.jpg" width="240" alt="Launcher en el móvil"><br><sub>Launcher en el móvil</sub></td>
    <td align="center" width="67%"><img src="docs/capturas/escritorio-teclado-mandos.jpg" width="520" alt="Diálogo Teclado y mandos"><br><sub>«Teclado y mandos»: remapeo de gamepad-gboy</sub></td>
  </tr>
</table>

### Mando táctil (gamepad-gboy)

<table>
  <tr>
    <td align="center"><img src="docs/capturas/movil-juego.jpg" width="240" alt="Jugando en vertical"><br><sub>Vertical (A pulsado)</sub></td>
    <td align="center"><img src="docs/capturas/movil-editor-controles.jpg" width="240" alt="Editor de controles"><br><sub>Editor de controles</sub></td>
    <td align="center"><img src="docs/capturas/movil-menu-pausa.jpg" width="240" alt="Menú de pausa en el móvil"><br><sub>Menú de pausa</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/capturas/movil-horizontal-juego.jpg" width="720" alt="Jugando en horizontal"><br><sub>Horizontal: cada orientación tiene su propio diseño</sub></p>

### Pantalla dividida (2 jugadores)

<table>
  <tr>
    <td align="center"><img src="docs/capturas/movil-dividida.jpg" width="260" alt="Pantalla dividida"><br><sub>J2 arriba (girado) y J1 abajo, cada uno con su mando</sub></td>
    <td align="center"><img src="docs/capturas/movil-dividida-editor.jpg" width="260" alt="Editor en pantalla dividida"><br><sub>Editor del mando en modo pantalla dividida</sub></td>
  </tr>
</table>

### Área de juego: marco y fondo propio

<p align="center"><img src="docs/capturas/escritorio-ajustar-pantalla.jpg" width="720" alt="Ajustar pantalla"><br><sub>«Ajustar pantalla»: el juego se mueve y escala con su marco sobre su propio fondo</sub></p>

### Configuración

<table>
  <tr>
    <td align="center"><img src="docs/capturas/escritorio-captura.jpg" width="400" alt="Captura de tecla"><br><sub>Asignar una tecla o botón</sub></td>
    <td align="center"><img src="docs/capturas/escritorio-ajustes-tactil.jpg" width="400" alt="Ajustes del mando táctil"><br><sub>Ajustes del mando táctil</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/capturas/escritorio-menu-pausa.jpg" width="400" alt="Menú de pausa"><br><sub>Menú de pausa</sub></td>
    <td align="center"><img src="docs/capturas/escritorio-reiniciar.jpg" width="400" alt="Confirmación arcade"><br><sub>Confirmación de reinicio estilo arcade</sub></td>
  </tr>
</table>

---

## 🚀 Probar la demo

La plantilla funciona tal cual, con un **motor de demostración** (`adapter.js`): un personaje que se mueve con la cruceta, salta con A, cambia de color con B y muestra en pantalla las entradas y opciones que recibe.

```bash
git clone https://github.com/gabom88/launcher-gamepad
```

```bash
cd launcher-gamepad && npx serve .
```

Abre `http://localhost:3000/plantillas/launcher-bardock/` (también funciona con `python3 -m http.server` o con GitHub Pages).

---

## 📘 Tutorial: aplicar las plantillas a un port nuevo

### Opción A: con Claude (recomendada)

Abre el repo del port nuevo y escribe:

> Usa la plantilla **launcher-bardock** para el launcher y **gamepad-gboy** para los controles del juego (repo `gabom88/launcher-gamepad`). Los colores salen del logo del juego.

Claude sigue [`CLAUDE.md`](CLAUDE.md), y si le falta algo, como los sprites de los personajes, te lo pregunta. También puedes pedir solo una de las dos plantillas.

### Opción B: a mano, paso a paso

#### 1. Copiar archivos

```
port-nuevo/dist/
├── index.html, launcher.css, launcher.js, adapter.js, manifest.webmanifest, sw.js
├── assets/            (personajes y logo)
├── pwa-180.png, pwa-192.png, pwa-512.png, pwa-maskable.png
└── gamepad/
    ├── gamepad.js
    ├── gamepad.css
    └── gamepad-config.js   ← copia de gamepad-config.ejemplo.js
```

En `index.html`, busca `CLAUDE:RUTA` y cambia `../gamepad-gboy/` por `gamepad/` (son 3 líneas; la tercera apunta a `gamepad-config.js`).

#### 2. Textos e imágenes

Busca `[JUEGO]` y `CLAUDE:` en `index.html` y sustituye título, descripción, *tagline*, *eyebrows* y enlace al GitHub. **No toques** la píldora «WEB Port by Bardock».

- **Personajes**: sprites del propio juego, PNG transparente de unos 240×304. Si solo hay uno, borra el segundo `<img>`. El movimiento *idle* y el brillo ya vienen incluidos.
- **Logo**: PNG o SVG transparente, proporción de unos 1,7:1.

#### 3. Opciones de partida y mods

Sustituye los campos de ejemplo por los reales. Hay tres patrones:

```html
<!-- Selección en botones (data-short = texto corto; data-seg-none = «ninguna») -->
<select id="dificultad" data-seg data-option="dificultad">
  <option value="0" data-short="Fácil">Fácil</option>
  <option value="1" data-short="Normal" selected>Normal</option>
</select>

<!-- Interruptor -->
<label class="switch-row toggle-field"><span>Sangre</span>
  <input type="checkbox" role="switch" data-option="sangre"></label>

<!-- Tarjeta de mod: ver .mod-item en index.html -->
```

Todo lo que tenga `data-option` **se recuerda solo** y llega al motor en `engine.start(options)`.

**Opciones que se cambian durante la partida (`data-live`).** Si el motor puede aplicar una opción en caliente, añade `data-live`:

```html
<select id="speed" data-seg data-option="speed" data-live>…</select>
```

La opción aparece automáticamente en el menú de pausa, dentro de «Ajustes de partida», sincronizada con el launcher. Cada cambio llama a `engine.setOption('speed', valor)`. Úsalo con velocidad, turbo o filtros, pero **no** con opciones de arranque como el nivel inicial. `data-live-label="Texto"` cambia el nombre que se muestra en el menú.

| Atributo | Efecto |
| --- | --- |
| `data-option="clave"` | Se recuerda y llega a `engine.start({ clave })` |
| `data-live` | Además aparece en el menú de pausa y llega a `engine.setOption('clave', valor)` |
| `data-live-label` | Nombre alternativo en el menú de pausa |

<p align="center"><img src="docs/capturas/escritorio-menu-pausa.jpg" width="520" alt="Ajustes de partida en el menú de pausa"><br><sub>«Velocidad» y «Disparo turbo» llevan <code>data-live</code>: se pueden cambiar en pausa</sub></p>

#### 4. Controles del juego

Edita `gamepad/gamepad-config.js`:

```js
actions: [
  { id: 'up', name: 'Arriba', keys: ['ArrowUp', 'KeyW'], pad: ['b12', 'a1-'] },
  // …
  { id: 'fire', name: 'Disparo', keys: ['KeyJ'], pad: ['b0'] },
  { id: 'menu', name: 'Menú', keys: ['Escape'], pad: ['b16'], kind: 'press', global: true },
],
controls: {
  dpad: { type: 'dpad', name: 'Cruceta', w: 40, h: 40 },
  fire: { type: 'face', name: 'Disparo', w: 17, h: 17, label: 'FIRE' },
  start: { type: 'pill', name: 'Start', w: 16, h: 8, label: 'START' },
},
layouts: { portrait: { dpad: { x: .24, y: .74 }, /* … */ }, landscape: { /* … */ } },
wells: [['fire', 'jump']],
```

Tipos de botón: `dpad`, `face` (redondo grande), `pill` (Start/Select) y `mini` (pequeño de goma). En la cabecera del archivo encontrarás todas las opciones.

#### 5. Paleta de colores del juego

Edita **solo** el bloque `PERSONALIZAR` de `launcher.css` y `gamepad.css`:

| Variable | Qué poner |
| --- | --- |
| `--accent` / `--accent-2` / `--accent-deep` | Color principal del logo: normal, claro y muy oscuro |
| `--accent-text` | Texto legible encima de `--accent` |
| `--fire` | Segundo color del logo o del juego |
| `--bg`, `--card`… | Tonos oscuros del ambiente del juego |
| `--gp-ab*` | Botones de acción del mando |
| `--game-aspect` | Proporción del juego (`304 / 224`, `10 / 9`, `4 / 3`…) |
| `--game-bg`, `--game-bg-image` | Fondo propio detrás del juego (color y patrón del juego) |

Ejemplo de referencia, **Metal Slug**: `--accent: #f4b740` (dorado), `--fire: #e2551f` y fondos verde militar (`#12140f`).

#### 6. Conectar el motor

Reescribe `adapter.js`:

```js
window.WebPortEngine = {
  async load({ onStatus }) { /* descargar motor y datos */ },
  async start(options, canvas) { /* arrancar con las opciones del launcher */ },
  pause(paused) { /* menú o editores abiertos */ },
  setInput(state, player) { /* { up, down, fire, … } → formato del motor; player 0 = J1, 1 = J2 */ },
  async reset() { },
  // opcionales:
  async saveState() { }, async loadState() { }, async hasState() { },
  setOption(clave, valor) { /* opciones con data-live, cambiadas en pausa */ },
};
```

Si no implementas `setOption`, las opciones con `data-live` no aparecen en el menú de pausa y solo se aplican al empezar.

Si no implementas `saveState`, la sección «Tu partida» del menú se oculta sola.

#### 7. Últimos ajustes

- `launcher.js`, bloque `CONFIG`:
  - `storagePrefix: 'mijuego'`.
  - `splitScreen`: `true` si el juego tiene 2 jugadores simultáneos (el motor recibe `options.splitScreen` y la entrada de J2 en `setInput(state, 1)`), `false` para quitar la opción.
  - `frame: { image: 'assets/frame.png', slice: 4 }`: marco *nine-slice* del juego (`image: null` = borde de color, `false` = sin marco).
- `gamepad-config.js`: diseño `duo` (posición de los controles en cada mitad de la pantalla dividida).
- `assets/bg-pattern.svg`: cámbialo por el patrón de fondo del juego.
- `sw.js`: nombre y número de caché y lista de archivos.
- `manifest.webmanifest`: nombre, colores e iconos.

#### 8. Probar

Prueba en escritorio y en móvil (vertical y horizontal): que el botón Jugar arranca, que el teclado, el mando táctil y un mando físico mueven el juego, y que el menú de pausa, el remapeo y el editor de controles funcionan. `scripts/capturas.cjs` es un ejemplo de prueba automatizada con Playwright.

---

## 🎮 Funciones incluidas

**Launcher (launcher-bardock)**
- Botón Jugar deshabilitado con barra de carga hasta que el motor está listo.
- Botones segmentados creados a partir de `<select data-seg>`, accesibles con flechas.
- Opciones recordadas por navegador; las marcadas con `data-live` también se cambian en el menú de pausa.
- Menú de pausa que pausa el motor; diseño en dos columnas en móviles en horizontal.
- Guardar y cargar estado, autoguardado cada 10 s y carga automática al empezar.
- Imagen original o estirada, pantalla completa y ajuste de posición y tamaño de la pantalla por orientación (arrastrar, pellizcar o rueda).
- Área de juego con marco *nine-slice* y fondo propio, independientes del launcher.
- Pantalla dividida para 2 jugadores: J2 girado frente a J1, un mando táctil por jugador, barra central de Select/Start, mando físico 1 y 2 repartidos, pantalla completa en vertical y compensación del giro del aparato.
- Confirmación de reinicio estilo arcade, sin zoom accidental, PWA instalable y uso sin conexión.
- Respeta `prefers-reduced-motion`.

**Mando (gamepad-gboy)**
- Cruceta 3D, botones con relieve y hueco ovalado, y Start/Select inclinados.
- Zona táctil generosa, deslizar entre botones y vibración (Android e iOS 18+).
- Editor: mover, pellizcar, tamaño, transparencia, opacidad general y mostrar u ocultar, con un diseño por orientación (y otro para la pantalla dividida).
- Varias instancias a la vez (incrustadas y giradas), cada una con su mando físico.
- Remapeo de teclado y mando (Xbox, PlayStation, Switch Pro, 8BitDo…), captura con Esc/Supr y restablecer.
- Turbo (mantener o activar), autodisparo, Start + Select para abrir el menú y opuestos cancelados.

---

Hecho por [Bardock](https://x.com/bardock_dev).
