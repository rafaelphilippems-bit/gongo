// Ao publicar qualquer mudança, aumente este número. É ele que atualiza o app no telefone.
const VERSAO = 4;
const CACHE = `gongo-v${VERSAO}`;
const ARQUIVOS = ['./', 'app.css', 'manifest.webmanifest', 'js/app.js', 'js/nucleo.js', 'js/dados.js', 'js/som.js', 'js/icones.js', 'js/visual.js', 'js/rodar.js', 'js/mola.js', 'js/folha.js', 'js/imagem.js',
  'sons/sino.mp3', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/icone-180.png'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Só apaga caches do Gongo: outros projetos podem dividir o mesmo endereço.
  for (const k of await caches.keys()) if (k.startsWith('gongo-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const alvo = e.request.mode === 'navigate' ? './' : e.request;
    return (await c.match(alvo, { ignoreSearch: true })) || fetch(e.request);
  })());
});
