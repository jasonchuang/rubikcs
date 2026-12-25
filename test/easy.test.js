// 簡單版（docs/easy）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const html = read('index.html'), core = read('easy/core.js');
const { C, E, K } = new Function(core + read('easy/kid.js') + ';const C=cubeCore(),E=eyeCore(C);return{C,E,K:kidCore(C,E)}')();
const RGB = [[235,235,230],[185,20,35],[0,155,72],[255,213,0],[255,88,0],[0,70,173]];
const rnd = (a, b) => a + Math.random() * (b - a), pick = n => Math.random() * n | 0;
const scramble = () => { let s = C.solved; for (let i = 0; i < 30; i++) s = C.turn(s, pick(18)); return s; };
const holds = [0,1,2,3,4,5].flatMap(u => [0,1,2,3,4,5].filter(f => f % 3 !== u % 3).map(f => [u, f]));
const shoot = (s, cells) => { const ex = rnd(.6, 1.05), warm = rnd(-.15, .15), wb = [1 + warm, 1, 1 - warm];
  return cells.map(i => { const sh = rnd(.88, 1); return RGB[s[i]].map((v, c) => Math.min(255, v * ex * sh * wb[c] + 12 + rnd(-6, 6))); }); };
const rate = (n, back, flip) => { let ok = 0; for (let i = 0; i < n; i++) { const s = scramble(), g = K.join(K.layout(...holds[pick(24)], back, flip).map(c => shoot(s, c))); ok += g.ok && g.st.join() === s.join(); } return ok; };

test('core.js 和網頁版的演算法相同', () => {
  for (const n of ['cubeCore', 'eyeCore']) { const a = html.indexOf('function ' + n); assert.ok(core.includes(html.slice(a, html.indexOf('</script>', a)).trimEnd()), n); }
});
test('從任何一面、任何拿法開始拍都能拼出方塊', () => { const ok = rate(200, 0, 0); assert.ok(ok >= 192, `200 次只對了 ${ok} 次`); });
test('往反方向轉、翻反了也能拼出來', () => { for (const [b, f] of [[1, 0], [0, 1], [1, 1]]) { const ok = rate(60, b, f); assert.ok(ok >= 55, `${b}${f}：60 次只對了 ${ok} 次`); } });
test('同一面歪著拿還是認得，不同面不會混在一起', () => {
  for (let i = 0; i < 100; i++) { const s = scramble(), f = pick(6), a = shoot(s, C.hold(...holds.find(h => h[1] === f)).ix.slice(18, 27)), b = shoot(s, C.hold(...holds.filter(h => h[1] === f)[2]).ix.slice(18, 27));
    const jit = q => q.map(c => c.map(v => v + rnd(-5, 5))); assert.ok(K.same(a, jit(a))); assert.ok(K.same(b, jit(b))); }
  const s = scramble(); assert.ok(!K.same(shoot(s, [0,1,2,3,4,5,6,7,8]), shoot(s, [27,28,29,30,31,32,33,34,35])));
});
test('照著換過拿法的步驟轉，每一面都會完成', () => {
  C.init(); for (let i = 0; i < 20; i++) { const s = scramble(), m = C.solve(s, 50).moves, k = K.comfy(m); let r = K.seen(s, k.u, k.f); r = k.moves.reduce(C.turn, r);
    for (let f = 0; f < 6; f++) assert.ok(r.slice(f * 9, f * 9 + 9).every(c => c === r[f * 9])); }
});
test('白牆、一張紙和文字不算方塊，整面同色的方塊算', () => {
  const draw = f => { const d = new Uint8ClampedArray(360000); for (let y = 0; y < 300; y++) for (let x = 0; x < 300; x++) f(x, y).forEach((v, c) => d[(y * 300 + x) * 4 + c] = v + rnd(-5, 5)); return K.seams(d); };
  const cube = (cell, line, half) => (x, y) => { const X = x + (y - 150) * .06, Y = y - (x - 150) * .06; return [100, 200].some(q => Math.abs(X - q) < half || Math.abs(Y - q) < half) ? line : cell; };
  assert.ok(draw((x, y) => [200 - x / 5, 198 - x / 5, 190 - y / 6]) <= 8, '有光影的白牆');
  assert.ok(draw((x, y) => x > 20 && x < 280 && y > 20 && y < 280 ? [240, 240, 240] : [110, 110, 108]) <= 8, '一張白紙');
  assert.ok(draw((x, y) => y > 190 && y < 280 && y % 14 < 7 && x % 9 < 5 ? [255, 255, 255] : [127, 127, 127]) <= 8, '灰底文字');
  assert.ok(draw(cube([230, 230, 222], [20, 20, 25], 6)) > 8, '貼紙方塊的白色面');
  assert.ok(draw(cube([220, 220, 214], [170, 170, 165], 3)) > 8, '沒有貼紙的白色面');
  assert.ok(draw(cube([15, 73, 171], [10, 52, 128], 3)) > 8, '沒有貼紙的藍色面');
});
