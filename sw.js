// Rede primeiro; sem internet, usa a última cópia.
const C = 'habitos-28';
const FILES = ['./', 'styles.css', 'manifest.webmanifest', 'icon.svg', 'icon.png', 'js/app.js', 'js/auth.js', 'js/config.js', 'js/friends.js', 'js/ics.js', 'js/social.js', 'js/weight.js', 'js/year.js', 'js/logic.js', 'js/news.js', 'js/notes.js', 'js/photos.js', 'js/push.js', 'js/version.js', 'js/store.js', 'js/story.js', 'js/ui.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('habitos-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
const keep = (req, res) => { const copy = res.clone(); caches.open(C).then(c => c.put(req, copy)); return res; };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => (r.ok ? keep(e.request, r) : r))
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r ?? Response.error())));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request).then(x => keep(e.request, x))));
  }
});
// Lembretes.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* mensagem sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Hábitos', { body: m.body || '', tag: m.tag, icon: 'icon.png', data: typeof m.url === 'string' && m.url.startsWith('#/') ? m.url : '#/hoje' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./' + e.notification.data, self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window' }).then(async l => { const w = l.find(c => c.url.startsWith(self.registration.scope)); if (!w) return clients.openWindow(url); await w.focus(); return w.navigate(url); }));
});
