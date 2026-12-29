// 在網頁自己的程式之前執行（MainActivity 供應網頁時插入），補上 Android 的 WebView 沒有的功能。
// 介面和 iPhone App 相同，所以 docs 不用分平台。
(() => {
  const port = name => ({postMessage: m => AppBridge.post(name, JSON.stringify(m))});
  const handlers = {app: port('app'), speech: port('speech')};
  // 小學生版的 App 沒有 GoCube
  if (window.APP_START !== '/easy/index.html') handlers.gocube = port('gocube');
  Object.defineProperty(window, 'webkit', {value: {messageHandlers: handlers}});

  // 語音：由 Speaker.java 用手機內建的語音唸
  const send = m => handlers.speech.postMessage(m);
  let now = null, id = 0, none = false;
  const speech = new EventTarget();
  Object.defineProperties(speech, {
    speaking: {get: () => !!now}, pending: {get: () => false}, paused: {get: () => false}
  });
  // 空的清單代表「還不知道」，網頁會只指定 zh-TW；手機沒有中文語音時，給一個別的語言，網頁就會收起語音按鈕
  speech.getVoices = () => none ? [{lang: 'en-US', name: 'none'}] : [];
  speech.speak = u => { now = u; send({say: u.text, rate: u.rate, pitch: u.pitch, id: ++id}); };
  speech.cancel = () => { if (now) { now = null; send({stop: true}); } };
  speech.pause = speech.resume = () => {};
  Object.defineProperty(window, 'speechSynthesis', {value: speech});
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = this.pitch = 1; } };
  window.speechDone = n => {
    if (n !== id || !now) return;
    const u = now;
    now = null;
    u.onend?.(new Event('end'));
  };
  window.speechNone = () => { none = true; now = null; speech.dispatchEvent(new Event('voiceschanged')); };
})();
