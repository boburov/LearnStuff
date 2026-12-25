import fs from 'node:fs';
import path from 'node:path';
import {dirOf, LIB} from './store.js';

/** Chizma <img> ichida ochiladi: skript va tashqi fayl baribir ishlamaydi, shuning uchun ularni darrov xato deymiz. */
export function badSvg(s) {
  if (typeof s !== 'string' || !/^\s*<svg[\s>]/.test(s) || !/<\/svg>\s*$/.test(s)) return "svg <svg ...> bilan boshlanib </svg> bilan tugasin";
  if (!/^\s*<svg[^>]*\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s) || !/^\s*<svg[^>]*\sviewBox="[-\d. ]+"/.test(s)) return 'svg da xmlns va viewBox shart';
  if (/<(script|foreignObject|image|text|animate\w*|style)[\s>/]/i.test(s)) return "svg da script, foreignObject, image, style, text va animate ishlamaydi. Yozuv uchun text klip, harakat uchun keys";
  const open = []; for (const [, close, tag, self] of s.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][\w:]*)(?:\s(?:"[^"]*"|'[^']*'|[^>"'])*?)?(\/?)>/g)) { if (close) { if (open.pop() !== tag) return `svg da </${tag}> o'rnida emas`; } else if (!self) open.push(tag); }
  return open.length ? `svg da <${open.at(-1)}> yopilmagan` : null;
}
const int = (v, min) => Number.isInteger(v) && v >= min;
/** project.json ni tekshiradi. errors — chizib bo'lmaydi, warnings — ritm bo'yicha maslahat. */
export function validate(id, p, TYPES) {
  const errors = [], warnings = [], say = (c, m) => errors.push(`${c.id ?? '(id yo\'q)'} (${c.type}): ${m}`);
  if (!(p?.width > 0 && p?.height > 0) || p.fps !== 30 || !Array.isArray(p.tracks) || !Array.isArray(p.clips)) return {errors: ['width, height, fps: 30, tracks va clips bo\'lishi shart'], warnings};
  const tracks = new Map(p.tracks.map((t) => [t.id, t]));
  if (tracks.size !== p.tracks.length) errors.push('Qatlam id lari takrorlangan');
  for (const t of p.tracks) if (!['visual', 'audio'].includes(t.kind)) errors.push(`Qatlam ${t.id}: kind visual yoki audio bo'lsin`);
  const seen = new Set();
  for (const c of p.clips) {
    const t = TYPES[c.type], track = tracks.get(c.track);
    if (!c.id || seen.has(c.id)) say(c, 'id yo\'q yoki takrorlangan'); seen.add(c.id);
    if (!t) { say(c, 'bunday klip turi yo\'q'); continue; }
    if (!track) say(c, `"${c.track}" qatlami yo'q`); else if (track.kind !== (c.type === 'audio' ? 'audio' : 'visual')) say(c, `"${c.track}" qatlami turi mos emas`);
    if (!int(c.start, 0) || !int(c.dur, 1) || !int(c.offset, 0)) say(c, 'start, dur, offset butun kadr bo\'lsin');
    for (const k of ['x', 'y', 'scale', 'opacity', 'volume']) if (!Number.isFinite(c[k])) say(c, `${k} son bo'lsin`);
    if (c.volume < 0 || c.volume > 1) say(c, 'volume 0 dan 1 gacha');
    for (const k of ['in', 'out']) if (typeof c[k]?.type !== 'string' || !int(c[k].dur, 0)) say(c, `${k}: {type, dur} bo'lsin`);
    for (const [k, d] of Object.entries(t.defaults)) if (typeof c.props[k] !== typeof d || Array.isArray(c.props[k]) !== Array.isArray(d) || (typeof d === 'number' && !Number.isFinite(c.props[k]))) say(c, `props.${k} turi noto'g'ri (${Array.isArray(d) ? 'ro\'yxat' : typeof d} kerak)`);
    for (const f of t.fields) if (f.kind === 'rows' && Array.isArray(c.props[f.key])) for (const [k, , kind] of f.cols) if (c.props[f.key].some((r) => typeof r?.[k] !== (kind === 'number' ? 'number' : 'string'))) say(c, `props.${f.key} qatorlarida "${k}" ${kind === 'number' ? 'son' : 'matn'} bo'lsin`);
    if (c.type === 'svg') { const bad = badSvg(c.props.svg); if (bad) say(c, bad); }
    if (['audio', 'video', 'image'].includes(c.type)) {
      const m = /^\/(library|media)\/(.+)$/.exec(c.src ?? ''), rel = m && path.posix.normalize(m[2]);
      const file = m && (m[1] === 'library' ? path.join(LIB, rel) : rel.startsWith(`${id}/`) && path.join(dirOf(id), 'media', rel.slice(id.length + 1)));
      if (!file || rel.startsWith('..') || !fs.existsSync(file)) say(c, `fayl topilmadi: ${c.src}`);
      if (c.type !== 'image' && (!int(c.srcDur, 1) || c.offset + c.dur > c.srcDur)) say(c, 'offset + dur manba uzunligidan (srcDur) oshmasin');
    }
  }
  const sorted = [...p.clips].sort((a, b) => a.start - b.start);
  const last = new Map();
  for (const c of sorted) { const b = last.get(c.track); if (b && c.start < b.start + b.dur) errors.push(`${b.id} va ${c.id} "${c.track}" qatlamida ustma-ust (${c.start}-kadr)`); if (!b || c.start + c.dur > b.start + b.dur) last.set(c.track, c); }
  if (!errors.length && p.clips.length) {
    const end = Math.max(...p.clips.map((c) => c.start + c.dur)), ev = new Set([0, end]);
    for (const c of p.clips) {
      if (c.type === 'audio' || c.type === 'camera') continue;
      ev.add(c.start); ev.add(c.start + c.dur); if (c.type === 'video') for (let f = c.start; f < c.start + c.dur; f += 15) ev.add(f);
      for (const d of TYPES[c.type].fields) if (d.kind === 'time') { const f = c.start - c.offset + (c.props[d.key] ?? 0); if (f > c.start && f < c.start + c.dur) ev.add(f); }
      if (c.props.pulse) for (let f = c.start + c.props.pulse; f < c.start + c.dur; f += c.props.pulse) ev.add(f);
    }
    const s = [...ev].sort((a, b) => a - b);
    s.forEach((f, i) => { if (i && f - s[i - 1] > 30) warnings.push(`${s[i - 1]}-${f} kadr (${((f - s[i - 1]) / 30).toFixed(1)} s) yangi voqea yo'q`); });
  }
  return {errors, warnings};
}
