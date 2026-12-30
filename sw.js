/* Uygulamayı internetsiz açar. Önce telefondaki kopyayı gösterir, internet varsa
   arkada yenisini indirir; yeni sürüm bir sonraki açılışta görünür.
   Kayıtlar burada değil, IndexedDB'de durur: bu dosya onlara hiç dokunmaz. */
const KABUK = 'gelir-gider-kabuk-1', YAZI = 'gelir-gider-yazi-1';
const DOSYALAR = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const YAZI_CSS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@700&display=swap';

async function yaziIndir() {
  const c = await caches.open(YAZI), r = await fetch(YAZI_CSS);
  if (!r.ok) return;
  await c.put(YAZI_CSS, r.clone());
  // Türkçe için gereken iki alt küme yeter
  const url = (await r.text()).split('/*').filter(b => /^ latin(-ext)? \*\//.test(b)).flatMap(b => b.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) || []);
  await Promise.all([...new Set(url)].map(u => c.add(u)));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(KABUK);
  await c.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })));
  await yaziIndir().catch(() => {});
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gelir-gider-') && k !== KABUK && k !== YAZI) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  if (u.origin === location.origin) {
    const anahtar = q.mode === 'navigate' ? './' : q;
    const yeni = (async () => {
      const r = await fetch(q.mode === 'navigate' ? './' : q, { cache: 'no-cache' });
      if (r.ok && !r.redirected) await (await caches.open(KABUK)).put(anahtar, r.clone());
      return r;
    })();
    e.waitUntil(yeni.catch(() => {}));
    e.respondWith(caches.match(anahtar).then(r => r || yeni));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(q.url).then(r => r || fetch(q)));
  }
});
