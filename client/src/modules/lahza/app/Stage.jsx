import {Player} from '@remotion/player';
import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Movie} from '../movie/Movie.jsx';
import {clipName, TYPES} from '../movie/registry.js';
import {useFrame} from './state.js';

const Selection = ({box, stage, project, clock, sel, zoom, onScale}) => {
  const frame = useFrame(clock);
  const [r, setR] = useState(null);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = sel.length === 1 && box.current?.querySelector(`[data-clip="${CSS.escape(sel[0])}"] [data-box]`);
      if (!el) return setR(null);
      const a = el.getBoundingClientRect(), b = box.current.getBoundingClientRect();
      setR({left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height});
    });
    return () => cancelAnimationFrame(id);
  }, [frame, project, sel, zoom, stage]);
  if (!r) return null;
  const c = project.clips.find((x) => x.id === sel[0]);
  const full = ['solid', 'video', 'image'].includes(c?.type);
  return <div className="selection" style={r}>{c?.type !== 'solid' && <i role="presentation" className={full ? 'in' : ''} onPointerDown={onScale} />}</div>;
};

export const Stage = ({h, player, clock, total, sel, setSel}) => {
  const {project} = h;
  const wrap = useRef(), box = useRef(), [zoom, setZoom] = useState(0.2), [guide, setGuide] = useState({});
  useEffect(() => {
    const fit = () => setZoom(Math.max(0.05, Math.min((wrap.current.clientWidth - 48) / project.width, (wrap.current.clientHeight - 40) / project.height)));
    const ro = new ResizeObserver(fit); ro.observe(wrap.current); fit();
    return () => ro.disconnect();
  }, [project.width, project.height]);
  const attach = useCallback((p) => {
    player.current = p;
    if (!p) return;
    const on = (e) => clock.set(e.detail.frame);
    p.addEventListener('frameupdate', on);
    if (clock.get()) p.seekTo(clock.get());
  }, [player, clock]);

  const locked = (c) => project.tracks.find((t) => t.id === c.track)?.locked;
  const drag = (e, c, change) => {
    const x0 = e.clientX, y0 = e.clientY, base = project;
    let moved = false;
    const mv = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
      moved = true;
      const v = change((ev.clientX - x0) / zoom, (ev.clientY - y0) / zoom, ev);
      h.live({...base, clips: base.clips.map((k) => (k.id === c.id ? {...k, ...v} : k))});
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); setGuide({}); if (moved) h.commit(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  const down = (e) => {
    if (e.button || e.target.closest('.selection i')) return;
    player.current?.pause();
    const hits = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('[data-box]') && el.closest('[data-clip]')?.dataset.clip).filter(Boolean);
    const c = hits.map((id) => project.clips.find((k) => k.id === id)).find((k) => k && !locked(k));
    setSel(c ? [c.id] : []);
    if (!c || c.type === 'solid') return;
    e.preventDefault();
    const el = box.current.querySelector(`[data-clip="${CSS.escape(c.id)}"] [data-box]`).getBoundingClientRect(), b = box.current.getBoundingClientRect();
    const cx = (el.left + el.width / 2 - b.left) / zoom, cy = (el.top + el.height / 2 - b.top) / zoom;
    drag(e, c, (dx, dy, ev) => { // markazga yopishadi (⌘ bosilsa erkin)
      const gx = !ev.metaKey && Math.abs(cx + dx - project.width / 2) < 10, gy = !ev.metaKey && Math.abs(cy + dy - project.height / 2) < 10;
      setGuide({x: gx, y: gy});
      return {x: Math.round(c.x + (gx ? project.width / 2 - cx : dx)), y: Math.round(c.y + (gy ? project.height / 2 - cy : dy))};
    });
  };
  const scale = (e) => {
    const c = project.clips.find((k) => k.id === sel[0]);
    if (!c || locked(c)) return;
    e.preventDefault(); e.stopPropagation();
    const r = e.currentTarget.parentElement.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d0 = Math.hypot(e.clientX - cx, e.clientY - cy);
    drag(e, c, (_, __, ev) => ({scale: Math.round(Math.max(0.1, Math.min(5, (c.scale * Math.hypot(ev.clientX - cx, ev.clientY - cy)) / d0)) * 100) / 100}));
  };
  const inputProps = useMemo(() => ({project}), [project]);
  const size = {width: project.width * zoom, height: project.height * zoom};
  return (
    <section className="stage" ref={wrap} aria-label="Video oynasi" onPointerDown={down}>
      <div className="screen" ref={box} style={size}>
        <Player ref={attach} component={Movie} inputProps={inputProps} durationInFrames={total} fps={project.fps} compositionWidth={project.width} compositionHeight={project.height}
          numberOfSharedAudioTags={24} acknowledgeRemotionLicense style={size} clickToPlay={false} doubleClickToFullscreen={false} spaceKeyToPlayOrPause={false} moveToBeginningWhenEnded={false}
          errorFallback={({error}) => <div className="crash">Bu kadrni chizib bo'lmadi: {error.message}</div>} />
        {guide.x && <i className="guide x" />}{guide.y && <i className="guide y" />}
        <Selection box={box} project={project} clock={clock} sel={sel} zoom={zoom} onScale={scale} />
        {!project.clips.length && <p className="hint">Chapdagi paneldan matn, sahna yoki video qo'shing</p>}
      </div>
      <span className="sr" role="status">{sel.length === 1 ? `Tanlandi: ${clipName(project.clips.find((c) => c.id === sel[0]))}, ${TYPES[project.clips.find((c) => c.id === sel[0]).type].label}` : ''}</span>
    </section>
  );
};
