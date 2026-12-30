// 在模擬器上實際操作三個 App：安裝測試版，透過 WebView 的除錯介面按按鈕、讀畫面。
// 用法：先 ./gradlew assembleDebug 並開好模擬器，再執行 node smoke/smoke.mjs（Node 22 以上）
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';

const adb = (...a) => execFileSync('adb', a, {maxBuffer: 1 << 26});
const sh = c => adb('shell', c).toString().trim();
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const ID = 'io.github.jasonchuang.rubikcs';
mkdirSync('shots', {recursive: true});

let app, failed = 0;
const check = (ok, name) => { console.log(`${ok ? '通過' : '失敗'}：${name}`); if (!ok) { failed++; console.log('   ' + focus()); shot('fail-' + failed); } };
const shot = name => writeFileSync(`shots/${name}.png`, adb('exec-out', 'screencap', '-p'));

async function until(f, ms = 60000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await f(); if (v) return v; } catch (e) { if (Date.now() > end) console.log('  ', e.message); }
    if (Date.now() > end) return null;
    await wait(500);
  }
}

/** 連到 App 裡的網頁 */
async function attach(id) {
  const pid = await until(() => sh(`pidof ${id}`));
  await until(() => sh('cat /proc/net/unix').includes(`webview_devtools_remote_${pid}`));
  adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
  const target = await until(async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find(t => t.type === 'page' && t.url.startsWith('https://appassets')));
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const jobs = new Map(), errors = [];
  let n = 0;
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { jobs.get(m.id)?.(m); jobs.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  };
  const call = (method, params = {}) => new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error(method + ' 逾時')), 30000);
    jobs.set(++n, m => { clearTimeout(timer); m.error ? no(new Error(m.error.message)) : ok(m.result); });
    ws.send(JSON.stringify({id: n, method, params}));
  });
  await call('Runtime.enable');
  const js = async expression => {
    const r = await call('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const seen = `(e => e.getClientRects().length > 0 && !e.closest('[hidden]'))`;
  return {
    js, errors, close: () => ws.close(),
    sees: (t, ms) => until(() => js(`document.body.innerText.includes(${JSON.stringify(t)})`), ms),
    has: t => js(`[...document.querySelectorAll('button,a')].some(b => ${seen}(b) && b.innerText.trim().startsWith(${JSON.stringify(t)}))`),
    async tap(t) {
      const ok = await until(() => js(`(() => { const b = [...document.querySelectorAll('button,a')].find(b => ${seen}(b) && !b.disabled && (b.innerText.trim() || b.ariaLabel || '').startsWith(${JSON.stringify(t)})); b?.click(); return !!b; })()`));
      if (!ok) throw new Error('找不到按鈕：' + t);
      await wait(700);
    },
  };
}
async function start(flavor, id, grants = [], fresh = true) {
  if (fresh) {
    try { adb('uninstall', id); } catch { /* 還沒裝過 */ }
    adb('install', `app/build/outputs/apk/${flavor}/debug/app-${flavor}-debug.apk`);
  }
  for (const p of grants) sh(`pm grant ${id} android.permission.${p}`);
  await open(id);
}
async function open(id) {
  app?.close();
  sh(`am force-stop ${id}`);
  sh(`am start -W -n ${id}/${ID}.MainActivity`);
  app = await attach(id);
  await until(() => app.js('document.readyState === "complete" && !!window.appBack'));
  await wait(1500);
}
const back = async () => { clearLauncher(); sh('input keyevent 4'); await wait(1500); };
const top = () => sh('dumpsys activity activities').split('\n').find(l => /topResumedActivity|mResumedActivity/.test(l)) ?? '';
/** 現在接收按鍵的視窗 */
const focus = () => sh('dumpsys window').split('\n').find(l => l.includes('mCurrentFocus'))?.trim() ?? '';
/** 慢的模擬器有時會跳出「Pixel Launcher isn't responding」，蓋住 App、吃掉返回鍵。只關桌面的，我們的 App 沒回應時仍然算失敗。 */
function clearLauncher() {
  const stuck = focus().match(/Application Not Responding: (\S*launcher)/i);
  if (stuck) { console.log('   關掉模擬器桌面沒有回應的視窗'); sh('am force-stop ' + stuck[1]); }
  return !!stuck;
}
/** 模擬器說開好了，桌面卻可能還沒啟動。沒有桌面時，任何 App 都離不開，所以先等桌面穩定出現。不送按鍵，免得還沒準備好的桌面因此沒有回應。 */
async function desktop() {
  let since = 0;
  const ok = await until(() => {
    if (!clearLauncher() && /launcher/i.test(focus())) { since ||= Date.now(); return Date.now() - since > 8000; }
    since = 0;
    sh('am start -a android.intent.action.MAIN -c android.intent.category.HOME');
    return false;
  }, 180000);
  if (!ok) throw new Error('模擬器的桌面沒有啟動，和 App 無關。' + focus());
}
const camera = () => until(() => app.js(`document.getElementById('vid').videoWidth > 0 && !document.getElementById('vid').paused`), 40000);
const noErrors = name => check(!app.errors.length, `${name}沒有程式錯誤 ${app.errors.join('\n')}`);

const suites = {
  async 懶人版() {
    const id = ID + '.easy';
    await start('easy', id, ['CAMERA']);
    check(await app.has('開始拍') && !await app.has('換別的版本'), '懶人版直接打開方塊小幫手');
    check(await app.js(`document.fonts.load('20px Huninn').then(f => f.length > 0)`), '字型有載入');
    check(await app.js(`fetch('https://example.com').then(() => false, () => true)`), '對外連線被擋掉');
    shot('easy-1');
    await app.tap('開始拍');
    check(await camera(), '鏡頭有畫面');
    await wait(3000);
    shot('easy-2');
    await back();
    check(await until(async () => await app.has('開始拍') && await app.js(`!!window.appBack && !document.getElementById('vid').srcObject`)), '返回鍵回到首頁並關掉鏡頭');
    await back();
    // 模擬器忙的時候，離開 App 可能要好幾秒
    check(await until(() => !top().includes(id + '/'), 15000), '在首頁按返回鍵會離開');
    noErrors('懶人版');
    // 不允許相機
    sh(`pm revoke ${id} android.permission.CAMERA`);
    sh(`pm set-permission-flags ${id} android.permission.CAMERA user-set user-fixed`);
    await open(id);
    await app.tap('開始拍');
    check(await app.sees('打開「設定」', 30000), '沒有相機權限時提供設定按鈕');
    check(await app.has('選照片'), '沒有相機權限時可以選照片');
    shot('easy-3');
  },
  async 突破40秒() {
    await start('pro', ID + '.pro', ['BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT']);
    check(await app.has('今天') && !await app.has('中學生版'), '直接打開突破 40 秒');
    shot('pro-1');
    await app.tap('公式');
    check(await app.sees('哪幾條拖慢你'), '公式資料有載入');
    await app.tap('十字');
    check(await until(() => app.has('看示範')), '十字題目有出來');
    await app.tap('教練');
    check(await app.sees('解一顆給我看'), '教練頁有出來');
    shot('pro-2');
    await back();
    check(await app.js(`!document.getElementById('home').hidden`), '返回鍵回到今天');
    await goCube();
    shot('pro-3');
    await app.tap('公式');
    await until(() => app.js(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Ua 型')); b?.click(); return !!b; })()`));
    await wait(700);
    await app.tap('跟節拍開始');
    await wait(1800);
    check(!await app.js(`document.body.innerText.includes('手機沒有放出節拍聲')`), '節拍聲有啟動');
    noErrors('突破 40 秒');
  },
  async 完整版() {
    await start('full', ID, ['CAMERA', 'BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT']);
    check(await app.has('幫我解開'), '直接打開完整版');
    shot('full-1');
    await app.tap('幫我解開');
    await app.tap('開鏡頭掃描');
    check(await camera(), '鏡頭有畫面');
    await wait(3000);
    shot('full-2');
    await back();
    check(await app.has('幫我解開'), '返回鍵回到首頁');
    await app.tap('幫我解開');
    await app.tap('自己點顏色');
    await app.tap('隨機範例');
    await app.tap('算出解法');
    await app.tap('下一步');
    check(await app.sees('第 1 / '), '算出解法並前進一步');
    await wait(2500);
    shot('full-3');
    await open(ID);
    check(await app.sees('第 1 / '), '重開 App 會接回進度');
    await back();
    await app.tap('公式大全');
    check(await app.sees('一層一層解會用到的公式'), '公式大全有載入');
    await back();
    const said = await app.js(`new Promise(ok => { const u = new SpeechSynthesisUtterance('你好'); u.onend = () => ok('唸完'); speechSynthesis.addEventListener('voiceschanged', () => ok('沒有中文語音')); speechSynthesis.speak(u); setTimeout(() => ok(''), 20000); })`);
    check(said, `語音有回應（${said}）`);
    await app.tap('連接 GoCube');
    await goCube(true);
    noErrors('完整版');
    // 連著方塊時首頁會直接開始教，所以重開再看其他版本
    await open(ID);
    await back();
    if (!await app.has('幫我解開')) await open(ID);
    await app.tap('小學生版');
    check(await until(() => app.has('換別的版本')), '小學生版能打開，也有回去的按鈕');
    await back();
    check(await until(() => app.has('幫我解開')), '返回鍵從小學生版回到首頁');
    await app.tap('中學生版');
    check(await until(() => app.has('掃描我的方塊')), '中學生版能打開');
    shot('full-4');
  },
};
/** 模擬器沒有 GoCube：先真的搜尋，中途送入模擬的方塊訊號，確認網頁那一段接得上；再連一次，等到真的搜尋結束。 */
async function goCube(pressed) {
  if (!pressed) await app.tap('連接 GoCube');
  const status = () => app.js(`(document.getElementById('goS') || document.getElementById('scT')).textContent`);
  console.log('   狀態：', await status());
  const searching = (await status()).includes('正在找');
  check(searching, 'GoCube 開始搜尋');
  if (!searching) return;
  const solved = [0x2A, 64, 2, ...[0, 1, 2, 3, 4, 5].flatMap(c => Array(9).fill(c)), 0, 0, 0, 0, 0, 0, 0, 13, 10];
  await app.js(`goCube('connected'); goCube('data', ${JSON.stringify(solved)})`);
  check(await app.sees('已連線', 5000), '收到方塊訊號後顯示已連線');
  await app.js(`goCube('data', [42, 6, 1, 0, 3, 52, 13, 10])`);
  check(await app.sees('藍色順時針', 5000), '轉動會顯示在畫面上');
  check(await until(async () => (await status()).includes('找不到 GoCube'), 30000), '附近沒有方塊時會說找不到');
}

await desktop();
for (const [name, run] of Object.entries(suites)) {
  console.log(`== ${name}`);
  try { await run(); } catch (e) { check(false, `${name}中斷：${e.stack}`); }
}
app?.close();
console.log(failed ? `${failed} 項失敗` : '全部通過');
process.exit(failed ? 1 : 0);
