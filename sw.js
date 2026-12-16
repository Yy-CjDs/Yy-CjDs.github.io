/* 小屋的离线垫子：
   - 页面和图片：本地优先（有就秒开），页面两分钟内不重复回源
   - 图片/音频这类大件：存过就直接用，绝不再偷偷重下一次
   - 新闻 / 歌单：先取网络（保证每天新榜是新的），断了才回到上次存的
   - 导航：本地没存也先赛跑一次网络，4.5 秒还回不来就直接用存下的屋子顶上，绝不停在白屏/报错页
   换版就改 V，旧的缓存会自动清掉。 */
var V = 'hut-v5-20261216-lite2';
var CORE = ['./', 'spots.js', 'store.js']; /* 小文件，必须先进；大图不拦路（'./' 就是 index.html，别存两遍） */
var BIG = /\.(jpg|jpeg|png|webp|gif|ico|mp3|mp4|woff2?)$/i; /* 大件：不重下 */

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
    /* 同一个文件只留一份：room.jpg?r=2 这种带参数的请求，按去掉参数的地址存 */
    var key = req;
    try {
      var u = new URL(req.url);
      if (u.search) key = u.origin + u.pathname;
    } catch (e) {}
    caches.open(V).then(function (c) { c.put(key, cp); });
  }
  return r;
}

/* 导航（回小屋、点开子页）：本地有就秒给；两分钟内刚取过的就不再回源，免得每次进门都重下一遍 */
function nav(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) {
      var d = hit.headers.get('date');
      var age = d ? Date.now() - Date.parse(d) : 1e9;
      if (!(age >= 0 && age < 120000)) {
        fetch(req).then(function (r) { put(req, r); }).catch(function () {});
      }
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
      /* 大件（屋子那张 342KB 的照片、图、音频）：有存过就直接给，不再后台重下 */
      if (hit && BIG.test(url.pathname)) return hit;
      var net = fetch(req).then(function (r) { return put(req, r); }).catch(function () {
        return hit || caches.match('./') || caches.match('index.html');
      });
      return hit || net;
    })
  );
});
