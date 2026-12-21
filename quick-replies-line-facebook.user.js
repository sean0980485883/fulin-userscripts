// ==UserScript==
// @name         常用語快速回覆(LINE+臉書共用,可自己新增)
// @namespace    fulin.quickreply
// @version      2.2
// @description  LINE 官方帳號與臉書收件匣共用的常用語按鈕;點一句就自動填入並送出;可在頁面上直接新增/刪除/排序話術(LINE 與臉書共用同一份)
// @updateURL    https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/quick-replies-line-facebook.user.js
// @downloadURL  https://raw.githubusercontent.com/sean0980485883/fulin-userscripts/main/quick-replies-line-facebook.user.js
// @match        https://chat.line.biz/*
// @match        https://business.facebook.com/latest/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==

(function () {
  'use strict';

  var IS_LINE = location.hostname === 'chat.line.biz';
  var IS_FB = location.hostname === 'business.facebook.com';
  if (!IS_LINE && !IS_FB) return;

  // ===== 設定區(話術本身不用在這裡改,請在頁面上按「編輯」) =====
  var ALWAYS_SHOW = true;     // true=進聊天頁就直接顯示常用語;false=點輸入框才跳出
  var LINE_POPUP_POS = 'top'; // LINE 話術框位置:'top'=聊天畫面右上角;'bottom'=輸入框正上方
  var LINE_TOP_PX = 124;      // LINE 'top' 模式:離視窗上緣多少像素(越大越往下)
  var LINE_RIGHT_GAP = 54;    // LINE 'top' 模式:離聊天區右緣多少像素(越大越往左)
  var FB_POPUP_POS = 'top';   // 臉書話術框位置:'top'=聊天畫面右上角(廣告橫幅下方);'bottom'=輸入框正上方
  var FB_TOP_PX = 300;        // 臉書 'top' 模式:離視窗上緣多少像素(越大越往下)
  var FB_RIGHT_GAP = 8;       // 臉書 'top' 模式:離聊天區右緣多少像素(越大越往左)
  // 第一次使用(還沒編輯過)時的預設話術
  var DEFAULT_PHRASES = [
    { label: '問地區', text: '地區在哪呢?吊車進的去嗎?' },
    { label: '問長寬用途', text: '地長寬有多少?用途在哪 我可以幫你規劃' },
    { label: '有現貨', text: '有現貨可馬上安排!' },
    { label: '很熱銷', text: '這組很熱銷!!' },
    { label: '來展場', text: '可以來展場看看!展場有很多樣品可以看看!' },
    { label: '先量土地', text: '來之前可先把你的土地長寬量好!現場可馬上幫你規劃' },
    { label: '留電話', text: '也可留下你的電話~我與你聯絡' },
    { label: '案例參考', text: '以上是案例可參考~' }
  ];
  // 2026-12 新增:常用的完整說明(多行)。已經編輯過話術的人,第一次更新時會自動把這些補進去(不會覆蓋原有的)
  var SEED_PHRASES = [
    { label: "設計", text: "⟡ 組合屋：外觀、內部格局皆可依您需求客製化，3.5噸貨車現場組裝\n⟡ 展翼屋：4款固定尺寸，內部幾款固定格局可選擇，17噸吊卡車安裝\n⟡ 開放式展翼屋：空屋，單一固定尺寸，17噸吊卡車安裝\n⟡ 折疊屋：空屋，單一固定尺寸，17噸吊卡車安裝" },
    { label: "裁切", text: "可以客製您需求的尺寸\n但骨架都是固定尺寸\n裁修會有耗損\n故會以標準尺寸計價\n但不會另加裁修費" },
    { label: "地址", text: "✨ 富林誠摯邀請您至展場參觀✨\n組合屋、展翼屋、開放式展翼屋、折疊屋\n～  1 ４ 座 展 品，樣 品 齊 全  ～\n\n展場位置：雲林縣二崙鄉楊賢路117-3號\n營業時間：每日08:00～17:00（ 無需預約 ）\n☎️ 05-5984663\n\nGoolge Map :\nhttps://maps.app.goo.gl/gY8F5PEgzGPg524B7\n\n＊請您攜帶安裝地尺寸(面寬、深度）、照片、影片＊\n由專人為您詳細介紹呦！" },
    { label: "要幹嘛", text: "請問想做什麼用途呢？\n👉請您提供安裝地 面寬、深度、照片、影片\n爲您免費規劃、報價\n\n方便留下您的電話\n希望能為您服務～\n\n歡迎您使用線上DM、自助報價系統：\nhttps://sean0980485883.github.io/fulin-website/#steel" },
    { label: "別吵我", text: "沒問題～有任何問題歡迎您詢問\n希望有機會為您服務喔！" },
    { label: "問卷", text: "勞煩您回填問卷內容至 官方Line：@aa168\nhttps://lin.ee/qkUxZmO\n<免費獲得3D立體示意圖乙次>\n由專人為您規劃報價呦！\n\n報價項目：組合屋／折疊屋／展翼屋\n聯絡人姓名：\n聯絡人電話：\n安裝地址：\n土地長寬：米面* 米深\n預計用途：自住／辦公室／倉庫／娛樂室／宿舍\n需求配置：房 廳 廚 衛，一二三樓\n安裝地況：土／水泥地／瀝青地／石礫\n水泥處理：自行處理／富林處理／不用\n水泥鋪設：長 寬 高 ／不用\n主體安裝：室內／室外\n屋頂形式：單斜／雙斜／琉璃鋼瓦／不用\n衛浴安裝：主體內／主體外／不用\n電即熱式熱水器(全鑫牌)：要／不用\n10人份水泥化糞池安裝：自行處理／富林處理／不用\n配電箱、電燈、插座安裝：要／不用\n地板裝潢：SPC地貼／SPC卡扣／原裝地板\n\n如是組合屋，請挑選外觀↓\n如有安裝衛浴，請挑選衛浴形式↓\n如有加裝地貼或卡扣，請挑選色號↓" },
    { label: "建照", text: "因組合屋屬於離地設施\n目前沒有相關法律規範\n在法律上處於灰色地帶\n建照申請不會過\n目前都是直接蓋" },
    { label: "農地", text: "農地可依您土地大小\n看能申請幾坪的資材室\n因資材室不能有居住空間\n例如臥室、隔間之類的\n會先施工資材室申請可用的坪數\n等您驗收過後再二次施工其餘項目\n二次施工不會加價\n如有需要衛浴也需要一併申請才可以蓋歐" },
    { label: "年限", text: "組合屋約可使用20-30年不是問題\n因所有結構都是鋼構\n時間久了還是會有生鏽的問題\n可以約每5年定期做除鏽、防鏽漆的處理\n視安裝地況、天氣而定" },
    { label: "地震颱風", text: "組合屋是最不怕地震的\n颱風約可抗10級陣風\n\n主要需做地面固定\n防止颱風、地震為位移" },
    { label: "外島", text: "您好～感謝您的喜愛\n非常抱歉，目前安裝只有服務台灣本島的部分\n\n台灣本島外地區\n可以運送材料至您指定的港口\n但需自行找工班安裝" },
    { label: "FB電話不通", text: "您好～FB通話不會通\n可以加入官方Line撥通免費通話歐\n\n加入官方LINE領好禮 ID：@aa168\nhttps://lin.ee/qkUxZmO\n<免費獲得3D立體示意圖乙次>\n請提供安裝地長寬\n我會為您設計規劃報價👍\n臉書訊息多 加line回覆速度比較快哦" },
    { label: "電聯沒接", text: "您好～有撥您電話未通\n請問您方便何時通話呢？\n\n或是可以直接回填問卷至官方Line報價" },
    { label: "花東運費?", send: false, text: "您好～總金額會依您全部規劃項目報價\n這位業主安裝地在台東\n運費、安裝費共15,000\n給您參考看看\nhttps://www.facebook.com/share/p/1A1QffuQbP/" },
    { label: "吊車能過?", text: "這座需要17噸吊卡車運送、安裝\n請問您道路方便通行嗎？" },
    { label: "資材室", send: false, text: "請問規劃這2座標準尺寸共12.7坪可以嗎？\n✦ 3m*6m*2.8m 5.5坪 9.8萬\n✦ 4m*6m*2.8m 7.2坪 11.8萬" },
    { label: "場刊", text: "可以請您提供安裝地的資訊給我們評估看看\n照片/影片、面寬、深度\n如果土地方正且非畸零地就不會特別場刊\n如需場刊會先收取5000元的場刊費用\n後續如有下訂會做內扣" },
    { label: "整地報價", text: "整地需依您安裝地況評估後請師父報價\n整地範圍多大\n有什麼東西需要移除\n需要清運或就地掩埋\n是否有大塊石頭、樹木\n安裝地是否有高低高落差需補土\n\n無法線上報價" },
    { label: "一條", text: "我們會免費為您規劃、提供圖面、報價\n我們是一條龍服務\n從整地、清運、水泥、化糞池到外接水、電都有施作\n\n可以先提供安裝地面寬、深度(米數)、照片、影片\n您需求的室內配置\n先讓我們評估看看喔！" },
    { label: "訂金", text: "如果都沒有問題可以幫我付訂金 先幫你準備材料" },
    { label: "關心討論", text: "還有什麼問題都歡迎提問討論哦" },
    { label: "鑽孔", text: "鑽孔可以在施工時請師傅洗 但還是建議請安裝設備師傅洗自己要的大小" }
  ];
  var ALL_DEFAULTS = DEFAULT_PHRASES.concat(SEED_PHRASES);
  // ===================

  var SITE = IS_LINE ? {
    name: 'LINE',
    popupPos: LINE_POPUP_POS,
    topPx: LINE_TOP_PX,
    rightGap: LINE_RIGHT_GAP,
    placeholderRe: /^\s*Command\s*\+\s*Enter.*$/i,
    sendRe: /^(傳送|送出|Send)$/i,
    nearSend: false,      // 傳送按鈕不限制要在輸入框附近
    retryEnter: false,    // 點了傳送字還在時,不再重試(避免重複送出)
    sendKey: { metaKey: true },
    hideWhenNoInput: false
  } : {
    name: '臉書',
    popupPos: FB_POPUP_POS,
    topPx: FB_TOP_PX,
    rightGap: FB_RIGHT_GAP,
    placeholderRe: /^\s*(透過.{0,24}回覆[…\.。]*|回覆[…\.。]*|Reply.{0,30}|Write a reply.*)\s*$/i,
    sendRe: /^(發送|傳送|送出|發送訊息|傳送訊息|Send|Send message|按 Enter 鍵傳送)$/i,
    nearSend: true,
    retryEnter: true,
    sendKey: {},
    hideWhenNoInput: true
  };

  var FONT = '13px/1.4 -apple-system,"PingFang TC","Microsoft JhengHei",sans-serif';
  var INPUT_SEL = 'textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
  var KEY_PHRASES = 'fulin_qr_phrases_v1';
  var KEY_AUTO = 'fulin_qr_autosend_v1';
  var KEY_SEED = 'fulin_qr_seed_v22';

  // ---------- 儲存(Tampermonkey 儲存:LINE 和臉書共用;不能用時退回只存在本網站) ----------
  function sget(k) {
    try { if (typeof GM_getValue === 'function') { var v = GM_getValue(k, null); return v === undefined ? null : v; } } catch (e) { /* 往下 */ }
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function sset(k, v) {
    try { if (typeof GM_setValue === 'function') { GM_setValue(k, v); return 'gm'; } } catch (e) { /* 往下 */ }
    try { localStorage.setItem(k, v); return 'local'; } catch (e) { return null; }
  }
  function loadPhrases() {
    var raw = sget(KEY_PHRASES);
    if (raw) {
      try {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          var ok = arr.filter(function (p) { return p && typeof p.text === 'string' && p.text.trim(); })
            .map(function (p) {
              var o = { label: String(p.label || p.text.slice(0, 5)), text: p.text };
              if (p.send === false) o.send = false;
              return o;
            });
          if (ok.length) return ok;
        }
      } catch (e) { /* 用預設 */ }
    }
    return ALL_DEFAULTS.map(function (p) { var o = { label: p.label, text: p.text }; if (p.send === false) o.send = false; return o; });
  }

  // 第一次更新到 v2.2:把新話術補進「已經編輯過」的名單(只補名稱沒出現過的)
  var seedAdded = 0;
  function seedOnce() {
    if (sget(KEY_SEED) === 'done') return;
    var raw = sget(KEY_PHRASES);
    if (raw) {
      var cur = loadPhrases();
      var have = {};
      cur.forEach(function (p) { have[p.label] = 1; });
      SEED_PHRASES.forEach(function (p) {
        if (!have[p.label]) { var o = { label: p.label, text: p.text }; if (p.send === false) o.send = false; cur.push(o); seedAdded++; }
      });
      if (seedAdded) sset(KEY_PHRASES, JSON.stringify(cur));
    }
    sset(KEY_SEED, 'done');
  }
  seedOnce();

  var phrases = loadPhrases();
  var phrasesRaw = sget(KEY_PHRASES);
  var AUTO_SEND = sget(KEY_AUTO) !== 'false'; // 預設:點一句就直接送出

  var box = null;        // 浮動選單
  var headTitle = null;  // 選單標題
  var wrapEl = null;     // 話術按鈕容器
  var toggleBtn = null;  // 綠色「常用語」按鈕
  var diagBtn = null;    // 診斷按鈕
  var editBtn = null;    // 編輯按鈕
  var target = null;     // 目前的輸入框
  var lastInput = null;  // 使用者最後一次點過的輸入框
  var lastPath = '';     // 最後一次點擊的元素鏈(診斷用)
  var deepCache = null;  // 深層搜尋的結果
  var lastDeepAt = 0;    // 上次深層搜尋時間
  var dismissed = false; // 使用者收合了選單
  var busy = false;      // 防止連點重複送出
  var warnedOld = false; // 是否已提醒關掉舊腳本

  console.log('[常用語腳本] 已啟動 v2.2 (' + SITE.name + ')');

  // 用網頁本身的事件類別建立事件(讓網頁一定認得);失敗就退回一般寫法
  var PW = (function () {
    try { return (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window; } catch (e) { return window; }
  })();
  function mkNew(name, a, b) {
    try { var C = PW[name]; if (C) return new C(a, b); } catch (e) { /* 往下 */ }
    return new window[name](a, b);
  }

  function ui(el) { el.setAttribute('data-fulin-ui', '1'); return el; }
  function inUI(n) { try { return !!(n && n.closest && n.closest('[data-fulin-ui]')); } catch (e) { return false; } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function norm(s) { return (s || '').replace(/\s+/g, ''); }

  function toast(msg, ms) {
    var t = ui(document.createElement('div'));
    t.textContent = msg;
    t.style.cssText = 'position:fixed;z-index:2147483005;left:50%;top:70px;transform:translateX(-50%);' +
      'background:#06c755;color:#fff;border-radius:8px;padding:8px 16px;box-shadow:0 4px 16px rgba(0,0,0,.25);font:' + FONT + ';max-width:80vw;';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 2500);
  }

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 50 && r.height > 15 && r.bottom > 0 && r.top < window.innerHeight;
  }
  function visibleSmall(el) { // 給小圖示按鈕用
    var r = el.getBoundingClientRect();
    return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < window.innerHeight;
  }

  // 找真正可輸入的元素:textarea,或最外層的 contenteditable;包裝層會往內找
  function resolveEditable(el) {
    if (!el || el.nodeType !== 1) return null;
    var tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT') return el;
    if (el.isContentEditable) {
      var root = el;
      while (root.parentElement && root.parentElement.isContentEditable) root = root.parentElement;
      return root;
    }
    var inner = el.querySelector('textarea, [contenteditable]:not([contenteditable="false"])');
    return inner || el;
  }

  function describe(el) {
    if (!el) return '(無)';
    if (el.nodeType !== 1) return '#' + (el.nodeName || '?').toLowerCase();
    var s = el.tagName.toLowerCase();
    var ce = el.getAttribute('contenteditable');
    if (ce !== null) s += '[ce=' + ce + ']';
    if (el.getAttribute('role')) s += '[role=' + el.getAttribute('role') + ']';
    var al = el.getAttribute('aria-label');
    if (al) s += '[aria=' + al.slice(0, 20) + ']';
    var cls = (typeof el.className === 'string' ? el.className : '').slice(0, 30);
    if (cls) s += '.' + cls.trim().replace(/\s+/g, '.');
    return s;
  }

  // 輸入框上的文字線索,用來判斷是不是「回覆」輸入框
  function labelOf(e) {
    var s = ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('aria-placeholder') || '') + ' ' +
      (e.getAttribute('placeholder') || '') + ' ' + (e.getAttribute('data-placeholder') || '');
    var p = e.parentElement;
    for (var k = 0; k < 3 && p; k++, p = p.parentElement) {
      if (p.childElementCount < 6) s += ' ' + (p.textContent || '').slice(0, 80);
    }
    return s;
  }
  function score(e) { return /回覆|reply|訊息|message/i.test(labelOf(e)) ? 10 : 0; }

  // 是不是我們要的聊天輸入框(畫面下半部、看得到、不是搜尋框、不是我們自己的視窗)
  function accept(e) {
    if (!e || !e.isConnected) return false;
    if (inUI(e)) return false;
    if (!visible(e)) return false;
    var ph = (e.getAttribute('placeholder') || '') + (e.getAttribute('aria-label') || '');
    if (/搜尋|search/i.test(ph)) return false;
    return e.getBoundingClientRect().top > window.innerHeight * 0.45;
  }

  function pickBest(list) {
    list.sort(function (a, b) {
      var d = score(b) - score(a);
      return d !== 0 ? d : b.getBoundingClientRect().top - a.getBoundingClientRect().top;
    });
    return resolveEditable(list[0]);
  }

  // 連 shadow DOM、同網域 iframe 裡面都搜得到
  function deepAll(sel) {
    var out = [];
    (function walk(root) {
      try { out.push.apply(out, root.querySelectorAll(sel)); } catch (e) { /* 忽略 */ }
      var all;
      try { all = root.querySelectorAll('*'); } catch (e) { return; }
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.tagName === 'IFRAME') {
          try { var d = el.contentDocument; if (d) walk(d); } catch (e) { /* 跨網域,略過 */ }
        }
      }
    })(document);
    return out;
  }

  function findInput() {
    var list = Array.from(document.querySelectorAll(INPUT_SEL)).filter(accept);
    if (list.length) return pickBest(list);
    if (accept(lastInput)) return lastInput;
    if (accept(deepCache)) return deepCache;
    var now = Date.now();
    if (now - lastDeepAt < 2000) return null;
    lastDeepAt = now;
    deepCache = null;
    var deep = deepAll(INPUT_SEL).filter(accept);
    if (deep.length) { deepCache = pickBest(deep); return deepCache; }
    return null;
  }

  // 從事件路徑(可穿透 shadow DOM)找出被點到的輸入框
  function editableFromPath(path) {
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (!n || n.nodeType !== 1) continue;
      var ed = null;
      if (n.tagName === 'TEXTAREA') ed = n;
      else if (n.tagName === 'INPUT') ed = n;
      else if (n.isContentEditable) ed = resolveEditable(n);
      else if (n.getAttribute('role') === 'textbox') ed = resolveEditable(n);
      if (ed) return accept(ed) ? ed : null;
      if (n.hasAttribute && n.hasAttribute('data-fulin-ui')) return null;
    }
    return null;
  }

  function pathOf(e) {
    try { return e.composedPath ? e.composedPath() : [e.target]; } catch (err) { return [e.target]; }
  }

  function getText(el) {
    var t = (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? el.value : (el.innerText || el.textContent)) || '';
    t = t.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00a0/g, ' ');
    if (SITE.placeholderRe.test(t.trim())) return ''; // 把提示文字當成空的
    return t;
  }

  function copyToClipboard(text, reason) {
    var msg = reason || '';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          toast(msg + '已複製,請在輸入框按 Cmd+V 貼上', 6000);
        }, function () { toast(msg + '無法填入,請手動複製:' + text, 6000); });
        return;
      }
    } catch (e) { /* 往下 */ }
    toast(msg + '無法填入,請手動複製:' + text, 6000);
  }

  function placeCaretEnd(el) {
    try {
      var sel = window.getSelection();
      var range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* 忽略 */ }
  }

  // 把文字填進輸入框;確實填進去了才回傳 true。
  // 臉書的編輯器更新畫面有延遲,每種方法都要等一下再檢查,沒確認前絕不換下一種(否則會重複填入)
  async function insertText(el0, text) {
    var el = resolveEditable(el0);
    if (!el) return false;
    try { el.focus(); } catch (e) { /* 忽略 */ }
    var before = getText(el);

    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      var start = el.selectionStart == null ? el.value.length : el.selectionStart;
      var end = el.selectionEnd == null ? el.value.length : el.selectionEnd;
      var v = el.value.slice(0, start) + text + el.value.slice(end);
      var setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
      setter.call(el, v);
      try { el.selectionStart = el.selectionEnd = start + text.length; } catch (e) { /* 忽略 */ }
      el.dispatchEvent(mkNew('Event', 'input', { bubbles: true, composed: true }));
      return getText(el) !== before;
    }

    placeCaretEnd(el);
    // 多行文字:先用「模擬貼上」(臉書編輯器會正確分行),不行再用 insertText;單行則相反
    var attempts = [
      async function () { // 方法A:模擬貼上
        try {
          var dt = mkNew('DataTransfer');
          dt.setData('text/plain', text);
          el.dispatchEvent(mkNew('ClipboardEvent', 'paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        } catch (e) { /* 往下 */ }
        await sleep(450);
        return getText(el) !== before;
      },
      async function () { // 方法B:insertText
        var done = false;
        try { done = document.execCommand('insertText', false, text); } catch (e) { done = false; }
        await sleep(300);
        return done || getText(el) !== before;
      }
    ];
    if (text.indexOf('\n') < 0) attempts.reverse();
    for (var ai = 0; ai < attempts.length; ai++) {
      if (await attempts[ai]()) return true;
    }

    try { // 方法C(最後手段):直接改內容再通知頁面
      placeCaretEnd(el);
      var sel = window.getSelection();
      if (sel.rangeCount) {
        var rg = sel.getRangeAt(0);
        rg.deleteContents();
        rg.insertNode(document.createTextNode(text));
        rg.collapse(false);
      } else {
        el.appendChild(document.createTextNode(text));
      }
      el.dispatchEvent(mkNew('InputEvent', 'beforeinput', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
      el.dispatchEvent(mkNew('InputEvent', 'input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
    } catch (e) { /* 忽略 */ }
    await sleep(250);
    return getText(el) !== before;
  }

  // 找「傳送 / 發送」按鈕(臉書的圖示按鈕只有 aria-label)
  function findSendButtons(el) {
    var er = el.getBoundingClientRect();
    var all = Array.from(document.querySelectorAll('button, [role="button"]'));
    if (!all.length) all = deepAll('button, [role="button"]');
    return all.filter(function (b) {
      if (inUI(b)) return false;
      var labs = [b.getAttribute('aria-label') || '', b.getAttribute('title') || '', b.textContent || ''];
      if (!labs.some(function (l) { return SITE.sendRe.test(l.trim()); })) return false;
      if (!visibleSmall(b)) return false;
      if (!SITE.nearSend) return true;
      var br = b.getBoundingClientRect();
      var cy = br.top + br.height / 2;
      return cy > er.top - 250 && cy < er.bottom + 250;
    });
  }

  function clickSend(b) {
    if (IS_LINE) { b.click(); return; }
    var o = { bubbles: true, cancelable: true, composed: true };
    try { b.dispatchEvent(mkNew('MouseEvent', 'mousedown', o)); } catch (e) { /* 忽略 */ }
    try { b.dispatchEvent(mkNew('MouseEvent', 'mouseup', o)); } catch (e) { /* 忽略 */ }
    b.click();
  }

  function sendKeys(el) {
    try { el.focus(); } catch (e) { /* 忽略 */ }
    var opts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true, cancelable: true };
    for (var k in SITE.sendKey) { if (Object.prototype.hasOwnProperty.call(SITE.sendKey, k)) opts[k] = SITE.sendKey[k]; }
    el.dispatchEvent(mkNew('KeyboardEvent', 'keydown', opts));
    el.dispatchEvent(mkNew('KeyboardEvent', 'keypress', opts));
    el.dispatchEvent(mkNew('KeyboardEvent', 'keyup', opts));
  }

  // 點一句話術:填入,確認內容剛好是這一句,才(視設定)自動送出
  async function onPick(text, allowSend) {
    if (busy) return;
    busy = true;
    try {
      var el = (target && target.isConnected) ? target : findInput();
      if (!el) { copyToClipboard(text, '找不到輸入框(請先點開一個對話、點一下輸入框,或按「診斷」),'); return; }
      var hadText = getText(el).trim().length > 0;
      var ok = await insertText(el, text);
      if (!ok) {
        var info = describe(el);
        console.log('[常用語腳本] 填入失敗,輸入框:', info, el);
        copyToClipboard(text, '填入失敗(' + info + '),');
        return;
      }
      await sleep(250); // 等網頁把畫面更新完
      var nn = norm(getText(el));
      var nt = norm(text);
      var count = nt ? nn.split(nt).length - 1 : 0;
      if (count < 1) {
        console.log('[常用語腳本] 填入後文字不見了', describe(el));
        copyToClipboard(text, '文字沒有留在輸入框(' + describe(el) + '),');
        return;
      }
      if (!AUTO_SEND) return;
      if (allowSend === false) { toast('已填入(這句設定為「只填入」,請檢查後自己按送出)', 3500); return; }
      if (hadText) { toast('輸入框原本就有文字,已填入但沒有自動送出,請檢查後自己按送出', 4500); return; }
      if (count > 1 || nn !== nt) {
        toast('輸入框內容和預期不同(可能重複填入),為了安全沒有送出,請檢查後自己處理', 6000);
        return;
      }

      var btns = findSendButtons(el);
      if (btns.length) clickSend(btns[0]); else sendKeys(el);
      await sleep(1000);
      if (el.isConnected && norm(getText(el)).indexOf(nt) >= 0) {
        if (SITE.retryEnter && btns.length) { sendKeys(el); await sleep(1000); }
        if (el.isConnected && norm(getText(el)).indexOf(nt) >= 0) {
          toast('沒有送出成功,字還在輸入框,請自己按「傳送/發送」', 5000);
        }
      }
    } finally {
      setTimeout(function () { busy = false; }, 400);
    }
  }

  // ---------- 診斷 ----------
  function runDiag() {
    var L = [];
    L.push('版本 v2.2(' + SITE.name + ')  視窗 ' + innerWidth + 'x' + innerHeight);
    var q = function (s) { try { return document.querySelectorAll(s).length; } catch (e) { return -1; } };
    var shadows = 0;
    document.querySelectorAll('*').forEach(function (e) { if (e.shadowRoot) shadows++; });
    L.push('textarea=' + q('textarea') + '  contenteditable=' + q('[contenteditable]') + '  role=textbox=' + q('[role="textbox"]') +
      '  iframe=' + q('iframe') + '  shadow=' + shadows);
    L.push('儲存方式: ' + (typeof GM_getValue === 'function' ? 'Tampermonkey(LINE/臉書共用)' : '只存在本網站') +
      '  話術數量=' + phrases.length + '  自動送出=' + AUTO_SEND);
    var cands = deepAll(INPUT_SEL);
    L.push('--- 候選輸入框 ' + cands.length + ' 個 ---');
    cands.slice(0, 10).forEach(function (e) {
      var r = e.getBoundingClientRect();
      L.push(describe(e) + '  上緣=' + Math.round(r.top) + ' 寬=' + Math.round(r.width) + ' 高=' + Math.round(r.height) +
        ' 分數=' + score(e) + (accept(e) ? '  ✔符合' : '  ✘不符'));
    });
    L.push('--- 最後一次點擊的元素鏈(由內到外) ---');
    L.push(lastPath || '(還沒點過輸入框)');
    L.push('作用中元素: ' + describe(document.activeElement));
    var found = findInput();
    L.push('腳本目前找到的輸入框: ' + (found ? describe(found) : '沒找到'));
    if (found) {
      L.push('找到的「傳送/發送」按鈕: ' + findSendButtons(found).length + ' 個');
      var er = found.getBoundingClientRect();
      var near = Array.from(document.querySelectorAll('button, [role="button"]')).filter(function (b) {
        if (inUI(b)) return false;
        var br = b.getBoundingClientRect();
        var cy = br.top + br.height / 2;
        return visibleSmall(b) && cy > er.top - 120 && cy < er.bottom + 120;
      });
      L.push('--- 輸入框附近的按鈕 ' + near.length + ' 個 ---');
      near.slice(0, 14).forEach(function (b) { L.push(describe(b) + '  文字=' + (b.textContent || '').trim().slice(0, 10)); });
    }

    var old = document.getElementById('fulin-qr-diag');
    if (old) old.remove();
    var p = ui(document.createElement('div'));
    p.id = 'fulin-qr-diag';
    p.style.cssText = 'position:fixed;z-index:2147483004;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'background:#fff;border:2px solid #06c755;border-radius:10px;padding:12px 14px;max-width:80vw;max-height:70vh;' +
      'overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.35);font:12px/1.5 ui-monospace,Menlo,monospace;color:#222;white-space:pre-wrap;';
    var x = document.createElement('div');
    x.textContent = '✕ 關閉(請截圖這個視窗給 Claude)';
    x.style.cssText = 'cursor:pointer;color:#058a3c;font:13px sans-serif;margin-bottom:8px;';
    x.addEventListener('click', function () { p.remove(); });
    p.appendChild(x);
    var pre = document.createElement('div');
    pre.textContent = L.join('\n');
    p.appendChild(pre);
    document.body.appendChild(p);
    console.log('[常用語腳本] 診斷\n' + L.join('\n'));
  }

  // ---------- 編輯視窗(新增/刪除/排序話術) ----------
  function closeEditor() {
    var old = document.getElementById('fulin-qr-editor');
    if (old) old.remove();
  }

  function btnStyle(primary) {
    return 'border:1px solid #06c755;border-radius:8px;padding:6px 14px;cursor:pointer;font:' + FONT + ';' +
      (primary ? 'background:#06c755;color:#fff;' : 'background:#fff;color:#058a3c;');
  }

  function openEditor() {
    closeEditor();
    var panel = ui(document.createElement('div'));
    panel.id = 'fulin-qr-editor';
    panel.style.cssText = 'position:fixed;z-index:2147483003;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'width:min(780px,92vw);max-height:86vh;display:flex;flex-direction:column;background:#fff;border:2px solid #06c755;' +
      'border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.4);font:' + FONT + ';color:#222;';
    // 輸入文字時,不讓網站把按鍵當成快捷鍵
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) {
      panel.addEventListener(ev, function (e) { e.stopPropagation(); });
    });

    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #e5e7eb;font-size:15px;font-weight:600;';
    head.textContent = '編輯常用語(LINE 與臉書共用同一份)';
    var xBtn = document.createElement('span');
    xBtn.textContent = '✕';
    xBtn.style.cssText = 'cursor:pointer;padding:0 6px;font-weight:400;';
    xBtn.addEventListener('click', closeEditor);
    head.appendChild(xBtn);

    var body = document.createElement('div');
    body.style.cssText = 'padding:12px 16px;overflow:auto;flex:1;';

    var autoRow = document.createElement('label');
    autoRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:12px;padding:8px 10px;background:#f2fdf6;border-radius:8px;cursor:pointer;';
    var chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = AUTO_SEND;
    var chkTxt = document.createElement('span');
    chkTxt.textContent = '點一下常用語就「自動送出」給客戶(取消勾選:只填進輸入框,由我自己按送出)';
    autoRow.appendChild(chk);
    autoRow.appendChild(chkTxt);

    var tip = document.createElement('div');
    tip.style.cssText = 'color:#667085;font-size:12px;margin-bottom:10px;';
    tip.textContent = '左欄是按鈕上顯示的短名稱(最多 12 字),右欄是點下去要送出的完整內容(可以多行)。勾「只填入」的句子,點下去只會填進輸入框,不會自動送出。↑↓ 調整順序,按「儲存」後生效。';

    var list = document.createElement('div');

    function addRow(label, text, atTop, noSend) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:flex-start;margin-bottom:8px;';
      var mv = document.createElement('div');
      mv.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
      function small(t, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = t;
        b.style.cssText = 'border:1px solid #d0d5dd;background:#fff;border-radius:4px;cursor:pointer;padding:0 6px;line-height:20px;';
        b.addEventListener('click', fn);
        return b;
      }
      mv.appendChild(small('↑', function () { var prev = row.previousElementSibling; if (prev) list.insertBefore(row, prev); }));
      mv.appendChild(small('↓', function () { var next = row.nextElementSibling; if (next) list.insertBefore(next, row); }));
      var lab = document.createElement('input');
      lab.type = 'text';
      lab.maxLength = 12;
      lab.placeholder = '按鈕名稱';
      lab.value = label || '';
      lab.style.cssText = 'width:110px;padding:6px 8px;border:1px solid #d0d5dd;border-radius:6px;font:' + FONT + ';';
      var tx = document.createElement('textarea');
      tx.rows = 2;
      tx.placeholder = '要送出的完整句子';
      tx.value = text || '';
      tx.style.cssText = 'flex:1;padding:6px 8px;border:1px solid #d0d5dd;border-radius:6px;font:' + FONT + ';resize:vertical;';
      var nsLab = document.createElement('label');
      nsLab.title = '勾選:點這句只會填進輸入框,不會自動送出(適合要先改內容的句子)';
      nsLab.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;color:#667085;cursor:pointer;white-space:nowrap;padding-top:4px;';
      var ns = document.createElement('input');
      ns.type = 'checkbox';
      ns.className = 'fulin-nosend';
      ns.checked = !!noSend;
      nsLab.appendChild(ns);
      nsLab.appendChild(document.createTextNode('只填入'));
      var del = document.createElement('button');
      del.type = 'button';
      del.textContent = '刪除';
      del.style.cssText = 'border:1px solid #f04438;color:#f04438;background:#fff;border-radius:6px;cursor:pointer;padding:6px 10px;font:' + FONT + ';';
      del.addEventListener('click', function () { row.remove(); });
      row.appendChild(mv);
      row.appendChild(lab);
      row.appendChild(tx);
      row.appendChild(nsLab);
      row.appendChild(del);
      if (atTop && list.firstChild) list.insertBefore(row, list.firstChild); else list.appendChild(row);
      return row;
    }

    function fillRows(arr) {
      list.textContent = '';
      arr.forEach(function (p) { addRow(p.label, p.text, false, p.send === false); });
    }
    fillRows(phrases);

    var foot = document.createElement('div');
    foot.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;padding:12px 16px;border-top:1px solid #e5e7eb;';
    var left = document.createElement('div');
    left.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
    var right = document.createElement('div');
    right.style.cssText = 'display:flex;gap:8px;';

    function mk(text, primary, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.style.cssText = btnStyle(primary);
      b.addEventListener('click', fn);
      return b;
    }

    left.appendChild(mk('＋新增一句', false, function () {
      var r = addRow('', '');
      r.querySelector('input').focus();
      body.scrollTop = body.scrollHeight;
    }));
    left.appendChild(mk('＋用輸入框目前的字新增', false, function () {
      var el = (target && target.isConnected) ? target : findInput();
      var t = el ? getText(el).trim() : '';
      if (!t) { toast('目前輸入框裡沒有字(請先在聊天輸入框打好一句話)', 3000); return; }
      var r = addRow(t.slice(0, 5), t);
      r.querySelector('input').focus();
      body.scrollTop = body.scrollHeight;
    }));
    left.appendChild(mk('還原預設', false, function () { fillRows(ALL_DEFAULTS); }));
    right.appendChild(mk('取消', false, closeEditor));
    right.appendChild(mk('儲存', true, function () {
      var out = [];
      Array.from(list.children).forEach(function (row) {
        var l = row.querySelector('input').value.trim();
        var t = row.querySelector('textarea').value.trim();
        if (!t) return;
        var item = { label: l || t.slice(0, 5), text: t };
        var nsBox = row.querySelector('.fulin-nosend');
        if (nsBox && nsBox.checked) item.send = false;
        out.push(item);
      });
      if (!out.length) { toast('至少要留一句話術喔', 3000); return; }
      var json = JSON.stringify(out);
      var how = sset(KEY_PHRASES, json);
      sset(KEY_AUTO, chk.checked ? 'true' : 'false');
      AUTO_SEND = chk.checked;
      phrases = out;
      phrasesRaw = json;
      if (box) { renderButtons(); refreshHead(); }
      closeEditor();
      toast(how === 'gm' ? '已儲存!LINE 和臉書都會套用(另一個分頁幾秒內自動更新)'
        : (how === 'local' ? '已儲存,但只存在這個網站(Tampermonkey 儲存功能無法使用)' : '儲存失敗,請再試一次'), 4500);
    }));
    foot.appendChild(left);
    foot.appendChild(right);

    body.appendChild(autoRow);
    body.appendChild(tip);
    body.appendChild(list);
    panel.appendChild(head);
    panel.appendChild(body);
    panel.appendChild(foot);
    document.body.appendChild(panel);
  }

  // ---------- 話術選單 ----------
  function refreshHead() {
    if (headTitle) headTitle.textContent = AUTO_SEND ? '常用語(點一下就會直接送出)' : '常用語(點一下只填入,不會自動送出)';
  }

  function renderButtons() {
    if (!wrapEl) return;
    wrapEl.textContent = '';
    phrases.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.label;
      b.title = p.text;
      b.style.cssText = 'border:1px solid #06c755;background:#f2fdf6;color:#058a3c;border-radius:16px;' +
        'padding:5px 12px;cursor:pointer;font-size:13px;';
      b.addEventListener('click', function () { onPick(p.text, p.send !== false); });
      wrapEl.appendChild(b);
    });
  }

  function build() {
    box = ui(document.createElement('div'));
    box.id = 'fulin-qr-box';
    box.style.cssText = 'position:fixed;z-index:2147483000;background:#fff;border:1px solid #d0d5dd;' +
      'border-radius:10px;box-shadow:0 6px 22px rgba(0,0,0,.18);padding:8px;display:none;font:' + FONT + ';max-width:560px;';
    // 點選單時不要讓輸入框失去焦點
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });

    var head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin:0 2px 6px;color:#667085;font-size:12px;gap:10px;';
    headTitle = document.createElement('span');
    var rightBox = document.createElement('span');
    rightBox.style.cssText = 'white-space:nowrap;';
    var edit = document.createElement('span');
    edit.textContent = '✎ 編輯';
    edit.style.cssText = 'cursor:pointer;color:#058a3c;margin-right:10px;';
    edit.addEventListener('click', openEditor);
    var close = document.createElement('span');
    close.textContent = '✕';
    close.style.cssText = 'cursor:pointer;padding:0 4px;';
    close.addEventListener('click', function () { dismissed = true; hide(); });
    rightBox.appendChild(edit);
    rightBox.appendChild(close);
    head.appendChild(headTitle);
    head.appendChild(rightBox);
    box.appendChild(head);

    wrapEl = document.createElement('div');
    wrapEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;max-height:45vh;overflow-y:auto;';
    box.appendChild(wrapEl);
    document.body.appendChild(box);
    refreshHead();
    renderButtons();
  }

  function smallBtn(id, text, primary) {
    var b = ui(document.createElement('button'));
    b.type = 'button';
    b.id = id;
    b.textContent = text;
    b.style.cssText = 'position:fixed;z-index:2147482999;border-radius:14px;cursor:pointer;font:' + FONT + ';' +
      (primary ? 'border:0;background:#06c755;color:#fff;padding:3px 12px;box-shadow:0 2px 8px rgba(0,0,0,.2);'
        : 'border:1px solid #06c755;background:#fff;color:#058a3c;padding:2px 10px;box-shadow:0 2px 8px rgba(0,0,0,.15);');
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    document.body.appendChild(b);
    return b;
  }

  function buildToggle() {
    toggleBtn = smallBtn('fulin-qr-toggle', '常用語', true);
    toggleBtn.addEventListener('click', function () {
      if (box && box.style.display !== 'none') { dismissed = true; hide(); }
      else { dismissed = false; show(findInput()); }
    });
    editBtn = smallBtn('fulin-qr-edit', '編輯', false);
    editBtn.addEventListener('click', openEditor);
    diagBtn = smallBtn('fulin-qr-diag-btn', '診斷', false);
    diagBtn.addEventListener('click', runDiag);
  }

  // 三顆小按鈕排成一排(右邊對齊 rightX);top 有值就用 top,否則用 bottom
  function placeBtns(rightX, top, bottom) {
    var xs = [toggleBtn, diagBtn, editBtn];
    var offs = [78, 78 + 56, 78 + 112];
    xs.forEach(function (b, i) {
      b.style.left = Math.max(8, rightX - offs[i]) + 'px';
      if (top != null) { b.style.top = Math.max(8, top + (i ? 1 : 0)) + 'px'; b.style.bottom = 'auto'; }
      else { b.style.top = 'auto'; b.style.bottom = (bottom + (i ? 1 : 0)) + 'px'; }
    });
  }

  // el 可以是 null(找不到輸入框時);位置由網站設定決定
  function show(el) {
    if (!box) build();
    target = el;
    box.style.display = 'block';
    if (SITE.popupPos === 'top') {
      var rr = el ? el.getBoundingClientRect() : null;
      var rightEdge = rr ? rr.right - SITE.rightGap : window.innerWidth - 40;
      box.style.left = 'auto';
      box.style.bottom = 'auto';
      box.style.top = SITE.topPx + 'px';
      box.style.right = Math.max(8, window.innerWidth - rightEdge) + 'px';
      box.style.maxWidth = Math.max(260, Math.min(560, rr ? rr.width - SITE.rightGap : 560)) + 'px';
      return;
    }
    box.style.top = 'auto';
    box.style.right = 'auto';
    if (el) {
      var r = el.getBoundingClientRect();
      box.style.left = Math.max(8, r.left) + 'px';
      box.style.bottom = (window.innerHeight - r.top + 8) + 'px';
      box.style.maxWidth = Math.max(260, Math.min(560, r.width)) + 'px';
    } else {
      box.style.left = Math.max(8, window.innerWidth / 2 - 280) + 'px';
      box.style.bottom = '130px';
    }
  }

  function hide() { if (box) box.style.display = 'none'; }

  // ---------- 事件 ----------
  document.addEventListener('click', function (e) {
    var path = pathOf(e);
    if (path.some(inUI)) return;
    lastPath = path.slice(0, 8).map(describe).join('  <  ');
    var inp = editableFromPath(path);
    if (inp) { lastInput = inp; if (!dismissed) show(inp); }
  }, true);

  document.addEventListener('focusin', function (e) {
    var inp = editableFromPath(pathOf(e));
    if (inp) { lastInput = inp; if (!dismissed) show(inp); }
  }, true);

  document.addEventListener('focusout', function () {
    if (ALWAYS_SHOW) return;
    setTimeout(function () {
      if (!editableFromPath([document.activeElement])) { hide(); dismissed = false; }
    }, 150);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (document.getElementById('fulin-qr-editor')) { closeEditor(); return; }
    dismissed = true; hide();
  }, true);

  // 每 0.5 秒:小按鈕貼著輸入框;直接顯示模式下自動顯示/更新選單位置
  setInterval(function () {
    try {
      if (!toggleBtn) buildToggle();
      var el = findInput();
      if (el) {
        var r = el.getBoundingClientRect();
        placeBtns(r.right, r.top - 30, null);
        if (ALWAYS_SHOW && !dismissed) show(el);
        else if (box && box.style.display !== 'none') show(el);
      } else if (SITE.hideWhenNoInput) {
        // 沒開對話時不顯示話術框,小按鈕留在右下角(還是可以按「編輯」)
        if (box && box.style.display !== 'none') hide();
        placeBtns(window.innerWidth - 122, null, 16);
      } else {
        placeBtns(window.innerWidth - 560 + 78, null, 130);
        if (ALWAYS_SHOW && !dismissed) show(null);
      }

      // 提醒:舊版的 LINE / 臉書兩支腳本還在執行,會跟這支重複
      if (!warnedOld && (document.getElementById('fulin-line-quick') || document.getElementById('fulin-fb-quick') ||
        document.getElementById('fulin-line-toggle') || document.getElementById('fulin-fb-toggle'))) {
        warnedOld = true;
        toast('偵測到舊版常用語腳本還在執行,請到 Tampermonkey 把舊的 LINE、臉書兩支關掉,否則會出現兩個選單', 9000);
      }
    } catch (e) { /* 忽略 */ }
  }, 500);

  // 每 3 秒檢查:另一個網站(LINE/臉書)改了話術,這邊自動更新
  setInterval(function () {
    try {
      var raw = sget(KEY_PHRASES);
      if (raw !== phrasesRaw) {
        phrasesRaw = raw;
        phrases = loadPhrases();
        renderButtons();
      }
      var auto = sget(KEY_AUTO) !== 'false';
      if (auto !== AUTO_SEND) { AUTO_SEND = auto; refreshHead(); }
    } catch (e) { /* 忽略 */ }
  }, 3000);

  // 啟動提示:看到這個綠色提示,代表腳本有在這個頁面上跑
  toast('常用語腳本 v2.2 已啟動(' + SITE.name + ')' + (AUTO_SEND ? ' 點一句會直接送出' : ' 只填入不送出') + (seedAdded ? ';已新增 ' + seedAdded + ' 句新話術' : ''), seedAdded ? 6000 : 3500);
})();
