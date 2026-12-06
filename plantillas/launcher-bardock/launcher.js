/* ==========================================================================
 * PLANTILLA «launcher-bardock» · launcher.js
 * --------------------------------------------------------------------------
 * Lógica del launcher y del menú de pausa de Metal Slug Web (dist/app.mjs),
 * generalizada: no sabe nada del juego. Habla con:
 *   - window.WebPortEngine  → adapter.js (el motor del juego).
 *   - window.WebPortGamepad → plantilla «gamepad-gboy» (mando y remapeo).
 *
 * ─── NOTAS PARA CLAUDE ────────────────────────────────────────────────────
 * 1. Solo cambia el bloque CONFIG. Lo específico del juego va en adapter.js
 *    (motor) y en gamepad-config.js (controles).
 * 2. Opciones del launcher: cualquier <input>/<select> con data-option="x"
 *    se guarda en localStorage y se pasa en engine.start({ x: valor, … }).
 *    Con data-live además aparece en el menú de pausa y sus cambios llegan
 *    en caliente a engine.setOption('x', valor).
 * 3. Funciones opcionales del adaptador: si no existen, la interfaz se
 *    adapta sola (p. ej. sin saveState se oculta «Tu partida»).
 * 4. Pantalla dividida (CONFIG.splitScreen): el launcher crea dos mandos
 *    táctiles más (uno por mitad, diseño «duo» de gamepad-config.js), copia
 *    cada fotograma del canvas a las dos mitades y llama a
 *    engine.setInput(state, 0) para J1 y engine.setInput(state, 1) para J2.
 *    J1 = teclado + mando físico 1 + su mitad; J2 = mando físico 2 + su mitad.
 * 5. Marco del juego (CONFIG.frame): nine-slice a partir de una imagen PNG.
 * ========================================================================== */

const CONFIG = {
  // CLAUDE: prefijo único por port para localStorage (p. ej. 'mslug', 'sf2', 'sonic').
  storagePrefix: 'webport',
  // Segundos entre autoguardados cuando el interruptor está activo.
  autosaveSeconds: 10,
  // CLAUDE: false si el juego no admite dos jugadores a la vez (se retiran la
  // opción «Pantalla dividida multiplayer» y #duo).
  splitScreen: true,
  // Marco alrededor del juego. image: PNG nine-slice (esquinas de «slice» px;
  // en Metal Slug, frame.png del propio juego, 36×36 con slice 4).
  // image: null → borde de color (--frame-color en launcher.css).
  // frame: false → sin marco.
  frame: { image: 'assets/frame.png', slice: 4 },
};

const $ = (id) => document.getElementById(id);
const key = (name) => CONFIG.storagePrefix + '.' + name;
function remember(name, value) { try { localStorage.setItem(key(name), value); } catch { /* modo privado */ } }
function recall(name) { try { return localStorage.getItem(key(name)); } catch { return null; } }

if (!CONFIG.splitScreen) {
  $('split-screen')?.closest('.setting-field')?.remove();
  $('duo')?.remove();
}

/* ---- marco del juego: la imagen se corta en 4 esquinas y 4 bordes ----
 * Cada trozo pasa a una variable CSS (--frame-tl … --frame-r) que pinta
 * launcher.css con html.frame-image. Si falla, queda el borde de color. */
async function setupFrame(frame) {
  const root = document.documentElement;
  if (!frame) { root.classList.add('no-frame'); return; }
  if (!frame.image) return;
  try {
    const image = new Image();
    image.src = frame.image;
    await image.decode();
    const { naturalWidth: w, naturalHeight: h } = image;
    const n = frame.slice || 4;
    const piece = (sx, sy, sw, sh) => {
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      c.getContext('2d').drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
      return `url(${c.toDataURL()})`;
    };
    const parts = {
      tl: piece(0, 0, n, n), tr: piece(w - n, 0, n, n),
      bl: piece(0, h - n, n, n), br: piece(w - n, h - n, n, n),
      t: piece(n, 0, w - 2 * n, n), b: piece(n, h - n, w - 2 * n, n),
      l: piece(0, n, n, h - 2 * n), r: piece(w - n, n, n, h - 2 * n),
    };
    for (const [name, value] of Object.entries(parts)) root.style.setProperty('--frame-' + name, value);
    root.classList.add('frame-image');
  } catch (error) {
    console.warn('Marco del juego no disponible:', error);
  }
}
setupFrame(CONFIG.frame);

/* ---- grupos de botones a partir de <select data-seg> ----
 * El select sigue siendo la fuente de verdad (oculto): .value y «change»
 * siguen funcionando y fijar .value desde código repinta los botones. Una
 * opción con data-seg-none no tiene botón: tocar de nuevo el elegido vuelve
 * a ella. */
const selectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
function segmented(select) {
  const group = document.createElement('div');
  group.className = 'seg';
  group.setAttribute('role', 'radiogroup');
  const label = document.getElementById(select.id + '-label');
  if (label) group.setAttribute('aria-labelledby', label.id);
  if (select.hasAttribute('aria-describedby')) group.setAttribute('aria-describedby', select.getAttribute('aria-describedby'));
  const none = select.querySelector('option[data-seg-none]');
  const choose = (value) => {
    if (value === selectValue.get.call(select)) return;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const buttons = Array.from(select.options).filter((option) => !option.hasAttribute('data-seg-none')).map((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.dataset.value = option.value;
    button.textContent = option.dataset.short || option.textContent;
    if (option.dataset.short) button.setAttribute('aria-label', option.textContent);
    button.addEventListener('click', () => {
      choose(none && selectValue.get.call(select) === option.value ? none.value : option.value);
    });
    group.append(button);
    return button;
  });
  function sync() {
    const value = selectValue.get.call(select);
    const anyChecked = buttons.some((button) => button.dataset.value === value);
    buttons.forEach((button, index) => {
      const checked = button.dataset.value === value;
      button.setAttribute('aria-checked', String(checked));
      button.tabIndex = checked || (!anyChecked && index === 0) ? 0 : -1;
    });
  }
  group.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = buttons.indexOf(document.activeElement);
    const next = buttons[(current + step + buttons.length) % buttons.length];
    next.focus();
    choose(next.dataset.value);
  });
  Object.defineProperty(select, 'value', {
    configurable: true,
    get() { return selectValue.get.call(this); },
    set(value) { selectValue.set.call(this, value); sync(); },
  });
  select.addEventListener('change', sync);
  select.classList.add('seg-source');
  select.after(group);
  sync();
}

/* ---- opciones con data-option: se recuerdan solas ---- */
const optionInputs = [...document.querySelectorAll('#launcher [data-option]')];
for (const input of optionInputs) {
  const saved = recall('opt.' + input.dataset.option);
  if (saved !== null) {
    if (input.type === 'checkbox') input.checked = saved === 'true';
    else input.value = saved;
  }
  input.addEventListener('change', () => remember('opt.' + input.dataset.option, input.type === 'checkbox' ? String(input.checked) : input.value));
}
function optionValue(input) {
  return input.type === 'checkbox' ? input.checked
    : input.type === 'number' || input.type === 'range' ? Number(input.value) : input.value;
}
function collectOptions() {
  const options = {};
  for (const input of optionInputs) options[input.dataset.option] = optionValue(input);
  return options;
}

/* ---- opciones data-live: también se cambian en el menú de pausa ----
 * Para cada opción del launcher con data-live se crea una copia en la
 * sección «Ajustes de partida» del menú. Las dos quedan sincronizadas y
 * cada cambio durante la partida llama a engine.setOption(clave, valor).
 * Sin engine.setOption en el adaptador no se muestra ninguna copia. */
function liveLabel(input) {
  if (input.dataset.liveLabel) return input.dataset.liveLabel;
  const label = document.getElementById(input.id + '-label');
  if (label) {
    // Solo el texto propio de la etiqueta (sin la insignia «Nuevo» ni el icono).
    const text = [...label.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join('').trim();
    if (text) return text;
  }
  const span = input.closest('label')?.querySelector('span');
  return span ? span.textContent.trim() : input.dataset.option;
}
function buildLiveOptions() {
  const section = document.getElementById('game-settings');
  const anchor = section.querySelector('h3').nextElementSibling;
  for (const source of optionInputs.filter((input) => input.hasAttribute('data-live'))) {
    const name = source.dataset.option;
    const id = 'live-' + name;
    let row;
    let copy;
    if (source.tagName === 'SELECT') {
      row = document.createElement('div');
      row.className = 'switch-row seg-row';
      const label = document.createElement('span');
      label.id = id + '-label';
      label.textContent = liveLabel(source);
      copy = document.createElement('select');
      copy.id = id;
      if (source.hasAttribute('data-seg')) copy.setAttribute('data-seg', '');
      for (const option of source.options) copy.append(option.cloneNode(true));
      copy.setAttribute('aria-labelledby', label.id);
      row.append(label, copy);
    } else {
      row = document.createElement('label');
      row.className = 'switch-row';
      const label = document.createElement('span');
      label.textContent = liveLabel(source);
      copy = document.createElement('input');
      copy.type = 'checkbox';
      copy.id = id;
      copy.setAttribute('role', 'switch');
      row.append(label, copy);
    }
    section.insertBefore(row, anchor);
    const read = (input) => (input.type === 'checkbox' ? input.checked : input.value);
    const write = (input, value) => { if (input.type === 'checkbox') input.checked = value; else input.value = value; };
    write(copy, read(source));
    // Launcher → menú y menú → launcher (el «change» del original lo guarda).
    source.addEventListener('change', () => {
      write(copy, read(source));
      applyLive(source);
    });
    copy.addEventListener('change', () => {
      write(source, read(copy));
      source.dispatchEvent(new Event('change'));
    });
  }
}
function applyLive(source) {
  if (running && has('setOption')) engine.setOption(source.dataset.option, optionValue(source));
}
if (typeof window.WebPortEngine?.setOption === 'function') buildLiveOptions();
document.querySelectorAll('select[data-seg]').forEach(segmented);

const canvas = $('canvas');
const play = $('play');
const status = $('status');
const gameStatus = $('game-status');
const menu = $('game-menu');
const menuButton = $('menu-btn');
const keysDialog = $('keyboard-dialog');
const engine = window.WebPortEngine;
const has = (fn) => typeof engine[fn] === 'function';
let running = false;
let duo = false;          // pantalla dividida activa
let duoRotation = 0;      // giro de #duo si el aparato se puso en horizontal

/* ---- pausa: menú, diálogo de controles y editores ---- */
let screenEditing = false;
let gamepad;
let duoPads = [];
const allPads = () => [gamepad, ...duoPads];
const padEditing = () => allPads().some((pad) => pad.editing);
function anyOverlay() { return menu.open || keysDialog.open || screenEditing || padEditing(); }
function syncPause() { if (running) engine.pause(anyOverlay()); }

/* ---- entrada: en pantalla dividida se juntan varias fuentes por jugador ----
 * J1 = mando principal (teclado + mando físico 1) + su mitad táctil + barra.
 * J2 = su mitad táctil (con el mando físico 2) + barra. */
const inputs = { main: {}, duo1: {}, duo2: {}, bar1: {}, bar2: {} };
function merge(...states) {
  const out = {};
  for (const state of states) for (const [id, on] of Object.entries(state)) out[id] = out[id] || on;
  return out;
}
function sendInput() {
  if (!running) return;
  if (!duo) { engine.setInput(inputs.main, 0); return; }
  engine.setInput(merge(inputs.main, inputs.duo1, inputs.bar1), 0);
  engine.setInput(merge(inputs.duo2, inputs.bar2), 1);
}

/* ---- mando (plantilla gamepad-gboy) ----
 * Las tres instancias comparten storageKey: mismos ajustes, remapeo y un
 * diseño por nombre (portrait / landscape para el principal, duo para las
 * mitades). Cuando una guarda, las demás se recargan. */
const padOptions = (extra) => Object.assign({}, window.GAMEPAD_CONFIG, {
  storageKey: key('gamepad.v1'),
  isBlocked: () => !running || anyOverlay(),
  onPress,
  onEditStart: syncPause,
  onEditEnd: () => {
    syncPause();
    paintTouchTile();
    menuButton.focus({ preventScroll: true });
  },
}, extra);
function onPress(action) {
  if (action === 'menu') {
    const editing = allPads().find((pad) => pad.editing);
    if (editing) editing.stopEditing();
    else if (menu.open) closeMenu();
    else if (keysDialog.open) keysDialog.close();
    else if (running) openMenu();
  } else if (action === 'save' && running && has('saveState')) saveState();
  else if (action === 'load' && running && has('loadState')) loadState();
  else if (has('onAction')) engine.onAction(action);
}
const syncPads = (source) => { for (const pad of allPads()) if (pad !== source) pad.reload(); paintTouchTile(); };
gamepad = WebPortGamepad.create(padOptions({
  root: $('gamepad-root'),
  onInput: (state) => { inputs.main = state; sendInput(); },
  onChange: () => syncPads(gamepad),
  // «Editar posición…» desde el diálogo de controles: cierra el diálogo antes.
  onEditRequest: () => {
    if (!running) {
      showStatus('Empieza la partida para colocar el mando táctil sobre el juego.');
      return;
    }
    keysDialog.close();
    shownPad().startEditing();
  },
}));
/* Mandos de la pantalla dividida: uno dentro de cada mitad, girados con ella.
 * angle = giro de la mitad (J2 lleva 180° más) para que el toque se lea bien. */
if ($('duo')) {
  const halves = [document.querySelector('.duo-p1'), document.querySelector('.duo-p2')];
  duoPads = [0, 1].map((player) => WebPortGamepad.create(padOptions({
    root: halves[player],
    embedded: true,
    keyboard: false,                 // el teclado es de J1 (instancia principal)
    gamepads: player === 1,          // J2 lee el mando físico 2; J1 ya lo hace la principal
    padIndex: player === 1 ? 1 : null,
    layoutName: () => 'duo',
    angle: () => duoRotation + (player === 1 ? 180 : 0),
    onInput: (state) => { inputs[player ? 'duo2' : 'duo1'] = state; sendInput(); },
    onChange: () => syncPads(duoPads[player]),
  })));
}
const shownPad = () => (duo ? duoPads[0] : gamepad);
function showStatus(text) {
  let target = running ? gameStatus : status;
  if (keysDialog.open) {
    target = $('panel-touch').querySelector('.gp-note') || $('panel-touch').appendChild(Object.assign(document.createElement('p'), { className: 'gp-note' }));
  }
  target.textContent = text;
  setTimeout(() => { if (target.textContent === text) target.textContent = ''; }, 3500);
}

/* ---- menú de pausa ---- */
function releaseAll() {
  for (const pad of allPads()) pad.releaseAll();
  inputs.bar1 = {};
  inputs.bar2 = {};
  document.querySelectorAll('.duo-key.pressed').forEach((button) => button.classList.remove('pressed'));
  sendInput();
}
function openMenu() {
  releaseAll();
  menu.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
  paintTouchTile();
  paintScreenTile();
  syncPause();
}
function closeMenu() {
  menu.close();
}
menuButton.addEventListener('click', () => { if (!padEditing()) openMenu(); });
$('menu-close').addEventListener('click', closeMenu);
$('menu-resume').addEventListener('click', () => { closeMenu(); canvas.focus({ preventScroll: true }); });
menu.addEventListener('click', (event) => { if (event.target === menu) closeMenu(); });
menu.addEventListener('close', () => {
  menuButton.setAttribute('aria-expanded', 'false');
  closeRestart(false);
  syncPause();
});

/* ---- diálogo «Teclado y mandos» (paneles de gamepad-gboy en pestañas) ---- */
gamepad.renderMapping($('panel-mapping'));
gamepad.renderSettings($('panel-touch'));
const tabs = [...document.querySelectorAll('#keyboard-tabs [role=tab]')];
function selectTab(tab) {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute('aria-selected', String(selected));
    other.tabIndex = selected ? 0 : -1;
    $(other.getAttribute('aria-controls')).hidden = !selected;
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});
function showKeyboard() {
  releaseAll();
  gamepad.renderMapping($('panel-mapping'));
  keysDialog.showModal();
  syncPause();
}
$('launcher-keys').addEventListener('click', showKeyboard);
$('game-keys').addEventListener('click', () => { closeMenu(); showKeyboard(); });
$('keyboard-close').addEventListener('click', () => keysDialog.close());
keysDialog.addEventListener('click', (event) => { if (event.target === keysDialog) keysDialog.close(); });
keysDialog.addEventListener('close', syncPause);

/* ---- mosaicos de controles ---- */
/* En pantalla dividida actúan sobre las mitades (el mando de J1 se edita y
 * J2 recibe el mismo diseño, girado). */
function paintTouchTile() {
  if (!gamepad) return;
  const shown = shownPad().touchVisible;
  $('touch-toggle').setAttribute('aria-pressed', String(shown));
  if ($('duo-bar')) $('duo-bar').hidden = !(duo && shown);
}
$('touch-toggle').addEventListener('click', () => {
  shownPad().setTouchMode(shownPad().touchVisible ? 'never' : 'always');
  paintTouchTile();
  closeMenu();
});
$('touch-config').addEventListener('click', () => {
  closeMenu();
  if (!shownPad().touchVisible) shownPad().setTouchMode('always');
  shownPad().startEditing();
});

/* ---- barra central de la pantalla dividida (Select / Start de cada jugador) ----
 * Cada toque dura al menos 120 ms para que el juego lo lea aunque sea muy breve. */
for (const button of document.querySelectorAll('.duo-key')) {
  const slot = button.dataset.player === '1' ? 'bar2' : 'bar1';
  const action = button.dataset.action;
  let since = 0;
  let timer = null;
  const set = (on) => {
    inputs[slot] = { ...inputs[slot], [action]: on };
    button.classList.toggle('pressed', on);
    sendInput();
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (!running || anyOverlay()) return;
    clearTimeout(timer);
    since = performance.now();
    set(true);
    if (gamepad.settings.vibration && navigator.vibrate) { try { navigator.vibrate(8); } catch { /* no disponible */ } }
  });
  const up = () => {
    if (!inputs[slot][action]) return;
    timer = setTimeout(() => set(false), Math.max(0, 120 - (performance.now() - since)));
  };
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, up);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

/* ---- guardar / cargar estado ---- */
const savePanel = document.querySelector('.save-panel');
savePanel.hidden = !has('saveState');
async function refreshLoadButton() {
  $('load-state').disabled = !(has('hasState') ? await engine.hasState() : true);
}
async function saveState() {
  try {
    await engine.saveState();
    $('save-status').textContent = 'Partida guardada · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    refreshLoadButton();
    return true;
  } catch (error) {
    $('save-status').textContent = 'No se pudo guardar: ' + error.message;
    return false;
  }
}
async function loadState() {
  try {
    const ok = await engine.loadState();
    $('save-status').textContent = ok === false ? 'No hay partida guardada.' : 'Partida cargada.';
    return ok !== false;
  } catch (error) {
    $('save-status').textContent = 'No se pudo cargar: ' + error.message;
    return false;
  }
}
$('save-state').addEventListener('click', saveState);
$('load-state').addEventListener('click', async () => { if (await loadState()) { closeMenu(); canvas.focus({ preventScroll: true }); } });
$('autosave').checked = recall('autosave') === 'true';
$('autosave').addEventListener('change', (event) => remember('autosave', String(event.target.checked)));
setInterval(() => { if (running && $('autosave').checked && !anyOverlay() && has('saveState')) saveState(); }, CONFIG.autosaveSeconds * 1000);

/* ---- «Ajustar pantalla»: un ajuste por orientación ----
 * Los desplazamientos son fracciones del viewport para sobrevivir a los
 * cambios de tamaño. */
const SCREEN_KEY = 'screen.v1';
const screenDefaults = { x: 0, y: 0, s: 1 };
const portrait = matchMedia('(orientation: portrait)');
const screenOrientation = () => (duo ? 'duo' : portrait.matches ? 'portrait' : 'landscape');
let screenPlaces = {};
try { screenPlaces = JSON.parse(recall(SCREEN_KEY)) || {}; } catch { screenPlaces = {}; }
const clampScreen = ({ x, y, s }) => ({
  x: Math.max(-0.5, Math.min(0.5, Number(x) || 0)),
  y: Math.max(-0.5, Math.min(0.5, Number(y) || 0)),
  s: Math.max(0.4, Math.min(2, Number(s) || 1)),
});
const screenPlace = () => clampScreen({ ...screenDefaults, ...screenPlaces[screenOrientation()] });
function applyScreen() {
  const { x, y, s } = screenPlace();
  const root = document.documentElement.style;
  root.setProperty('--screen-x', String(x));
  root.setProperty('--screen-y', String(y));
  root.setProperty('--screen-s', String(s));
  $('se-size').value = s;
  $('se-size-value').textContent = Math.round(s * 100) + '%';
}
function setScreen(changes) {
  screenPlaces[screenOrientation()] = clampScreen({ ...screenPlace(), ...changes });
  remember(SCREEN_KEY, JSON.stringify(screenPlaces));
  applyScreen();
}
portrait.addEventListener?.('change', applyScreen);
applyScreen();

/* Paneles flotantes que se mueven por su barra de título, dentro de la pantalla. */
function draggablePanel(panel, handle) {
  let grab = null;
  handle.addEventListener('pointerdown', (event) => {
    const rect = panel.getBoundingClientRect();
    grab = { id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    panel.style.transform = 'none';
    panel.style.left = rect.left + 'px';
    panel.style.top = rect.top + 'px';
    try { handle.setPointerCapture(event.pointerId); } catch { /* ignorar */ }
    event.preventDefault();
  });
  handle.addEventListener('pointermove', (event) => {
    if (!grab || grab.id !== event.pointerId) return;
    const rect = panel.getBoundingClientRect();
    panel.style.left = Math.max(0, Math.min(innerWidth - rect.width, event.clientX - grab.dx)) + 'px';
    panel.style.top = Math.max(0, Math.min(innerHeight - rect.height, event.clientY - grab.dy)) + 'px';
  });
  const drop = (event) => { if (grab && grab.id === event.pointerId) grab = null; };
  handle.addEventListener('pointerup', drop);
  handle.addEventListener('pointercancel', drop);
  window.addEventListener('resize', () => {
    if (!panel.hidden && panel.style.transform === 'none') panel.style.left = panel.style.top = panel.style.transform = '';
  });
}
const screenEditor = $('screen-editor');
const screenLayer = $('screen-edit-layer');
draggablePanel(screenEditor, $('se-handle'));
function paintScreenTile() {
  const usable = duo || !document.body.classList.contains('stretched');
  $('screen-config').disabled = !usable;
  $('screen-config-note').textContent = !usable ? 'Solo en imagen Original' : duo ? 'Las dos pantallas' : 'Mover y tamaño';
}
$('screen-config').addEventListener('click', () => {
  closeMenu();
  releaseAll();
  screenEditing = true;
  syncPause();
  document.body.classList.add('screen-editing');
  screenLayer.hidden = false;
  screenEditor.style.left = screenEditor.style.top = screenEditor.style.transform = '';
  screenEditor.hidden = false;
  applyScreen();
  $('se-done').focus({ preventScroll: true });
});
$('se-done').addEventListener('click', () => {
  screenEditor.hidden = true;
  screenLayer.hidden = true;
  screenEditing = false;
  document.body.classList.remove('screen-editing');
  syncPause();
  menuButton.focus({ preventScroll: true });
});
$('se-size').addEventListener('input', (event) => setScreen({ s: Number(event.target.value) }));
$('se-center').addEventListener('click', () => setScreen({ x: 0, y: 0 }));
$('se-reset').addEventListener('click', () => setScreen({ ...screenDefaults }));
for (const button of screenEditor.querySelectorAll('[data-nudge]')) {
  button.addEventListener('click', () => {
    const [dx, dy] = button.dataset.nudge.split(',').map(Number);
    const { x, y } = screenPlace();
    setScreen({ x: x + dx * 0.01, y: y + dy * 0.01 });
  });
}
/* Arrastrar con un dedo o el ratón; pellizcar con dos para cambiar el tamaño. */
{
  const active = new Map();
  let start = null;
  const snapshot = () => {
    const points = [...active.values()];
    const place = screenPlace();
    if (points.length >= 2) {
      const [a, b] = points;
      return { place, pinch: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    }
    return { place, cx: points[0].x, cy: points[0].y };
  };
  screenLayer.addEventListener('pointerdown', (event) => {
    active.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { screenLayer.setPointerCapture(event.pointerId); } catch { /* ignorar */ }
    start = snapshot();
    event.preventDefault();
  });
  screenLayer.addEventListener('pointermove', (event) => {
    if (!active.has(event.pointerId) || !start) return;
    active.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const now = snapshot();
    const changes = {
      x: start.place.x + (now.cx - start.cx) / innerWidth,
      y: start.place.y + (now.cy - start.cy) / innerHeight,
    };
    if (start.pinch && now.pinch) changes.s = start.place.s * now.pinch / start.pinch;
    setScreen(changes);
  });
  const lift = (event) => {
    if (!active.delete(event.pointerId)) return;
    start = active.size ? snapshot() : null;
  };
  screenLayer.addEventListener('pointerup', lift);
  screenLayer.addEventListener('pointercancel', lift);
  screenLayer.addEventListener('wheel', (event) => {
    event.preventDefault();
    setScreen({ s: screenPlace().s * (event.deltaY < 0 ? 1.05 : 1 / 1.05) });
  }, { passive: false });
}

/* ---- imagen: conservar proporción / estirar (launcher y menú sincronizados) ---- */
function setDisplayMode(mode) {
  const value = mode === 'stretch' ? 'stretch' : 'fit';
  document.body.classList.toggle('stretched', value === 'stretch');
  $('display-mode').value = $('game-display-mode').value = value;
  if (has('setDisplayMode')) engine.setDisplayMode(value);
  remember('display-mode', value);
}
setDisplayMode(recall('display-mode') || 'fit');
for (const id of ['display-mode', 'game-display-mode']) $(id).addEventListener('change', (event) => setDisplayMode(event.target.value));

/* ---- reiniciar, confirmado con un panel propio (no el del navegador) ---- */
const restartBox = $('restart-confirm');
function closeRestart(focusButton) {
  restartBox.hidden = true;
  if (focusButton) $('restart').focus({ preventScroll: true });
}
$('restart').addEventListener('click', () => {
  restartBox.hidden = false;
  $('restart-cancel').focus({ preventScroll: true });
});
$('restart-cancel').addEventListener('click', () => closeRestart(true));
restartBox.addEventListener('click', (event) => { if (event.target === restartBox) closeRestart(true); });
menu.addEventListener('cancel', (event) => {
  if (restartBox.hidden) return;
  event.preventDefault();
  closeRestart(true);
});
$('restart-ok').addEventListener('click', async () => {
  closeRestart(false);
  closeMenu();
  releaseAll();
  menuButton.disabled = true;
  gameStatus.textContent = 'Reiniciando…';
  try { await engine.reset(); } finally {
    menuButton.disabled = false;
    gameStatus.textContent = '';
    canvas.focus({ preventScroll: true });
  }
});

$('back').addEventListener('click', () => location.reload());
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').addEventListener('click', async () => {
  closeMenu();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    if (duo) lockPortrait();
    canvas.focus({ preventScroll: true });
  } catch {
    gameStatus.textContent = 'El navegador no pudo abrir la pantalla completa.';
  }
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').querySelector('.tile-label').textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
  setTimeout(() => { for (const pad of allPads()) pad.render(); }, 100);
});

/* ---- pantalla dividida para dos jugadores (de Metal Slug Web) ---- */
const duoBox = $('duo');
function lockPortrait() {
  try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch { /* no disponible */ }
}
function deviceAngle() {
  const angle = screen.orientation ? screen.orientation.angle : Number(window.orientation) || 0;
  return ((angle % 360) + 360) % 360;
}
/* Si el aparato gira igualmente (sin bloqueo de orientación, p. ej. iPhone),
 * #duo gira al revés para quedarse quieto en las manos de los jugadores. */
function fitDuo() {
  if (!duo) return;
  const angle = deviceAngle();
  const turned = innerWidth > innerHeight && (angle === 90 || angle === 270);
  duoRotation = turned ? (angle === 90 ? -90 : 90) : 0;
  Object.assign(duoBox.style, turned ? {
    inset: 'auto', width: innerHeight + 'px', height: innerWidth + 'px',
    left: (innerWidth - innerHeight) / 2 + 'px', top: (innerHeight - innerWidth) / 2 + 'px',
    transform: `rotate(${duoRotation}deg)`,
  } : { inset: '', width: '', height: '', left: '', top: '', transform: '' });
  for (const pad of duoPads) pad.render();
}
for (const type of ['resize', 'orientationchange']) {
  window.addEventListener(type, () => { fitDuo(); setTimeout(fitDuo, 300); });
}
screen.orientation?.addEventListener?.('change', () => { fitDuo(); setTimeout(fitDuo, 300); });
/* Cada fotograma del canvas del motor se copia a las dos mitades.
 * CLAUDE: si el motor dibuja con WebGL, crea su contexto con
 * preserveDrawingBuffer: true (o la copia saldrá en negro). Si el motor ya
 * entrega los píxeles (Metal Slug: engine.duoFrame), puedes dibujar ahí
 * directamente y quitar este bucle. */
const duoCanvases = duoBox ? [$('duo-canvas-1'), $('duo-canvas-2')] : [];
function copyDuo() {
  if (!duo) return;
  requestAnimationFrame(copyDuo);
  if (!canvas.width || !canvas.height) return;
  for (const target of duoCanvases) {
    if (target.width !== canvas.width || target.height !== canvas.height) {
      target.width = canvas.width;
      target.height = canvas.height;
    }
    const context = target.getContext('2d', { alpha: false });
    context.imageSmoothingEnabled = false;
    context.drawImage(canvas, 0, 0);
  }
}
function startDuo() {
  duo = true;
  document.body.classList.add('duo-playing');
  duoBox.hidden = false;
  gamepad.setTouchHidden(true);   // el táctil de J1 pasa a su mitad
  gamepad.setPadIndex(0);         // y el mando físico 2 es de J2
  for (const pad of duoPads) pad.setActive(true);
  fitDuo();
  applyScreen();
  paintTouchTile();
  copyDuo();
}

/* ---- sin zoom de página (era fácil activarlo sin querer) ---- */
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (event) => {
  if (event.scale !== undefined && event.scale !== 1) event.preventDefault();
}, { passive: false });
window.addEventListener('wheel', (event) => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '_', '0'].includes(event.key)) event.preventDefault();
});

/* ---- instalar como app (PWA) ---- */
const installButton = $('install-app');
let installPrompt;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = undefined;
  installButton.hidden = true;
  try { await prompt.prompt(); } catch (error) { console.warn(error); }
});
window.addEventListener('appinstalled', () => { installPrompt = undefined; installButton.hidden = true; });

/* ---- JUGAR ---- */
play.addEventListener('click', async () => {
  const options = collectOptions();
  const twoPlayers = !!(duoBox && options.splitScreen);
  // En móvil, la pantalla dividida va a pantalla completa y en vertical.
  if (twoPlayers && matchMedia('(pointer: coarse)').matches && document.fullscreenEnabled) {
    try { await document.documentElement.requestFullscreen(); lockPortrait(); } catch { /* sigue sin ella */ }
  }
  $('launcher').hidden = true;
  $('arcade').hidden = false;
  document.body.classList.add('playing');
  menuButton.disabled = true;
  gameStatus.textContent = 'Iniciando partida…';
  try {
    await engine.start(options, canvas);
    running = true;
    gamepad.setActive(true);
    if (twoPlayers) startDuo();
    paintTouchTile();
    menuButton.disabled = false;
    gameStatus.textContent = '';
    if (options.autoload && has('loadState') && (has('hasState') ? await engine.hasState() : false)) {
      if (await loadState()) {
        gameStatus.textContent = 'Partida guardada cargada';
        setTimeout(() => { if (gameStatus.textContent.startsWith('Partida guardada')) gameStatus.textContent = ''; }, 3000);
      }
    }
    refreshLoadButton();
    canvas.focus({ preventScroll: true });
  } catch (error) {
    console.error(error);
    gameStatus.textContent = error.message || 'El motor no pudo iniciar.';
    menuButton.disabled = false;
  }
});

/* ---- carga inicial del motor ---- */
try {
  await engine.load({ onStatus: (text) => { status.textContent = text || 'Cargando juego…'; } });
  status.textContent = '';
  play.disabled = false;
} catch (error) {
  status.textContent = 'No se pudo cargar el juego. Recarga la página para reintentar.';
  console.error(error);
}
// La demo dentro de plantillas/ no registra el service worker (sus rutas son las del port copiado).
if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.pathname.includes('/plantillas/')) navigator.serviceWorker.register('./sw.js').catch(console.warn);
