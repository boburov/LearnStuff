import {MoreHorizontal, X} from 'lucide-react';
import React, {useEffect, useId, useRef, useState, useSyncExternalStore} from 'react';

export const FORMATS = [
  {id: 'dars', label: 'Dars, YouTube', ratio: '16:9', width: 1920, height: 1080},
  {id: 'reels', label: 'Telefon uchun', ratio: '9:16', width: 1080, height: 1920},
  {id: 'kvadrat', label: 'Kvadrat', ratio: '1:1', width: 1080, height: 1080},
];
export const Btn = ({icon: I, children, kind = 'plain', title, keys, className = '', ...p}) => (
  <button type="button" className={`btn ${kind} ${children ? '' : 'square'} ${className}`} title={title && (keys ? `${title}  (${keys})` : title)} aria-label={children ? undefined : title} {...p}>
    {I && <I size={17} strokeWidth={1.9} aria-hidden />}{children}
  </button>
);

/** Menyu brauzerning o'z popover'ida: hech qaysi panel ichida qirqilib qolmaydi. */
export const Menu = ({items, title = 'Amallar', icon = MoreHorizontal}) => {
  const id = useId(), ref = useRef(), btn = useRef();
  const place = (e) => {
    if (e.newState !== 'open') return;
    const b = btn.current.getBoundingClientRect(), m = ref.current, h = m.offsetHeight;
    m.style.left = `${Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, b.left))}px`;
    m.style.top = `${b.bottom + h + 12 > innerHeight ? b.top - h - 4 : b.bottom + 4}px`;
  };
  return (
    <span ref={btn} className="menu-wrap" onPointerDown={(e) => e.stopPropagation()}>
      <Btn icon={icon} title={title} popoverTarget={id} className="small" />
      <div id={id} ref={ref} popover="auto" className="menu" onToggle={place}>
        {items.filter(Boolean).map((it) => (
          <button key={it.label} type="button" disabled={it.disabled} className={it.danger ? 'danger' : ''} onClick={() => { ref.current.hidePopover(); it.run(); }}>
            <it.icon size={16} strokeWidth={1.9} aria-hidden />{it.label}</button>
        ))}
      </div>
    </span>
  );
};

let toasts = []; const subs = new Set();
const emit = (t) => { toasts = t; subs.forEach((f) => f()); };
export const toast = (text, action) => {
  const t = {id: Math.random(), text, action};
  emit([...toasts.slice(-2), t]);
  setTimeout(() => emit(toasts.filter((x) => x !== t)), action ? 9000 : 5000);
};
export const Toasts = () => {
  const list = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => toasts);
  return (
    <div className="lahza toasts" role="status">{list.map((t) => (
      <div key={t.id} className="toast">{t.text}
        {t.action && <button type="button" onClick={() => { emit(toasts.filter((x) => x !== t)); t.action.run(); }}>{t.action.label}</button>}
        <button type="button" className="x" aria-label="Yopish" onClick={() => emit(toasts.filter((x) => x !== t))}><X size={15} /></button>
      </div>))}</div>
  );
};

export const Dialog = ({title, onClose, children}) => {
  const ref = useRef();
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); d.querySelector('input:not([type])')?.focus(); }, []);
  return <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}><div className="dialog"><header><h2>{title}</h2><Btn icon={X} title="Yopish" onClick={() => ref.current.close()} /></header>{children}</div></dialog>;
};

/** Yozib bo'lgach (Enter yoki chiqqanda) saqlanadigan nom maydoni. */
export const NameInput = ({value, onSave, label, className = ''}) => {
  const [v, set] = useState(value);
  useEffect(() => set(value), [value]);
  return <input className={`name ${className}`} aria-label={label} value={v} maxLength={60} style={{width: `${Math.max(4, v.length + 1)}ch`}} onChange={(e) => set(e.target.value)}
    onBlur={() => (v.trim() ? v.trim() !== value && onSave(v.trim()) : set(value))}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { set(value); requestAnimationFrame(() => e.target.blur()); } }} />;
};
