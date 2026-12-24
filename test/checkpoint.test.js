// 拿法選項和檢查點的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
const a = html.indexOf('function cubeCore');
const C = eval('(' + html.slice(a, html.indexOf('</script>', a)) + ')')();
const scramble = () => { let s = C.solved; for (let i = 0; i < 30; i++) s = C.turn(s, Math.random() * 18 | 0); return s; };
const run = (s, steps) => steps.reduce((q, x) => x.m < 0 ? q : C.turn(q, x.m), s);
const front = base => base % 3 === 2 ? 0 : 2;

test('六種顏色當底都能解開', () => {
  for (let base = 0; base < 6; base++) for (let i = 0; i < 100; i++) {
    const s = scramble();
    assert.equal(run(s, C.learn(s, base, front(base))).join(), C.solved.join());
  }
});
test('檢查時要拍的面，抓得到任何一個常見的轉錯', () => {
  for (let base = 0; base < 6; base++) for (let i = 0; i < 20; i++) {
    const s = scramble(), f = front(base), up = (base + 3) % 6, plan = C.learn(s, base, f);
    for (let g = 0; g < 8; g++) {
      const from = plan.findIndex(x => x.st === g); if (from < 0) continue;
      const to = from + plan.filter(x => x.st === g).length, s0 = run(s, plan.slice(0, from)), end = run(s, plan.slice(0, to));
      const errs = C.slips(s0, plan, from, to, up, f), faces = C.checkFaces(end, errs, C.hold(up, plan[to - 1].h));
      for (const e of errs) assert.ok(faces.some(k => e.slice(k * 9, k * 9 + 9).join() !== end.slice(k * 9, k * 9 + 9).join()));
    }
  }
});
