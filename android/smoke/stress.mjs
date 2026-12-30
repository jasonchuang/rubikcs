// 在模擬器上實際操作三個 App：安裝測試版，透過 WebView 的除錯介面按按鈕、讀畫面。
// 用法：先 ./gradlew assembleDebug 並開好模擬器，再執行 node smoke/smoke.mjs（Node 22 以上）
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';

const adb = (...a) => execFileSync('adb', a, {maxBuffer: 1 << 26});
const sh = c => adb('shell', c).toString().trim();
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const ID = 'io.github.jasonchuang.rubikcs';
mkdirSync('shots', {recursive: true});
// 慢的模擬器有時會跳出「Pixel Launcher isn't responding」，蓋住 App、吃掉返回鍵，和我們的 App 無關
sh('settings put global hide_error_dialogs 1');

let app, failed = 0;
const check = (ok, name) => { console.log(`${ok ? '通過' : '失敗'}：${name}`); if (!ok) { failed++; shot('fail-' + failed); } };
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
const back = async () => { sh('input keyevent 4'); await wait(1500); };
const top = () => sh('dumpsys activity activities').split('\n').find(l => /topResumedActivity|mResumedActivity/.test(l)) ?? '';
const camera = () => until(() => app.js(`document.getElementById('vid').videoWidth > 0 && !document.getElementById('vid').paused`), 40000);
const noErrors = name => check(!app.errors.length, `${name}沒有程式錯誤 ${app.errors.join('\n')}`);


const id = ID + '.easy';
await start('easy', id, ['CAMERA']);
let bad = 0;
for (let i = 1; i <= 12; i++) {
  if (i > 1) await open(id);
  await app.tap('開始拍');
  await camera();
  if (i < 3) await wait(3000);
  sh('logcat -c');
  await back();
  await until(async () => await app.has('開始拍') && await app.js(`!!window.appBack`));
  await back();
  const t = Date.now(), ok = await until(() => !top().includes(id + '/'), 15000);
  console.log(`第 ${i} 次：${ok ? '離開' : '沒有離開'} ${Date.now() - t} ms；前景 ${top().trim()}`);
  if (!ok || i === 1) {
    if (!ok) bad++;
    console.log(sh('logcat -d').split('\n').filter(l => /RubikBack|ActivityTaskManager|ActivityManager|WindowManager|InputDispatcher|ANR|FATAL|Launcher/.test(l)).slice(-70).map(l => 'LC ' + l.slice(0, 260)).join('\n'));
    console.log(sh('dumpsys activity activities').split('\n').filter(l => /Task\{|ActivityRecord\{|Resumed/.test(l)).slice(0, 30).map(l => 'DA ' + l.slice(0, 200)).join('\n'));
  }
}
app?.close();
console.log(`${bad} / 12 沒有離開`);
process.exit(0);
