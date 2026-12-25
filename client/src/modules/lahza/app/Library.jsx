import {Thumbnail} from '@remotion/player';
import {AudioLines, Clapperboard, FolderOpen, Image as ImageIcon, Pause, Play, Plus, Sparkles, Type, Upload} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {Movie} from '../movie/Movie.jsx';
import {make, TYPES} from '../movie/registry.js';
import {SCENES as CUSTOM} from '../movie/scenes/index.js';
import {BODY, C} from '../movie/theme.js';
import {api, BASE} from './api.js';
import {ClaudePanel} from './ClaudePanel.jsx';
import {Btn, toast} from './ui.jsx';
import {VoicePanel} from './VoicePanel.jsx';

const TABS = [['claude', Sparkles, 'Claude'], ['sahna', Clapperboard, 'Sahna'], ['matn', Type, 'Matn'], ['ovoz', AudioLines, 'Ovoz'], ['media', FolderOpen, 'Fayllar']];
const TEXTS = [
  ['Sarlavha', {text: 'Sarlavha', size: 116, weight: 800}], ['Kichik sarlavha', {text: 'Kichik sarlavha', size: 72, weight: 700, leading: 1.15, tracking: -0.015}],
  ['Oddiy matn', {text: 'Oddiy matn', font: BODY, size: 52, weight: 600, leading: 1.32, tracking: 0, color: C.mute}], ['Tugma', {text: 'Tugma', size: 54, weight: 600, leading: 1.26, tracking: 0, color: '#ffffff', bg: C.brand, radius: 100, pulse: 15}],
];
const SCENES = ['svg', ...Object.keys(CUSTOM), 'bubble', 'dots', 'finger', 'camera', 'solid'];
// Sahna qanday ko'rinishini shu klipning o'zi ko'rsatadi.
const preview = (type) => { const c = make(type, {track: 'a', dur: 90, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0}}); if (type === 'finger') c.props.tapAt = 34; const w = type.startsWith('eye') ? 1920 : 1080; return {width: w, height: w * 0.75, fps: 30, tracks: [{id: 'b', kind: 'visual'}, {id: 'a', kind: 'visual'}, {id: 'z', kind: 'visual'}],
  clips: [{...c, x: {dots: 430, finger: 488, bubble: 210, svg: 340}[type] ?? c.x, y: {bubble: 319, dots: 343, finger: 353, svg: 200}[type] ?? 0}, make('solid', {track: 'z', props: {color: type === 'finger' ? '#b9c6da' : type === 'bubble' || type === 'dots' ? C.brand : '#e7edf5'}})]}; };

const Scene = ({type, onAdd}) => (
  <button type="button" className="tile" onClick={onAdd}>
    {type === 'camera' || type === 'solid' ? <span className={`pic ${type}`} aria-hidden /> : <span className="pic" aria-hidden><Thumbnail component={Movie} inputProps={{project: preview(type)}} compositionWidth={type.startsWith('eye') ? 1920 : 1080} compositionHeight={type.startsWith('eye') ? 1440 : 810} fps={30} durationInFrames={90} frameToDisplay={32} style={{width: '100%', height: '100%'}} /></span>}
    {TYPES[type].label}</button>
);

const Sounds = ({items, onAdd, time}) => {
  const audio = useRef(null), [on, setOn] = useState(null);
  useEffect(() => () => audio.current?.pause(), []);
  const play = (s) => { audio.current?.pause(); if (on === s.id) return setOn(null); audio.current = new Audio(BASE + s.src); audio.current.onended = () => setOn(null); audio.current.play().catch(() => toast('Ovoz ochilmadi')); setOn(s.id); };
  return <ul className="sounds">{items.map((s) => <li key={s.id}><Btn className="small" icon={on === s.id ? Pause : Play} title={`${s.name}: eshitish`} onClick={() => play(s)} /><span title={s.name}>{s.name}</span>{time && <small>{s.seconds.toFixed(1).replace('.', ',')} s</small>}<Btn className="small" icon={Plus} title={`${s.name}: qo'shish`} onClick={() => onAdd(s)} /></li>)}</ul>;
};

export const Library = ({id, project, set, clock, add, claude, prompt, sel, range}) => {
  const [tab, setTab] = useState('claude'), [lib, setLib] = useState([]), [busy, setBusy] = useState(0), [over, setOver] = useState(false), file = useRef();
  useEffect(() => { api('library').then(setLib, (e) => toast(e.message)); }, []);
  const at = () => clock.get(), {fps} = project, v = project.tracks.filter((t) => t.kind === 'visual').map((t) => t.id), a = project.tracks.filter((t) => t.kind === 'audio').map((t) => t.id);
  const low = v.at(-1); // fon va video pastda, sahna o'rtada, matn va kamera tepada
  const addMedia = (m) => {
    const src = Math.max(1, Math.floor((m.seconds || 0) * fps)), base = {start: Math.max(0, at() - (m.peak ?? 0)), src: m.src, name: m.name};
    if (m.kind === 'image') return add(make('image', {...base, track: low}));
    add(make(m.kind === 'video' ? 'video' : 'audio', {...base, dur: src, srcDur: src, track: m.kind === 'video' ? low : m.peak === undefined ? a[0] : a.at(-1)}));
  };
  const upload = async (files) => {
    setTab('media');
    for (const f of files) {
      setBusy((n) => n + 1);
      try { const m = await api(`projects/${id}/media?name=${encodeURIComponent(f.name)}`, {method: 'POST', raw: f}); set((p) => ({...p, media: [...(p.media ?? []), m]})); }
      catch (e) { toast(`${f.name}: ${e.message}`); } finally { setBusy((n) => n - 1); }
    }
  };
  const media = project.media ?? [];
  return (
    <aside className={`library ${over ? 'over' : ''} ${tab === 'claude' ? 'wide' : ''} ${tab === 'ovoz' ? 'half' : ''}`} aria-label="Qo'shish" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}>
      <nav role="tablist" aria-orientation="vertical">{TABS.map(([k, I, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><I size={20} strokeWidth={1.7} aria-hidden />{l}</button>)}</nav>
      {tab === 'claude' ? <ClaudePanel claude={claude} prompt={prompt} project={project} clock={clock} sel={sel} range={range} /> : <div className="shelf" role="tabpanel">
        {tab === 'sahna' && <><h2>Sahnalar</h2><div className="tiles">{SCENES.map((t) => <Scene key={t} type={t} onAdd={() => add(make(t, {start: at(), track: t === 'solid' ? low : t === 'camera' ? v[0] : v[1] ?? v[0]}))} />)}</div></>}
        {tab === 'matn' && <><h2>Matn</h2><div className="texts">{TEXTS.map(([l, p]) => <button key={l} type="button" onClick={() => add(make('text', {start: at(), track: v[0], props: p}))}>
          <span style={{fontFamily: p.font ?? "'Outfit Variable'", fontWeight: p.weight, fontSize: p.size / 4.4, color: p.color, background: p.bg, borderRadius: 99, padding: p.bg ? '5px 14px' : 0}}>{l}</span></button>)}</div></>}
        {tab === 'ovoz' && <><VoicePanel id={id} project={project} set={set} clock={clock} tracks={a} /><h2>Tayyor effektlar</h2><Sounds items={lib} onAdd={addMedia} /></>}
        {tab === 'media' && <><h2>Fayllar</h2>
          <button type="button" className="drop" onClick={() => file.current.click()} disabled={busy > 0}><Upload size={18} strokeWidth={1.8} aria-hidden />{busy ? `Yuklanmoqda (${busy})` : 'Video, rasm yoki ovoz'}<small>{busy ? '' : 'Tanlang yoki shu yerga tashlang'}</small></button>
          <input ref={file} type="file" hidden multiple accept="video/*,audio/*,image/*" onChange={(e) => { upload([...e.target.files]); e.target.value = ''; }} />
          {media.some((m) => m.kind !== 'audio') && <div className="tiles">{media.filter((m) => m.kind !== 'audio').map((m) => <button key={m.id} type="button" className="tile" title={m.name} onClick={() => addMedia(m)}>
            <span className="pic media" aria-hidden>{m.kind === 'image' ? <img src={BASE + m.src} alt="" /> : m.strip ? <video src={BASE + m.src} muted preload="metadata" /> : <ImageIcon size={20} />}</span><span className="ell">{m.name}</span></button>)}</div>}
          <Sounds items={media.filter((m) => m.kind === 'audio')} onAdd={addMedia} time /></>}
      </div>}
    </aside>
  );
};
