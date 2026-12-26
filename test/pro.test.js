// 進階版（docs/pro）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const { C, F, FL, K, G, A } = new Function('window', `${['algs.js', 'easy/core.js', 'teen/cfop.js', 'teen/flow.js', 'pro/coach.js', 'pro/gocube.js'].map(read).join(';')};const A=window.CUBE_ALGS.sets,C=cubeCore(),F=cfopCore(C,A),FL=flowCore(C,F);return{C,F,FL,K:coachCore(C,F,FL),G:goCore(),A}`)({});
const cases = A.filter(s => s.id !== 'base').flatMap(s => s.groups.flatMap(g => g.cases.map(c => ({ ...c, set: s.id })))), by = Object.fromEntries(cases.map(c => [c.id, c]));
const blank = o => ({ base: 5, mode: 'full', goal: 30, drills: {}, stall: {}, skip: {}, solves: [], cal: null, ...o });
// 每條公式都用同一個手速轉，slow 指定的除外
const fill = (tps, r, slow = {}) => Object.fromEntries(['F4', 'F9', 'F5', 'O45', 'O27', 'O21', 'PT', 'PJb', 'PUa'].map(id => [id, [{ r, e: K.count(by[id].alg) / tps * 1000 * (slow[id] || 1) }]]));

test('自己的公式：原本的公式和常見寫法都收，解不開的不收', () => {
  for (const c of cases) assert.equal(K.own(c, c.alg).alg, c.alg, c.id);
  assert.deepEqual(K.clean("(R U R’ U’) Rw2' X y' R'2"), ['R', 'U', "R'", "U'", 'r2', 'x', "y'", 'R2']);
  assert.equal(K.clean('R U Q'), null); assert.equal(K.clean(''), null);
  assert.equal(K.own(by.PUa, "R U' R U R U R U' R' U' R2").alg || K.own(by.PUb, "R U' R U R U R U' R' U' R2").alg, "R U' R U R U R U' R' U' R2");
  assert.ok(K.own(by.PT, by.PY.alg).err); assert.ok(K.own(by.O45, by.O44.alg).err); assert.ok(K.own(by.F4, by.F1.alg).err);
  // 換個角度開始也算同一條
  assert.ok(K.own(by.O27, F.join(['U', ...by.O27.alg.split(' ')]).join(' ')).alg);
});
test('GoCube：每條公式的轉動都對得到步驟，任何拿法都行，兩層和中層也可以', () => {
  for (const c of cases) for (const [u, f] of [[2, 0], [0, 2], [4, 3]]) {
    // 用完整的模擬產生回報：外層轉動套在固定中心的方塊上，要和直接做公式得到同一個樣子
    const t = c.alg.split(' '), ms = K.expect(t, u, f).map(x => x.need.flatMap(n => Array(n.left).fill(n.f * 3 + (n.dir < 0 ? 2 : 0)))), k = K.tracker(t);
    const real = ms.flat().reduce(C.turn, C.solved), rel = F.runAll(C.hold(u, f).ix.map(i => C.solved[i]), t);
    const H = C.hold(rel[4], rel[22]); assert.equal(H.ix.map(i => real[i]).join(), rel.join(), c.id);
    let r, now = 0; ms.forEach(l => l.forEach(m => r = k.feed(m, now += 100)));
    assert.ok(r.done, c.id); assert.ok(K.gaps(r.t).every(g => g >= 0));
  }
});
test('GoCube：停最久的那一步抓得到，轉錯會說對不上', () => {
  const c = by.PT, t = c.alg.split(' '), k = K.tracker(t), ms = K.expect(t, 2, 0); let now = 0, r;
  ms.forEach((s, i) => s.need.forEach(n => { for (let j = 0; j < n.left; j++) r = k.feed(n.f * 3 + (n.dir < 0 ? 2 : 0), now += i === 6 && !j ? 900 : 120); }));
  const g = K.gaps(r.t), m = K.one([{ r: 500, e: now, g }], c.alg); assert.deepEqual(K.stall(c, blank(), m), { i: 6, by: 'cube' });
  assert.equal(K.stall(c, blank({ stall: { PT: 3 } }), m).i, 3);
  const bad = K.tracker(t); bad.feed(3, 0); assert.ok(bad.feed(5, 1).lost);
});
test('GoCube：整顆會自動分段，停頓算在對的那一段', () => {
  for (let i = 0; i < 40; i++) { const base = i % 6, s = F.runAll(C.solved, F.scramble()), x = F.solve(s, base, 'full'), log = K.solveLog(s, base, 0);
    const ms = K.expect(x.groups.flatMap(g => g.t), x.up, x.front).flatMap(e => e.need.flatMap(n => Array(n.left).fill(n.f * 3 + (n.dir < 0 ? 2 : 0))));
    let now = 0, r; ms.forEach((m, j) => r = log.turn(m, now += j === 0 ? 2000 : 100)); assert.ok(r.done); assert.ok(r.t.every(v => v >= 0)); assert.equal(r.t.reduce((a, b) => a + b), now); assert.deepEqual(r.p.slice(1), [0, 0, 0]); assert.equal(r.p[0], 1750); }
});
test('報告：資料不夠時先要求量，不亂下結論', () => {
  const S = blank(); assert.deepEqual(K.plan(cases, S).map(x => x.k), ['check', 'solve']); assert.equal(K.report(cases, S).parts, null);
});
test('報告：手慢、停頓多、認圖慢，各自判斷得出來', () => {
  const solves = Array(3).fill({ t: [6000, 23000, 7000, 8000] }), go = o => K.report(cases, blank({ solves, ...o }));
  const a = go({ drills: fill(1.6, 500) }), b = go({ drills: fill(5, 500) }), c = go({ drills: fill(3, 6000) });
  assert.equal(a.worst.id, 'hand'); assert.equal(b.worst.id, 'gap'); assert.equal(c.worst.id, 'look');
  for (const x of [a, b, c]) assert.ok(Math.abs(x.parts.reduce((n, p) => n + p.ms, 0) - 44000) < 1);
  // 有 GoCube 量到的停頓就用量的，不用估
  const d = go({ solves: Array(3).fill({ t: [6000, 23000, 7000, 8000], p: [2000, 14000, 3000, 3000] }), drills: fill(1.6, 500) }); assert.equal(d.worst.id, 'gap'); assert.ok(d.measured); assert.ok(Math.abs(d.parts[0].ms - 22000) < 1);
});
test('排練習：比自己平均手速慢的公式會排進來，手速一致時不會硬挑', () => {
  const solves = Array(3).fill({ t: [4000, 23000, 7000, 8000] }), p = K.plan(cases, blank({ solves, drills: fill(1.6, 500, { PJb: 2 }) }));
  assert.deepEqual(p[0], { k: 'fix', id: 'PJb' }); assert.equal(p.filter(x => x.k === 'fix').length, 1); assert.equal(p.at(-1).k, 'solve');
  assert.equal(K.plan(cases, blank({ solves, drills: fill(5, 500) }))[0].k, 'look');
});
test('健檢：每類三條，沒考過的先考，跳過的不出', () => {
  const S = blank({ drills: fill(3, 500), skip: Object.fromEntries(cases.filter(c => c.set === 'pll' && c.id !== 'PT').map(c => [c.id, 1])) }), l = K.round(cases, S);
  assert.equal(l.length, 7); assert.ok(l.filter(id => id !== 'PT').every(id => !S.drills[id]));
});
test('校正：扣掉手離開螢幕和回來按的時間', () => {
  const m = K.one([{ r: 900, e: 3000 }], "R U R'", { r: 300, e: 600 }); assert.equal(m.r, 600); assert.equal(m.e, 2400);
});
test('GoCube 的解讀和初學者版一致的格式：分包、雜訊都讀得到', () => {
  const pack = (type, b) => { const h = [0x2A, b.length + 4, type, ...b]; return [...h, h.reduce((a, v) => a + v, 0) & 255, 13, 10]; }, r = G.reader(), x = [1, 2, ...pack(1, [8, 0, 9, 0])];
  assert.deepEqual(r(x.slice(0, 5)), []); assert.deepEqual(r(x.slice(5)), [{ moves: [3, 5] }]);
});
