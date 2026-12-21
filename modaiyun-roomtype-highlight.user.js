// ==UserScript==
// @name         模袋雲 房間類型選單上色
// @namespace    fulin.modaiyun
// @version      1.2
// @description  在「房間類型」下拉選單中,把 客廳 / 廁所 / 臥室 / 廚房 用固定顏色標出來,一眼就找到
// @updateURL    https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-roomtype-highlight.user.js
// @downloadURL  https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-roomtype-highlight.user.js
// @match        https://www.modaiyun.com/*
// @match        https://www.kujiale.com/*
// @match        https://yun.kujiale.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // 想改顏色或增減名稱,只要改這裡(簡體、繁體都寫上)
  var COLORS = {
    '客厅': '#2ee6f2', '客廳': '#2ee6f2',     // 青色
    '卫生间': '#ffa51f', '衛生間': '#ffa51f', // 橘色
    '厕所': '#ffa51f', '廁所': '#ffa51f',     // 橘色
    '卧室': '#5bef7c', '臥室': '#5bef7c',     // 綠色
    '厨房': '#ffe14d', '廚房': '#ffe14d'      // 黃色
  };

  function paint() {
    var items = document.querySelectorAll('li.tui-select-dropdown-menu-item');
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      var label = li.querySelector('[class*="tui-select-dropdown-menu-item-la"]') || li;
      var color = COLORS[(label.textContent || '').trim()];
      if (color && li.dataset.fulinPainted !== color) {
        label.style.background = color;
        label.style.color = '#000';
        label.style.borderRadius = '4px';
        label.style.padding = '2px 6px';
        label.style.fontWeight = '600';
        li.dataset.fulinPainted = color;
      }
    }
  }

  var timer = null;
  new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; paint(); }, 30);
  }).observe(document.body, { childList: true, subtree: true });
  paint();
})();
