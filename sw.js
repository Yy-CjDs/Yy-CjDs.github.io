/* 小屋的离线垫子：
   - 页面和图片：本地优先（有就秒开），后台顺手更新
   - 新闻 / 歌单：先取网络（保证每天新榜是新的），断了才回到上次存的
   - 导航：本地没存也先赛跑一次网络，4.5 秒还回不来就直接用存下的屋子顶上，绝不停在白屏/报错页
   换版就改 V，旧的缓存会自动清掉。 */
var V = 'hut-v3-20261216-pollen';
var CORE = ['./', 'index.html', 'spots.js', 'store.js']; /* 小文件，必须先进；大图不拦路 */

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

/* 页面闲着时喊一声 warm，把大图和各个子页存下来；已经存过的不重复下 */
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type !== 'warm' || !d.urls) return;
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(d.urls.map(function (u) {
        return c.match(u).then(function (hit) {
          return hit || c.add(u).then(function () {}).catch(function () {});
        });
      }));
    })
  );
});

function isFresh(p) {
  return p === '/data/news.json' || p.indexOf('/data/news/') === 0 || p === '/music/lib.js';
}

function put(req, r) {
  if (r && r.ok && r.type === 'basic') {
    var cp = r.clone();
    caches.open(V).then(function (c) { c.put(req, cp); });
  }
  return r;
}

/* 导航（回小屋、点开子页）：本地有就秒给，顺手更新；本地没有就网络+计时赛跑 */
function nav(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) {
      fetch(req).then(function (r) { put(req, r); }).catch(function () {});
      return hit;
    }
    return Promise.race([
      fetch(req).then(function (r) { return put(req, r); }).catch(function () { return null; }),
      new Promise(function (res) { setTimeout(function () { res(null); }, 4500); })
    ]).then(function (r) {
      return r || caches.match('./') || caches.match('index.html');
    });
  });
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

  if (req.mode === 'navigate') {
    e.respondWith(nav(req));
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (r) { return put(req, r); }).catch(function () {
        return hit || caches.match('./') || caches.match('index.html');
      });
      return hit || net;
    })
  );
});
