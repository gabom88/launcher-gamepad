// Prueba de humo + capturas de la plantilla (Playwright). Uso: node scripts/capturas.cjs [carpeta-salida]
// Sirve los archivos del repo desde disco con page.route (no hace falta servidor).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(ROOT, 'docs/capturas-png/');
const BASE = 'http://plantilla.test/';
const PAGE = BASE + 'plantillas/launcher-bardock/index.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
fs.mkdirSync(OUT, { recursive: true });

async function setup(context) {
  await context.route('http://plantilla.test/**', (route) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
}
function watch(page, errs) {
  page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
}

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  // ---- escritorio ----
  let ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  await setup(ctx);
  let page = await ctx.newPage();
  watch(page, errs);
  await page.goto(PAGE);
  await page.waitForSelector('#play:not([disabled])');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'escritorio-launcher.png' });
  await page.click('#launcher-keys');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'escritorio-teclado-mandos.png' });
  await page.click('.gp-map-row:nth-child(5) .gp-map-btn[data-map="key"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + 'escritorio-captura.png' });
  await page.keyboard.press('KeyL');
  await page.waitForTimeout(200);
  console.log('A ahora:', await page.textContent('.gp-map-row:nth-child(5) .gp-map-btn[data-map="key"] span'));
  await page.click('#tab-touch');
  await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + 'escritorio-ajustes-tactil.png' });
  await page.click('#keyboard-close');
  await page.click('#play');
  await page.waitForTimeout(600);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyL');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'escritorio-juego.png' });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyL');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  console.log('Menú abierto tras Esc:', await page.evaluate(() => document.getElementById('game-menu').open));
  await page.screenshot({ path: OUT + 'escritorio-menu-pausa.png' });
  // data-live: cambiar la velocidad desde el menú de pausa.
  await page.evaluate(() => {
    const original = WebPortEngine.setOption;
    window.__live = [];
    WebPortEngine.setOption = (name, value) => { window.__live.push([name, value]); original(name, value); };
  });
  await page.click('#game-settings .seg button[data-value="2"]');
  await page.click('#game-settings label.switch-row');
  console.log('data-live:', JSON.stringify(await page.evaluate(() => ({
    llamadas: window.__live,
    launcherSpeed: document.getElementById('speed').value,
    launcherTurbo: document.getElementById('turbo-mod').checked,
    guardado: localStorage.getItem('webport.opt.speed'),
  }))));
  await page.screenshot({ path: OUT + 'escritorio-menu-live.png' });
  await page.click('#restart');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'escritorio-reiniciar.png' });
  // Ajustar pantalla: el juego (con su marco) se mueve y escala sobre su fondo propio.
  await page.click('#restart-cancel');
  await page.click('#screen-config');
  await page.$eval('#se-size', (e) => { e.value = '0.7'; e.dispatchEvent(new Event('input')); });
  await page.click('[data-nudge="1,0"]');
  await page.waitForTimeout(300);
  console.log('Marco con imagen:', await page.evaluate(() => document.documentElement.classList.contains('frame-image')));
  await page.screenshot({ path: OUT + 'escritorio-ajustar-pantalla.png' });
  await ctx.close();

  // ---- móvil vertical ----
  ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await setup(ctx);
  page = await ctx.newPage();
  watch(page, errs);
  await page.goto(PAGE);
  await page.waitForSelector('#play:not([disabled])');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'movil-launcher.png' });
  await page.screenshot({ path: OUT + 'movil-launcher-completo.png', fullPage: true });
  await page.tap('#play');
  await page.waitForTimeout(700);
  // pulsar A con el dedo y comprobar que llega al motor
  const a = await page.$eval('#gamepad-root .gp-id-a', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  await page.waitForTimeout(150);
  console.log('A pulsado (clase):', await page.$eval('#gamepad-root .gp-id-a', (e) => e.classList.contains('pressed')));
  await page.screenshot({ path: OUT + 'movil-juego.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.tap('#menu-btn');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'movil-menu-pausa.png' });
  await page.tap('#touch-config');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'movil-editor-controles.png' });
  await ctx.close();

  // ---- móvil horizontal ----
  ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  await setup(ctx);
  page = await ctx.newPage();
  watch(page, errs);
  await page.goto(PAGE);
  await page.waitForSelector('#play:not([disabled])');
  await page.tap('#play');
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + 'movil-horizontal-juego.png' });
  await ctx.close();

  // ---- pantalla dividida (móvil vertical) ----
  ctx = await browser.newContext({ ...devices['iPhone 13'] });
  await setup(ctx);
  page = await ctx.newPage();
  watch(page, errs);
  await page.goto(PAGE);
  await page.waitForSelector('#play:not([disabled])');
  await page.tap('#split-screen + *, label:has(#split-screen)');
  console.log('Pantalla dividida marcada:', await page.$eval('#split-screen', (e) => e.checked));
  await page.evaluate(() => {
    const original = WebPortEngine.setInput;
    window.__input = [{}, {}];
    WebPortEngine.setInput = (state, player = 0) => { window.__input[player] = state; original(state, player); };
  });
  await page.tap('#play');
  await page.waitForTimeout(800);
  const pads = await page.$$eval('.duo-half .gp-layer', (layers) => layers.map((l) => ({
    half: l.parentElement.className, shown: [...l.querySelectorAll('.gp-ctrl:not(.hidden)')].length,
  })));
  console.log('Mandos dúo:', JSON.stringify(pads));
  // A de J2: su mitad está girada 180°, así que se toca donde se ve en pantalla.
  const a2 = await page.$eval('.duo-p2 .gp-id-a', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const right1 = await page.$eval('.duo-p1 .gp-dpad, .duo-p1 .gp-id-dpad', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width * 0.9, y: r.y + r.height / 2 }; });
  const cdp2 = await ctx.newCDPSession(page);
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a2.x, y: a2.y, id: 1 }, { x: right1.x, y: right1.y, id: 2 }] });
  await page.waitForTimeout(200);
  console.log('Entrada dúo:', JSON.stringify(await page.evaluate(() => ({
    j1: Object.keys(window.__input[0]).filter((k) => window.__input[0][k]),
    j2: Object.keys(window.__input[1]).filter((k) => window.__input[1][k]),
  }))));
  await page.screenshot({ path: OUT + 'movil-dividida.png' });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.tap('.duo-key.p2[data-action="start"]');
  await page.waitForTimeout(50);
  console.log('Start J2 (barra):', await page.evaluate(() => !!window.__input[1].start));
  await page.waitForTimeout(200);
  await page.tap('#menu-btn');
  await page.waitForTimeout(400);
  await page.tap('#touch-config');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'movil-dividida-editor.png' });
  console.log('Editor dúo:', await page.textContent('.gp-panel:not([hidden]) .gp-editor-title'));
  await ctx.close();

  console.log('Errores:', errs);
  await browser.close();
})();
