// Fill-in-the-missing-letters quiz, shared by the pop-up card and the full view's Spelling tab.
import { el, renderSense, renderPronunciation } from './common.js';
import { chooseBlanks, maskTerm } from './cards.js';

// Pronunciation and first definition, with the word itself hidden.
export function renderClue(word) {
  const clue = el('div', 'clue');
  clue.append(renderPronunciation(word, { hideWord: true }));
  const sense = word.senses[0];
  clue.append(renderSense({ pos: sense.pos, def: maskTerm(sense.def, word.term) }));
  return clue;
}

// The word as a row of letter boxes with some letters blanked. Boxes shrink for
// long words so the row fits in `width` pixels.
export function renderLetters(term, { width = 380, maxCell = 34 } = {}) {
  const chars = [...term];
  const blanks = new Set(chooseBlanks(term));
  const row = el('div', 'letters');
  row.style.setProperty('--cell', `${Math.max(20, Math.min(maxCell, Math.floor(width / chars.length) - 4))}px`);

  for (const [i, ch] of chars.entries()) {
    if (ch === ' ') {
      row.append(el('span', 'gap'));
    } else if (blanks.has(i)) {
      const input = el('input', 'letter');
      Object.assign(input, { maxLength: 1, autocomplete: 'off', spellcheck: false });
      input.dataset.answer = ch;
      input.setAttribute('aria-label', `Letter ${i + 1}`);
      row.append(input);
    } else {
      row.append(el('span', 'letter', ch));
    }
  }

  const inputs = [...row.querySelectorAll('input')];
  inputs.forEach((input, i) => {
    input.addEventListener('input', () => {
      input.value = input.value.slice(-1);
      if (input.value) inputs[i + 1]?.focus();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value) inputs[i - 1]?.focus();
      else if (e.key === 'ArrowLeft') inputs[i - 1]?.focus();
      else if (e.key === 'ArrowRight') inputs[i + 1]?.focus();
    });
  });
  return row;
}

export function focusFirstBlank(row) {
  row.querySelector('input.letter')?.focus();
}

// Marks each blank right or wrong and fills in the correct letter. With
// `reveal`, every blank counts as wrong. Returns true if all were right.
export function checkLetters(row, { reveal = false } = {}) {
  let allRight = true;
  for (const input of row.querySelectorAll('input.letter')) {
    const right = !reveal && input.value.toLowerCase() === input.dataset.answer.toLowerCase();
    allRight &&= right;
    input.value = input.dataset.answer;
    input.readOnly = true;
    input.classList.add(right ? 'right' : 'wrong');
  }
  document.activeElement?.blur();
  return allRight;
}

export function resultText(term, allRight, reveal) {
  if (allRight) return '✓ Correct!';
  return reveal ? `It's spelled “${term}”.` : `Not quite. It's spelled “${term}”.`;
}
