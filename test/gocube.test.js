// GoCube 藍牙訊息的解讀。範例取自 https://github.com/oddpetersson/gocube-protocol 。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
const pull = name => { const a = html.indexOf('function ' + name); return eval('(' + html.slice(a, html.indexOf('</script>', a)) + ')'); };
const C = pull('cubeCore')(), Go = pull('goCore')();
const frame = (type, body) => { const b = [0x2A, body.length + 4, type, ...body]; return [...b, b.reduce((a, v) => a + v, 0) & 255, 13, 10]; };
const hex = s => s.split(/[- ]/).map(v => parseInt(v, 16));
const EXAMPLE = hex('00-02-05-00-04-00-05-05-05 01-03-03-05-04-02-05-05-00 02-04-02-03-02-04-04-01-01 03-01-04-03-01-05-01-02-03 04-03-03-00-00-00-01-04-02 05-04-00-01-03-01-02-02-00 03-00-03-03-06-00');

test('狀態範例讀出來是一顆合理的方塊', () => {
  const [e] = Go.reader()(frame(2, EXAMPLE));
  assert.equal(C.parse(e.state).err, undefined);
});
test('完成的方塊讀出來就是完成的樣子', () => {
  const b = [0, 1, 2, 3, 4, 5].flatMap(c => Array(9).fill(c)).concat(Array(6).fill(0));
  assert.deepEqual(Go.reader()(frame(2, b))[0].state, C.solved);
});
test('每一面的順逆時針', () => {
  // 藍 綠 白 黃 紅 橘 = B F U D R L
  const want = ['B', "B'", 'F', "F'", 'U', "U'", 'D', "D'", 'R', "R'", 'L', "L'"].map(t => 'URFDLB'.indexOf(t[0]) * 3 + (t[1] ? 2 : 0));
  assert.deepEqual(Go.reader()(frame(1, want.flatMap((_, i) => [i, 0])))[0].moves, want);
});
test('分包、黏包和雜訊都能處理', () => {
  const all = [...frame(5, [56]), 0x2A, 9, ...frame(2, EXAMPLE), ...frame(1, [8, 0]), ...frame(3, [...Buffer.from('9175#346#-13528#-459')])];
  for (const size of [1, 7, 20, 500]) {
    const r = Go.reader(), out = [];
    for (let i = 0; i < all.length; i += size) out.push(...r(all.slice(i, i + size)));
    assert.deepEqual(out.map(e => Object.keys(e)[0]), ['battery', 'state', 'moves']);
    assert.equal(out[0].battery, 56);
  }
});
