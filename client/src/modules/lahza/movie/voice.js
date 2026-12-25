/** So'zlarni o'qishga qulay bo'laklarga yig'adi: 4 so'z yoki 26 harfgacha, tinish belgisi va pauzada bo'linadi. */
export function toPhrases(words) {
  const out = []; let cur = [];
  const flush = () => { if (cur.length) out.push({text: cur.map((w) => w.text).join(' '), from: cur[0].from, to: cur.at(-1).to}); cur = []; };
  for (const w of words) {
    if (cur.length && (cur.length >= 4 || cur.map((x) => x.text).join(' ').length + w.text.length > 25 || w.from - cur.at(-1).to > 0.45)) flush();
    cur.push(w); if (/[.!?…:;,]$/.test(w.text)) flush();
  }
  flush(); return out;
}
