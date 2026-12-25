import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickRandomWord, pickCardMode, chooseBlanks, maskTerm } from '../src/cards.js';

const word = (term, count, status = 'learning', senses = [{ pos: 'noun', def: 'x' }]) => ({ term, count, status, senses });
const asWords = (...list) => Object.fromEntries(list.map((w) => [w.term, w]));

// Runs many picks with a seeded generator and returns how often each word came up.
function frequencies(words, runs = 20000) {
  let seed = 42;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const counts = {};
  for (let i = 0; i < runs; i++) {
    const t = pickRandomWord(words, null, random);
    counts[t] = (counts[t] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / runs]));
}

test('returns null when there are no words', () => {
  assert.equal(pickRandomWord({}), null);
});

test('picks known words when they are all there is', () => {
  assert.equal(pickRandomWord(asWords(word('a', 1, 'known'))), 'a');
});

test('known words still come up, but each learning word is far more likely', () => {
  const f = frequencies(asWords(word('l1', 1), word('l2', 1), word('k1', 1, 'known'), word('k2', 1, 'known')));
  assert.ok(f.k1 > 0.03 && f.k2 > 0.03, `known words should appear: ${JSON.stringify(f)}`);
  assert.ok(f.l1 > 3 * f.k1 && f.l2 > 3 * f.k2, `learning words should dominate: ${JSON.stringify(f)}`);
});

test('known words never take more than about a fifth of cards', () => {
  const known = Array.from({ length: 50 }, (_, i) => word(`k${i}`, 1, 'known'));
  const f = frequencies(asWords(word('l1', 1), ...known));
  const knownShare = Object.entries(f).filter(([t]) => t.startsWith('k')).reduce((s, [, v]) => s + v, 0);
  assert.ok(knownShare < 0.22, `known share was ${knownShare}`);
});

test('learning words looked up more often come up more often', () => {
  const f = frequencies(asWords(word('rare', 1), word('often', 9)));
  assert.ok(f.often > 2 * f.rare, JSON.stringify(f));
});

test('avoids repeating the last word unless it is the only one', () => {
  const words = asWords(word('a', 1), word('b', 5), word('c', 1, 'known'));
  for (let i = 0; i < 200; i++) assert.notEqual(pickRandomWord(words, 'b'), 'b');
  assert.equal(pickRandomWord(asWords(word('a', 1)), 'a'), 'a');
});

test('spelling cards only for words with 4+ letters and a definition', () => {
  const always = () => 0;
  assert.equal(pickCardMode(word('ubiquitous', 1), always), 'spell');
  assert.equal(pickCardMode(word('carpe diem', 1), always), 'spell');
  assert.equal(pickCardMode(word('ode', 1), always), 'meaning');
  assert.equal(pickCardMode(word('sonder', 1, 'learning', []), always), 'meaning');
  assert.equal(pickCardMode(word('ubiquitous', 1), () => 0.9), 'meaning');
});

test('blanks about 40% of letters, never the first, never spaces or hyphens', () => {
  for (const term of ['ubiquitous', 'laissez-faire', 'carpe diem', 'ode']) {
    for (let run = 0; run < 50; run++) {
      const blanks = chooseBlanks(term);
      const chars = [...term];
      const letters = chars.filter((c) => /\p{L}/u.test(c)).length;
      assert.ok(!blanks.includes(0), `${term}: first letter blanked`);
      assert.ok(blanks.every((i) => /\p{L}/u.test(chars[i])), `${term}: non-letter blanked`);
      assert.equal(new Set(blanks).size, blanks.length, `${term}: duplicate blanks`);
      assert.ok(blanks.length >= 1 && blanks.length < letters, `${term}: ${blanks.length} blanks`);
      assert.equal(blanks.length, Math.max(1, Math.min(Math.round(letters * 0.4), letters - 1)));
    }
  }
});

test('masks the word and its forms inside the clue', () => {
  assert.equal(maskTerm('That which is peculiar; peculiarly odd. Peculiar!', 'peculiar'), 'That which is _____; _____ odd. _____!');
  assert.equal(maskTerm('Out of the ordinary.', 'peculiar'), 'Out of the ordinary.');
});

test('a word added by hand (no lookups yet) is still 4x as likely as a known word', () => {
  const words = {
    added: { term: 'added', status: 'learning', count: 0 },
    known: { term: 'known', status: 'known', count: 9 },
  };
  // Weights 4 and 1, so the first 80% of rolls are the added word.
  assert.equal(pickRandomWord(words, null, () => 0.79), 'added');
  assert.equal(pickRandomWord(words, null, () => 0.81), 'known');
});
