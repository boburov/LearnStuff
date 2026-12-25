// Ovoz TTS v1 (OvozAI, Apache-2.0): bepul o'zbekcha diktor, serverning o'zida. Model: models/ovoz-tts-v1/
import {execFile} from 'node:child_process';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {dirOf} from './store.js';
import {MAX_TOKENS, normalizeText, phonemize, splitSentences} from './models/ovoz-tts-v1/uz-frontend.mjs';

const RATE = 24000, HOP = 256, PAUSE = 0.22;
const bad = (code, m) => Object.assign(new Error(m), {code, http: true});
let loaded;
const model = () => (loaded ??= import('onnxruntime-node').then(async (ort) => ({ort, session: await ort.InferenceSession.create(path.join(import.meta.dirname, 'models/ovoz-tts-v1/ovoz-tts-v1.onnx'), {intraOpNumThreads: 2})}))
  .catch((e) => { loaded = null; console.error('[ovoz]', e); throw bad(500, 'Diktor modeli ochilmadi. Serverda npm install qiling.'); }));

/** Model bilmaydigan yozuvlarni o'qiladigan qiladi: 4.5 → 4,5; −5 → minus 5; [kuladi] kabi ko'rsatma va emojilar tushib qoladi. */
export const clean = (t) => t.replace(/\[[^\]\n]*\]/g, ' ').replace(/\p{Extended_Pictographic}️?/gu, ' ').replace(/(\d)\.(?=\d{1,2}(?!\d|[.-]))/g, '$1,').replace(/(^|\s)[-−–](?=\d)/g, '$1minus ').replace(/[ \t]+/g, ' ').trim();

// Bir gap 512 belgidan oshsa, vergul yoki so'z oralig'idan bo'linadi.
function parts(s) {
  let p; try { p = phonemize(s); } catch { if (/[\p{L}\d]/u.test(s)) throw bad(400, `Bu joyini o'qib bo'lmadi: "${s.slice(0, 60)}"`); return []; }
  if (p.ids.length <= MAX_TOKENS - 12) return [{text: s, ...p}];
  const mid = s.length / 2, cuts = [...s.matchAll(/[,;:]\s|\s/g)].map((m) => ({at: m.index + m[0].length, w: Math.abs(m.index - mid) + (m[0].length > 1 ? 0 : s.length / 6)})).sort((a, b) => a.w - b.w);
  if (!cuts.length) throw bad(400, 'Matnda juda uzun so\'z bor');
  return [...parts(s.slice(0, cuts[0].at).trim()), ...parts(s.slice(cuts[0].at).trim())];
}

/** Model har tovush uchun bergan uzunlikdan asl matndagi so'zlar vaqtini topadi. */
export function timeWords(text, symbols, frames, at, sec = HOP / RATE) {
  const spans = []; let t = at, cur = null;
  symbols.forEach((s, i) => {
    const d = frames[i] * sec;
    if (s === '<sp>' || s === '<bos>' || s === '<eos>') cur = null;
    else if (!/^[,.?!;:"()—…]$/.test(s)) { if (!cur) spans.push(cur = {from: t, to: t}); cur.to = t + d; }
    t += d;
  });
  const words = text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
  const counts = words.map((w) => { try { return phonemize(w).symbols.filter((s) => s === '<sp>').length + 1; } catch { return 1; } });
  const total = counts.reduce((a, b) => a + b, 0);
  if (!spans.length) return [];
  let k = 0;
  return words.map((w, i) => { // son bir necha so'z bo'lib o'qiladi; hisob mos kelmasa ulushiga qarab bo'linadi
    const a = Math.min(spans.length - 1, Math.floor((k / total) * spans.length)); k += counts[i];
    const b = Math.max(a, Math.min(spans.length, Math.round((k / total) * spans.length)) - 1);
    return {text: w, from: spans[a].from, to: spans[b].to};
  });
}

/** Matn → mp3, uzunligi va so'z vaqtlari. */
export async function speak(text, speed = 1) {
  text = clean(String(text ?? '').slice(0, 10001));
  if (!text) throw bad(400, 'Matnni yozing');
  if (text.length > 10000) throw bad(400, 'Bir martada 10 000 belgigacha');
  if (!(speed >= 0.7 && speed <= 1.2)) throw bad(400, 'Tezlik 0,7 dan 1,2 gacha');
  const {ort, session} = await model(), one = [1];
  const int = (v) => new ort.Tensor('int64', BigInt64Array.from(v, BigInt), [1, v.length]), num = (v) => new ort.Tensor('float32', Float32Array.of(v), one);
  const pcm = [], words = []; let at = 0;
  const push = (x) => { pcm.push(x); at += x.length / RATE; };
  for (const line of text.split(/\n+/)) {
    for (const p of splitSentences(line).flatMap(parts)) {
      const r = await session.run({tokens: int(p.ids), stress: int(p.stress), voice: new ort.Tensor('int64', BigInt64Array.of(0n), one), speed: num(speed), pitch_shift: num(0), pitch_range: num(1)});
      words.push(...timeWords(p.text, p.symbols, Array.from(r.durations.data, Number), at)); push(r.audio.data); push(new Float32Array(Math.round(RATE * PAUSE)));
    }
    push(new Float32Array(Math.round(RATE * PAUSE))); // yangi qator — uzunroq pauza
  }
  if (!words.length) throw bad(400, 'O\'qiladigan matn topilmadi');
  const raw = Buffer.concat(pcm.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)));
  const audio = await new Promise((ok, no) => {
    const p = execFile('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-ar', '48000', '-b:a', '128k', '-f', 'mp3', '-'], {encoding: 'buffer', maxBuffer: 2e8}, (e, out) => (e ? no(e) : ok(out)));
    p.stdin.on('error', () => {}).end(raw);
  });
  return {audio, seconds: at, words};
}

export async function narrate(id, {text, speed}) {
  const {audio, seconds, words} = await speak(text, speed);
  const media = path.join(dirOf(id), 'media'), slug = normalizeText(text.slice(0, 60)).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'matn', name = `diktor-${slug}-${Date.now().toString(36)}.mp3`;
  await fsp.mkdir(media, {recursive: true}); await fsp.writeFile(path.join(media, name), audio);
  return {id: name, kind: 'audio', name: text.trim().slice(0, 40), src: `/media/${id}/${name}`, seconds, made: 'speech', cost: 0, words};
}
