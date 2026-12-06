/* PLANTILLA «launcher-bardock» · sw.js — caché para jugar sin conexión.
 * NOTAS PARA CLAUDE:
 *  - Cambia el prefijo de CACHE por el del port y SUBE EL NÚMERO en cada
 *    despliegue (si no, los jugadores siguen con la versión antigua).
 *  - ASSETS = todos los archivos que necesita el juego (motor, .wasm, datos,
 *    imágenes, gamepad/…). Las rutas del gamepad son las del port copiado. */
const CACHE = 'webport-1';
const ASSETS = [
  './', './index.html', './launcher.css', './launcher.js', './adapter.js', './manifest.webmanifest',
  './gamepad/gamepad.css', './gamepad/gamepad.js', './gamepad/gamepad-config.js',
  './assets/player1.svg', './assets/player2.svg', './assets/logo.svg', './assets/frame.png', './assets/bg-pattern.svg',
  './pwa-180.png', './pwa-192.png', './pwa-512.png', './pwa-maskable.png',
];
const PREFIX = CACHE.replace(/\d+$/, '');
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !ASSETS.some((url) => new URL(url, self.registration.scope).href === event.request.url)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(event.request)) || fetch(event.request)));
});
