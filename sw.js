// Офлайн-режим: приложение и фото сохраняются в телефоне после первого открытия.
// При изменениях меняй номер версии, чтобы телефоны подтянули новое.
const V="zal-v11";
const FILES=["./","index.html","data.js","extra.js","app.js","gamify.js","features.js","auth.js","config.js","privacy.html","manifest.json","icon.svg","icon-512.png","img/abduct-0.jpg","img/abduct-1.jpg","img/arnold-0.jpg","img/arnold-1.jpg","img/bbcurl-0.jpg","img/bbcurl-1.jpg","img/bbrow-0.jpg","img/bbrow-1.jpg","img/bbsquat-0.jpg","img/bbsquat-1.jpg","img/bench-0.jpg","img/bench-1.jpg","img/bulgarian-0.jpg","img/bulgarian-1.jpg","img/butterfly-0.jpg","img/butterfly-1.jpg","img/cablecrunch-0.jpg","img/cablecrunch-1.jpg","img/calf-0.jpg","img/calf-1.jpg","img/chestpress-0.jpg","img/chestpress-1.jpg","img/chinup-0.jpg","img/chinup-1.jpg","img/crunch-0.jpg","img/crunch-1.jpg","img/curl-0.jpg","img/curl-1.jpg","img/dbbench-0.jpg","img/dbbench-1.jpg","img/deadlift-0.jpg","img/deadlift-1.jpg","img/dips-0.jpg","img/dips-1.jpg","img/facepull-0.jpg","img/facepull-1.jpg","img/fly-0.jpg","img/fly-1.jpg","img/glute-0.jpg","img/glute-1.jpg","img/hack-0.jpg","img/hack-1.jpg","img/hammer-0.jpg","img/hammer-1.jpg","img/hipthrust-0.jpg","img/hipthrust-1.jpg","img/hyper-0.jpg","img/hyper-1.jpg","img/incline-0.jpg","img/incline-1.jpg","img/inclinebb-0.jpg","img/inclinebb-1.jpg","img/kneeraise-0.jpg","img/kneeraise-1.jpg","img/latraise-0.jpg","img/latraise-1.jpg","img/legcurl-0.jpg","img/legcurl-1.jpg","img/legext-0.jpg","img/legext-1.jpg","img/legpress-0.jpg","img/legpress-1.jpg","img/lunge-0.jpg","img/lunge-1.jpg","img/ohext-0.jpg","img/ohext-1.jpg","img/ohp-0.jpg","img/ohp-1.jpg","img/plank-0.jpg","img/plank-1.jpg","img/preacher-0.jpg","img/preacher-1.jpg","img/pulldown-0.jpg","img/pulldown-1.jpg","img/pullup-0.jpg","img/pullup-1.jpg","img/pushdown-0.jpg","img/pushdown-1.jpg","img/pushup-0.jpg","img/pushup-1.jpg","img/rdl-0.jpg","img/rdl-1.jpg","img/reverfly-0.jpg","img/reverfly-1.jpg","img/row-0.jpg","img/row-1.jpg","img/seatcalf-0.jpg","img/seatcalf-1.jpg","img/seatedrow-0.jpg","img/seatedrow-1.jpg","img/shrug-0.jpg","img/shrug-1.jpg","img/sideplank-0.jpg","img/sideplank-1.jpg","img/skull-0.jpg","img/skull-1.jpg","img/smithsquat-0.jpg","img/smithsquat-1.jpg","img/squat-0.jpg","img/squat-1.jpg","img/stepup-0.jpg","img/stepup-1.jpg","img/straightpd-0.jpg","img/straightpd-1.jpg","img/tbar-0.jpg","img/tbar-1.jpg","img/bwsquat-0.jpg","img/bwsquat-1.jpg","img/bwlunge-0.jpg","img/bwlunge-1.jpg","img/splitsq-0.jpg","img/splitsq-1.jpg","img/incpush-0.jpg","img/incpush-1.jpg","img/dpush-0.jpg","img/dpush-1.jpg","img/feetpush-0.jpg","img/feetpush-1.jpg","img/benchdip-0.jpg","img/benchdip-1.jpg","img/invrow-0.jpg","img/invrow-1.jpg","img/bwbridge-0.jpg","img/bwbridge-1.jpg","img/slbridge-0.jpg","img/slbridge-1.jpg","img/kickback-0.jpg","img/kickback-1.jpg","img/superman-0.jpg","img/superman-1.jpg","img/revcrunch-0.jpg","img/revcrunch-1.jpg","img/deadbug-0.jpg","img/deadbug-1.jpg","img/climber-0.jpg","img/climber-1.jpg","img/jumpsq-0.jpg","img/jumpsq-1.jpg","img/scappull-0.jpg","img/scappull-1.jpg","img/barraise-0.jpg","img/barraise-1.jpg","img/dbcalf-0.jpg","img/dbcalf-1.jpg","img/floorpress-0.jpg","img/floorpress-1.jpg","img/sldl-0.jpg","img/sldl-1.jpg","img/dbext-0.jpg","img/dbext-1.jpg","img/rearraise-0.jpg","img/rearraise-1.jpg","img/plie-0.jpg","img/plie-1.jpg","img/seatext-0.jpg","img/seatext-1.jpg"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const u=new URL(e.request.url);
  // Запросы к серверу (аккаунт, синхронизация) никогда не берём из памяти
  if(u.origin!==location.origin&&!/jsdelivr|fonts\.(googleapis|gstatic)/.test(u.host))return;
  // Сначала сеть (чтобы видеть обновления), без сети — из памяти телефона.
  // Свои файлы всегда сверяем с сервером: иначе браузер может смешать старые и новые скрипты после обновления
  const own=u.origin===location.origin;
  e.respondWith(fetch(own?e.request.url:e.request,own?{cache:"no-cache"}:undefined).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)));
});

// Уведомления с сервера: показываем и по нажатию открываем приложение
self.addEventListener("push",e=>{
  let d={}; try{d=e.data.json()}catch{d={body:e.data?e.data.text():""}}
  e.waitUntil(self.registration.showNotification(d.title||"Зал для новичка",{body:d.body||"",tag:d.tag||"zal",icon:"icon-512.png",badge:"icon-512.png",renotify:true}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(ws=>{for(const w of ws) if("focus" in w) return w.focus(); return clients.openWindow("./")}));
});
