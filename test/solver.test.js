// 執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
const from = html.indexOf('function cubeCore');
const C = eval('(' + html.slice(from, html.indexOf('</script>', from)) + ')')();
const SOLVED = C.solved.join();
const scramble = n => { let s = C.solved; for (let i = 0; i < n; i++) s = C.turn(s, Math.random() * 18 | 0); return s; };
const swap = (...p) => { const s = C.solved.slice(), v = p.map(i => s[i]); p.forEach((i, k) => s[i] = v[(k + 1) % p.length]); return s; };

test('初學者解法能解開隨機打亂的方塊', () => {
  for (let i = 0; i < 1000; i++) {
    const s = scramble(1 + i % 40);
    const end = C.learn(s).reduce((q, x) => x.m < 0 ? q : C.turn(q, x.m), s);
    assert.equal(end.join(), SOLVED);
  }
});
test('最短解法能解開，而且不超過 24 步', () => {
  for (let i = 0; i < 40; i++) {
    const s = scramble(40), { moves } = C.solve(s, 300);
    assert.equal(moves.reduce(C.turn, s).join(), SOLVED);
    assert.ok(moves.length <= 24);
  }
});
test('轉一下就能解的，只給一步', () => {
  for (let m = 0; m < 18; m++) assert.equal(C.solve(C.turn(C.solved, m)).moves.length, 1);
});
test('不可能的顏色會被擋下', () => {
  assert.equal(C.parse(swap(8, 9, 20)).err, 'twist');
  assert.equal(C.parse(swap(7, 19)).err, 'flip');
  assert.equal(C.parse(swap(19, 10)).err, 'parity');
  assert.equal(C.parse(swap(8, 9)).err, 'none');
});
