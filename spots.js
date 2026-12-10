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
  { a: 'menu',    n: '坐下点菜',   l: 29.3, t: 67.2, w: 12.2, h: 14.3 }
];

/* 主页 onAct 里没有的动作，在这里补上跳转，加新入口只改上面数组和这张表 */
(function () {
  'use strict';
  var EXTRA = { menu: 'menu/' };
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document) {
      var act = el.getAttribute ? el.getAttribute('data-act') : null;
      if (act && EXTRA[act]) { window.location.href = EXTRA[act]; return; }
      el = el.parentNode;
    }
  }, true);
})();
