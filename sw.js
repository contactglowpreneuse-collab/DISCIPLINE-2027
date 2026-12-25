/* DISCIPLINE 2027 — hors ligne et rappels en arrière-plan */
const CACHE = 'd27-v15';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './supabase.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'd27-agenda').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return res; })));
  }
});
const pad = n => String(n).padStart(2, '0');
async function checkAgenda() {
  const c = await caches.open('d27-agenda');
  const r = await c.match('./agenda.json'); if (!r) return;
  const a = await r.json();
  const now = new Date(), d = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const sr = await c.match('./sent.json'); let sent = sr ? await sr.json() : {d, k: []}; if (sent.d !== d) sent = {d, k: []};
  const todays = (a.items || []).filter(x => x.d === d);
  const due = todays.filter(x => x.h && x.h <= hm && !sent.k.includes(x.k));
  for (const x of due.slice(0, 3)) { await self.registration.showNotification('⏰ ' + x.t, {body: 'Prévu à ' + x.h.replace(':', ' h '), icon: 'icon-192.png', tag: x.k}); sent.k.push(x.k); }
  if (!sent.k.includes('jourJ') && hm >= (a.morning || '08:00') && todays.length) {
    await self.registration.showNotification('Aujourd\'hui : ' + todays.length + ' chose' + (todays.length > 1 ? 's' : '') + ' à faire', {body: todays.slice(0, 5).map(x => (x.h ? x.h + ' ' : '• ') + x.t).join('\n'), icon: 'icon-192.png', tag: 'jourJ'});
    sent.k.push('jourJ');
  }
  await c.put('./sent.json', new Response(JSON.stringify(sent)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'd27-agenda') e.waitUntil(checkAgenda()); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({type: 'window'}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./index.html#accueil'))); });
