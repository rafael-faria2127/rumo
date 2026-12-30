const C = 'rumo-v12';
const F = ['./', 'index.html', 'app.css', 'core.js', 'dados.js', 'vivo.js', 'app.js', 'saldo.js', 'saldo-worker.js', 'idade.js', 'nuvem.js', 'montserrat.woff2', 'manifest.webmanifest', 'icon-192-v2.png', 'icon-512-v2.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rumo-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
/* rede primeiro (atualiza sozinho); sem internet, usa a cópia */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const lib = u.host === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/');
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !lib)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
