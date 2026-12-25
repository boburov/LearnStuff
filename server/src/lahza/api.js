// Lahza API: /api/lahza/*. Media, effektlar va tayyor videolar havola bo'yicha ochiq (id topib bo'lmaydigan), qolgani kirish kodi bilan.
import {execFile} from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {promisify} from 'node:util';
import {login, logout, userOf} from './auth.js';
import {ask, forget, reset, stop, stream} from './claude.js';
import {narrate, speak} from './ovoz.js';
import {probe} from './probe.js';
import {exportVideo, jobs} from './render.js';
import {create, DIR, dirOf, fail, LIB, list, load, own, save, slug} from './store.js';

const run = promisify(execFile), MAX = 100e6;
const MIME = {mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif'};
const ext = (n) => path.extname(n).slice(1).toLowerCase();

const body = async (req) => {
  let s = ''; req.setEncoding('utf8');
  for await (const c of req) { s += c; if (s.length > 4e6) throw fail(413, 'Loyiha juda katta'); }
  try { return JSON.parse(s || '{}') ?? {}; } catch { throw fail(400, "Noto'g'ri so'rov"); }
};

async function upload(req, id, rawName) {
  const media = path.join(dirOf(id), 'media');
    const e = ext(rawName), type = MIME[e]?.split('/')[0];
  if (!type) throw fail(415, `.${e} formati qo'llanmaydi`);
  const name = `${slug(path.basename(rawName, path.extname(rawName)))}-${Date.now().toString(36)}.${e}`;
  const file = path.join(media, name);
  await fsp.mkdir(media, {recursive: true});
  try {
    let n = 0;
    await pipeline(req, async function* (src) { for await (const c of src) { if ((n += c.length) > MAX) throw fail(413, 'Fayl 100 MB dan katta'); yield c; } }, fs.createWriteStream(file));
    const info = type === 'image' ? {} : await probe(file);
    const item = {id: name, kind: type, name: rawName, src: `/media/${id}/${name}`, ...info};
    if (type === 'video') { // timeline uchun kadrlar tasmasi
      const every = Math.max(1, info.seconds / 40);
      await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `fps=1/${every},scale=-2:80,tile=${Math.max(1, Math.ceil(info.seconds / every))}x1`, '-frames:v', '1', file + '.jpg']);
      item.strip = item.src + '.jpg';
    }
    return item;
  } catch (err) {
    await fsp.rm(file, {force: true});
    throw err.http ? err : fail(422, "Faylni o'qib bo'lmadi, u buzilgan bo'lishi mumkin");
  }
}

async function sendFile(req, res, file) {
  const st = await fsp.stat(file).catch(() => null);
  if (!st?.isFile()) throw fail(404, 'Fayl topilmadi');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let a = 0, b = st.size - 1;
  if (m && (m[1] || m[2])) { a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]); b = m[1] && m[2] ? Math.min(+m[2], b) : b; }
  if (a > b) { res.writeHead(416, {'content-range': `bytes */${st.size}`}); return res.end(); }
  res.writeHead(m ? 206 : 200, {'content-type': MIME[ext(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=86400',
    ...(m && {'content-range': `bytes ${a}-${b}/${st.size}`})});
  if (req.method === 'HEAD') return res.end();
  await pipeline(fs.createReadStream(file, {start: a, end: b}), res).catch(() => {}); // brauzer o'rtada uzishi normal
}

async function route(req, res) {
  const url = new URL(req.url, 'http://x'), m = req.method;
  let p; try { p = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { throw fail(400, "Noto'g'ri yo'l"); }
  const [what, id, sub] = p, json = (v, code = 200) => res.status(code).json(v);
  // Ochiq fayllar: faqat fayl nomi olinadi, papkadan chiqib bo'lmaydi.
  if (what === 'library' && id) return sendFile(req, res, path.join(LIB, path.basename(id)));
  if (what === 'media') return sendFile(req, res, path.join(dirOf(id), sub === 'exports' && p[3] ? 'exports' : 'media', path.basename(p.at(-1))));
  if (what === 'login' && m === 'POST') return json(login(req, res, (await body(req)).code));
  if (what === 'logout' && m === 'POST') return json(logout(req, res));

  const user = userOf(req);
  if (what === 'me') return json({name: user.name});
  if (what === 'library') return json(JSON.parse(await fsp.readFile(path.join(LIB, 'index.json'), 'utf8')));
  if (what === 'exports') { const j = jobs.get(id); if (!j) throw fail(404, 'Topilmadi'); await own(dirOf(j.project), user.id); return json(j); }
  if (what === 'ovoz' && m === 'GET') { // qo'shishdan oldin tinglab ko'rish
    const {audio} = await speak((url.searchParams.get('text') ?? '').slice(0, 600), Number(url.searchParams.get('speed') ?? 1));
    res.writeHead(200, {'content-type': 'audio/mpeg', 'content-length': audio.length}); return res.end(audio);
  }
  if (what === 'projects' && !id) {
    if (m === 'GET') return json(await list(user.id));
    if (m === 'POST') {
      const b = await body(req), t = (tid, name, kind) => ({id: tid, name, kind});
      return json({id: await create(user.id, {name: String(b.name || 'Yangi video').slice(0, 60), width: b.width, height: b.height, fps: 30,
        tracks: [t('matn', 'Matn', 'visual'), t('sahna', 'Sahna', 'visual'), t('fon', 'Fon', 'visual'), t('diktor', 'Diktor', 'audio'), t('effekt', 'Effekt', 'audio')], clips: [], media: []})}, 201);
    }
  }
  if (what === 'projects' && sub === 'restore' && m === 'POST') {
    const {trash} = await body(req), from = path.join(DIR, '.trash', String(trash));
    if (!/^[a-z0-9-]+__\d+$/.test(trash ?? '') || !trash.startsWith(id + '__') || fs.existsSync(dirOf(id))) throw fail(400, "Qaytarib bo'lmadi");
    await own(from, user.id); await fsp.rename(from, dirOf(id)); return json({id});
  }

  await own(dirOf(id), user.id); // shu yerdan pasti faqat o'z loyihasi
  if (what === 'ovoz' && m === 'POST') return json(await narrate(id, await body(req)), 201);
  if (what === 'claude') {
    if (m === 'GET') return stream(id, user.id, req, res);
    if (sub === 'reset' && m === 'POST') return json(reset(id) ?? {});
    if (m === 'POST') return json(await ask(id, user.id, await body(req)), 202);
    if (m === 'DELETE') return json(stop(id) ?? {});
  }
  if (what !== 'projects') throw fail(404, 'Topilmadi');
  if (!sub && m === 'GET') return json(await load(id));
  if (!sub && m === 'PUT') { const b = await body(req); return json({rev: await save(id, b.project, b.rev)}); }
  if (!sub && m === 'DELETE') { // o'chirilmaydi, savatga ko'chadi
    await fsp.mkdir(path.join(DIR, '.trash'), {recursive: true}); forget(id);
    const trash = `${id}__${Date.now()}`; await fsp.rename(dirOf(id), path.join(DIR, '.trash', trash)); return json({trash});
  }
  if (sub === 'copy' && m === 'POST') {
    const {project} = await load(id), name = `${project.name} (nusxa)`.slice(0, 60), pid = await create(user.id, {...project, name, clips: []});
    await fsp.cp(path.join(dirOf(id), 'media'), path.join(dirOf(pid), 'media'), {recursive: true});
    await save(pid, JSON.parse(JSON.stringify({...project, name}).replaceAll(`/media/${id}/`, `/media/${pid}/`)));
    return json({id: pid}, 201);
  }
  if (sub === 'media' && m === 'POST') return json(await upload(req, id, path.basename(url.searchParams.get('name') ?? '')), 201);
  if (sub === 'export' && m === 'POST') return json(await exportVideo(id), 202);
  throw fail(404, 'Topilmadi');
}

export const lahza = (req, res) => route(req, res).catch((e) => {
  if (!e.http) console.error('[lahza]', e);
  if (res.headersSent) return res.destroy();
  res.status(e.http ? e.code : 500).json({error: e.http ? e.message : "Serverda xato chiqdi. Birozdan keyin qayta urinib ko'ring."});
});
