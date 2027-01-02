// 四階版（docs/four）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const load = (f, n) => new Function(fs.readFileSync(path.join(__dirname, '../docs', f), 'utf8') + `;return ${n}`)();
const C3 = load('easy/core.js', 'cubeCore')(), C = load('four/four.js', 'fourCore')(C3);
const RGB = [[235,235,230],[185,20,35],[0,155,72],[255,213,0],[255,88,0],[0,70,173]];
const rnd = (a, b) => a + Math.random() * (b - a), pick = n => Math.random() * n | 0;
const scramble = (M = C.SCHEMES[0], n = 60, top = 36) => { let s = C.solved; for (let i = 0; i < n; i++) s = C.turn(s, pick(top)); return s.map(c => M[c]); };
const shoot = (s, cells) => { const ex = rnd(.6, 1.05), warm = rnd(-.15, .15), wb = [1 + warm, 1, 1 - warm];
  return cells.map(i => { const sh = rnd(.88, 1); return RGB[s[i]].map((v, c) => Math.min(255, v * ex * sh * wb[c] + 12 + rnd(-6, 6))); }); };
const rate = (n, M, back = 0, flip = 0, bend = a => a) => { let ok = 0; for (let i = 0; i < n; i++) { const s = scramble(M), g = C.join(bend(C.layout(back, flip).map(c => shoot(s, c)))); ok += g.ok && g.st.join() === s.join(); } return ok; };
const finish = (s, r) => r.moves.reduce(C.turn, C.hold(r.u, r.f).ix.map(i => s[i]));
const answer = s => C.run(C.solve(s));

test('轉動：四次回原狀，反轉互相抵消，兩層和一層不同', () => {
  const s = scramble(); for (let f = 0; f < 12; f++) { assert.deepEqual([0,0,0,0].reduce(a => C.turn(a, f * 3), s), s); assert.deepEqual(C.turn(C.turn(s, f * 3), f * 3 + 2), s); assert.deepEqual(C.turn(C.turn(s, f * 3), f * 3), C.turn(s, f * 3 + 1)); }
  // R 順時針：前面最右一排跑到上面；兩層一起就是右邊兩排
  const r = C.turn(C.solved, 3), w = C.turn(C.solved, 21); assert.deepEqual(r.slice(0, 4), [0,0,0,2]); assert.deepEqual(w.slice(0, 4), [0,0,2,2]);
});
test('亂轉的方塊一定解得開，每一段結束時的樣子正確', () => {
  let most = 0;
  for (let i = 0; i < 15; i++) { const s = scramble(), r = answer(s); let x = C.hold(r.u, r.f).ix.map(j => s[j]); most = Math.max(most, r.moves.length);
    r.moves.forEach((m, k) => {
      if (k === r.cut[0]) for (let f = 0; f < 6; f++) assert.equal(new Set([5,6,9,10].map(j => x[f * 16 + j])).size, 1, '中心沒拼好');
      if (k === r.cut[1]) C.W.forEach((w, j) => { const p = C.mate[j]; assert.ok(x[w] === x[C.O[p]] && x[C.O[j]] === x[C.W[p]], '邊沒配好'); });
      x = C.turn(x, m); });
    assert.ok(C.done(x)); assert.ok(r.moves.every(m => m < 27)); }
  assert.ok(most <= 75, `${most} 步`);
});
test('只差幾步的、只有外層亂的、已經完成的也解得開', () => {
  assert.equal(answer(C.solved).moves.length, 0);
  for (const n of [1, 1, 2, 3, 5]) { const s = scramble(undefined, n); assert.ok(C.done(finish(s, answer(s)))); }
  for (let i = 0; i < 3; i++) { const s = scramble(undefined, 40, 18), r = answer(s); assert.equal(r.cut[1], 0); assert.ok(C.done(finish(s, r))); }
});
test('四階才有的兩種怪情況（一條邊翻面、兩條邊對調）也解得開', () => {
  const swap = l => { const s = C.solved.slice(); for (const [a, b] of l) [s[a], s[b]] = [s[b], s[a]]; return s; };
  // 上面前緣那條邊整條翻過來；前緣和後緣整條對調
  const flip = swap([[13, 33], [14, 34]]), change = swap([[33, 82], [34, 81]]);
  for (const s of [flip, change]) { const r = answer(s); assert.ok(C.done(finish(s, r))); assert.ok(r.moves.length <= 75, `${r.moves.length} 步`); }
});
test('不同光線下拍六面都認得出來', () => { const ok = rate(60); assert.ok(ok >= 58, `60 次只對了 ${ok} 次`); });
test('紅橘位置相反的配色也認得出來', () => { const ok = rate(30, C.SCHEMES[1]); assert.ok(ok >= 28, `30 次只對了 ${ok} 次`); });
test('往反方向轉、翻反了也認得出來', () => { for (const [b, f] of [[1, 0], [0, 1], [1, 1]]) { const ok = rate(15, undefined, b, f); assert.ok(ok >= 14, `${b}${f}：15 次只對了 ${ok} 次`); } });
test('有一面拍歪 90 度也認得出來', () => { const sp = a => a.map((_, i) => a[(3 - (i & 3)) * 4 + (i >> 2)]), ok = rate(15, undefined, 0, 0, l => { const k = pick(6); return l.map((a, i) => i === k ? sp(a) : a); }); assert.ok(ok >= 14, `15 次只對了 ${ok} 次`); });
test('自己點顏色：30 種配色都認得，點錯一格會被發現', () => {
  assert.equal(C.SCHEMES.length, 30); let asked = 0;
  for (const M of C.SCHEMES) { const s = scramble(M), f = C.layout(0, 0).map(c => c.map(j => s[j])), g = C.check(f); assert.ok(g.ok); assert.equal(g.st.join(), s.join()); assert.equal(g.can.map(c => M[c]).join(), s.join());
    const k = pick(6), j = pick(16), old = f[k][j]; f[k][j] = (old + 1 + pick(5)) % 6; const e = C.check(f); assert.ok(!e.ok); asked += e.q.includes(k * 16 + j); }
  assert.ok(asked >= 15, `只指出 ${asked} 次`);
});
test('在畫面裡找到 4x4 方格，量出來的位置正確', () => {
  for (let t = 0; t < 12; t++) { const w = 120, size = rnd(64, 104), cx = rnd(size / 2 + 2, 118 - size / 2), cy = rnd(size / 2 + 2, 118 - size / 2), s = scramble(), bg = [rnd(60, 200), rnd(60, 200), rnd(60, 200)], d = new Uint8ClampedArray(w * w * 4), a = rnd(-.05, .05);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = ((x - cx) + (y - cy) * a) / size * 4 + 2, Y = ((y - cy) - (x - cx) * a) / size * 4 + 2, inside = X > 0 && X < 4 && Y > 0 && Y < 4, fx = X % 1, fy = Y % 1;
      const c = !inside ? bg : fx < .08 || fx > .92 || fy < .08 || fy > .92 ? [18,18,22] : RGB[s[(Y | 0) * 4 + (X | 0)]]; c.forEach((v, k) => d[(y * w + x) * 4 + k] = v + rnd(-6, 6)); }
    const b = C.locate(d, w, w); assert.ok(b, '沒找到'); assert.ok(Math.hypot(b.x - cx, b.y - cy) < size * .05 && Math.abs(b.size / size - 1) < .08, JSON.stringify({ b, cx, cy, size })); }
});
test('白牆、白紙和文字不算方塊，整面同色的方塊算', () => {
  const draw = f => { const d = new Uint8ClampedArray(640000); for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) f(x, y).forEach((v, c) => d[(y * 400 + x) * 4 + c] = v + rnd(-5, 5)); return C.seams(d); };
  const cube = (cell, line, half) => (x, y) => { const X = x + (y - 200) * .04, Y = y - (x - 200) * .04, n = v => Math.min(Math.abs(v - 100), Math.abs(v - 200), Math.abs(v - 300)); return n(X) < half || n(Y) < half ? line : cell; };
  assert.ok(draw((x, y) => [200 - x / 7, 198 - x / 7, 190 - y / 8]) <= 18); assert.ok(draw((x, y) => x > 20 && x < 380 && y > 20 && y < 380 ? [240,240,240] : [110,110,108]) <= 18);
  assert.ok(draw((x, y) => y > 190 && y < 380 && y % 14 < 7 && x % 9 < 5 ? [255,255,255] : [127,127,127]) <= 18);
  assert.ok(draw(cube([230,230,222], [20,20,25], 6)) > 18); assert.ok(draw(cube([220,220,214], [170,170,165], 3)) > 18); assert.ok(draw(cube([15,73,171], [10,52,128], 3)) > 18);
});
