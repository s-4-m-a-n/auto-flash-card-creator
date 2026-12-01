import { el, loadWords, updateWord, renderSense, definitionStatus, renderPronunciation, speak, renderNote } from './common.js';
import { renderClue, renderLetters, focusFirstBlank, checkLetters, resultText } from './spelling.js';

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
  back.append(renderPronunciation(word));
  back.append(definitionStatus(word) ?? '', ...(word.senses ?? []).slice(0, 3).map(renderSense));
  back.append(renderNote(word) ?? '');

  if (mode === 'spell') {
    setUpSpelling(word);
  } else {
    $('eyebrow').textContent = isKnown ? 'A word you know. Still remember it?' : 'Do you remember this one?';
    $('card-front').textContent = word.term;
    $('hint').innerHTML = 'Press <kbd>Space</kbd> to flip · <kbd>P</kbd> to hear it';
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

  $('clue').replaceChildren(renderClue(word));
  $('clue').hidden = false;
  const row = renderLetters(word.term);
  $('card-front').replaceChildren(row);
  focusFirstBlank(row);
}

function check({ reveal = false } = {}) {
  if (answered) return;
  answered = true;

  const allRight = checkLetters($('card-front'), { reveal });
  const result = $('result');
  result.textContent = resultText(term, allRight, reveal);
  result.className = `result ${allRight ? 'right' : 'wrong'}`;
  result.hidden = false;

  $('clue').hidden = true; // the definitions below repeat it
  $('card-back').hidden = false;
  $('hint').hidden = true;
  $('check-actions').hidden = true;
  $('answer-actions').hidden = false;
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
  else if (e.key.toLowerCase() === 'p') speak(term);
});

load();
