import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import '@fontsource-variable/outfit';
import '@fontsource-variable/plus-jakarta-sans';
import {lin, inOut, ramp, transition} from './anim.js';
import {COMPONENTS} from './components.js';
import {spanOf} from './model.js';
import {TYPES} from './registry.js';

const volumeAt = (c) => (f) => Math.max(0, Math.min(1, c.volume * ramp(f, 0, c.fadeIn || 0, c.fadeIn ? 0 : 1, 1, lin) * (c.fadeOut ? ramp(f, c.dur - c.fadeOut, c.dur, 1, 0, lin) : 1)));

const ClipView = ({clip, project, base, muted}) => {
  const frame = useCurrentFrame();
  const {height} = useVideoConfig();
  const t = TYPES[clip.type], Body = COMPONENTS[clip.type];
  const s = transition(clip, frame - clip.start, height);
  const f = frame - clip.start + clip.offset;
  // Ichki vaqtlar (sahna voqealari) kesilgan boshini ham hisobga oladi.
  const inner = {...clip, dur: spanOf(clip), start: clip.start - clip.offset};
  const full = clip.type === 'solid' || clip.type === 'video' || clip.type === 'image';
  const fit = {width: '100%', height: '100%', objectFit: clip.props.fit, display: 'block'};
  const body =
    clip.type === 'solid' ? <div data-box style={{width: '100%', height: '100%', background: clip.props.color}} />
    : clip.type === 'image' ? <Img data-box src={base + clip.src} style={fit} />
    : clip.type === 'video' ? (
      <Sequence from={clip.start} durationInFrames={clip.dur} layout="none">
        <div data-box style={{width: '100%', height: '100%'}}><OffthreadVideo src={base + clip.src} trimBefore={clip.offset} volume={volumeAt(clip)} muted={muted} style={fit} /></div>
      </Sequence>)
    : <Body f={f} clip={inner} props={{...t.defaults, ...clip.props}} project={project} />;
  const id = `mb-${clip.id}`;
  return (
    <AbsoluteFill data-clip={clip.id} style={{transform: s.canvasY ? `translateY(${s.canvasY}px)` : undefined, filter: s.blur > 0.5 ? `url(#${id})` : undefined, pointerEvents: 'none'}}>
      {s.blur > 0.5 && <svg width="0" height="0" style={{position: 'absolute'}}><filter id={id} x="0" y="-5%" width="100%" height="110%"><feGaussianBlur stdDeviation={`0 ${s.blur}`} /></filter></svg>}
      <div style={{position: 'absolute', left: clip.x, top: clip.y, width: full ? '100%' : t.width?.(project), height: full ? '100%' : undefined, opacity: s.opacity * clip.opacity,
        transformOrigin: clip.type === 'bubble' ? '0 100%' : '50% 50%', transform: `translateY(${s.y}px) scale(${s.scale * clip.scale})`,
        clipPath: s.mask ? 'inset(-10% -10% 0 -10%)' : undefined, pointerEvents: 'auto'}}>
        {s.mask ? <div style={{transform: `translateY(${s.mask * 110}%)`}}>{body}</div> : body}
      </div>
    </AbsoluteFill>
  );
};

/** Bitta loyihani chizadi: editor oynasida ham, eksportda ham aynan shu komponent ishlaydi. */
export const Movie = ({project, base = '/api/lahza'}) => {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender('shriftlar'));
  useEffect(() => {
    Promise.all(['800 80px "Outfit Variable"', '600 40px "Plus Jakarta Sans Variable"'].map((x) => document.fonts.load(x))).finally(() => continueRender(handle));
  }, [handle]);
  const on = (c) => frame >= c.start && frame < c.start + c.dur;
  const shown = project.tracks.filter((t) => t.kind === 'visual' && !t.hidden);
  const by = (t) => project.clips.filter((c) => c.track === t.id);
  const cam = shown.flatMap(by).filter((c) => c.type === 'camera' && on(c)).map((c) => {
    const f = frame - c.start + c.offset, dur = spanOf(c), p = c.props;
    const z = p.from + (p.to - p.from) * ramp(f, 0, dur, 0, 1, lin);
    return {z: p.release ? 1 + (z - 1) * (1 - ramp(f, dur - p.release, dur, 0, 1, inOut)) : z, at: `${p.originX}% ${p.originY}%`};
  })[0];
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={cam && {transform: `scale(${cam.z})`, transformOrigin: cam.at}}>
        {[...shown].reverse().flatMap((t) => by(t).filter((c) => c.type !== 'camera' && on(c)).map((c) => <ClipView key={c.id} clip={c} project={project} base={base} muted={t.muted} />))}
      </AbsoluteFill>
      {project.tracks.filter((t) => t.kind === 'audio' && !t.muted).flatMap((t) => by(t).map((c) => (
        <Sequence key={c.id} from={c.start} durationInFrames={c.dur} layout="none"><Audio src={base + c.src} trimBefore={c.offset} volume={volumeAt(c)} /></Sequence>)))}
    </AbsoluteFill>
  );
};
