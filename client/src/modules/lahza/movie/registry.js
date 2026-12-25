// Klip turlari: editor, inspektor va server (Claude, tekshiruv) shu ro'yxatdan foydalanadi. JSX'siz, Node ham to'g'ridan-to'g'ri o'qiydi.
import {SCENES} from './scenes/index.js';
import {C, DISPLAY, FONTS} from './theme.js';

const TEXT = {text: 'Yangi matn', font: DISPLAY, size: 116, weight: 800, leading: 1.04, tracking: -0.025, color: C.ink, align: 'left', bg: '', padX: 60, padY: 32, radius: 40, pulse: 0};
const BUBBLE = {text: 'Yangi savol', width: 660, height: 172, size: 80, color: C.ink, bg: '#ffffff', open: false, openBg: C.bg, toX: 80, toY: 330, toSize: 116};
const LEAF = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M100 188C40 160 22 96 100 12c78 84 60 148 0 176Z" fill="#4caf6a"/><path d="M100 188V60M100 150l-34-30M100 120l30-28" fill="none" stroke="#2f7d49" stroke-width="7" stroke-linecap="round"/></svg>';

const f = (key, label, kind = 'text', more = {}) => ({key, label, kind, ...more});
const time = (key, label) => f(key, label, 'time');
const POP = {in: {type: 'pop', dur: 8}, out: {type: 'fade', dur: 8}};

// hue — timeline'dagi pastel rang oilasi (app.css: --hue-*)
const BUILTIN = {
  text: {label: 'Matn', hue: 'rose', dur: 60, x: 80, y: 330, width: (p) => p.width - 160, defaults: TEXT, in: {type: 'rise', dur: 8}, out: {type: 'none', dur: 0},
    name: (c) => c.props.text.replace(/\n/g, ' '),
    fields: [f('text', 'Matn', 'area'), f('font', 'Shrift', 'select', {options: FONTS}), f('size', "O'lcham", 'number', {min: 12, max: 400}), f('weight', 'Qalinlik', 'range', {min: 300, max: 800, step: 100}),
      f('align', 'Tekislash', 'select', {options: {left: 'Chapga', center: 'Markazga', right: "O'ngga"}}), f('color', 'Rang', 'color'), f('bg', 'Fon', 'color', {empty: true}),
      f('radius', 'Fon burchagi', 'range', {min: 0, max: 200, step: 4, when: (p) => p.bg}), f('pulse', 'Zarb oralig\'i (kadr)', 'number', {min: 0, max: 120})]},
  svg: {label: 'Chizma', hue: 'leaf', dur: 90, x: 400, y: 300, defaults: {svg: LEAF, width: 400, keys: [], linear: false, reveal: 'none', revealDur: 20}, ...POP,
    fields: [f('width', 'Kengligi', 'number', {min: 10, max: 4000}), f('reveal', 'Ochilishi', 'select', {options: {none: 'Birdan', left: 'Chapdan', right: "O'ngdan", top: 'Tepadan', bottom: 'Pastdan'}}), f('revealDur', 'Ochilish vaqti', 'time', {when: (p) => p.reveal !== 'none'}),
      f('keys', 'Harakat nuqtalari', 'rows', {cols: [['at', 'Kadr', 'number'], ['x', 'X', 'number'], ['y', 'Y', 'number'], ['scale', '%', 'number', 100], ['rotate', 'Burish', 'number'], ['opacity', "Ko'rin.", 'number', 100]]}),
      f('linear', 'Bir tekis harakat', 'bool'), f('svg', 'SVG kodi', 'area')]},
  bubble: {label: 'Savol pufagi', hue: 'rose', dur: 60, x: 80, y: 600, defaults: BUBBLE, ...POP, name: (c) => c.props.text.replace(/\n/g, ' '),
    fields: [f('text', 'Matn', 'area'), f('size', "O'lcham", 'number', {min: 20, max: 200}), f('width', 'Kengligi', 'number', {min: 100, max: 1900}), f('height', 'Balandligi', 'number', {min: 80, max: 900}),
      f('color', 'Rang', 'color'), f('bg', 'Fon', 'color'), f('open', 'Oxirida butun ekranga ochilsin', 'bool')]},
  dots: {label: 'Yozilyapti...', hue: 'peach', dur: 30, x: 780, y: 1290, defaults: {bg: '#2c27a5', color: '#ffffff'}, ...POP, fields: [f('bg', 'Fon', 'color'), f('color', 'Nuqta rangi', 'color')]},
  finger: {label: 'Barmoq bosishi', hue: 'peach', dur: 40, x: 488, y: 908, defaults: {tapAt: 20}, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0}, fields: [time('tapAt', 'Bosish vaqti')]},
  solid: {label: 'Fon', hue: 'sand', dur: 90, x: 0, y: 0, defaults: {color: '#f8fafc'}, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0}, fields: [f('color', 'Rang', 'color')]},
  camera: {label: 'Kamera', hue: 'lilac', dur: 75, x: 0, y: 0, defaults: {from: 1, to: 1.08, originX: 50, originY: 50, release: 0}, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0},
    name: (c) => `Kamera ${Math.round(c.props.from * 100)}% → ${Math.round(c.props.to * 100)}%`,
    fields: [f('from', 'Boshida', 'range', {min: 1, max: 2, step: 0.01, percent: true}), f('to', 'Oxirida', 'range', {min: 1, max: 2, step: 0.01, percent: true}), f('originX', 'Markaz, gorizontal', 'range', {min: 0, max: 100, step: 1}), f('originY', 'Markaz, vertikal', 'range', {min: 0, max: 100, step: 1}), time('release', 'Oxirida qaytish')]},
  video: {label: 'Video', hue: 'leaf', dur: 90, x: 0, y: 0, defaults: {fit: 'cover'}, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0}, fields: [f('fit', 'Joylashuv', 'select', {options: {cover: "To'ldirib", contain: "Sig'dirib"}})]},
  image: {label: 'Rasm', hue: 'leaf', dur: 90, x: 0, y: 0, defaults: {fit: 'contain'}, in: {type: 'fade', dur: 8}, out: {type: 'none', dur: 0}, fields: [f('fit', 'Joylashuv', 'select', {options: {cover: "To'ldirib", contain: "Sig'dirib"}})]},
  audio: {label: 'Ovoz', hue: 'mint', dur: 90, x: 0, y: 0, defaults: {}, in: {type: 'none', dur: 0}, out: {type: 'none', dur: 0}, fields: []},
};
const custom = ([k, s]) => [k, {hue: 'sky', dur: 75, x: 80, y: 600, defaults: {}, fields: [], in: {type: 'rise', dur: 8}, out: {type: 'none', dur: 0}, ...s}];
export const TYPES = {...Object.fromEntries(Object.entries(SCENES).map(custom)), ...BUILTIN};
export const clipName = (c) => c.name || TYPES[c.type].name?.(c) || TYPES[c.type].label;
/** Yetishmagan maydonlarni tur bo'yicha to'ldiradi (qo'lda yoki Claude yozgan qisqa kliplar uchun). */
export const fill = (c) => (TYPES[c.type] ? {...make(c.type, c), id: c.id} : c);
export const make = (type, over = {}) => {
  const t = TYPES[type];
  return {id: Math.random().toString(36).slice(2, 10), type, start: 0, dur: t.dur, offset: 0, x: t.x, y: t.y, scale: 1, opacity: 1, volume: 1, fadeIn: 0, fadeOut: 0, in: t.in, out: t.out, ...over,
    props: {...structuredClone(t.defaults), ...over.props}};
};
