import {
  el, loadWords, onWordsChanged, updateWord, renderSense, definitionStatus,
  filterWords, statsText, reviewOrder, exportCsv, renderPronunciation, speakButtons, speak, renderNote, setupAddForm,
} from './common.js';
import { canSpell } from './cards.js';
import { renderClue, renderLetters, focusFirstBlank, checkLetters, resultText } from './spelling.js';

const $ = (id) => document.getElementById(id);
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

let words = {};
let shown = [];
let selected = null;
let reviewQueue = [];
let reviewTotal = 0;

// The popup links to a specific word as app.html#<term>.
function selectFromHash() {
  const term = decodeURIComponent(location.hash.slice(1));
  if (term) revealWord(term);
}

function revealWord(term) {
  // Make sure the word isn't hidden by the current filter.
  if (words[term] && $('filter').value !== 'all' && words[term].status !== $('filter').value) $('filter').value = 'all';
  $('search').value = '';
  selected = term;
  showView('list');
  renderList();
  $('words').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
}

async function load() {
  words = await loadWords();
  renderList();
  selectFromHash();
}

window.addEventListener('hashchange', selectFromHash);

onWordsChanged((next) => {
  words = next;
  renderList();
});

// ---- Word list (left) ----

function renderList() {
  shown = filterWords(words, { query: $('search').value, status: $('filter').value });
  if (!shown.some((w) => w.term === selected)) selected = shown[0]?.term ?? null;

  const list = $('words');
  list.replaceChildren();
  for (const w of shown) {
    const li = el('li', w.term === selected ? 'word selected' : 'word');
    const head = el('div', 'word-head');
    head.append(el('span', 'term', w.term));
    if (w.count) head.append(el('span', 'count', `${w.count}×`));
    li.append(head, el('p', 'preview', w.senses?.[0]?.def ?? ''));
    li.addEventListener('click', () => select(w.term));
    list.append(li);
  }

  $('empty').hidden = shown.length > 0;
  $('stats').textContent = statsText(words);
  renderDetail();
}

function select(term) {
  selected = term;
  for (const li of $('words').children) li.classList.toggle('selected', li.querySelector('.term').textContent === term);
  $('words').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  renderDetail();
}

setupAddForm($('add-form'), async (term) => {
  words = await loadWords();
  revealWord(term);
});

$('search').addEventListener('input', renderList);
$('filter').addEventListener('change', renderList);
$('export').addEventListener('click', () => exportCsv(words));
$('open-settings').addEventListener('click', () => chrome.runtime.openOptionsPage());

// ---- Word detail (right) ----

function renderDetail() {
  // Don't redraw under the user while they type a note (each save changes storage).
  const editing = document.activeElement;
  if (editing?.id === 'note-input' && editing.dataset.term === selected) return;

  const detail = $('detail');
  detail.replaceChildren();
  const w = words[selected];
  if (!w) {
    detail.append(el('div', 'placeholder', 'Select a word to see its details.'));
    return;
  }

  const inner = el('div', 'detail-inner');
  const title = el('div', 'detail-title');
  title.append(el('h2', '', w.term));
  if (w.phonetic) title.append(el('span', 'phonetic', w.phonetic));
  title.append(speakButtons(w.term));
  title.append(el('span', 'pill', w.status === 'known' ? 'Known' : 'Learning'));
  inner.append(title);

  inner.append(el('p', 'meta', w.count === 0
    ? `Added by you on ${dateFmt.format(w.firstSeen)}`
    : `Looked up ${w.count} ${w.count === 1 ? 'time' : 'times'} · first on ${dateFmt.format(w.firstSeen)} · last on ${dateFmt.format(w.lastSeen)}`));

  const actions = el('div', 'detail-actions');
  const toggle = el('button', 'primary', w.status === 'known' ? 'Back to learning' : 'Mark known');
  toggle.onclick = () => updateWord(w.term, { status: w.status === 'known' ? 'learning' : 'known' });
  const remove = el('button', '', 'Delete');
  remove.onclick = () => updateWord(w.term, null);
  const google = el('a', '', 'Search on Google ↗');
  google.href = `https://www.google.com/search?q=${encodeURIComponent(`${w.term} meaning`)}`;
  google.target = '_blank';
  actions.append(toggle, remove, google);
  inner.append(actions);

  const status = definitionStatus(w);
  if (status) inner.append(status);

  // Group senses by part of speech, keeping dictionary order.
  const groups = Map.groupBy(w.senses ?? [], (s) => s.pos);
  for (const [pos, senses] of groups) {
    const group = el('section', 'pos-group');
    group.append(el('h3', '', pos));
    const ol = el('ol');
    for (const s of senses) {
      const li = el('li', '', s.def);
      if (s.example) li.append(el('span', 'example', `“${s.example}”`));
      ol.append(li);
    }
    group.append(ol);
    inner.append(group);
  }

  inner.append(renderNotesEditor(w));

  if (w.synonyms?.length) {
    const syn = el('section', 'synonyms');
    syn.append(el('h3', '', 'Synonyms'));
    const chips = el('div', 'chips');
    chips.append(...w.synonyms.map((s) => el('span', 'chip', s)));
    syn.append(chips);
    inner.append(syn);
  }

  detail.append(inner);
}

// Notes save as you type (debounced) and when the box loses focus.
function renderNotesEditor(w) {
  const section = el('section', 'notes');
  const head = el('div', 'notes-head');
  const state = el('span', 'save-state muted');
  const label = el('label', '', 'Your notes');
  label.htmlFor = 'note-input';
  head.append(label, state);

  const input = el('textarea');
  Object.assign(input, {
    id: 'note-input',
    value: w.note ?? '',
    maxLength: 1000,
    placeholder: 'Your own example sentence, a memory trick, where you came across it…',
  });
  input.dataset.term = w.term;

  let timer;
  const save = async () => {
    clearTimeout(timer);
    const note = input.value.trim();
    if (note === (words[w.term]?.note ?? '').trim()) {
      state.textContent = note ? 'Saved' : '';
      return;
    }
    await updateWord(w.term, { note });
    state.textContent = 'Saved';
  };
  input.addEventListener('input', () => {
    state.textContent = 'Saving…';
    clearTimeout(timer);
    timer = setTimeout(save, 600);
  });
  input.addEventListener('blur', save);

  section.append(head, input, el('p', 'notes-hint muted', 'Shown on the back of this word’s flashcards.'));
  return section;
}

// ---- Review (flashcards) ----

function startReview() {
  reviewQueue = reviewOrder(words);
  reviewTotal = reviewQueue.length;
  showCard();
}

function showCard() {
  const term = reviewQueue[0];
  const done = !term;
  $('card').hidden = done;
  $('review-hint').hidden = done;
  document.querySelector('.review-actions').hidden = done;
  $('review-empty').hidden = !done;
  $('progress').textContent = done ? '' : `${reviewQueue.length} of ${reviewTotal} ${reviewTotal === 1 ? 'word' : 'words'} left`;
  if (done) return;

  const word = words[term];
  $('card-front').textContent = term;
  const back = $('card-back');
  back.replaceChildren();
  back.append(renderPronunciation(word));
  back.append(definitionStatus(word) ?? '', ...(word.senses ?? []).map(renderSense));
  back.append(renderNote(word) ?? '');
  back.hidden = true;
}

const flip = () => { $('card-back').hidden = !$('card-back').hidden; };
function again() {
  reviewQueue.push(reviewQueue.shift());
  showCard();
}
async function know() {
  const term = reviewQueue.shift();
  await updateWord(term, { status: 'known' });
  showCard();
}

$('card').addEventListener('click', flip);
$('again').addEventListener('click', again);
$('know').addEventListener('click', know);

// ---- Spelling practice ----

let spell = null; // the current session

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Learning words first (most looked-up first), then known words in random order.
// `only` limits the session to those terms, e.g. the ones missed last time.
function startSpelling(only = null) {
  const eligible = Object.values(words).filter((w) => canSpell(w) && (!only || only.includes(w.term)));
  const learning = eligible.filter((w) => w.status === 'learning').sort((a, b) => b.count - a.count || b.lastSeen - a.lastSeen);
  const known = shuffle(eligible.filter((w) => w.status !== 'learning'));
  const queue = [...learning, ...known].map((w) => w.term);
  spell = { queue, total: queue.length, rightFirstTry: 0, missed: [], retried: new Set(), answered: false };
  showSpellCard();
}

function showSpellCard() {
  while (spell.queue.length && !words[spell.queue[0]]) spell.queue.shift(); // deleted mid-session
  const term = spell.queue[0];
  const done = !term;

  for (const id of ['spell-progress', 'spell-card', 'spell-check-actions', 'spell-hint']) $(id).hidden = done;
  $('spell-result').hidden = true;
  $('spell-next-actions').hidden = true;
  $('spell-empty').hidden = spell.total > 0;
  $('spell-done').hidden = !done || spell.total === 0;
  if (done) {
    showSpellSummary();
    return;
  }

  const word = words[term];
  spell.answered = false;
  $('spell-progress').textContent = `${spell.queue.length} ${spell.queue.length === 1 ? 'word' : 'words'} left · ${spell.rightFirstTry} right first try`;
  $('spell-clue').replaceChildren(renderClue(word));
  $('spell-clue').hidden = false;
  const row = renderLetters(term, { width: 560, maxCell: 46 });
  $('spell-letters').replaceChildren(row);
  const back = $('spell-back');
  back.replaceChildren(...(word.senses ?? []).slice(0, 3).map(renderSense), renderNote(word) ?? '');
  back.hidden = true;
  focusFirstBlank(row);
}

function checkSpelling({ reveal = false } = {}) {
  if (!spell || spell.answered || !spell.queue.length) return;
  spell.answered = true;
  const term = spell.queue[0];
  const allRight = checkLetters($('spell-letters'), { reveal });

  // Score first attempts only; a missed word comes back once at the end.
  let note = '';
  if (!spell.retried.has(term)) {
    if (allRight) {
      spell.rightFirstTry += 1;
    } else {
      spell.missed.push(term);
      spell.retried.add(term);
      spell.queue.push(term);
      note = ' It will come up again at the end.';
    }
  }

  const result = $('spell-result');
  result.textContent = resultText(term, allRight, reveal) + note;
  result.className = `result ${allRight ? 'right' : 'wrong'}`;
  result.hidden = false;
  $('spell-clue').hidden = true; // the definitions below repeat it
  $('spell-back').hidden = false;
  $('spell-hint').hidden = true;
  $('spell-check-actions').hidden = true;
  $('spell-next-actions').hidden = false;
}

function nextSpelling() {
  spell.queue.shift();
  showSpellCard();
}

function showSpellSummary() {
  $('spell-score').textContent = `You spelled ${spell.rightFirstTry} of ${spell.total} ${spell.total === 1 ? 'word' : 'words'} right on the first try.`;
  const missed = $('spell-missed');
  missed.replaceChildren();
  if (spell.missed.length) {
    const chips = el('div', 'chips');
    chips.append(...spell.missed.map((t) => el('span', 'chip', t)));
    missed.append(el('p', 'muted', 'Words to keep practising:'), chips);
  }
  $('spell-retry-missed').hidden = !spell.missed.length;
}

$('spell-check').addEventListener('click', () => checkSpelling());
$('spell-reveal').addEventListener('click', () => checkSpelling({ reveal: true }));
$('spell-next').addEventListener('click', nextSpelling);
$('spell-retry-missed').addEventListener('click', () => startSpelling(spell.missed));
$('spell-restart').addEventListener('click', () => startSpelling());

// ---- Tabs + keyboard ----

let view = 'list';
function showView(name) {
  view = name;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== name; });
  if (name === 'review') startReview();
  if (name === 'spelling') startSpelling();
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));

// Don't leave buttons focused, or Space would re-press the last one clicked.
document.addEventListener('click', (e) => e.target.closest?.('button')?.blur());

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // Enter checks the spelling, then moves on; letters go to the letter boxes.
  if (view === 'spelling' && e.key === 'Enter' && spell?.queue.length) {
    e.preventDefault();
    if (spell.answered) nextSpelling();
    else checkSpelling();
    return;
  }
  if (e.target.closest?.('input, select, textarea')) return;
  if (view === 'list' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    const i = shown.findIndex((w) => w.term === selected);
    const next = shown[Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), shown.length - 1)];
    if (next) select(next.term);
  } else if (view === 'review' && reviewQueue.length) {
    if (e.key === ' ') { e.preventDefault(); flip(); }
    else if (e.key === '1') again();
    else if (e.key === '2') know();
    else if (e.key.toLowerCase() === 'p') speak(reviewQueue[0]);
  }
});

load();
