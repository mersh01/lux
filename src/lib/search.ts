export type SearchField = { text?: string | null; weight: number };

const ALIASES: Record<string, string[]> = {
  kitfo: ["kitfoo", "ክትፎ"],
  kitfoo: ["kitfo", "ክትፎ"],
  tibs: ["tibsii", "ጥብስ"],
  tibsii: ["tibs", "ጥብስ"],
  shiro: ["shiroo", "ሽሮ"],
  shiroo: ["shiro", "ሽሮ"],
  injera: ["enjera", "እንጀራ"],
  doro: ["doro wat", "ዶሮ"],
  buna: ["coffee", "bunna", "ቡና"],
  coffee: ["buna", "bunna", "ቡና"],
  firfir: ["firfirii", "ፍርፍር"],
  kocho: ["qocoo", "ቆጮ"],
  fasting: ["tsom", "sooma", "ጾም"],
};

export function normalizeSearch(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^a-z0-9\u1200-\u137F]+/g, " ")
    .trim();
}

function tokens(value: string) {
  return normalizeSearch(value).split(" ").filter(Boolean);
}

function expandToken(token: string) {
  const extra = ALIASES[token] ?? [];
  return [token, ...extra.map(normalizeSearch)].filter((item, index, all) => item && all.indexOf(item) === index);
}

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 3) return 99;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const next = new Array<number>(b.length + 1);
  for (let i = 0; i < a.length; i += 1) {
    next[0] = i + 1;
    for (let j = 0; j < b.length; j += 1) {
      const cost = a[i] === b[j] ? 0 : 1;
      next[j + 1] = Math.min(next[j] + 1, prev[j + 1] + 1, prev[j] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = next[j];
  }
  return prev[b.length];
}

function fieldScore(query: string, field: string) {
  if (!query || !field) return 0;
  if (field === query) return 100;
  if (field.startsWith(query)) return 86;
  const words = field.split(" ").filter(Boolean);
  if (words.some((word) => word === query)) return 78;
  if (words.some((word) => word.startsWith(query))) return 64;
  if (field.includes(query)) return 48;
  const maxDist = query.length <= 4 ? 1 : query.length <= 8 ? 2 : 3;
  let best = 0;
  for (const word of words.length ? words : [field]) {
    if (Math.abs(word.length - query.length) > maxDist) continue;
    const dist = levenshtein(query, word);
    if (dist <= maxDist) best = Math.max(best, 42 - dist * 10);
  }
  return best;
}

export function matchScore(query: string, fields: SearchField[]) {
  const qTokens = tokens(query);
  if (!qTokens.length) return 0;
  const prepared = fields
    .map((field) => ({ weight: field.weight, text: normalizeSearch(field.text ?? "") }))
    .filter((field) => field.text);
  let total = 0;
  for (const token of qTokens) {
    let best = 0;
    for (const variant of expandToken(token)) {
      for (const field of prepared) {
        best = Math.max(best, fieldScore(variant, field.text) * field.weight);
      }
    }
    if (best === 0) return 0;
    total += best;
  }
  return total / qTokens.length;
}

export function rankHits<T>(query: string, items: T[], fieldsFor: (item: T) => SearchField[]) {
  return items
    .map((item) => ({ item, score: matchScore(query, fieldsFor(item)) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.item);
}
