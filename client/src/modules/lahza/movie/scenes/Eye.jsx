// Ko'z haqida bolalar videosi sahnalari. Har biri butun 1920x1080 kadrni chizadi.
import React from 'react';
import {inOut, pop, ramp} from '../anim.js';
import {BODY, C, DISPLAY} from '../theme.js';

const SKIN = '#ffd9bd', LID = '#f2b892', HAIR = '#4a2f23', IRIS = '#2f8f83', PUPIL = '#10131f', SUN = '#ffc93c', RED = '#ef5b4c';
const Svg = ({children}) => <svg data-box width="1920" height="1080" viewBox="0 0 1920 1080" style={{display: 'block', overflow: 'visible'}}>{children}</svg>;
// Markazi (x, y) da sakrab chiqadigan guruh
const Pop = ({f, at, x, y, children}) => (f < at ? null
  : <g transform={`translate(${x} ${y}) scale(${pop(f, at, 13)})`} opacity={ramp(f, at, at + 4)}>{children}</g>);
const T = ({x = 0, y = 0, size = 52, fill = C.ink, weight = 700, anchor = 'middle', font = DISPLAY, children}) => (
  <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" style={{fontFamily: font, fontSize: size, fontWeight: weight, fill}}>{children}</text>);
const Pill = ({w, h = 104, bg = '#fff', color = C.ink, size = 52, children}) => (
  <g><rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={bg} stroke={C.line} strokeWidth="3" /><T size={size} fill={color}>{children}</T></g>);
// Chizib boriladigan chiziq
const Draw = ({d, t, color, width = 10}) => (t <= 0 ? null
  : <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1 1" strokeDashoffset={1 - t} />);
const blink = (f, at) => Math.max(0, 1 - Math.abs(f - at) / 5);

const Iris = ({r, pupil}) => (
  <g>
    <circle r={r} fill={IRIS} stroke="#1d5f57" strokeWidth={r * 0.08} />
    {Array.from({length: 28}, (_, i) => <line key={i} x1="0" y1={-r * 0.45} x2="0" y2={-r * 0.88} stroke="#7fd0c2" strokeWidth={r * 0.035} strokeLinecap="round" transform={`rotate(${(i * 360) / 28})`} />)}
    <circle r={pupil} fill={PUPIL} />
    <circle cx={r * 0.3} cy={-r * 0.32} r={r * 0.17} fill="#fff" />
  </g>
);

/** Old tomondan ko'z. open: 0 yopiq, 1 ochiq. */
const FrontEye = ({id, w, open, look = 0, pupil}) => {
  const h = w * 0.34, o = Math.min(1, Math.max(0.02, open));
  const mid = h * 0.7 * (1 - o), top = -h * 2 * o + mid, bottom = h * 1.55 * o + mid;
  const shape = `M ${-w / 2} 0 Q 0 ${top} ${w / 2} 0 Q 0 ${bottom} ${-w / 2} 0 Z`;
  const dir = o > 0.4 ? -1 : 1;
  return (
    <g>
      <clipPath id={id}><path d={shape} /></clipPath>
      <path d={`M ${-w * 0.45} ${-h * 1.45} Q 0 ${-h * 2.2} ${w * 0.45} ${-h * 1.5}`} fill="none" stroke={HAIR} strokeWidth={w * 0.06} strokeLinecap="round" />
      <path d={shape} fill="#fff" />
      <g clipPath={`url(#${id})`}><g transform={`translate(${look} 0)`}><Iris r={h * 0.8} pupil={pupil ?? h * 0.36} /></g></g>
      <path d={shape} fill="none" stroke={LID} strokeWidth={w * 0.025} strokeLinejoin="round" />
      <path d={`M ${-w / 2} 0 Q 0 ${top} ${w / 2} 0`} fill="none" stroke={HAIR} strokeWidth={w * 0.022} strokeLinecap="round" />
      {[0.12, 0.24, 0.37, 0.5, 0.63, 0.76, 0.88].map((t) => {
        const x = -w / 2 + w * t, y = 2 * t * (1 - t) * top, dx = (t - 0.5) * w * 0.12;
        return <path key={t} d={`M ${x} ${y} q ${dx * 0.2} ${dir * w * 0.05} ${dx} ${dir * w * 0.085}`} fill="none" stroke={HAIR} strokeWidth={w * 0.016} strokeLinecap="round" />;
      })}
    </g>
  );
};

/** Kirish va yakun: katta ko'z ochiladi, qaraydi, pirpiraydi. */
export const EyeHero = ({f, props: p}) => {
  const open = ramp(f, 6, 24) * (1 - blink(f, 66)) * (1 - blink(f, 126));
  const look = ramp(f, 34, 48, 0, -70, inOut) + ramp(f, 80, 96, 0, 140, inOut) + ramp(f, 108, 120, 0, -70, inOut);
  const stars = [[260, 430, SUN, 12], [1660, 470, C.warm, 22], [330, 900, C.brandMid, 32], [1590, 880, IRIS, 42], [160, 660, C.warm, 52], [1780, 670, SUN, 62]];
  return (
    <Svg>
      <g transform={`translate(960 ${p.y}) scale(${0.9 + 0.1 * pop(f, 0, 14)})`}>
        <circle r={340 + ramp(f, 0, 180, 0, 50)} fill={SKIN} opacity="0.55" />
        <FrontEye id="hero" w={700}open={open} look={look} />
      </g>
      {stars.map(([x, y, c, at], i) => (
        <Pop key={i} f={f} at={at} x={x} y={y - ramp(f, at, at + 130, 0, 40)}>
          <path d="M0 -38 L10 -10 L38 0 L10 10 L0 38 L-10 10 L-38 0 L-10 -10 Z" fill={c} transform={`rotate(${f * (i % 2 ? 1.4 : -1.4)})`} />
        </Pop>
      ))}
    </Svg>
  );
};

/** Ko'zning qo'riqchilari: qosh, kiprik, qovoq. */
export const EyeGuards = ({f, props: p}) => {
  const at = [p.firstAt, p.firstAt + p.step, p.firstAt + 2 * p.step];
  const lit = (i) => f >= at[i] && (i === 2 || f < at[i + 1]);
  const open = 1 - blink(f, at[2] + 14) - blink(f, at[2] + 30);
  const marks = [[660, 355], [790, 545], [720, 690]];
  return (
    <Svg>
      <circle cx="560" cy="640" r="390" fill={SKIN} />
      <g transform="translate(560 640)"><FrontEye id="guard" w={620} open={open} /></g>
      {[0, 1, 2].map((i) => {
        const y = 390 + i * 230, [mx, my] = marks[i];
        return (
          <g key={i}>
            <Draw d={`M ${mx} ${my} C ${mx + 200} ${my} 960 ${y} 1080 ${y}`} t={ramp(f, at[i], at[i] + 12)} color={lit(i) ? C.brand : C.line} width={8} />
            <Pop f={f} at={at[i]} x={mx} y={my}><circle r="20" fill={C.brand} stroke="#fff" strokeWidth="6" /></Pop>
            <Pop f={f} at={at[i] + 8} x={1440} y={y}>
              <rect x="-360" y="-95" width="720" height="190" rx="44" fill="#fff" stroke={lit(i) ? C.brand : C.line} strokeWidth={lit(i) ? 7 : 3} />
              <T y={-32} size={66} fill={C.brand}>{p.rows[i]?.label}</T>
              <T y={42} size={46} weight={600} fill={C.mute} font={BODY}>{p.rows[i]?.note}</T>
            </Pop>
          </g>
        );
      })}
    </Svg>
  );
};

/** Qorachiq: yorug'da kichrayadi, qorong'ida kattalashadi. */
export const EyePupil = ({f, props: p}) => {
  const d = p.darkAt;
  const dark = ramp(f, d, d + 20, 0, 1, inOut);
  const l = p.lightAt;
  const pupil = 108 - ramp(f, l, l + 26, 0, 58, inOut) + ramp(f, d + 8, d + 40, 0, 130, inOut);
  return (
    <Svg>
      <rect x="-100" y="-100" width="2120" height="1280" fill="#1b1f4b" opacity={dark} />
      <g transform={`translate(960 590) scale(${pop(f, 0, 15)})`}>
        <circle r="300" fill="#fff" /><Iris r={235} pupil={pupil} />
      </g>
      <Pop f={f} at={l - 6} x={320} y={560}>
        <g opacity={1 - dark}>
          <g transform={`rotate(${f * 1.2})`}>{Array.from({length: 10}, (_, i) => <line key={i} x1="0" y1="-135" x2="0" y2="-180" stroke={SUN} strokeWidth="18" strokeLinecap="round" transform={`rotate(${i * 36})`} />)}</g>
          <circle r="105" fill={SUN} />
        </g>
      </Pop>
      <Pop f={f} at={d + 6} x={1600} y={520}>
        <path d="M 20 -120 A 120 120 0 1 0 110 70 A 95 95 0 0 1 20 -120 Z" fill="#ffe9a8" />
        {[[-190, -90], [150, -150], [-120, 150]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={9 + 4 * Math.sin(f / 7 + i * 2)} fill="#fff" />)}
      </Pop>
      {f < d && <Pop f={f} at={l + 16}x={960} y={975}><Pill w={1040}>{p.light}</Pill></Pop>}
      <Pop f={f} at={d + 32} x={960} y={975}><Pill w={1180} bg={SUN}>{p.night}</Pill></Pop>
    </Svg>
  );
};

const Apple = ({s = 1}) => (
  <g transform={`scale(${s})`}>
    <path d="M0 -70 C 60 -120 130 -60 115 20 C 102 95 45 120 0 95 C -45 120 -102 95 -115 20 C -130 -60 -60 -120 0 -70 Z" fill={RED} />
    <path d="M0 -72 Q 0 -115 20 -135" fill="none" stroke={HAIR} strokeWidth="14" strokeLinecap="round" />
    <path d="M12 -112 Q 55 -150 88 -112 Q 45 -85 12 -112 Z" fill="#3fa35b" />
  </g>
);

/** Yon tomondan kesilgan ko'z (markazi 0,0, radiusi 300). */
const CutEye = () => (
  <g>
    <path d="M 270 70 C 360 90 390 140 440 150" fill="none" stroke="#e9b949" strokeWidth="56" strokeLinecap="round" />
    <circle r="300" fill="#eef7ff" stroke="#b9c8dc" strokeWidth="18" />
    <path d="M 165 -245 A 295 295 0 0 1 165 245" fill="none" stroke={C.warm} strokeWidth="26" strokeLinecap="round" />
    <path d="M -245 -170 C -385 -110 -385 110 -245 170" fill="#cfe9ff" fillOpacity="0.8" stroke="#5aa7e0" strokeWidth="12" />
    <path d="M -240 -168 L -240 -62 M -240 62 L -240 168" stroke={IRIS} strokeWidth="34" strokeLinecap="round" />
    <ellipse cx="-180" cy="0" rx="52" ry="118" fill="#bfe3f7" stroke="#5aa7e0" strokeWidth="8" />
  </g>
);

/** Yorug'lik yo'li: olma, shox parda, qorachiq, gavhar, to'r parda (rasm teskari). */
export const EyePath = ({f, props: p}) => {
  const at = [p.corneaAt, p.pupilAt, p.lensAt, p.retinaAt];
  const ray = ramp(f, p.rayAt, at[3], 0, 1, (x) => x);
  const marks = [[710, 500, 500, 345, p.cornea], [820, 540, 850, 235, p.pupil], [880, 710, 700, 985, p.lens], [1365, 440, 1600, 300, p.retina]];
  return (
    <Svg>
      <g transform={`translate(1060 620) scale(${pop(f, 0, 16)})`}><CutEye /></g>
      <Pop f={f} at={8} x={250} y={620}><Apple s={1.15} /></Pop>
      <Draw d="M 250 500 L 690 560 L 880 620 L 1335 680" t={ray} color={SUN} width={12} />
      <Draw d="M 250 735 L 690 680 L 880 620 L 1335 555" t={ray} color={C.warm} width={12} />
      {f > at[3] && [0, 1, 2].map((i) => {
        const t = ((f - at[3]) / 40 + i / 3) % 1;
        return <circle key={i} cx={250 + 440 * Math.min(1, t * 2.5) + 645 * Math.max(0, (t - 0.4) / 0.6)} cy={500 + 60 * Math.min(1, t * 2.5) + 120 * Math.max(0, (t - 0.4) / 0.6)} r="11" fill="#fff" stroke={SUN} strokeWidth="6" />;
      })}
      <Pop f={f} at={at[3]} x={1285} y={620}><g transform="rotate(180)"><Apple s={0.62} /></g></Pop>
      {marks.map(([x, y, lx, ly, text], i) => (
        <g key={i}>
          <Draw d={`M ${x} ${y} L ${lx} ${ly}`} t={ramp(f, at[i], at[i] + 9)} color={C.brand} width={6} />
          <Pop f={f} at={at[i]} x={x} y={y}><circle r="15" fill={C.brand} stroke="#fff" strokeWidth="5" /></Pop>
          <Pop f={f} at={at[i] + 6} x={lx} y={ly}><Pill w={i === 3 ? 380 : 340} size={48}>{text}</Pill></Pop>
        </g>
      ))}
      <Pop f={f} at={p.flipAt} x={1600} y={950}><Pill w={480} bg={C.brand} color="#fff">{p.flip}</Pill></Pop>
    </Svg>
  );
};

const BRAIN = 'M -200 40 C -250 -40 -200 -130 -110 -125 C -90 -200 40 -210 80 -145 C 170 -180 250 -90 210 -20 C 270 40 220 140 130 125 C 90 190 -30 180 -60 130 C -140 160 -230 120 -200 40 Z';

/** Signal miyaga boradi va miya rasmni to'g'rilaydi. */
export const EyeBrain = ({f, props: p}) => {
  const a = p.sendAt, b = p.flipAt;
  const turn = ramp(f, b, b + 22, 180, 0, inOut);
  const path = [[650, 665], [780, 850], [1060, 420], [1220, 560]];
  const on = (t) => [0, 1].map((k) => (1 - t) ** 3 * path[0][k] + 3 * (1 - t) ** 2 * t * path[1][k] + 3 * (1 - t) * t * t * path[2][k] + t ** 3 * path[3][k]);
  return (
    <Svg>
      <g transform={`translate(400 610) scale(${0.85 * pop(f, 0, 16)})`}><CutEye /></g>
      <g transform="translate(400 610) rotate(180)"><Apple s={0.55} /></g>
      <Draw d={`M ${path[0]} C ${path[1]} ${path[2]} ${path[3]}`} t={ramp(f, 10, a)} color="#e9b949" width={34} />
      {[0, 1, 2, 3].map((i) => {
        const run = (f - a) / 34 - i / 4;
        if (run < 0) return null;
        const [x, y] = on(run % 1);
        return <circle key={i} cx={x} cy={y} r="24" fill={SUN} stroke="#fff" strokeWidth="8" />;
      })}
      <g transform={`translate(1420 590) scale(${1.25 * pop(f, 12, 14)})`}>
        <path d={BRAIN} fill="#f7a8b8" stroke="#d96c85" strokeWidth="12" strokeLinejoin="round" />
        <path d="M -150 -40 q 60 -50 110 0 t 110 -10 M -130 60 q 50 40 110 0 t 120 20 M 20 -140 q -30 60 30 90" fill="none" stroke="#d96c85" strokeWidth="11" strokeLinecap="round" />
        <Pop f={f} at={b - 14} x={20} y={10}><circle r="105" fill="#fff" /><g transform={`rotate(${turn})`}><Apple s={0.62} /></g></Pop>
      </g>
      <Pop f={f} at={a} x={860} y={850}><Pill w={440}>{p.nerve}</Pill></Pop>
      <Pop f={f} at={24} x={1420} y={890}><Pill w={260}>{p.brain}</Pill></Pop>
      <Pop f={f} at={b + 22} x={960} y={1005}><Pill w={860} bg={C.brand} color="#fff">{p.done}</Pill></Pop>
    </Svg>
  );
};

/** To'r pardadagi ikki xil yordamchi: tayoqcha va kolbacha. */
export const EyeCells = ({f, props: p}) => {
  const a = p.rodAt, b = p.coneAt;
  const card = (x, at, bg, stroke) => <Pop f={f} at={at} x={x} y={630}><rect x="-400" y="-360" width="800" height="740" rx="60" fill={bg} stroke={stroke} strokeWidth="5" /></Pop>;
  const face = (
    <g><circle cx="-24" cy="-10" r="11" fill={PUPIL} /><circle cx="24" cy="-10" r="11" fill={PUPIL} /><path d="M -26 24 Q 0 48 26 24" fill="none" stroke={PUPIL} strokeWidth="9" strokeLinecap="round" /></g>
  );
  return (
    <Svg>
      {card(500, a, '#232861', '#3b4191')}
      {card(1420, b, '#fff', C.line)}
      <Pop f={f} at={a + 8} x={500} y={540}>
        <g transform={`translate(0 ${10 * Math.sin(f / 11)})`}><rect x="-60" y="-190" width="120" height="330" rx="60" fill="#c9d2ff" /><g transform="translate(0 -90)">{face}</g></g>
      </Pop>
      {[[210, 400], [800, 450], [240, 680], [780, 700]].map(([x, y], i) => (
        <Pop key={i} f={f} at={a + 20 + i * 8} x={x} y={y}><circle r={12 + 4 * Math.sin(f / 6 + i)} fill="#ffe9a8" /></Pop>
      ))}
      <Pop f={f} at={a + 24} x={500} y={800}><T size={72} fill="#fff">{p.rod}</T></Pop>
      <Pop f={f} at={a + 40} x={500} y={905}><T size={44} weight={600} fill="#c9d2ff" font={BODY}>{p.rodNote}</T></Pop>
      {[[-210, RED], [0, '#3fa35b'], [210, '#3b74e0']].map(([x, c], i) => (
        <Pop key={c} f={f} at={b + 8 + i * 10} x={1420 + x} y={530}>
          <g transform={`translate(0 ${10 * Math.sin(f / 11 + i * 2)})`}><path d="M 0 -190 L 68 60 Q 70 135 0 135 Q -70 135 -68 60 Z" fill={c} stroke={c} strokeWidth="24" strokeLinejoin="round" /><g transform="translate(0 30)">{face}</g></g>
        </Pop>
      ))}
      <Pop f={f} at={b + 4} x={1420} y={800}><T size={72}>{p.cone}</T></Pop>
      <Pop f={f} at={b + 44}x={1420} y={905}><T size={44} weight={600} fill={C.mute} font={BODY}>{p.coneNote}</T></Pop>
    </Svg>
  );
};

/** Tajriba: ko'zni yumib ochib, oynada qorachiqqa qarash. */
export const EyeTry = ({f, props: p}) => {
  const a = p.closeAt, b = p.openAt, c = p.countAt, one = (b - c) / 10;
  const open = 1 - ramp(f, a, a + 8) + ramp(f, b, b + 8);
  const pupil = f < b ? 40 : 82 - ramp(f, b + 12, b + 44, 0, 52, inOut);
  const count = Math.min(10, 1 + Math.floor(Math.max(0, f - c) / one));
  return (
    <Svg>
      <g transform={`translate(960 590) scale(${pop(f, 0, 15)})`}>
        <circle r="350" fill={SKIN} stroke={C.brandMid} strokeWidth="30" />
        <FrontEye id="try" w={540} open={open} pupil={pupil} />
      </g>
      {f >= c && f < b && <Pop key={count} f={f} at={c + (count - 1) * one}x={1560} y={590}><circle r="120" fill={C.brand} /><T size={130} fill="#fff">{count}</T></Pop>}
      {f < a && <Pop f={f} at={10} x={960} y={1000}><Pill w={1000}>{p.step1}</Pill></Pop>}
      {f >= a && f < b && <Pop f={f} at={a} x={960} y={1000}><Pill w={1000}>{p.step2}</Pill></Pop>}
      <Pop f={f} at={b} x={960} y={1000}><Pill w={1240} bg={SUN}>{p.step3}</Pill></Pop>
    </Svg>
  );
};

const ICONS = [
  <g><rect x="-75" y="-55" width="150" height="100" rx="14" fill={C.brand} /><rect x="-58" y="-40" width="116" height="70" rx="6" fill="#cfe9ff" /><path d="M -35 68 H 35 M 0 45 V 68" stroke={C.brand} strokeWidth="14" strokeLinecap="round" /></g>,
  <g><circle r="42" fill={SUN} />{Array.from({length: 8}, (_, i) => <line key={i} y1="-58" y2="-76" stroke={SUN} strokeWidth="12" strokeLinecap="round" transform={`rotate(${i * 45})`} />)}<path d="M -70 70 L 70 -70" stroke={RED} strokeWidth="18" strokeLinecap="round" /></g>,
  <g><path d="M -40 70 V -10 q 0 -18 16 -18 q 16 0 16 18 V -55 q 0 -18 16 -18 q 16 0 16 18 V -5 q 30 -20 40 0 L 30 70 Z" fill={SKIN} stroke={LID} strokeWidth="9" strokeLinejoin="round" /><circle cx="52" cy="-48" r="17" fill="#5aa7e0" /><circle cx="68" cy="-12" r="10" fill="#5aa7e0" /></g>,
  <g transform="rotate(35)"><path d="M -34 -30 Q 0 -52 34 -30 L 5 78 Q 0 86 -5 78 Z" fill="#f39a3d" /><path d="M 0 -42 L -28 -82 M 0 -42 V -90 M 0 -42 L 28 -82" stroke="#3fa35b" strokeWidth="14" strokeLinecap="round" /></g>,
];

/** Ko'zni asrash qoidalari. */
export const EyeCare = ({f, props: p}) => (
  <Svg>
    {p.rows.slice(0, 4).map((r, i) => {
      const at = p.firstAt + i * p.step, x = i % 2 ? 1400 : 520, y = i < 2 ? 450 : 810;
      return (
        <Pop key={i} f={f} at={at} x={x} y={y}>
          <rect x="-430" y="-155" width="860" height="310" rx="52" fill="#fff" stroke={C.line} strokeWidth="4" />
          <circle cx="-285" r="108" fill={C.warmSoft} />
          <g transform={`translate(-285 0) scale(${pop(f, at + 8, 9)})`}>{ICONS[i]}</g>
          <T x={-145} y={-38} anchor="start" size={58} fill={C.brand}>{r.label}</T>
          <T x={-145} y={44} anchor="start" size={44} weight={600} fill={C.mute} font={BODY}>{r.note}</T>
        </Pop>
      );
    })}
  </Svg>
);
