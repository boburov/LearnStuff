import {Copy, Plus, Trash2, X} from 'lucide-react';
import React, {useEffect, useId, useState} from 'react';
import {ENTER, EXIT} from '../movie/anim.js';
import {projectEnd, trim} from '../movie/model.js';
import {clipName, TYPES} from '../movie/registry.js';
import {Btn, FORMATS} from './ui.jsx';

/** Yozayotganda erkin, lekin loyihaga faqat to'g'ri son ketadi. */
const Num = ({value, onChange, min = -9999, max = 99999999, step = 1, digits = 0, ...p}) => {
  const show = (v) => String(+Number(v).toFixed(digits)).replace('.', ',');
  const [v, set] = useState(show(value)), [edit, setEdit] = useState(false);
  useEffect(() => { if (!edit) set(show(value)); }, [value, edit]);
  const send = (s) => { const n = Number(String(s).replace(/\s/g, '').replace(',', '.')); if (s !== '' && Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n))); };
  return <input inputMode="decimal" {...p} value={v} onFocus={(e) => { setEdit(true); e.target.select(); }} onBlur={() => setEdit(false)} onChange={(e) => { set(e.target.value); send(e.target.value); }}
    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const n = Math.max(min, Math.min(max, +value + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1))); onChange(n); set(show(n)); } if (e.key === 'Enter') e.target.blur(); }} />;
};
const Field = ({label, children, unit, wide}) => { const id = useId(); return <div className={`field ${wide ? 'wide' : ''}`}><label htmlFor={id}>{label}</label><div className="ctl">{React.cloneElement(children, {id})}{unit && <i>{unit}</i>}</div></div>; };
const Range = ({id, value, onChange, min, max, step, percent}) => <><input id={id} type="range" min={min} max={max} step={step} value={value} style={{'--fill': `${((value - min) / (max - min)) * 100}%`}} onChange={(e) => onChange(+e.target.value)} /><output htmlFor={id}>{percent ? `${Math.round(value * 100)}%` : value}</output></>;
const Select = ({id, value, onChange, options}) => <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
const Color = ({id, value, onChange, empty}) => <><input id={id} type="color" value={value || '#ffffff'} className={value ? '' : 'none'} onChange={(e) => onChange(e.target.value)} /><code>{value || "Yo'q"}</code>{empty && value && <Btn className="small" icon={X} title="Rangni olib tashlash" onClick={() => onChange('')} />}</>;
const Rows = ({value, onChange, cols}) => (
  <div className={`rows ${cols.length > 3 ? 'many' : ''}`}>
    {cols.length > 3 && value.length > 0 && <div aria-hidden style={{gridTemplateColumns: `repeat(${cols.length}, 1fr) 24px`}}>{cols.map(([k, l]) => <small key={k}>{l}</small>)}</div>}
    {value.map((r, i) => <div key={i} style={{gridTemplateColumns: cols.length > 3 ? `repeat(${cols.length}, 1fr) 24px` : cols.length > 2 ? '1fr 44px 84px 28px' : '1fr 96px 28px'}}>
      {cols.map(([k, l, kind]) => kind === 'number' ? <Num key={k} aria-label={`${l}, ${i + 1}-qator`} value={r[k]} onChange={(v) => onChange(value.map((x, j) => (j === i ? {...x, [k]: v} : x)))} />
        : <input key={k} aria-label={`${l}, ${i + 1}-qator`} value={r[k]} onChange={(e) => onChange(value.map((x, j) => (j === i ? {...x, [k]: e.target.value} : x)))} />)}
      <Btn className="small" icon={X} title={`${i + 1}-qatorni olib tashlash`} disabled={value.length < 2 && cols.length <= 3} onClick={() => onChange(value.filter((_, j) => j !== i))} /></div>)}
    <Btn className="small" icon={Plus} onClick={() => onChange([...value, Object.fromEntries(cols.map(([k, , kind, first = 0]) => [k, kind === 'number' ? first : 'Yangi']))])}>Qator</Btn>
  </div>
);

const Prop = ({d, c, put, fps}) => {
  const v = c.props[d.key] ?? TYPES[c.type].defaults[d.key], on = (x) => put({[d.key]: x});
  const {key: _, ...opts} = d;
  if (d.when && !d.when(c.props)) return null;
  if (d.kind === 'area') return <Field label={d.label} wide><textarea rows={Math.min(5, v.split('\n').length + 1)} value={v} onChange={(e) => on(e.target.value)} /></Field>;
  if (d.kind === 'rows') return <div className="field wide"><span className="label">{d.label}</span><Rows value={v} onChange={on} cols={d.cols} /></div>;
  if (d.kind === 'bool') return <label className="switch"><span>{d.label}</span><input type="checkbox" role="switch" checked={v} onChange={(e) => on(e.target.checked)} /></label>;
  if (d.kind === 'time') return <Field label={d.label} unit="s"><Num value={v / fps} digits={2} step={1 / fps} min={0} max={600} onChange={(x) => on(Math.round(x * fps))} /></Field>;
  if (d.kind === 'number') return <Field label={d.label}><Num value={v} min={d.min} max={d.max} onChange={on} /></Field>;
  if (d.kind === 'range') return <Field label={d.label}><Range {...opts} value={v} onChange={on} /></Field>;
  if (d.kind === 'select') return <Field label={d.label}><Select value={v} options={d.options} onChange={on} /></Field>;
  if (d.kind === 'color') return <Field label={d.label}><Color value={v} empty={d.empty} onChange={on} /></Field>;
  return <Field label={d.label} wide><input value={v} onChange={(e) => on(e.target.value)} /></Field>;
};

const Motion = ({label, value, options, onChange, fps}) => (
  <><Field label={label}><Select value={value.type} options={options} onChange={(type) => onChange({type, dur: type === 'none' ? 0 : value.dur || 8})} /></Field>
    {value.type !== 'none' && !['pop', 'rise', 'sheet'].includes(value.type) && <Field label="Davomiyligi" unit="s"><Num value={value.dur / fps} digits={2} step={1 / fps} min={1 / fps} max={5} onChange={(x) => onChange({...value, dur: Math.max(1, Math.round(x * fps))})} /></Field>}</>
);

const KEYS = [['Probel', "Ko'rish va to'xtatish"], ['S', "Klipni shu joydan bo'lish"], ['Delete', "Tanlanganini o'chirish"], ['⇧ + tortish', 'Chizg\'ichda oraliq belgilash'], ['X', 'Belgilangan oraliqni kesish'], ['← →', 'Bir kadr yurish'], ['⌘Z', 'Bekor qilish'], ['⌘D', 'Nusxa olish'], ['⌘ + g\'ildirak', 'Vaqt chizig\'ini kattalashtirish']];

export const Inspector = ({project, set, sel, act, busy}) => {
  const {fps} = project, c = sel.length === 1 && project.clips.find((x) => x.id === sel[0]);
  if (sel.length > 1) return <aside className="inspector" aria-label="Sozlamalar"><header><h2>{sel.length} ta klip tanlandi</h2></header><div className="group"><p className="muted">Birga suriladi va birga o'chiriladi.</p><div className="pair"><Btn kind="outline" icon={Copy} onClick={act.duplicate}>Nusxa</Btn><Btn kind="outline" icon={Trash2} onClick={act.remove}>O'chirish</Btn></div></div></aside>;
  if (!c) {
    const cur = FORMATS.find((f) => f.width === project.width && f.height === project.height)?.id ?? '';
    return (
      <aside className="inspector" aria-label="Sozlamalar">
        <header><h2>Loyiha</h2></header>
        <div className="group"><Field label="Format"><Select value={cur} options={{...(cur ? {} : {'': `${project.width}×${project.height}`}), ...Object.fromEntries(FORMATS.map((f) => [f.id, `${f.ratio}  ${f.label}`]))}}
          onChange={(v) => { const f = FORMATS.find((x) => x.id === v); if (f) set((p) => ({...p, width: f.width, height: f.height})); }} /></Field>
          <div className="field"><span className="label">Uzunligi</span><output>{(project.clips.length ? projectEnd(project) / fps : 0).toFixed(2).replace('.', ',')} s</output></div></div>
        <div className="group"><h3>Tugmalar</h3><dl className="keys">{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl></div>
      </aside>);
  }
  const t = TYPES[c.type], locked = project.tracks.find((x) => x.id === c.track)?.locked;
  const patch = (v, key = Object.keys(v)[0]) => set((p) => ({...p, clips: p.clips.map((x) => (x.id === c.id ? {...x, ...v} : x))}), `${c.id}.${key}`);
  const put = (v) => set((p) => ({...p, clips: p.clips.map((x) => (x.id === c.id ? {...x, props: {...x.props, ...v}} : x))}), `${c.id}.p.${Object.keys(v)[0]}`);
  const sound = c.type === 'audio' || c.type === 'video', visual = c.type !== 'audio' && c.type !== 'camera';
  return (
    <aside className="inspector" aria-label="Sozlamalar">
      <header><h2 title={clipName(c)}>{clipName(c)}</h2><p>{t.label}</p></header>
      <fieldset disabled={locked || busy} key={c.id}>
        {locked && <p className="muted pad">Bu qatlam qulflangan. O'zgartirish uchun qulfini oching.</p>}
        {t.fields.length > 0 && <div className="group">{t.fields.map((d) => <Prop key={d.key} d={d} c={c} put={put} fps={fps} />)}</div>}
        {sound && <div className="group"><h3>Ovoz</h3>
          <Field label="Balandligi"><Range min={0} max={1} step={0.01} percent value={c.volume} onChange={(volume) => patch({volume})} /></Field>
          <Field label="Asta kirish" unit="s"><Num value={c.fadeIn / fps} digits={2} step={0.1} min={0} max={c.dur / fps} onChange={(x) => patch({fadeIn: Math.round(x * fps)})} /></Field>
          <Field label="Asta so'nish" unit="s"><Num value={c.fadeOut / fps} digits={2} step={0.1} min={0} max={c.dur / fps} onChange={(x) => patch({fadeOut: Math.round(x * fps)})} /></Field></div>}
        {visual && <div className="group"><h3>Harakat</h3>
          <Motion label="Kirish" options={ENTER} fps={fps} value={c.in} onChange={(v) => patch({in: v})} /><Motion label="Chiqish" options={EXIT} fps={fps} value={c.out} onChange={(v) => patch({out: v})} /></div>}
        {visual && c.type !== 'solid' && <div className="group"><h3>Joylashuv</h3>
          <div className="pair"><Field label="X"><Num value={c.x} onChange={(x) => patch({x})} /></Field><Field label="Y"><Num value={c.y} onChange={(y) => patch({y})} /></Field></div>
          <Field label="Kattaligi"><Range min={0.1} max={3} step={0.01} percent value={c.scale} onChange={(scale) => patch({scale})} /></Field>
          <Field label="Shaffofligi"><Range min={0} max={1} step={0.01} percent value={c.opacity} onChange={(opacity) => patch({opacity})} /></Field></div>}
        <div className="group"><h3>Vaqt</h3>
          <div className="field"><span className="label">Boshlanishi</span><output>{(c.start / fps).toFixed(2).replace('.', ',')} s</output></div>
          <Field label="Uzunligi" unit="s"><Num value={c.dur / fps} digits={2} step={1 / fps} min={1 / fps} max={3600} onChange={(x) => set((p) => trim(p, c.id, 'right', Math.round(x * fps) - p.clips.find((k) => k.id === c.id).dur), `${c.id}.dur`)} /></Field></div>
      </fieldset>
    </aside>
  );
};
