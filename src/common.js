// Shared by the popup and the full-page view.

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export async function loadWords() {
  const { words = {} } = await chrome.storage.local.get('words');
  return words;
}

export function onWordsChanged(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.words) callback(changes.words.newValue ?? {});
  });
}

// change === null deletes the word.
export async function updateWord(term, change) {
  const words = await loadWords();
  if (change === null) delete words[term];
  else if (words[term]) Object.assign(words[term], change);
  await chrome.storage.local.set({ words });
}

// ---- Adding a word by hand ----

// Wires up the "Add a word" form. The background worker does the saving, so it can't clash
// with a lookup and the definition still arrives if the popup closes.
// `onSaved(term)` is called for new words and for ones already in the list.
export function setupAddForm(form, onSaved) {
  const input = form.querySelector('input');
  const message = form.querySelector('.add-message');
  const show = (text, isError = false) => {
    message.textContent = text;
    message.classList.toggle('error', isError);
    message.hidden = !text;
  };

  input.addEventListener('input', () => show(''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    const response = await chrome.runtime.sendMessage({ type: 'add-word', text: input.value }).catch(() => null);
    if (!response) return show('Couldn’t save that word. Please try again.', true);
    if (response.result === 'invalid') return show('Enter a word or a phrase of up to 3 words, letters only.', true);
    input.value = '';
    await onSaved(response.term);
    show(response.result === 'exists' ? `“${response.term}” is already in your list.` : `Added “${response.term}”.`);
  });
}

// ---- Pronunciation (text to speech) ----

// Prefers an English voice installed on this computer, so the word isn't sent to
// an online speech service when a local voice exists.
function pickVoice() {
  const english = speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
  const us = (v) => /^en[-_]US/i.test(v.lang);
  return english.find((v) => v.localService && us(v)) ?? english.find((v) => v.localService)
    ?? english.find(us) ?? english[0] ?? null;
}

export function speak(text, { slow = false } = {}) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = slow ? 0.6 : 0.95;
  speechSynthesis.speak(utterance);
}

// 🔊 says the word, 🐢 says it slowly. Clicks don't reach the card underneath (no
// flip) and don't take focus, so typing in a spelling box can carry on.
// `hideWord` keeps the word out of the tooltip, for spelling clues.
export function speakButtons(text, { hideWord = false } = {}) {
  const group = el('span', 'speak');
  const name = hideWord ? 'the word' : `“${text}”`;
  for (const [icon, slow, label] of [['🔊', false, `Hear ${name}`], ['🐢', true, `Hear ${name} slowly`]]) {
    const button = el('button', 'speak-btn', icon);
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      speak(text, { slow });
    });
    group.append(button);
  }
  return group;
}

// Phonetic spelling (when the dictionary has one) followed by the speak buttons.
export function renderPronunciation(word, options) {
  const p = el('p', 'phonetic pronunciation');
  if (word.phonetic) p.append(el('span', '', word.phonetic));
  p.append(speakButtons(word.term, options));
  return p;
}

export function renderSense(sense) {
  const p = el('p', 'sense');
  p.append(el('span', 'pos', `${sense.pos} `), sense.def);
  if (sense.example) p.append(' ', el('span', 'example', `“${sense.example}”`));
  return p;
}

// The user's own note (an example sentence, a memory trick...); null when there isn't one.
export function renderNote(word) {
  const text = word.note?.trim();
  if (!text) return null;
  const box = el('div', 'note');
  box.append(el('span', 'note-label', 'Your note'), el('p', 'note-text', text));
  return box;
}

// Placeholder for words whose definition is missing; null when there are senses to show.
export function definitionStatus(word) {
  if (word.senses === null) return el('p', 'sense muted', 'Fetching definition…');
  if (word.senses.length === 0) return el('p', 'sense muted', 'No dictionary entry found.');
  return null;
}

export function filterWords(words, { query = '', status = 'all' }) {
  return Object.values(words)
    .filter((w) => status === 'all' || w.status === status)
    .filter((w) => w.term.includes(query.trim().toLowerCase()))
    .sort((a, b) => b.lastSeen - a.lastSeen);
}

export function statsText(words) {
  const all = Object.values(words);
  const learning = all.filter((w) => w.status === 'learning').length;
  return all.length ? `${learning} learning · ${all.length - learning} known` : '';
}

// Words you've looked up most often come first — they're the ones not sticking.
export function reviewOrder(words) {
  return Object.values(words)
    .filter((w) => w.status === 'learning')
    .sort((a, b) => b.count - a.count || b.lastSeen - a.lastSeen)
    .map((w) => w.term);
}

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

// One row per word: front (term), back (pronunciation, definitions and the user's note, one per line).
// Line breaks inside a quoted cell stay in that cell.
export function exportCsv(words) {
  const rows = Object.values(words).map((w) => {
    const back = (w.senses ?? []).map((s) => `(${s.pos}) ${s.def}`).join('\n');
    const note = w.note?.trim() ? `Note: ${w.note.trim()}` : '';
    return [w.term, [w.phonetic, back, note].filter(Boolean).join('\n')].map(csvCell).join(',');
  });
  // The byte-order mark makes Excel read the file as UTF-8, so phonetics like /ə/ display correctly.
  const blob = new Blob(['﻿', rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vocab-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
