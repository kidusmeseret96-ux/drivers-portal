/**
 * Amharic (Ge'ez) Phonetic SERA-style Input Helper + Ethiopic Unicode Detection
 *
 * Designed to coexist cleanly with external PC Amharic keyboard apps
 * (Windows Amharic Keyboard, Power Ge'ez Unicode, Keyman, GeezIME).
 * When an OS IME or Ethiopic hardware/software keyboard is active, text passes
 * through untouched. When the optional built-in phonetic toggle is turned ON,
 * Latin phonetic keystrokes convert at the caret into Ge'ez Fidel syllables.
 */

const ETHIOPIC_CHAR_REGEX = /[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF\uAB00-\uAB2F]/;

export function containsEthiopic(text: string): boolean {
  return ETHIOPIC_CHAR_REGEX.test(text);
}

// 7 orders: [0:ä(e), 1:u, 2:i, 3:a, 4:ē(ee), 5:ə(sadis/base), 6:o]
type FidelFamily = [string, string, string, string, string, string, string];

const FAMILIES: Record<string, FidelFamily> = {
  h: ['ሀ', 'ሁ', 'ሂ', 'ሃ', 'ሄ', 'ህ', 'ሆ'],
  hh: ['ሐ', 'ሑ', 'ሒ', 'ሓ', 'ሔ', 'ሕ', 'ሖ'],
  H: ['ኀ', 'ኁ', 'ኂ', 'ኃ', 'ኄ', 'ኅ', 'ኾ'],
  l: ['ለ', 'ሉ', 'ሊ', 'ላ', 'ሌ', 'ል', 'ሎ'],
  m: ['መ', 'ሙ', 'ሚ', 'ማ', 'ሜ', 'ም', 'ሞ'],
  sz: ['ሠ', 'ሡ', 'ሢ', 'ሣ', 'ሤ', 'ሥ', 'ሦ'],
  r: ['ረ', 'ሩ', 'ሪ', 'ራ', 'ሬ', 'ር', 'ሮ'],
  s: ['ሰ', 'ሱ', 'ሲ', 'ሳ', 'ሴ', 'ስ', 'ሶ'],
  sh: ['ሸ', 'ሹ', 'ሺ', 'ሻ', 'ሼ', 'ሽ', 'ሾ'],
  q: ['ቀ', 'ቁ', 'ቂ', 'ቃ', 'ቄ', 'ቅ', 'ቆ'],
  qh: ['ቐ', 'ቑ', 'ቒ', 'ቓ', 'ቔ', 'ቕ', 'ቖ'],
  b: ['በ', 'ቡ', 'ቢ', 'ባ', 'ቤ', 'ብ', 'ቦ'],
  v: ['ቨ', 'ቩ', 'ቪ', 'ቫ', 'ቬ', 'ቭ', 'ቮ'],
  t: ['ተ', 'ቱ', 'ቲ', 'ታ', 'ቴ', 'ት', 'ቶ'],
  ch: ['ቸ', 'ቹ', 'ቺ', 'ቻ', 'ቼ', 'ች', 'ቾ'],
  n: ['ነ', 'ኑ', 'ኒ', 'ና', 'ኔ', 'ን', 'ኖ'],
  ny: ['ኘ', 'ኙ', 'ኚ', 'ኛ', 'ኜ', 'ኝ', 'ኞ'],
  gn: ['ኘ', 'ኙ', 'ኚ', 'ኛ', 'ኜ', 'ኝ', 'ኞ'],
  k: ['ከ', 'ኩ', 'ኪ', 'ካ', 'ኬ', 'ክ', 'ኮ'],
  kh: ['ኸ', 'ኹ', 'ኺ', 'ኻ', 'ኼ', 'ኽ', 'ኾ'],
  w: ['ወ', 'ዉ', 'ዊ', 'ዋ', 'ዌ', 'ው', 'ዎ'],
  z: ['ዘ', 'ዙ', 'ዚ', 'ዛ', 'ዜ', 'ዝ', 'ዞ'],
  zh: ['ዠ', 'ዡ', 'ዢ', 'ዣ', 'ዤ', 'ዥ', 'ዦ'],
  y: ['የ', 'ዩ', 'ዪ', 'ያ', 'ዬ', 'ይ', 'ዮ'],
  d: ['ደ', 'ዱ', 'ዲ', 'ዳ', 'ዴ', 'ድ', 'ዶ'],
  j: ['ጀ', 'ጁ', 'ጂ', 'ጃ', 'ጄ', 'ጅ', 'ጆ'],
  g: ['ገ', 'ጉ', 'ጊ', 'ጋ', 'ጌ', 'ግ', 'ጎ'],
  T: ['ጠ', 'ጡ', 'ጢ', 'ጣ', 'ጤ', 'ጥ', 'ጦ'],
  C: ['ጨ', 'ጩ', 'ጪ', 'ጫ', 'ጬ', 'ጭ', 'ጮ'],
  P: ['ጰ', 'ጱ', 'ጲ', 'ጳ', 'ጴ', 'ጵ', 'ጶ'],
  S: ['ጸ', 'ጹ', 'ጺ', 'ጻ', 'ጼ', 'ጽ', 'ጾ'],
  ts: ['ጸ', 'ጹ', 'ጺ', 'ጻ', 'ጼ', 'ጽ', 'ጾ'],
  tz: ['ፀ', 'ፁ', 'ፂ', 'ፃ', 'ፄ', 'ፅ', 'ፆ'],
  f: ['ፈ', 'ፉ', 'ፊ', 'ፋ', 'ፌ', 'ፍ', 'ፎ'],
  p: ['ፐ', 'ፑ', 'ፒ', 'ፓ', 'ፔ', 'ፕ', 'ፖ'],
  // Standalone vowel families
  a: ['አ', 'ኡ', 'ኢ', 'ኣ', 'ኤ', 'እ', 'ኦ'],
  A: ['ዐ', 'ዑ', 'ዒ', 'ዓ', 'ዔ', 'ዕ', 'ዖ'],
};

// Reverse map: sadis (index 5) and vowel/order forms back to family + order
const CHAR_INFO = new Map<string, {familyKey: string; order: number}>();
for (const [familyKey, forms] of Object.entries(FAMILIES)) {
  // Prefer primary consonant key if duplicate (e.g. ny over gn, ts over S)
  forms.forEach((ch, order) => {
    if (!CHAR_INFO.has(ch)) {
      CHAR_INFO.set(ch, {familyKey, order});
    }
  });
}

// Labialized (-wa) forms for sadis consonant + 'w' + 'a' or direct u->wa
const LABIALIZED_WA: Record<string, string> = {
  l: 'ሏ',
  hh: 'ሗ',
  m: 'ሟ',
  sz: 'ሧ',
  r: 'ሯ',
  s: 'ሷ',
  sh: 'ሿ',
  q: 'ቋ',
  b: 'ቧ',
  v: 'ቯ',
  t: 'ቷ',
  ch: 'ቿ',
  H: 'ኋ',
  n: 'ኗ',
  ny: 'ኟ',
  k: 'ኳ',
  z: 'ዟ',
  zh: 'ዧ',
  d: 'ዷ',
  j: 'ጇ',
  g: 'ጓ',
  T: 'ጧ',
  C: 'ጯ',
  P: 'ጷ',
  S: 'ጿ',
  ts: 'ጿ',
  f: 'ፏ',
  p: 'ፗ',
};

const VOWEL_ORDERS: Record<string, number> = {
  e: 0,
  u: 1,
  i: 2,
  a: 3,
  E: 4,
  I: 5,
  o: 6,
};

function mapDigraphFromSadis(prevChar: string, key: string): string | null {
  if (key === 'h') {
    if (prevChar === 'ስ') return FAMILIES.sh[5];
    if (prevChar === 'ህ') return FAMILIES.hh[5];
    if (prevChar === 'ዝ') return FAMILIES.zh[5];
    if (prevChar === 'ክ') return FAMILIES.kh[5];
    if (prevChar === 'ቅ') return FAMILIES.qh[5];
  }
  if (key === 'y' && prevChar === 'ን') return FAMILIES.ny[5];
  if (key === 'n' && prevChar === 'ግ') return FAMILIES.gn[5];
  if (key === 's' && prevChar === 'ት') return FAMILIES.ts[5];
  if (key === 'z' && prevChar === 'ት') return FAMILIES.tz[5];
  if (key === 'z' && prevChar === 'ስ') return FAMILIES.sz[5];
  return null;
}

function resolveSingleConsonantKey(key: string): string | null {
  const lower = key.toLowerCase();
  if (key === 'T' || key === 'C' || key === 'P' || key === 'S' || key === 'H') {
    return key;
  }
  if (key === 'N') return 'ny';
  if (key === 'X') return 'sh';
  if (key === 'Q') return 'qh';
  if (FAMILIES[lower] && !['a', 'e', 'i', 'o', 'u'].includes(lower)) {
    return lower;
  }
  return null;
}

export interface KeystrokeTransformResult {
  handled: boolean;
  nextValue: string;
  nextCaret: number;
}

/**
 * Applies a single Latin keystroke at `[selectionStart, selectionEnd]` when
 * the built-in phonetic keyboard is active.
 */
export function applyAmharicKeystroke(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  key: string
): KeystrokeTransformResult {
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const prevChar = before.length > 0 ? before[before.length - 1] : '';

  // Digraph check from preceding sadis consonant (s+h -> ሽ, t+s -> ጽ, n+y -> ኝ, etc.)
  const digraphSadis = mapDigraphFromSadis(prevChar, key);
  if (digraphSadis) {
    const nextValue = `${before.slice(0, -1)}${digraphSadis}${after}`;
    return {handled: true, nextValue, nextCaret: before.length};
  }

  // Labialized Wa check: e.g. ቁ + a -> ቋ, or ክው + a -> ኳ (C + w + a)
  if (key === 'a' && before.length >= 2 && prevChar === FAMILIES.w[5]) {
    const baseChar = before[before.length - 2];
    const baseInfo = CHAR_INFO.get(baseChar);
    if (baseInfo && baseInfo.order === 5 && LABIALIZED_WA[baseInfo.familyKey]) {
      const nextValue = `${before.slice(0, -2)}${LABIALIZED_WA[baseInfo.familyKey]}${after}`;
      return {handled: true, nextValue, nextCaret: before.length - 1};
    }
  }

  // Vowel following a consonant/vowel Fidel character
  if (key in VOWEL_ORDERS) {
    const order = VOWEL_ORDERS[key];
    const prevInfo = CHAR_INFO.get(prevChar);
    if (prevInfo) {
      // Double vowel shortcuts: e+e -> 4 (ē), i+e -> 4, o+a -> ሏ etc.
      if (prevInfo.familyKey !== 'a' && prevInfo.familyKey !== 'A') {
        if (prevInfo.order === 5) {
          // Sadis consonant + vowel -> combine into order
          const replacement = FAMILIES[prevInfo.familyKey][order];
          const nextValue = `${before.slice(0, -1)}${replacement}${after}`;
          return {handled: true, nextValue, nextCaret: before.length};
        }
        if (prevInfo.order === 0 && key === 'e') {
          // e + e -> 5th order (ē)
          const replacement = FAMILIES[prevInfo.familyKey][4];
          const nextValue = `${before.slice(0, -1)}${replacement}${after}`;
          return {handled: true, nextValue, nextCaret: before.length};
        }
        if (prevInfo.order === 1 && key === 'a' && LABIALIZED_WA[prevInfo.familyKey]) {
          // Cu + a -> Cwa (e.g. kua -> ኳ)
          const replacement = LABIALIZED_WA[prevInfo.familyKey];
          const nextValue = `${before.slice(0, -1)}${replacement}${after}`;
          return {handled: true, nextValue, nextCaret: before.length};
        }
      } else {
        // Standalone vowel family follow-up: e+e -> ኤ, a+a -> ኣ
        if (prevInfo.order === 0 && key === 'e') {
          const nextValue = `${before.slice(0, -1)}${FAMILIES[prevInfo.familyKey][4]}${after}`;
          return {handled: true, nextValue, nextCaret: before.length};
        }
      }
    }

    // Standalone vowel character
    const standaloneOrder =
      key === 'a' ? 0 : key === 'e' ? 5 : key === 'E' ? 4 : VOWEL_ORDERS[key];
    const familyKey = key === 'A' ? 'A' : 'a';
    const ch = FAMILIES[familyKey][key === 'A' ? 0 : standaloneOrder];
    const nextValue = `${before}${ch}${after}`;
    return {handled: true, nextValue, nextCaret: before.length + 1};
  }

  // Standalone 'A' uppercase glottal/pharyngeal vowel (ዐ)
  if (key === 'A') {
    const ch = FAMILIES.A[0];
    const nextValue = `${before}${ch}${after}`;
    return {handled: true, nextValue, nextCaret: before.length + 1};
  }

  // Single consonant -> 6th order (sadis)
  const consKey = resolveSingleConsonantKey(key);
  if (consKey && FAMILIES[consKey]) {
    // Allow c+h -> ች even though bare c isn't a standalone consonant in Amharic
    const ch = FAMILIES[consKey][5];
    const nextValue = `${before}${ch}${after}`;
    return {handled: true, nextValue, nextCaret: before.length + 1};
  }

  if (key === 'c') {
    const nextValue = `${before}${FAMILIES.ch[5]}${after}`;
    return {handled: true, nextValue, nextCaret: before.length + 1};
  }

  // Punctuation shortcuts common in Amharic
  if (key === ';') {
    const nextValue = `${before}፤${after}`;
    return {handled: true, nextValue, nextCaret: before.length + 1};
  }
  if (key === ':') {
    const replacement = prevChar === '፡' ? '።' : '፡';
    const base = prevChar === '፡' ? before.slice(0, -1) : before;
    const nextValue = `${base}${replacement}${after}`;
    return {handled: true, nextValue, nextCaret: base.length + 1};
  }

  return {handled: false, nextValue: value, nextCaret: selectionStart};
}
