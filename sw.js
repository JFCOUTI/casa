/* Ao publicar mudanças, troque o número em CACHE: é ele que faz os aparelhos baixarem a versão nova. */
const CACHE = 'casa-v11', RECEBIDOS = 'casa-recebidos';
const ARQS = ['./', 'app.js', 'parser.js', 'tema.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/mascara-512.png', 'icones/apple-180.png',
  'lib/z-pdf.bin', 'lib/z-pdfw.bin', 'lib/z-tess.bin', 'lib/z-tessw.bin', 'lib/z-core.bin', 'lib/z-por.bin'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

/* Só apaga caches antigos deste aplicativo: outros aplicativos usam o mesmo endereço. */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^casa-v/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* PDFs enviados pelo "Compartilhar" do celular ficam guardados até a página abrir. */
async function recebe(req) {
  const fs = (await req.formData()).getAll('pdfs'), c = await caches.open(RECEBIDOS);
  await Promise.all(fs.map((f, i) => c.put(`recebido-${Date.now()}-${i}`, new Response(f, { headers: { 'x-nome': encodeURIComponent(f.name || 'conta.pdf') } }))));
  return Response.redirect('./?recebido=1', 303);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/receber')) return e.respondWith(recebe(e.request));
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
