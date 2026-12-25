import test from 'node:test';
import assert from 'node:assert/strict';
import {cutRange, duplicate, end, move, openGap, place, remove, snap, spanOf, split, timecode, trim} from '../../client/src/modules/lahza/movie/model.js';

const clip = (id, track, start, dur, more = {}) => ({id, track, type: 'text', start, dur, offset: 0, in: {type: 'pop', dur: 8}, out: {type: 'fade', dur: 8}, ...more});
const P = (clips, tracks = [{id: 'v1', kind: 'visual'}, {id: 'v2', kind: 'visual'}, {id: 'a1', kind: 'audio'}]) => ({tracks, clips});
const get = (p, id) => p.clips.find((c) => c.id === id);
const noOverlap = (p) => p.clips.forEach((a) => p.clips.forEach((b) => a.id !== b.id && a.track === b.track && assert.ok(a.start >= end(b) || b.start >= end(a), `${a.id}/${b.id} ustma-ust`)));

test('bo\'lish: ikkinchi yarmi davomidan boshlanadi va kirish effekti takrorlanmaydi', () => {
  const p = split(P([clip('a', 'v1', 10, 20)]), 15);
  assert.equal(p.clips.length, 2);
  const [l, r] = p.clips;
  assert.deepEqual([l.start, l.dur, l.offset, r.start, r.dur, r.offset], [10, 5, 0, 15, 15, 5]);
  assert.equal(r.in.type, 'none'); assert.equal(l.out.type, 'none'); assert.equal(l.in.type, 'pop'); assert.equal(r.out.type, 'fade');
  assert.equal(split(P([clip('a', 'v1', 10, 20)]), 10).clips.length, 1);
  assert.deepEqual([spanOf(l), spanOf(r)], [20, 20]); // ichki animatsiya tezligi o'zgarmaydi
});

test('oraliqni kesish: ichidagi yo\'qoladi, kesishgani qisqaradi, o\'ngdagisi suriladi', () => {
  const p = cutRange(P([clip('keng', 'v1', 0, 100), clip('ichida', 'v2', 22, 5), clip('ong', 'v2', 50, 10), clip('chap', 'v2', 0, 10), clip('kesik', 'a1', 25, 15)]), 20, 30);
  assert.equal(get(p, 'ichida'), undefined);
  assert.equal(get(p, 'ong').start, 40);
  assert.deepEqual(get(p, 'chap'), clip('chap', 'v2', 0, 10));
  assert.deepEqual([get(p, 'kesik').start, get(p, 'kesik').dur, get(p, 'kesik').offset], [20, 10, 5]);
  const wide = p.clips.filter((c) => c.track === 'v1');
  assert.deepEqual(wide.map((c) => [c.start, c.dur, c.offset]), [[0, 20, 0], [20, 70, 30]]);
  noOverlap(p);
});

test('qulflangan qatlamga hech narsa tegmaydi', () => {
  const p = P([clip('a', 'v1', 0, 50)], [{id: 'v1', kind: 'visual', locked: true}]);
  for (const q of [cutRange(p, 10, 20), split(p, 25), remove(p, ['a']), move(p, ['a'], 10), trim(p, 'a', 'right', -5)]) assert.deepEqual(q.clips, p.clips);
});

test('surish: joy band bo\'lsa boshqa qatlamga o\'tadi, hech qachon ustma-ust emas', () => {
  let p = P([clip('a', 'v1', 0, 10), clip('b', 'v1', 10, 10), clip('c', 'v2', 0, 30)]);
  p = move(p, ['a'], 5);
  assert.equal(p.tracks.length, 4);
  assert.equal(get(p, 'a').start, 5);
  noOverlap(p);
  assert.equal(get(move(p, ['a'], -99), 'a').start, 0);
});

test('ovoz faqat ovoz qatlamiga tushadi', () => {
  const p = place(P([]), clip('s', 'v1', 0, 10, {type: 'audio'}));
  assert.equal(get(p, 's').track, 'a1');
});

test('qisqartirish qo\'shniga va manba uzunligiga taqaladi', () => {
  const p = P([clip('a', 'v1', 0, 10), clip('b', 'v1', 20, 10, {offset: 4, srcDur: 16})]);
  assert.equal(get(trim(p, 'a', 'right', 99), 'a').dur, 20);
  assert.equal(get(trim(p, 'b', 'right', 99), 'b').dur, 12);
  const l = get(trim(p, 'b', 'left', -99), 'b');
  assert.deepEqual([l.start, l.dur, l.offset], [16, 14, 0]);
  assert.equal(get(trim(p, 'a', 'right', -99), 'a').dur, 1);
});

test('joy ochish: faqat keyingi kliplar suriladi', () => {
  assert.deepEqual(openGap(P([clip('a', 'v1', 0, 30), clip('b', 'v1', 30, 10), clip('c', 'v2', 10, 40)]), 30, 15).clips.map((c) => [c.start, c.dur]), [[0, 30], [45, 10], [10, 40]]);
});

test('nusxa, magnit, vaqt kodi', () => {
  const [p, ids] = duplicate(P([clip('a', 'v1', 0, 10)]), ['a']);
  assert.equal(get(p, ids[0]).start, 10);
  assert.equal(snap(13, [10, 15, 30], 3), 15); assert.equal(snap(13, [30], 3), null);
  assert.equal(timecode(95, 30), '00:03:05');
});

test('tarix: ketma-ket yozish bitta qadam, surish faqat qo\'yib yuborilganda yoziladi', async () => {
  const {reduce} = await import('../../client/src/modules/lahza/app/state.js');
  let s = reduce({}, {t: 'load', p: 1});
  s = reduce(s, {t: 'set', fn: () => 2, key: 'a', at: 0}); s = reduce(s, {t: 'set', fn: () => 3, key: 'a', at: 100});
  assert.equal(s.past.length, 1); s = reduce(s, {t: 'undo'}); assert.equal(s.now, 1); s = reduce(s, {t: 'redo'}); assert.equal(s.now, 3);
  s = reduce(reduce(s, {t: 'live', p: 8}), {t: 'live', p: 9}); assert.equal(s.past.length, 1);
  assert.equal(reduce(s, {t: 'drop'}).now, 3); s = reduce(s, {t: 'commit'}); assert.equal(s.past.length, 2); assert.equal(reduce(s, {t: 'undo'}).now, 3);
});
