// ==UserScript==
// @name         模袋雲 2D房間地板上色
// @namespace    fulin.modaiyun
// @version      1.9
// @description  依「房間類型」在 2D 平面圖上顯示地板:客廳/臥室=木地板、廁所=白色磁磚、廚房=淺灰磁磚(僅畫面顯示,不改設計檔)
// @updateURL    https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-room-floor-colors.user.js
// @downloadURL  https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-room-floor-colors.user.js
// @match        https://www.modaiyun.com/*
// @match        https://www.kujiale.com/*
// @match        https://yun.kujiale.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ===== 設定區:想換樣式改這裡 =====
  // kind: wood=木地板(橫條) / tile=磁磚(方格) / fill=純色
  // 顏色參考酷家樂 5.0:客廳=灰米色石材磚、臥室=中色橡木地板、廁所=白色大理石磚
  var STYLES = {
    living:  { kind: 'tile', base: '#d9d1c5', line: 'rgba(150,140,125,0.45)', size: 800 },
    bedroom: { kind: 'wood', base: '#c8a97f', line: 'rgba(95,70,45,0.35)', plank: 150, length: 1500 },
    toilet:  { kind: 'tile', base: '#f8f8f8', line: 'rgba(175,175,182,0.55)', size: 600 },
    kitchen: { kind: 'tile', base: '#e2ddd3', line: 'rgba(150,142,130,0.50)', size: 400 }
  };
  // 房間名稱(系統內部存簡體)與內部代碼 → 樣式
  var BY_NAME = {
    '客厅': 'living', '客餐厅': 'living',
    '卧室': 'bedroom',
    '卫生间': 'toilet', '厕所': 'toilet', '主卫': 'toilet', '次卫': 'toilet',
    '厨房': 'kitchen'
  };
  var BY_TYPE = { 7: 'kitchen', 8: 'toilet' };
  var ALPHA = 0.5; // 地板顏色濃度:1=完全照設定的顏色,0.5=淡一半,越小越淡

  // 門的凸顯(門框位置 + 開門的扇形範圍);不想要就改成 false
  var HIGHLIGHT_DOORS = true;
  var DIAG = false; // 診斷模式:在每扇門旁標上編號,並在左上角列出每扇門的資料(找出開門方向讀錯的原因)。修好後改成 false
  var DOOR_BAR = 'rgba(255,90,40,0.95)';   // 門的位置(牆上的色塊)
  var DOOR_FILL = 'rgba(255,140,60,0.28)'; // 開門的扇形範圍
  var DOOR_LINE = 'rgba(230,70,30,0.95)';  // 扇形外框
  // =================================

  var overlay = null, lastSig = '';

  function getData() {
    var e = document.querySelector('[class*="ZoneTexts-zone-text"]');
    if (!e) return null;
    var key = Object.keys(e).filter(function (k) { return k.indexOf('__reactInternalInstance') === 0 || k.indexOf('__reactFiber') === 0; })[0];
    if (!key) return null;
    var f = e[key], g = 0;
    while (f && g < 60 && !(f.memoizedProps && f.memoizedProps.displayItems && f.memoizedProps.scene2)) { f = f.return; g++; }
    if (!f) return null;
    var p = f.memoizedProps;
    var items = Array.isArray(p.displayItems) ? p.displayItems : Array.from(p.displayItems || []);
    return { items: items, ox: p.scene2.x, oy: p.scene2.y, scale: p.scene2dScale, rs: p.rootState };
  }

  // 取得目前樓層所有的門(窗不算)
  function getDoors(data) {
    if (!HIGHLIGHT_DOORS || !data.rs) return [];
    try {
      var els = data.rs.document.viewPlan.elementList.getCurrentLevelElements();
      els = Array.isArray(els) ? els : Array.from(els || []);
      return els.filter(function (it) {
        if (it.elementType !== 'DoorWindow') return false;
        var sym = String((it.symbol && it.symbol.id) || it.symbol || '');
        return sym.indexOf('DOOR') >= 0 && sym.indexOf('OPENING') < 0; // 門洞(DOOR_OPENING)不算門
      });
    } catch (e) { return []; }
  }

  // 門的開法:由「左右手(handFlipped)」和「正反面(facingFlipped)」決定
  //  - 正反面翻轉 = 整個門轉 180 度(鉸鏈換邊、開門側也換)
  //  - 左右手翻轉 = 鏡射(鉸鏈換邊)
  // 所以:鉸鏈所在的一端 = 左右手與正反面「兩者不同」時在 +x 端,相同時在 -x 端;開門側只看正反面
  // (這是用 4 扇實際的門對照出來的規則;之前只看左右手,遇到正反面=false 的門就會畫反)
  function doorGeom(it) {
    var hf = !!it.handFlipped, ff = !!it.facingFlipped;
    var hx = (hf ? 1 : -1) * (ff ? -1 : 1); // +1 = 鉸鏈在門的本地 +x 端,-1 = 在 -x 端
    var sy = ff ? -1 : 1;                   // 門往本地 +y(1)或 -y(-1)那一側開
    var a0 = hx > 0 ? Math.PI : 0;          // 門關起來時,從鉸鏈指向另一端的方向
    var dir = a0 === 0 ? sy : -sy;
    return { hx: hx, a0: a0, a1: a0 + dir * Math.PI / 2, ccw: dir < 0 };
  }

  function drawDoor(ctx, it) {
    var sym = String((it.symbol && it.symbol.id) || it.symbol || '');
    var p = it.location.point, w = it.width, dp = Math.max(it.depth, 100) + 80;
    ctx.save();
    ctx.translate(p._x, p._y);
    ctx.rotate(it.rotation);
    ctx.fillStyle = DOOR_BAR;
    ctx.fillRect(-w / 2, -dp / 2, w, dp);
    if (sym.indexOf('SLIDING') < 0) { // 推拉門沒有扇形
      var g = doorGeom(it);
      ctx.translate(g.hx * w / 2, 0);  // 鉸鏈位置
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w, g.a0, g.a1, g.ccw);
      ctx.closePath();
      ctx.fillStyle = DOOR_FILL;
      ctx.fill();
      ctx.lineWidth = 25;
      ctx.strokeStyle = DOOR_LINE;
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- 診斷:列出每扇門讀到的資料 ----------
  var diagBox = null, diagText = '';
  // 依目前的公式,算出這扇門「鉸鏈在哪一端、門往哪邊開」(用畫面上的上/下/左/右表示),方便跟畫面上實際畫出來的對照
  function dirName(x, y) { return Math.abs(x) > Math.abs(y) ? (x > 0 ? '右' : '左') : (y > 0 ? '上' : '下'); }
  function predict(d) {
    var w = d.width, g = doorGeom(d);
    var c = Math.cos(d.rotation), si = Math.sin(d.rotation);
    function w2(lx, ly) { return [lx * c - ly * si, lx * si + ly * c]; }
    var h = w2(g.hx * w / 2, 0);
    var sw = w2(Math.cos(g.a1), Math.sin(g.a1));
    return '鉸鏈在' + dirName(h[0], h[1]) + '端,門往' + dirName(sw[0], sw[1]) + '開';
  }
  function doorInfo(d, i) {
    // 一、重要欄位直接點名(包含看不到的、藏在原型裡的)
    var names = ['handFlipped', 'xflip', 'xFlip', 'yflip', 'yFlip', 'facingFlipped', 'hand', 'openDirection', 'openingDirection', 'swing', 'hinge', 'mirror', 'flipX', 'flipY', 'isMirrored'];
    var key = [];
    names.forEach(function (k) {
      var v;
      try { v = d[k]; } catch (e) { v = 'ERR'; }
      if (v !== undefined && typeof v !== 'function') key.push(k + '=' + (typeof v === 'object' ? JSON.stringify(v) : v));
    });
    // 二、整條原型鏈上,名字含 flip/hand/mirror/open/swing/hinge/side/dir 的欄位(含 getter)
    var extra = [];
    var seen = {};
    var o = d, guard = 0;
    while (o && o !== Object.prototype && guard++ < 8) {
      Object.getOwnPropertyNames(o).forEach(function (k) {
        if (seen[k] || !/flip|hand|mirror|open|swing|hinge|side|dir/i.test(k)) return;
        seen[k] = 1;
        var v;
        try { v = d[k]; } catch (e) { return; }
        if (typeof v === 'function') return;
        extra.push(k + '=' + (typeof v === 'object' ? JSON.stringify(v) : v));
      });
      o = Object.getPrototypeOf(o);
    }
    var sym = String((d.symbol && d.symbol.id) || d.symbol || '');
    var p = d.location && d.location.point;
    return '#' + (i + 1) + ' 位置(' + (p ? Math.round(p._x) + ',' + Math.round(p._y) : '?') + ') 門型=' + sym +
      ' 旋轉=' + (Math.round(d.rotation * 180 / Math.PI * 10) / 10) + '度\n    程式算出:' + predict(d) + '\n    重點: ' + key.join(' ') +
      '\n    相關欄位: ' + extra.join(' ');
  }
  function showDiag(doors) {
    if (!DIAG) { if (diagBox) diagBox.style.display = 'none'; return; }
    diagText = doors.map(doorInfo).join('\n');
    if (!diagBox) {
      diagBox = document.createElement('div');
      diagBox.style.cssText = 'position:fixed;left:8px;top:60px;z-index:2147483647;width:520px;max-height:60vh;overflow:auto;' +
        'background:#fff;color:#111;border:2px solid #e8590c;border-radius:6px;padding:8px;font:11px/1.4 Menlo,monospace;white-space:pre-wrap;';
      var bar = document.createElement('div');
      bar.style.cssText = 'font:bold 12px sans-serif;margin-bottom:4px;display:flex;gap:8px;align-items:center';
      bar.innerHTML = '<span id="fulin-diag-title">門資料診斷(每扇門的編號會標在平面圖上)</span>';
      var cp = document.createElement('button'); cp.textContent = '複製';
      cp.onclick = function () { navigator.clipboard && navigator.clipboard.writeText(diagText); cp.textContent = '已複製'; };
      var cl = document.createElement('button'); cl.textContent = '關閉';
      cl.onclick = function () { diagBox.style.display = 'none'; DIAG = false; };
      bar.appendChild(cp); bar.appendChild(cl);
      diagBox.appendChild(bar);
      var pre = document.createElement('div'); pre.id = 'fulin-diag-pre';
      diagBox.appendChild(pre);
      document.body.appendChild(diagBox);
    }
    diagBox.style.display = 'block';
    var tt = document.getElementById('fulin-diag-title');
    if (tt) tt.textContent = '門資料診斷 v1.8|畫面上的疊圖層數:' + document.querySelectorAll('canvas#fulin-floor-overlay').length + '(正常是 1)';
    diagBox.lastChild.textContent = diagText;
  }

  function mainCanvas() {
    var cs = Array.from(document.querySelectorAll('canvas'));
    cs.sort(function (a, b) { return b.width * b.height - a.width * a.height; });
    return cs[0] || null;
  }

  function styleOf(room) {
    var nm = String(room.name || '').trim();
    if (BY_NAME[nm]) return STYLES[BY_NAME[nm]];
    if (BY_TYPE[room.roomType]) return STYLES[BY_TYPE[room.roomType]];
    return null;
  }

  function ensureOverlay(cv) {
    if (!overlay) {
      overlay = document.createElement('canvas');
      overlay.id = 'fulin-floor-overlay';
      overlay.style.pointerEvents = 'none';
      overlay.style.position = 'absolute';
      overlay.style.mixBlendMode = 'multiply'; // 正片疊底:家具、線條、文字會保持在地板上層
      if (cv.nextSibling) cv.parentNode.insertBefore(overlay, cv.nextSibling);
      else cv.parentNode.appendChild(overlay);
    } else if (overlay.previousSibling !== cv && overlay.parentNode !== cv.parentNode) {
      cv.parentNode.insertBefore(overlay, cv.nextSibling);
    }
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth, h = cv.clientHeight;
    overlay.style.left = cv.offsetLeft + 'px';
    overlay.style.top = cv.offsetTop + 'px';
    overlay.style.width = w + 'px';
    overlay.style.height = h + 'px';
    if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) {
      overlay.width = Math.round(w * dpr);
      overlay.height = Math.round(h * dpr);
    }
    return dpr;
  }

  function polyPath(ctx, room) {
    var cs = room.geomFace2d && room.geomFace2d._contour && room.geomFace2d._contour._curves;
    if (!cs || !cs.length) return false;
    ctx.beginPath();
    ctx.moveTo(cs[0]._p0.x, cs[0]._p0.y);
    for (var i = 0; i < cs.length; i++) ctx.lineTo(cs[i]._p1.x, cs[i]._p1.y);
    ctx.closePath();
    return true;
  }

  function bbox(room) {
    var cs = room.geomFace2d._contour._curves, x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12;
    cs.forEach(function (c) {
      [c._p0, c._p1].forEach(function (p) {
        if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
        if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
      });
    });
    return [x0, y0, x1, y1];
  }

  function drawRoom(ctx, room, st, scale) {
    if (!polyPath(ctx, room)) return;
    ctx.save();
    ctx.clip();
    var b = bbox(room);
    ctx.fillStyle = st.base;
    ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    ctx.strokeStyle = st.line;
    ctx.lineWidth = 1.2 / scale; // 線寬固定約 1.2 像素
    ctx.beginPath();
    if (st.kind === 'wood') {
      var row = 0;
      for (var y = Math.floor(b[1] / st.plank) * st.plank; y <= b[3]; y += st.plank, row++) {
        ctx.moveTo(b[0], y); ctx.lineTo(b[2], y);
        var off = (row * 0.37 % 1) * st.length;
        for (var x = Math.floor(b[0] / st.length) * st.length + off - st.length; x <= b[2]; x += st.length) {
          ctx.moveTo(x, y); ctx.lineTo(x, y + st.plank);
        }
      }
    } else if (st.kind === 'tile') {
      for (var tx = Math.floor(b[0] / st.size) * st.size; tx <= b[2]; tx += st.size) { ctx.moveTo(tx, b[1]); ctx.lineTo(tx, b[3]); }
      for (var ty = Math.floor(b[1] / st.size) * st.size; ty <= b[3]; ty += st.size) { ctx.moveTo(b[0], ty); ctx.lineTo(b[2], ty); }
    }
    ctx.stroke();
    ctx.restore();
  }

  function tick() {
    var cv = mainCanvas();
    var data = cv && getData();
    if (!data) { if (overlay) overlay.style.display = 'none'; lastSig = ''; return; }

    var doors = getDoors(data);
    var sig = [data.ox.toFixed(2), data.oy.toFixed(2), data.scale, cv.clientWidth, cv.clientHeight,
      data.items.map(function (it) { var r = it.room; var c = r.geomFace2d._contour._curves; return r.id && r.id.value + ':' + r.roomType + ':' + r.name + ':' + c.length + ':' + c[0]._p0.x.toFixed(0); }).join('|'),
      doors.map(function (d) { var p = d.location.point; return [p._x.toFixed(0), p._y.toFixed(0), d.rotation, d.width, d.handFlipped, d.facingFlipped].join(','); }).join('|')].join('#');
    if (sig === lastSig && overlay && overlay.style.display !== 'none') return;
    lastSig = sig;

    var dpr = ensureOverlay(cv);
    overlay.style.display = 'block';
    var ctx = overlay.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    ctx.globalAlpha = ALPHA;
    // 世界座標 → 畫面:x = ox + X*scale ,  y = oy - Y*scale
    ctx.setTransform(dpr * data.scale, 0, 0, -dpr * data.scale, dpr * data.ox, dpr * data.oy);
    data.items.forEach(function (it) {
      var st = styleOf(it.room);
      if (st) drawRoom(ctx, it.room, st, data.scale * dpr);
    });
    ctx.globalAlpha = 1; // 門用完整顏色,才會明顯
    doors.forEach(function (d) { try { drawDoor(ctx, d); } catch (e) { /* 忽略 */ } });
    if (DIAG) {
      doors.forEach(function (d, i) {
        try {
          var p = d.location.point;
          ctx.save();
          ctx.translate(p._x, p._y);
          ctx.scale(1, -1); // 畫面 y 軸是反的,把字翻回來
          ctx.font = 'bold 260px sans-serif';
          ctx.fillStyle = 'rgba(0,0,0,1)';
          ctx.fillText(String(i + 1), 60, 90);
          ctx.restore();
        } catch (e) { /* 忽略 */ }
      });
    }
    try { showDiag(doors); } catch (e) { /* 忽略 */ }
  }

  setInterval(function () { try { tick(); } catch (e) { /* 忽略 */ } }, 250);
})();
