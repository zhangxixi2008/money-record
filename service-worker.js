// Service Worker - Money Record PWA 离线缓存
const CACHE_NAME = 'money-record-v5';  // v5: 多项 bug 修复
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/icon-512.jpg',
  './assets/icons/icon.svg',
  './css/style.css',
  './js/app.js',
  './js/db.js',
  './js/home.js',
  './js/stats.js',
  './js/stats-list.js',
  './js/stats-charts.js',
  './js/stats-calendar.js',
  './js/reimbursement.js',
  './js/settings.js',
  './js/charts.js'
];

// 安装:预缓存核心资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // 部分资源可能尚未创建,忽略失败项
      return Promise.allSettled(
        ASSETS.map((url) => cache.add(url))
      );
    })
  );
  self.skipWaiting();
});

// 激活:清理旧缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

// 抓取:缓存优先,回退网络(用于离线运行)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        // 仅缓存同源GET响应
        if (resp.ok && new URL(event.request.url).origin === location.origin) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return resp;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
