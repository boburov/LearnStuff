// O'qituvchilar: LAHZA_CODES="Dilnoza opa:uzun-kod-1,Jasur aka:uzun-kod-2". Cookie koddan imzolanadi: kod almashsa, eski kirish bekor bo'ladi.
import crypto from 'node:crypto';
import {fail, slug} from './store.js';

const same = (a, b) => { const [x, y] = [a, b].map((v) => crypto.createHash('sha256').update(String(v)).digest()); return crypto.timingSafeEqual(x, y); };
const sign = (t) => crypto.createHmac('sha256', t.code).update(`lahza:${t.id}`).digest('base64url');

export function parseCodes(raw = '') {
  const out = new Map();
  for (const part of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const i = part.lastIndexOf(':'), name = part.slice(0, i).trim(), code = part.slice(i + 1).trim(), id = slug(name, '');
    if (i < 1 || !id || code.length < 10 || out.has(id)) { console.error(`[lahza] LAHZA_CODES: "${name}" o'tkazib yuborildi (kod kamida 10 belgi, ismlar har xil bo'lsin)`); continue; }
    out.set(id, {id, name, code});
  }
  return out;
}
const teachers = parseCodes(process.env.LAHZA_CODES);

export function userOf(req) {
  const [id, mac] = /(?:^|;\s*)lahza=([a-z0-9-]+)\.([\w-]+)/.exec(req.headers.cookie ?? '')?.slice(1) ?? [], t = teachers.get(id);
  if (!t || !same(mac, sign(t))) throw fail(401, 'Kirish kodi kerak');
  return t;
}
const cookie = (req, v, age) => `lahza=${v}; Path=/api/lahza; HttpOnly; SameSite=Strict; Max-Age=${age}${req.secure ? '; Secure' : ''}`;
const tries = new Map(), WINDOW = 15 * 60e3; // ip -> xato urinishlar vaqti
export function login(req, res, code) {
  if (!teachers.size) throw fail(503, "Bo'lim hali sozlanmagan: serverda LAHZA_CODES yo'q");
  const now = Date.now();
  for (const [ip, at] of tries) if (now - at.at(-1) > WINDOW) tries.delete(ip);
  const past = (tries.get(req.ip) ?? []).filter((x) => now - x < WINDOW);
  if (past.length >= 10) throw fail(429, "Juda ko'p urinish. 15 daqiqadan keyin qayta kiring.");
  const t = [...teachers.values()].find((x) => same(x.code, code));
  if (!t) { tries.set(req.ip, [...past, now]); throw fail(403, "Kod to'g'ri kelmadi. Harflarini tekshirib, qayta yozing."); }
  tries.delete(req.ip);
  res.setHeader('set-cookie', cookie(req, `${t.id}.${sign(t)}`, 90 * 86400));
  return {name: t.name};
}
export const logout = (req, res) => { res.setHeader('set-cookie', cookie(req, '', 0)); return {}; };
