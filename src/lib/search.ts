export type SearchField = { text?: string | null; weight: number; role?: "name" | "meta" };

const ALIASES: Record<string, string[]> = {
  kitfo: ["kitfoo", "\u12AD\u1275\u134E"],
  kitfoo: ["kitfo", "\u12AD\u1275\u134E"],
  tibs: ["tibsii", "\u1325\u1265\u1235"],
  tibsii: ["tibs", "\u1325\u1265\u1235"],
  shiro: ["shiroo", "\u123D\u122E"],
  shiroo: ["shiro", "\u123D\u122E"],
  injera: ["enjera", "\u12A5\u1295\u1300\u122B"],
  doro: ["doro wat", "\u12F6\u122E"],
  buna: ["coffee", "bunna", "bunaa", "\u1261\u1293"],
  bunna: ["buna", "coffee", "bunaa", "\u1261\u1293"],
  coffee: ["buna", "bunna", "bunaa", "\u1261\u1293"],
  firfir: ["firfirii", "\u134D\u122D\u134D\u122D"],
  kocho: ["qocoo", "\u1246\u132E"],
  fasting: ["tsom", "sooma", "\u133E\u121D"],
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
  if (Math.abs(a.length - b.length) > 2) return 99;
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

function fieldScore(query: string, field: string, role: "name" | "meta") {
  if (!query || !field) return 0;
  if (field === query) return 100;
  if (field.startsWith(query)) return 86;
  const words = field.split(" ").filter(Boolean);
  if (words.some((word) => word === query)) return 78;
  if (words.some((word) => word.startsWith(query))) return 64;
  if (role === "meta") return 0;
  if (field.includes(` ${query} `) || field.endsWith(` ${query}`) || field.startsWith(`${query} `)) return 48;
  if (query.length < 4) return 0;
  let best = 0;
  for (const word of words.length ? words : [field]) {
    if (Math.abs(word.length - query.length) > 1) continue;
    if (levenshtein(query, word) === 1) best = Math.max(best, 50);
  }
  return best;
}

export function matchScore(query: string, fields: SearchField[]) {
  const qTokens = tokens(query);
  if (!qTokens.length) return 0;
  const short = qTokens.length === 1 && qTokens[0].length <= 5;
  const prepared = fields
    .map((field) => ({
      weight: field.weight,
      role: field.role ?? "name",
      text: normalizeSearch(field.text ?? ""),
    }))
    .filter((field) => field.text && !(short && field.role === "meta"));
  let total = 0;
  for (const token of qTokens) {
    let best = 0;
    for (const field of prepared) {
      const variants = field.role === "name" ? expandToken(token) : [token];
      for (const variant of variants) {
        best = Math.max(best, fieldScore(variant, field.text, field.role) * field.weight);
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
    .filter((row) => row.score >= 50)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.item);
}
