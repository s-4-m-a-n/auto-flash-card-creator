import { el, loadWords, updateWord, renderSense, definitionStatus } from './common.js';
import { chooseBlanks, maskTerm } from './cards.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const term = params.get('term');
const mode = params.get('mode') === 'spell' ? 'spell' : 'meaning';

let isKnown = false;
let answered = mode === 'meaning'; // spelling cards are answered once checked

async function load() {
  const word = (await loadWords())[term];
  if (!word) {
    window.close(); // deleted since the card was opened
    return;
  }
  isKnown = word.status !== 'learning';

  // A known word is a refresher: the choice is whether it's still known.
  setButton($('again'), isKnown ? 'Forgot it' : 'Not yet', '1');
  setButton($('know'), isKnown ? 'Still know it' : 'I know it', '2');

  const back = $('card-back');
  if (word.phonetic) back.append(el('p', 'phonetic', word.phonetic));
  back.append(definitionStatus(word) ?? '', ...(word.senses ?? []).slice(0, 3).map(renderSense));

  if (mode === 'spell') {
    setUpSpelling(word);
  } else {
    $('eyebrow').textContent = isKnown ? 'A word you know. Still remember it?' : 'Do you remember this one?';
    $('card-front').textContent = word.term;
    $('hint').innerHTML = 'Click the card or press <kbd>Space</kbd> to flip';
  }
}

function setButton(button, label, key) {
  button.replaceChildren(`${label} `, el('kbd', '', key));
}

// ---- Meaning cards ----

function flip() {
  if (mode !== 'meaning') return;
  $('card-back').hidden = !$('card-back').hidden;
  $('hint').hidden = true;
}

// ---- Spelling cards ----

function setUpSpelling(word) {
  $('eyebrow').textContent = 'Fill in the missing letters';
  $('hint').textContent = 'Type the missing letters, then press Enter';
  $('check-actions').hidden = false;
  $('answer-actions').hidden = true;

  // Clue: pronunciation and first definition, with the word itself hidden.
  const clue = $('clue');
  const sense = word.senses[0];
  if (word.phonetic) clue.append(el('p', 'phonetic', word.phonetic));
  clue.append(renderSense({ pos: sense.pos, def: maskTerm(sense.def, word.term) }));
  clue.hidden = false;

  const chars = [...word.term];
  const blanks = new Set(chooseBlanks(word.term));
  const row = el('div', 'letters');
  row.style.setProperty('--cell', `${Math.max(20, Math.min(34, Math.floor(380 / chars.length) - 4))}px`);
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
  $('card-front').replaceChildren(row);
  wireLetterInputs([...row.querySelectorAll('input')]);
}

function wireLetterInputs(inputs) {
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
  inputs[0]?.focus();
}

function check({ reveal = false } = {}) {
  if (answered) return;
  answered = true;

  let allRight = true;
  for (const input of document.querySelectorAll('input.letter')) {
    const right = !reveal && input.value.toLowerCase() === input.dataset.answer.toLowerCase();
    allRight &&= right;
    input.value = input.dataset.answer; // show the correct letter either way
    input.readOnly = true;
    input.classList.add(right ? 'right' : 'wrong');
  }

  const result = $('result');
  result.textContent = allRight ? '✓ Correct!' : reveal ? `It's spelled “${term}”.` : `Not quite. It's spelled “${term}”.`;
  result.className = `result ${allRight ? 'right' : 'wrong'}`;
  result.hidden = false;

  $('clue').hidden = true; // the definitions below repeat it
  $('card-back').hidden = false;
  $('hint').hidden = true;
  $('check-actions').hidden = true;
  $('answer-actions').hidden = false;
  document.activeElement?.blur();
}

// ---- Answers ----

async function again() {
  if (isKnown) await updateWord(term, { status: 'learning' }); // forgot it: back to learning
  window.close();
}

async function know() {
  if (!isKnown) await updateWord(term, { status: 'known' });
  window.close();
}

$('card').addEventListener('click', flip);
$('check').addEventListener('click', () => check());
$('reveal').addEventListener('click', () => check({ reveal: true }));
$('again').addEventListener('click', again);
$('know').addEventListener('click', know);

$('full').addEventListener('click', async (e) => {
  e.preventDefault();
  await chrome.tabs.create({ url: chrome.runtime.getURL(`src/app.html#${encodeURIComponent(term)}`) });
  window.close();
});
$('settings').addEventListener('click', async (e) => {
  e.preventDefault();
  await chrome.runtime.openOptionsPage();
  window.close();
});

document.addEventListener('click', (e) => e.target.closest?.('button')?.blur());
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') window.close();
  else if (!answered) { if (e.key === 'Enter') { e.preventDefault(); check(); } } // letters go to the inputs
  else if (e.key === ' ') { e.preventDefault(); flip(); }
  else if (e.key === '1') again();
  else if (e.key === '2') know();
});

load();
