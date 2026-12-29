// 在網頁最後執行。內容對應 ios/RubikApp/CubeWebView.swift 的 bridge，改一邊時兩邊一起看。
(() => {
  const start = window.APP_START;
  const send = m => webkit.messageHandlers.app.postMessage(m);
  const watch = (id, f) => {
    const e = document.getElementById(id);
    if (e) new MutationObserver(() => f(e)).observe(e, {childList: true, characterData: true, subtree: true});
  };
  // 三個版本的說明文字開頭不同：初學者版、中學生版、小學生版
  const starts = ['這裡不能直接開鏡頭', '鏡頭沒有開放', '可能沒有按「允許」'];
  const denied = e => {
    if (!starts.some(t => e.textContent.startsWith(t))) return;
    const b = document.createElement('button');
    b.textContent = '打開「設定」';
    b.style.cssText = 'display:block;width:100%;margin-top:8px' + (e.closest('#nocam') ? ';text-decoration:underline' : '');
    b.onclick = () => send('settings');
    e.replaceChildren('還沒有允許使用鏡頭。請到「設定」打開這個 App 的相機權限，或先用' + (e.id === 'why' ? '別的方法。' : '「拍照或選照片」。'), b);
  };
  watch('camMsg', denied);
  watch('chkS', denied);
  watch('why', denied);
  const row = start !== '/easy/index.html' && location.pathname.startsWith('/easy/') && document.querySelector('#home .mid');
  if (row) {
    const b = document.createElement('button');
    b.className = 'small';
    b.textContent = '換別的版本';
    b.onclick = () => { location.href = '../index.html'; };
    row.append(b);
  }
  // 「突破 40 秒」是獨立的 App，不需要通往中學生版的連結
  if (start === '/pro/index.html') document.getElementById('back')?.remove();
  // GoCube：任何畫面一轉就在上方顯示，連線狀況下面再列出收到幾則訊號，沒反應時才看得出卡在哪裡
  const page = window.goCube, status = document.getElementById('goS') || document.getElementById('scT');
  if (page && status) {
    const pill = document.createElement('div'), info = document.createElement('p');
    pill.style.cssText = 'position:fixed;z-index:99;top:6px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:#111;color:#fff;font-size:15px;white-space:nowrap;pointer-events:none';
    pill.hidden = info.hidden = true;
    info.id = 'goInfo';
    info.style.cssText = 'font-size:13px;margin:4px 0 8px';
    document.body.append(pill);
    status.after(info);
    let name = '', n, timer;
    const reset = () => { n = {turn: 0, state: 0, other: 0, odd: 0}; };
    const draw = () => {
      info.hidden = false;
      info.textContent = `${name || 'GoCube'}：收到轉動 ${n.turn} 次、方塊樣子 ${n.state} 次、其他 ${n.other} 則、片段 ${n.odd} 包`;
    };
    const show = t => {
      pill.textContent = t;
      pill.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { pill.hidden = true; }, 1500);
    };
    const count = b => {
      if (b[0] !== 0x2A) { n.odd++; return; }
      for (let i = 0; b[i] === 0x2A && b[i + 1] >= 4; i += b[i + 1] + 2) {
        const type = b[i + 2];
        if (type === 2) n.state++;
        else if (type !== 1) n.other++;
        else for (let k = i + 3; k < i + b[i + 1] - 1; k += 2) {
          n.turn++;
          show('GoCube：' + ('藍綠白黃紅橘'[b[k] >> 1] || '？') + '色' + (b[k] & 1 ? '逆時針' : '順時針'));
        }
      }
    };
    reset();
    window.goCube = (type, value) => {
      if (type === 'name') { name = value; return; }
      if (type === 'connected') reset();
      if (type === 'data') count(value);
      // 拿法訊號（種類 3）每秒十幾則，不必每則都更新文字
      if (type === 'connected' || type === 'data' && value[2] !== 3) draw();
      page(type, value);
    };
  }
})();

// 手機的返回鍵：先回到這一頁的首頁。有處理就傳回 true；已經在首頁就由 App 決定離開或回完整版首頁
window.appBack = () => {
  const goHome = document.getElementById('goHome'), first = document.querySelector('nav button');
  if (goHome) {
    if (goHome.hidden) return false;
    goHome.click();
  } else if (location.pathname.startsWith('/easy/')) {
    if (!document.getElementById('home').hidden) return false;
    // 網頁沒有對外開放回首頁的方法；重新載入會關掉鏡頭、回到首頁，轉到第幾步也有存
    location.reload();
  } else {
    // 突破 40 秒的練習畫面也算在「今天」這一格裡，所以要看首頁是不是真的顯示著
    const inside = location.pathname.startsWith('/pro/') && document.getElementById('home').hidden;
    if (!first || first.hasAttribute('aria-current') && !inside) return false;
    first.click();
  }
  return true;
};
