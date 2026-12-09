/* 小屋存储：本机优先，Supabase 云端同步 */
(function (w) {
  'use strict';
  var API = 'https://dnrqfbiyjowbhladetcz.supabase.co';
  var KEY = 'sb_publishable_ZJwIxVxWJ4c3YLCW4w8jEw_HZcz4YgS';
  var ROOM = 'yycjds';
  var P = 'room_';
  var QK = 'room__q';
  var busy = false;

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
  function readQ() {
    try { return JSON.parse(ls(QK) || '[]') || []; } catch (e) { return []; }
  }

  function xhrSend(method, url, body, cb) {
    var x = new XMLHttpRequest();
    x.open(method, url, true);
    x.setRequestHeader('apikey', KEY);
    x.setRequestHeader('Authorization', 'Bearer ' + KEY);
    if (body) {
      x.setRequestHeader('Content-Type', 'application/json');
      x.setRequestHeader('Prefer', 'resolution=merge-duplicates');
    }
    x.timeout = 15000;
    x.onload = function () {
      var j = null;
      try { j = JSON.parse(x.responseText); } catch (e) {}
      cb(x.status >= 200 && x.status < 300, j, x.status);
    };
    x.onerror = x.ontimeout = function () { cb(false, null, 0); };
    x.send(body || null);
  }

  function queue(k, v) {
    var q = readQ().filter(function (x) { return x.k !== k; });
    q.push({ k: k, v: v });
    if (q.length > 60) q = q.slice(q.length - 60);
    ls(QK, JSON.stringify(q));
  }

  function flush(cb) {
    if (busy) { if (cb) cb(false); return; }
    var q = readQ();
    if (!q.length) { if (cb) cb(true); return; }
    var rows = [];
    for (var i = 0; i < q.length; i++) {
      var at = 0;
      try { at = (JSON.parse(q[i].v) || {}).at || 0; } catch (e) {}
      rows.push({ room: ROOM, k: q[i].k, v: q[i].v, at: at });
    }
    busy = true;
    xhrSend('POST', API + '/rest/v1/room_kv?on_conflict=room,k', JSON.stringify(rows), function (ok) {
      busy = false;
      if (ok) {
        var sent = {};
        for (var i2 = 0; i2 < q.length; i2++) sent[q[i2].k] = q[i2].v;
        var left = readQ().filter(function (x) { return sent[x.k] !== x.v; });
        ls(QK, JSON.stringify(left));
      }
      if (cb) cb(ok);
    });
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

  function sync(prefix, cb) {
    var url = API + '/rest/v1/room_kv?select=k,v,at&room=eq.' + ROOM +
      '&k=like.' + encodeURIComponent((prefix || '') + '*');
    xhrSend('GET', url, null, function (ok, rows) {
      if (ok && rows && rows.length) {
        for (var i = 0; i < rows.length; i++) {
          var cloud = null;
          try { cloud = JSON.parse(rows[i].v); } catch (e) { continue; }
          if (!cloud || cloud.at === undefined) continue;
          var local = readRaw(rows[i].k);
          if (!local || (local.at || 0) < cloud.at) writeRaw(rows[i].k, cloud);
        }
      }
      flush();
      if (cb) cb(ok);
    });
  }

  function addListen(item, cb) {
    var row = {
      room: ROOM,
      who: String(item.who || '').slice(0, 20),
      song: String(item.song || '').slice(0, 120),
      artist: String(item.artist || '').slice(0, 80),
      url: String(item.url || '').slice(0, 300),
      at: item.at || Date.now()
    };
    if (!row.song) { if (cb) cb(false); return; }
    xhrSend('POST', API + '/rest/v1/room_listen', JSON.stringify([row]), function (ok) {
      if (cb) cb(ok);
    });
  }
  function listListen(limit, cb) {
    var n = Math.max(1, Math.min(200, limit || 50));
    var url = API + '/rest/v1/room_listen?select=id,who,song,artist,url,at&room=eq.' + ROOM +
      '&order=at.desc&limit=' + n;
    xhrSend('GET', url, null, function (ok, rows) { cb(ok, rows || []); });
  }

  setInterval(function () { if (readQ().length) flush(); }, 30000);

  w.RoomStore = {
    get: get, set: set, all: all, push: push, sync: sync, clear: clear,
    flush: flush, addListen: addListen, listListen: listListen,
    config: function (api, key) { if (api) API = api; if (key) KEY = key; },
    hasCloud: function () { return !!API && !!KEY; }
  };
})(window);