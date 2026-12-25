// Remotion: Movie.jsx bir marta yig'iladi, keyin eksport ham, Claude ko'radigan kadrlar ham shundan chiziladi.
import {execFile, spawn} from 'node:child_process';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {projectEnd} from '../../../client/src/modules/lahza/movie/model.js';
import {probe} from './probe.js';
import {dirOf, fail, load} from './store.js';

const run = promisify(execFile), base = `http://127.0.0.1:${process.env.PORT || 3001}/api/lahza`;
// Tayyor Chrome/Chromium bo'lsa shu ishlaydi; aks holda Remotion birinchi safar o'zinikini (140 MB) yuklaydi.
const chrome = process.env.LAHZA_CHROME ? {browserExecutable: process.env.LAHZA_CHROME, chromeMode: 'chrome-for-testing'} : {};
let built;
const site = () => (built ??= import('@remotion/bundler').then(({bundle}) => bundle({entryPoint: path.resolve(import.meta.dirname, '../../../client/src/modules/lahza/movie/index.jsx')})).catch((e) => { built = null; throw e; }));

let line = Promise.resolve(); // bir vaqtda bitta brauzer: server xotirasi to'lib qolmasin
const queue = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; };

/** Tanlangan kadrlar bitta JPEG'da, chapdan o'ngga. */
export const stills = (project, frames) => queue(async () => {
  const {openBrowser, renderStill, selectComposition} = await import('@remotion/renderer');
  const serveUrl = await site(), dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'lahza-')), inputProps = {project, base};
  const browser = await openBrowser('chrome', chrome);
  try {
    const composition = await selectComposition({serveUrl, id: 'Movie', inputProps, puppeteerInstance: browser, ...chrome});
    for (const [i, frame] of frames.entries()) await renderStill({serveUrl, composition, inputProps, frame, output: path.join(dir, `${String(i).padStart(2, '0')}.png`), scale: 720 / Math.max(project.width, project.height), puppeteerInstance: browser, ...chrome});
    const cols = Math.min(project.width > project.height ? 2 : 4, frames.length), out = path.join(dir, 'out.jpg');
    await run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, '%02d.png'), '-vf', `tile=${cols}x${Math.ceil(frames.length / cols)}:padding=12:color=gray`, '-frames:v', '1', '-q:v', '4', out]);
    return await fsp.readFile(out);
  } finally { await browser.close({silent: true}); await fsp.rm(dir, {recursive: true, force: true}); }
});

// ebur128 emas: serverdagi ffmpeg 5.1 undan 0.0 qaytarib, ovozni butunlay o'chirib yuborgan edi.
export const lufs = (file) => new Promise((ok, no) => {
  const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-']); let e = '';
  p.stderr.on('data', (d) => (e += d)); p.on('error', no); p.on('close', () => ok(Number(/"input_i"\s*:\s*"([^"]+)"/.exec(e)?.[1])));
});
/** Ovozni -14 LUFS ga keltiradi (YouTube me'yori), cho'qqini cheklaydi. Jim videoga tegmaydi. */
async function master(from, to) {
  const tmp = from + '.wav';
  const now = (await probe(from)).hasAudio ? await lufs(from) : -99;
  if (!(now > -60)) return fsp.rename(from, to);
  let gain = -14 - now;
  for (let i = 0; i < 4; i++) {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vn', '-af', `volume=${gain}dB,aresample=192000,alimiter=limit=0.77:attack=2:release=60:level=false,aresample=48000`, '-c:a', 'pcm_s24le', tmp]);
    const d = -14 - (await lufs(tmp));
    if (Math.abs(d) < 0.3) break;
    gain += d;
  }
  await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', to]);
  await Promise.all([fsp.rm(tmp), fsp.rm(from)]);
}

export const jobs = new Map();
export async function exportVideo(id) {
  if ([...jobs.values()].some((j) => j.state === 'run' && j.project === id)) throw fail(409, 'Bu video hozir tayyorlanyapti');
  const {project} = await load(id);
  if (!project.clips.length) throw fail(400, "Loyiha bo'sh");
  if (projectEnd(project) > 30 * 60 * 10) throw fail(400, 'Video 10 daqiqadan oshmasin');
  const key = Date.now().toString(36), job = {id: key, project: id, state: 'run', progress: 0, step: 'Navbatda'};
  jobs.set(key, job); if (jobs.size > 100) jobs.delete(jobs.keys().next().value);
  queue(async () => {
    job.step = 'Tayyorlanmoqda';
    const {renderMedia, selectComposition} = await import('@remotion/renderer'), serveUrl = await site();
    const out = path.join(dirOf(id), 'exports'), name = `${key}.mp4`, raw = path.join(out, `.${name}.tmp.mp4`), inputProps = {project, base};
    await fsp.mkdir(out, {recursive: true});
    try {
      const composition = await selectComposition({serveUrl, id: 'Movie', inputProps, ...chrome});
      job.step = 'Kadrlar chizilmoqda';
      await renderMedia({serveUrl, composition, inputProps, codec: 'h264', crf: 18, ...chrome, outputLocation: raw, onProgress: ({progress}) => (job.progress = progress * 0.94)});
      job.step = 'Ovoz sozlanmoqda';
      await master(raw, path.join(out, name));
    } finally { await fsp.rm(raw, {force: true}); }
    Object.assign(job, {state: 'done', progress: 1, url: `/api/lahza/media/${id}/exports/${name}`});
  }).catch((e) => { console.error('[eksport]', e); Object.assign(job, {state: 'error', error: 'Video chiqmadi. Qayta urinib ko\'ring.'}); });
  return job;
}
