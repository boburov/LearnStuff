import {ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Magnet, Maximize2, Minus, Pause, Play, Plus, Scissors, SquareSplitHorizontal, Trash2, Unlock, Volume2, VolumeX, X} from 'lucide-react';
import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {end, kindOf, move, snap, timecode, trim, uid} from '../movie/model.js';
import {clipName, TYPES} from '../movie/registry.js';
import {useFrame} from './state.js';
import {Btn, Menu, NameInput} from './ui.jsx';
import {Wave} from './Wave.jsx';

const HEAD = 176, ROW = 33, PAD = 40; // PAD — oxirida bo'sh joy
const hue = (c) => (c.type === 'audio' && c.src?.startsWith('/library/') ? 'butter' : TYPES[c.type].hue);

const Clock = ({clock, fps, total}) => { const f = useFrame(clock); return <span className="time"><b>{timecode(f, fps)}</b><i>{timecode(total, fps)}</i></span>; };
const Playhead = ({clock, ppf, playing, scroller}) => {
  const f = useFrame(clock);
  useEffect(() => { // ijroda ko'rsatkich ekrandan chiqib ketmasin
    const s = scroller.current; if (!playing || !s) return;
    const x = f * ppf, view = s.clientWidth - HEAD;
    if (x > s.scrollLeft + view - 40 || x < s.scrollLeft) s.scrollLeft = x - 60;
  }, [f, ppf, playing, scroller]);
  return <div className="playhead" style={{transform: `translateX(${HEAD + f * ppf}px)`}}><i /></div>;
};
const Ruler = ({total, fps, ppf, width}) => {
  const steps = [5 / fps, 10 / fps, 0.5, 1, 2, 5, 10, 30, 60], step = steps.find((s) => s * fps * ppf >= 64) ?? 120;
  const n = Math.floor(width / (step * fps * ppf)) + 1;
  return <div className="ticks" style={{'--minor': `${(step * fps * ppf) / 5}px`}}>{Array.from({length: n}, (_, i) => {
    const s = i * step, f = Math.round(s * fps);
    return <span key={i} className={f > total ? 'after' : ''} style={{left: f * ppf}}>{step < 0.5 ? (f % fps ? `+${f % fps}k` : `${f / fps}s`) : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${String(s).replace('.', ',')}s`}</span>;
  })}</div>;
};

const Clip = React.memo(({c, ppf, fps, on, ghost, strip, onDown, onKey}) => {
  const w = Math.max(3, c.dur * ppf), name = clipName(c);
  return (
    <div className={`clip ${hue(c)} ${on ? 'on' : ''} ${ghost ? 'ghost' : ''}`} style={{left: c.start * ppf, width: w}} role="button" tabIndex={0} aria-pressed={on} title={name}
      aria-label={`${name}, ${(c.start / fps).toFixed(1)} soniyadan, uzunligi ${(c.dur / fps).toFixed(1)} soniya`} onPointerDown={(e) => onDown(e, c, 'move')} onKeyDown={(e) => onKey(e, c)}>
      {strip && <div className="strip" style={{backgroundImage: `url("${strip}")`, backgroundSize: `${c.srcDur * ppf}px 100%`, backgroundPositionX: -c.offset * ppf}} />}
      {c.type === 'audio' && <Wave clip={c} fps={fps} width={w} height={ROW - 8} />}
      {w > 26 && <span>{name}</span>}
      <i className="grip l" onPointerDown={(e) => onDown(e, c, 'left')} /><i className="grip r" onPointerDown={(e) => onDown(e, c, 'right')} />
    </div>
  );
});

const Head = ({t, first, last, used, change}) => (
  <div className={`head ${t.hidden || t.muted ? 'off' : ''}`} style={{width: HEAD}}>
    <NameInput value={t.name} label="Qatlam nomi" onSave={(name) => change.patch(t.id, {name})} />
    {t.kind === 'visual' ? <Btn className="small" icon={t.hidden ? EyeOff : Eye} title={t.hidden ? "Ko'rsatish" : 'Yashirish'} aria-pressed={!!t.hidden} onClick={() => change.patch(t.id, {hidden: !t.hidden})} />
      : <Btn className="small" icon={t.muted ? VolumeX : Volume2} title={t.muted ? 'Ovozini yoqish' : "Ovozini o'chirish"} aria-pressed={!!t.muted} onClick={() => change.patch(t.id, {muted: !t.muted})} />}
    <Btn className={`small ${t.locked ? 'held' : 'quiet'}`} icon={t.locked ? Lock : Unlock} title={t.locked ? 'Qulfni ochish' : 'Qulflash'} aria-pressed={!!t.locked} onClick={() => change.patch(t.id, {locked: !t.locked})} />
    <Menu title="Qatlam amallari" items={[{icon: ArrowUp, label: "Yuqoriga ko'tarish", disabled: first, run: () => change.shift(t.id, -1)}, {icon: ArrowDown, label: 'Pastga tushirish', disabled: last, run: () => change.shift(t.id, 1)},
      {icon: Plus, label: "Ustiga qatlam qo'shish", run: () => change.add(t.id)}, {icon: Trash2, label: used ? "Qatlam va kliplarini o'chirish" : "Qatlamni o'chirish", danger: true, disabled: t.locked, run: () => change.remove(t.id)}]} />
  </div>
);

export const Timeline = ({h, player, clock, total, seek, sel, setSel, range, setRange, act}) => {
  const {project, set} = h, {fps} = project;
  const scroller = useRef(), [ppf, setPpf] = useState(null), [magnet, setMagnet] = useState(true), [playing, setPlaying] = useState(false), [line, setLine] = useState(null), [moving, setMoving] = useState(null);
  const fitted = useRef(true); // qo'lda kattalashtirilmagan bo'lsa, oyna o'zgarganda o'zi sig'adi
  const fit = useCallback(() => { fitted.current = true; setPpf(Math.max(0.2, Math.min(24, (scroller.current.clientWidth - HEAD - PAD) / Math.max(total, 180)))); }, [total]);
  const refit = useRef(); refit.current = fit;
  useLayoutEffect(() => { const ro = new ResizeObserver(() => fitted.current && refit.current()); ro.observe(scroller.current); refit.current(); return () => ro.disconnect(); }, []);
  useEffect(() => {
    const p = player.current; if (!p) return;
    const a = () => setPlaying(true), b = () => setPlaying(false);
    p.addEventListener('play', a); p.addEventListener('pause', b); p.addEventListener('ended', b);
    return () => { p.removeEventListener('play', a); p.removeEventListener('pause', b); p.removeEventListener('ended', b); };
  }, [player]);
  const zoomTo = (next, at) => { // kattalashtirganda ko'rsatkich (yoki sichqoncha) ostidagi joy qimirlamaydi
    const s = scroller.current, z = Math.max(0.2, Math.min(24, next)), f = at ?? clock.get(), x = f * ppf - s.scrollLeft;
    fitted.current = false;
    setPpf(z); requestAnimationFrame(() => { s.scrollLeft = f * z - x; });
  };
  const zoomRef = useRef(); zoomRef.current = zoomTo;
  useEffect(() => {
    const s = scroller.current, wheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); const x = e.clientX - s.getBoundingClientRect().left - HEAD + s.scrollLeft;
      zoomRef.current(ppf * Math.exp(-e.deltaY * 0.006), x / ppf);
    };
    s.addEventListener('wheel', wheel, {passive: false}); return () => s.removeEventListener('wheel', wheel);
  }, [ppf]);

  const frameAt = (x) => (x - scroller.current.getBoundingClientRect().left - HEAD + scroller.current.scrollLeft) / ppf;
  const track = (mv, up) => {
    const done = (e) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', done); removeEventListener('pointercancel', done); removeEventListener('keydown', esc, true); up?.(e); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); h.drop(); done(null); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', done); addEventListener('pointercancel', done); addEventListener('keydown', esc, true);
  };
  const scrub = (e) => {
    if (e.button) return;
    const a = Math.max(0, Math.round(frameAt(e.clientX)));
    if (e.shiftKey) return track((m) => { const b = Math.max(0, Math.round(frameAt(m.clientX))); setRange(a === b ? null : {a: Math.min(a, b), b: Math.min(total, Math.max(a, b))}); });
    seek(a); track((m) => seek(frameAt(m.clientX)));
  };

  const state = useRef(); state.current = {project, sel, ppf, magnet};
  const onDown = useCallback((e, c, mode) => {
    if (e.button) return;
    e.stopPropagation(); e.currentTarget.closest('.clip').focus({preventScroll: true}); e.preventDefault();
    const {project: base, sel: cur, ppf: z, magnet: mag} = state.current;
    const ids = mode !== 'move' ? [c.id] : e.shiftKey || e.metaKey ? (cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id]) : cur.includes(c.id) ? cur : [c.id];
    setSel(ids);
    if (!ids.includes(c.id) || base.tracks.find((t) => t.id === c.track)?.locked) return;
    const x0 = e.clientX, y0 = e.clientY, s0 = scroller.current.scrollLeft, others = base.clips.filter((k) => !ids.includes(k.id));
    const points = [0, clock.get(), ...others.flatMap((k) => [k.start, end(k)])], lim = 7 / z;
    let moved = false;
    const mv = (m) => {
      if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 4) return;
      moved = true;
      let dx = Math.round((m.clientX - x0 + scroller.current.scrollLeft - s0) / z), at = null;
      if (mag && !m.altKey) {
        const edges = mode === 'move' ? [c.start, end(c)] : mode === 'left' ? [c.start] : [end(c)];
        const best = edges.map((q) => [q, snap(q + dx, points, lim)]).filter((q) => q[1] !== null).sort((a, b) => Math.abs(a[1] - a[0] - dx) - Math.abs(b[1] - b[0] - dx))[0];
        if (best) { dx = best[1] - best[0]; at = best[1]; }
      }
      setLine(at);
      const row = document.elementsFromPoint(m.clientX, m.clientY).find((el) => el.dataset?.track)?.dataset.track;
      const to = base.tracks.find((t) => t.id === row && t.kind === kindOf(c.type) && !t.locked)?.id;
      if (mode === 'move') setMoving(c.id);
      h.live(mode === 'move' ? move(base, ids, dx, to) : trim(base, c.id, mode, dx));
    };
    track(mv, (ev) => { setLine(null); setMoving(null); if (ev && moved) h.commit(); else if (ev && !moved && mode === 'move' && !e.shiftKey && !e.metaKey) setSel([c.id]); });
  }, [clock, h.live, h.commit, h.drop, setSel]);
  const onKey = useCallback((e, c) => { if (e.key === 'Enter') { e.preventDefault(); setSel([c.id]); } }, [setSel]);

  const change = useMemo(() => ({
    patch: (id, v) => set((p) => ({...p, tracks: p.tracks.map((t) => (t.id === id ? {...t, ...v} : t))})),
    shift: (id, d) => set((p) => { const a = [...p.tracks], i = a.findIndex((t) => t.id === id); [a[i], a[i + d]] = [a[i + d], a[i]]; return {...p, tracks: a}; }),
    add: (id) => set((p) => { const i = p.tracks.findIndex((t) => t.id === id), k = p.tracks[i].kind; return {...p, tracks: [...p.tracks.slice(0, i), {id: uid(), name: k === 'audio' ? 'Ovoz' : 'Qatlam', kind: k}, ...p.tracks.slice(i)]}; }),
    remove: (id) => set((p) => ({...p, tracks: p.tracks.filter((t) => t.id !== id), clips: p.clips.filter((c) => c.track !== id)})),
  }), [set]);
  const strips = useMemo(() => Object.fromEntries((project.media ?? []).filter((m) => m.strip).map((m) => [m.src, m.strip])), [project.media]);
  const z = ppf ?? 1, width = Math.max(total * z + PAD, (scroller.current?.clientWidth ?? 0) - HEAD);
  const sec = range && ((range.b - range.a) / fps).toFixed(2).replace('.', ',');
  return (
    <section className="timeline" aria-label="Vaqt chizig'i">
      <div className="bar">
        <div>
          <Btn icon={SquareSplitHorizontal} title="Shu joydan bo'lish" keys="S" onClick={act.split} />
          <Btn icon={Copy} title="Nusxa olish" keys="⌘D" onClick={act.duplicate} disabled={!sel.length} />
          <Btn icon={Trash2} title="O'chirish" keys="Delete" onClick={act.remove} disabled={!sel.length} />
          {range ? <span className="cut"><Btn kind="ink" icon={Scissors} onClick={act.cut} title="Hamma qatlamdan kesib, orasini yopadi" keys="X">{sec} s kesish</Btn><Btn icon={X} title="Belgini olib tashlash" onClick={() => setRange(null)} /></span>
            : <Btn icon={Scissors} title="Oraliqni belgilash: vaqt chizig'ida ⇧ bosib torting yoki I va O" onClick={() => setRange({a: clock.get(), b: Math.min(total, clock.get() + Math.round(fps / 2))})}>Oraliqni kesish</Btn>}
        </div>
        <div className="play">
          <Btn kind="round" icon={playing ? Pause : Play} title={playing ? "To'xtatish" : "Ko'rish"} keys="Probel" onClick={(e) => { if (!playing && clock.get() >= total - 1) player.current?.seekTo(0); player.current?.toggle(e); }} />
          <Clock clock={clock} fps={fps} total={total} />
        </div>
        <div className="right">
          <Btn icon={Magnet} title="Magnit: chetlar bir-biriga yopishadi" aria-pressed={magnet} className={magnet ? 'held' : ''} onClick={() => setMagnet(!magnet)} />
          <Btn icon={Minus} title="Kichraytirish" onClick={() => zoomTo(z / 1.4)} />
          <input type="range" aria-label="Vaqt chizig'i kattaligi" min={-1.6} max={3.2} step={0.05} value={Math.log(z)} onChange={(e) => zoomTo(Math.exp(+e.target.value))} />
          <Btn icon={Plus} title="Kattalashtirish" onClick={() => zoomTo(z * 1.4)} />
          <Btn icon={Maximize2} title="Hammasini sig'dirish" onClick={fit} />
        </div>
      </div>
      <div className="scroll" ref={scroller} onPointerDown={(e) => { if (e.target.dataset.track) { setSel([]); seek(frameAt(e.clientX)); } }}>
        <div className="sheet" style={{width: HEAD + width}}>
          <div className="ruler" onPointerDown={scrub}><div className="corner" style={{width: HEAD}} onPointerDown={(e) => e.stopPropagation()}>{project.tracks.length} qatlam</div>
            <div className="rule">{ppf && <Ruler total={total} fps={fps} ppf={z} width={width} />}{range && <i className="span" style={{left: range.a * z, width: (range.b - range.a) * z}} />}</div></div>
          {project.tracks.map((t, i) => (
            <div key={t.id} className={`row ${t.kind} ${t.locked ? 'locked' : ''} ${t.hidden || t.muted ? 'dim' : ''} ${t.kind === 'audio' && project.tracks[i - 1]?.kind === 'visual' ? 'split' : ''}`}>
              <Head t={t} first={i === 0 || project.tracks[i - 1].kind !== t.kind} last={project.tracks[i + 1]?.kind !== t.kind} used={project.clips.some((c) => c.track === t.id)} change={change} />
              <div className="lane" data-track={t.id}>{ppf && project.clips.filter((c) => c.track === t.id).map((c) => <Clip key={c.id} c={c} ppf={z} fps={fps} on={sel.includes(c.id)} ghost={moving === c.id} strip={strips[c.src]} onDown={onDown} onKey={onKey} />)}</div>
            </div>))}
          <div className="over">
            {range && <div className="band" style={{left: HEAD + range.a * z, width: (range.b - range.a) * z}} />}
            {line !== null && <div className="snapline" style={{left: HEAD + line * z}} />}
            {ppf && <Playhead clock={clock} ppf={z} playing={playing} scroller={scroller} />}
          </div>
        </div>
      </div>
    </section>
  );
};
