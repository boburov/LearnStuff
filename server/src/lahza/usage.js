// Har o'qituvchining kunlik Claude API xarajati (dollar). Fayl: data/usage.json
import fs from 'node:fs';
import path from 'node:path';
import {DATA} from './store.js';

export const LIMIT = Number(process.env.LAHZA_DAILY_USD) || 2;
// $/1M token: [kirish, chiqish, keshdan o'qish, keshga yozish]. Boshqa model faqat zaxira (fallback) bo'lib ishlaydi.
const RATES = {'claude-opus-5-6': [4, 20, 0.2, 5]}, OTHER = [5, 25, 0.5, 6.25];
export const costOf = (model, u) => { const [i, o, r, w] = RATES[model] ?? OTHER; return ((u.input_tokens ?? 0) * i + (u.output_tokens ?? 0) * o + (u.cache_read_input_tokens ?? 0) * r + (u.cache_creation_input_tokens ?? 0) * w) / 1e6; };

const FILE = path.join(DATA, 'usage.json'), today = () => new Date().toLocaleDateString('sv', {timeZone: 'Asia/Tashkent'});
let state = null;
const now = () => {
  if (!state) { try { state = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } } // buzilgan fayl limitni jimgina nolga tushirmasin
  if (state?.day !== today()) state = {day: today(), users: {}};
  return state;
};
export const spent = (user) => now().users[user] ?? 0;
export function charge(user, usd) {
  const s = now(); s.users[user] = spent(user) + usd;
  fs.mkdirSync(DATA, {recursive: true}); fs.writeFileSync(FILE + '.tmp', JSON.stringify(s)); fs.renameSync(FILE + '.tmp', FILE);
}
export const limits = (user) => ({items: [{id: 'day', label: 'Bugungi limit', used: Math.min(100, Math.round((spent(user) / LIMIT) * 100))}]});
