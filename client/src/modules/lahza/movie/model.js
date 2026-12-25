// Loyiha modeli: toza funksiyalar, ekran ham, render ham, testlar ham shundan foydalanadi. Vaqt birligi — kadr.
// project = {name, width, height, fps, tracks: [{id, name, kind: 'visual'|'audio', hidden, muted, locked}] (tepadagi qatlam birinchi),
//            clips: [{id, track, type, start, dur, offset, srcDur?, x, y, scale, opacity, in, out, volume, props}], media: []}
export const uid = () => Math.random().toString(36).slice(2, 10);
export const end = (c) => c.start + c.dur;
export const projectEnd = (p) => Math.max(1, ...p.clips.map(end));
export const kindOf = (type) => (type === 'audio' ? 'audio' : 'visual');
const NONE = {type: 'none', dur: 0};
const sameTrack = (p, c, trackId) => p.clips.filter((o) => o.track === trackId && o.id !== c.id);
const hits = (a, b) => a.start < end(b) && b.start < end(a);
const locked = (p, c) => p.tracks.find((t) => t.id === c.track)?.locked;
const patch = (p, id, v) => ({...p, clips: p.clips.map((c) => (c.id === id ? {...c, ...v} : c))});

export const fits = (p, clip, trackId, ignore = []) =>
  sameTrack(p, clip, trackId).every((o) => ignore.includes(o.id) || !hits(o, clip));

/** Klipni qo'yadi: joy band bo'lsa shu turdagi bo'sh qatlamga, u ham bo'lmasa yangi qatlamga. Hech qachon ustma-ust tushmaydi. */
export function place(p, clip) {
  const kind = kindOf(clip.type);
  const i = p.tracks.findIndex((t) => t.id === clip.track);
  const ok = (t) => t && t.kind === kind && !t.locked && fits(p, clip, t.id);
  let track = ok(p.tracks[i]) ? p.tracks[i] : null;
  if (!track) {
    // avval eng yaqin qatlamlar
    const near = p.tracks.map((t, k) => [Math.abs(k - (i < 0 ? 0 : i)), t]).sort((a, b) => a[0] - b[0]);
    track = near.map((n) => n[1]).find(ok);
  }
  let tracks = p.tracks;
  if (!track) {
    track = {id: uid(), name: kind === 'audio' ? 'Ovoz' : 'Qatlam', kind};
    const at = kind === 'audio' ? tracks.length : Math.max(0, i);
    tracks = [...tracks.slice(0, at), track, ...tracks.slice(at)];
  }
  const next = {...clip, track: track.id};
  const exists = p.clips.some((c) => c.id === clip.id);
  return {...p, tracks, clips: exists ? p.clips.map((c) => (c.id === clip.id ? next : c)) : [...p.clips, next]};
}

/** Bir yoki bir nechta klipni suradi; bitta bo'lsa boshqa qatlamga ham o'tadi. */
export function move(p, ids, dx, trackId) {
  const moving = p.clips.filter((c) => ids.includes(c.id) && !locked(p, c));
  if (!moving.length) return p;
  const d = Math.max(dx, -Math.min(...moving.map((c) => c.start)));
  const rest = {...p, clips: p.clips.filter((c) => !moving.includes(c))};
  const order = new Map(p.clips.map((c, i) => [c.id, i]));
  const out = moving.reduce((acc, c) => place(acc, {...c, start: c.start + d, track: moving.length === 1 && trackId ? trackId : c.track}), rest);
  return {...out, clips: [...out.clips].sort((a, b) => order.get(a.id) - order.get(b.id))};
}

/** Chap yoki o'ng chetdan qisqartirish/uzaytirish: qo'shni klipga va manba uzunligiga taqaladi. */
export function trim(p, id, side, dx) {
  const c = p.clips.find((x) => x.id === id);
  if (!c || locked(p, c)) return p;
  const near = sameTrack(p, c, c.track);
  if (side === 'left') {
    const prev = Math.max(0, ...near.filter((o) => end(o) <= c.start).map(end));
    // Manbasi bor klip (video/ovoz) boshidan oldinga cho'zilmaydi; sahna esa faqat kesilgan qismini qaytaradi.
    const floor = c.srcDur || c.offset ? c.start - c.offset : 0;
    const start = Math.min(end(c) - 1, Math.max(prev, floor, c.start + dx));
    return patch(p, id, {start, dur: end(c) - start, offset: Math.max(0, c.offset + start - c.start)});
  }
  const next = Math.min(Infinity, ...near.filter((o) => o.start >= end(c)).map((o) => o.start));
  const max = Math.min(next - c.start, c.srcDur ? c.srcDur - c.offset : Infinity);
  return patch(p, id, {dur: Math.round(Math.max(1, Math.min(max, c.dur + dx)))});
}

/** Klip ichidagi animatsiyaning to'liq uzunligi. span — bo'lingan chap yarmida asl uzunlik saqlanadi, aks holda harakat tezlashib ketadi. */
export const spanOf = (c) => c.span ?? c.offset + c.dur;

const halves = (c, f) => [
  {...c, span: spanOf(c), dur: f - c.start, out: NONE, fadeOut: 0},
  {...c, id: uid(), start: f, dur: end(c) - f, offset: c.offset + f - c.start, in: NONE, fadeIn: 0},
];

/** Tanlangan kliplarni (bo'lmasa shu kadrdagi hammasini) ikkiga bo'ladi. */
export function split(p, f, ids = []) {
  const on = (c) => c.start < f && f < end(c) && !locked(p, c);
  const target = ids.length ? p.clips.filter((c) => ids.includes(c.id) && on(c)) : p.clips.filter(on);
  return target.length ? {...p, clips: p.clips.flatMap((c) => (target.includes(c) ? halves(c, f) : [c]))} : p;
}

export const remove = (p, ids) => ({...p, clips: p.clips.filter((c) => !ids.includes(c.id) || locked(p, c))});

/** [a, b) oralig'ini qulflanmagan HAMMA qatlamdan kesib, o'ng tomonni chapga suradi. */
export function cutRange(p, a, b) {
  if (b <= a) return p;
  const clips = p.clips.flatMap((c) => {
    if (locked(p, c) || end(c) <= a) return [c];
    if (c.start >= b) return [{...c, start: c.start - (b - a)}];
    const parts = [];
    if (c.start < a) parts.push(end(c) > a ? halves(c, a)[0] : c);
    if (end(c) > b) {
      const r = c.start < b ? halves(c, b)[1] : c;
      parts.push({...r, id: c.start < a ? r.id : c.id, start: a});
    }
    return parts;
  });
  return {...p, clips};
}

/** f kadridan boshlanadigan hamma klipni n kadrga o'ngga suradi (yangi sahnaga joy). */
export const openGap = (p, f, n) => ({...p, clips: p.clips.map((c) => (c.start >= f && !locked(p, c) ? {...c, start: c.start + n} : c))});

/** Nusxalarni asl kliplarning ketidan qo'yadi. */
export function duplicate(p, ids) {
  const src = p.clips.filter((c) => ids.includes(c.id));
  if (!src.length) return [p, []];
  const shift = Math.max(...src.map(end)) - Math.min(...src.map((c) => c.start));
  const fresh = src.map((c) => ({...structuredClone(c), id: uid(), start: c.start + shift}));
  return [fresh.reduce(place, p), fresh.map((c) => c.id)];
}

/** Magnit: nuqtani eng yaqin chegaraga tortadi. */
export function snap(value, points, limit) {
  let best = null;
  for (const q of points) if (Math.abs(q - value) <= limit && (best === null || Math.abs(q - value) < Math.abs(best - value))) best = q;
  return best;
}

export const timecode = (f, fps) => {
  const s = Math.floor(f / fps);
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 60))}:${two(s % 60)}:${two(Math.floor(f % fps))}`;
};
