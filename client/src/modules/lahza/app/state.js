import {useCallback, useMemo, useReducer, useSyncExternalStore} from 'react';

// Loyiha tarixi. "key" bir xil bo'lgan ketma-ket o'zgarishlar (matn yozish, surgichni tortish) bitta undo qadamiga yig'iladi.
const MERGE_MS = 900;
export function reduce(s, a) {
  if (a.t === 'load') return {now: a.p, past: [], next: [], key: null, at: 0, base: null};
  if (a.t === 'live') return {...s, base: s.base ?? s.now, now: a.p};
  if (a.t === 'drop') return s.base ? {...s, now: s.base, base: null} : s;
  if (a.t === 'commit') return s.base ? (s.base === s.now ? {...s, base: null} : {...s, past: [...s.past.slice(-199), s.base], next: [], base: null, key: null}) : s;
  if (a.t === 'set') {
    const p = a.fn(s.now);
    if (p === s.now) return s;
    const merge = a.key && a.key === s.key && a.at - s.at < MERGE_MS;
    return {...s, now: p, past: merge ? s.past : [...s.past.slice(-199), s.now], next: [], key: a.key ?? null, at: a.at};
  }
  if (a.t === 'undo' && s.past.length) return {...s, now: s.past.at(-1), past: s.past.slice(0, -1), next: [s.now, ...s.next], key: null};
  if (a.t === 'redo' && s.next.length) return {...s, now: s.next[0], past: [...s.past, s.now], next: s.next.slice(1), key: null};
  return s;
}
export function useHistory() {
  const [s, send] = useReducer(reduce, {now: null, past: [], next: [], base: null});
  const set = useCallback((fn, key) => send({t: 'set', fn, key, at: Date.now()}), []);
  const act = useMemo(() => Object.fromEntries(['undo', 'redo', 'commit', 'drop'].map((t) => [t, () => send({t})])), []);
  const load = useCallback((p) => send({t: 'load', p}), []);
  const live = useCallback((p) => send({t: 'live', p}), []);
  return {project: s.now, set, load, live, ...act, canUndo: !!s.past?.length, canRedo: !!s.next?.length, dragging: !!s.base};
}

// Joriy kadr React holatidan tashqarida: ijro paytida butun oyna emas, faqat ko'rsatkich qayta chiziladi.
export function makeClock() {
  let frame = 0; const subs = new Set();
  return {get: () => frame, set: (f) => { if (f !== frame) { frame = f; subs.forEach((s) => s()); } }, on: (s) => { subs.add(s); return () => subs.delete(s); }};
}
export const useFrame = (clock) => useSyncExternalStore(clock.on, clock.get);
