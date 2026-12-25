import test from 'node:test';
import assert from 'node:assert/strict';
import {clean, speak, timeWords} from '../src/lahza/ovoz.js';

test('matn diktorga tayyorlanadi', () => {
  assert.equal(clean('Harorat -5 daraja, 4.5 foiz [kuladi] 😀'), 'Harorat minus 5 daraja, 4,5 foiz');
  assert.equal(clean('12.05.2026 va 1.200.000, 2-sinf'), '12.05.2026 va 1.200.000, 2-sinf');
});
test('son bir necha so\'z bo\'lib o\'qilsa ham asl so\'z vaqti to\'g\'ri', () => {
  const w = timeWords('15 bola', ['<bos>', 'o', 'n', '<sp>', 'b', 'e', 'ʃ', '<sp>', 'b', 'o', 'l', 'a', '.', '<eos>'], Array(14).fill(1), 0, 1);
  assert.deepEqual(w, [{text: '15', from: 1, to: 7}, {text: 'bola', from: 8, to: 12}]);
});
test('model haqiqatan gapiradi', async () => {
  const r = await speak('Salom, bolalar! Bugun dars 9:30 da.');
  assert.ok(r.audio.length > 8000 && r.seconds > 2 && r.seconds < 8); assert.equal(r.words.length, 6);
  assert.ok(r.words.every((x, i) => x.to > x.from && (!i || x.from >= r.words[i - 1].from)));
  await assert.rejects(speak('😀'), {code: 400});
});
