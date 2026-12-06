/* ==========================================================================
 * PLANTILLA «gamepad-gboy» · gamepad.js
 * --------------------------------------------------------------------------
 * Mando táctil + teclado + mandos físicos (USB / Bluetooth), extraído de
 * GBoy-JS (https://github.com/gabom88/gboy-js, js/gamepad.js + js/dpad.js +
 * las partes de js/app.js que manejan el editor y el remapeo) y desacoplado
 * para poder reutilizarlo en cualquier web-port.
 *
 * Incluye, igual que en GBoy-JS:
 *   - Cruceta 3D «modelo B» en SVG (9 estados, se hunde hacia el lado pulsado).
 *   - Botones redondos convexos dentro de un hueco ovalado inclinado (A/B).
 *   - Botones píldora inclinados (Start / Select) y botones pequeños de goma.
 *   - Zona táctil generosa, cruceta de 8 sectores, deslizar el dedo entre
 *     botones, vibración (Android: Vibration API; iOS 18+: truco del switch).
 *   - Editor de controles: tocar para seleccionar, arrastrar para mover,
 *     pellizcar para cambiar tamaño, chips de selección, tamaño, transparencia
 *     por botón, opacidad general, mostrar/ocultar, restablecer. Un diseño
 *     por orientación (vertical / horizontal).
 *   - Remapeo de teclado y mando: una fila por acción con ⌨️ y 🎮, ventana de
 *     captura (Esc cancela, Supr quita), «Quitar», restablecer por defecto.
 *     Una tecla o botón controla una sola acción (se quita de las demás).
 *   - Ajustes: controles táctiles (auto / siempre / ocultar), opacidad,
 *     vibración y modo del botón turbo (mantener / activar-desactivar).
 *   - Start + Select en el mando físico abre el menú.
 *
 * ─── NOTAS PARA CLAUDE ────────────────────────────────────────────────────
 * 1. NO edites este archivo para adaptarlo a un juego. Todo lo específico del
 *    juego va en la configuración que se pasa a WebPortGamepad.create(...)
 *    (acciones, controles, diseños). Ver gamepad-config.ejemplo.js y NOTAS.md.
 * 2. Este archivo es un script clásico (no módulo): expone window.WebPortGamepad.
 * 3. El módulo construye él solo su DOM (capa de controles, panel del editor
 *    y ventana de captura). La página solo aporta:
 *      - un contenedor `root` donde vive la capa táctil (normalmente la
 *        sección del juego), y
 *      - si quiere, contenedores donde pintar los ajustes y el remapeo
 *        (renderSettings(el) / renderMapping(el)).
 * 4. Los colores de los botones salen de variables CSS (--gp-*) en
 *    gamepad.css. Personalízalos allí según el juego, no aquí.
 * ========================================================================== */
(function () {
    'use strict';

    // ------------------------------------------------------------ utilidades
    const STANDARD_PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3',
        'Cruz ↑', 'Cruz ↓', 'Cruz ←', 'Cruz →', 'Home'];
    const KEY_NAMES = {
        ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', Enter: 'Enter',
        Escape: 'Esc', Backspace: 'Retroceso', ShiftLeft: 'Shift izq.', ShiftRight: 'Shift der.',
        ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', AltLeft: 'Alt izq.', AltRight: 'Alt der.',
        Tab: 'Tab', MetaLeft: 'Cmd izq.', MetaRight: 'Cmd der.',
    };

    function keyLabel(code) {
        if (KEY_NAMES[code]) {
            return KEY_NAMES[code];
        }
        return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
    }

    function connectedPads() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        return Array.from(pads).filter((pad) => pad && pad.connected);
    }

    // Nombres estilo Xbox para el mapeo «standard» (A = ✕ en PlayStation, B = ○, X = □, Y = △).
    function padLabel(binding) {
        const match = /^([ab])(\d+)([+-]?)$/.exec(binding);
        if (!match) {
            return binding;
        }
        const index = Number(match[2]);
        if (match[1] === 'b') {
            const pad = connectedPads()[0];
            const isStandard = !pad || pad.mapping === 'standard';
            return (isStandard && STANDARD_PAD[index]) || 'Botón ' + index;
        }
        const axes = { 0: ['Stick ←', 'Stick →'], 1: ['Stick ↑', 'Stick ↓'], 2: ['Stick der. ←', 'Stick der. →'], 3: ['Stick der. ↑', 'Stick der. ↓'] };
        if (axes[index]) {
            return axes[index][match[3] === '-' ? 0 : 1];
        }
        return `Eje ${index} ${match[3]}`;
    }

    // Entradas activas de un mando, como cadenas de asignación ('b0', 'a1-'…).
    function activeInputs(pad) {
        const active = [];
        pad.buttons.forEach((button, i) => {
            if (button && (button.pressed || button.value > 0.6)) {
                active.push('b' + i);
            }
        });
        pad.axes.forEach((value, i) => {
            if (value > 0.6) {
                active.push('a' + i + '+');
            } else if (value < -0.6) {
                active.push('a' + i + '-');
            }
        });
        return active;
    }

    function el(tag, className, html) {
        const node = document.createElement(tag);
        if (className) {
            node.className = className;
        }
        if (html !== undefined) {
            node.innerHTML = html;
        }
        return node;
    }

    // ----------------------------------------------------- cruceta «modelo B»
    // Cruz 3D cuya silueta exterior nunca se mueve. Al pulsar una dirección ese
    // lado baja; el lado contrario (levantado) enseña más pared. Los 9 estados
    // (reposo + 8 direcciones) se construyen una vez en un único SVG y solo se
    // muestra el actual. Copiado tal cual de GBoy-JS (js/dpad.js).
    const DpadModelB = {
        CROSS: 'M37 7 H63 V37 H93 V63 H63 V93 H37 V63 H7 V37 H37 Z',
        TRI: {
            up: 'M50 17 L57 28 H43 Z',
            down: 'M50 83 L57 72 H43 Z',
            left: 'M17 50 L28 43 V57 Z',
            right: 'M83 50 L72 43 V57 Z',
        },
        LIFT: 4.5,
        STATES: {
            rest: [], up: ['up'], down: ['down'], left: ['left'], right: ['right'],
            ul: ['up', 'left'], ur: ['up', 'right'], dl: ['down', 'left'], dr: ['down', 'right'],
        },

        key(state) {
            const v = state.up ? 'u' : state.down ? 'd' : '';
            const h = state.left ? 'l' : state.right ? 'r' : '';
            const map = { u: 'up', d: 'down', l: 'left', r: 'right' };
            if (v && h) {
                return v + h;
            }
            return map[v || h] || 'rest';
        },

        shape(x, y, fill) {
            return `<path d="${this.CROSS}" fill="${fill}" stroke="${fill}" stroke-width="4" stroke-linejoin="round" transform="translate(${x} ${y})"/>`;
        },

        state(name, pressed) {
            const id = 'dpb-' + name + '-';
            const L = this.LIFT;
            let dx = 0;
            let dy = 0;
            if (pressed.includes('up')) dy -= L;
            if (pressed.includes('down')) dy += L;
            if (pressed.includes('left')) dx -= L;
            if (pressed.includes('right')) dx += L;

            const comps = [[0, 0], [dx, 0], [0, dy], [dx, dy]]
                .filter((c, i, all) => all.findIndex((o) => o[0] === c[0] && o[1] === c[1]) === i);
            const box = 'maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"';
            const faceMasks = comps.map(([x, y], i) =>
                `<mask id="${id}m${i}" ${box}>${this.shape(x, y, '#fff')}</mask>`).join('');
            const nest = (inner) => comps.reduce((acc, _, i) => `<g mask="url(#${id}m${i})">${acc}</g>`, inner);

            const bands = { hl: [1, 1.5], sh: [-1, -1.5] };
            const bandMasks = Object.entries(bands).map(([k, [sx, sy]]) => comps.map(([x, y], i) =>
                `<mask id="${id}${k}${i}" ${box}><rect width="100" height="100" fill="#fff"/>${this.shape(x + sx, y + sy, '#000')}</mask>`).join('')).join('');
            const band = (k, color) => comps.map((_, i) =>
                `<rect width="100" height="100" fill="${color}" mask="url(#${id}${k}${i})"/>`).join('');

            const tris = Object.entries(this.TRI).map(([dir, d]) => pressed.includes(dir)
                ? `<path d="${d}" fill="#000" fill-opacity=".35" stroke="#000" stroke-opacity=".35" stroke-width="2" stroke-linejoin="round" transform="translate(0 .8)"/>
                   <path d="${d}" fill="url(#dpb-lit)" stroke="url(#dpb-lit)" stroke-width="2" stroke-linejoin="round"/>`
                : `<path d="${d}" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".1" stroke-width="2" stroke-linejoin="round" transform="translate(.5 .7)"/>
                   <path d="${d}" fill="#000" fill-opacity=".45" stroke="#000" stroke-opacity=".45" stroke-width="2" stroke-linejoin="round" transform="translate(-.3 -.4)"/>
                   <path d="${d}" fill="var(--gp-dpad-arrow, #3c3c41)" stroke="var(--gp-dpad-arrow, #3c3c41)" stroke-width="1.4" stroke-linejoin="round"/>`).join('');

            let shade = '';
            let shadeGrad = '';
            if (pressed.length) {
                const vx = Math.sign(dx);
                const vy = Math.sign(dy);
                shadeGrad = `<linearGradient id="${id}sg" gradientUnits="userSpaceOnUse" x1="${50 - vx * 10}" y1="${50 - vy * 10}" x2="${50 + vx * 45}" y2="${50 + vy * 45}">
                    <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>`;
                shade = `<path d="${this.CROSS}" fill="url(#${id}sg)" stroke="url(#${id}sg)" stroke-width="4" stroke-linejoin="round"/>`;
            }

            // Las definiciones van al <defs> raíz: en Safari las máscaras dentro de grupos ocultos fallan.
            const defs = shadeGrad + bandMasks + faceMasks;
            const body = `<g class="st st-${name}">
                ${nest(`
                    <path d="${this.CROSS}" fill="url(#dpb-face)" stroke="url(#dpb-face)" stroke-width="4" stroke-linejoin="round"/>
                    <path d="${this.CROSS}" fill="url(#dpb-spec)" stroke="url(#dpb-spec)" stroke-width="4" stroke-linejoin="round"/>
                    ${shade}
                    <g opacity=".26">${band('hl', '#fff')}</g>
                    <g opacity=".42">${band('sh', '#000')}</g>`)}
                <g transform="translate(${dx / 2} ${dy / 2})">
                    ${tris}
                    <circle cx="50" cy="50" r="9.6" fill="#fff" fill-opacity=".1" transform="translate(.4 .6)"/>
                    <circle cx="50" cy="50" r="9.6" fill="url(#dpb-dimple)"/>
                </g>
            </g>`;
            return { defs, body };
        },

        // Los colores de la cruceta se leen de variables CSS (gamepad.css: --gp-dpad-*).
        markup() {
            const states = Object.entries(this.STATES).map(([name, pressed]) => this.state(name, pressed));
            return `<svg class="dpad-b" viewBox="0 0 100 100" aria-hidden="true">
                <defs>
                    <linearGradient id="dpb-wall" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" style="stop-color:var(--gp-dpad-wall-hi, #55555b)"/><stop offset=".18" style="stop-color:var(--gp-dpad-wall, #2c2c30)"/><stop offset="1" style="stop-color:var(--gp-dpad-wall-lo, #111113)"/>
                    </linearGradient>
                    <linearGradient id="dpb-face" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" style="stop-color:var(--gp-dpad-hi, #535359)"/><stop offset=".55" style="stop-color:var(--gp-dpad, #46464c)"/><stop offset="1" style="stop-color:var(--gp-dpad-lo, #3a3a3f)"/>
                    </linearGradient>
                    <radialGradient id="dpb-spec" gradientUnits="userSpaceOnUse" cx="26" cy="30" r="40">
                        <stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="dpb-lit" cx=".5" cy=".4" r=".7">
                        <stop offset="0" stop-color="#ffffff"/><stop offset="1" style="stop-color:var(--gp-dpad-lit, #c9c8cf)"/>
                    </radialGradient>
                    <linearGradient id="dpb-dimple" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#26262a"/><stop offset="1" stop-color="#55555b"/>
                    </linearGradient>
                    ${states.map((st) => st.defs).join('')}
                </defs>
                <path d="${this.CROSS}" fill="url(#dpb-wall)" stroke="url(#dpb-wall)" stroke-width="11" stroke-linejoin="round"/>
                ${states.map((st) => st.body).join('')}
            </svg>`;
        },
    };

    // ------------------------------------------------------------- create()
    const DEFAULT_SETTINGS = {
        touchControls: 'auto', // 'auto' | 'always' | 'never'
        opacity: 85,           // opacidad general de los controles (5-100)
        vibration: true,
        turboMode: 'hold',     // 'hold' | 'toggle' (acciones con latch: true)
        layouts: {},           // { portrait: { id: {x, y, size, opacity, visible} }, landscape: {...} }
        keyMap: {},            // { accion: ['KeyX'] } solo lo que el jugador cambió
        padMap: {},            // { accion: ['b0'] }
    };

    function create(options) {
        const o = Object.assign({
            storageKey: 'webport.gamepad.v1',
            onInput() { },
            onPress() { },
            isBlocked() { return false; },
            onEditStart() { },
            onEditEnd() { },
            menuCombo: ['start', 'select'],
            // --- Opciones para varias instancias (pantalla dividida) ---
            embedded: false,   // true: la capa ocupa solo su `root` (no toda la pantalla)
            angle: null,       // () => grados de rotación de la capa (0/90/180/270), para el táctil
            layoutName: null,  // () => nombre del diseño a usar ('duo'…); por defecto vertical/horizontal
            keyboard: true,    // false: esta instancia no escucha el teclado
            gamepads: true,    // false: esta instancia no lee mandos físicos
            padIndex: null,    // número: solo lee ese mando conectado (0 = primero); null = todos
            defaults: null,    // ajustes iniciales distintos (p. ej. { touchControls: 'always' })
            onChange: null,    // se llama al guardar ajustes (para sincronizar otra instancia)
        }, options);

        const actions = o.actions;
        const byId = Object.fromEntries(actions.map((action) => [action.id, action]));
        const holdIds = actions.filter((a) => (a.kind || 'hold') === 'hold').map((a) => a.id);
        const defs = o.controls;
        const ids = Object.keys(defs);

        const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
        const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        // --- ajustes guardados ---
        let settings = {};
        function loadSettings() {
            settings = Object.assign({}, DEFAULT_SETTINGS, o.defaults || {});
            try {
                Object.assign(settings, JSON.parse(localStorage.getItem(o.storageKey)) || {});
            } catch (ignored) { }
        }
        loadSettings();
        function saveSettings() {
            try {
                localStorage.setItem(o.storageKey, JSON.stringify(settings));
            } catch (ignored) { /* modo privado: se aplica solo en esta sesión */ }
            if (o.onChange) {
                o.onChange(settings);
            }
        }
        let padIndex = o.padIndex;
        let forceHidden = false; // oculta el táctil sin cambiar el ajuste del jugador

        // --- estado de entrada ---
        let touch = {};
        let keys = {};
        let pad = {};
        let padRaw = new Set();
        let latched = {};      // acciones con latch en modo «activar / desactivar»
        let autofireFrame = 0;
        let lastEmitted = '';
        let keyBindings = {};
        let padBindings = {};
        let codeToActions = {};

        function configure() {
            keyBindings = {};
            padBindings = {};
            codeToActions = {};
            for (const action of actions) {
                keyBindings[action.id] = settings.keyMap[action.id] || action.keys || [];
                padBindings[action.id] = settings.padMap[action.id] || action.pad || [];
                for (const code of keyBindings[action.id]) {
                    (codeToActions[code] = codeToActions[code] || []).push(action.id);
                }
            }
        }
        configure();

        const held = (id) => !!(touch[id] || keys[id] || pad[id] || latched[id]);

        // Estado combinado de las acciones «hold» → onInput(state).
        function emit() {
            const state = {};
            if (!o.isBlocked() && !editing) {
                for (const id of holdIds) {
                    state[id] = held(id);
                }
                // Autodisparo: mientras se mantiene, pulsa y suelta su destino (2 frames sí, 2 no).
                const fire = (autofireFrame++ >> 1) % 2 === 0;
                for (const action of actions) {
                    if (action.autofire && held(action.id)) {
                        state[action.id] = false;
                        if (fire) {
                            state[action.autofire] = true;
                        }
                    }
                }
                // Direcciones opuestas no pueden pulsarse a la vez (como en el hardware real).
                if (state.left && state.right) {
                    state.left = state.right = false;
                }
                if (state.up && state.down) {
                    state.up = state.down = false;
                }
            }
            const signature = JSON.stringify(state);
            if (signature !== lastEmitted) {
                lastEmitted = signature;
                o.onInput(state);
            }
        }

        function press(id, source) {
            o.onPress(id, source);
        }

        // ------------------------------------------------------------ DOM
        const layer = el('div', 'gp-layer' + (o.embedded ? ' gp-embedded' : ''));
        layer.setAttribute('aria-hidden', 'true');
        const elements = {};
        for (const id of ids) {
            const def = defs[id];
            const node = el('div', `gp-ctrl gp-${def.type} gp-id-${id}`);
            node.dataset.id = id;
            if (def.type === 'dpad') {
                node.innerHTML = DpadModelB.markup();
                node.dataset.st = 'rest';
            } else if (def.type === 'face') {
                node.innerHTML = `<div class="face"></div><em>${def.label || ''}</em>`;
            } else if (def.type === 'pill') {
                node.innerHTML = `<div class="rot"><div class="slot"></div><div class="pill"></div><em>${def.label || ''}</em></div>`;
            } else {
                node.innerHTML = `<div class="face"><span>${def.label || ''}</span></div>`;
            }
            layer.appendChild(node);
            elements[id] = node;
        }
        // Huecos ovalados inclinados detrás de parejas de botones redondos (A/B).
        const wells = (o.wells || []).map((pair) => {
            const well = el('div', 'gp-well');
            layer.prepend(well);
            return { well, pair };
        });
        o.root.appendChild(layer);

        // --- panel del editor (construido aquí para no depender del HTML) ---
        const editor = el('div', 'gp-panel gp-editor');
        editor.hidden = true;
        editor.innerHTML = `
            <div class="gp-panel-head">
                <strong class="gp-editor-title">Editar controles</strong>
                <span class="gp-hint">Arrastra para mover · pellizca para redimensionar</span>
            </div>
            <div class="gp-chips"></div>
            <label class="gp-row"><span>Tamaño <output data-out="size"></output></span>
                <input type="range" data-ed="size" min="40" max="250" step="5"></label>
            <label class="gp-row"><span>Transparencia del botón <output data-out="opacity"></output></span>
                <input type="range" data-ed="opacity" min="10" max="100" step="5"></label>
            <label class="gp-row"><span>Opacidad general <output data-out="global"></output></span>
                <input type="range" data-ed="global" min="5" max="100" step="5"></label>
            <label class="gp-row gp-check"><span>Mostrar este control</span>
                <input type="checkbox" class="gp-toggle" data-ed="visible"></label>
            <div class="gp-actions">
                <button type="button" class="gp-btn gp-ghost" data-ed="reset">Restablecer</button>
                <button type="button" class="gp-btn gp-primary" data-ed="done">Listo</button>
            </div>
            <div class="gp-grip" role="button" aria-label="Arrastra para mover el panel"><span></span></div>`;
        document.body.appendChild(editor);
        const edQ = (name) => editor.querySelector(`[data-ed="${name}"]`);
        const edOut = (name) => editor.querySelector(`[data-out="${name}"]`);

        // --- ventana de captura (un <dialog> para quedar por encima de otros diálogos) ---
        const capture = el('dialog', 'gp-capture');
        capture.innerHTML = `<div class="gp-capture-box"><strong></strong><small></small>
            <div class="gp-actions">
                <button type="button" class="gp-btn gp-ghost" data-cap="clear">Quitar</button>
                <button type="button" class="gp-btn" data-cap="cancel">Cancelar</button>
            </div></div>`;
        document.body.appendChild(capture);

        // ----------------------------------------------------- diseño / render
        let editing = false;
        let selected = null;
        let rects = {};
        let active = false; // la capa solo existe mientras se juega
        const pointers = new Map();

        // Diseño activo: 'portrait' / 'landscape' o el que diga layoutName() (p. ej. 'duo').
        const orientation = () => (o.layoutName ? o.layoutName() : innerWidth > innerHeight ? 'landscape' : 'portrait');
        const layoutTitle = (name) => ({ portrait: 'vertical', landscape: 'horizontal', duo: 'pantalla dividida' }[name] || name);

        function safeInsets() {
            // Dentro de una mitad (posiblemente girada) los márgenes del sistema no aplican.
            if (o.embedded) {
                return { top: 0, right: 0, bottom: 0, left: 0 };
            }
            if (!safeInsets.probe) {
                safeInsets.probe = el('div');
                safeInsets.probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;' +
                    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
                document.body.appendChild(safeInsets.probe);
            }
            const style = getComputedStyle(safeInsets.probe);
            return {
                top: parseFloat(style.paddingTop) || 0,
                right: parseFloat(style.paddingRight) || 0,
                bottom: parseFloat(style.paddingBottom) || 0,
                left: parseFloat(style.paddingLeft) || 0,
            };
        }

        function layoutFor(name) {
            const saved = (settings.layouts && settings.layouts[name]) || {};
            const base = o.layouts[name] || o.layouts.portrait;
            const layout = {};
            for (const id of ids) {
                layout[id] = Object.assign({ size: 1, opacity: 1, visible: true }, base[id], saved[id]);
                if (defs[id].alwaysVisible) {
                    layout[id].visible = true;
                }
            }
            return layout;
        }

        function saveControl(id, values) {
            const name = orientation();
            settings.layouts = settings.layouts || {};
            settings.layouts[name] = settings.layouts[name] || {};
            if ('x' in values || 'y' in values) {
                values = Object.assign({ aboveDpad: false }, values); // ya colocado a mano
            }
            settings.layouts[name][id] = Object.assign({}, layoutFor(name)[id], values);
            saveSettings();
        }

        function resetLayout() {
            if (settings.layouts) {
                delete settings.layouts[orientation()];
            }
            saveSettings();
            render();
        }

        function touchVisible() {
            if (forceHidden) {
                return false;
            }
            if (settings.touchControls === 'always') {
                return true;
            }
            if (settings.touchControls === 'never') {
                return false;
            }
            return isTouch;
        }

        function render() {
            layer.hidden = !active;
            const W = layer.clientWidth;
            const H = layer.clientHeight;
            if (!active || !W || !H) {
                return;
            }
            // 1 unidad ≈ 1 % del lado más corto (máx. 5,2 px para que no crezcan sin límite en escritorio).
            const unit = Math.min(Math.min(W, H) / 100, o.maxUnit || 5.2);
            const inset = safeInsets();
            const layout = layoutFor(orientation());
            const globalOpacity = settings.opacity / 100;
            layer.classList.toggle('gp-haptics', hapticsActive());
            rects = {};
            let dpadTop = null;
            let anyShown = false;
            for (const id of ids) {
                const def = defs[id];
                const c = layout[id];
                const node = elements[id];
                const w = def.w * unit * c.size;
                const h = def.h * unit * c.size;
                const minX = inset.left + w / 2;
                const maxX = W - inset.right - w / 2;
                const minY = inset.top + h / 2;
                const maxY = H - inset.bottom - h / 2;
                const cx = Math.min(Math.max(c.x * W, minX), Math.max(minX, maxX));
                // aboveDpad: justo encima de la cruceta, sea cual sea el tamaño de pantalla.
                const y = c.aboveDpad && dpadTop !== null ? dpadTop - h / 2 - unit * 1.5 : c.y * H;
                const cy = Math.min(Math.max(y, minY), Math.max(minY, maxY));
                if (def.type === 'dpad') {
                    dpadTop = cy - h / 2;
                }
                const show = c.visible && (def.alwaysVisible || touchVisible());
                node.style.width = w + 'px';
                node.style.height = h + 'px';
                node.style.transform = `translate(${cx - w / 2}px, ${cy - h / 2}px)`;
                node.style.fontSize = (def.type === 'pill' ? h * 0.36 : h * 0.4) + 'px';
                node.style.opacity = editing ? Math.max(0.35, globalOpacity * c.opacity) * (c.visible ? 1 : 0.5)
                    : (def.alwaysVisible ? Math.max(0.35, globalOpacity * c.opacity) : globalOpacity * c.opacity);
                node.classList.toggle('hidden', !show && !editing);
                node.classList.toggle('disabled', !c.visible);
                node.classList.toggle('selected', editing && selected === id);
                if (show) {
                    rects[id] = { cx, cy, w, h };
                    anyShown = true;
                }
            }
            for (const { well, pair } of wells) {
                renderWell(layout, globalOpacity, well, pair[0], pair[1]);
            }
            layer.classList.toggle('editing', editing);
            // Sin controles visibles la capa deja pasar los clics (escritorio).
            layer.classList.toggle('gp-off', !anyShown && !editing);
        }

        function rectOf(node) {
            const w = parseFloat(node.style.width);
            const h = parseFloat(node.style.height);
            const match = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(node.style.transform);
            const x = match ? parseFloat(match[1]) : 0;
            const y = match ? parseFloat(match[2]) : 0;
            return { cx: x + w / 2, cy: y + h / 2, w, h };
        }

        function renderWell(layout, globalOpacity, well, idA, idB) {
            const a = elements[idA];
            const b = elements[idB];
            const visible = a && b && !a.classList.contains('hidden') && !b.classList.contains('hidden') && layout[idA].visible && layout[idB].visible;
            well.hidden = !visible;
            if (!visible) {
                return;
            }
            const ra = rectOf(a);
            const rb = rectOf(b);
            const dx = ra.cx - rb.cx;
            const dy = ra.cy - rb.cy;
            const distance = Math.hypot(dx, dy);
            const size = Math.max(ra.w, rb.w);
            // Solo se dibuja mientras los botones están razonablemente juntos.
            if (distance > size * 2.6) {
                well.hidden = true;
                return;
            }
            const thickness = size * 1.28;
            const length = distance + thickness;
            const angle = Math.atan2(dy, dx) * 180 / Math.PI;
            Object.assign(well.style, {
                width: length + 'px',
                height: thickness + 'px',
                transform: `translate(${(ra.cx + rb.cx) / 2 - length / 2}px, ${(ra.cy + rb.cy) / 2 - thickness / 2}px) rotate(${angle}deg)`,
                opacity: Math.min(1, globalOpacity * Math.max(layout[idA].opacity, layout[idB].opacity)),
            });
        }

        // ------------------------------------------------------ hit testing
        function hitControl(x, y, candidates, source = rects) {
            let best = null;
            let bestDistance = Infinity;
            for (const id of candidates) {
                const r = source[id];
                if (!r) {
                    continue;
                }
                // Zona táctil generosa: un 20-30 % más grande que el control dibujado.
                const padding = defs[id].type === 'dpad' ? 1.2 : 1.3;
                const dx = Math.abs(x - r.cx) / (r.w / 2 * padding);
                const dy = Math.abs(y - r.cy) / (r.h / 2 * padding);
                const round = defs[id].type === 'face' || defs[id].type === 'mini';
                const distance = round ? Math.hypot(dx, dy) : Math.max(dx, dy);
                if (distance <= 1 && distance < bestDistance) {
                    best = id;
                    bestDistance = distance;
                }
            }
            return best;
        }

        function dpadDirections(id, x, y) {
            const r = rects[id];
            const dx = x - r.cx;
            const dy = y - r.cy;
            const dead = Math.min(r.w, r.h) * 0.1;
            if (Math.hypot(dx, dy) < dead) {
                return [];
            }
            // 8 sectores; las diagonales abarcan 40° para que las cardinales sean más fáciles.
            const angle = Math.atan2(dy, dx) * 180 / Math.PI;
            const dirs = [];
            const within = (center, span) => {
                let d = Math.abs(angle - center) % 360;
                if (d > 180) {
                    d = 360 - d;
                }
                return d <= span;
            };
            if (within(0, 70)) dirs.push('right');
            if (within(180, 70)) dirs.push('left');
            if (within(90, 70)) dirs.push('down');
            if (within(-90, 70)) dirs.push('up');
            return dirs;
        }

        // Coordenadas del dedo en el sistema de la capa, deshaciendo su rotación
        // (0/90/180/270°) alrededor del centro: necesario para el jugador 2, cuya
        // mitad de pantalla está girada 180°.
        function point(ev) {
            const rect = layer.getBoundingClientRect();
            const angle = o.angle ? o.angle() : 0;
            if (!angle) {
                return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
            }
            const dx = ev.clientX - (rect.left + rect.width / 2);
            const dy = ev.clientY - (rect.top + rect.height / 2);
            const a = -angle * Math.PI / 180;
            const cos = Math.round(Math.cos(a));
            const sin = Math.round(Math.sin(a));
            return { x: dx * cos - dy * sin + layer.clientWidth / 2, y: dx * sin + dy * cos + layer.clientHeight / 2 };
        }

        const actionOf = (id) => defs[id].action || id;
        const slideTargets = () => ids.filter((id) => defs[id].type === 'face' || defs[id].type === 'pill');

        // ------------------------------------------------------ eventos táctiles
        function onDown(ev) {
            ev.preventDefault();
            if (o.onUserGesture) {
                o.onUserGesture();
            }
            const { x, y } = point(ev);
            // En iOS con vibración el toque debe quedarse en la etiqueta háptica.
            if (!(hapticsActive() && ev.pointerType === 'touch')) {
                try {
                    layer.setPointerCapture(ev.pointerId);
                } catch (ignored) { }
            }
            if (editing) {
                editDown(ev, x, y);
                return;
            }
            const control = hitControl(x, y, Object.keys(rects));
            if (!control) {
                return;
            }
            const def = defs[control];
            const action = byId[actionOf(control)] || {};
            if (def.type === 'mini' || action.kind === 'press') {
                const pointer = { control, x, y };
                pointers.set(ev.pointerId, pointer);
                elements[control].classList.add('pressed');
                if (action.kind === 'press') {
                    if ((action.fireOn || 'down') === 'down') {
                        press(action.id, 'touch');
                    }
                    haptic();
                } else if (action.latch && settings.turboMode === 'toggle') {
                    latched[action.id] = !latched[action.id];
                    haptic();
                }
                update(); // una acción «hold» se calcula en update() y vibra allí
                return;
            }
            pointers.set(ev.pointerId, { control, origin: control, x, y });
            update();
        }

        function onMove(ev) {
            const pointer = pointers.get(ev.pointerId);
            if (!pointer && !editing) {
                return;
            }
            ev.preventDefault();
            const { x, y } = point(ev);
            if (editing) {
                editMove(ev, x, y);
                return;
            }
            pointer.x = x;
            pointer.y = y;
            const type = defs[pointer.control].type;
            if (type === 'face' || type === 'pill') {
                // Se puede deslizar el dedo de un botón a otro.
                const control = hitControl(x, y, slideTargets());
                pointer.control = control || pointer.control;
                pointer.inside = !!control;
            }
            update();
        }

        function onUp(ev) {
            if (editing) {
                editUp(ev);
                return;
            }
            const pointer = pointers.get(ev.pointerId);
            if (!pointer) {
                return;
            }
            pointers.delete(ev.pointerId);
            const def = defs[pointer.control];
            const action = byId[actionOf(pointer.control)] || {};
            if (def.type === 'mini' || action.kind === 'press') {
                elements[pointer.control].classList.remove('pressed');
                if (action.kind === 'press' && action.fireOn === 'up' && ev.type === 'pointerup') {
                    press(action.id, 'touch');
                }
            }
            update();
        }

        // Recalcula qué acciones mantiene pulsadas el táctil y pinta el feedback.
        function update() {
            const state = {};
            for (const pointer of pointers.values()) {
                const def = defs[pointer.control];
                if (def.type === 'mini') {
                    // Botón pequeño «hold» (p. ej. turbo en modo mantener).
                    const action = byId[actionOf(pointer.control)];
                    if (action && action.kind !== 'press' && !(action.latch && settings.turboMode === 'toggle')) {
                        state[action.id] = true;
                    }
                } else if (def.type === 'dpad') {
                    for (const dir of dpadDirections(pointer.control, pointer.x, pointer.y)) {
                        state[dir] = true;
                    }
                } else if (def.type === 'face' || def.type === 'pill') {
                    if (pointer.inside !== false) {
                        state[actionOf(pointer.control)] = true;
                    }
                    // Deslizar de B a A (o al revés) mantiene el primero pulsado hasta levantar el dedo.
                    if (defs[pointer.origin] && defs[pointer.origin].type === 'face' && !byId[actionOf(pointer.origin)]?.autofire) {
                        state[actionOf(pointer.origin)] = true;
                    }
                }
            }
            const newlyPressed = Object.keys(state).some((id) => state[id] && !touch[id]);
            touch = state;
            if (newlyPressed) {
                haptic();
            }
            for (const id of ids) {
                const def = defs[id];
                const node = elements[id];
                if (def.type === 'dpad') {
                    for (const dir of ['up', 'down', 'left', 'right']) {
                        node.classList.toggle('p-' + dir, !!state[dir]);
                    }
                    node.dataset.st = DpadModelB.key(state);
                } else if (def.type === 'mini') {
                    const action = byId[actionOf(id)] || {};
                    const fingers = [...pointers.values()].some((p) => p.control === id);
                    node.classList.toggle('pressed', fingers || !!latched[action.id] || (action.kind !== 'press' && held(action.id)));
                } else {
                    node.classList.toggle('pressed', !!state[actionOf(id)]);
                }
            }
            emit();
        }

        function releaseAll() {
            pointers.clear();
            touch = {};
            keys = {};
            latched = {};
            update();
        }

        layer.addEventListener('pointerdown', onDown, { passive: false });
        layer.addEventListener('pointermove', onMove, { passive: false });
        layer.addEventListener('pointerup', onUp, { passive: false });
        layer.addEventListener('pointercancel', onUp, { passive: false });
        layer.addEventListener('lostpointercapture', onUp);
        // iOS: sin lupa, menú contextual ni zoom por doble toque sobre los controles.
        layer.addEventListener('touchstart', (ev) => {
            if (!(hapticsActive() && ev.target.closest && ev.target.closest('[data-haptic]'))) {
                ev.preventDefault();
            }
        }, { passive: false });
        layer.addEventListener('touchmove', (ev) => ev.preventDefault(), { passive: false });
        layer.addEventListener('contextmenu', (ev) => ev.preventDefault());

        // ------------------------------------------------------------ vibración
        // Android: Vibration API. iOS Safari no la tiene, pero alternar un switch
        // nativo (<input type="checkbox" switch>, Safari 17.4+) produce la vibración
        // del sistema en iOS 18+. Solo funciona con un toque real, así que cada
        // control lleva una etiqueta transparente unida a un switch oculto.
        // Técnica de https://github.com/tijnjh/ios-haptics (MIT).
        const iosHaptics = !navigator.vibrate && isIOS;
        if (iosHaptics) {
            for (const node of Object.values(elements)) {
                const label = el('label');
                label.dataset.haptic = '';
                label.setAttribute('aria-hidden', 'true');
                const input = el('input');
                input.type = 'checkbox';
                input.setAttribute('switch', '');
                input.tabIndex = -1;
                input.addEventListener('click', (ev) => ev.stopPropagation());
                label.appendChild(input);
                node.appendChild(label);
            }
        }
        function hapticsActive() {
            return !!(iosHaptics && settings.vibration && !editing);
        }
        function haptic() {
            if (!settings.vibration || !navigator.vibrate) {
                return; // iOS: lo hacen las etiquetas
            }
            try {
                navigator.vibrate(25); // pulsos más cortos son muy débiles en muchos motores
            } catch (ignored) { }
        }

        // ------------------------------------------------------------- teclado
        let captureState = null;

        if (o.keyboard) window.addEventListener('keydown', (ev) => {
            if (captureState) {
                if (captureState.type !== 'key') {
                    if (ev.code === 'Escape') {
                        ev.preventDefault();
                        finishCapture(null);
                    }
                    return;
                }
                ev.preventDefault();
                ev.stopPropagation();
                if (ev.code === 'Escape') {
                    finishCapture(null);
                } else if (ev.code === 'Delete') {
                    finishCapture(null, true);
                } else {
                    finishCapture(ev.code);
                }
                return;
            }
            if (ev.target.matches && ev.target.matches('input, select, textarea')) {
                return;
            }
            const list = codeToActions[ev.code] || [];
            if (!list.length || ev.altKey || ev.ctrlKey || ev.metaKey) {
                return;
            }
            const blocked = o.isBlocked() || editing;
            // Con un diálogo abierto solo pasan las acciones globales (menú).
            const usable = list.filter((id) => !blocked || byId[id].global);
            if (!usable.length) {
                return;
            }
            // Intro sobre un botón enfocado sigue siendo un clic.
            if (ev.code === 'Enter' && ev.target instanceof HTMLButtonElement && blocked) {
                return;
            }
            ev.preventDefault();
            if (ev.repeat) {
                return;
            }
            for (const id of usable) {
                const action = byId[id];
                if (action.kind === 'press') {
                    press(id, 'key');
                } else if (action.latch && settings.turboMode === 'toggle') {
                    latched[id] = !latched[id];
                } else {
                    keys[id] = true;
                }
            }
            update();
        }, true);

        if (o.keyboard) window.addEventListener('keyup', (ev) => {
            for (const id of codeToActions[ev.code] || []) {
                keys[id] = false;
            }
            update();
        }, true);

        window.addEventListener('blur', releaseAll);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                releaseAll();
            }
        });

        // --------------------------------------------------------- mandos físicos
        function pollGamepads() {
            const state = {};
            const raw = new Set();
            const all = o.gamepads ? connectedPads() : [];
            // Con padIndex solo se lee ese mando (J1 = 0, J2 = 1 en pantalla dividida).
            const list = padIndex === null || padIndex === undefined ? all : [all[padIndex]].filter(Boolean);
            for (const gamepad of list) {
                const activeList = activeInputs(gamepad);
                activeList.forEach((input) => raw.add(input));
                for (const action of actions) {
                    if ((padBindings[action.id] || []).some((binding) => activeList.includes(binding))) {
                        state[action.id] = true;
                    }
                }
            }
            const previous = pad;
            pad = state;
            padRaw = raw;
            return actions.filter((action) => state[action.id] && !previous[action.id]).map((a) => a.id);
        }

        let comboDown = false;
        function frame() {
            requestAnimationFrame(frame);
            // Una instancia inactiva no lee nada (salvo si está capturando un botón).
            if (!active && !captureState) {
                return;
            }
            const justPressed = pollGamepads();
            if (captureState) {
                pollCapture();
                return;
            }
            const blocked = o.isBlocked() || editing;
            for (const id of justPressed) {
                const action = byId[id];
                if (action.kind === 'press' && (!blocked || action.global)) {
                    press(id, 'pad');
                } else if (action.latch && settings.turboMode === 'toggle' && !blocked) {
                    latched[id] = !latched[id];
                }
            }
            // Start + Select en el mando abre el menú (como en GBoy-JS).
            const combo = o.menuCombo && o.menuCombo.every((id) => pad[id]);
            if (combo && !comboDown && !blocked) {
                press('menu', 'combo');
            }
            comboDown = combo;
            if (active) {
                update();
            }
        }
        requestAnimationFrame(frame);
        window.addEventListener('gamepadconnected', () => mappingContainers.forEach(paintPadStatus));
        window.addEventListener('gamepaddisconnected', () => mappingContainers.forEach(paintPadStatus));

        // ---------------------------------------------------------- remapeo
        function startCapture(actionId, type) {
            captureState = { action: actionId, type, ignore: new Set(padRaw) };
            releaseAll();
            const name = byId[actionId].name;
            capture.querySelector('strong').textContent = type === 'key'
                ? `Pulsa una tecla para «${name}»`
                : `Pulsa un botón del mando para «${name}»`;
            capture.querySelector('small').textContent = type === 'key'
                ? 'Esc para cancelar · Supr para quitar la asignación'
                : (connectedPads().length ? 'Mando detectado: ' + connectedPads()[0].id.split('(')[0].trim()
                    : 'No se detecta ningún mando: conéctalo por Bluetooth o USB y pulsa cualquier botón.');
            if (!capture.open) {
                capture.showModal();
            }
        }

        function pollCapture() {
            if (captureState.type !== 'pad') {
                return;
            }
            // Olvida las entradas que ya estaban pulsadas al empezar en cuanto se sueltan.
            for (const input of [...captureState.ignore]) {
                if (!padRaw.has(input)) {
                    captureState.ignore.delete(input);
                }
            }
            const fresh = [...padRaw].find((input) => !captureState.ignore.has(input));
            if (fresh) {
                finishCapture(fresh);
            } else if (connectedPads().length) {
                capture.querySelector('small').textContent = 'Mando detectado: ' + connectedPads()[0].id.split('(')[0].trim();
            }
        }

        function finishCapture(value, clear = false) {
            const { action, type } = captureState;
            captureState = null;
            if (capture.open) {
                capture.close();
            }
            if (value || clear) {
                const mapName = type === 'key' ? 'keyMap' : 'padMap';
                const map = settings[mapName] = settings[mapName] || {};
                map[action] = clear ? [] : [value];
                // Una tecla / botón controla una sola acción: se quita de las demás.
                if (!clear) {
                    for (const other of actions) {
                        if (other.id === action) {
                            continue;
                        }
                        const current = map[other.id] || (type === 'key' ? other.keys : other.pad) || [];
                        if (current.includes(value)) {
                            map[other.id] = current.filter((item) => item !== value);
                        }
                    }
                }
                saveSettings();
                configure();
            }
            mappingContainers.forEach(paintMapping);
        }

        capture.addEventListener('cancel', (ev) => {
            ev.preventDefault();
            if (captureState) {
                finishCapture(null);
            }
        });
        capture.querySelector('[data-cap="cancel"]').addEventListener('click', () => finishCapture(null));
        capture.querySelector('[data-cap="clear"]').addEventListener('click', () => finishCapture(null, true));

        const mappingContainers = new Set();

        function paintPadStatus(container) {
            const status = container.querySelector('.gp-pad-status');
            if (!status) {
                return;
            }
            const list = connectedPads();
            status.textContent = list.length
                ? '🎮 Conectado: ' + list.map((p) => p.id.split('(')[0].trim()).join(', ')
                : 'Ningún mando detectado. Conéctalo por Bluetooth o USB y pulsa un botón para que el navegador lo reconozca.';
        }

        function paintMapping(container) {
            const list = container.querySelector('.gp-mapping');
            list.innerHTML = '';
            for (const action of actions) {
                if (action.mappable === false) {
                    continue;
                }
                const row = el('div', 'gp-map-row');
                row.innerHTML = `<span class="gp-map-name"></span>
                    <button type="button" class="gp-map-btn" data-map="key"><i>⌨️</i><span></span></button>
                    <button type="button" class="gp-map-btn" data-map="pad"><i>🎮</i><span></span></button>`;
                row.querySelector('.gp-map-name').textContent = action.name;
                const [keyBtn, padBtn] = row.querySelectorAll('.gp-map-btn');
                const keysList = keyBindings[action.id] || [];
                const padList = padBindings[action.id] || [];
                keyBtn.querySelector('span').textContent = keysList.length ? keysList.map(keyLabel).join(' / ') : '—';
                padBtn.querySelector('span').textContent = padList.length ? padList.map(padLabel).join(' / ') : '—';
                keyBtn.setAttribute('aria-label', `${action.name}: teclado ${keyBtn.textContent.trim()}`);
                padBtn.setAttribute('aria-label', `${action.name}: mando ${padBtn.textContent.trim()}`);
                keyBtn.addEventListener('click', () => startCapture(action.id, 'key'));
                padBtn.addEventListener('click', () => startCapture(action.id, 'pad'));
                list.appendChild(row);
            }
            paintPadStatus(container);
        }

        // Pinta la lista de remapeo dentro de `container` (p. ej. el diálogo «Teclado y mandos»).
        function renderMapping(container) {
            container.innerHTML = `
                <p class="gp-note gp-pad-status"></p>
                <p class="gp-note">Toca una asignación y pulsa la tecla o el botón del mando que quieras usar.
                    Funcionan los mandos Bluetooth y USB (Xbox, PlayStation, Switch Pro, 8BitDo, MFi…) y los mandos
                    Bluetooth que funcionan como teclado. Los botones se muestran con nombres de Xbox
                    (en PlayStation: A = ✕, B = ○, X = □, Y = △).</p>
                <div class="gp-map-head" aria-hidden="true"><span>Acción</span><span>Teclado</span><span>Mando</span></div>
                <div class="gp-mapping"></div>
                <button type="button" class="gp-btn gp-block" data-map-reset>Restablecer valores por defecto</button>`;
            container.querySelector('[data-map-reset]').addEventListener('click', () => {
                settings.keyMap = {};
                settings.padMap = {};
                saveSettings();
                configure();
                paintMapping(container);
            });
            mappingContainers.add(container);
            paintMapping(container);
        }

        // Pinta los ajustes del mando táctil (sección «Controles» de GBoy-JS).
        function renderSettings(container) {
            const hasLatch = actions.some((a) => a.latch);
            container.innerHTML = `
                <label class="gp-row"><span>Controles táctiles</span>
                    <select data-gp="touchControls">
                        <option value="auto">Automático</option>
                        <option value="always">Mostrar siempre</option>
                        <option value="never">Ocultar</option>
                    </select></label>
                <label class="gp-row"><span>Opacidad de los controles <output data-gp-out="opacity"></output></span>
                    <input type="range" data-gp="opacity" min="5" max="100" step="5"></label>
                <label class="gp-row gp-check"><span>Vibración al pulsar</span>
                    <input type="checkbox" class="gp-toggle" data-gp="vibration"></label>
                ${hasLatch ? `<label class="gp-row"><span>Botón turbo</span>
                    <select data-gp="turboMode">
                        <option value="hold">Mantener pulsado</option>
                        <option value="toggle">Activar / desactivar</option>
                    </select></label>` : ''}
                <button type="button" class="gp-btn gp-block" data-gp-edit>Editar posición, tamaño y transparencia…</button>`;
            const paint = () => {
                container.querySelectorAll('[data-gp]').forEach((input) => {
                    const value = settings[input.dataset.gp];
                    if (input.type === 'checkbox') {
                        input.checked = !!value;
                    } else {
                        input.value = value;
                    }
                });
                const out = container.querySelector('[data-gp-out="opacity"]');
                out.textContent = settings.opacity + '%';
            };
            container.querySelectorAll('[data-gp]').forEach((input) => {
                input.addEventListener(input.type === 'range' ? 'input' : 'change', () => {
                    const key = input.dataset.gp;
                    settings[key] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
                    if (key === 'turboMode') {
                        latched = {};
                    }
                    saveSettings();
                    paint();
                    render();
                    api.onSettingsChange && api.onSettingsChange(settings);
                });
            });
            container.querySelector('[data-gp-edit]').addEventListener('click', () => {
                if (o.onEditRequest) {
                    o.onEditRequest();
                } else {
                    startEditing();
                }
            });
            paint();
        }

        // ---------------------------------------------------- editor de diseño
        let editPointers = null;
        let drag = null;
        let pinch = null;
        let panelOffset = 0;

        function renderChips() {
            const chips = editor.querySelector('.gp-chips');
            chips.innerHTML = '';
            for (const id of ids) {
                const chip = el('button', 'gp-chip');
                chip.type = 'button';
                chip.dataset.id = id;
                chip.textContent = defs[id].name;
                chip.addEventListener('click', () => {
                    selected = id;
                    updateEditor();
                    render();
                });
                chips.appendChild(chip);
            }
        }

        function updateEditor() {
            const c = layoutFor(orientation())[selected];
            editor.querySelector('.gp-editor-title').textContent =
                `Controles · modo ${layoutTitle(orientation())}`;
            editor.querySelectorAll('.gp-chip').forEach((chip) => chip.classList.toggle('active', chip.dataset.id === selected));
            const size = Math.round(c.size * 100);
            const opacity = Math.round(c.opacity * 100);
            edQ('size').value = size;
            edOut('size').textContent = size + '%';
            edQ('opacity').value = opacity;
            edOut('opacity').textContent = opacity + '%';
            edQ('global').value = settings.opacity;
            edOut('global').textContent = settings.opacity + '%';
            edQ('visible').checked = c.visible;
            edQ('visible').disabled = !!defs[selected].alwaysVisible;
        }

        function startEditing() {
            releaseAll();
            editing = true;
            selected = selected || ids[0];
            renderChips();
            editor.hidden = false;
            placePanel();
            document.documentElement.classList.add('gp-editing');
            o.onEditStart();
            render();
            updateEditor();
        }

        function stopEditing() {
            editing = false;
            selected = null;
            editPointers = null;
            editor.hidden = true;
            document.documentElement.classList.remove('gp-editing');
            render();
            o.onEditEnd();
        }

        const editValue = (values) => {
            saveControl(selected, values);
            render();
            updateEditor();
        };
        edQ('size').addEventListener('input', (ev) => editValue({ size: ev.target.value / 100 }));
        edQ('opacity').addEventListener('input', (ev) => editValue({ opacity: ev.target.value / 100 }));
        edQ('visible').addEventListener('change', (ev) => editValue({ visible: ev.target.checked }));
        edQ('global').addEventListener('input', (ev) => {
            settings.opacity = Number(ev.target.value);
            saveSettings();
            render();
            updateEditor();
        });
        edQ('reset').addEventListener('click', () => {
            resetLayout();
            updateEditor();
        });
        edQ('done').addEventListener('click', stopEditing);

        // Rectángulos de todos los controles (también los ocultos) para poder editarlos.
        function editRects() {
            // Se leen del estilo (coordenadas propias de la capa) para que funcione
            // también con la capa girada.
            const result = {};
            for (const id of ids) {
                result[id] = rectOf(elements[id]);
            }
            return result;
        }

        function editDown(ev, x, y) {
            editPointers = editPointers || new Map();
            editPointers.set(ev.pointerId, { x, y });
            if (editPointers.size === 1) {
                const hit = hitControl(x, y, ids, editRects());
                if (hit) {
                    selected = hit;
                    const c = layoutFor(orientation())[hit];
                    drag = { id: hit, startX: x, startY: y, origX: c.x, origY: c.y };
                    updateEditor();
                    render();
                } else {
                    drag = null;
                }
            } else if (editPointers.size === 2 && selected) {
                const [p1, p2] = [...editPointers.values()];
                pinch = { distance: Math.hypot(p1.x - p2.x, p1.y - p2.y), size: layoutFor(orientation())[selected].size };
                drag = null;
            }
        }

        function editMove(ev, x, y) {
            if (!editPointers || !editPointers.has(ev.pointerId)) {
                return;
            }
            editPointers.set(ev.pointerId, { x, y });
            const W = layer.clientWidth;
            const H = layer.clientHeight;
            if (pinch && editPointers.size >= 2) {
                const [p1, p2] = [...editPointers.values()];
                const distance = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                const size = Math.min(2.5, Math.max(0.4, pinch.size * distance / pinch.distance));
                saveControl(selected, { size: Math.round(size * 100) / 100 });
                updateEditor();
                render();
            } else if (drag) {
                const nx = Math.min(1, Math.max(0, drag.origX + (x - drag.startX) / W));
                const ny = Math.min(1, Math.max(0, drag.origY + (y - drag.startY) / H));
                saveControl(drag.id, { x: nx, y: ny });
                render();
            }
        }

        function editUp(ev) {
            if (!editPointers) {
                return;
            }
            editPointers.delete(ev.pointerId);
            if (editPointers.size < 2) {
                pinch = null;
            }
            if (editPointers.size === 0) {
                drag = null;
            }
        }

        // El panel se arrastra arriba/abajo por su asa para ver todo el mando;
        // arrastrado hacia arriba solo queda visible el asa.
        function clampPanel(offset) {
            const h = editor.offsetHeight;
            const top = editor.offsetTop;
            const min = -(top + h - 34 - safeInsets().top - 6);
            const max = Math.max(0, innerHeight - top - h - 8);
            return Math.min(Math.max(offset, min), max);
        }
        function placePanel() {
            panelOffset = clampPanel(panelOffset);
            editor.style.setProperty('--panel-y', panelOffset + 'px');
        }
        {
            const grip = editor.querySelector('.gp-grip');
            let grab = null;
            grip.addEventListener('pointerdown', (ev) => {
                ev.preventDefault();
                grip.setPointerCapture(ev.pointerId);
                grab = { y: ev.clientY, start: panelOffset };
                editor.classList.add('dragging');
            });
            grip.addEventListener('pointermove', (ev) => {
                if (!grab) {
                    return;
                }
                panelOffset = grab.start + ev.clientY - grab.y;
                placePanel();
            });
            const end = () => {
                if (!grab) {
                    return;
                }
                placePanel();
                editor.classList.remove('dragging');
                grab = null;
            };
            grip.addEventListener('pointerup', end);
            grip.addEventListener('pointercancel', end);
            grip.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
        }

        // ------------------------------------------------------------ eventos
        const onResize = () => {
            render();
            if (editing) {
                placePanel();
                updateEditor();
            }
        };
        window.addEventListener('resize', onResize);
        window.addEventListener('orientationchange', () => setTimeout(onResize, 100));

        // ------------------------------------------------------------- API
        const api = {
            get settings() { return settings; },
            get editing() { return editing; },
            get touchVisible() { return touchVisible(); },
            isTouch,
            render,
            releaseAll,
            startEditing,
            stopEditing,
            renderMapping,
            renderSettings,
            // Activa la capa cuando empieza la partida (la oculta en el launcher).
            setActive(value) {
                active = !!value;
                if (!active) {
                    releaseAll();
                }
                render();
            },
            // Atajo para el botón «Mando táctil» del menú de pausa.
            setTouchMode(mode) {
                settings.touchControls = mode;
                saveSettings();
                render();
            },
            // Oculta el táctil de esta instancia sin tocar el ajuste guardado
            // (p. ej. el mando principal mientras se juega en pantalla dividida).
            setTouchHidden(value) {
                forceHidden = !!value;
                if (forceHidden) {
                    pointers.clear();
                    update();
                }
                render();
            },
            // Qué mando físico lee: número (0, 1…) o null para todos.
            setPadIndex(value) {
                padIndex = value;
            },
            // Vuelve a leer los ajustes guardados (otra instancia con el mismo storageKey los cambió).
            reload() {
                loadSettings();
                configure();
                render();
            },
            // Texto de la primera tecla asignada a una acción (para pistas en pantalla).
            keyLabelFor(actionId) {
                const list = keyBindings[actionId] || [];
                return list.length ? keyLabel(list[0]) : '';
            },
            keyLabel,
            padLabel,
            connectedPads,
            onSettingsChange: null,
        };
        render();
        return api;
    }

    window.WebPortGamepad = { create, DpadModelB, keyLabel, padLabel };
})();
