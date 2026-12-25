import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LAHZA_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'lahza-test-'));
process.env.LAHZA_CODES = 'Dilnoza opa:uzun-kod-12345,Jasur aka:boshqa-kod-678,Qisqa:123';
const {default: express} = await import('express');
const {lahza} = await import('../src/lahza/api.js');
const {applyEdit} = await import('../src/lahza/claude.js');
const {badSvg, validate} = await import('../src/lahza/validate.js');
const {costOf} = await import('../src/lahza/usage.js');
const {safe} = await import('../src/lahza/store.js');
const {TYPES} = await import('../../client/src/modules/lahza/movie/registry.js');
const COMPONENTS = fs.readFileSync(new URL('../../client/src/modules/lahza/movie/components.js', import.meta.url), 'utf8'); // JSX, Node import qilolmaydi

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g><circle cx="5" cy="5" r="4"/></g></svg>';
const empty = () => ({name: 'x', width: 1920, height: 1080, fps: 30, media: [], clips: [], tracks: [{id: 'v', name: 'V', kind: 'visual'}, {id: 'a', name: 'A', kind: 'audio'}]});

test('har klip turining chizuvchisi bor', () => {
  for (const k of Object.keys(TYPES)) if (!['solid', 'camera', 'video', 'image', 'audio'].includes(k)) assert.match(COMPONENTS, new RegExp(`\\b${k}: `), k);
});

test('Claude o\'zgarishi: qo\'shish, yangilash, surish, xatolar', () => {
  let p = applyEdit(empty(), {clips: [{id: 'q', track: 'v', type: 'svg', start: 0, dur: 30, props: {svg: SVG}}]});
  assert.deepEqual(validate('x', p, TYPES).errors, []);
  p = applyEdit(p, {shift: {from: 0, by: 10}, clips: [{id: 'q', props: {width: 99}}]});
  assert.equal(p.clips[0].start, 10); assert.equal(p.clips[0].props.width, 99); assert.equal(p.clips[0].props.svg, SVG);
  const errs = (clip) => validate('x', applyEdit(p, {clips: [{id: 'n', track: 'v', type: 'text', start: 100, dur: 10, ...clip}]}), TYPES).errors.length;
  assert.equal(errs({}), 0);
  assert.ok(errs({start: 15})); assert.ok(errs({type: 'yoq'})); assert.ok(errs({track: 'a'})); assert.ok(errs({props: {size: 'katta'}})); assert.ok(errs({in: {type: 'pop'}}));
  assert.ok(errs({type: 'svg', props: {keys: [{at: 0, x: 1}]}})); assert.ok(errs({type: 'audio', track: 'a', src: '/media/boshqa/f.mp3', srcDur: 10}));
  assert.equal(applyEdit(p, {remove: ['q']}).clips.length, 0);
  for (const bad of [null, {clips: 'x'}, {clips: [{}]}, {clips: [{id: 'a', props: []}]}, {shift: {from: 'a', by: 1}}]) assert.throws(() => applyEdit(p, bad), {code: 400});
});

test('svg: yaroqlisi o\'tadi, xavfli yoki chala yozilgani yo\'q', () => {
  assert.equal(badSvg(SVG), null); assert.equal(badSvg('<svg viewBox="0 0 1 1" xmlns="http://www.w3.org/2000/svg"><path d="M0 0" /></svg>'), null);
  for (const s of ['', '<svg></svg>', SVG.replace('<g>', '<script>1</script><g>'), SVG.replace('</g>', ''), SVG.replace('<g>', '<text>a</text><g>')]) assert.ok(badSvg(s), s);
});

test('tashqi manzillar loyihaga kirmaydi', () => {
  const p = (c) => ({clips: [{props: {}, ...c}]});
  assert.ok(safe(p({src: '/media/a/b.mp3'}))); assert.ok(safe(p({props: {bg: 'rgb(1, 2, 3)', text: 'url(\\x)'}})));
  for (const c of [{src: '@evil.uz/x'}, {src: '/media/../x'}, {src: 'http://x'}, {props: {bg: 'url(http://x)'}}, {props: {color: '\\75rl(x)'}}]) assert.ok(!safe(p(c)));
});

test('narx', () => {
  assert.equal(costOf('claude-opus-5-6', {input_tokens: 1e6, output_tokens: 1e6}), 24);
  assert.equal(costOf('claude-opus-5-6', {cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6}), 5.2);
});

test('kirish, egalik va ochiq fayllar', async (t) => {
  const app = express(); app.use('/api/lahza', lahza);
  const srv = app.listen(0); await new Promise((r) => srv.once('listening', r)); t.after(() => { srv.close(); srv.closeAllConnections(); });
  const at = `http://127.0.0.1:${srv.address().port}/api/lahza/`;
  const call = (p, cookie, method = 'GET', body) => fetch(at + p, {method, headers: cookie ? {cookie} : {}, body: body && JSON.stringify(body)});
  const enter = async (code) => (await call('login', null, 'POST', {code})).headers.get('set-cookie')?.split(';')[0];
  assert.equal((await call('projects')).status, 401);
  assert.equal((await call('login', null, 'POST', {code: '123'})).status, 403); // qisqa kod qabul qilinmaydi
  const a = await enter('uzun-kod-12345'), b = await enter('boshqa-kod-678');
  assert.equal((await call('me', a.replace('dilnoza-opa', 'jasur-aka'))).status, 401);
  const {id} = await (await call('projects', a, 'POST', {name: 'Barg', width: 1920, height: 1080})).json();
  assert.equal((await (await call('projects', a)).json()).length, 1); assert.equal((await (await call('projects', b)).json()).length, 0);
  for (const [p, m] of [[`projects/${id}`, 'GET'], [`projects/${id}`, 'PUT'], [`projects/${id}`, 'DELETE'], [`claude/${id}`, 'GET'], [`claude/${id}`, 'POST'], [`projects/${id}/copy`, 'POST'], [`projects/${id}/export`, 'POST'], [`ovoz/${id}`, 'POST']]) assert.equal((await call(p, b, m)).status, 404, `${m} ${p}`);
  for (const p of [`media/${id}/exports/..%2Fproject.json`, `media/${id}/..%2Fowner`, `media/${id}/exports`, 'media/..%2F..', 'library/..%2Fapi.js']) assert.notEqual((await call(p)).status, 200, p);
  assert.equal((await call('library/pop.wav')).status, 200);
  const {project, rev} = await (await call(`projects/${id}`, a)).json();
  assert.equal((await call(`projects/${id}`, a, 'PUT', {project: {...project, name: 'Yangi'}, rev})).status, 200);
  assert.equal((await call(`projects/${id}`, a, 'PUT', {project, rev})).status, 409);
  const {trash} = await (await call(`projects/${id}`, a, 'DELETE')).json();
  assert.equal((await call(`projects/${id}/restore`, b, 'POST', {trash})).status, 404);
  assert.equal((await call(`projects/${id}/restore`, a, 'POST', {trash})).status, 200);
  for (let i = 0; i < 10; i++) await call('login', null, 'POST', {code: 'xato'});
  assert.equal((await call('login', null, 'POST', {code: 'xato'})).status, 429);
});

test('asta so\'nish: klip o\'rtasida to\'liq ko\'rinadi, faqat oxirida yo\'qoladi', async () => {
  const {transition} = await import('../../client/src/modules/lahza/movie/anim.js');
  const at = (f) => transition({dur: 60, in: {type: 'none', dur: 0}, out: {type: 'fade', dur: 8}}, f, 1080).opacity;
  assert.deepEqual([at(0), at(30), at(56), at(60)], [1, 1, 0.5, 0]);
});

test('ovoz balandligi to\'g\'ri o\'lchanadi', async () => {
  const {execFileSync} = await import('node:child_process');
  const {lufs} = await import('../src/lahza/render.js');
  const make = (name, src) => { const f = path.join(process.env.LAHZA_DATA, name); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', src, '-t', '4', f]); return lufs(f); };
  const loud = await make('a.wav', 'sine=frequency=1000,volume=-6dB'), quiet = await make('b.wav', 'sine=frequency=1000,volume=-26dB');
  assert.ok(loud > -40 && loud < -10, String(loud)); assert.ok(Math.abs(loud - quiet - 20) < 1, `${loud} ${quiet}`);
  assert.ok(!(await make('c.wav', 'anullsrc') > -60)); // jim videoga tegilmaydi
});
