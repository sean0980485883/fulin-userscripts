// ==UserScript==
// @name         臉書預存回覆 精簡版面(縮成一行、變窄、清單變高)
// @namespace    fulin.fb.savedreplies
// @version      1.1
// @description  Meta Business Suite 收件匣的「預存回覆」面板:每一項只顯示標題(縮成一行)、面板變窄、清單變高,一次看到更多項;滑鼠停在標題上會顯示完整內容
// @updateURL    https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/fb-saved-replies-compact.user.js
// @downloadURL  https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/fb-saved-replies-compact.user.js
// @match        https://business.facebook.com/latest/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ===== 設定區 =====
  var PANEL_WIDTH = 380;      // 面板寬度(px),原本是 500
  var LIST_VH = 72;           // 清單高度:佔視窗高度的百分比(越大一次看到越多項)
  var LIST_MAX_PX = 680;      // 清單高度上限(px)
  var ROW_HEIGHT = 38;        // 每一項的高度(px),越小一次看到越多項
  var TITLE_FONT = 15;        // 標題字體大小(px)
  var SHOW_BODY = false;      // true=還是顯示內容文字(不縮成一行);false=只顯示標題
  var SHOW_ICON = true;       // true=顯示每一項左邊的圖示/照片(縮小顯示);false=不顯示
  var ICON_SIZE = 34;         // 圖示/照片大小(px)
  // ===================

  var css =
    '[data-fulin-sr-dlg]{width:' + PANEL_WIDTH + 'px!important;height:auto!important;max-height:none!important;}' +
    '[data-fulin-sr-anc]{width:100%!important;max-width:100%!important;height:auto!important;max-height:none!important;box-sizing:border-box!important;}' +
    '[data-fulin-sr-list]{height:min(' + LIST_VH + 'vh,' + LIST_MAX_PX + 'px)!important;max-height:none!important;}' +
    '[data-fulin-sr-item]{width:100%!important;}' +
    '[data-fulin-sr-item] [role=heading]{font-size:' + TITLE_FONT + 'px!important;white-space:nowrap!important;line-height:20px!important;}' +
    (SHOW_ICON ?
      '[data-fulin-sr-icon]{width:' + ICON_SIZE + 'px!important;flex:0 0 ' + ICON_SIZE + 'px!important;min-width:0!important;height:' + ICON_SIZE + 'px!important;overflow:hidden!important;display:flex!important;align-items:center!important;justify-content:center!important;}' +
      '[data-fulin-sr-icon] img{width:100%!important;height:100%!important;object-fit:cover!important;border-radius:4px!important;}'
      : '[data-fulin-sr-icon]{display:none!important;}') +
    (SHOW_BODY ? '' :
      '[data-fulin-sr-body]{display:none!important;}' +
      '[data-fulin-sr-item]{height:' + ROW_HEIGHT + 'px!important;min-height:0!important;overflow:hidden!important;align-items:center!important;}' +
      '[data-fulin-sr-item]>*{height:100%!important;}');

  var st = document.createElement('style');
  st.id = 'fulin-sr-style';
  st.textContent = css;
  document.head.appendChild(st);

  console.log('[預存回覆精簡腳本] 已啟動 v1.1');

  function fix() {
    var heads = Array.from(document.querySelectorAll('[role=dialog] [role=heading]')).filter(function (h) {
      return h.childElementCount === 0 && h.textContent.trim() === '預存回覆';
    });
    heads.forEach(function (h) {
      var dlg = h.closest('[role=dialog]');
      if (!dlg) return;
      dlg.setAttribute('data-fulin-sr-dlg', '1');

      // 清單的捲動區(可捲動、高度夠大的那個)
      var list = Array.from(dlg.querySelectorAll('div')).find(function (d) {
        return getComputedStyle(d).overflowY === 'auto' && d.getBoundingClientRect().height > 100;
      });
      if (list) {
        list.setAttribute('data-fulin-sr-list', '1');
        var p = list.parentElement;
        while (p && p !== dlg) { p.setAttribute('data-fulin-sr-anc', '1'); p = p.parentElement; }
      }

      // 每一項預存回覆
      Array.from(dlg.querySelectorAll('[role=button]')).forEach(function (it) {
        if (it.getAttribute('data-fulin-sr-item')) return;
        var hd = it.querySelector('[role=heading]');
        if (!hd) return;
        var full = (it.innerText || '').trim(); // 要在隱藏內容之前先取得完整文字
        it.setAttribute('data-fulin-sr-item', '1');
        it.title = full; // 滑鼠停著看完整內容
        var row = hd.parentElement && hd.parentElement.parentElement;
        if (!row) return;
        var body = row.nextElementSibling;
        if (body) body.setAttribute('data-fulin-sr-body', '1');
        var col = row.parentElement;
        var wrap = col && col.parentElement;
        var icon = wrap && wrap.previousElementSibling;
        if (icon) icon.setAttribute('data-fulin-sr-icon', '1');
      });
    });
  }

  setInterval(function () { try { fix(); } catch (e) { /* 忽略 */ } }, 400);
})();
