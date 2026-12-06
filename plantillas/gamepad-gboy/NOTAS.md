# Plantilla «gamepad-gboy» — notas de uso

Mando táctil, teclado y mandos físicos de **GBoy-JS** ([gabom88/gboy-js](https://github.com/gabom88/gboy-js)), separado de la app para reutilizarlo en cualquier web-port.

## Archivos

| Archivo | Qué es | ¿Se edita por juego? |
| --- | --- | --- |
| `gamepad.js` | Motor del mando: capa táctil, cruceta 3D, vibración, teclado, mandos USB/Bluetooth, editor de controles, remapeo y ajustes. Expone `window.WebPortGamepad`. | **No** |
| `gamepad.css` | Estilo GBoy-JS de botones y paneles. | **Solo** el bloque `PERSONALIZAR` de `:root` (colores) |
| `gamepad-config.ejemplo.js` | Acciones, controles en pantalla y diseños por orientación. Define `window.GAMEPAD_CONFIG`. | **Sí**: se copia como `gamepad-config.js` y se adapta |

## Qué se conserva de GBoy-JS

- **Cruceta «modelo B»**: SVG con 9 estados que se hunde hacia el lado pulsado; 8 sectores con diagonales de 40°.
- **Botones A/B** convexos dentro de un **hueco ovalado inclinado** (`wells`), con etiqueta en cursiva debajo.
- **Start/Select** como píldoras de goma inclinadas −25° en su ranura.
- **Botones pequeños** de goma (turbo, menú…).
- **Zona táctil generosa** (20-30 % mayor que el dibujo), **deslizar el dedo** entre botones, el primer botón se mantiene al deslizar de B a A.
- **Vibración**: Vibration API en Android y truco del switch nativo en iOS 18+.
- **Editor**: tocar para seleccionar, arrastrar, pellizcar para cambiar tamaño, chips, tamaño, transparencia por botón, opacidad general, mostrar u ocultar y restablecer. Guarda un diseño por orientación. El panel se arrastra por su asa.
- **Remapeo**: fila por acción con ⌨️ y 🎮, ventana de captura (Esc cancela, Supr quita), «Quitar», «Restablecer», estado del mando conectado y nombres estilo Xbox. Una tecla o botón solo controla una acción.
- **Ajustes**: controles táctiles (automático / siempre / ocultar), opacidad, vibración y botón turbo (mantener / activar-desactivar).
- **Start + Select** en el mando físico abre el menú.

## Uso mínimo (sin el launcher)

```html
<link rel="stylesheet" href="gamepad/gamepad.css">
<script defer src="gamepad/gamepad.js"></script>
<script defer src="gamepad/gamepad-config.js"></script>
<script defer>
  addEventListener('DOMContentLoaded', () => {
    const pad = WebPortGamepad.create(Object.assign({}, GAMEPAD_CONFIG, {
      root: document.getElementById('game'),       // contenedor del juego
      storageKey: 'mijuego.gamepad.v1',
      onInput: (state) => motor.setInput(state),     // { up, down, a, b, … }
      onPress: (accion) => { if (accion === 'menu') abrirMenu(); },
      isBlocked: () => menuAbierto,                  // ignora la entrada con menús abiertos
    }));
    pad.setActive(true);                             // muestra la capa al empezar la partida
    pad.renderMapping(document.getElementById('panel-mapeo'));
    pad.renderSettings(document.getElementById('panel-ajustes'));
  });
</script>
```

## API de `WebPortGamepad.create(opciones)`

**Opciones**: `root`, `actions`, `controls`, `layouts`, `wells`, `storageKey`, `onInput(state)`, `onPress(id, origen)`, `isBlocked()`, `onEditStart()`, `onEditEnd()`, `onEditRequest()`, `menuCombo` (por defecto `['start','select']`), `maxUnit`.

Opciones para **varias instancias** (pantalla dividida):

| Opción | Efecto |
| --- | --- |
| `embedded: true` | La capa ocupa su contenedor (`position: absolute`) y no la pantalla; sin márgenes de seguridad |
| `angle: () => grados` | Giro de la capa (0, 90, 180, 270); los toques y el editor se «desgiran» |
| `layoutName: () => 'duo'` | Diseño que usa en lugar de `portrait`/`landscape` |
| `keyboard: false` | No escucha el teclado |
| `gamepads: false` | No lee mandos físicos |
| `padIndex: n` | Solo lee el mando físico número `n` (0, 1…). `null` = todos |
| `defaults: {…}` | Ajustes iniciales distintos de los de serie |
| `onChange(settings)` | Se llama al guardar ajustes (para que otras instancias hagan `reload()`) |

**Devuelve**: `setActive(bool)`, `render()`, `releaseAll()`, `startEditing()`, `stopEditing()`, `renderMapping(el)`, `renderSettings(el)`, `setTouchMode('auto'|'always'|'never')`, `setTouchHidden(bool)` (oculta el táctil sin cambiar el ajuste), `setPadIndex(n)`, `reload()` (vuelve a leer los ajustes guardados), `keyLabelFor(id)` y las propiedades `settings`, `editing`, `touchVisible` e `isTouch`.

## Colores

Los colores del mando dependen del juego y de su logo. Cámbialos **solo** en `:root` de `gamepad.css`:

- `--gp-ab*`: botones de acción (en GBoy-JS, el granate de la DMG). Suele ser el color principal del logo.
- `--gp-pill*`: Start, Select y botones pequeños. Un gris o un tono oscuro del juego.
- `--gp-dpad*`: cruceta. Un gris mate casi siempre funciona.
- `--gp-ui-*`: paneles. Heredan del launcher (`--accent`, `--card`…), así que normalmente no se tocan.

## Recetas

- **Arcade de 3-4 botones** (Metal Slug): acciones `fire`, `jump` y `grenade` como `face`, `coin` y `start` como `pill`. Usa `wells: [['fire','jump']]` y deja el tercero suelto.
- **Botón turbo opcional** oculto por defecto: `visible: false` en `layouts`.
- **Menú táctil propio** (sin launcher): descomenta `menu` en `controls` y `layouts` (`alwaysVisible: true`).
- **Dos jugadores**: cada instancia es un jugador. El launcher-bardock ya lo hace en su pantalla dividida: tres instancias con el mismo `storageKey` (principal = teclado + mando 1; una por mitad con `embedded`, `angle`, `layoutName: () => 'duo'`; la de J2 con `padIndex: 1`). Añade el diseño `duo` en `layouts` (fracciones de la mitad de cada jugador, controles en el ~35 % inferior).
