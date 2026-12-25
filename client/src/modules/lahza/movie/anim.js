import {Easing, interpolate, spring} from 'remotion';
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.76, 0, 0.24, 1);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};
export const ramp = (f, a, b, from = 0, to = 1, easing = out) => (b <= a ? (f >= b ? to : from) : interpolate(f, [a, b], [from, to], {...clamp, easing}));
export const pop = (f, at = 0, damping = 15) => spring({frame: f - at, fps: 30, config: {damping, stiffness: 190, mass: 0.7}});
export const bump = (f, at, size, decay = 4) => (f >= at ? size * Math.exp(-(f - at) / decay) : 0);
export const lin = Easing.linear;
export const money = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Kirish va chiqish effektlari. t: 0 → 1 (chiqishda 1 → 0 tomon emas, "qancha ketdi").
export const ENTER = {none: "Yo'q", fade: 'Asta paydo', pop: 'Sakrab', rise: 'Pastdan', mask: 'Niqobdan', whip: 'Tez otilib', sheet: 'Karta bo\'lib'};
export const EXIT = {none: "Yo'q", fade: "Asta so'nish", fall: 'Pastga tushish', lift: 'Tepaga ketish', whip: 'Tez otilib'};

/** Klipning shu kadrdagi kirish/chiqish holati. inner — elementning o'zi, canvas — butun kadr bo'yicha siljish. */
export function transition(clip, f, height) {
  const a = clip.in ?? {}, z = clip.out ?? {};
  const s = {opacity: 1, y: 0, scale: 1, mask: 0, canvasY: 0, blur: 0};
  const left = clip.dur - f;
  if (a.type === 'fade') s.opacity *= ramp(f, 0, a.dur);
  if (a.type === 'pop') { s.scale *= 0.6 + 0.4 * pop(f); s.opacity *= ramp(f, 0, 3); }
  if (a.type === 'rise') { s.y += (1 - pop(f, 0, 18)) * 60; s.opacity *= ramp(f, 0, 5); }
  if (a.type === 'sheet') { s.y += (1 - pop(f, 0, 17)) * 420; s.opacity *= ramp(f, -1, 2); }
  if (a.type === 'mask') s.mask = 1 - ramp(f, 0, a.dur);
  if (z.type === 'fade') s.opacity *= ramp(left, 0, z.dur, 0, 1, lin);
  // "Otilib" o'tish: bitta egri chiziqning ikki yarmi, kesish joyi eng tez kadrga tushadi.
  const whip = (d, dur) => inOut(Math.min(1, Math.max(0, d / (dur * 2))));
  if (a.type === 'whip' && f < a.dur) { s.canvasY = height * (1 - whip(f + a.dur, a.dur)); s.blur = height * (whip(f + a.dur + 0.5, a.dur) - whip(f + a.dur - 0.5, a.dur)); }
  if (z.type === 'whip' && left <= z.dur) { const d = z.dur - left; s.canvasY = -height * whip(d, z.dur); s.blur = height * (whip(d + 0.5, z.dur) - whip(d - 0.5, z.dur)); }
  const gone = left < z.dur ? ((z.dur - left) / z.dur) ** 3 : 0;
  if (z.type === 'fall') { s.y += gone * 260; s.opacity *= 1 - gone; }
  if (z.type === 'lift') { s.y -= gone * 200; s.opacity *= 1 - gone; }
  s.blur = Math.min(46, s.blur * 0.1);
  return s;
}
