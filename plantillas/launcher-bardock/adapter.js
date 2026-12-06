/* ==========================================================================
 * PLANTILLA «launcher-bardock» · adapter.js  (DEMO)
 * --------------------------------------------------------------------------
 * Puente entre el launcher y el motor del juego. ESTE ARCHIVO ES UNA DEMO:
 * dibuja una escena de prueba que responde al mando para comprobar la
 * plantilla. En un port real se reescribe entero para llamar al motor
 * (WASM/Emscripten, emulador JS, etc.).
 *
 * ─── NOTAS PARA CLAUDE: INTERFAZ window.WebPortEngine ─────────────────────
 * OBLIGATORIAS
 *   load({ onStatus })      Promise. Descarga/compila motor y datos. Puede
 *                           llamar onStatus('Cargando… 40 %'). Al resolver se
 *                           habilita el botón Jugar.
 *   start(options, canvas)  Promise. Arranca el juego en `canvas` con las
 *                           opciones del launcher ({ stage, autoload, speed,
 *                           turbo, … } según los data-option del HTML).
 *                           Debe resolver cuando el primer frame está listo.
 *   pause(bool)             Pausa/reanuda (menú, editores y diálogos abiertos).
 *   setInput(state, player) Estado del mando: { up, down, left, right, a, b,
 *                           start, … : boolean } con los ids de las acciones
 *                           «hold» de gamepad-config.js. Tradúcelo al formato
 *                           del motor (máscara de bits, joypad, etc.).
 *                           player = 0 (J1) o 1 (J2, solo en pantalla dividida).
 *
 * PANTALLA DIVIDIDA (options.splitScreen === true)
 *   El motor debe activar su modo de 2 jugadores y leer la entrada de J2 de
 *   setInput(state, 1). El launcher copia el canvas a las dos mitades; con
 *   WebGL crea el contexto con preserveDrawingBuffer: true.
 *   Metal Slug: engine._web_duo(1) y _web_input2(mask) para el jugador 2.
 *   reset()                 Promise. Reinicia la partida.
 * OPCIONALES (si faltan, la interfaz se adapta)
 *   saveState() / loadState() → Promise (loadState puede devolver false)
 *   hasState()              → Promise<boolean> (habilita «Cargar»)
 *   setDisplayMode('fit' | 'stretch')
 *   onAction(id)            Acciones «press» que no son menu/save/load.
 *   setOption(clave, valor) Cambio en caliente de una opción marcada con
 *                           data-live en el HTML (desde el menú de pausa).
 *                           Si no existe, las opciones data-live no se
 *                           muestran en el menú y solo se aplican al empezar.
 *                           Debe aceptar TODAS las claves con data-live; las
 *                           demás nunca llegan aquí.
 *
 * Ejemplo real (Metal Slug Web, motor Emscripten):
 *   load:    engine = await createMetalSlug({ canvas, getPreloadedPackage… })
 *   start:   engine._web_options(stage, doubleJump); engine.callMain([...])
 *            y esperar engine._web_is_ready()
 *   pause:   engine._web_pause(bool)
 *   setInput: máscara  up=1 down=2 left=4 right=8 fire=16 jump=32 …
 *            → engine._web_input(mask)
 *   reset:   engine._web_reset()
 *   Moneda/Start se mandan como pulsos de 150 ms para que un toque siempre
 *   llegue al juego (ver app.mjs → pulse()).
 * ========================================================================== */
(function () {
    'use strict';
    const W = 320;
    const H = 240; // 4:3, igual que --game-aspect por defecto en launcher.css
    const SAVE_KEY = 'webport.demo.state';
    let ctx = null;
    let input = [{}, {}];  // [J1, J2]
    let paused = false;
    let options = {};
    let players = [];
    let t = 0;

    function fresh() {
        // J2 (rojo) solo existe en pantalla dividida.
        players = [{ x: W / 2 - 30, y: H - 40, vy: 0, color: 0 }];
        if (options.splitScreen) players.push({ x: W / 2 + 30, y: H - 40, vy: 0, color: 140 });
    }

    function step() {
        requestAnimationFrame(step);
        if (!ctx) return;
        if (!paused) {
            t++;
            const speed = 2 * (Number(options.speed) || 1);
            players.forEach((player, i) => {
                const pad = input[i] || {};
                if (pad.left) player.x -= speed;
                if (pad.right) player.x += speed;
                player.x = Math.max(12, Math.min(W - 12, player.x));
                const ground = H - 40;
                if (pad.a && player.y >= ground) player.vy = -6;
                player.vy += 0.35;
                player.y = Math.min(ground, player.y + player.vy);
                if (pad.b) player.color = (player.color + 1) % 360;
            });
        }
        draw();
    }

    function draw() {
        // Cielo con franjas que se desplazan (para ver que el juego corre).
        ctx.fillStyle = '#10121c';
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 12; i++) {
            ctx.fillStyle = i % 2 ? '#171a28' : '#1d2133';
            ctx.fillRect(((i * 40 - t) % (W + 40) + W + 40) % (W + 40) - 40, 0, 20, H - 28);
        }
        ctx.fillStyle = '#2a3048';
        ctx.fillRect(0, H - 28, W, 28);
        // Jugadores.
        players.forEach((player, i) => {
            ctx.fillStyle = `hsl(${player.color + 220} 80% 65%)`;
            ctx.fillRect(Math.round(player.x - 10), Math.round(player.y - 24), 20, 24);
            ctx.fillStyle = '#fff';
            ctx.fillRect(Math.round(player.x + 2), Math.round(player.y - 20), 4, 4);
            ctx.font = 'bold 8px monospace';
            ctx.fillText('J' + (i + 1), Math.round(player.x - 6), Math.round(player.y - 28));
        });
        // HUD con las entradas activas.
        ctx.font = '10px monospace';
        ctx.fillStyle = '#c0cbff';
        ctx.fillText('DEMO · adapter.js', 8, 14);
        ctx.fillStyle = '#eef0f6';
        players.forEach((player, i) => {
            const pad = input[i] || {};
            const on = Object.keys(pad).filter((k) => pad[k]);
            ctx.fillText(`J${i + 1}: ` + (on.join(' ') || '—'), 8, 28 + i * 14);
        });
        ctx.fillText('Opciones: ' + JSON.stringify(options), 8, 28 + players.length * 14);
        if (paused) {
            ctx.fillStyle = 'rgba(0,0,0,.55)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('PAUSA', W / 2, H / 2);
            ctx.textAlign = 'left';
        }
    }

    window.WebPortEngine = {
        async load({ onStatus }) {
            onStatus('Cargando juego…');
            await new Promise((resolve) => setTimeout(resolve, 600)); // simula la descarga
        },
        async start(opts, canvas) {
            options = opts;
            canvas.width = W;
            canvas.height = H;
            ctx = canvas.getContext('2d');
            fresh();
            requestAnimationFrame(step);
        },
        pause(value) { paused = value; },
        setInput(state, player = 0) { input[player] = state; },
        async reset() { fresh(); },
        async saveState() { localStorage.setItem(SAVE_KEY, JSON.stringify(players)); },
        async loadState() {
            const saved = localStorage.getItem(SAVE_KEY);
            if (!saved) return false;
            const list = [].concat(JSON.parse(saved));
            players = players.map((player, i) => list[i] || player);
            return true;
        },
        async hasState() { return !!localStorage.getItem(SAVE_KEY); },
        setDisplayMode() { /* el canvas ya se estira por CSS */ },
        // Opciones con data-live (en la demo: speed y turbo). Se aplican al instante.
        setOption(name, value) { options = Object.assign({}, options, { [name]: value }); },
    };
})();
