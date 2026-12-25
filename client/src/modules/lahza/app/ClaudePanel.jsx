import {ArrowUp, AudioLines, Eye, PenTool, Square, SquarePen} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {clipName} from '../movie/registry.js';
import {api, BASE} from './api.js';
import {useFrame} from './state.js';
import {Btn, toast} from './ui.jsx';

const READY = [
  ['Yangi mavzu', "6-sinf uchun \"Suvning tabiatda aylanishi\" mavzusida 40 soniyalik video yasa: bug'lanish, bulut, yomg'ir va daryo. Diktor ovozi bilan."],
  ["Diktor qo'shish", "Videoning mazmuniga mos, sodda va jonli diktor matni yoz, ovozini yozdir va sahnalar vaqtini ovozga mosla."],
  ['Soddaroq qilish', "Tushuntirishni kichikroq sinfga moslab soddalashtir: gaplar qisqa, misollar kundalik hayotdan bo'lsin."],
  ["Misol qo'shish", "Asosiy tushuntirishdan keyin hayotiy misol ko'rsatadigan 5-6 soniyalik yangi sahna qo'sh."],
  ["Savol bilan tugatish", "Oxiriga o'quvchini o'ylantiradigan bitta savol va qisqa pauza qo'sh, javobi keyin chiqsin."],
  ['Maslahat', "Hech narsani o'zgartirmay, videoni ko'rib chiq va eng muhim 3 ta kamchiligini ayt."],
];
const ICONS = {look: Eye, sound: AudioLines, draw: PenTool};

/** Suhbat serverda yashaydi: sahifa yangilansa ham ish to'xtamaydi va yozishmalar yo'qolmaydi. */
export function useClaude(id, sync) {
  const [s, setS] = useState({messages: [], running: false, limits: {items: []}, off: true});
  const {pull, save} = sync, was = useRef(false), timer = useRef();
  useEffect(() => {
    const es = new EventSource(`${BASE}/claude/${id}`);
    es.onmessage = (e) => setS(JSON.parse(e.data));
    es.onerror = () => setS((x) => ({...x, off: true}));
    return () => es.close();
  }, [id]);
  useEffect(() => { // ish davomida o'zgarishlar jonli ko'rinadi, oxirida bitta undo qadamiga aylanadi
    if (s.off) return;
    if (s.running) timer.current = setInterval(() => pull(true), 1500);
    else if (was.current) pull();
    was.current = s.running;
    return () => clearInterval(timer.current);
  }, [s.running, s.off, pull]);
  const send = useCallback(async (body) => { await save(); await api(`claude/${id}`, {method: 'POST', body}); }, [id, save]);
  const stop = useCallback(() => api(`claude/${id}`, {method: 'DELETE'}).catch((e) => toast(e.message)), [id]);
  const reset = useCallback(() => api(`claude/${id}/reset`, {method: 'POST'}).catch((e) => toast(e.message)), [id]);
  return {...s, send, stop, reset};
}

const Limits = ({limits}) => <dl className="limits">{limits.items.map((x) => (
  <div key={x.id} className={x.used >= 90 ? 'full' : x.used >= 70 ? 'warn' : ''}>
    <dt>{x.label}</dt><dd><meter min={0} max={100} value={x.used} aria-label={`${x.label}, ishlatilgan`} /><b>{x.used}%</b></dd></div>))}</dl>;
const Working = ({at}) => { const [n, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []); return <span className="working">Ishlayapti, {Math.max(0, Math.round((Date.now() - at) / 1000))} s</span>; };

const Reply = ({m, live}) => (
  <div className="reply">
    {m.steps.length > 0 && <ul>{m.steps.map((s, i) => { const I = ICONS[s.icon] ?? PenTool; return <li key={i} className={s.icon}><I size={14} strokeWidth={1.9} aria-hidden />{s.text}{s.n > 1 && <small>{s.n} marta</small>}</li>; })}</ul>}
    {m.text && <p>{m.text.replace(/[`*]+/g, "")}</p>}{m.error && <p className="bad" role="alert">{m.error}</p>}
    {live ? <Working at={m.at} /> : m.seconds > 0 && <small className="muted">{m.seconds} soniyada</small>}
  </div>
);
const Focus = ({clock, fps, names, range}) => { const f = useFrame(clock), s = (x) => (x / fps).toFixed(1).replace('.', ','); return <p className="focus">{names.length ? `Tanlangan: ${names.length > 2 ? `${names.length} ta klip` : names.join(', ')}` : range ? `Oraliq: ${s(range.a)}-${s(range.b)} s` : `Ko'rsatkich: ${s(f)} s`}</p>; };

export const ClaudePanel = ({claude, prompt, project, clock, sel, range}) => {
  const {messages, running, limits} = claude;
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const list = useRef(), box = useRef(), clips = project.clips.filter((c) => sel.includes(c.id)), last = messages.at(-1);
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [messages.length, last?.text, last?.steps?.length, last?.error]);
  useEffect(() => { const b = box.current; b.style.height = 'auto'; b.style.height = `${Math.min(180, b.scrollHeight)}px`; }, [text]);
  const first = useRef(prompt); // ro'yxat sahifasida yozilgan topshiriq: muharrir ochilishi bilan bir marta ketadi
  useEffect(() => { if (claude.off || !first.current) return; const p = first.current; first.current = null; if (!messages.length) claude.send({prompt: p}).catch((e) => { setText(p); toast(e.message); }); }, [claude.off]);
  const go = async () => {
    if (!text.trim() || busy || running) return;
    setBusy(true);
    const at = clock.get(), context = [`ko'rsatkich ${at}-kadrda (${(at / project.fps).toFixed(2)} s)`, clips.length && `tanlangan kliplar: ${clips.slice(0, 12).map((c) => `${c.id} (${clipName(c)})`).join(', ')}`, range && `belgilangan oraliq: ${range.a}-${range.b} kadr`].filter(Boolean).join('; ');
    try { await claude.send({prompt: text, context}); setText(''); } catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="claude" role="tabpanel" aria-label="Claude">
      <header><h2>Claude</h2>{messages.length > 0 && <Btn className="small" icon={SquarePen} onClick={claude.reset} disabled={running}>Yangi suhbat</Btn>}</header>
      <div className="chat" ref={list}>
        {!messages.length ? (
          <div className="ready"><p className="muted">Mavzuni yozing yoki tayyoridan boshlang. Yoqmasa ⌘Z (Ctrl+Z) hammasini qaytaradi.</p>
            <ul>{READY.map(([t, p]) => <li key={t}><button type="button" onClick={() => { setText(p); box.current.focus(); }}><b>{t}</b><span>{p}</span></button></li>)}</ul></div>
        ) : messages.map((m, i) => (m.role === 'user' ? <p key={i} className="mine">{m.text}</p> : <Reply key={i} m={m} live={running && i === messages.length - 1} />))}
      </div>
      <div className="compose">
        {messages.length > 0 && <div className="chips">{READY.map(([t, p]) => <button key={t} type="button" title={p} disabled={running} onClick={() => { setText(p); box.current.focus(); }}>{t}</button>)}</div>}
        <div className="box">
          <textarea ref={box} rows={2} value={text} maxLength={8000} aria-label="Claude'ga topshiriq" placeholder="Mavzu, sinf va davomiyligini yozing" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
          <Focus clock={clock} fps={project.fps} names={clips.map(clipName)} range={range} />
          <div className="knobs">
            {running ? <Btn kind="round" icon={Square} title="To'xtatish" onClick={claude.stop} /> : <Btn kind="round" icon={ArrowUp} title="Yuborish" keys="Enter" onClick={go} disabled={!text.trim() || busy} />}
          </div>
        </div>
        <div className="foot"><Limits limits={limits} /></div>
      </div>
    </div>
  );
};
