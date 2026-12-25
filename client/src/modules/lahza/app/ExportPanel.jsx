import {Download, Link2} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {api} from './api.js';
import {Btn, Dialog, toast} from './ui.jsx';

export const ExportPanel = ({id, save, onClose}) => {
  const [job, setJob] = useState({state: 'run', progress: 0, step: 'Saqlanmoqda'});
  const started = useRef(false), alive = useRef(true);
  const start = async () => {
    setJob({state: 'run', progress: 0, step: 'Saqlanmoqda'});
    try {
      await save();
      let j = await api(`projects/${id}/export`, {method: 'POST'});
      while (alive.current && j.state === 'run') { setJob(j); await new Promise((r) => setTimeout(r, 600)); j = await api(`exports/${j.id}`); }
      if (alive.current) setJob(j);
    } catch (e) { if (alive.current) setJob({state: 'error', error: e.message}); }
  };
  useEffect(() => { alive.current = true; if (!started.current) { started.current = true; start(); } return () => { alive.current = false; }; }, []);
  return (
    <Dialog title={{run: 'Video tayyorlanmoqda', done: 'Video tayyor', error: 'Video chiqmadi'}[job.state]} onClose={onClose}>
      {job.state === 'run' && <div className="progress"><div><span>{job.step}</span><b>{Math.round(job.progress * 100)}%</b></div><progress value={job.progress} aria-label="Tayyorlanish" /><p className="muted">Oynani yopsangiz ham video tayyorlanaveradi.</p></div>}
      {job.state === 'done' && <div className="done"><video src={job.url} controls playsInline /><p className="muted">Havolani o'quvchilarga yuborsangiz, video kirish kodisiz ochiladi.</p><footer><Btn kind="outline" icon={Link2} onClick={() => navigator.clipboard.writeText(new URL(job.url, location.href).href).then(() => toast('Havola nusxalandi'), () => toast("Nusxalab bo'lmadi"))}>Havolani nusxalash</Btn><a className="btn primary"  href={job.url} download><Download size={17} aria-hidden />Yuklab olish</a></footer></div>}
      {job.state === 'error' && <div className="done"><p>{job.error}</p><footer><Btn kind="primary" onClick={start}>Qayta urinish</Btn></footer></div>}
    </Dialog>
  );
};
