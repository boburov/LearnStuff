import {ArrowLeft, Check, CloudOff, Download, Loader2, Redo2, Undo2} from 'lucide-react';
import {Link} from 'react-router-dom';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {duplicate, place, projectEnd, remove, split, cutRange} from '../movie/model.js';
import {api} from './api.js';
import {useClaude} from './ClaudePanel.jsx';
import {ExportPanel} from './ExportPanel.jsx';
import {Inspector} from './Inspector.jsx';
import {Library} from './Library.jsx';
import {Stage} from './Stage.jsx';
import {makeClock, useHistory} from './state.js';
import {Timeline} from './Timeline.jsx';
import {Btn, NameInput, toast} from './ui.jsx';

/** Avtosaqlash. rev fayl vaqtini kuzatadi: Claude loyihani tashqaridan o'zgartirsa, ustidan yozib yuborilmaydi. */
function useSync(id, h) {
  const {project, load, live, commit, dragging} = h;
  const rev = useRef(null), saved = useRef(null), busy = useRef(null);
  const [status, setStatus] = useState('load'), [error, setError] = useState('');
  const open = useCallback(() => api(`projects/${id}`).then((r) => { rev.current = r.rev; saved.current = r.project; load(r.project); setStatus('ok'); }, (e) => { setStatus('fatal'); setError(e.message); }), [id, load]);
  useEffect(() => { open(); }, [open]);

  const latest = useRef(project); latest.current = project;
  const save = useCallback(async (force) => {
    if (busy.current) await busy.current;
    const p = latest.current;
    if (!p || p === saved.current) return;
    setStatus('saving');
    busy.current = api(`projects/${id}`, {method: 'PUT', body: {project: p, rev: force ? undefined : rev.current}})
      .then((r) => { rev.current = r.rev; saved.current = p; setStatus('ok'); }, (e) => { setStatus(e.code === 409 ? 'conflict' : 'error'); setError(e.message); throw e; })
      .finally(() => { busy.current = null; });
    return busy.current;
  }, [id]);
  useEffect(() => {
    if (!project || dragging || project === saved.current || status === 'conflict') return;
    const t = setTimeout(() => save().catch(() => {}), 500);
    return () => clearTimeout(t);
  }, [project, dragging, save, status]);
  // Tashqi o'zgarish bitta undo qadami bo'lib kiradi: yoqmasa ⌘Z.
  const take = useCallback((r, more) => {
    rev.current = r.rev;
    if (JSON.stringify(r.project) !== JSON.stringify(latest.current)) { saved.current = r.project; latest.current = r.project; live(r.project); }
    if (!more) commit();
  }, [live, commit]);
  const pull = useCallback(async (more) => { const r = await api(`projects/${id}`).catch(() => null); if (r) take(r, more); else if (!more) commit(); }, [id, take, commit]);
  useEffect(() => { // oynaga qaytganda: tashqarida o'zgargan bo'lsa yangisini olamiz
    const focus = async () => {
      if (latest.current !== saved.current || !rev.current) return;
      const r = await api(`projects/${id}`).catch(() => null);
      if (r && r.rev !== rev.current && latest.current === saved.current) { take(r); toast('Loyihaning yangi versiyasi yuklandi'); }
    };
    const leave = (e) => { if (latest.current !== saved.current) { save().catch(() => {}); e.preventDefault(); } };
    addEventListener('focus', focus); addEventListener('beforeunload', leave);
    return () => { removeEventListener('focus', focus); removeEventListener('beforeunload', leave); save().catch(() => {}); };
  }, [id, take, save]);
  return {status, error, save, reopen: open, pull};
}

const STATUS = {ok: [Check, 'Saqlandi'], saving: [Loader2, 'Saqlanmoqda'], error: [CloudOff, 'Saqlanmadi'], conflict: [CloudOff, 'Saqlanmadi']};

const idle = () => {};

export const Editor = ({id, prompt}) => {
  const raw = useHistory();
  const sync = useSync(id, raw);
  const claude = useClaude(id, sync);
  // Claude ishlayotganda loyihani faqat u o'zgartiradi: ikki tomonlama yozish bir-birini yo'qotmasin.
  const h = useMemo(() => (claude.running ? {...raw, set: idle, live: idle, commit: idle, drop: idle, undo: idle, redo: idle, canUndo: false, canRedo: false} : raw), [raw, claude.running]);
  const {project, set, undo, redo} = h;
  const clock = useMemo(makeClock, []);
  const player = useRef(null);
  const [sel, setSel] = useState([]), [range, setRange] = useState(null), [exporting, setExporting] = useState(false);
  const clipboard = useRef([]);
  const total = project ? projectEnd(project) : 1;

  useEffect(() => { if (project) document.title = project.name; }, [project?.name]);
  const picked = useMemo(() => (project ? sel.filter((x) => project.clips.some((c) => c.id === x)) : []), [project, sel]);

  const seek = useCallback((f) => {
    const t = Math.max(0, Math.min(total - 1, Math.round(f)));
    player.current?.pause(); player.current?.seekTo(t); clock.set(t);
  }, [clock, total]);
  useEffect(() => { if (clock.get() > total - 1) seek(total - 1); }, [total, clock, seek]);

  const act = useMemo(() => ({
    add: (clip) => { set((p) => place(p, clip)); setSel([clip.id]); },
    split: () => set((p) => split(p, clock.get(), picked)),
    remove: () => { set((p) => remove(p, picked)); setSel([]); },
    copy: () => { clipboard.current = project?.clips.filter((c) => picked.includes(c.id)) ?? []; },
    paste: () => {
      const src = clipboard.current; if (!src.length) return;
      const first = Math.min(...src.map((c) => c.start));
      const fresh = src.map((c) => ({...structuredClone(c), id: Math.random().toString(36).slice(2, 10), start: c.start - first + clock.get()}));
      set((p) => fresh.reduce(place, p)); setSel(fresh.map((c) => c.id));
    },
    duplicate: () => { if (!project) return; const [p, ids] = duplicate(project, picked); set(() => p); setSel(ids); },
    cut: () => { if (range && range.b > range.a) { set((p) => cutRange(p, range.a, range.b)); seek(range.a); setRange(null); } },
    mark: (side) => setRange((r) => {
      const f = clock.get();
      if (side === 'a') return {a: f, b: r && r.b > f ? r.b : total};
      return {a: r && r.a < f + 1 ? r.a : 0, b: f + 1};
    }),
  }), [set, clock, picked, project, range, seek, total]);

  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.('input,textarea,select,dialog,[popover]')) return;
      const k = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey;
      const go = (fn) => { e.preventDefault(); fn(); };
      if (cmd) {
        if (k === 'z') return go(e.shiftKey ? redo : undo);
        if (k === 'c' && picked.length) return go(act.copy);
        if (k === 'v') return go(act.paste);
        if (k === 'd') return go(act.duplicate);
        if (k === 'a') return go(() => setSel(project.clips.map((c) => c.id)));
        return;
      }
      if (k === ' ') return go(() => player.current?.toggle());
      if (k === 's') return go(act.split);
      if (k === 'i') return go(() => act.mark('a'));
      if (k === 'o') return go(() => act.mark('b'));
      if (k === 'x' && range) return go(act.cut);
      if ((k === 'delete' || k === 'backspace') && picked.length) return go(act.remove);
      if (k === 'escape') { setSel([]); setRange(null); }
      if (k === 'arrowleft' || k === 'arrowright') return go(() => seek(clock.get() + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 10 : 1)));
      if (k === 'home') return go(() => seek(0));
      if (k === 'end') return go(() => seek(total - 1));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [act, undo, redo, picked, project, range, seek, clock, total]);

  if (sync.status === 'fatal') return <main className="home"><div className="empty"><h2>Video ochilmadi</h2><p>{sync.error}</p><Link className="btn outline" to="/video">Videolarga qaytish</Link></div></main>;
  if (!project) return <div className="editor loading" aria-busy="true" />;
  const [Icon, text] = claude.running ? [Loader2, 'Claude ishlayapti'] : STATUS[sync.status] ?? STATUS.saving;
  return (
    <div className={`editor ${claude.running ? 'busy' : ''}`}>
      <header className="top">
        <Link className="btn square" to="/video" title="Videolarga qaytish" aria-label="Videolarga qaytish"><ArrowLeft size={18} strokeWidth={1.9} /></Link>
        <NameInput value={project.name} label="Loyiha nomi" onSave={(name) => set((p) => ({...p, name}))} />
        <span className={`status ${claude.running ? 'saving' : sync.status}`} role="status"><Icon size={14} aria-hidden />{text}</span>
        <div className="mid"><Btn icon={Undo2} title="Bekor qilish" keys="⌘Z" onClick={undo} disabled={!h.canUndo} /><Btn icon={Redo2} title="Qaytarish" keys="⇧⌘Z" onClick={redo} disabled={!h.canRedo} /></div>
        <Btn kind="primary" icon={Download} onClick={() => setExporting(true)} disabled={!project.clips.length || claude.running}>Eksport</Btn>
      </header>
      {(sync.status === 'conflict' || sync.status === 'error') && (
        <div className="notice" role="alert">
          {sync.status === 'conflict' ? "Loyiha boshqa joyda ham o'zgartirilgan. Qaysi versiya qolsin?" : sync.error}
          {sync.status === 'conflict' ? <><Btn kind="outline" onClick={sync.reopen}>Yangisini ochish</Btn><Btn kind="outline" onClick={() => sync.save(true).catch(() => {})}>Menikini saqlash</Btn></> : <Btn kind="outline" onClick={() => sync.save().catch(() => {})}>Qayta saqlash</Btn>}
        </div>)}
      <Library id={id} project={project} set={set} clock={clock} add={act.add} claude={claude} prompt={prompt} sel={picked} range={range} />
      <Stage h={h} player={player} clock={clock} total={total} sel={picked} setSel={setSel} />
      <Inspector busy={claude.running} project={project} set={set} sel={picked} act={act} />
      <Timeline h={h} player={player} clock={clock} total={total} seek={seek} sel={picked} setSel={setSel} range={range} setRange={setRange} act={act} />
      {exporting && <ExportPanel id={id} save={sync.save} onClose={() => setExporting(false)} />}
    </div>
  );
};
