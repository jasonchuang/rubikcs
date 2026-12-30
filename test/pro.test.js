// 進階版（docs/pro）的測試。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const { C, F, FL, K, G, T, A } = new Function('window', `${['algs.js', 'easy/core.js', 'teen/cfop.js', 'teen/flow.js', 'pro/coach.js', 'pro/gocube.js', 'pro/live.js'].map(read).join(';')};const A=window.CUBE_ALGS.sets,C=cubeCore(),F=cfopCore(C,A),FL=flowCore(C,F);return{C,F,FL,K:coachCore(C,F,FL),G:goCore(),T:tiltCore(C),A}`)({});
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
// 模擬一顆 GoCube：state 可以關掉（問了不回）
const cube = () => { const COLOR = [5, 2, 0, 3, 1, 4], SIDE = [0, 1, 2, 5, 8, 7, 6, 3], RING = [SIDE, SIDE, [6, 3, 0, 1, 2, 5, 8, 7], [2, 5, 8, 7, 6, 3, 0, 1], SIDE, SIDE];
  const pack = (t, b, sum) => { const h = [0x2A, b.length + 4, t, ...b]; return [...h, sum ?? h.reduce((a, v) => a + v, 0) & 255, 13, 10]; };
  return { move: (m, sum) => pack(1, [COLOR.indexOf(m / 3 | 0) * 2 + (m % 3 === 2 ? 1 : 0), 0], sum), state: s => pack(2, [...COLOR.flatMap((f, g) => [f, ...RING[g].map(k => s[f * 9 + k])]).map(c => COLOR.indexOf(c)), 0, 0, 0, 0, 0, 0]) }; };
const hook = () => { const sent = [], says = [], turns = [], heard = [], w = { webkit: { messageHandlers: { gocube: { postMessage: m => sent.push(m) } } } };
  const link = new Function('window', 'navigator', read('pro/gocube.js') + ';return goLink')(w, {})(C, { say: t => says.push(t), turn: m => turns.push(m), heard: m => heard.push(m), ready() {} });
  link.connect(); w.goCube('connected'); return { w, link, sent, says, turns, heard, asks: () => sent.filter(m => m.send?.[0] === 0x33).length }; };
test('GoCube：檢查碼不符也讀得到，殘段不會卡住後面的訊號', () => {
  const g = cube(), r = G.reader(); assert.deepEqual(r(g.move(3, 0)), [{ moves: [3] }]);
  assert.deepEqual(r([0x2A, 200, 2, 1, 1]), []); assert.deepEqual(r(g.move(5)), [{ moves: [5] }]);
});
test('GoCube：還沒讀到狀態就轉，會再問一次，讀到後開始計算', async () => {
  const g = cube(), h = hook(); await new Promise(r => setTimeout(r, 20)); const n = h.asks(); assert.ok(n >= 1);
  h.w.goCube('data', g.move(3)); assert.deepEqual(h.heard, [3]); assert.equal(h.link.on, false); assert.match(h.says.at(-1), /收到轉動了/);
  h.w.goCube('data', g.state(C.solved)); assert.equal(h.link.on, false, '轉動之前問的狀態已經過期');
  await new Promise(r => setTimeout(r, 450)); assert.equal(h.asks(), n + 1);
  const s = C.turn(C.solved, 3); h.w.goCube('data', g.state(s)); assert.equal(h.link.on, true); h.w.goCube('data', g.move(5)); assert.deepEqual(h.turns, [5]); assert.equal(h.link.s.join(), C.solved.join()); h.w.goCube('closed', 'user');
});
test('GoCube：一直讀不到狀態，按「方塊已還原」也能用', () => {
  const g = cube(), h = hook(); h.link.solved(); assert.equal(h.link.on, true); h.w.goCube('data', g.move(8)); assert.deepEqual(h.turns, [8]); h.w.goCube('closed', 'user'); assert.equal(h.link.on, false);
});
test('GoCube：漏掉轉動時，方塊回報還原就停，時間算到最後一次轉動', () => {
  const s = F.runAll(C.solved, F.scramble()), x = F.solve(s, 5, 'full'), w = K.solveWatch(s, 5, 0);
  const ms = K.expect(x.groups.flatMap(g => g.t), x.up, x.front).flatMap(e => e.need.flatMap(n => Array(n.left).fill(n.f * 3 + (n.dir < 0 ? 2 : 0))));
  let r, now = 0; ms.forEach((m, i) => { now += 100; if (i !== 5) r = w.turn(m, now); }); assert.equal(r.done, false);
  r = w.sync(C.solved); assert.ok(r.done); assert.equal(r.t.reduce((a, b) => a + b), now);
});
test('GoCube：用別的底色解，四段照樣分得出來', () => {
  for (let b = 0; b < 6; b++) { const s = F.runAll(C.solved, F.scramble()), x = F.solve(s, b, 'full'), w = K.solveWatch(s, 5, 0), one = K.solveLog(s, b, 0); let now = 0, r, o;
    K.expect(x.groups.flatMap(g => g.t), x.up, x.front).forEach(e => e.need.forEach(n => { for (let j = 0; j < n.left; j++) { const m = n.f * 3 + (n.dir < 0 ? 2 : 0); now += 100; r = w.turn(m, now); o = one.turn(m, now); } }));
    assert.ok(r.done); assert.deepEqual(r.t, o.t); }
});
// 用假的時鐘照轉得很快、中間不停的情況走：每下 0.25 秒，訊號來回 60 毫秒，每 11 下漏一下
test('GoCube：解的途中漏掉轉動，會用回報的狀態補回來，後面的分段照樣認得到', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e6 }); const tick = ms => { for (let i = 0; i < ms; i += 10) t.mock.timers.tick(10); };
  let mid = 0; for (let k = 0; k < 12; k++) {
    const g = cube(), w = { webkit: { messageHandlers: { gocube: { postMessage: m => { if (m.send?.[0] === 0x33) setTimeout(() => { const s = real; setTimeout(() => w.goCube('data', g.state(s)), 30); }, 30); } } } } };
    let real = F.runAll(C.solved, F.scramble()), log = null, r = null; const start = real, x = F.solve(real, k % 6, 'full'), seen = new Set();
    const link = new Function('window', 'navigator', read('pro/gocube.js') + ';return goLink')(w, {})(C, { say() {}, ready() {}, turn: m => { link.watch = true; log ??= K.solveWatch(start, 5, Date.now()); r = log.turn(m, Date.now()); }, sync: s => { if (log) r = log.sync(s); } });
    link.connect(); w.goCube('connected'); tick(200); assert.ok(link.on);
    const ms = K.expect(x.groups.flatMap(e => e.t), x.up, x.front).flatMap(e => e.need.flatMap(n => Array(n.left).fill(n.f * 3 + (n.dir < 0 ? 2 : 0))));
    ms.forEach((m, i) => { real = C.turn(real, m); if (i % 11 !== 10) setTimeout(() => w.goCube('data', g.move(m)), 30); tick(250); if (r) seen.add(r.stage); });
    tick(1500); assert.ok(r.done); assert.equal(link.s.join(), C.solved.join()); if (seen.has(1) && (seen.has(2) || seen.has(3))) mid++; w.goCube('closed', 'user'); }
  assert.ok(mid >= 9, `${mid}/12 顆在途中就認到後面的分段`);
});
test('分段不合理的紀錄不算：不影響平均，也不算顆數', () => {
  const real = [[5200, 14800, 6600, 4000], [7900, 20900, 9800, 8500], [63400, 1600, 0, 0]].map(t => ({ t }));
  assert.deepEqual(real.map(K.sane), [true, true, false]); const r = K.report(cases, blank({ solves: real })); assert.equal(r.need.solve, 1); assert.equal(r.stages[0], 6550);
  const a = K.advise(cases, blank(), real); assert.equal(a.i, 2); assert.ok(a.todo); assert.equal(K.advise(cases, blank(), [real[2]]), null);
  assert.ok(K.sane({ t: [4000, 15000, 0, 6000] }), 'OLL 剛好跳過是正常的');
});
test('下一步：依最超過的那一段和停頓選練習', () => {
  const go = (t, p, c) => K.advise(cases, blank(), [{ t, p, c }]).todo;
  assert.equal(go([9000, 15000, 4000, 5000]).k, 'cross'); assert.equal(go([3000, 26000, 4000, 5000], [0, 15000, 0, 0]).k, 'look');
  assert.deepEqual(go([3000, 15000, 9000, 5000], [0, 0, 2000, 0], ['O33', null]), { k: 'fix', id: 'O33' });
  const s = go([3000, 15000, 4000, 12000], [0, 0, 0, 9000], [null, 'PT']); assert.equal(s.k, 'see'); assert.equal(s.ids[0], 'PT'); assert.ok(s.ids.every(id => by[id].set === 'pll')); assert.equal(s.ids.length, 4);
  assert.equal(K.advise(cases, blank(), [{ t: [3000, 14000, 4000, 5000] }]).todo, null);
});
test('認得出解的時候遇到哪一條 OLL 和 PLL', () => {
  for (const c of cases) if (c.set !== 'f2l') for (const u of [[], ['U'], ['U2']]) { const v = F.runAll(C.before(c.alg).map(i => i / 9 | 0), u); assert.equal(K.find(cases, v, c.set), c.id); }
  const s = F.runAll(C.solved, F.scramble()), x = F.solve(s, 2, 'full'), w = K.solveWatch(s, 5, 0); let r, n = 0; K.expect(x.groups.flatMap(g => g.t), x.up, x.front).forEach(e => e.need.forEach(q => { for (let j = 0; j < q.left; j++) r = w.turn(q.f * 3 + (q.dir < 0 ? 2 : 0), n += 100); }));
  const want = [2, 3].map(st => x.groups.find(g => g.st === st && g.c)?.c || null); assert.deepEqual(r.v.map((v, i) => v ? K.find(cases, v, i ? 'pll' : 'oll') : null), want);
});
test('十字練習：2、3、4 塊的示範都做得到，而且是最短', () => {
  for (let i = 0; i < 24; i++) { const n = 2 + i % 3, base = i % 6, s = F.runAll(C.solved, F.scramble()), x = K.crossTask(s, base, n); if (!x) continue;
    assert.equal(x.ks.length, n); assert.equal(x.v[31], base); const z = F.runAll(x.v, x.path); assert.ok(K.crossDone(z, x.ks)); assert.ok(!K.crossDone(x.v, x.ks)); assert.equal(K.crossPath(x.v, x.ks).length, x.path.length);
    const only = K.crossOnly(x.v, x.ks); assert.equal(only.filter(c => c >= 0).length, 6 + n * 2); assert.ok(K.crossDone(F.runAll(only, x.path), x.ks)); }
});

test('整顆的拿法：讀得懂訊號，只在打開時才收，計時中可以關掉', async () => {
  const text = t => [...t].map(c => c.charCodeAt(0)), pack = (t, b) => { const h = [0x2A, b.length + 4, t, ...b]; return [...h, h.reduce((a, v) => a + v, 0) & 255, 13, 10]; };
  const msg = pack(3, text('-120#16000#33#-2500')), r = G.reader();
  assert.deepEqual(r(msg.slice(0, 20)), []); assert.deepEqual(r(msg.slice(20)), [{ pose: [-120, 16000, 33, -2500] }], '分兩包送也要接得起來');
  assert.deepEqual(r(pack(3, text('1#2#3'))), []); assert.deepEqual(r(pack(3, text('0#0#0#0'))), []);
  const sent = [], got = [], w = { webkit: { messageHandlers: { gocube: { postMessage: m => sent.push(m.send?.[0]) } } } };
  const link = new Function('window', 'navigator', read('pro/gocube.js') + ';return goLink')(w, {})(C, { say() {}, turn() {}, ready() {}, pose: q => got.push(q) });
  link.connect(); w.goCube('connected'); link.tilt(true); assert.ok(!sent.includes(0x38), '還沒讀到方塊的樣子前不打開'); link.solved();
  link.tilt(true); link.tilt(true); assert.equal(sent.filter(v => v === 0x38).length, 1); w.goCube('data', msg); link.tilt(false); assert.equal(sent.at(-1), 0x37); w.goCube('data', msg); assert.equal(got.length, 1);
  link.tilt(true); w.goCube('closed', 'lost'); link.connect(); w.goCube('connected'); link.solved(); link.tilt(true); assert.equal(sent.filter(v => v === 0x38).length, 3, '重新連線後會再打開'); w.goCube('closed', 'user');
});
test('整顆的拿法：不管感應器怎麼裝、平常哪一色朝下，四個拿法就能找出方向', () => {
  assert.equal(T.ALL.length, 24); const rnd = () => T.unit([0, 0, 0, 0].map(() => Math.random() * 2 - 1));
  assert.deepEqual(T.asks(0, 2), [[0, 2], [0, 1], [5, 0], [4, 2]]);
  for (let i = 0; i < 300; i++) {
    // 真的擺法 real 換成感應器會回報的值：任意的裝法和任意的起始朝向
    const base = i % 6, ask = T.asks((base + 3) % 6, base % 3 === 2 ? 0 : 2), m = { inv: i % 2, b: i % 24 }, world = rnd(), b = T.ALL[m.b];
    const raw = real => { const v = T.mul(world, T.mul(T.mul(T.inv(b), real), b)); return m.inv ? T.inv(v) : v; };
    const wob = q => T.mul(T.unit([(Math.random() - .5) * .12, (Math.random() - .5) * .12, (Math.random() - .5) * .12, 1]), q);
    const f = T.fit(ask, ask.map(a => raw(wob(T.hold(...a))))); assert.deepEqual(f, m);
    // 對齊時用自己的拿法，之後任何擺法都要一樣
    const H = T.hold(...ask[0]), q = rnd(); assert.ok(T.near(T.pose(f, H, raw(H), raw(q)), q) > .9999);
  }
  assert.equal(T.fit(T.asks(2, 0), [0, 0, 0, 0].map(() => [0, 0, 0, 1])), null, '沒照著拿就不亂設定');
});

// 解一整顆：每一下 200 毫秒，slow(第幾下, 段) 另外多停多久
const play = (x, lag = () => 0, alter) => { let t = 1000, r; const w = K.solveWatch(x.start0, 5, t); let gs = x.groups; if (alter) gs = alter(gs);
  gs.forEach((g, k) => K.expect(gs.flatMap(e => e.t), x.up, x.front).slice(gs.slice(0, k).flatMap(e => e.t).length).slice(0, g.t.length).forEach((e, i) => e.need.forEach(n => { for (let q = 0; q < n.left; q++) { t += 200 + (q ? 0 : lag(k, i, g)); r = w.turn(n.f * 3 + (n.dir < 0 ? 2 : 0), t); } }))); return r; };
const solveOf = () => { const s = F.runAll(C.solved, F.scramble()); return { ...F.solve(s, 5, 'full'), start0: s }; };
test('手順教練：整顆解題裡的 OLL、PLL 都逐步對得到，F2L 分組', () => {
  for (let i = 0; i < 25; i++) { const r = play(solveOf()); assert.ok(r.done); const d = K.dissect(cases, r); assert.ok(d.f.length >= 1 && d.f.length <= 4); assert.ok(d.x.length);
    for (const x of d.x) { assert.ok(x.g, x.id); assert.equal(x.g.length, by[x.id].alg.split(' ').length); assert.ok(Math.abs(x.g.reduce((a, b) => a + b, 0) - x.e) < 15); } }
});
test('手順教練：停在哪一步就指出那一步，手順排第一；整顆合計不受影響', () => {
  let n = 0; while (n < 12) { const x = solveOf(), last = x.groups.at(-1), k = x.groups.length - 1, at = 6; if (last.st !== 3 || last.t.length < 11) continue;
    const r = play(x, (g, i) => g === k && i === at ? 900 : 0), d = K.dissect(cases, r), S = blank({ goal: 25 }), l = K.review(cases, S, { t: r.t, ...d }), y = d.x.at(-1), off = last.t.length - by[y.id].alg.split(' ').length;
    if (off < 0 || off > 1) continue; n++; assert.equal(l[0].k, 'step'); assert.equal(l[0].id, y.id); assert.ok(l[0].save > 700); assert.ok(Math.abs(l[0].i - (at - off)) <= 1, `${l[0].i} ${at} ${off}`); }
});
test('手順教練：轉的不是設定的公式，會讀出他的公式；漏了訊號就不亂猜', () => {
  let n = 0; while (n < 8) { const x = solveOf(), r = play(x), d = K.dissect(cases, r).x.at(-1); if (d.id[0] !== 'P') continue; n++;
    // 把設定換成一條轉法完全不同、但也解同一個圖案的公式
    const odd = cases.map(c => c.id === d.id ? { ...c } : c), c = odd.find(c => c.id === d.id); c.alg = by[d.id].alg + " F F'";
    const o = K.dissect(odd, r).x.at(-1); assert.ok(!o.g); if (o.seen) assert.equal(K.own(by[d.id], o.seen).alg, o.seen); else assert.fail(d.id); assert.ok(!K.dissect(odd, r, true).x.at(-1).seen); }
});
test('手順教練：習慣和前後比較', () => {
  const S = blank(), t = by.PT.alg.split(' '), h = FL.hands(t); const one = { r: 1, e: 1, at: 10, g: t.map((z, i) => i && h[i].hand !== h[i - 1].hand ? 600 : 200) }; S.drills.PT = [one, one, one];
  const b = K.habits(cases, S); assert.ok(b.list.length > 1); assert.ok(b.list[0].ms > b.list.at(-1).ms);
  assert.equal(K.after(S, { id: 'PT', i: 1, at: 20 }), null); S.drills.PT.push({ r: 1, e: 1, at: 30, g: t.map(() => 250) }); assert.deepEqual(K.after(S, { id: 'PT', i: 1, at: 20 }), { n: 1, ms: 250 });
});

test('個人紀錄：第一顆不算，漏訊號的不算，最快的一顆不會被擠掉', () => {
  const v = n => ({ t: [n * .15, n * .5, n * .15, n * .2] }), bad = { t: [9000, 100, 0, 0] };
  assert.equal(K.record([], v(30000)), null); assert.equal(K.record([bad], v(30000)), null); assert.equal(K.record([v(30000)], v(30000)), null); assert.equal(K.record([v(30000)], bad), null);
  const r = K.record([v(41000), v(36000), bad], v(33900)); assert.equal(Math.round(r.was), 36000); assert.equal(r.under, 35); assert.equal(K.record([v(34000)], v(33000)).under, 0); assert.equal(K.record([v(41000)], v(29000)).under, 30);
  const l = [v(20000), ...Array.from({ length: 10 }, () => v(40000))], o = K.trim(l, 5); assert.equal(o.length, 5); assert.equal(o[0], l[0]); assert.equal(K.trim(l.slice(1), 5).length, 5);
});

test('十字：時限照成績縮短或放寬，看得出有沒有進步', () => {
  let l = 0; l = K.crossLim(l, 2, true, 5000); assert.equal(l, 9300); assert.equal(K.crossLim(l, 2, true, 9900), 9300, '想對但超時不變'); assert.ok(K.crossLim(l, 2, false, 5000) > 9300);
  for (let i = 0; i < 60; i++) l = K.crossLim(l, 2, true, 1); assert.equal(l, 4000); for (let i = 0; i < 60; i++) l = K.crossLim(l, 4, false, 1); assert.equal(l, 30000);
  assert.equal(K.crossTrend([[2, 1, 1]], 2), null); const h = Array.from({ length: 20 }, (_, i) => [2, i < 10 ? 9000 : 5000, 1]); assert.deepEqual(K.crossTrend([...h, [2, 99999, 0], [3, 1, 1]], 2), { n: 20, now: 5000, old: 9000 });
});
test('十字：從真的解題看出慢在哪裡', () => {
  for (let i = 0; i < 12; i++) { const x = solveOf(); if (!x.groups[0] || x.groups[0].st !== 0) continue; const slow = i % 2, r = play(x, (k, j) => slow && k === 0 && j === 2 ? 2000 : 0), d = K.dissect(cases, r, false, 6000);
    assert.equal(d.cr.n, d.cr.opt); assert.equal(d.cr.w, 6000); if (x.groups[0].t.length > 3) assert.equal(d.cr.stop > 1500, !!slow); assert.ok(!K.dissect(cases, r, true).cr); }
  const w = cr => K.crossWhy([{ t: [5000, 20000, 5000, 5000], cr }]).k; assert.equal(w({ stop: 2000, n: 7, opt: 6, w: 4000 }), 'rush'); assert.equal(w({ stop: 2000, n: 7, opt: 6, w: 15000 }), 'plan'); assert.equal(w({ stop: 100, n: 11, opt: 6 }), 'moves'); assert.equal(w({ stop: 100, n: 7, opt: 6 }), 'hand'); assert.equal(K.crossWhy([]), null);
});
