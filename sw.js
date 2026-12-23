// Neko Heist service worker: lets the game be installed to the home screen and still open offline.
// Network-first with a time limit: when online the newest version is used, but if the connection is too slow to answer
// within a couple of seconds, the saved copy opens instead and the new version keeps downloading in the background
// for next time. (A weak signal used to leave the app on a black screen until the request finally gave up.)
const CACHE = 'neko-heist-v6';
const CORE = ['./', './index.html', './game.html', './firebase-config.js', './pwa.js', './manifest.json', './icon-192.png', './icon-512.png'];
const WAIT_MS = 2500;   // how long to wait for the network before falling back to the saved copy
let slowUntil = 0;     // after one request times out, the connection is treated as slow for a while: saved copies are used straight away
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// an older version's cache is still a good fallback while this version's copies are filled in
async function findCached(req) {
  const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
  if (hit) return hit;
  return req.mode === 'navigate' ? caches.match('./index.html') : null;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;   // Firebase etc. go straight to the network
  // cache:'no-cache' always asks the server whether the file changed (a quick 304 when it hasn't), so a new version shows up on the next load
  // instead of after GitHub Pages' 10-minute browser cache runs out
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.waitUntil(net.then(() => {}, () => {}));   // let a slow download finish and refresh the saved copy even after the saved copy was used
  e.respondWith(findCached(req).then(cached => {
    if (!cached) return net.catch(() => Response.error());   // nothing saved yet: all we can do is wait for the network
    // the app shell itself opens from the saved copy at once (no black screen while the network is asked); it's refreshed in the
    // background for next time, and the game page inside it still checks the network first, so new versions arrive straight away
    if (req.mode === 'navigate' && req.destination === 'document') return cached;
    if (Date.now() < slowUntil) return cached;   // the game loads several files in a row; don't make each one wait out the timer
    let timer;
    const fromNet = net.then(res => (res && res.ok ? res : cached), () => cached).finally(() => clearTimeout(timer));
    const timeout = new Promise(r => { timer = setTimeout(() => { slowUntil = Date.now() + 30000; r(cached); }, WAIT_MS); });
    return Promise.race([fromNet, timeout]);
  }));
});

// Notifications from the server ("[Name] broke in to your manor", "[Name] sent you a friend request"). Only shown while the game isn't open
// in front of you: when it is, the game shows the news itself. Tapping one brings the game up.
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) {}
  const n = p.notification || {}, d = p.data || {};
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs.some(c => c.visibilityState === 'visible')) return;
    return self.registration.showNotification(n.title || d.title || 'Neko Heist', {
      body: n.body || d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'neko-heist', data: { url: './' }
    });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
