/* 小屋共用存储：本机优先，云端尽力同步
   用法：
     RoomStore.get('k', 默认值)          取值
     RoomStore.set('k', 值)              存值（先写本机，再推云）
     RoomStore.all('前缀')               取一组
     RoomStore.push(k, item, 上限)       往数组里追加一条
     RoomStore.sync(前缀, cb)            启动时从云上拉一次并合并
   配置：把 API / KEY 填上就自动上云，全站只改这一处 */
(function (w) {
  'use strict';
  var API = '';
  var KEY = '';
  var ROOM = 'yycjds';
  var P = 'room_';
  var QK = 'room__q';

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }
  function readRaw(k) {
    var s = ls(P + k);
    if (!s) return null;
    try { return JSON.parse(s); } catch (e) { return null; }
  }
  function writeRaw(k, box) { ls(P + k, JSON.stringify(box)); }

  function queue(k, v) {
    var q = [];
    try { q = JSON.parse(ls(QK) || '[]') || []; } catch (e) { q = []; }
    q = q.filter(function (x) { return x.k !== k; });
    q.push({ k: k, v: v });
    if (q.length > 60) q = q.slice(q.length - 60);
    ls(QK, JSON.stringify(q));
  }
  function flush(cb) {
    if (!API) { if (cb) cb(false); return; }
    var q = [];
    try { q = JSON.parse(ls(QK) || '[]') || []; } catch (e) { q = []; }
    if (!q.length) { if (cb) cb(true); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('POST', API + '/api/kv', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (KEY) xhr.setRequestHeader('x-room-key', KEY);
    xhr.timeout = 12000;
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) { ls(QK, '[]'); if (cb) cb(true); }
      else if (cb) cb(false);
    };
    xhr.onerror = xhr.ontimeout = function () { if (cb) cb(false); };
    xhr.send(JSON.stringify({ room: ROOM, items: q }));
  }

  function get(k, def) {
    var box = readRaw(k);
    if (!box) return def;
    return box.d === undefined ? def : box.d;
  }
  function set(k, v) {
    var box = { at: Date.now(), d: v };
    writeRaw(k, box);
    queue(k, JSON.stringify(box));
    flush();
    return v;
  }
  function all(prefix) {
    var out = {};
    prefix = prefix || '';
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf(P) !== 0 || key.indexOf(P + '__') === 0) continue;
        var short = key.slice(P.length);
        if (short.indexOf(prefix) !== 0) continue;
        var box = readRaw(short);
        if (box && box.d !== undefined) out[short] = box.d;
      }
    } catch (e) {}
    return out;
  }
  function push(k, item, max) {
    var arr = get(k, []);
    if (Object.prototype.toString.call(arr) !== '[object Array]') arr = [];
    arr.push(item);
    if (max && arr.length > max) arr = arr.slice(arr.length - max);
    return set(k, arr);
  }
  function clear(k) {
    try { localStorage.removeItem(P + k); } catch (e) {}
  }

  /* 拉云端一次，按 at 新者胜，合并进本机 */
  function sync(prefix, cb) {
    if (!API) { if (cb) cb(false); return; }
    var url = API + '/api/kv?room=' + ROOM + '&prefix=' + encodeURIComponent(prefix || '');
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    if (KEY) xhr.setRequestHeader('x-room-key', KEY);
    xhr.timeout = 12000;
    xhr.onload = function () {
      if (xhr.status !== 200) { flush(); if (cb) cb(false); return; }
      var items = [];
      try { items = (JSON.parse(xhr.responseText) || {}).items || []; } catch (e) {}
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var cloud = null;
        try { cloud = JSON.parse(it.v); } catch (e) { continue; }
        if (!cloud || cloud.at === undefined) continue;
        var local = readRaw(it.k);
        if (!local || (local.at || 0) < cloud.at) writeRaw(it.k, cloud);
      }
      flush();
      if (cb) cb(true);
    };
    xhr.onerror = xhr.ontimeout = function () { flush(); if (cb) cb(false); };
    xhr.send();
  }

  w.RoomStore = {
    get: get, set: set, all: all, push: push, sync: sync, clear: clear, flush: flush,
    config: function (api, key) { if (api !== undefined) API = api; if (key !== undefined) KEY = key; },
    hasCloud: function () { return !!API; }
  };
})(window);