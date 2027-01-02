/* Ao publicar mudanças, troque o número aqui e em VERSAO, no app.js: é ele que faz os aparelhos baixarem a versão nova. */
const V = '116', CACHE = 'casa-v' + V, RECEBIDOS = 'casa-recebidos';
const ARQS = ['./', 'app.js', 'contabil.js', 'astro.js','banrisul.js', 'dre.js', 'orca.js', 'avisos.js', 'zero.js', 'viagem.js', 'carro.js', 'invest.js', 'extfoto.js', 'nubank.js', 'reserva.js', 'dividas.js', 'copias.js', 'categorias.js', 'mapa.js', 'notas.js', 'notaslote.js', 'divide.js', 'carteira.js', 'mercado.js', 'lancar.js', 'futuros.js', 'busca.js', 'extrato.js', 'parser.js', 'tema.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/mascara-512.png', 'icones/apple-180.png',
  'lib/z-pdf.bin', 'lib/z-pdfw.bin', 'lib/z-tess.bin', 'lib/z-tessw.bin', 'lib/z-core.bin', 'lib/z-por.bin', 'lib/z-zx.bin', 'lib/z-zxw.bin'];

/* O servidor pode entregar arquivo velho por alguns minutos depois de publicar. O ?v= evita isso,
   e se mesmo assim o app.js vier de outra versão a instalação falha e o navegador tenta de novo depois. */
async function instala() {
  const rs = await Promise.all(ARQS.map(a => fetch(`${a}?v=${V}`, { cache: 'reload' })));
  if (rs.some(r => !r.ok)) throw Error('arquivo não baixou');
  if (!(await rs[ARQS.indexOf('app.js')].clone().text()).includes(`VERSAO='${V}'`)) throw Error('app.js de outra versão');
  const c = await caches.open(CACHE);
  await Promise.all(ARQS.map((a, i) => c.put(a, rs[i])));
  await self.skipWaiting();
}
self.addEventListener('install', e => e.waitUntil(instala()));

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
