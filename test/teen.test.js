// 中學生版（docs/teen）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const { C, A, T } = new Function('window', `${read('algs.js')};${read('easy/core.js')};${read('teen/cfop.js')};${read('teen/timer.js')};const C=cubeCore(),A=window.CUBE_ALGS.sets;return{C,A,T:{...cfopCore(C,A),...timerCore()}}`)({});
const cases = Object.fromEntries(A.flatMap(s => s.groups.flatMap(g => g.cases)).map(c => [c.id, c]));
const mix = () => T.runAll(C.solved, T.scramble());

test('隨機打亂都能用 CFOP 解開，兩種模式、六種底色都可以', () => {
  const sum = { two: 0, full: 0 };
  for (let i = 0; i < 120; i++) for (const mode of ['two', 'full']) {
    const s = mix(), base = i % 6, r = T.solve(s, base, mode);
    assert.equal(r.start[31], base); assert.equal(r.start.join(), C.hold(r.up, r.front).ix.map(k => s[k]).join());
    let z = r.start; const st = r.groups.map(g => g.st); assert.deepEqual(st, st.slice().sort());
    for (const g of r.groups) { z = T.runAll(z, g.t); if (g.c) assert.ok(cases[g.c], g.c); }
    assert.ok(T.done(z)); sum[mode] += r.count;
    if (mode === 'two') for (const g of r.groups) if (g.st > 1 && g.c) assert.ok(cases[g.c].first, g.c);
  }
  assert.ok(sum.two / 120 < 80 && sum.full / 120 < 68, JSON.stringify(sum));
});
test('卡住的塊、只差一條公式的情況也能解', () => {
  for (const c of Object.values(cases)) { const s = C.before(c.alg).map(i => i / 9 | 0);
    if ([0,1,2,3,4,5].some(f => s[f * 9 + 4] !== f)) continue;
    for (const mode of ['two', 'full']) { const r = T.solve(s, 3, mode); assert.ok(T.done(r.groups.reduce((z, g) => T.runAll(z, g.t), r.start)), c.id); } }
});
test('已經完成的方塊不需要任何步驟', () => { assert.equal(T.solve(C.solved, 0).groups.length, 0); });
test('打亂 20 步，不會連續轉同一層', () => {
  for (let i = 0; i < 300; i++) { const s = T.scramble(); assert.equal(s.length, 20); assert.equal(T.join(s).length, 20);
    for (let k = 2; k < 20; k++) assert.ok(new Set(s.slice(k - 2, k + 1).map(t => 'URFDLB'.indexOf(t[0]) % 3)).size > 1); }
});
test('成績：去掉最快和最慢再平均，+2 與 DNF 照規則算', () => {
  const r = (t, p = 0) => ({ t, p });
  assert.equal(T.average([r(10000), r(12000), r(11000), r(20000), r(9000)], 5), 11000);
  assert.equal(T.average([r(10000), r(12000), r(11000), r(1, 2), r(9000)], 5), 11000);
  assert.equal(T.average([r(10000), r(1, 2), r(11000), r(1, 2), r(9000)], 5), Infinity);
  assert.equal(T.average([r(10000)], 5), null);
  assert.equal(T.value(r(10000, 1)), 12000);
  assert.equal(T.fmt(9876), '9.87'); assert.equal(T.fmt(75040), '1:15.04'); assert.equal(T.fmt(Infinity), 'DNF'); assert.equal(T.fmt(null), '–');
});

const Fl = new Function('C', 'F', read('teen/flow.js') + ';return flowCore(C,F)')(C, T);
test('手順：基本功都是手腕動作時，標準的 T 型不用換握', () => {
  const sw = a => Fl.hands(a.split(' ')).filter(s => s.swap).length;
  for (const a of ["R U R' U'", "R' F R F'", "R U R' U R U2 R'", cases.PT.alg]) assert.equal(sw(a), 0, a);
  assert.ok(sw("R U R U R U R U R U R") >= 1);
});
test('手順：手腕角度連得起來，換握之外不會跳動', () => {
  for (const c of Object.values(cases)) { let w = null;
    for (const s of Fl.hands(c.alg.split(' '))) { if (s.hand === 'X') { w = null; continue; } if (s.hand !== 'R' || s.how !== '手腕') continue;
      if (w && !s.swap) assert.ok(w.includes(s.w), c.id); const d = s.t[1] === '2' ? [2, -2] : s.t[1] ? [-1] : [1]; w = d.map(e => s.w + e).filter(z => Math.abs(z) <= 2); assert.ok(w.length); } }
});
test('手順：接起來的公式做完會還原，準備步驟也對', () => {
  const by = s => A.find(x => x.id === s).groups.flatMap(g => g.cases), l = [by('f2l'), by('oll'), by('pll')];
  for (let i = 0; i < 300; i++) for (const [ls, y] of [[[l[0], l[0]], 1], [[l[0], l[1]], 0], [[l[1], l[2]], 0], [l, 0]]) {
    const x = Fl.pickLink(ls, y); assert.ok(T.done(T.runAll(T.runAll(C.solved, x.setup), x.tokens)));
    assert.equal(x.tokens.length, x.steps.length); assert.equal(T.join(x.tokens).length, x.tokens.length); for (let k = 1; k < ls.length; k++) assert.ok(Fl.seam(x, k)); }
});
test('手順：會整條抵消的組合一定會被認出來，其他組合都有銜接點', () => {
  const by = s => A.find(x => x.id === s).groups.flatMap(g => g.cases), auf = [[], ['U'], ['U2'], ["U'"]]; let bad = 0, n = 0;
  for (const [a, b] of [['f2l', 'oll'], ['oll', 'pll']]) for (const p of by(a)) for (const q of by(b)) for (const u of auf) {
    const x = { ...Fl.chain([p.alg.split(' '), [...u, ...q.alg.split(' ')]]), cs: [p, q] }; n++;
    if (!Fl.whole(x)) bad++; else assert.ok(x.part.indexOf(1) > 0, p.id + q.id); }
  assert.ok(bad > 0 && bad < n * .05, `${bad}/${n}`);
});
test('手順：基本手順重複後回到還原', () => {
  assert.equal(Fl.loop("R U R' U'").times, 6);
  for (const a of ["R' F R F'", "L' U' L U", "R U R' U' R' F R F'", "R U R' U R U2 R'", "M' U2 M U2"]) assert.ok(Fl.loop(a).tokens.length <= 48, a + Fl.loop(a).times);
});

test('F2L 塊全卡住、請一塊出來還沒有公式可用的打亂，也解得開', () => {
  for (const [m, b] of [["D' U2 L2 U2 B' D2 R2 F2 D' R B' U L' R2 D' U B2 D' L2 U", 5], ["D' R B L' D2 L' R U' F2 D R U2 F' D2 R' U' B R F L2", 4], ["B R D L' D' F D2 U' B' F L' U2 F' L2 U2 R U' B U2 L'", 2], ["D F' R' U' D2 F2 B' R2 B D' B' F' U L R D2 U' R' F' B'", 5]]) {
    const r = T.solve(T.runAll(C.solved, m.split(' ')), b, 'full'); assert.ok(T.done(T.runAll(r.start, r.groups.flatMap(g => g.t))));
  }
});
