// Choosing what the pop-up flashcard shows. Pure functions, so they can be unit-tested.

// Learning words weigh LEARNING_BASE + lookups (at least 1, as words added by hand
// start at 0), known words weigh 1, so every
// learning word is at least 4× as likely as any known word.
const LEARNING_BASE = 3;
const KNOWN_WEIGHT = 1;
// Known words together never get more than this share of cards, however many there are.
const MAX_KNOWN_SHARE = 0.2;

// Picks a word to quiz, avoiding showing the same word twice in a row.
export function pickRandomWord(words, exclude = null, random = Math.random) {
  let pool = Object.values(words);
  if (pool.length > 1) pool = pool.filter((w) => w.term !== exclude);

  const learning = pool.filter((w) => w.status === 'learning');
  const known = pool.filter((w) => w.status !== 'learning');
  const learningWeights = learning.map((w) => LEARNING_BASE + Math.max(1, w.count));
  const learningTotal = learningWeights.reduce((sum, w) => sum + w, 0);
  let knownTotal = known.length * KNOWN_WEIGHT;
  if (learningTotal > 0) {
    knownTotal = Math.min(knownTotal, (learningTotal * MAX_KNOWN_SHARE) / (1 - MAX_KNOWN_SHARE));
  }
  if (learningTotal + knownTotal === 0) return null;

  let roll = random() * (learningTotal + knownTotal);
  for (const [i, w] of learning.entries()) {
    roll -= learningWeights[i];
    if (roll < 0) return w.term;
  }
  if (!known.length) return learning.at(-1).term;
  // Known words share their slice evenly.
  const i = Math.min(known.length - 1, Math.floor((roll / knownTotal) * known.length));
  return known[Math.max(0, i)].term;
}

const SPELLING_CHANCE = 0.4;
const MIN_SPELLING_LETTERS = 4;

const isLetter = (ch) => /\p{L}/u.test(ch);

// Spelling needs a word long enough to blank letters in, and a definition to serve as the clue.
export function canSpell(word) {
  return [...word.term].filter(isLetter).length >= MIN_SPELLING_LETTERS && word.senses?.length > 0;
}

// 'spell' asks the user to fill in missing letters; 'meaning' is the classic flip card.
export function pickCardMode(word, random = Math.random) {
  return canSpell(word) && random() < SPELLING_CHANCE ? 'spell' : 'meaning';
}

// Indexes (into [...term]) of the letters to hide: about 40% of them, never the
// first letter, and never all of them.
export function chooseBlanks(term, random = Math.random) {
  const chars = [...term];
  const candidates = chars.map((ch, i) => i).filter((i) => i > 0 && isLetter(chars[i]));
  const letterCount = chars.filter(isLetter).length;
  const count = Math.max(1, Math.min(Math.round(letterCount * 0.4), letterCount - 1, candidates.length));

  // Partial Fisher–Yates shuffle to pick `count` distinct positions.
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (candidates.length - i));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, count).sort((a, b) => a - b);
}

// Hides the word (and forms like "peculiarly") inside a clue so it doesn't give the answer away.
export function maskTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`${escaped}\\p{L}*`, 'giu'), '_____');
}
