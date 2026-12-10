// Network-first service worker so the app shell still opens offline.
const C="qk-v2";
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(["./","index.html","app.js","manifest.json","icon.svg"]))));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||!e.request.url.startsWith(self.location.origin))return;
  e.respondWith(fetch(e.request).then(r=>{const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));return r}).catch(()=>caches.match(e.request)));
});
// Push messages are data-only (title/body), so the worker shows the notification itself.
self.addEventListener("push",e=>{
  const p=e.data?e.data.json():{},n=p.data||p.notification||{};
  e.waitUntil(self.registration.showNotification(n.title||"Catatan Kita",{body:n.body||""}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:"window"}).then(l=>l.length?l[0].focus():clients.openWindow("./")));
});
