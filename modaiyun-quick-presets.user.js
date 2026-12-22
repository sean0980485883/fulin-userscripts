// ==UserScript==
// @name         模袋雲 常用數值快選
// @namespace    fulin.modaiyun.quickpresets
// @version      1.11
// @description  在模袋雲(酷家樂)輸入尺寸時跳出常用數字按鈕,點一下或按 Q W A E S Z X 直接套用。選到門/窗時會自動出現「寬度+離地」快捷面板。
// @updateURL    https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-quick-presets.user.js
// @downloadURL  https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/modaiyun-quick-presets.user.js
// @match        https://www.modaiyun.com/*
// @match        https://www.kujiale.com/*
// @match        https://yun.kujiale.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ------------------------------------------------------------------
  // 1) 右側屬性面板「點進輸入框」時用的常用值(依欄位名稱比對)
  // ------------------------------------------------------------------
  var PRESETS = {
    '厚度': [50, 100],
    '寬度': [700, 930, 1880, 2830],
    '長度': [930, 1880, 2830],
    '離地': [500, 800, 1800],
    '高度': [500, 1100, 2070]
  };

  // ------------------------------------------------------------------
  // 2) 平面圖上直接點尺寸標註(牆長度等)用的常用值
  // ------------------------------------------------------------------
  var RULER_PRESETS = [1510, 2410, 3000, 4000, 5950, 8000];

  // ------------------------------------------------------------------
  // 3) 選到「門/窗」時自動跳出的快捷面板。
  //    按鍵會依序分配:Q W A 給第一組(寬度),S Z X 給第二組(離地)。
  //    names 是欄位名稱(繁/簡都寫),values 是常用值。
  // ------------------------------------------------------------------
  var DW_GROUPS = [
    { label: '寬度', names: ['寬度', '宽度'], values: [700, 930, 1880, 2830], keys: ['e', 'q', 'w', 'a'] },
    { label: '離地', names: ['離地', '离地'], values: [500, 800, 1800], keys: ['s', 'z', 'x'] }
  ];

  var KEY_ORDER = ['q', 'w', 'a', 's', 'z', 'x'];
  // 指定按鍵的欄位(700 用 E 鍵,其餘 Q W A / S Z X 維持原本習慣)
  var KEY_OVERRIDE = { '寬度': ['e', 'q', 'w', 'a'] };
  // 面板固定位置:畫面左下角,自動貼在左側工具欄的右邊。想微調就改 PANEL_BOTTOM(越大越靠上,單位 px)
  var PANEL_BOTTOM = 16;

  // 偵測左側工具欄的右邊緣,讓面板不會壓到它(找不到就用 306)
  function getLeftEdge() {
    var fallback = 306;
    try {
      var n = document.evaluate("//*[text()='放門窗' or text()='放门窗']", document.body, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
      if (!n) return fallback;
      var maxRight = 0;
      var el = n;
      for (var i = 0; el && i < 12; i++) {
        var r = el.getBoundingClientRect();
        if (r.left < 120 && r.width < 450 && r.right > maxRight) maxRight = r.right;
        el = el.parentElement;
      }
      return maxRight > 0 ? Math.round(maxRight) + 12 : fallback;
    } catch (e) { return fallback; }
  }

  var panel = null;
  var panelMode = null; // 'field' | 'dw' | null
  var activeInput = null;
  var keyMap = {};
  var suppressFocus = false;

  // ---------------- 共用工具 ----------------

  function setNativeValue(input, value) {
    var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, String(value));
  }

  function findLabelText(input) {
    var item = input.closest('[class*="propertyItem" i], [class*="PropertyItem-root" i]');
    if (!item) return '';
    var titleEl = item.querySelector('[class*="PropertyItem-title" i]');
    if (titleEl) return (titleEl.textContent || '').trim();
    return (item.textContent || '').trim();
  }

  function matchPresets(label) {
    for (var key in PRESETS) {
      if (Object.prototype.hasOwnProperty.call(PRESETS, key) && label.indexOf(key) !== -1) {
        return { key: key, values: PRESETS[key] };
      }
    }
    return null;
  }

  // 右側屬性面板的輸入框:改值後 blur 生效
  function applyPropertyValue(input, value) {
    setNativeValue(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.blur();
  }

  // 平面圖上的尺寸標註輸入框:要送 Enter 才生效
  function applyRulerValue(input, value) {
    setNativeValue(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    var opt = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    input.dispatchEvent(new KeyboardEvent('keydown', opt));
    input.dispatchEvent(new KeyboardEvent('keyup', opt));
  }

  function removePanel() {
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel = null;
    panelMode = null;
    keyMap = {};
  }

  function makePanelShell() {
    var el = document.createElement('div');
    el.style.position = 'fixed';
    el.style.zIndex = '999999';
    el.style.left = getLeftEdge() + 'px';
    el.style.bottom = PANEL_BOTTOM + 'px';
    el.style.display = 'flex';
    el.style.flexWrap = 'wrap';
    el.style.gap = '6px';
    el.style.maxWidth = '260px';
    el.style.padding = '8px';
    el.style.background = '#1f2430';
    el.style.border = '1px solid #3a4152';
    el.style.borderRadius = '8px';
    el.style.boxShadow = '0 8px 24px rgba(0,0,0,0.35)';
    el.style.fontFamily = '-apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif';
    return el;
  }

  function addLabel(el, text) {
    var label = document.createElement('div');
    label.textContent = text;
    label.style.width = '100%';
    label.style.fontSize = '11px';
    label.style.color = '#9aa1ac';
    label.style.marginBottom = '2px';
    el.appendChild(label);
  }

  // 建一顆按鈕。key 可為空(超過 6 個值就沒有快捷鍵)
  function makeButton(value, key, onPick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = value + ' mm';
    btn.style.border = '1px solid #4a5268';
    btn.style.background = '#2b3242';
    btn.style.color = '#e7e9ec';
    btn.style.fontSize = '13px';
    btn.style.padding = '6px 10px';
    btn.style.borderRadius = '6px';
    btn.style.cursor = 'pointer';

    if (key) {
      var tag = document.createElement('span');
      tag.textContent = key.toUpperCase();
      tag.style.display = 'inline-block';
      tag.style.minWidth = '14px';
      tag.style.marginRight = '6px';
      tag.style.padding = '1px 4px';
      tag.style.background = '#11152299';
      tag.style.border = '1px solid #4a5268';
      tag.style.borderRadius = '3px';
      tag.style.fontSize = '10px';
      tag.style.color = '#9aa1ac';
      btn.insertBefore(tag, btn.firstChild);
    }

    // 用 mousedown + preventDefault,避免輸入框先 blur
    btn.addEventListener('mousedown', function (e) {
      e.preventDefault();
      onPick();
    });
    btn.addEventListener('mouseenter', function () { btn.style.background = '#394259'; });
    btn.addEventListener('mouseleave', function () { btn.style.background = '#2b3242'; });
    return btn;
  }

  // ---------------- 模式 A:點進輸入框時的面板 ----------------

  function showPanel(input, title, values, onPick, keys) {
    removePanel();
    panel = makePanelShell();
    panelMode = 'field';
    addLabel(panel, title);

    values.forEach(function (v, idx) {
      var key = (keys || KEY_ORDER)[idx];
      var pick = function () {
        onPick(input, v);
        removePanel();
      };
      if (key) keyMap[key] = { pick: pick };
      panel.appendChild(makeButton(v, key, pick));
    });

    document.body.appendChild(panel);
  }

  // ---------------- 模式 B:選到門/窗時自動出現的面板 ----------------

  function getDwRoot() {
    return document.querySelector('[class*="EditDwPanel-dwPanel-content" i]');
  }

  function findDwInput(group) {
    var root = getDwRoot();
    if (!root) return null;
    var items = root.querySelectorAll('[class*="PropertyItem-root" i], [class*="propertyItem" i]');
    for (var i = 0; i < items.length; i++) {
      var titleEl = items[i].querySelector('[class*="PropertyItem-title" i]');
      if (!titleEl) continue;
      var text = (titleEl.textContent || '').trim();
      for (var n = 0; n < group.names.length; n++) {
        if (text.indexOf(group.names[n]) !== -1) {
          var input = items[i].querySelector('input.tui-input-number-input');
          if (input) return input;
        }
      }
    }
    return null;
  }

  function applyDwValue(group, value) {
    var input = findDwInput(group);
    if (!input) return;
    suppressFocus = true; // 程式自己 focus 時,不要跳出另一種面板
    try {
      input.focus();
      applyPropertyValue(input, value);
    } finally {
      suppressFocus = false;
    }
  }

  function showDwPanel() {
    removePanel();
    panel = makePanelShell();
    panelMode = 'dw';
    panel.style.flexDirection = 'column';
    panel.style.flexWrap = 'nowrap';
    panel.style.maxWidth = '270px';
    addLabel(panel, '門窗快選(按鍵或點擊)');

    var keyIndex = 0;
    DW_GROUPS.forEach(function (group) {
      var row = document.createElement('div');
      row.style.display = 'flex';
      row.style.flexWrap = 'wrap';
      row.style.alignItems = 'center';
      row.style.gap = '6px';

      var name = document.createElement('div');
      name.textContent = group.label;
      name.style.width = '34px';
      name.style.fontSize = '12px';
      name.style.color = '#c9ced6';
      row.appendChild(name);

      group.values.forEach(function (v, gi) {
        var key = group.keys ? group.keys[gi] : KEY_ORDER[keyIndex++];
        var pick = function () { applyDwValue(group, v); };
        if (key) keyMap[key] = { pick: pick };
        row.appendChild(makeButton(v, key, pick));
      });
      panel.appendChild(row);
    });

    document.body.appendChild(panel);
  }

  // 每 0.4 秒檢查一次:有沒有選到門/窗(只做一次 querySelector,很輕)
  function checkDwSelection() {
    if (panelMode === 'field') return; // 正在編輯某個欄位,不干擾
    var hasDw = !!getDwRoot();
    if (hasDw && panelMode !== 'dw') {
      showDwPanel();
    } else if (!hasDw && panelMode === 'dw') {
      removePanel();
    }
  }
  setInterval(checkDwSelection, 400);

  // ---------------- 事件 ----------------

  function isTypingTarget(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    if (!panel) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = (e.key || '').toLowerCase();
    var entry = keyMap[k];
    if (!entry) return;

    if (panelMode === 'field') {
      if (document.activeElement !== activeInput) return;
    } else if (panelMode === 'dw') {
      if (isTypingTarget(document.activeElement)) return; // 正在輸入文字時不攔截
    } else {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    entry.pick();
  }, true);

  document.addEventListener('focusin', function (e) {
    if (suppressFocus) return;
    var input = e.target;
    if (!input || !input.classList) return;

    // 情況一:右側屬性面板的欄位
    if (input.classList.contains('tui-input-number-input')) {
      var match = matchPresets(findLabelText(input));
      if (!match) {
        if (panelMode === 'field') removePanel();
        return;
      }
      activeInput = input;
      showPanel(input, match.key + ' 常用值', match.values, applyPropertyValue, KEY_OVERRIDE[match.key]);
      return;
    }

    // 情況二:平面圖上直接點尺寸標註
    if (input.classList.contains('tui-input-number-new')) {
      activeInput = input;
      // 選到門/窗,而且這個標註的數字等於「寬度」欄位 -> 用寬度常用值
      var widthInput = findDwInput(DW_GROUPS[0]);
      if (widthInput && widthInput.value !== '' && String(input.value) === String(widthInput.value)) {
        showPanel(input, '寬度常用值', DW_GROUPS[0].values, applyRulerValue, DW_GROUPS[0].keys);
      } else {
        showPanel(input, '長度常用值', RULER_PRESETS, applyRulerValue);
      }
      return;
    }
  }, true);

  document.addEventListener('focusout', function () {
    if (suppressFocus) return;
    // 延遲移除,讓按鈕的 mousedown 有機會先觸發
    setTimeout(function () {
      if (panelMode !== 'field') return;
      if (document.activeElement !== activeInput) {
        if (!panel || !panel.contains(document.activeElement)) {
          removePanel();
        }
      }
    }, 150);
  }, true);

  // 捲動/縮放時收起「輸入框面板」(門窗面板固定不動,不用收)
  function onViewChange() {
    if (panelMode === 'field') removePanel();
  }
  window.addEventListener('scroll', onViewChange, true);
  window.addEventListener('resize', onViewChange, true);
})();
