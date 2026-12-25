export const BASE = '/api/lahza';
export async function api(path, {method = 'GET', body, raw} = {}) {
  let r;
  try {
    r = await fetch(`${BASE}/${path}`, {method, body: raw ?? (body && JSON.stringify(body)), headers: body ? {'content-type': 'application/json'} : undefined});
  } catch { throw new Error("Server javob bermayapti. Internetni tekshirib, qayta urinib ko'ring."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `Xato (${r.status})`), {code: r.status});
  return j;
}
