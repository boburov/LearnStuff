import React from 'react';
import {bump, pop, ramp} from '../anim.js';
import {C, CARD, DISPLAY, NUM} from '../theme.js';

const CHART = 440;

export const Bars = ({f, props: p}) => {
  const rows = p.rows.map((r) => ({...r, value: Number(r.value) || 0}));
  const max = Math.max(1, ...rows.map((r) => r.value));
  const last = rows.length - 1;
  const at = (i) => p.firstAt + i * p.step;
  const peakAt = at(last) + 9;
  return (
    <div data-box style={{...CARD, width: 920, padding: '54px 50px 46px'}}>
      <div style={{fontSize: 46, fontWeight: 600, color: C.mute}}>{p.title}</div>
      <div style={{display: 'flex', alignItems: 'flex-end', gap: 24, height: CHART + 70, marginTop: 30, borderBottom: `3px solid ${C.line}`}}>
        {rows.map((r, i) => {
          const g = f >= at(i) ? pop(f, at(i), 15) : 0;
          return (
            <div key={i} style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
              <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: 48, ...NUM, marginBottom: 12, color: i === last ? C.brand : C.ink,
                opacity: ramp(f, at(i), at(i) + 6), transform: `scale(${i === last ? 1 + bump(f, peakAt, 0.25, 6) : 1})`}}>
                {Math.round(r.value * ramp(f, at(i), at(i) + 12))}
              </div>
              <div style={{width: '100%', height: (r.value / max) * CHART * g, borderRadius: '22px 22px 0 0', background: i === last ? C.brand : C.brandMid}} />
            </div>
          );
        })}
      </div>
      <div style={{display: 'flex', gap: 24, marginTop: 22}}>
        {rows.map((r, i) => <div key={i} style={{flex: 1, textAlign: 'center', fontSize: 44, fontWeight: 600, color: C.mute}}>{r.label}</div>)}
      </div>
    </div>
  );
};
