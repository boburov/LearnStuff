import React from 'react';
import {Img} from 'remotion';
import {bump, inOut, lin, pop, ramp} from '../anim.js';
import {DISPLAY} from '../theme.js';

const textStyle = (p) => ({fontFamily: p.font, fontWeight: p.weight, fontSize: p.size, lineHeight: p.leading, letterSpacing: `${p.tracking}em`,
  color: p.color, textAlign: p.align, whiteSpace: 'pre-wrap'});

export const Text = ({f, props: p}) => {
  const beat = p.pulse ? Array.from({length: Math.floor(f / p.pulse)}, (_, i) => bump(f, (i + 1) * p.pulse, 0.085, 5)).reduce((a, b) => a + b, 0) : 0;
  return (
    <div style={{...textStyle(p), display: 'flex', justifyContent: {left: 'flex-start', center: 'center', right: 'flex-end'}[p.align]}}>
      <div data-box style={{background: p.bg || 'none', borderRadius: p.radius, padding: p.bg ? `${p.padY}px ${p.padX}px` : 0, transform: `scale(${1 + beat})`}}>{p.text}</div>
    </div>
  );
};

/** Chat xabari. Keyingi xabar chiqqanda o'zi yuqoriga suriladi; "open" yoqilsa oxirida butun ekranga ochiladi. */
export const Bubble = ({f, clip, props: p, project}) => {
  const later = project.clips.filter((c) => (c.type === 'bubble' || c.type === 'dots') && c.start > clip.start && c.start < clip.start + clip.dur);
  const drift = -34 * later.reduce((s, c) => s + pop(f + clip.start - c.start), 0);
  const n = p.open ? ramp(f, clip.dur - 13, clip.dur, 0, 1, inOut) : 0;
  const mix = (a, z) => a + (z - a) * n;
  return (
    <div style={{transform: `translateY(${drift * (1 - n)}px)`, transformOrigin: '0 100%', position: 'relative', width: p.width, height: p.height}}>
      <div data-box style={{position: 'absolute', left: mix(0, -clip.x), top: mix(0, -clip.y), width: mix(p.width, project.width), height: mix(p.height, project.height),
        background: n > 0.5 ? p.openBg : p.bg, borderRadius: `${mix(56, 0)}px ${mix(56, 0)}px ${mix(56, 0)}px ${mix(14, 0)}px`}} />
      <div style={{position: 'absolute', left: mix(52, p.toX - clip.x), top: mix((p.height - p.size * 1.08 * p.text.split('\n').length) / 2, p.toY - clip.y), fontFamily: DISPLAY,
        fontWeight: mix(700, 800), fontSize: mix(p.size, p.toSize), lineHeight: mix(1.08, 1.04), letterSpacing: `${mix(-0.02, -0.025)}em`, color: p.color, whiteSpace: 'pre', pointerEvents: 'none'}}>{p.text}</div>
    </div>
  );
};

export const Dots = ({f, clip, props: p}) => {
  const run = f < clip.dur - 9;
  const wave = (i) => (run ? Math.max(0, Math.sin(f / 2.2 - i * 0.9)) : 0);
  return (
    <div data-box style={{width: 220, height: 124, borderRadius: '56px 56px 14px 56px', background: p.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20}}>
      {[0, 1, 2].map((i) => <span key={i} style={{width: 24, height: 24, borderRadius: 99, background: p.color, opacity: run ? 0.45 + 0.55 * wave(i) : 0.35, transform: `translateY(${-10 * wave(i)}px)`}} />)}
    </div>
  );
};

/** Barmoq: pastdan keladi, "tapAt" kadrida bosadi, ketadi. */
export const Finger = ({f, props: p}) => {
  const t = p.tapAt;
  const come = ramp(f, 0, t - 3);
  const away = ramp(f, t + 5, t + 16, 0, 1, (x) => x * x);
  const press = Math.max(0, 1 - Math.abs(f - t) / (f < t ? 3 : 5));
  const ring = ramp(f, t, t + 13);
  return (
    <div style={{width: 104, height: 104, position: 'relative'}}>
      <div style={{position: 'absolute', inset: -58, borderRadius: 999, border: '10px solid #fff', opacity: f >= t ? (1 - ring) * 0.9 : 0, transform: `scale(${0.4 + ring * 1.2})`}} />
      <div data-box style={{width: 104, height: 104, borderRadius: 999, background: 'rgba(15,23,42,.34)', border: '6px solid #fff', boxSizing: 'border-box',
        boxShadow: '0 14px 30px -6px rgba(15,23,42,.4)', opacity: 1 - away, transform: `translate(${(1 - come) * 420 + away * 160}px, ${(1 - come) * 560 + away * 420}px) scale(${1.1 - press * 0.28})`}} />
    </div>
  );
};

/** Claude chizgan 2D shakl. <img> ichida ochiladi: skript ham, tashqi fayl ham ishlamaydi. */
export const Drawing = ({f, props: p}) => {
  const keys = [...p.keys].sort((a, b) => a.at - b.at), i = keys.findLastIndex((k) => k.at <= f), a = keys[Math.max(0, i)], b = keys[Math.min(keys.length - 1, i + 1)];
  const v = Object.fromEntries(['x', 'y', 'scale', 'rotate', 'opacity'].map((k) => [k, a ? ramp(f, a.at, b.at, a[k], b[k], p.linear ? lin : inOut) : k === 'opacity' || k === 'scale' ? 100 : 0]));
  const hide = p.reveal === 'none' ? 0 : 100 * (1 - ramp(f, 0, p.revealDur, 0, 1, inOut));
  const clip = {left: `0 ${hide}% 0 0`, right: `0 0 0 ${hide}%`, top: `0 0 ${hide}% 0`, bottom: `${hide}% 0 0 0`}[p.reveal];
  return <Img data-box src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.svg)}`} style={{display: 'block', width: p.width, maxWidth: 'none', height: 'auto', opacity: v.opacity / 100,
    transform: `translate(${v.x}px, ${v.y}px) rotate(${v.rotate}deg) scale(${v.scale / 100})`, clipPath: hide ? `inset(${clip})` : undefined}} />;
};
