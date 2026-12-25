// Turns a search query into the vocabulary term being looked up, or null if
// the query isn't a "what does this word mean" search.

const PATTERNS = [
  /^(?:what is |what's )?(?:the )?(?:meaning|definition) of (?:the word )?(.+)$/,
  /^define:?\s+(.+)$/,
  /^what does (?:the word )?(.+?) mean$/,
  /^(.+?)(?: word)? (?:meaning|meanings|definition|defination|define|meaning in [a-z]+|meaning and examples?)$/,
];

// Queries that match a pattern but aren't vocabulary lookups ("life meaning").
const STOPLIST = new Set([
  'a', 'an', 'the', 'this', 'that', 'it', 'word', 'words', 'life', 'love', 'my name', 'name', 'dream', 'dreams',
]);

// One to three words of letters, apostrophes or hyphens.
const TERM = /^\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*){0,2}$/u;

function clean(text) {
  return text
    .toLowerCase()
    .replace(/[“”"?!.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tidies a word or short phrase into the form it's saved under, or null if it isn't one.
// Used as is for words typed in by hand, where the stoplist doesn't apply.
export function normalizeTerm(text) {
  const term = clean(text ?? '').replace(/[‘’]/g, "'").replace(/^'+|'+$/g, '').trim();
  return term.length <= 40 && TERM.test(term) ? term : null;
}

export function extractTerm(query) {
  if (!query) return null;
  const q = clean(query);

  for (const pattern of PATTERNS) {
    const match = q.match(pattern);
    if (!match) continue;
    const term = normalizeTerm(match[1]);
    return STOPLIST.has(term) ? null : term;
  }
  return null;
}
