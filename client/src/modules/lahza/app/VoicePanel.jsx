import {Loader2, Pause, Play} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {place} from '../movie/model.js';
import {make} from '../movie/registry.js';
import {toPhrases} from '../movie/voice.js';
import {api, BASE} from './api.js';
import {Btn, toast} from './ui.jsx';

export const VoicePanel = ({id, project, set, clock, tracks}) => {
  const audio = useRef(null), [text, setText] = useState(''), [speed, setSpeed] = useState(1);
  const [caps, setCaps] = useState(true), [busy, setBusy] = useState(false), [playing, setPlaying] = useState(false), [warming, setWarming] = useState(false);
  useEffect(() => () => audio.current?.pause(), []);
  const listen = () => {
    if (playing) { audio.current.pause(); return setPlaying(false); }
    audio.current = new Audio(`${BASE}/ovoz?speed=${speed}&text=${encodeURIComponent((text.trim() || 'Assalomu alaykum! Bugungi darsni boshlaymiz.').slice(0, 600))}`);
    audio.current.onended = () => setPlaying(false); setWarming(true);
    audio.current.play().then(() => setPlaying(true), () => toast("Ovozni ochib bo'lmadi. Matnda o'qilmaydigan belgi bo'lishi mumkin.")).finally(() => setWarming(false));
  };
  const go = async () => {
    const at = clock.get(); setBusy(true);
    try { add(await api(`ovoz/${id}`, {method: 'POST', body: {text, speed}}), at); setText(''); toast('Diktor tayyor'); } catch (e) { toast(e.message); } finally { setBusy(false); }
  };
  return (
    <section className="voice" aria-label="Diktor">
      <header><h3>Diktor</h3><Btn className="small" icon={playing ? Pause : Play} title={playing ? "To'xtatish" : text.trim() ? "Matnni eshitib ko'rish" : 'Namunasini eshitish'} onClick={listen} disabled={warming} /></header>
      <textarea rows={5} maxLength={5000} aria-label="Diktor o'qiydigan matn" placeholder="Diktor o'qiydigan matn" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="field"><label htmlFor="v-speed">Tezligi</label><div className="ctl"><input id="v-speed" type="range" min={0.7} max={1.2} step={0.05} value={speed} style={{'--fill': `${((speed - 0.7) / 0.5) * 100}%`}} onChange={(e) => setSpeed(+e.target.value)} /><output>{speed.toFixed(2).replace('.', ',')}x</output></div></div>
      <label className="switch"><span>Subtitr ham qo'shilsin</span><input type="checkbox" role="switch" checked={caps} onChange={(e) => setCaps(e.target.checked)} /></label>
      <div className="make"><span className="muted">Ko'rsatkich turgan joyga qo'shiladi</span><Btn kind="primary" icon={busy ? Loader2 : undefined} className={busy ? 'spin' : ''} disabled={!text.trim() || busy} onClick={go}>{busy ? 'Yozilmoqda' : 'Yozdirish'}</Btn></div>
    </section>
  );
};
