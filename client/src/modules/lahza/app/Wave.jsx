import {BASE} from './api.js';
import React, {useEffect, useRef, useState} from 'react';

const RATE = 100, cache = new Map(); // sekundiga 100 ta cho'qqi
let ctx;
const peaks = (src) => {
  if (!cache.has(src)) cache.set(src, (async () => {
    ctx ??= new OfflineAudioContext(1, 1, 22050);
    const a = await ctx.decodeAudioData(await (await fetch(BASE + src)).arrayBuffer());
    const d = a.getChannelData(0), step = a.sampleRate / RATE, out = new Float32Array(Math.ceil(d.length / step));
    for (let i = 0; i < out.length; i++) { let m = 0; for (let k = Math.floor(i * step); k < Math.min(d.length, (i + 1) * step); k += 4) m = Math.max(m, Math.abs(d[k])); out[i] = m; }
    const top = Math.max(0.05, ...out); return out.map((v) => v / top);
  })());
  return cache.get(src);
};
export const Wave = ({clip, fps, width, height}) => {
  const ref = useRef(), [data, setData] = useState(null);
  useEffect(() => { let on = true; peaks(clip.src).then((d) => on && setData(d), () => {}); return () => { on = false; }; }, [clip.src]);
  useEffect(() => {
    const c = ref.current; if (!c || !data) return;
    const w = Math.min(8000, Math.ceil(width)), dpr = w > 4000 ? 1 : Math.min(2, devicePixelRatio), g = c.getContext('2d');
    c.width = w * dpr; c.height = height * dpr; g.scale(dpr, dpr); g.fillStyle = getComputedStyle(c).color;
    const gap = 3;
    for (let x = 0; x < w; x += gap) {
      const s = ((clip.offset + (x / w) * clip.dur) / fps) * RATE, n = ((gap / w) * clip.dur / fps) * RATE;
      let m = 0; for (let k = Math.floor(s); k <= s + n; k++) m = Math.max(m, data[k] ?? 0);
      const b = Math.max(1.5, m * (height - 4) * (0.35 + 0.65 * clip.volume)); g.beginPath(); g.roundRect(x, (height - b) / 2, 1.6, b, 0.8); g.fill();
    }
  }, [data, clip.offset, clip.dur, clip.volume, width, height, fps]);
  return <canvas ref={ref} className="wave" aria-hidden />;
};
