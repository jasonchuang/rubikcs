// 用模擬的拍照色偏測試顏色辨識。執行：node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
const pull = name => { const a = html.indexOf('function ' + name); return eval('(' + html.slice(a, html.indexOf('</script>', a)) + ')'); };
const C = pull('cubeCore')(), E = pull('eyeCore')(C);
const RGB = [[235,235,230],[185,20,35],[0,155,72],[255,213,0],[255,88,0],[0,70,173]];
const rnd = (a, b) => a + Math.random() * (b - a);
const blank = C.solved.map((c, i) => i % 9 === 4 ? c : -1);
const scramble = () => { let s = C.solved; for (let i = 0; i < 30; i++) s = C.turn(s, Math.random() * 18 | 0); return s; };
// 每面有自己的曝光和冷暖色偏，每格再加陰影
const photo = s => { const raw = []; for (let f = 0; f < 6; f++) { const ex = rnd(.55, 1.1), warm = rnd(-.2, .2), wb = [1 + warm, 1, 1 - warm];
  for (let i = 0; i < 9; i++) { const sh = rnd(.85, 1); raw.push(RGB[s[f * 9 + i]].map((v, c) => Math.min(255, v * ex * sh * wb[c] + 12 + rnd(-6, 6)))); } } return raw; };

test('不同光線下仍能認出六種顏色', () => {
  let ok = 0; for (let i = 0; i < 200; i++) { const s = scramble(); ok += E.guess(photo(s), blank).st.join() === s.join(); }
  assert.ok(ok >= 194, `200 次只對了 ${ok} 次`);
});
test('有兩面拍歪時會自動轉正', () => {
  let ok = 0; for (let i = 0; i < 100; i++) { const s = scramble(); ok += E.guess(E.spin(E.spin(photo(s), 1, 1), 4, 2), blank).st.join() === s.join(); }
  assert.ok(ok >= 95, `100 次只對了 ${ok} 次`);
});
