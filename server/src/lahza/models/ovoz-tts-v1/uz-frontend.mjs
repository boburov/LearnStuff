// Uzbek front end for the browser and Node: text -> phoneme ids with a stress feature.
//
// A port of ovoz_tts/uz_text.py (canonical, spoken) and ovoz_tts/text.py
// (normalize_text, pieces, tokenize, phonemize), front end "uz-1". It must change
// with those two files; `PYTHONPATH=. .venv/bin/python web/check_frontend.py`
// checks that both give the same ids and stress. No dependencies.
//
// Python vs JS, handled below:
// * Python's \w, \d, \s and \b are Unicode-aware; JS's are ASCII. `py()` turns a
//   Python pattern into a JS one with the same classes (\w = letters, numbers, _;
//   \d = Nd; \s = str.isspace(); \b from lookarounds on \w).
// * Python iterates code points; JS strings are UTF-16, so per-character loops use
//   Array.from / for..of.
// * int() reads any Nd digits and has no size limit: BigInt here.
// * str.strip() and unicodedata.combining() have no JS twin: PY_SPACE and the
//   combining-class table (from Python 3.10's Unicode 13.0) stand in.
// Characters added after Unicode 13.0 may still differ (JS uses its own Unicode
// tables for \p{...}, normalize() and toLowerCase()).

// ---------------------------------------------------------------- Python helpers

const PY_WORD = "\\p{L}\\p{N}_";
const PY_DIGIT = "\\p{Nd}";
const PY_SPACE = "\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const PY_BOUNDARY = `(?:(?<=[${PY_WORD}])(?![${PY_WORD}])|(?<![${PY_WORD}])(?=[${PY_WORD}]))`;

/** A Python `re` pattern as a JS RegExp (only \w \d \s \b differ for our patterns). */
function py(source, flags = "gu") {
  const classes = { w: PY_WORD, d: PY_DIGIT, s: PY_SPACE };
  let out = "";
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "\\") {
      const next = source[++i];
      if (classes[next]) out += inClass ? classes[next] : `[${classes[next]}]`;
      else if (next === "b" && !inClass) out += PY_BOUNDARY;
      else out += c + next;
      continue;
    }
    if (c === "[" && !inClass) inClass = true;
    else if (c === "]" && inClass) inClass = false;
    out += c;
  }
  return new RegExp(out, flags);
}

const SPACES = py(String.raw`\s+`);
const STRIP = new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, "gu");
const pyStrip = (s) => s.replace(STRIP, "");
const collapse = (s) => pyStrip(s.replace(SPACES, " "));

const IS_ALPHA = /^\p{L}+$/u; // str.isalpha()
const IS_UPPER = /^\p{Uppercase}$/u; // str.isupper() of one character
const IS_DIGIT = /^\p{Nd}$/u;

function pyError(name, message) {
  const error = new Error(message);
  error.name = name; // ValueError / IndexError, as Python raises them
  return error;
}

/** int() of a string of Nd digits (any script), as a BigInt. */
function pyInt(digits) {
  if (/^[0-9]+$/.test(digits)) return BigInt(digits);
  let n = 0n;
  for (const char of digits) {
    // Nd digits come in runs of ten, 0 to 9 (a Unicode stability rule).
    const cp = char.codePointAt(0);
    let start = cp;
    while (IS_DIGIT.test(String.fromCodePoint(start - 1))) start--;
    n = n * 10n + BigInt((cp - start) % 10);
  }
  return n;
}

// unicodedata.combining(c) != 0, Unicode 13.0 (Python 3.10), hex ranges.
const COMBINING_RANGES = `300-34e 350-36f 483-487 591-5bd 5bf 5c1-5c2 5c4-5c5 5c7 610-61a 64b-65f 670 6d6-6dc
6df-6e4 6e7-6e8 6ea-6ed 711 730-74a 7eb-7f3 7fd 816-819 81b-823 825-827 829-82d 859-85b 8d3-8e1 8e3-8ff 93c 94d
951-954 9bc 9cd 9fe a3c a4d abc acd b3c b4d bcd c4d c55-c56 cbc ccd d3b-d3c d4d dca e38-e3a e48-e4b eb8-eba ec8-ecb
f18-f19 f35 f37 f39 f71-f72 f74 f7a-f7d f80 f82-f84 f86-f87 fc6 1037 1039-103a 108d 135d-135f 1714 1734 17d2 17dd
18a9 1939-193b 1a17-1a18 1a60 1a75-1a7c 1a7f 1ab0-1abd 1abf-1ac0 1b34 1b44 1b6b-1b73 1baa-1bab 1be6 1bf2-1bf3 1c37
1cd0-1cd2 1cd4-1ce0 1ce2-1ce8 1ced 1cf4 1cf8-1cf9 1dc0-1df9 1dfb-1dff 20d0-20dc 20e1 20e5-20f0 2cef-2cf1 2d7f
2de0-2dff 302a-302f 3099-309a a66f a674-a67d a69e-a69f a6f0-a6f1 a806 a82c a8c4 a8e0-a8f1 a92b-a92d a953 a9b3 a9c0
aab0 aab2-aab4 aab7-aab8 aabe-aabf aac1 aaf6 abed fb1e fe20-fe2f 101fd 102e0 10376-1037a 10a0d 10a0f 10a38-10a3a
10a3f 10ae5-10ae6 10d24-10d27 10eab-10eac 10f46-10f50 11046 1107f 110b9-110ba 11100-11102 11133-11134 11173 111c0
111ca 11235-11236 112e9-112ea 1133b-1133c 1134d 11366-1136c 11370-11374 11442 11446 1145e 114c2-114c3 115bf-115c0
1163f 116b6-116b7 1172b 11839-1183a 1193d-1193e 11943 119e0 11a34 11a47 11a99 11c3f 11d42 11d44-11d45 11d97
16af0-16af4 16b30-16b36 16ff0-16ff1 1bc9e 1d165-1d169 1d16d-1d172 1d17b-1d182 1d185-1d18b 1d1aa-1d1ad 1d242-1d244
1e000-1e006 1e008-1e018 1e01b-1e021 1e023-1e024 1e026-1e02a 1e130-1e136 1e2ec-1e2ef 1e8d0-1e8d6 1e944-1e94a`;
const COMBINING = new RegExp(
  "[" + COMBINING_RANGES.split(/\s+/).map((r) => r.split("-").map((h) => `\\u{${h}}`).join("-")).join("") + "]",
  "gu",
);

// ---------------------------------------------------------------- uz_text.py

const UNITS = ["nol", "bir", "ikki", "uch", "toʻrt", "besh", "olti", "yetti", "sakkiz", "toʻqqiz"];
const TENS = { 1: "oʻn", 2: "yigirma", 3: "oʻttiz", 4: "qirq", 5: "ellik", 6: "oltmish", 7: "yetmish", 8: "sakson", 9: "toʻqson" };
const SCALES = [[10n ** 9n, "milliard"], [10n ** 6n, "million"], [1000n, "ming"]];
const NUMBER_VOWELS = new Set("aeiouoʻ");

// oʻ and gʻ take U+02BB; the glottal stop (tutuq belgisi) takes U+02BC.
const TURNED = "‘’`'ʻʼ´";

export function canonical(text) {
  text = text.replace(py(`([oOgG])[${TURNED}]`), (m, letter) => letter + "ʻ");
  // Any other apostrophe inside a word (not after o/g, which are letters).
  text = text.replace(py(String.raw`(?<=\w)(?<![oOgG])[${TURNED}](?=\w)`), "ʼ");
  return collapse(text);
}

function under1000(n) {
  const words = [];
  const hundreds = n / 100n;
  const rest = n % 100n;
  if (hundreds) {
    // Python: UNITS[hundreds] raises IndexError past 9 (numbers from 10**12).
    if (hundreds > 1n && hundreds >= BigInt(UNITS.length)) throw pyError("IndexError", "list index out of range");
    words.push(...(hundreds > 1n ? [UNITS[hundreds]] : []), "yuz");
  }
  const tens = rest / 10n;
  const units = rest % 10n;
  if (tens) words.push(TENS[tens]);
  if (units) words.push(UNITS[units]);
  return words;
}

function cardinal(n) {
  if (n === 0n) return "nol";
  const words = [];
  for (const [value, name] of SCALES) {
    const count = n / value;
    n %= value;
    if (count) {
      // "ming", not "bir ming"; "bir million", "bir milliard".
      words.push(...(count === 1n && name === "ming" ? [] : under1000(count)), name);
    }
  }
  words.push(...under1000(n));
  return words.join(" ");
}

function ordinal(n) {
  const words = cardinal(n);
  return words + (NUMBER_VOWELS.has(words.at(-1)) ? "nchi" : "inchi");
}

/** A case suffix on a number word: -ga/-gacha become -ka/-qa after k/q. */
function attach(word, suffix) {
  if (!suffix) return word;
  if (suffix.startsWith("g") && "kq".includes(word.at(-1))) suffix = word.at(-1) + suffix.slice(1);
  return word + suffix;
}

const SUFFIX = String.raw`(?:\s?-?(ga|gacha|da|dan|ni|ning|ta|tasi|lik|lar))?\b`;

function decimal(whole, frac) {
  const length = Array.from(frac).length;
  let denominator = length > 1 ? cardinal(10n ** BigInt(length)).split(" ").at(-1) : "oʻn";
  if (length === 2) denominator = "yuz";
  else if (length === 3) denominator = "ming";
  return `${cardinal(pyInt(whole))} butun ${denominator}dan ${cardinal(pyInt(frac))}`;
}

const TIME = py(String.raw`\b(\d{1,2}):(\d{2})` + SUFFIX);
const ORDINAL = py(String.raw`\b(\d+)-(?=[a-zA-Zʻ])`);
const GROUPED = py(String.raw`\b\d{1,3}(?: \d{3})+\b`);
const DECIMAL_PERCENT = py(String.raw`\b(\d+),(\d{1,3})\s?%(?:\s?-?(ga|gacha|da|dan|ni|ning|ta|tasi|lik|lar)\b)?`);
const PERCENT = py(String.raw`\b(\d+)\s?%(?:\s?-?(ga|gacha|da|dan|ni|ning|ta|tasi|lik|lar)\b)?`);
const DECIMAL = py(String.raw`\b(\d+),(\d{1,3})` + SUFFIX);
const NUMBER = py(String.raw`\b(\d+)` + SUFFIX);

export function spoken(text) {
  text = canonical(text);
  // Times: 14:30, 9:00 (an hour alone when the minutes are 00).
  text = text.replace(TIME, (m, h, mm, suf) => {
    const hour = pyInt(h);
    const minutes = pyInt(mm);
    return attach(minutes === 0n ? cardinal(hour) : `${cardinal(hour)} ${cardinal(minutes)}`, suf || "");
  });
  // Ordinals: 15-noyabr, 2026-yil, 3-qavatida, 1-oʻrinni.
  text = text.replace(ORDINAL, (m, n) => ordinal(pyInt(n)) + " ");
  // Thousands grouped with spaces: 6 500 000.
  text = text.replace(GROUPED, (m) => m.replaceAll(" ", ""));
  // Percentages: 15%, 12% ga.
  text = text.replace(DECIMAL_PERCENT, (m, whole, frac, suf) => attach(decimal(whole, frac) + " foiz", suf || ""));
  // (SUFFIX ends in \b, which never matches between "%" and a space: the suffix carries its own.)
  text = text.replace(PERCENT, (m, n, suf) => attach(cardinal(pyInt(n)) + " foiz", suf || ""));
  // Decimals with a comma: 4,5.
  text = text.replace(DECIMAL, (m, whole, frac, suf) => attach(decimal(whole, frac), suf || ""));
  // Plain numbers, with a suffix or without.
  text = text.replace(NUMBER, (m, n, suf) => attach(cardinal(pyInt(n)), suf || ""));
  return collapse(text);
}

// ---------------------------------------------------------------- text.py

export const FRONTEND_VERSION = "uz-1";
export const MAX_TOKENS = 512; // Config.max_tokens: longer text must be split (splitSentences)

const PAD = "<pad>", BOS = "<bos>", EOS = "<eos>", SP = "<sp>", UNK = "<unk>";
const SPECIALS = [PAD, BOS, EOS, SP, UNK];
const PUNCTUATION = [",", ".", "?", "!", ";", ":", '"', "(", ")", "—", "…"];
const VOWELS = ["a", "ɒ", "o", "u", "i", "e"];
const CONSONANTS = ["b", "d", "f", "g", "ʁ", "h", "dʒ", "k", "l", "m", "n", "ŋ", "p", "q", "r", "s", "ʃ", "t", "tʃ",
  "v", "χ", "j", "z", "ʔ"];
const PHONES = [...CONSONANTS, ...VOWELS];
// Append-only: changing the order or removing a symbol invalidates checkpoints.
export const SYMBOLS = Object.freeze([...SPECIALS, ...PUNCTUATION, ...PHONES]);
const SYMBOL_TO_ID = new Map(SYMBOLS.map((symbol, index) => [symbol, index]));
const PHONE_SET = new Set(PHONES);
const VOWEL_SET = new Set(VOWELS);

// Longest match first.
const LETTERS = [
  ["oʻ", "o"], ["gʻ", "ʁ"], ["sh", "ʃ"], ["ch", "tʃ"], ["ng", "ŋ"],
  ["a", "a"], ["o", "ɒ"], ["u", "u"], ["i", "i"], ["e", "e"],
  ["b", "b"], ["d", "d"], ["f", "f"], ["g", "g"], ["h", "h"], ["j", "dʒ"], ["k", "k"], ["l", "l"], ["m", "m"],
  ["n", "n"], ["p", "p"], ["q", "q"], ["r", "r"], ["s", "s"], ["t", "t"], ["v", "v"], ["x", "χ"], ["y", "j"],
  ["z", "z"], ["ʼ", "ʔ"], ["w", "v"],
];
// Unstressed clitics after a hyphen: keldi-yu, boʻlsa-da, bilmayman-ku, kim-chi.
const CLITICS = new Set(["da", "ta", "ku", "yu", "u", "chi", "mi", "a", "ya", "e", "oq", "yoq", "ey"]);

// Uzbek Cyrillic -> Latin. е is "ye" at the start of a word and after a vowel
// or ъ/ь, "e" elsewhere; ц is "ts" between vowels and "s" elsewhere.
const CYRILLIC = new Map(Object.entries({
  "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ё": "yo", "ж": "j", "з": "z", "и": "i", "й": "y", "к": "k",
  "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "x",
  "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "ʼ", "ы": "i", "ь": "", "э": "e", "ю": "yu", "я": "ya", "ў": "oʻ",
  "қ": "q", "ғ": "gʻ", "ҳ": "h",
}));
const CYRILLIC_VOWELS = new Set("аеёиоуэюяўы");

const QUOTES = { "“": '"', "”": '"', "„": '"', "‟": '"', "«": '"', "»": '"', "–": "—", "―": "—",
  "[": "(", "{": "(", "]": ")", "}": ")" };
const QUOTE_CHARS = /[“”„‟«»–―[{\]}]/gu;
const PUNCTUATION_CHARS = new Set(PUNCTUATION);
const WORD = /[a-zʻʼ]+(?:-[a-zʻʼ]+)*/gu;

function cyrillicToLatin(text) {
  if (!/[Ѐ-ӿ]/u.test(text)) return text;
  const chars = Array.from(text); // code points, as Python indexes them
  const out = [];
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const lower = char.toLowerCase();
    const previous = i ? chars[i - 1].toLowerCase() : " ";
    const following = i + 1 < chars.length ? chars[i + 1] : " ";
    let latin;
    if (lower === "е") {
      latin = !IS_ALPHA.test(previous) || CYRILLIC_VOWELS.has(previous) || "ъь".includes(previous) ? "ye" : "e";
    } else if (lower === "ц") {
      latin = CYRILLIC_VOWELS.has(previous) && CYRILLIC_VOWELS.has(following.toLowerCase()) ? "ts" : "s";
    } else if (CYRILLIC.has(lower)) {
      latin = CYRILLIC.get(lower);
    } else {
      out.push(char);
      continue;
    }
    if (char !== lower && latin) {
      // Ш -> Sh, but ШАҲАР -> SHAHAR.
      latin = IS_UPPER.test(following) ? latin.toUpperCase() : latin[0].toUpperCase() + latin.slice(1);
    }
    out.push(latin);
  }
  return out.join("");
}

export function normalizeText(text) {
  text = text.normalize("NFC");
  text = cyrillicToLatin(text);
  text = spoken(canonical(text));
  text = text.replaceAll("%", " foiz ").replace(QUOTE_CHARS, (c) => QUOTES[c]);
  // Stray turned commas that are not part of oʻ/gʻ (broken spellings such as "bo ‘Isa").
  text = text.replace(/(?<![oOgG])ʻ/gu, "");
  text = text.replace(/\.{3,}/gu, "…");
  text = text.replace(py(String.raw`-{2,}|\s-\s|^-\s|\s-$`), " — ");
  // Letters with accents lose them (é -> e); oʻ/gʻ/ʼ are not combining marks.
  text = text.normalize("NFD").replace(COMBINING, "");
  return collapse(text).toLowerCase();
}

/** One word (no hyphen) -> [phones, unknown characters]. */
function wordPhones(word) {
  const phones = [], unknown = [];
  let i = 0;
  while (i < word.length) { // word is [a-zʻʼ] only: UTF-16 indexes are code points
    if (word[i] === "c" && !word.startsWith("ch", i)) {
      const next = word.slice(i + 1, i + 2);
      phones.push(["e", "i", "y"].includes(next) ? "s" : "k");
      i += 1 + (next === "k" ? 1 : 0); // "ck" is one k
      continue;
    }
    if (word.startsWith("ngʻ", i)) { // Mangʻit: n + gʻ, not ng + ʻ
      phones.push("n");
      i += 1;
      continue;
    }
    const letter = LETTERS.find(([letters]) => word.startsWith(letters, i));
    if (letter) {
      phones.push(letter[1]);
      i += letter[0].length;
    } else {
      if (word[i] !== "ʻ") unknown.push(word[i]);
      i += 1;
    }
  }
  return [phones, unknown];
}

/** Yields [isPunctuation, value]: punctuation marks, and words as
 * [[[phone, stress]], unknown characters]. */
function* pieces(text) {
  text = normalizeText(text);
  let position = 0;
  for (const match of text.matchAll(WORD)) {
    for (const char of text.slice(position, match.index)) {
      if (PUNCTUATION_CHARS.has(char)) yield [true, char];
      else if (char === "'") yield [true, '"'];
    }
    position = match.index + match[0].length;
    const parts = match[0].split("-");
    for (let index = 0; index < parts.length; index++) {
      const part = parts[index];
      const [phones, unknown] = wordPhones(part);
      const clitic = index > 0 && CLITICS.has(part);
      const vowels = phones.flatMap((p, k) => (VOWEL_SET.has(p) ? [k] : []));
      const stressed = clitic || !vowels.length ? null : vowels.at(-1);
      yield [false, [phones.map((p, k) => [p, k === stressed ? 1 : 0]), unknown]];
    }
  }
  for (const char of text.slice(position)) {
    if (PUNCTUATION_CHARS.has(char)) yield [true, char];
  }
}

function tokenize(items) {
  const symbols = [BOS], stress = [0], unknown = [];
  for (const [punctuation, value] of items) {
    if (punctuation) {
      if (symbols.at(-1) !== value) { // collapse repeats such as "!!"
        symbols.push(value);
        stress.push(0);
      }
      continue;
    }
    let [phones, missing] = value;
    unknown.push(...missing);
    if (!phones.length && missing.length) phones = [[UNK, 0]];
    if (!phones.length) continue;
    if (PHONE_SET.has(symbols.at(-1)) || symbols.at(-1) === UNK) {
      symbols.push(SP);
      stress.push(0);
    }
    for (const [phone, level] of phones) {
      symbols.push(phone);
      stress.push(level);
    }
  }
  symbols.push(EOS);
  stress.push(0);
  if (!symbols.some((s) => PHONE_SET.has(s) || s === UNK)) throw pyError("ValueError", "the text has nothing to pronounce");
  return { symbols, ids: symbols.map((s) => SYMBOL_TO_ID.get(s)), stress, unknown };
}

/** Text -> { symbols, ids, stress, unknown }, the same as Python's phonemize(). */
export function phonemize(text) {
  if (typeof text !== "string" || !pyStrip(text)) throw pyError("ValueError", "text must not be empty");
  return tokenize(pieces(text));
}

// ---------------------------------------------------------------- not in Python

const LINES = /\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/u; // str.splitlines() boundaries
const SENTENCE_END = py(String.raw`(?<=[.!?…])\s+`, "u");

/** Sentences to phonemize one at a time (each must stay within MAX_TOKENS):
 * splits after . ! ? … followed by whitespace, and at line breaks. */
export function splitSentences(text) {
  return text.split(LINES).flatMap((line) => line.split(SENTENCE_END)).map(pyStrip).filter(Boolean);
}
