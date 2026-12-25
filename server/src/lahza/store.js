// Loyihalar diskda: data/projects/<id>/{project.json, owner, chat.json, media/, exports/}.
// id oxiridagi tasodifiy qism sir vazifasini bajaradi: media va tayyor video havolasi o'quvchiga login so'ramay ochiladi.
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';

export const DATA = path.resolve(process.env.LAHZA_DATA || path.resolve(import.meta.dirname, '../../data'));
export const DIR = path.join(DATA, 'projects'), LIB = path.join(import.meta.dirname, 'library');
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;
export const fail = (code, message) => Object.assign(new Error(message), {code, http: true});
export const dirOf = (id) => { if (!ID.test(id ?? '')) throw fail(400, "Loyiha nomi noto'g'ri"); return path.join(DIR, id); };
const fileOf = (id) => path.join(dirOf(id), 'project.json');
export const slug = (s, or = 'loyiha') => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || or;
export const newId = (name) => `${slug(name)}-${crypto.randomBytes(8).toString('hex')}`;

export async function own(dir, user) {
  const owner = await fsp.readFile(path.join(dir, 'owner'), 'utf8').catch(() => null);
  if (owner !== user) throw fail(404, 'Loyiha topilmadi'); // birovniki borligini ham bildirmaymiz
}
export async function load(id) {
  try {
    const [raw, st] = await Promise.all([fsp.readFile(fileOf(id), 'utf8'), fsp.stat(fileOf(id))]);
    return {project: JSON.parse(raw), rev: String(st.mtimeMs)};
  } catch (e) {
    if (e.code === 'ENOENT') throw fail(404, 'Loyiha topilmadi');
    if (e instanceof SyntaxError) throw fail(500, "Loyiha fayli buzilgan, o'qib bo'lmadi");
    throw e;
  }
}
/** Server brauzeri (render) faqat o'zimizning fayllarni ochsin: tashqi manzil ham, CSS url() ham o'tmaydi. */
export function safe(p) {
  return p.clips.every((c) => c && typeof c === 'object' && (c.src === undefined || (/^\/(library|media)\/[\w./-]+$/.test(c.src) && !c.src.includes('..')))
    && ['color', 'bg', 'openBg', 'font', 'fit', 'align'].every((k) => c.props?.[k] === undefined || (/^[#\w\s'",.%()-]*$/.test(c.props[k]) && !/url/i.test(c.props[k]))));
}
export async function save(id, project, rev) {
  const size = (n) => Number.isInteger(n) && n >= 100 && n <= 1920;
  if (!Array.isArray(project?.tracks) || !Array.isArray(project?.clips) || !size(project.width) || !size(project.height) || project.fps !== 30) throw fail(400, "Loyiha ma'lumoti to'liq emas");
  if (!safe(project)) throw fail(400, "Loyihada ruxsat etilmagan manzil bor");
  if (rev && (await load(id)).rev !== rev) throw fail(409, "Loyiha boshqa joyda o'zgargan");
  await fsp.mkdir(path.join(dirOf(id), 'media'), {recursive: true});
  const tmp = fileOf(id) + '.tmp'; // yarim yozilgan fayl qolmasin
  await fsp.writeFile(tmp, JSON.stringify(project, null, 1));
  await fsp.rename(tmp, fileOf(id));
  return String((await fsp.stat(fileOf(id))).mtimeMs);
}
export async function create(user, project) {
  const id = newId(project.name);
  await save(id, project);
  await fsp.writeFile(path.join(dirOf(id), 'owner'), user);
  return id;
}
export async function list(user) {
  await fsp.mkdir(DIR, {recursive: true});
  const ids = (await fsp.readdir(DIR, {withFileTypes: true})).filter((d) => d.isDirectory() && ID.test(d.name)).map((d) => d.name);
  const all = await Promise.all(ids.map((id) => own(path.join(DIR, id), user).then(() => load(id)).then((r) => ({id, ...r}), (e) => (e.code === 404 ? null : {id, error: e.message}))));
  return all.filter(Boolean).sort((a, b) => Number(b.rev ?? 0) - Number(a.rev ?? 0));
}
