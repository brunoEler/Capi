// Guarda o app no aparelho para abrir sem internet. Mudou algum arquivo? Suba o numero da versao.
const VERSAO = 'capi-13';
const ARQUIVOS = ['./', 'app.css', 'app.js', 'abre.js', 'dados.js', 'capi.js', 'icones.js', 'config.js', 'sync.js', 'manifest.webmanifest',
  'fontes/instrument-sans.woff2', 'icones/icone-192.png', 'icones/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(l => Promise.all(l.filter(k => /^(pingo|capi)-/.test(k) && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const alvo = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.match(alvo, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
// Avisos: o iPhone exige mostrar algo a cada mensagem recebida.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Capi', { body: d.corpo || '', icon: 'icones/icone-192.png', badge: 'icones/icone-192.png', tag: d.chave || 'capi', lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./')));
});
