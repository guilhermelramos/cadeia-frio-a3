/* Service worker: guarda todos os arquivos no aparelho para a apresentação funcionar sem internet.
   Ao mudar qualquer arquivo do app, aumente a versão abaixo para os celulares baixarem a nova. */
const VERSION = 'frio-v6';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'js/boot.js', 'js/sim.js', 'js/chart.js', 'js/app.js',
  'assets/fonts/inter-var.woff2', 'assets/fonts/montserrat-var.woff2',
  'assets/img/entreposto.webp', 'assets/img/sonda-ds18b20.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'
];
self.addEventListener('install', e => {
  // cache:'reload' busca do servidor, sem passar pelo cache do navegador (que podia guardar a versão antiga)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, {ignoreSearch:true}).then(hit => hit || fetch(req).then(res => {
      if(res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
