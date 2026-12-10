/* 小屋热点：把房间里的东西列在这里，主页自动生成可点区域。
   每项：a=动作（对应主页 onAct），n=标签，l/t/w/h=相对整张图的百分比 */
window.SPOTS = [
  { a: 'window',  n: '看看窗外',   l: 35.6, t: 8.2,  w: 34.7, h: 21.5 },
  { a: 'mail',    n: '床上的信',   l: 27.8, t: 32.2, w: 46.3, h: 29.4 },
  { a: 'tree',    n: '小圣诞树',   l: 63.5, t: 35.5, w: 10,   h: 12   },
  { a: 'cabinet', n: '床头的柜子', l: 14.5, t: 26,   w: 13,   h: 30   },
  { a: 'photos',  n: '桌上的照片', l: 0,    t: 75,   w: 11,   h: 22   },
  { a: 'news',    n: '桌上的电脑', l: 12,   t: 70.5, w: 17,   h: 16   },
  { a: 'books',   n: '床边的书架', l: 74,   t: 13,   w: 14,   h: 37   },
  { a: 'music',   n: '窝在沙发听歌', l: 63.9, t: 57.5, w: 35.6, h: 30.8 },
  { a: 'days',    n: '一起的日子', l: 41.7, t: 63.1, w: 23,   h: 18.2 },
  { a: 'menu',    n: '坐下点菜',   l: 29.3, t: 67.2, w: 12.2, h: 14.3 },
  { a: 'clock',   n: '跨年',       l: 17.0, t: 34.2, w: 6.0,  h: 5.0  }
];

/* 主页 onAct 里没有的动作，在这里补上跳转，加新入口只改上面数组和这张表 */
(function () {
  'use strict';
  var EXTRA = { menu: 'menu/', clock: 'newyear/' };
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document) {
      var act = el.getAttribute ? el.getAttribute('data-act') : null;
      if (act && EXTRA[act]) { window.location.href = EXTRA[act]; return; }
      el = el.parentNode;
    }
  }, true);
})();

/* 谁回来过：用暗号进门时记一笔（次数＋第一次＋最后一次），
   两个人今天都进过，就在顶上飘一句话 */
(function () {
  'use strict';
  var API = 'https://dnrqfbiyjowbhladetcz.supabase.co';
  var KEY = 'sb_publishable_ZJwIxVxWJ4c3YLCW4w8jEw_HZcz4YgS';
  var ROOM = 'yycjds';
  var LS = 'room_visits';
  var NOTICE = 'room_visit_notice';
  var WAIT = 9;            /* 这句话停留的秒数 */
  var GOLD = 'color:#ffd08a';

  function xhr(method, url, body, cb) {
    try {
      var x = new XMLHttpRequest();
      x.open(method, url, true);
      x.setRequestHeader('apikey', KEY);
      x.setRequestHeader('Authorization', 'Bearer ' + KEY);
      if (body) {
        x.setRequestHeader('Content-Type', 'application/json');
        x.setRequestHeader('Prefer', 'resolution=merge-duplicates');
      }
      x.timeout = 12000;
      x.onload = function () {
        var j = null;
        try { j = JSON.parse(x.responseText); } catch (e) {}
        cb(x.status >= 200 && x.status < 300, j);
      };
      x.onerror = x.ontimeout = function () { cb(false, null); };
      x.send(body || null);
    } catch (e) { cb(false, null); }
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dayOf(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function today() { return dayOf(Date.now()); }
  function whoOf(v) { return v === 'dy' ? 'DY' : (v === 'hy' ? 'HY' : ''); }

  /* 统一成 {d:'YYYY-MM-DD', u:{HY:{n,first,last}, DY:{n,first,last}}}，
     老格式 {HY:时间, DY:时间} 也认 */
  function norm(raw) {
    var out = { d: '', u: {} };
    if (!raw || typeof raw !== 'object') return out;
    if (raw.d && raw.u && typeof raw.u === 'object') {
      out.d = String(raw.d);
      for (var k in raw.u) {
        if (!raw.u.hasOwnProperty(k)) continue;
        var r = raw.u[k] || {};
        if (typeof r.n !== 'number') continue;
        out.u[k] = { n: r.n, first: r.first || 0, last: r.last || 0 };
      }
      return out;
    }
    for (var w in raw) {
      if (!raw.hasOwnProperty(w) || typeof raw[w] !== 'number') continue;
      out.d = dayOf(raw[w]);
      out.u[w] = { n: 1, first: raw[w], last: raw[w] };
    }
    return out;
  }

  function grab() {
    try {
      var s = localStorage.getItem(LS);
      return s ? norm(JSON.parse(s)) : { d: '', u: {} };
    } catch (e) { return { d: '', u: {} }; }
  }
  function keep(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }

  function merge(a, b) {
    a = norm(a); b = norm(b);
    var day = a.d > b.d ? a.d : b.d;
    var out = { d: day, u: {} };
    var srcs = [a, b], i, w, r, cur;
    for (i = 0; i < srcs.length; i++) {
      if (srcs[i].d !== day) continue;
      for (w in srcs[i].u) {
        if (!srcs[i].u.hasOwnProperty(w)) continue;
        r = srcs[i].u[w];
        cur = out.u[w];
        if (!cur) { out.u[w] = { n: r.n, first: r.first, last: r.last }; continue; }
        out.u[w] = {
          n: Math.max(cur.n, r.n),
          first: Math.min(cur.first || r.first, r.first || cur.first),
          last: Math.max(cur.last, r.last)
        };
      }
    }
    return out;
  }

  function pull(cb) {
    var url = API + '/rest/v1/room_kv?select=k,v&room=eq.' + ROOM + '&k=eq.visits';
    xhr('GET', url, null, function (ok, rows) {
      var cloud = null;
      if (ok && rows && rows.length) {
        try {
          var box = JSON.parse(rows[0].v);
          if (box && box.d) cloud = box.d;
        } catch (e) {}
      }
      cb(cloud);
    });
  }

  function push(o) {
    var at = Date.now();
    var body = JSON.stringify([{ room: ROOM, k: 'visits', v: JSON.stringify({ at: at, d: o }), at: at }]);
    xhr('POST', API + '/rest/v1/room_kv?on_conflict=room,k', body, function () {});
  }

  var box = null, hideTimer = null, showTimer = null;
  function el() {
    if (box && box.parentNode) return box;
    box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top,0px));' +
      'z-index:35;transform:translate(-50%,-10px);opacity:0;pointer-events:none;' +
      'padding:11px 18px;border-radius:14px;background:rgba(32,21,13,.9);' +
      'border:1px solid rgba(255,214,150,.3);color:#ffeacb;font-size:12.5px;' +
      'letter-spacing:.08em;line-height:1.65;text-align:center;max-width:86vw;' +
      'box-shadow:0 12px 34px rgba(0,0,0,.45);' +
      'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
      'transition:opacity .6s ease,transform .6s ease;cursor:pointer';
    box.addEventListener('click', hide);
    document.body.appendChild(box);
    return box;
  }

  function show(html) {
    var b = el();
    b.innerHTML = html;
    if (showTimer) clearTimeout(showTimer);
    if (hideTimer) clearTimeout(hideTimer);
    showTimer = setTimeout(function () {
      b.style.opacity = '1';
      b.style.transform = 'translate(-50%,0)';
      b.style.pointerEvents = 'auto';
    }, 60);
    hideTimer = setTimeout(hide, WAIT * 1000);
    try { sessionStorage.setItem(NOTICE, '1'); } catch (e) {}
  }

  function hide() {
    if (!box) return;
    box.style.opacity = '0';
    box.style.transform = 'translate(-50%,-10px)';
    box.style.pointerEvents = 'none';
  }

  function slot(ms) {
    var h = new Date(ms).getHours();
    if (h >= 5 && h < 11) return '早上';
    if (h >= 11 && h < 14) return '中午';
    if (h >= 18 && h < 23) return '晚上';
    if (h >= 14 && h < 18) return '下午';
    return '深夜';
  }

  var waitEl = null;
  /* 小彩蛋：对方今天还没进过门，就在标题下面留一行很淡的字 */
  function paintWait(mine, all) {
    var cap = document.getElementById('cap');
    if (!cap || !mine) return;
    all = norm(all);
    var other = mine === 'DY' ? 'HY' : 'DY';
    var r = all.d === today() ? all.u[other] : null;
    var on = !(r && r.n);
    if (!waitEl) {
      waitEl = document.createElement('div');
      waitEl.style.cssText = 'margin-top:6px;font-size:10px;letter-spacing:.24em;' +
        'color:rgba(198,168,128,.62);text-shadow:0 2px 10px rgba(0,0,0,.5);' +
        'transition:opacity .8s ease';
      cap.appendChild(waitEl);
    }
    waitEl.textContent = on ? ((other === 'DY' ? '她' : '他') + '今天还没回来') : '';
    waitEl.style.opacity = on ? '1' : '0';
  }

  function notice(mine, all) {
    try { if (sessionStorage.getItem(NOTICE) === '1') return; } catch (e) {}
    if (!mine) return;
    all = norm(all);
    if (all.d !== today()) return;              /* 只算今天 */
    if (!all.u[mine]) return;                   /* 自己今天也进过，才算两个暗语都来过 */
    var other = mine === 'DY' ? 'HY' : 'DY';
    var r = all.u[other];
    if (!r || !r.n) return;                     /* 对方今天没来，就不说 */
    var who = other === 'DY' ? '她' : '他';
    var html;
    if (r.n === 1) {
      html = '<span style="' + GOLD + '">' + who + '（' + other + '）</span>今天' +
        '<span style="' + GOLD + '">' + slot(r.last) + '</span>回来过';
    } else {
      html = '<span style="' + GOLD + '">' + who + '（' + other + '）</span>今天回来过' +
        '<span style="' + GOLD + '"> ' + r.n + ' </span>次' +
        '<br><span style="font-size:11.5px;color:#c9ab84">最后一次是' + slot(r.last) + '</span>';
    }
    show(html);
  }

  function record(who) {
    try { localStorage.setItem('room_who', who); } catch (e) {}
    pull(function (cloud) {
      var all = merge(grab(), cloud);
      if (all.d !== today()) all = { d: today(), u: {} };   /* 换天了就重新算 */
      var r = all.u[who] || { n: 0, first: 0, last: 0 };
      var now = Date.now();
      r.n = (r.n || 0) + 1;
      if (!r.first) r.first = now;
      r.last = now;
      all.u[who] = r;
      keep(all);
      push(all);
      paintWait(who, all);
      notice(who, all);
    });
  }

  /* 暗号进门的那一下：在主页表单处理之前先把输入读出来 */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.id !== 'gateForm') return;
    var input = document.getElementById('gateInput');
    var who = whoOf(((input && input.value) || '').replace(/\s/g, '').toLowerCase());
    if (!who) return;
    setTimeout(function () { record(who); }, 420);
  }, true);

  /* 刷新或在同一标签页里回来：本标签页已经进过门，就顺手补一句 */
  function boot() {
    var passed = false;
    try { passed = sessionStorage.getItem('room_pass') === '1'; } catch (e) {}
    if (!passed) return;
    var mine = '';
    try { mine = localStorage.getItem('room_who') || ''; } catch (e) {}
    if (mine !== 'HY' && mine !== 'DY') return;
    pull(function (cloud) {
      var all = merge(grab(), cloud);
      keep(all);
      paintWait(mine, all);
      notice(mine, all);
    });
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(boot, 900);
  else window.addEventListener('load', function () { setTimeout(boot, 900); });

  window.__visitTest = function (mine, all) { notice(mine, all); };
})();
