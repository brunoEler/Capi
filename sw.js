// Guarda o app no aparelho para abrir sem internet. Mudou algum arquivo? Suba o numero da versao.
const VERSAO = 'pingo-1';
const ARQUIVOS = ['./', 'app.css', 'app.js', 'dados.js', 'pingo.js', 'icones.js', 'manifest.webmanifest',
  'fontes/rubik.woff2', 'icones/icone-192.png', 'icones/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('pingo-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const alvo = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.match(alvo, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
