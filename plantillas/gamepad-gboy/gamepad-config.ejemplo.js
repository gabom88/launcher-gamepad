/* ==========================================================================
 * PLANTILLA «gamepad-gboy» · configuración de ejemplo
 * --------------------------------------------------------------------------
 * Esta es la ÚNICA parte que se adapta a cada juego. El ejemplo reproduce el
 * mando de GBoy-JS (cruceta, A, B, A/B turbo, Start, Select, Turbo).
 *
 * ─── NOTAS PARA CLAUDE ────────────────────────────────────────────────────
 * ACCIONES (actions): todo lo que el jugador puede pulsar.
 *   id      Identificador. La cruceta SIEMPRE usa 'up' 'down' 'left' 'right'.
 *   name    Texto en español para el remapeo y el editor.
 *   keys    Teclas por defecto (KeyboardEvent.code). Varias permitidas.
 *   pad     Mando por defecto: 'b<n>' = botón n, 'a<n>+'/'a<n>-' = eje n.
 *           Mapeo «standard»: b0 A, b1 B, b2 X, b3 Y, b4 LB, b5 RB, b6 LT,
 *           b7 RT, b8 Select, b9 Start, b12-15 cruceta, b16 Home;
 *           a0/a1 stick izquierdo.
 *   kind    'hold' (por defecto: pulsada mientras se mantiene, llega en
 *           onInput) o 'press' (acción puntual: llega en onPress, p. ej.
 *           menú, guardar, cargar).
 *   global  true = funciona aunque haya un diálogo abierto (solo 'menu').
 *   fireOn  'down' (por defecto) o 'up' para acciones 'press' táctiles.
 *   latch   true = respeta el ajuste «Botón turbo: mantener / activar».
 *   autofire 'a' = mientras se mantiene, pulsa y suelta la acción 'a'.
 *   mappable false = no aparece en la lista de remapeo.
 *
 * CONTROLES (controls): botones dibujados en pantalla.
 *   type    'dpad' | 'face' (redondo grande) | 'pill' (Start/Select) |
 *           'mini' (pequeño de goma, etiqueta con símbolo).
 *   action  Acción que dispara (por defecto, el mismo id del control).
 *   name    Nombre en el chip del editor.
 *   w, h    Tamaño base en «unidades» (1 u ≈ 1 % del lado más corto).
 *           Referencia GBoy-JS: dpad 40×40, face 17×17, pill 16×8, mini 10×10.
 *   label   Texto/símbolo sobre o bajo el botón.
 *   alwaysVisible  true = se ve aunque el táctil esté oculto (p. ej. menú).
 *
 * DISEÑOS (layouts): posición por orientación. x, y = centro en fracción de
 *   la pantalla (0-1). Extras: visible:false (oculto por defecto, el jugador
 *   lo activa en el editor), opacity, size, aboveDpad:true (justo encima
 *   de la cruceta).
 *
 * DISEÑO 'duo' (pantalla dividida del launcher-bardock): x, y son fracciones
 *   de la MITAD de cada jugador (ya girada para él). El juego ocupa la parte
 *   de arriba, así que los controles van en el ~35 % inferior. Start/Select
 *   suelen ir ocultos porque la barra central del launcher ya los tiene.
 *
 * HUECOS (wells): parejas de botones 'face' que comparten el hueco ovalado.
 *
 * Para un arcade tipo Metal Slug: acciones fire/jump/grenade como 'face',
 * coin/start como 'pill', y kind:'press' no hace falta (los pulsos de
 * moneda/inicio los gestiona el adaptador del motor).
 * ========================================================================== */
window.GAMEPAD_CONFIG = {
    actions: [
        { id: 'up', name: 'Arriba', keys: ['ArrowUp', 'KeyW'], pad: ['b12', 'a1-'] },
        { id: 'down', name: 'Abajo', keys: ['ArrowDown', 'KeyS'], pad: ['b13', 'a1+'] },
        { id: 'left', name: 'Izquierda', keys: ['ArrowLeft', 'KeyA'], pad: ['b14', 'a0-'] },
        { id: 'right', name: 'Derecha', keys: ['ArrowRight', 'KeyD'], pad: ['b15', 'a0+'] },
        { id: 'a', name: 'A', keys: ['KeyX', 'KeyK'], pad: ['b1', 'b3'] },
        { id: 'b', name: 'B', keys: ['KeyZ', 'KeyJ'], pad: ['b0', 'b2'] },
        { id: 'turboA', name: 'A turbo', keys: ['KeyC'], pad: [], autofire: 'a' },
        { id: 'turboB', name: 'B turbo', keys: ['KeyV'], pad: [], autofire: 'b' },
        { id: 'start', name: 'Start', keys: ['Enter'], pad: ['b9'] },
        { id: 'select', name: 'Select', keys: ['ShiftRight', 'Backspace'], pad: ['b8'] },
        { id: 'turbo', name: 'Turbo', keys: ['Space'], pad: ['b7', 'b5'], latch: true },
        { id: 'menu', name: 'Menú', keys: ['Escape'], pad: ['b16'], kind: 'press', global: true, fireOn: 'up' },
        { id: 'save', name: 'Guardar estado', keys: ['F2'], pad: ['b4'], kind: 'press' },
        { id: 'load', name: 'Cargar estado', keys: ['F4'], pad: ['b6'], kind: 'press' },
    ],

    controls: {
        dpad: { type: 'dpad', name: 'Cruceta', w: 40, h: 40 },
        a: { type: 'face', name: 'Botón A', w: 17, h: 17, label: 'A' },
        b: { type: 'face', name: 'Botón B', w: 17, h: 17, label: 'B' },
        ta: { type: 'face', action: 'turboA', name: 'A turbo', w: 17, h: 17, label: 'TURBO A' },
        tb: { type: 'face', action: 'turboB', name: 'B turbo', w: 17, h: 17, label: 'TURBO B' },
        select: { type: 'pill', name: 'Select', w: 16, h: 8, label: 'SELECT' },
        start: { type: 'pill', name: 'Start', w: 16, h: 8, label: 'START' },
        turbo: { type: 'mini', name: 'Turbo', w: 10, h: 10, label: '▶▶' },
        // Botón de menú táctil de GBoy-JS. Con el launcher-bardock NO hace falta
        // (ya tiene su botón flotante); bórralo de ahí o déjalo con visible:false.
        // menu: { type: 'mini', name: 'Menú', w: 10, h: 10, label: '☰', alwaysVisible: true },
    },

    layouts: {
        portrait: {
            dpad: { x: 0.24, y: 0.74 },
            a: { x: 0.85, y: 0.7 },
            b: { x: 0.65, y: 0.765 },
            ta: { x: 0.87, y: 0.525, visible: false },
            tb: { x: 0.69, y: 0.59, visible: false },
            select: { x: 0.37, y: 0.895 },
            start: { x: 0.57, y: 0.895 },
            turbo: { x: 0.92, y: 0.955, opacity: 0.5 },
            // menu: { x: 0.5, y: 0.6, aboveDpad: true, opacity: 0.5 },
        },
        landscape: {
            dpad: { x: 0.12, y: 0.6 },
            a: { x: 0.92, y: 0.5 },
            b: { x: 0.81, y: 0.66 },
            ta: { x: 0.92, y: 0.3, visible: false },
            tb: { x: 0.81, y: 0.46, visible: false },
            select: { x: 0.12, y: 0.92 },
            start: { x: 0.88, y: 0.92 },
            turbo: { x: 0.93, y: 0.13, opacity: 0.5 },
            // menu: { x: 0.07, y: 0.13, opacity: 0.5 },
        },
        // Pantalla dividida: una mitad de pantalla por jugador (J2 girado 180°).
        duo: {
            dpad: { x: 0.17, y: 0.78, size: 0.8 },
            a: { x: 0.86, y: 0.74, size: 0.85 },
            b: { x: 0.68, y: 0.84, size: 0.85 },
            ta: { x: 0.86, y: 0.55, visible: false, size: 0.85 },
            tb: { x: 0.68, y: 0.65, visible: false, size: 0.85 },
            select: { x: 0.4, y: 0.95, visible: false },
            start: { x: 0.6, y: 0.95, visible: false },
            turbo: { x: 0.5, y: 0.92, visible: false, opacity: 0.5 },
        },
    },

    wells: [['a', 'b'], ['ta', 'tb']],
};
