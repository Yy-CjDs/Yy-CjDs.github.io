/* 小屋的离线垫子：
   - 页面和图片：本地优先（有就秒开），后台顺手更新
   - 新闻 / 歌单：先取网络（保证每天新榜是新的），断了才回到上次存的
   换版就改 V，旧的缓存会自动清掉。 */
var V = 'hut-v1-20261215';
var CORE = ['./', 'index.html', 'room.jpg', 'spots.js', 'store.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === V ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isFresh(p) {
  return p === '/data/news.json' || p.indexOf('/data/news/') === 0 || p === '/music/lib.js';
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 网易云播放器、天气接口不掺和 */

  if (isFresh(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) {
          var cp = r.clone();
          caches.open(V).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && r.ok && r.type === 'basic') {
          var cp = r.clone();
          caches.open(V).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () {
        return hit || caches.match('./') || caches.match('index.html');
      });
      return hit || net;
    })
  );
});
