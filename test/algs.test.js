// 公式大全的驗證：每條公式都用方塊模擬檢查，並確認 F2L、OLL、PLL 各種情況都收齊、沒有重複。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const docs = path.join(__dirname, '..', 'docs'), html = fs.readFileSync(path.join(docs, 'index.html'), 'utf8');
const a = html.indexOf('function cubeCore');
const C = eval('(' + html.slice(a, html.indexOf('</script>', a)) + ')')();
const win = {}; new Function('window', fs.readFileSync(path.join(docs, 'algs.js'), 'utf8'))(win);
const sets = Object.fromEntries(win.CUBE_ALGS.sets.map(s => [s.id, s.groups.flatMap(g => g.cases)]));
const id = C.pos.map((_, i) => i), run = (s, alg) => C.tokens(alg).reduce((q, t) => t.q.map(i => q[i]), s);
const Q = [0, 1, 2, 3], ys = Q.map(k => Array(k).fill('y')), times = (s, t) => t.reduce((q, x) => run(q, x), s);
// 公式能解開的狀態，並把中心轉回原位
const state = alg => { const s = C.before(alg); for (const y of ys) { const t = times(s, y); if ([4, 13, 22, 31, 40, 49].every(i => t[i] === i)) return t; } throw Error('中心沒有回到原位：' + alg); };
const inLL = i => C.pos[i][1] === 1, LL = id.filter(inLL), low = id.filter(i => !inLL(i));
const turnView = k => { const Y = times(id, ys[k]), back = times(id, ys[(4 - k) % 4]); return s => id.map(i => back[s[Y[i]]]); };
const views = Q.map(turnView), U = Q.map(k => times(id, Array(k).fill('U')));
const post = (s, k) => U[k].map(i => s[i]), pre = (s, k) => s.map(x => U[k].indexOf(x));
const face = s => LL.map(i => +(s[i] < 9)).join('');
const flat = s => LL.every(i => (s[i] < 9) === (i < 9));
const ollKey = s => views.map(v => face(v(s))).sort()[0];
const pllKey = s => views.flatMap(v => Q.flatMap(m => Q.map(n => pre(post(v(s), m), n).join()))).sort()[0];
const pair = [29, 26, 15, 23, 12], f2lKey = s => Q.map(k => { const t = post(s, k); return pair.map(x => t.indexOf(x)).join(); }).sort()[0];
const allDifferent = l => assert.equal(new Set(l).size, l.length);

test('OLL 57 種都不同，而且不會動到下面兩層', () => {
  const l = sets.oll.map(c => { const s = state(c.alg); assert.ok(low.every(i => s[i] === i), c.id); assert.ok(!flat(s), c.id); return ollKey(s); });
  assert.equal(l.length, 57); allDifferent(l);
});
test('PLL 21 種都不同，而且只換頂層的位置', () => {
  const l = sets.pll.map(c => { const s = state(c.alg); assert.ok(low.every(i => s[i] === i) && flat(s), c.id); return pllKey(s); });
  assert.equal(l.length, 21); allDifferent(l); assert.ok(!l.includes(pllKey(id)));
});
test('F2L 41 種都不同，而且不會動到底層十字和另外三組', () => {
  const rest = low.filter(i => !pair.includes(i));
  const l = sets.f2l.map(c => { const s = state(c.alg); assert.ok(rest.every(i => s[i] === i), c.id); return f2lKey(s); });
  assert.equal(l.length, 41); allDifferent(l); assert.ok(!l.includes(f2lKey(id)));
});
test('入門公式只會動到該動的塊', () => {
  for (const c of sets.base) { const s = state(c.alg), open = { FR: pair, FL: [27, 24, 44, 21, 41] }[c.slot];
    assert.ok(low.filter(i => !open.includes(i)).every(i => s[i] === i), c.id);
    if (!['corner', 'edge'].includes(c.show)) assert.ok(open.every(i => s[i] === i), c.id); }
});
test('只學標「先學」的公式，也能處理所有 OLL 和 PLL', () => {
  const first = k => sets[k].filter(c => c.first), byKey = new Set(first('oll').map(c => ollKey(state(c.alg))));
  const edges = s => [1, 3, 5, 7].every(i => s[i] < 9), corners = s => [0, 2, 6, 8].every(i => s[i] === i);
  const apply = (s, alg) => { const t = run(s, alg); return t; };
  for (const c of sets.oll) { const s = state(c.alg);
    const after = [s, ...first('oll').flatMap(f => views.map(v => apply(v(s), f.alg)))].filter(t => low.every(i => t[i] === i) && edges(t));
    assert.ok(after.some(t => face(t) === face(id) || byKey.has(ollKey(t))), c.id); }
  const edgeKeys = new Set([pllKey(id), ...['PUa', 'PUb', 'PH', 'PZ'].map(k => pllKey(state(sets.pll.find(c => c.id === k).alg)))]);
  const swaps = first('pll').filter(c => ['PT', 'PY'].includes(c.id));
  for (const c of sets.pll) { const s = state(c.alg), all = [s, ...swaps.flatMap(f => views.flatMap(v => Q.map(k => apply(post(v(s), k), f.alg))))];
    assert.ok(all.some(t => edgeKeys.has(pllKey(t))), c.id); }
});
