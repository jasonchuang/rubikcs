// 二階版（docs/two）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const C = new Function(fs.readFileSync(path.join(__dirname, '../docs/two/two.js'), 'utf8') + ';return twoCore()')();
const RGB = [[235,235,230],[185,20,35],[0,155,72],[255,213,0],[255,88,0],[0,70,173]];
const rnd = (a, b) => a + Math.random() * (b - a), pick = n => Math.random() * n | 0;
const scramble = (M = C.SCHEMES[0]) => { let s = C.solved; for (let i = 0; i < 30; i++) s = C.turn(s, pick(18)); return s.map(c => M[c]); };
const shoot = (s, cells) => { const ex = rnd(.6, 1.05), warm = rnd(-.15, .15), wb = [1 + warm, 1, 1 - warm];
  return cells.map(i => { const sh = rnd(.88, 1); return RGB[s[i]].map((v, c) => Math.min(255, v * ex * sh * wb[c] + 12 + rnd(-6, 6))); }); };
const rate = (n, M, back = 0, flip = 0, bend = a => a) => { let ok = 0; for (let i = 0; i < n; i++) { const s = scramble(M), g = C.join(bend(C.layout(back, flip).map(c => shoot(s, c)))); ok += g.ok && g.st.join() === s.join(); } return ok; };
const finish = (can, r) => r.moves.reduce(C.turn, C.hold(r.u, r.f).ix.map(i => can[i]));

test('轉動：四次回原狀，反轉互相抵消', () => {
  const s = scramble(); for (let f = 0; f < 6; f++) { assert.deepEqual([0,0,0,0].reduce(a => C.turn(a, f * 3), s), s); assert.deepEqual(C.turn(C.turn(s, f * 3), f * 3 + 2), s); assert.deepEqual(C.turn(C.turn(s, f * 3), f * 3), C.turn(s, f * 3 + 1)); }
  // R U R' U' 做 6 次會復原
  let x = C.solved; for (let i = 0; i < 6; i++) for (const m of [3, 0, 5, 2]) x = C.turn(x, m); assert.deepEqual(x, C.solved);
  // R 順時針：前面右排跑到上面
  const r = C.turn(C.solved, 3); assert.deepEqual([r[1], r[3]], [2, 2]);
});
test('解法一定會完成，最多 11 步，只轉上、右、前', () => {
  let most = 0; for (let i = 0; i < 150; i++) { const s = scramble(), r = C.solve(s); assert.ok(r.moves.every(m => m < 9)); assert.ok(C.done(finish(s, r))); most = Math.max(most, r.moves.length); }
  assert.ok(most <= 11, `${most} 步`); assert.equal(C.solve(C.solved).moves.length, 0);
});
test('解法真的是最短：轉 n 步打亂，解法不會超過 n 步', () => { for (let n = 1; n < 8; n++) for (let i = 0; i < 10; i++) { let s = C.solved; for (let k = 0; k < n; k++) s = C.turn(s, pick(18)); assert.ok(C.solve(s).moves.length <= n); } });
test('不同光線下拍六面都認得出來', () => { const ok = rate(200); assert.ok(ok >= 194, `200 次只對了 ${ok} 次`); });
test('紅橘位置相反的配色也認得出來', () => { const ok = rate(100, C.SCHEMES[1]); assert.ok(ok >= 94, `100 次只對了 ${ok} 次`); });
test('往反方向轉、翻反了也認得出來', () => { for (const [b, f] of [[1, 0], [0, 1], [1, 1]]) { const ok = rate(60, undefined, b, f); assert.ok(ok >= 56, `${b}${f}：60 次只對了 ${ok} 次`); } });
test('自己點顏色：30 種配色都能解', () => {
  assert.equal(C.SCHEMES.length, 30);
  for (const M of C.SCHEMES) for (let i = 0; i < 4; i++) { const s = scramble(M), g = C.check(C.layout(0, 0).map(c => c.map(j => s[j]))); assert.ok(g.ok); assert.ok(C.done(finish(g.can, C.solve(g.can)))); assert.ok(C.done(finish(g.st, C.solve(g.can)))); }
});
test('點錯一格時不會當成對的', () => {
  let asked = 0; for (let i = 0; i < 100; i++) { const s = scramble(), f = C.layout(0, 0).map(c => c.map(j => s[j])), k = pick(6), j = pick(4), old = f[k][j]; f[k][j] = (old + 1 + pick(5)) % 6; const g = C.check(f); assert.ok(!g.ok); asked += g.q.includes(k * 4 + j); }
  assert.ok(asked >= 70, `只指出 ${asked} 次`);
});
test('白牆、白紙和文字不算方塊，整面同色的方塊算', () => {
  const draw = f => { const d = new Uint8ClampedArray(360000); for (let y = 0; y < 300; y++) for (let x = 0; x < 300; x++) f(x, y).forEach((v, c) => d[(y * 300 + x) * 4 + c] = v + rnd(-5, 5)); return C.seams(d); };
  const cube = (cell, line, half) => (x, y) => { const X = x + (y - 150) * .05, Y = y - (x - 150) * .05; return Math.abs(X - 150) < half || Math.abs(Y - 150) < half ? line : cell; };
  assert.ok(draw((x, y) => [200 - x / 5, 198 - x / 5, 190 - y / 6]) <= 10); assert.ok(draw((x, y) => x > 20 && x < 280 && y > 20 && y < 280 ? [240,240,240] : [110,110,108]) <= 10);
  assert.ok(draw((x, y) => y > 190 && y < 280 && y % 14 < 7 && x % 9 < 5 ? [255,255,255] : [127,127,127]) <= 10);
  assert.ok(draw(cube([230,230,222], [20,20,25], 6)) > 10); assert.ok(draw(cube([220,220,214], [170,170,165], 3)) > 10); assert.ok(draw(cube([15,73,171], [10,52,128], 3)) > 10);
});
